import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Slider,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import CameraAltOutlinedIcon from '@material-ui/icons/CameraAltOutlined';
import PhotoLibraryOutlinedIcon from '@material-ui/icons/PhotoLibraryOutlined';
import RotateLeftOutlinedIcon from '@material-ui/icons/RotateLeftOutlined';
import RotateRightOutlinedIcon from '@material-ui/icons/RotateRightOutlined';
import { Alert } from '@material-ui/lab';
import { compressInspectionImage, getImageErrorMessage } from '../imageCompression';

const useStyles = makeStyles((theme) => ({
  slotCard: { height: '100%' },
  signaturePreview: {
    minHeight: 82,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    margin: theme.spacing(1, 0),
    padding: theme.spacing(1),
    border: `1px dashed ${theme.palette.primary.light}`,
    backgroundColor: '#F1F8FA'
  },
  signatureImage: { maxWidth: '100%', maxHeight: 120, objectFit: 'contain' },
  actions: { display: 'flex', flexWrap: 'wrap', gap: theme.spacing(1) },
  input: { display: 'none' },
  imageStage: {
    minHeight: 250,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing(1),
    border: `1px solid ${theme.palette.divider}`,
    backgroundColor: '#F4F6F7'
  },
  stageImage: {
    display: 'block', maxWidth: '100%', maxHeight: 360, objectFit: 'contain'
  },
  slider: { padding: theme.spacing(1, 2) },
  cropField: { minWidth: 0 },
  error: { marginTop: theme.spacing(1) }
}));

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('ไม่สามารถเปิดภาพที่เลือกได้'));
    image.src = url;
  });
}

async function renderSignature(sourceUrl, options) {
  const image = await loadImage(sourceUrl);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  const left = Math.min(40, Math.max(0, Number(options.cropLeft) || 0)) / 100;
  const top = Math.min(40, Math.max(0, Number(options.cropTop) || 0)) / 100;
  const right = Math.min(40, Math.max(0, Number(options.cropRight) || 0)) / 100;
  const bottom = Math.min(40, Math.max(0, Number(options.cropBottom) || 0)) / 100;
  const cropX = Math.round(sourceWidth * left);
  const cropY = Math.round(sourceHeight * top);
  const cropWidth = Math.max(1, Math.round(sourceWidth * (1 - left - right)));
  const cropHeight = Math.max(1, Math.round(sourceHeight * (1 - top - bottom)));
  const rotation = ((options.rotation % 360) + 360) % 360;
  const swapDimensions = rotation === 90 || rotation === 270;
  const canvas = document.createElement('canvas');
  canvas.width = swapDimensions ? cropHeight : cropWidth;
  canvas.height = swapDimensions ? cropWidth : cropHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('เบราว์เซอร์นี้ไม่รองรับการปรับภาพ');

  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((rotation * Math.PI) / 180);
  context.filter = `contrast(${options.contrast}%)${options.grayscale ? ' grayscale(1)' : ''}`;
  context.drawImage(
    image,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    -cropWidth / 2,
    -cropHeight / 2,
    cropWidth,
    cropHeight
  );
  context.filter = 'none';

  if (options.cleanup > 0) {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const threshold = 255 - Number(options.cleanup);
    for (let index = 0; index < pixels.data.length; index += 4) {
      if (pixels.data[index] >= threshold
        && pixels.data[index + 1] >= threshold
        && pixels.data[index + 2] >= threshold) pixels.data[index + 3] = 0;
    }
    context.putImageData(pixels, 0, 0);
  }
  return canvas.toDataURL('image/png');
}

function SignatureScanner({
  documentId, slots, signatures, onChange
}) {
  const classes = useStyles();
  const [activeSlot, setActiveSlot] = useState(null);
  const [sourceUrl, setSourceUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [adjustments, setAdjustments] = useState({
    cropLeft: 0,
    cropTop: 0,
    cropRight: 0,
    cropBottom: 0,
    rotation: 0,
    contrast: 100,
    cleanup: 0,
    grayscale: false
  });
  const sourceUrlRef = useRef('');
  const keys = (slotId) => `${documentId}:${slotId}`;

  const revokeSource = () => {
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    sourceUrlRef.current = '';
  };

  useEffect(() => () => {
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
  }, []);

  const closeScanner = () => {
    revokeSource();
    setSourceUrl('');
    setPreviewUrl('');
    setActiveSlot(null);
    setError('');
  };

  const chooseImage = async (event, slot) => {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    setError('');
    try {
      const compressed = await compressInspectionImage(file);
      revokeSource();
      const url = URL.createObjectURL(compressed.blob);
      sourceUrlRef.current = url;
      setSourceUrl(url);
      setPreviewUrl(url);
      setActiveSlot(slot);
      setAdjustments({
        cropLeft: 0,
        cropTop: 0,
        cropRight: 0,
        cropBottom: 0,
        rotation: 0,
        contrast: 100,
        cleanup: 0,
        grayscale: false
      });
    } catch (imageError) {
      setError(getImageErrorMessage(imageError));
    }
  };

  const applyAdjustments = async () => {
    try {
      setError('');
      setPreviewUrl(await renderSignature(sourceUrl, adjustments));
    } catch (processingError) {
      setError(processingError.message || 'ปรับภาพไม่สำเร็จ');
    }
  };

  const confirmImage = async () => {
    if (!activeSlot || !previewUrl) return;
    setSaving(true);
    try {
      const signature = await renderSignature(sourceUrl, adjustments);
      onChange({ ...signatures, [keys(activeSlot.id)]: signature });
      closeScanner();
    } catch (processingError) {
      setError(processingError.message || 'บันทึกภาพลายเซ็นไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  const removeSignature = (slotId) => {
    const next = { ...signatures };
    delete next[keys(slotId)];
    onChange(next);
  };

  const setCropValue = (name, value) => {
    const number = Math.min(40, Math.max(0, Number(value) || 0));
    setAdjustments((current) => ({ ...current, [name]: number }));
  };

  return (
    <>
      <Grid container spacing={2}>
        {slots.map((slot) => {
          const image = signatures[keys(slot.id)];
          const uploadId = `signature-upload-${documentId}-${slot.id}`;
          const cameraId = `signature-camera-${documentId}-${slot.id}`;
          return (
            <Grid item xs={12} key={slot.id}>
              <Card className={classes.slotCard}>
                <CardContent>
                  <Typography variant="subtitle1">{slot.label}</Typography>
                  <Box className={classes.signaturePreview}>
                    {image
                      ? <img className={classes.signatureImage} src={image} alt={`ลายเซ็น ${slot.label}`} />
                      : <Typography color="textSecondary">ยังไม่มีลายเซ็น</Typography>}
                  </Box>
                  <Box className={classes.actions}>
                    <Button component="label" variant="outlined" startIcon={<PhotoLibraryOutlinedIcon />}>
                      {image ? 'แทนที่' : 'อัปโหลดรูปลายเซ็น'}
                      <input
                        className={classes.input}
                        id={uploadId}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        aria-label={`อัปโหลดลายเซ็น ${slot.label}`}
                        onChange={(event) => chooseImage(event, slot)}
                      />
                    </Button>
                    <Button component="label" variant="outlined" startIcon={<CameraAltOutlinedIcon />}>
                      ถ่ายภาพ
                      <input
                        className={classes.input}
                        id={cameraId}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        capture="environment"
                        aria-label={`ถ่ายภาพลายเซ็น ${slot.label}`}
                        onChange={(event) => chooseImage(event, slot)}
                      />
                    </Button>
                    {image && <Button color="secondary" onClick={() => removeSignature(slot.id)}>ลบ</Button>}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      <Dialog open={Boolean(activeSlot)} onClose={closeScanner} fullWidth maxWidth="lg">
        <DialogTitle>
          ปรับภาพลายเซ็น ·
          {activeSlot && activeSlot.label}
        </DialogTitle>
        <DialogContent>
          {error && <Alert className={classes.error} severity="error">{error}</Alert>}
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2">ภาพต้นฉบับ</Typography>
              <Box className={classes.imageStage}>
                {sourceUrl && <img className={classes.stageImage} src={sourceUrl} alt="ภาพลายเซ็นต้นฉบับ" />}
              </Box>
            </Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2">หลังปรับภาพ</Typography>
              <Box className={classes.imageStage}>
                {previewUrl && <img className={classes.stageImage} src={previewUrl} alt="ภาพลายเซ็นหลังปรับ" />}
              </Box>
            </Grid>
          </Grid>
          <Box mt={2}>
            <Typography variant="subtitle2">ตัดขอบภาพ (%)</Typography>
            <Grid container spacing={1}>
              {['cropLeft', 'cropTop', 'cropRight', 'cropBottom'].map((name) => (
                <Grid item xs={6} sm={3} key={name}>
                  <TextField
                    className={classes.cropField}
                    fullWidth
                    type="number"
                    size="small"
                    variant="outlined"
                    label={{
                      cropLeft: 'ซ้าย', cropTop: 'บน', cropRight: 'ขวา', cropBottom: 'ล่าง'
                    }[name]}
                    inputProps={{
                      min: 0,
                      max: 40,
                      'aria-label': `ตัดขอบ${{
                        cropLeft: 'ซ้าย', cropTop: 'บน', cropRight: 'ขวา', cropBottom: 'ล่าง'
                      }[name]}`
                    }}
                    value={adjustments[name]}
                    onChange={(event) => setCropValue(name, event.target.value)}
                  />
                </Grid>
              ))}
            </Grid>
          </Box>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={4}>
              <Typography>
                ความคมชัด ·
                {adjustments.contrast}
                %
              </Typography>
              <Slider className={classes.slider} value={adjustments.contrast} min={50} max={200} onChange={(event, value) => setAdjustments((current) => ({ ...current, contrast: value }))} aria-label="ปรับความคมชัด" />
            </Grid>
            <Grid item xs={12} sm={4}>
              <Typography>
                ล้างพื้นหลัง ·
                {adjustments.cleanup}
              </Typography>
              <Slider className={classes.slider} value={adjustments.cleanup} min={0} max={70} onChange={(event, value) => setAdjustments((current) => ({ ...current, cleanup: value }))} aria-label="ล้างพื้นหลัง" />
            </Grid>
            <Grid item xs={12} sm={4}>
              <Box display="flex" alignItems="center">
                <Checkbox
                  checked={adjustments.grayscale}
                  onChange={(event) => setAdjustments((current) => ({
                    ...current,
                    grayscale: event.target.checked
                  }))}
                  inputProps={{ 'aria-label': 'แปลงเป็นขาวดำ' }}
                />
                <Typography>ขาวดำ</Typography>
              </Box>
            </Grid>
          </Grid>
          <Box className={classes.actions} mt={1}>
            <Button
              startIcon={<RotateLeftOutlinedIcon />}
              onClick={() => setAdjustments((current) => ({
                ...current,
                rotation: current.rotation - 90
              }))}
            >
              หมุนซ้าย
            </Button>
            <Button
              startIcon={<RotateRightOutlinedIcon />}
              onClick={() => setAdjustments((current) => ({
                ...current,
                rotation: current.rotation + 90
              }))}
            >
              หมุนขวา
            </Button>
            <Button onClick={() => {
              setAdjustments({
                cropLeft: 0,
                cropTop: 0,
                cropRight: 0,
                cropBottom: 0,
                rotation: 0,
                contrast: 100,
                cleanup: 0,
                grayscale: false
              });
              setPreviewUrl(sourceUrl);
            }}
            >
              ต้นฉบับ
            </Button>
            <Button color="primary" variant="outlined" onClick={applyAdjustments}>ปรับภาพตัวอย่าง</Button>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeScanner}>ยกเลิก</Button>
          <Button
            color="primary"
            variant="contained"
            disabled={!previewUrl || saving}
            onClick={confirmImage}
          >
            ใช้ลายเซ็นนี้
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

SignatureScanner.propTypes = {
  documentId: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  signatures: PropTypes.object.isRequired,
  slots: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired
  })).isRequired
};

export default SignatureScanner;
