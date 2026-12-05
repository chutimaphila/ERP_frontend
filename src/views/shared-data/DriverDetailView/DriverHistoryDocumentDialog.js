import React, {
  useEffect,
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
  Grid,
  IconButton,
  Typography,
  makeStyles
} from '@material-ui/core';
import { X as CloseIcon } from 'react-feather';
import { buildDriverHistoryDocumentHtml } from 'src/utils/exportDriverPdf';

const useStyles = makeStyles((theme) => ({
  preview: {
    width: '100%',
    height: '76vh',
    maxHeight: 920,
    minHeight: 560,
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
  signaturePanel: {
    padding: theme.spacing(2),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius
  },
  signatureActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: theme.spacing(1)
  }
}));

function DriverHistoryDocumentDialog({
  open,
  driver,
  photoUrl,
  onClose
}) {
  const classes = useStyles();
  const canvasRef = useRef(null);
  const previewRef = useRef(null);
  const isDrawing = useRef(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [canvasKey, setCanvasKey] = useState(0);

  useEffect(() => {
    if (!open) return;
    setSignatureDataUrl('');
    isDrawing.current = false;
    setCanvasKey((key) => key + 1);
  }, [open]);

  const documentHtml = useMemo(() => buildDriverHistoryDocumentHtml(driver, {
    photoUrl,
    signatureDataUrl
  }), [driver, photoUrl, signatureDataUrl]);

  useEffect(() => {
    if (!open || !previewRef.current) return;
    const previewFrame = previewRef.current;
    const previewDocument = previewFrame.contentDocument
      || (previewFrame.contentWindow && previewFrame.contentWindow.document);
    if (!previewDocument) return;
    previewDocument.open();
    previewDocument.write(documentHtml);
    previewDocument.close();
  }, [documentHtml, open]);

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
  };

  const printDocument = () => {
    const previewWindow = previewRef.current && previewRef.current.contentWindow;
    if (previewWindow) {
      previewWindow.focus();
      previewWindow.print();
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xl"
      scroll="paper"
      aria-labelledby="driver-history-document-title"
    >
      <DialogTitle id="driver-history-document-title">
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <span>จัดการเอกสารประวัติผู้ประจำรถ</span>
          <IconButton aria-label="ปิดหน้าต่างจัดการเอกสาร" onClick={onClose} size="small">
            <CloseIcon size={20} />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={2}>
          <Grid item xs={12} lg={8}>
            <iframe
              ref={previewRef}
              className={classes.preview}
              src="about:blank"
              title="ตัวอย่างแบบประวัติผู้ประจำรถ"
            />
          </Grid>
          <Grid item xs={12} lg={4}>
            <Box className={classes.signaturePanel}>
              <Typography variant="subtitle1" gutterBottom>
                ลงลายเซ็นผู้รายงาน
              </Typography>
              <Typography variant="body2" color="textSecondary" gutterBottom>
                ใช้เมาส์หรือหน้าจอสัมผัสเพื่อลงลายเซ็น ลายเซ็นจะแสดงในตัวอย่างเอกสาร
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
            </Box>
          </Grid>
        </Grid>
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
