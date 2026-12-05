import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Typography,
  makeStyles
} from '@material-ui/core';
import {
  Camera as CameraIcon,
  Image as ImageIcon,
  X as CloseIcon
} from 'react-feather';
import {
  A4_PREVIEW_WIDTH_PX,
  buildDriverHistoryDocumentHtml
} from 'src/utils/exportDriverPdf';

const useStyles = makeStyles((theme) => ({
  dialogRoot: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: 'auto',
    height: 'auto',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    zIndex: theme.zIndex.modal + 10
  },
  dialogPaper: {
    display: 'flex',
    flexDirection: 'column',
    width: 'calc(100% - 16px)',
    maxWidth: 'none',
    height: '100%',
    maxHeight: '100%',
    margin: '0 8px'
  },
  preview: {
    width: '100%',
    minWidth: 0,
    boxSizing: 'border-box',
    height: '100%',
    minHeight: 0,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: '#fff'
  },
  content: {
    flex: '1 1 0',
    height: 0,
    minHeight: 0,
    overflow: 'hidden',
    backgroundColor: '#edf2f6',
    padding: theme.spacing(2.5)
  },
  previewGrid: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 2fr) minmax(280px, 0.8fr)',
    gridTemplateRows: 'minmax(0, 1fr)',
    gap: theme.spacing(2),
    width: '100%',
    minWidth: 0,
    flex: '1 1 auto',
    minHeight: 0,
    height: '100%',
    [theme.breakpoints.down('md')]: {
      gridTemplateColumns: 'minmax(0, 1fr)',
      gridTemplateRows: 'minmax(420px, 65vh) auto',
      height: 'auto',
      overflowY: 'auto'
    }
  },
  previewSurface: {
    display: 'flex',
    justifyContent: 'center',
    width: '100%',
    minWidth: 0,
    height: '100%',
    minHeight: 0,
    padding: theme.spacing(2),
    boxSizing: 'border-box',
    borderRadius: theme.shape.borderRadius,
    backgroundColor: '#e1e8ed'
  },
  signatureColumn: {
    minWidth: 0,
    height: '100%',
    minHeight: 0,
    overflowY: 'auto',
    padding: theme.spacing(2),
    boxSizing: 'border-box',
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: '#fff'
  },
  signaturePad: {
    display: 'block',
    width: '100%',
    height: 180,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: '#fff',
    touchAction: 'none',
    cursor: 'crosshair'
  },
  signaturePreview: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    minHeight: 92,
    marginBottom: theme.spacing(1),
    border: '1px dashed #38a9d1',
    backgroundColor: '#f1f8fa',
    color: theme.palette.text.secondary,
    '& img': {
      maxWidth: '100%',
      maxHeight: 84,
      objectFit: 'contain'
    }
  },
  signatureUploadActions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(1)
  },
  signaturePanel: {
    padding: theme.spacing(2),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 16,
    boxShadow: '0 1px 2px rgba(16, 24, 40, 0.08)'
  },
  signatureActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: theme.spacing(1)
  },
}));

function DriverHistoryDocumentDialog({
  open,
  driver,
  photoUrl,
  onClose
}) {
  const classes = useStyles();
  const driverCode = driver && driver.CODE;
  const canvasRef = useRef(null);
  const previewRef = useRef(null);
  const previewSurfaceRef = useRef(null);
  const uploadInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const fileReaderRef = useRef(null);
  const activeDriverCodeRef = useRef(driverCode);
  const isDrawing = useRef(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [attachedSignatureDataUrl, setAttachedSignatureDataUrl] = useState('');
  const [canvasKey, setCanvasKey] = useState(0);
  const [dialogBounds, setDialogBounds] = useState(null);
  const [previewScale, setPreviewScale] = useState(1);
  activeDriverCodeRef.current = driverCode;

  useLayoutEffect(() => {
    if (!open) return undefined;

    const mainContent = document.querySelector('[data-dashboard-main-content]');
    if (!mainContent) {
      setDialogBounds(null);
      return undefined;
    }

    const updateDialogBounds = () => {
      const rect = mainContent.getBoundingClientRect();
      const bounds = {
        left: Math.max(0, rect.left),
        top: 0,
        right: Math.max(0, window.innerWidth - rect.right),
        bottom: 0
      };
      setDialogBounds((previous) => (
        previous
        && previous.left === bounds.left
        && previous.top === bounds.top
        && previous.right === bounds.right
        && previous.bottom === bounds.bottom
          ? previous
          : bounds
      ));
    };

    updateDialogBounds();
    const observer = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(updateDialogBounds);
    if (observer) observer.observe(mainContent);
    window.addEventListener('resize', updateDialogBounds);
    window.addEventListener('scroll', updateDialogBounds, true);

    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener('resize', updateDialogBounds);
      window.removeEventListener('scroll', updateDialogBounds, true);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !previewSurfaceRef.current) return undefined;

    const updatePreviewScale = () => {
      const availableWidth = previewSurfaceRef.current.clientWidth - 34;
      const scale = Math.max(0.1, Math.min(1, availableWidth / A4_PREVIEW_WIDTH_PX));
      setPreviewScale((previous) => (
        Math.abs(previous - scale) < 0.001 ? previous : scale
      ));
    };

    updatePreviewScale();
    const observer = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(updatePreviewScale);
    if (observer) observer.observe(previewSurfaceRef.current);
    window.addEventListener('resize', updatePreviewScale);

    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener('resize', updatePreviewScale);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setSignatureDataUrl('');
      setAttachedSignatureDataUrl('');
      isDrawing.current = false;
      setCanvasKey((key) => key + 1);
    }
  }, [open, driverCode]);

  useEffect(() => () => {
    if (fileReaderRef.current) {
      fileReaderRef.current.abort();
      fileReaderRef.current = null;
    }
  }, [driverCode]);

  const documentHtml = useMemo(() => buildDriverHistoryDocumentHtml(driver, {
    photoUrl,
    signatureDataUrl: attachedSignatureDataUrl || signatureDataUrl,
    preview: true,
    previewScale
  }), [driver, photoUrl, signatureDataUrl, attachedSignatureDataUrl, previewScale]);

  const getCanvasPoint = (event) => {
    const canvas = canvasRef.current;
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * (canvas.width / bounds.width),
      y: (event.clientY - bounds.top) * (canvas.height / bounds.height)
    };
  };

  const handlePointerDown = (event) => {
    if (!canvasRef.current) return;
    event.preventDefault();
    setAttachedSignatureDataUrl('');
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    if (!context) return;
    const point = getCanvasPoint(event);
    context.strokeStyle = '#172b4d';
    context.lineWidth = 3;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(point.x, point.y);
    isDrawing.current = true;
    if (event.currentTarget.setPointerCapture) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const handlePointerMove = (event) => {
    if (!isDrawing.current || !canvasRef.current) return;
    event.preventDefault();
    const context = canvasRef.current.getContext('2d');
    if (!context) return;
    const point = getCanvasPoint(event);
    context.lineTo(point.x, point.y);
    context.stroke();
  };

  const handlePointerUp = (event) => {
    if (!isDrawing.current || !canvasRef.current) return;
    isDrawing.current = false;
    if (typeof canvasRef.current.toDataURL === 'function') {
      setSignatureDataUrl(canvasRef.current.toDataURL('image/png'));
    }
    if (event.currentTarget.releasePointerCapture) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const clearSignature = () => {
    if (canvasRef.current) {
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (context) context.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSignatureDataUrl('');
    setAttachedSignatureDataUrl('');
  };

  const handleSignatureFile = (event) => {
    const input = event.currentTarget;
    const [file] = input.files || [];
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      input.value = '';
      return;
    }
    const ownerCode = driver && driver.CODE;
    const reader = new FileReader();
    fileReaderRef.current = reader;
    reader.onload = () => {
      if (activeDriverCodeRef.current === ownerCode && typeof reader.result === 'string') {
        setAttachedSignatureDataUrl(reader.result);
        setSignatureDataUrl('');
      }
      if (fileReaderRef.current === reader) fileReaderRef.current = null;
    };
    reader.onerror = () => {
      if (fileReaderRef.current === reader) fileReaderRef.current = null;
    };
    reader.readAsDataURL(file);
    input.value = '';
  };

  const printDocument = () => {
    const previewWindow = previewRef.current && previewRef.current.contentWindow;
    if (previewWindow) {
      previewWindow.focus();
      previewWindow.print();
    }
  };

  const handlePreviewLoad = () => {
    const previewWindow = previewRef.current && previewRef.current.contentWindow;
    const previewDocument = previewWindow && previewWindow.document;
    if (!previewWindow || !previewDocument) return;
    previewWindow.scrollTo(0, 0);
    previewDocument.documentElement.scrollTop = 0;
    previewDocument.documentElement.scrollLeft = 0;
    if (previewDocument.body) {
      previewDocument.body.scrollTop = 0;
      previewDocument.body.scrollLeft = 0;
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      scroll="paper"
      style={{
        position: 'fixed',
        ...(dialogBounds || {
          left: 0,
          top: 0,
          right: 0,
          bottom: 0
        })
      }}
      classes={{ root: classes.dialogRoot, paper: classes.dialogPaper }}
      aria-labelledby="driver-history-document-title"
    >
      <DialogTitle id="driver-history-document-title">
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <span>ออกเอกสารประวัติผู้ประจำรถ</span>
          <IconButton aria-label="ปิดหน้าต่างจัดการเอกสาร" onClick={onClose} size="small">
            <CloseIcon size={20} />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent dividers className={classes.content}>
        <Box className={classes.previewGrid}>
          <Box ref={previewSurfaceRef} className={classes.previewSurface}>
            <iframe
              ref={previewRef}
              className={classes.preview}
              srcDoc={documentHtml}
              title="ตัวอย่างแบบประวัติผู้ประจำรถ"
              onLoad={handlePreviewLoad}
            />
          </Box>
          <Box className={classes.signatureColumn}>
            <Typography variant="h6" gutterBottom>
              ลายเซ็นเอกสาร
            </Typography>
            <Typography variant="body2" color="textSecondary" paragraph>
              แนบภาพลายเซ็น ถ่ายภาพ หรือเซ็นด้วยมือ ลายเซ็นจะแสดงบนเอกสารตัวอย่าง
            </Typography>
            <Paper className={classes.signaturePanel} elevation={0}>
              <Typography variant="subtitle1" gutterBottom>
                ผู้รายงาน
              </Typography>
              <Box className={classes.signaturePreview}>
                {attachedSignatureDataUrl ? (
                  <img src={attachedSignatureDataUrl} alt="ลายเซ็นที่แนบ" />
                ) : (
                  <Typography variant="body2">
                    {signatureDataUrl ? 'ลงลายเซ็นด้วยมือแล้ว' : 'ยังไม่มีลายเซ็น'}
                  </Typography>
                )}
              </Box>
              <input
                ref={uploadInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleSignatureFile}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={handleSignatureFile}
              />
              <Box className={classes.signatureUploadActions}>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<ImageIcon size={16} />}
                  onClick={() => uploadInputRef.current && uploadInputRef.current.click()}
                >
                  อัปโหลด
                </Button>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<CameraIcon size={16} />}
                  onClick={() => cameraInputRef.current && cameraInputRef.current.click()}
                >
                  ถ่ายภาพ
                </Button>
              </Box>
              <Typography variant="subtitle2" color="textSecondary" style={{ margin: '16px 0 8px' }}>
                หรือเซ็นด้วยมือ
              </Typography>
              <canvas
                key={canvasKey}
                ref={canvasRef}
                className={classes.signaturePad}
                width={640}
                height={240}
                aria-label="พื้นที่สำหรับลงลายเซ็น"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={handlePointerUp}
              />
              <Box className={classes.signatureActions}>
                <Button onClick={clearSignature} color="default">
                  ล้างลายเซ็น
                </Button>
              </Box>
            </Paper>
          </Box>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ปิด</Button>
        <Button onClick={printDocument} color="primary" variant="contained">
          พิมพ์ / บันทึก PDF
        </Button>
      </DialogActions>
    </Dialog>
  );
}

DriverHistoryDocumentDialog.propTypes = {
  driver: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  open: PropTypes.bool.isRequired,
  photoUrl: PropTypes.string
};

export default DriverHistoryDocumentDialog;
