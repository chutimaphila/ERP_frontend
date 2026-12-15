import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, makeStyles, Typography
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { renderSignatureEnhancement } from 'src/utils/imageProcessing/imageEnhancement';

const BACKGROUND_OPTIONS = [
  { value: 'original', label: 'ต้นฉบับ' },
  { value: 'transparent', label: 'โปร่งใส' }
];
const INK_OPTIONS = [
  { value: 'original', label: 'สีต้นฉบับ' },
  { value: 'blackWhite', label: 'ขาวดำ' }
];
const MAX_ENHANCEMENT_PREVIEW_EDGE = 900;

const useStyles = makeStyles((theme) => ({
  frame: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    minWidth: 0,
    minHeight: 130,
    maxHeight: '38vh',
    overflow: 'hidden',
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: '#f4f6f8',
    '& canvas': {
      display: 'block',
      maxWidth: '100%',
      maxHeight: '36vh',
      width: 'auto',
      height: 'auto',
      objectFit: 'contain'
    }
  },
  checkerboard: {
    backgroundColor: '#fff',
    backgroundImage: 'linear-gradient(45deg, #d8dee5 25%, transparent 25%), '
      + 'linear-gradient(-45deg, #d8dee5 25%, transparent 25%), '
      + 'linear-gradient(45deg, transparent 75%, #d8dee5 75%), '
      + 'linear-gradient(-45deg, transparent 75%, #d8dee5 75%)',
    backgroundSize: '16px 16px',
    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0'
  },
  options: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: theme.spacing(1),
    margin: theme.spacing(1, 0),
    [theme.breakpoints.down('xs')]: { gridTemplateColumns: '1fr' }
  },
  optionGroup: { minWidth: 0 },
  optionButtons: {
    display: 'flex',
    width: '100%',
    marginTop: theme.spacing(0.5),
    '& button': {
      flex: '1 1 50%',
      minWidth: 0,
      minHeight: 44,
      whiteSpace: 'nowrap'
    }
  },
  original: { marginTop: theme.spacing(1) },
  originalFrame: {
    minHeight: 64,
    maxHeight: '14vh',
    '& canvas': { maxHeight: '12vh' }
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    marginTop: theme.spacing(1)
  }
}));

function ImageEnhancementStep({
  baseImage, loading, settings, onBack, onFinalize, onSettingsChange
}) {
  const classes = useStyles();
  const originalCanvas = useRef(null);
  const enhancedCanvas = useRef(null);
  const previewBaseCanvas = useRef(null);
  const [previewError, setPreviewError] = useState('');

  useEffect(() => {
    let previewBase;
    try {
      const scale = Math.min(
        1,
        MAX_ENHANCEMENT_PREVIEW_EDGE
          / Math.max(baseImage.canvas.width, baseImage.canvas.height)
      );
      previewBase = document.createElement('canvas');
      previewBase.width = Math.max(1, Math.round(baseImage.canvas.width * scale));
      previewBase.height = Math.max(1, Math.round(baseImage.canvas.height * scale));
      const context = previewBase.getContext('2d');
      if (!context) throw new Error('Canvas image editing is unavailable.');
      context.drawImage(baseImage.canvas, 0, 0, previewBase.width, previewBase.height);
      previewBaseCanvas.current = previewBase;
    } catch (error) {
      setPreviewError(error.message || 'Unable to prepare image preview.');
    }
    return () => {
      if (previewBase) {
        previewBase.width = 0;
        previewBase.height = 0;
      }
      previewBaseCanvas.current = null;
    };
  }, [baseImage]);

  useEffect(() => {
    let frame = null;
    const draw = () => {
      try {
        const original = originalCanvas.current;
        const enhanced = enhancedCanvas.current;
        const previewBase = previewBaseCanvas.current;
        if (!original || !enhanced || !previewBase) return;
        original.width = previewBase.width;
        original.height = previewBase.height;
        const originalContext = original.getContext('2d');
        if (!originalContext) throw new Error('Canvas image editing is unavailable.');
        originalContext.drawImage(previewBase, 0, 0);
        renderSignatureEnhancement(previewBase, enhanced, settings);
        setPreviewError('');
      } catch (error) {
        setPreviewError(error.message || 'Unable to render image preview.');
      }
    };
    if (typeof window.requestAnimationFrame === 'function') {
      frame = window.requestAnimationFrame(draw);
      return () => window.cancelAnimationFrame(frame);
    }
    const timeout = setTimeout(draw, 0);
    return () => clearTimeout(timeout);
  }, [baseImage, settings]);

  const updateOption = (name, value) => {
    onSettingsChange((current) => ({ ...current, [name]: value }));
  };

  const renderOptionGroup = (label, name, selectedValue, choices) => (
    <div className={classes.optionGroup} role="group" aria-label={label}>
      <Typography variant="body2" color="textSecondary">{label}</Typography>
      <div className={classes.optionButtons}>
        {choices.map((choice) => (
          <Button
            key={choice.value}
            variant={selectedValue === choice.value ? 'contained' : 'outlined'}
            color={selectedValue === choice.value ? 'primary' : 'default'}
            aria-pressed={selectedValue === choice.value}
            onClick={() => updateOption(name, choice.value)}
            disabled={loading}
          >
            {choice.label}
          </Button>
        ))}
      </div>
    </div>
  );

  return (
    <Box>
      <Typography variant="subtitle1" gutterBottom>ปรับคุณภาพภาพลายเซ็น</Typography>
      <Typography variant="body2" color="textSecondary">ตัวอย่างภาพที่ปรับ</Typography>
      <div className={`${classes.frame} ${settings.backgroundMode === 'transparent'
        ? classes.checkerboard : ''}`}
      >
        <canvas ref={enhancedCanvas} aria-label="ตัวอย่างลายเซ็นที่ปรับแล้ว" />
      </div>
      {previewError && <Alert severity="error" role="alert">{previewError}</Alert>}
      <div className={classes.options}>
        {renderOptionGroup(
          'พื้นหลัง', 'backgroundMode', settings.backgroundMode, BACKGROUND_OPTIONS
        )}
        {renderOptionGroup('สีลายเซ็น', 'inkMode', settings.inkMode, INK_OPTIONS)}
      </div>
      <div className={classes.original}>
        <Typography variant="body2" color="textSecondary">ภาพต้นฉบับ</Typography>
        <div className={`${classes.frame} ${classes.originalFrame}`}>
          <canvas ref={originalCanvas} aria-label="ภาพต้นฉบับหลังปรับขอบ" />
        </div>
      </div>
      <div className={classes.actions}>
        <Button variant="outlined" onClick={onBack} disabled={loading}>กลับไปปรับขอบ</Button>
        <Button
          color="primary"
          variant="contained"
          onClick={() => onFinalize({ ...settings })}
          disabled={loading || Boolean(previewError)}
        >
          ตรวจสอบลายเซ็น
        </Button>
      </div>
    </Box>
  );
}

ImageEnhancementStep.propTypes = {
  baseImage: PropTypes.shape({
    canvas: PropTypes.object.isRequired
  }).isRequired,
  loading: PropTypes.bool,
  settings: PropTypes.shape({
    backgroundMode: PropTypes.oneOf(['original', 'transparent']).isRequired,
    inkMode: PropTypes.oneOf(['original', 'blackWhite']).isRequired
  }).isRequired,
  onBack: PropTypes.func.isRequired,
  onFinalize: PropTypes.func.isRequired,
  onSettingsChange: PropTypes.func.isRequired
};
ImageEnhancementStep.defaultProps = { loading: false };

export default ImageEnhancementStep;
