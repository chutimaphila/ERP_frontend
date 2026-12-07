/* eslint-disable max-len */
import React, {
  useCallback, useEffect, useRef, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  makeStyles,
  Typography
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import {
  RotateCcw as RotateLeftIcon,
  RotateCw as RotateRightIcon,
  RefreshCw as RefreshIcon
} from 'react-feather';
import {
  DEFAULT_CROP_INSET,
  rotateQuadrilateral
} from 'src/utils/imageProcessing/documentGeometry';
import {
  loadImageFile,
  releaseImageDraft
} from 'src/utils/imageProcessing/imageLoader';
import {
  processPerspectiveCrop,
  releasePerspectiveBase
} from 'src/utils/imageProcessing/perspectiveTransform';
import {
  createOptimizedSignatureDraft,
  DEFAULT_ENHANCEMENT_SETTINGS
} from 'src/utils/imageProcessing/imageEnhancement';
import { toRectangularCrop } from 'src/utils/imageProcessing/cropGeometry';
import DocumentCropEditor from './DocumentCropEditor';
import ImageCaptureStep from './ImageCaptureStep';
import ImageEnhancementStep from './ImageEnhancementStep';
import ImagePreviewStep from './ImagePreviewStep';

const useStyles = makeStyles((theme) => ({
  paper: {
    width: 'min(760px, calc(100% - 24px))',
    margin: theme.spacing(1.5),
    [theme.breakpoints.down('xs')]: {
      width: 'calc(100% - 16px)',
      margin: theme.spacing(1)
    }
  },
  content: {
    minWidth: 0,
    overflowX: 'hidden'
  },
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.spacing(0.5),
    marginTop: theme.spacing(1),
    '& button': { minWidth: 44, minHeight: 44 }
  },
  cropTools: {
    display: 'grid',
    width: '100%',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    alignItems: 'stretch',
    gap: theme.spacing(0.5),
    '& button': { width: '100%' },
    [theme.breakpoints.down('xs')]: {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      '& button:nth-child(3)': { gridColumn: '1 / -1' }
    }
  },
  cropModeToolbar: {
    display: 'grid',
    width: '100%',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    alignItems: 'stretch',
    gap: theme.spacing(0.5),
    '& > button': { width: '100%' },
    [theme.breakpoints.down('xs')]: {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      '& > button': { gridColumn: '1 / -1' }
    }
  },
  cropModeActions: {
    display: 'grid',
    gridColumn: '1 / span 2',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: theme.spacing(0.5),
    '& button': { width: '100%' },
    [theme.breakpoints.down('xs')]: { gridColumn: '1 / -1' }
  },
  cropModeDescriptions: {
    display: 'grid',
    gridTemplateColumns: '1fr',
    gap: theme.spacing(1),
    marginTop: theme.spacing(0.5),
    '& p': { margin: 0, fontSize: '0.75rem', lineHeight: 1.35 }
  },
  progress: {
    marginTop: theme.spacing(1)
  }
}));

function makeDefaultCrop(inset = DEFAULT_CROP_INSET) {
  return [
    { x: inset, y: inset },
    { x: 1 - inset, y: inset },
    { x: 1 - inset, y: 1 - inset },
    { x: inset, y: 1 - inset }
  ];
}

function DocumentScannerDialog({ open, onClose, onConfirm }) {
  const classes = useStyles();
  const [stage, setStage] = useState('capture');
  const [sourceImage, setSourceImage] = useState(null);
  const [baseImage, setBaseImage] = useState(null);
  const [processedImage, setProcessedImage] = useState(null);
  const [enhancementSettings, setEnhancementSettings] = useState(
    DEFAULT_ENHANCEMENT_SETTINGS
  );
  const [points, setPoints] = useState(makeDefaultCrop);
  const [cropMode, setCropMode] = useState('perspective');
  const [rotation, setRotation] = useState(0);
  const [geometryValid, setGeometryValid] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const requestId = useRef(0);
  const abortController = useRef(null);
  const mounted = useRef(false);

  const cancelWork = useCallback(() => {
    requestId.current += 1;
    if (abortController.current) abortController.current.abort();
    abortController.current = null;
    setLoading(false);
  }, []);

  const resetScanner = useCallback(() => {
    cancelWork();
    setStage('capture');
    setSourceImage(null);
    setBaseImage(null);
    setProcessedImage(null);
    setEnhancementSettings({ ...DEFAULT_ENHANCEMENT_SETTINGS });
    setPoints(makeDefaultCrop());
    setCropMode('perspective');
    setRotation(0);
    setGeometryValid(false);
    setProgress(0);
    setError('');
  }, [cancelWork]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      requestId.current += 1;
      if (abortController.current) abortController.current.abort();
      abortController.current = null;
    };
  }, []);

  useEffect(() => () => releaseImageDraft(sourceImage), [sourceImage]);
  useEffect(() => () => releasePerspectiveBase(baseImage), [baseImage]);
  useEffect(() => () => releaseImageDraft(processedImage), [processedImage]);
  useEffect(() => {
    if (!open) resetScanner();
  }, [open, resetScanner]);

  const processFile = useCallback(async (file) => {
    cancelWork();
    const currentRequestId = requestId.current + 1;
    requestId.current = currentRequestId;
    const controller = new AbortController();
    abortController.current = controller;
    setLoading(true);
    setError('');
    try {
      const result = await loadImageFile(file, {
        signal: controller.signal,
        includeDataUri: false
      });
      if (!mounted.current || requestId.current !== currentRequestId
        || controller.signal.aborted) {
        releaseImageDraft(result);
        return;
      }
      setProcessedImage(null);
      setSourceImage(result);
      setPoints(makeDefaultCrop());
      setRotation(0);
      setGeometryValid(true);
      setStage('crop');
    } catch (loadError) {
      if (loadError.name !== 'AbortError' && mounted.current
        && requestId.current === currentRequestId) {
        setError(loadError.message || 'ไม่สามารถอ่านภาพได้');
      }
    } finally {
      if (requestId.current === currentRequestId) {
        abortController.current = null;
        if (mounted.current) {
          setLoading(false);
        }
      }
    }
  }, [cancelWork]);

  const rotate = useCallback((degrees) => {
    if (!sourceImage) return;
    setPoints((current) => rotateQuadrilateral(current, degrees));
    setRotation((current) => (current + degrees + 360) % 360);
    setError('');
  }, [sourceImage]);

  const resetCrop = useCallback(() => {
    setPoints(makeDefaultCrop());
    setError('');
  }, []);

  const changeCropMode = (nextMode) => {
    if (nextMode === cropMode) return;
    if (nextMode === 'rectangle') setPoints((current) => toRectangularCrop(current));
    setCropMode(nextMode);
  };

  const handleGeometryValidation = useCallback((result) => {
    setGeometryValid(result.valid);
  }, []);

  const handleProcess = useCallback(async () => {
    if (!sourceImage || !geometryValid || loading) return;
    cancelWork();
    const currentRequestId = requestId.current + 1;
    requestId.current = currentRequestId;
    const controller = new AbortController();
    abortController.current = controller;
    setLoading(true);
    setProgress(0);
    setError('');
    setStage('processing');
    try {
      const result = await processPerspectiveCrop(sourceImage, points, rotation, {
        signal: controller.signal,
        onProgress: setProgress
      });
      if (!mounted.current || requestId.current !== currentRequestId || controller.signal.aborted) {
        releasePerspectiveBase(result);
        return;
      }
      setProcessedImage(null);
      setBaseImage(result);
      setEnhancementSettings({ ...DEFAULT_ENHANCEMENT_SETTINGS });
      setStage('enhancement');
    } catch (processingError) {
      if (processingError.name !== 'AbortError' && mounted.current
        && requestId.current === currentRequestId) {
        setError(processingError.message || 'ประมวลผลภาพไม่สำเร็จ');
        setStage('crop');
      }
    } finally {
      if (requestId.current === currentRequestId) {
        abortController.current = null;
        if (mounted.current) setLoading(false);
      }
    }
  }, [cancelWork, geometryValid, loading, points, rotation, sourceImage]);

  const handleFinalizeEnhancement = useCallback(async (settings) => {
    if (!baseImage || loading) return;
    cancelWork();
    const currentRequestId = requestId.current + 1;
    requestId.current = currentRequestId;
    const controller = new AbortController();
    abortController.current = controller;
    setLoading(true);
    setProgress(0);
    setError('');
    setStage('finalizing');
    try {
      const result = await createOptimizedSignatureDraft(baseImage, settings, {
        signal: controller.signal,
        onProgress: setProgress
      });
      if (!mounted.current || requestId.current !== currentRequestId || controller.signal.aborted) {
        releaseImageDraft(result);
        return;
      }
      setProcessedImage(result);
      setStage('preview');
    } catch (processingError) {
      if (processingError.name !== 'AbortError' && mounted.current
        && requestId.current === currentRequestId) {
        setError(processingError.message || 'ปรับปรุงภาพลายเซ็นไม่สำเร็จ');
        setStage('enhancement');
      }
    } finally {
      if (requestId.current === currentRequestId) {
        abortController.current = null;
        if (mounted.current) setLoading(false);
      }
    }
  }, [baseImage, cancelWork, loading]);

  const handleEditEnhancement = () => {
    cancelWork();
    setProcessedImage(null);
    setError('');
    setStage('enhancement');
  };

  const handleBackToCrop = () => {
    cancelWork();
    setProcessedImage(null);
    setBaseImage(null);
    setEnhancementSettings({ ...DEFAULT_ENHANCEMENT_SETTINGS });
    setError('');
    setStage('crop');
  };

  const handleReplace = () => {
    cancelWork();
    setSourceImage(null);
    setBaseImage(null);
    setEnhancementSettings({ ...DEFAULT_ENHANCEMENT_SETTINGS });
    setProcessedImage(null);
    setPoints(makeDefaultCrop());
    setCropMode('perspective');
    setRotation(0);
    setGeometryValid(false);
    setError('');
    setStage('capture');
  };

  const handleConfirm = () => {
    if (!processedImage || !processedImage.dataUri
      || processedImage.payloadError || loading) return;
    onConfirm({
      dataUri: processedImage.dataUri,
      mimeType: processedImage.mimeType,
      width: processedImage.width,
      height: processedImage.height,
      fileName: processedImage.fileName,
      sourceBytes: processedImage.sourceBytes
    });
    onClose();
  };

  const handleClose = () => {
    cancelWork();
    onClose();
  };

  let scannerContent;
  if (stage === 'capture') {
    scannerContent = (
      <>
        {error && <Alert severity="error">{error}</Alert>}
        {loading && <Typography role="status">กำลังเตรียมภาพและตรวจจับขอบเอกสาร</Typography>}
        <ImageCaptureStep disabled={loading} onSelectFile={processFile} />
      </>
    );
  } else if (stage === 'crop' && sourceImage) {
    scannerContent = (
      <>
        {error && <Alert severity="error">{error}</Alert>}
        <Typography variant="subtitle1" gutterBottom>ปรับขอบเอกสาร</Typography>
        <DocumentCropEditor
          sourceImage={sourceImage}
          rotation={rotation}
          points={points}
          cropMode={cropMode}
          onPointsChange={setPoints}
          onValidationChange={handleGeometryValidation}
        />
        <div
          className={`${classes.toolbar} ${classes.cropTools}`}
          role="group"
          aria-label="เครื่องมือครอป"
          data-testid="crop-tools"
        >
          <Button
            variant="outlined"
            startIcon={<RotateLeftIcon size={18} />}
            onClick={() => rotate(-90)}
            disabled={loading}
          >
            หมุนซ้าย
          </Button>
          <Button
            variant="outlined"
            startIcon={<RotateRightIcon size={18} />}
            onClick={() => rotate(90)}
            disabled={loading}
          >
            หมุนขวา
          </Button>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon size={18} />}
            onClick={resetCrop}
            disabled={loading}
          >
            รีเซ็ต
          </Button>
        </div>
        <div className={`${classes.toolbar} ${classes.cropModeToolbar}`}>
          <div className={classes.cropModeActions} role="group" aria-label="โหมดครอป">
            <Button
              size="small"
              variant={cropMode === 'perspective' ? 'contained' : 'outlined'}
              aria-pressed={cropMode === 'perspective'}
              onClick={() => changeCropMode('perspective')}
              disabled={loading}
            >
              ปรับมุมอิสระ
            </Button>
            <Button
              size="small"
              variant={cropMode === 'rectangle' ? 'contained' : 'outlined'}
              aria-pressed={cropMode === 'rectangle'}
              onClick={() => changeCropMode('rectangle')}
              disabled={loading}
            >
              ครอปสี่เหลี่ยม
            </Button>
          </div>
          <Button size="small" variant="outlined" onClick={handleReplace} disabled={loading}>
            เลือกรูปใหม่
          </Button>
        </div>
        <div className={classes.cropModeDescriptions} data-testid="crop-mode-descriptions">
          <Typography variant="caption" color="textSecondary">
            ครอปสี่เหลี่ยม: ใช้ตัดภาพให้ได้ขอบตรง
          </Typography>
          <Typography variant="caption" color="textSecondary">
            ปรับมุมอิสระ: ใช้แก้ภาพที่ถ่ายเอียง
          </Typography>
        </div>
      </>
    );
  } else if (stage === 'processing') {
    scannerContent = (
      <div className={classes.progress}>
        <Typography role="status">
          กำลังประมวลผลภาพ
          {progress}
          %
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
      </div>
    );
  } else if (stage === 'enhancement' && baseImage) {
    scannerContent = (
      <>
        {error && <Alert severity="error">{error}</Alert>}
        <ImageEnhancementStep
          baseImage={baseImage}
          loading={loading}
          settings={enhancementSettings}
          onBack={handleBackToCrop}
          onFinalize={handleFinalizeEnhancement}
          onSettingsChange={setEnhancementSettings}
        />
      </>
    );
  } else if (stage === 'finalizing') {
    scannerContent = (
      <div className={classes.progress}>
        <Typography role="status">
          กำลังปรับปรุงและบันทึกภาพลายเซ็น
          {progress > 0 ? ` ${progress}%` : '…'}
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
      </div>
    );
  } else if (stage === 'preview') {
    scannerContent = (
      <ImagePreviewStep
        draft={processedImage}
        error={error}
        loading={loading}
        onRetry={handleEditEnhancement}
        onReplace={handleReplace}
        onEdit={handleEditEnhancement}
        onEditCrop={handleBackToCrop}
      />
    );
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth="sm"
      classes={{ paper: classes.paper }}
      style={{ zIndex: 1400 }}
      aria-labelledby="document-scanner-title"
    >
      <DialogTitle id="document-scanner-title">สแกนและปรับภาพเอกสาร</DialogTitle>
      <DialogContent className={classes.content}>
        {scannerContent}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>ยกเลิก</Button>
        {stage === 'crop' && (
          <Button
            color="primary"
            variant="contained"
            disabled={!geometryValid || loading || !sourceImage}
            onClick={handleProcess}
          >
            ถัดไป
          </Button>
        )}
        {stage === 'processing' && (
          <Button onClick={handleBackToCrop}>ยกเลิกการประมวลผล</Button>
        )}
        {stage === 'finalizing' && (
          <Button onClick={handleEditEnhancement}>ยกเลิกการปรับภาพ</Button>
        )}
        {stage === 'preview' && (
          <Button
            color="primary"
            variant="contained"
            disabled={!processedImage || !processedImage.dataUri
              || Boolean(processedImage.payloadError)}
            onClick={handleConfirm}
          >
            ใช้ภาพนี้
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

DocumentScannerDialog.propTypes = {
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
  open: PropTypes.bool.isRequired
};

export default DocumentScannerDialog;
