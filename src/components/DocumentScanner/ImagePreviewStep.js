import React from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';

const useStyles = makeStyles((theme) => ({
  imageFrame: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    minHeight: 180,
    maxHeight: '55vh',
    margin: theme.spacing(1.5, 0),
    overflow: 'hidden',
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: '#f5f7f9'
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
  image: {
    display: 'block',
    maxWidth: '100%',
    maxHeight: '55vh',
    objectFit: 'contain'
  }
}));

function ImagePreviewStep({
  draft, error, loading, onRetry, onReplace, onEdit, onEditCrop
}) {
  const classes = useStyles();
  return (
    <Box>
      {loading && <Typography role="status">กำลังตรวจสอบและโหลดภาพ…</Typography>}
      {error && (
        <Alert
          severity="error"
          action={(
            <Button color="inherit" size="small" onClick={onRetry} disabled={loading}>
              ลองอีกครั้ง
            </Button>
        )}
        >
          {error}
        </Alert>
      )}
      {draft && (
        <>
          <div className={`${classes.imageFrame} ${draft.hasTransparency ? classes.checkerboard : ''}`}>
            <img className={classes.image} src={draft.previewUrl} alt="ตัวอย่างภาพที่ปรับแล้ว" />
          </div>
          <Typography variant="body2" color="textSecondary">
            {draft.fileName}
          </Typography>
          <Typography variant="body2" color="textSecondary">
            ภาพต้นฉบับ:
            {' '}
            {draft.originalWidth || draft.width}
            {' '}
            ×
            {draft.originalHeight || draft.height}
            {' '}
            px ·
            {' '}
            {((draft.originalBytes || draft.sourceBytes) / 1024).toFixed(0)}
            {' '}
            KiB
          </Typography>
          <Typography variant="body2" color="textSecondary">
            หลังปรับขนาด:
            {' '}
            {draft.width}
            {' '}
            ×
            {draft.height}
            {' '}
            px ·
            {' '}
            {(draft.sourceBytes / 1024).toFixed(0)}
            {' '}
            KiB
          </Typography>
          {draft.payloadError && (
            <Alert severity="warning" style={{ marginTop: 8 }}>
              {draft.payloadError}
            </Alert>
          )}
          <Box mt={1}>
            {onEdit && (
              <Button variant="outlined" onClick={onEdit} disabled={loading}>
                ปรับภาพอีกครั้ง
              </Button>
            )}
            {onEditCrop && (
              <Button variant="outlined" onClick={onEditCrop} disabled={loading}>
                กลับไปปรับขอบ
              </Button>
            )}
            <Button variant="outlined" onClick={onReplace} disabled={loading}>
              เลือกภาพใหม่
            </Button>
          </Box>
        </>
      )}
    </Box>
  );
}

ImagePreviewStep.propTypes = {
  draft: PropTypes.shape({
    fileName: PropTypes.string.isRequired,
    height: PropTypes.number.isRequired,
    hasTransparency: PropTypes.bool,
    payloadError: PropTypes.string,
    previewUrl: PropTypes.string.isRequired,
    originalBytes: PropTypes.number,
    originalHeight: PropTypes.number,
    originalWidth: PropTypes.number,
    sourceBytes: PropTypes.number.isRequired,
    width: PropTypes.number.isRequired
  }),
  error: PropTypes.string,
  loading: PropTypes.bool,
  onReplace: PropTypes.func.isRequired,
  onRetry: PropTypes.func.isRequired,
  onEdit: PropTypes.func,
  onEditCrop: PropTypes.func
};

ImagePreviewStep.defaultProps = {
  draft: null,
  error: '',
  loading: false,
  onEdit: null,
  onEditCrop: null
};

export default ImagePreviewStep;
