import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Dialog, DialogContent, IconButton, Typography, makeStyles
} from '@material-ui/core';
import CameraAltIcon from '@material-ui/icons/CameraAlt';
import PhotoLibraryIcon from '@material-ui/icons/PhotoLibrary';
import DeleteOutlineIcon from '@material-ui/icons/DeleteOutline';
import { Alert } from '@material-ui/lab';
import { fetchInspectionImage } from 'src/services/vehicleInspectionRecordService';

let nextControlId = 1;

const useStyles = makeStyles((theme) => ({
  root: { minWidth: 0 },
  actions: {
    display: 'flex',
    gap: theme.spacing(1),
    flexWrap: 'nowrap'
  },
  attachmentAction: {
    flex: '1 1 50%',
    minWidth: 0,
    minHeight: 80,
    textTransform: 'none',
    '& .MuiButton-label': { flexDirection: 'column', gap: theme.spacing(0.5) },
    '& .MuiButton-startIcon': { margin: 0 }
  },
  fileInput: {
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    border: 0
  },
  gallery: {
    display: 'flex', flexWrap: 'wrap', gap: theme.spacing(1), marginTop: theme.spacing(1.5)
  },
  thumbnail: {
    width: 88,
    height: 88,
    objectFit: 'cover',
    borderRadius: theme.spacing(0.75),
    border: `1px solid ${theme.palette.divider}`
  },
  imageItem: { position: 'relative', width: 88 },
  imageButton: {
    display: 'block', width: '100%', padding: 0, border: 0, background: 'none', cursor: 'zoom-in'
  },
  removeButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 32,
    height: 32,
    color: theme.palette.error.dark,
    backgroundColor: theme.palette.background.paper,
    boxShadow: theme.shadows[2]
  },
  previewImage: {
    display: 'block', maxWidth: 'min(90vw, 1100px)', maxHeight: '80vh', margin: '0 auto'
  },
  fileSize: { display: 'block', textAlign: 'center' }
}));

function ImageThumbnail({
  attachment, onPreview, readOnly, onRemove, classes
}) {
  const [objectUrl, setObjectUrl] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  useEffect(() => {
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return undefined;
    let active = true;
    let url = '';
    const show = (blob) => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setObjectUrl(url);
    };
    if (attachment.blob) {
      show(attachment.blob);
    } else if (attachment.serverId) {
      // saved image: fetched with the session cookie
      fetchInspectionImage(attachment.serverId)
        .then(show)
        .catch(() => active && setLoadFailed(true));
    }
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [attachment.blob, attachment.serverId]);

  if (loadFailed) {
    return <Typography variant="caption" color="error">โหลดรูปไม่สำเร็จ</Typography>;
  }
  if (!objectUrl) return null;
  return (
    <Box className={classes.imageItem}>
      <button
        className={classes.imageButton}
        type="button"
        onClick={() => onPreview(objectUrl, attachment.fileName)}
        aria-label={`ดูรูป ${attachment.fileName}`}
      >
        <img className={classes.thumbnail} src={objectUrl} alt={attachment.fileName || 'รูปประกอบการตรวจ'} />
      </button>
      <Typography className={classes.fileSize} variant="caption" color="textSecondary">
        {(attachment.size / 1024).toFixed(0)}
        {' '}
        KB
      </Typography>
      {!readOnly && (
        <IconButton
          className={classes.removeButton}
          size="small"
          onClick={() => onRemove(attachment.id)}
          aria-label={`ลบรูป ${attachment.fileName}`}
        >
          <DeleteOutlineIcon fontSize="small" />
        </IconButton>
      )}
    </Box>
  );
}

ImageThumbnail.propTypes = {
  attachment: PropTypes.shape({
    id: PropTypes.string.isRequired,
    blob: PropTypes.object,
    serverId: PropTypes.number,
    fileName: PropTypes.string,
    size: PropTypes.number.isRequired
  }).isRequired,
  onPreview: PropTypes.func.isRequired,
  readOnly: PropTypes.bool.isRequired,
  onRemove: PropTypes.func.isRequired,
  classes: PropTypes.object.isRequired
};

function ImageAttachments({
  attachments, onAddFiles, onRemove, processing, error, readOnly
}) {
  const classes = useStyles();
  const controlId = useMemo(() => `inspection-image-${nextControlId++}`, []);
  const [preview, setPreview] = useState(null);
  const handleFiles = (event) => {
    const { target } = event;
    const files = Array.from(target.files || []);
    target.value = '';
    if (files.length) onAddFiles(files);
  };

  return (
    <Box className={classes.root}>
      {!readOnly && (
        <>
          <Box className={classes.actions}>
            <Button className={classes.attachmentAction} component="label" variant="outlined" disabled={processing} startIcon={<CameraAltIcon />}>
              ถ่ายภาพ
              <input
                id={`${controlId}-camera`}
                className={classes.fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handleFiles}
                aria-label="ถ่ายภาพ"
              />
            </Button>
            <Button className={classes.attachmentAction} component="label" variant="outlined" disabled={processing} startIcon={<PhotoLibraryIcon />}>
              เลือกจากคลัง
              <input
                id={`${controlId}-gallery`}
                className={classes.fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFiles}
                aria-label="เลือกภาพจากคลัง"
              />
            </Button>
          </Box>
          {processing && <Typography variant="caption" role="status">กำลังประมวลผลและบีบอัดรูปภาพ…</Typography>}
          {error && <Alert severity="error" role="alert">{error}</Alert>}
        </>
      )}
      {attachments.length > 0 && (
        <Box className={classes.gallery} aria-label="รูปประกอบการตรวจ">
          {attachments.map((attachment) => (
            <ImageThumbnail
              key={attachment.id}
              attachment={attachment}
              onPreview={(url, title) => setPreview({ url, title })}
              onRemove={onRemove}
              readOnly={readOnly}
              classes={classes}
            />
          ))}
        </Box>
      )}
      <Dialog open={Boolean(preview)} onClose={() => setPreview(null)} maxWidth="lg">
        {preview && (
          <DialogContent>
            <img className={classes.previewImage} src={preview.url} alt={preview.title || 'รูปประกอบการตรวจ'} />
          </DialogContent>
        )}
      </Dialog>
    </Box>
  );
}

ImageAttachments.propTypes = {
  attachments: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string.isRequired,
    fileName: PropTypes.string,
    size: PropTypes.number.isRequired,
    blob: PropTypes.object,
    serverId: PropTypes.number
  })),
  onAddFiles: PropTypes.func,
  onRemove: PropTypes.func,
  processing: PropTypes.bool,
  error: PropTypes.string,
  readOnly: PropTypes.bool
};
ImageAttachments.defaultProps = {
  attachments: [], onAddFiles: () => {}, onRemove: () => {}, processing: false, error: '', readOnly: false
};

export default ImageAttachments;
