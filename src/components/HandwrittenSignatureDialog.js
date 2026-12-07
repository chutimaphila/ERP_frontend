import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Button, Dialog, DialogActions, DialogContent, DialogTitle, makeStyles
} from '@material-ui/core';

const useStyles = makeStyles((theme) => ({
  pad: {
    display: 'block',
    width: '100%',
    height: 'min(220px, 32vh)',
    minHeight: 140,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: '#fff',
    touchAction: 'none',
    cursor: 'crosshair'
  }
}));

function hasInk(canvas) {
  const context = canvas && canvas.getContext('2d');
  if (!context) return false;
  try {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let index = 3; index < pixels.length; index += 4) {
      if (pixels[index] > 0) return true;
    }
  } catch (error) {
    return false;
  }
  return false;
}

function HandwrittenSignatureDialog({
  open, sessionKey, onClose, onConfirm
}) {
  const classes = useStyles();
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const [signature, setSignature] = useState('');
  const supportsPointer = typeof window !== 'undefined'
    && typeof window.PointerEvent === 'function';

  const clearTemporarySignature = () => {
    const canvas = canvasRef.current;
    const context = canvas && canvas.getContext('2d');
    if (context) context.clearRect(0, 0, canvas.width, canvas.height);
    drawing.current = false;
    setSignature('');
  };

  useEffect(() => {
    clearTemporarySignature();
  // A new account must not inherit an unconfirmed handwritten draft.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sessionKey]);

  const pointFromEvent = (event) => {
    const canvas = canvasRef.current;
    const bounds = canvas.getBoundingClientRect();
    let source = event;
    if (event.touches && event.touches.length) {
      [source] = event.touches;
    } else if (event.changedTouches && event.changedTouches.length) {
      [source] = event.changedTouches;
    }
    return {
      x: (source.clientX - bounds.left) * (canvas.width / bounds.width),
      y: (source.clientY - bounds.top) * (canvas.height / bounds.height)
    };
  };

  const handlePointerDown = (event) => {
    if (!canvasRef.current) return;
    event.preventDefault();
    const context = canvasRef.current.getContext('2d');
    if (!context) return;
    const point = pointFromEvent(event);
    context.strokeStyle = '#172b4d';
    context.lineWidth = 3;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(point.x, point.y);
    drawing.current = true;
    if (event.currentTarget.setPointerCapture && event.pointerId != null) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const handlePointerMove = (event) => {
    if (!drawing.current || !canvasRef.current) return;
    event.preventDefault();
    const context = canvasRef.current.getContext('2d');
    if (!context) return;
    const point = pointFromEvent(event);
    context.lineTo(point.x, point.y);
    context.stroke();
  };

  const handlePointerUp = (event) => {
    if (!drawing.current || !canvasRef.current) return;
    drawing.current = false;
    const canvas = canvasRef.current;
    if (hasInk(canvas) && typeof canvas.toDataURL === 'function') {
      setSignature(canvas.toDataURL('image/png'));
    } else {
      setSignature('');
    }
    if (event.currentTarget.releasePointerCapture && event.pointerId != null) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const confirm = () => {
    if (!signature) return;
    onConfirm(signature);
    clearTemporarySignature();
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      style={{ zIndex: 1500 }}
      aria-labelledby="handwritten-signature-title"
    >
      <DialogTitle id="handwritten-signature-title">เซ็นลายเซ็นด้วยมือ</DialogTitle>
      <DialogContent>
        <canvas
          ref={canvasRef}
          className={classes.pad}
          width={640}
          height={240}
          aria-label="พื้นที่เซ็นลายเซ็นด้วยมือ"
          onPointerDown={supportsPointer ? handlePointerDown : undefined}
          onPointerMove={supportsPointer ? handlePointerMove : undefined}
          onPointerUp={supportsPointer ? handlePointerUp : undefined}
          onPointerCancel={supportsPointer ? handlePointerUp : undefined}
          onPointerLeave={supportsPointer ? handlePointerUp : undefined}
          onMouseDown={!supportsPointer ? handlePointerDown : undefined}
          onMouseMove={!supportsPointer ? handlePointerMove : undefined}
          onMouseUp={!supportsPointer ? handlePointerUp : undefined}
          onMouseLeave={!supportsPointer ? handlePointerUp : undefined}
          onTouchStart={!supportsPointer ? handlePointerDown : undefined}
          onTouchMove={!supportsPointer ? handlePointerMove : undefined}
          onTouchEnd={!supportsPointer ? handlePointerUp : undefined}
          onTouchCancel={!supportsPointer ? handlePointerUp : undefined}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={clearTemporarySignature}>ล้างลายเซ็น</Button>
        <Button onClick={onClose}>ยกเลิก</Button>
        <Button color="primary" variant="contained" disabled={!signature} onClick={confirm}>
          ใช้ลายเซ็นนี้
        </Button>
      </DialogActions>
    </Dialog>
  );
}

HandwrittenSignatureDialog.propTypes = {
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
  open: PropTypes.bool.isRequired,
  sessionKey: PropTypes.string.isRequired
};

export default HandwrittenSignatureDialog;
