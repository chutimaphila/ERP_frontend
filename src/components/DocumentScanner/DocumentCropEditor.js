import React, {
  useCallback, useEffect, useLayoutEffect, useRef, useState
} from 'react';
import PropTypes from 'prop-types';
import { Box, Typography, makeStyles } from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import {
  mapDisplayPointToNormalizedImage,
  validateQuadrilateral
} from 'src/utils/imageProcessing/documentGeometry';
import { moveCropCorner, moveCropEdge } from 'src/utils/imageProcessing/cropGeometry';

const CORNER_LABELS = [
  'Top-left document corner',
  'Top-right document corner',
  'Bottom-right document corner',
  'Bottom-left document corner'
];

// room around the picture, so the handles stay reachable on its edges
const FRAME_PADDING = 20;

const useStyles = makeStyles((theme) => ({
  instructions: {
    marginBottom: theme.spacing(1)
  },
  frame: {
    position: 'relative',
    width: '100%',
    boxSizing: 'border-box',
    padding: FRAME_PADDING,
    margin: '0 auto',
    overflow: 'hidden',
    borderRadius: theme.shape.borderRadius,
    background: '#202a33'
  },
  sourceCanvas: {
    display: 'block',
    width: '100%',
    height: 'auto',
    maxHeight: '58vh',
    // the overlay keeps the proportions too; a stretched picture would not match the crop
    objectFit: 'contain'
  },
  overlay: {
    position: 'absolute',
    top: FRAME_PADDING,
    left: FRAME_PADDING,
    width: `calc(100% - ${2 * FRAME_PADDING}px)`,
    height: `calc(100% - ${2 * FRAME_PADDING}px)`,
    overflow: 'visible',
    userSelect: 'none',
    pointerEvents: 'none'
  },
  handle: {
    fill: '#13a5d3',
    stroke: '#fff',
    strokeWidth: 3,
    vectorEffect: 'non-scaling-stroke',
    cursor: 'move',
    pointerEvents: 'all',
    touchAction: 'none',
    '&:focus': {
      outline: 'none',
      stroke: '#ffca28',
      strokeWidth: 5
    }
  },
  boundary: {
    fill: 'none',
    stroke: '#fff',
    strokeWidth: 2,
    vectorEffect: 'non-scaling-stroke',
    filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.8))',
    pointerEvents: 'none'
  },
  grid: {
    stroke: 'rgba(255,255,255,.75)',
    strokeWidth: 1,
    strokeDasharray: '5 5',
    vectorEffect: 'non-scaling-stroke',
    pointerEvents: 'none'
  },
  edgeHitArea: {
    stroke: 'transparent',
    strokeWidth: 44,
    vectorEffect: 'non-scaling-stroke',
    pointerEvents: 'stroke',
    touchAction: 'none',
    cursor: 'grab',
    '&:focus': { outline: 'none', stroke: 'rgba(255,202,40,.55)' }
  },
  edgeHandle: {
    fill: '#fff',
    stroke: '#167ca5',
    strokeWidth: 2,
    vectorEffect: 'non-scaling-stroke',
    pointerEvents: 'none'
  }
}));

function mapGeometryError(code) {
  const messages = {
    'point-count': 'Four document corners are required.',
    'non-finite': 'A document corner position is invalid.',
    'out-of-bounds': 'Keep all corners inside the image.',
    'edge-too-short': 'Move the corners farther apart.',
    'self-intersection': 'The crop edges cross. Reposition the corners.',
    'point-order': 'The corners overlap or are out of order.',
    'area-too-small': 'Select a larger document area.'
  };
  return messages[code] || 'The crop geometry is invalid.';
}
function getClientCoordinates(event) {
  if (event.touches && event.touches.length) {
    return { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }
  if (event.changedTouches && event.changedTouches.length) {
    return { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY };
  }
  return { x: event.clientX, y: event.clientY };
}

function DocumentCropEditor({
  sourceImage,
  rotation,
  points,
  cropMode,
  onPointsChange,
  onValidationChange
}) {
  const classes = useStyles();
  const canvasRef = useRef(null);
  const overlayRef = useRef(null);
  const dragRef = useRef(null);
  const [drawState, setDrawState] = useState('loading');
  const [displayScale, setDisplayScale] = useState(1);
  const [geometryResult, setGeometryResult] = useState({ valid: false, code: 'non-finite' });
  const rotatedWidth = rotation % 180 === 0 ? sourceImage.width : sourceImage.height;
  const rotatedHeight = rotation % 180 === 0 ? sourceImage.height : sourceImage.width;
  const supportsPointer = typeof window !== 'undefined'
    && typeof window.PointerEvent === 'function';

  useEffect(() => {
    let cancelled = false;
    const image = new Image();
    setDrawState('loading');
    image.onload = () => {
      if (cancelled || !canvasRef.current) return;
      const canvas = canvasRef.current;
      canvas.width = rotatedWidth;
      canvas.height = rotatedHeight;
      const context = canvas.getContext('2d');
      if (!context) {
        setDrawState('error');
        return;
      }
      context.clearRect(0, 0, canvas.width, canvas.height);
      if (rotation === 90) {
        context.translate(canvas.width, 0);
        context.rotate(Math.PI / 2);
      } else if (rotation === 180) {
        context.translate(canvas.width, canvas.height);
        context.rotate(Math.PI);
      } else if (rotation === 270) {
        context.translate(0, canvas.height);
        context.rotate(-Math.PI / 2);
      }
      context.drawImage(image, 0, 0, sourceImage.width, sourceImage.height);
      context.setTransform(1, 0, 0, 1, 0, 0);
      setDrawState('ready');
    };
    image.onerror = () => {
      if (!cancelled) setDrawState('error');
    };
    image.src = sourceImage.previewUrl;
    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
      image.src = '';
    };
  }, [sourceImage, rotation, rotatedWidth, rotatedHeight]);

  useLayoutEffect(() => {
    if (!overlayRef.current) return undefined;
    const updateScale = () => {
      const rect = overlayRef.current && overlayRef.current.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      setDisplayScale(Math.min(rect.width / rotatedWidth, rect.height / rotatedHeight));
    };
    updateScale();
    const observer = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(updateScale);
    if (observer) observer.observe(overlayRef.current);
    window.addEventListener('resize', updateScale);
    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, [rotatedWidth, rotatedHeight]);

  useEffect(() => {
    const result = validateQuadrilateral(points, rotatedWidth, rotatedHeight);
    setGeometryResult(result);
    onValidationChange(result);
  }, [points, rotatedWidth, rotatedHeight, onValidationChange]);

  const updateFromEvent = useCallback((event) => {
    if (!dragRef.current) return;
    const coords = getClientCoordinates(event);
    const rect = overlayRef.current && overlayRef.current.getBoundingClientRect();
    const point = mapDisplayPointToNormalizedImage(
      coords, rect, rotatedWidth, rotatedHeight
    );
    if (!point) return;
    if (event.cancelable) event.preventDefault();
    const drag = dragRef.current;
    const next = drag.type === 'edge'
      ? moveCropEdge(
        drag.startPoints,
        drag.index,
        drag.startPoint,
        point,
        cropMode,
        rotatedWidth,
        rotatedHeight
      )
      : moveCropCorner(
        drag.startPoints,
        drag.index,
        point,
        cropMode,
        rotatedWidth,
        rotatedHeight
      );
    if (next !== drag.lastPoints) {
      drag.lastPoints = next;
      onPointsChange(next);
    }
  }, [cropMode, onPointsChange, rotatedWidth, rotatedHeight]);

  const startDrag = (event, type, index) => {
    if (event.cancelable) event.preventDefault();
    const startPoint = mapDisplayPointToNormalizedImage(
      getClientCoordinates(event),
      overlayRef.current && overlayRef.current.getBoundingClientRect(),
      rotatedWidth,
      rotatedHeight
    );
    if (!startPoint) return;
    dragRef.current = {
      type,
      index,
      startPoint,
      startPoints: points.map((point) => ({ ...point })),
      lastPoints: points,
      captureTarget: event.currentTarget
    };
    if (event.currentTarget.setPointerCapture && event.pointerId != null) {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch (error) {
        dragRef.current.captureTarget = null;
      }
    }
    updateFromEvent(event);
  };

  const endDrag = (event) => {
    if (!dragRef.current) return;
    const { captureTarget } = dragRef.current;
    if (captureTarget && captureTarget.releasePointerCapture && event.pointerId != null) {
      try {
        captureTarget.releasePointerCapture(event.pointerId);
      } catch (error) {
        dragRef.current = null;
      }
    }
    dragRef.current = null;
  };

  useEffect(() => {
    if (supportsPointer) return undefined;
    const move = updateFromEvent;
    const end = endDrag;
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', end);
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
    return () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', end);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', end);
      document.removeEventListener('touchcancel', end);
    };
  }, [supportsPointer, updateFromEvent]);

  const handleKeyDown = (event, index) => {
    const step = event.shiftKey ? 0.0025 : 0.01;
    let dx = 0;
    let dy = 0;
    if (event.key === 'ArrowLeft') dx = -step;
    else if (event.key === 'ArrowRight') dx = step;
    else if (event.key === 'ArrowUp') dy = -step;
    else if (event.key === 'ArrowDown') dy = step;
    else return;
    event.preventDefault();
    onPointsChange(moveCropCorner(points, index, {
      x: points[index].x + dx,
      y: points[index].y + dy
    }, cropMode, rotatedWidth, rotatedHeight));
  };

  const pathPoints = points.map((point) => (
    `${point.x * rotatedWidth},${point.y * rotatedHeight}`
  )).join(' ');
  const polygonPath = `M ${pathPoints.replace(/ /g, ' L ')} Z`;
  const outsidePath = `M 0 0 H ${rotatedWidth} V ${rotatedHeight} H 0 Z ${polygonPath}`;
  const handleRadius = displayScale > 0 ? 24 / displayScale : 24;
  const gridId = 'document-crop-grid-clip';
  const fallbackEvents = supportsPointer ? {} : {
    onMouseMove: updateFromEvent,
    onMouseUp: endDrag,
    onTouchMove: updateFromEvent,
    onTouchEnd: endDrag,
    onTouchCancel: endDrag
  };

  return (
    <Box>
      <Typography variant="body2" color="textSecondary" className={classes.instructions}>
        ลากจุดทั้งสี่ให้ตรงกับมุมเอกสาร ใช้ปุ่มลูกศรเพื่อขยับจุดที่เลือกได้
      </Typography>
      {drawState === 'error' && (
        <Alert severity="error">
          ไม่สามารถแสดงภาพเพื่อปรับขอบได้ กรุณาลองเลือกรูปใหม่
        </Alert>
      )}
      <div className={classes.frame}>
        <canvas
          ref={canvasRef}
          className={classes.sourceCanvas}
          aria-label="ภาพต้นฉบับสำหรับปรับขอบเอกสาร"
        />
        <svg
          ref={overlayRef}
          className={classes.overlay}
          viewBox={`0 0 ${rotatedWidth} ${rotatedHeight}`}
          preserveAspectRatio="xMidYMid meet"
          aria-label="จุดปรับขอบเอกสาร"
          {...fallbackEvents}
          onPointerMove={supportsPointer
            ? updateFromEvent
            : undefined}
          onPointerUp={supportsPointer ? endDrag : undefined}
          onPointerCancel={supportsPointer ? endDrag : undefined}
        >
          <defs>
            <clipPath id={gridId}>
              <polygon points={pathPoints} />
            </clipPath>
          </defs>
          <path d={outsidePath} fill="rgba(0,0,0,.52)" fillRule="evenodd" />
          <g clipPath={`url(#${gridId})`}>
            <line
              x1={rotatedWidth / 3}
              y1="0"
              x2={rotatedWidth / 3}
              y2={rotatedHeight}
              className={classes.grid}
            />
            <line
              x1={(rotatedWidth * 2) / 3}
              y1="0"
              x2={(rotatedWidth * 2) / 3}
              y2={rotatedHeight}
              className={classes.grid}
            />
            <line
              x1="0"
              y1={rotatedHeight / 3}
              x2={rotatedWidth}
              y2={rotatedHeight / 3}
              className={classes.grid}
            />
            <line
              x1="0"
              y1={(rotatedHeight * 2) / 3}
              x2={rotatedWidth}
              y2={(rotatedHeight * 2) / 3}
              className={classes.grid}
            />
          </g>
          <polygon points={pathPoints} className={classes.boundary} />
          {points.map((point, index) => {
            const next = points[(index + 1) % 4];
            const midpoint = {
              x: (point.x + next.x) / 2,
              y: (point.y + next.y) / 2
            };
            return (
              <g key={`edge-${CORNER_LABELS[index]}`}>
                <line
                  className={classes.edgeHitArea}
                  x1={point.x * rotatedWidth}
                  y1={point.y * rotatedHeight}
                  x2={next.x * rotatedWidth}
                  y2={next.y * rotatedHeight}
                  role="slider"
                  tabIndex={drawState === 'ready' ? 0 : -1}
                  aria-label={`${['Top', 'Right', 'Bottom', 'Left'][index]} document boundary`}
                  onPointerDown={supportsPointer
                    ? (event) => startDrag(event, 'edge', index) : undefined}
                  onMouseDown={!supportsPointer
                    ? (event) => startDrag(event, 'edge', index) : undefined}
                  onTouchStart={!supportsPointer
                    ? (event) => startDrag(event, 'edge', index) : undefined}
                  onKeyDown={(event) => {
                    const step = event.shiftKey ? 0.0025 : 0.01;
                    let dx = 0;
                    let dy = 0;
                    if (event.key === 'ArrowLeft') dx = -step;
                    else if (event.key === 'ArrowRight') dx = step;
                    else if (event.key === 'ArrowUp') dy = -step;
                    else if (event.key === 'ArrowDown') dy = step;
                    else return;
                    event.preventDefault();
                    onPointsChange(moveCropEdge(
                      points, index, midpoint,
                      { x: midpoint.x + dx, y: midpoint.y + dy },
                      cropMode, rotatedWidth, rotatedHeight
                    ));
                  }}
                />
                <circle
                  className={classes.edgeHandle}
                  cx={midpoint.x * rotatedWidth}
                  cy={midpoint.y * rotatedHeight}
                  r={Math.max(7, 10 / displayScale)}
                />
              </g>
            );
          })}
          {points.map((point, index) => (
            <circle
              key={CORNER_LABELS[index]}
              className={classes.handle}
              cx={point.x * rotatedWidth}
              cy={point.y * rotatedHeight}
              r={handleRadius}
              role="slider"
              tabIndex={drawState === 'ready' ? 0 : -1}
              aria-label={CORNER_LABELS[index]}
              aria-orientation="horizontal"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(point.x * 100)}
              aria-invalid={!geometryResult.valid}
              onPointerDown={supportsPointer
                ? (event) => startDrag(event, 'corner', index) : undefined}
              onMouseDown={!supportsPointer
                ? (event) => startDrag(event, 'corner', index) : undefined}
              onTouchStart={!supportsPointer
                ? (event) => startDrag(event, 'corner', index) : undefined}
              onKeyDown={(event) => handleKeyDown(event, index)}
            />
          ))}
        </svg>
      </div>
      {drawState === 'loading' && <Typography role="status">กำลังเตรียมภาพ…</Typography>}
      {!geometryResult.valid && drawState === 'ready' && (
        <Alert severity="error" style={{ marginTop: 8 }}>
          {mapGeometryError(geometryResult.code)}
        </Alert>
      )}
    </Box>
  );
}

DocumentCropEditor.propTypes = {
  onPointsChange: PropTypes.func.isRequired,
  onValidationChange: PropTypes.func.isRequired,
  cropMode: PropTypes.oneOf(['perspective', 'rectangle']),
  points: PropTypes.arrayOf(PropTypes.shape({
    x: PropTypes.number.isRequired,
    y: PropTypes.number.isRequired
  })).isRequired,
  rotation: PropTypes.oneOf([0, 90, 180, 270]).isRequired,
  sourceImage: PropTypes.shape({
    height: PropTypes.number.isRequired,
    previewUrl: PropTypes.string.isRequired,
    width: PropTypes.number.isRequired
  }).isRequired
};

DocumentCropEditor.defaultProps = { cropMode: 'perspective' };

export default DocumentCropEditor;
