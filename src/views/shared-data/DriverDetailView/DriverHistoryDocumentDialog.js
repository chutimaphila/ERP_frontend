import React, {
  useCallback,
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
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Paper,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import {
  Image as ImageIcon,
  X as CloseIcon
} from 'react-feather';
import DocumentScannerDialog from 'src/components/DocumentScanner/DocumentScannerDialog';
import HandwrittenSignatureDialog from 'src/components/HandwrittenSignatureDialog';
import {
  developmentAuthEnabled,
  localMsalAuthEnabled,
  productionErpAuthEnabled
} from 'src/auth/developmentAuth';
import useDriverPermissionFreshness from 'src/auth/useDriverPermissionFreshness';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';
import { canReadSensitiveDriverInformation } from 'src/utils/permissions';
import { deleteUserSignature, getUserSignature, saveUserSignature } from 'src/services/userSignatureService';
import {
  A4_PREVIEW_WIDTH_PX,
  buildDriverHistoryDocumentHtml
} from 'src/utils/exportDriverPdf';

const MAX_SIGNATURE_BYTES = 1024 * 1024;
const SIGNATURE_DATA_URI_PATTERN = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/;
const CSRF_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

function getSignatureDataUriSize(dataUri) {
  const match = typeof dataUri === 'string' && dataUri.match(SIGNATURE_DATA_URI_PATTERN);
  if (!match || match[2].length % 4 === 1) return null;
  const padding = (match[2].match(/=*$/) || [''])[0].length;
  return Math.floor((match[2].length * 3) / 4) - padding;
}

function validateSignatureName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) return 'กรุณากรอกชื่อ-นามสกุลใต้ลายเซ็น';
  if (Array.from(name).length > 300) return 'ชื่อ-นามสกุลต้องไม่เกิน 300 ตัวอักษร';
  if (/\p{Cc}/u.test(name)) return 'ชื่อ-นามสกุลมีอักขระที่ไม่รองรับ';
  return '';
}

function validateSignatureDataUri(dataUri) {
  const byteSize = getSignatureDataUriSize(dataUri);
  if (byteSize === null || byteSize === 0) return 'ไฟล์ลายเซ็นต้องเป็น PNG หรือ JPEG ที่ถูกต้อง';
  if (byteSize > MAX_SIGNATURE_BYTES) return 'ไฟล์ลายเซ็นต้องมีขนาดไม่เกิน 1 MiB';
  return '';
}

function signatureRequestErrorMessage(error) {
  const status = error && error.response && error.response.status;
  if (status === 401) return 'เซสชันหมดอายุหรือยังไม่ได้ยืนยันบัญชี Microsoft';
  if (status === 403) return 'ยืนยันคำขอไม่สำเร็จ กรุณาลองโหลดข้อมูลบัญชีแล้วลองใหม่';
  if (status === 413) return 'ภาพลายเซ็นมีขนาดใหญ่เกินกว่าที่ระบบรองรับ';
  if (status === 415) return 'รองรับเฉพาะภาพ PNG และ JPEG';
  if (status === 422) return 'ชื่อหรือภาพลายเซ็นไม่ผ่านการตรวจสอบ';
  if (status >= 500) return 'บริการลายเซ็นขัดข้อง กรุณาลองอีกครั้ง';
  return 'ไม่สามารถเชื่อมต่อบริการลายเซ็นได้ กรุณาลองอีกครั้ง';
}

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
    padding: theme.spacing(2.5),
    [theme.breakpoints.down('md')]: {
      flex: '1 1 auto',
      height: 'auto',
      overflowX: 'hidden',
      overflowY: 'auto',
      padding: theme.spacing(1.5)
    }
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
      gridTemplateRows: 'minmax(320px, 55vh) auto',
      height: 'auto',
      overflow: 'visible'
    }
  },
  zoomControls: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: theme.spacing(1),
    width: '100%',
    minWidth: 0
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
    backgroundColor: '#e1e8ed',
    [theme.breakpoints.down('md')]: {
      height: '100%',
      minHeight: 320
    }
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
    backgroundColor: '#fff',
    [theme.breakpoints.down('md')]: {
      height: 'auto',
      minHeight: 0,
      overflow: 'visible'
    }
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
  checkerboard: {
    backgroundColor: '#fff',
    backgroundImage: 'linear-gradient(45deg, #d8dee5 25%, transparent 25%), '
      + 'linear-gradient(-45deg, #d8dee5 25%, transparent 25%), '
      + 'linear-gradient(45deg, transparent 75%, #d8dee5 75%), '
      + 'linear-gradient(-45deg, transparent 75%, #d8dee5 75%)',
    backgroundSize: '16px 16px',
    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0'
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
}));

function DriverHistoryDocumentDialog({
  open,
  driver,
  photoUrl,
  onClose
}) {
  const classes = useStyles();
  const {
    refreshPermissions,
    getCurrentProfile,
    getCurrentIdentity,
    getProfileRevision
  } = useDriverPermissionFreshness();
  const driverCode = driver && driver.CODE;
  const localProfileContext = useLocalAccountProfile();
  const erpAuthContext = useStandaloneErpAuth();
  let currentUser = null;
  if (productionErpAuthEnabled) currentUser = erpAuthContext.user;
  else if (localMsalAuthEnabled) currentUser = localProfileContext.profile;
  const csrfToken = currentUser && currentUser.csrfToken;
  const signatureApiAvailable = !developmentAuthEnabled
    && (localMsalAuthEnabled || productionErpAuthEnabled)
    && typeof csrfToken === 'string' && CSRF_TOKEN_PATTERN.test(csrfToken);
  const recoverVerifiedSignatureSession = () => {
    if (productionErpAuthEnabled && typeof erpAuthContext.restoreSession === 'function') {
      return erpAuthContext.restoreSession();
    }
    if (localMsalAuthEnabled && typeof localProfileContext.recoverSession === 'function') {
      return localProfileContext.recoverSession();
    }
    return Promise.resolve(null);
  };
  const signatureSessionMode = productionErpAuthEnabled ? 'erp' : 'local';
  let signatureSessionKey = 'unverified-session';
  if (developmentAuthEnabled) signatureSessionKey = 'development-bypass';
  if (signatureApiAvailable) signatureSessionKey = `${signatureSessionMode}:${csrfToken}`;
  const reporterName = currentUser && typeof currentUser.fullname === 'string'
    ? currentUser.fullname
    : '';
  const previewRef = useRef(null);
  const previewSurfaceRef = useRef(null);
  const printRequestId = useRef(0);
  const printInProgress = useRef(false);
  const dialogOpen = useRef(open);
  const componentMounted = useRef(true);
  const activeSessionKeyRef = useRef(signatureSessionKey);
  const signatureRequestIdRef = useRef(0);
  const draftSignatureRef = useRef('');
  const [savedSignature, setSavedSignature] = useState(null);
  const [draftSignature, setDraftSignature] = useState('');
  const [draftSignatureHasTransparency, setDraftSignatureHasTransparency] = useState(false);
  const [appliedSignature, setAppliedSignature] = useState(null);
  const [signatureName, setSignatureName] = useState('');
  const [rememberSignature, setRememberSignature] = useState(true);
  const [signatureLoadState, setSignatureLoadState] = useState('idle');
  const [signatureLoadError, setSignatureLoadError] = useState('');
  const [signatureLoadHttpStatus, setSignatureLoadHttpStatus] = useState(null);
  const [signatureActionError, setSignatureActionError] = useState('');
  const [signatureActionHttpStatus, setSignatureActionHttpStatus] = useState(null);
  const [signatureFeedback, setSignatureFeedback] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [handwritingOpen, setHandwritingOpen] = useState(false);
  const [signatureSaving, setSignatureSaving] = useState(false);
  const [signatureDeleting, setSignatureDeleting] = useState(false);
  const [editingSignature, setEditingSignature] = useState(true);
  const [deleteConfirmationOpen, setDeleteConfirmationOpen] = useState(false);
  const [dialogBounds, setDialogBounds] = useState(null);
  const [previewScale, setPreviewScale] = useState(1);
  const [documentZoom, setDocumentZoom] = useState(1);
  const [loadedDocumentHtml, setLoadedDocumentHtml] = useState('');
  const [previewInvalidated, setPreviewInvalidated] = useState(false);
  dialogOpen.current = open;
  activeSessionKeyRef.current = signatureSessionKey;
  draftSignatureRef.current = draftSignature;

  useEffect(() => {
    componentMounted.current = true;
    return () => {
      componentMounted.current = false;
      printRequestId.current += 1;
      printInProgress.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) {
      printRequestId.current += 1;
      printInProgress.current = false;
      return;
    }
    setPreviewInvalidated(false);
  }, [open]);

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

  const loadSavedSignature = useCallback(async () => {
    if (!signatureApiAvailable) {
      setSignatureLoadState('blocked');
      return;
    }
    const requestId = signatureRequestIdRef.current + 1;
    signatureRequestIdRef.current = requestId;
    const requestSessionKey = signatureSessionKey;
    setSignatureLoadState('loading');
    setSignatureLoadError('');
    setSignatureLoadHttpStatus(null);
    try {
      const signature = await getUserSignature();
      if (signatureRequestIdRef.current !== requestId
        || activeSessionKeyRef.current !== requestSessionKey) return;
      if (signature.hasSignature) {
        const saved = {
          signatureName: signature.signatureName,
          signatureImage: signature.signatureImage,
          mimeType: signature.mimeType
        };
        setSavedSignature(saved);
        if (!draftSignatureRef.current) {
          setSignatureName(saved.signatureName);
          setEditingSignature(false);
        }
      } else {
        setSavedSignature(null);
        if (!draftSignatureRef.current) {
          setSignatureName(signature.signatureName || reporterName);
          setEditingSignature(true);
        }
      }
      setRememberSignature(true);
      setSignatureLoadState('ready');
    } catch (error) {
      if (signatureRequestIdRef.current !== requestId
        || activeSessionKeyRef.current !== requestSessionKey) return;
      setSignatureLoadState('error');
      setSignatureLoadError(signatureRequestErrorMessage(error));
      setSignatureLoadHttpStatus(error && error.response ? error.response.status : null);
    }
  }, [reporterName, signatureApiAvailable, signatureSessionKey]);

  useEffect(() => {
    if (!open) {
      signatureRequestIdRef.current += 1;
      setScannerOpen(false);
      setHandwritingOpen(false);
      setSavedSignature(null);
      setDraftSignature('');
      setDraftSignatureHasTransparency(false);
      setAppliedSignature(null);
      setSignatureName('');
      setRememberSignature(true);
      setSignatureLoadState('idle');
      setSignatureLoadError('');
      setSignatureLoadHttpStatus(null);
      setSignatureActionError('');
      setSignatureActionHttpStatus(null);
      setSignatureFeedback('');
      setSignatureSaving(false);
      setSignatureDeleting(false);
      setEditingSignature(true);
      setDeleteConfirmationOpen(false);
      draftSignatureRef.current = '';
      return undefined;
    }

    signatureRequestIdRef.current += 1;
    setSavedSignature(null);
    setDraftSignature('');
    setDraftSignatureHasTransparency(false);
    setAppliedSignature(null);
    setSignatureName(reporterName);
    setRememberSignature(true);
    setSignatureLoadError('');
    setSignatureLoadHttpStatus(null);
    setSignatureActionError('');
    setSignatureActionHttpStatus(null);
    setSignatureFeedback('');
    setSignatureSaving(false);
    setSignatureDeleting(false);
    setEditingSignature(true);
    setDeleteConfirmationOpen(false);
    draftSignatureRef.current = '';
    setHandwritingOpen(false);
    if (signatureApiAvailable) loadSavedSignature();
    else setSignatureLoadState('blocked');

    return () => {
      signatureRequestIdRef.current += 1;
    };
  }, [
    open,
    signatureSessionKey,
    driverCode,
    loadSavedSignature,
    reporterName,
    signatureApiAvailable
  ]);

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

  const documentHtml = useMemo(() => {
    if (previewInvalidated) return '';
    return buildDriverHistoryDocumentHtml(driver, {
      photoUrl,
      signatureDataUrl: appliedSignature ? appliedSignature.signatureImage : '',
      signatureName: appliedSignature ? appliedSignature.signatureName : '',
      preview: true,
      previewScale: previewScale * documentZoom
    });
  }, [driver, photoUrl, appliedSignature, previewScale, documentZoom, previewInvalidated]);
  const previewIsCurrent = loadedDocumentHtml === documentHtml;

  const handleScannerConfirm = (imageDraft) => {
    const dataError = validateSignatureDataUri(imageDraft.dataUri);
    if (dataError) {
      setSignatureActionError(dataError);
      setSignatureActionHttpStatus(null);
      return;
    }
    setSignatureActionError('');
    setSignatureActionHttpStatus(null);
    setSignatureFeedback('');
    setDraftSignature(imageDraft.dataUri);
    setDraftSignatureHasTransparency(Boolean(imageDraft.hasTransparency));
  };

  const handleHandwritingConfirm = (signatureDataUri) => {
    const dataError = validateSignatureDataUri(signatureDataUri);
    if (dataError) {
      setSignatureActionError(dataError);
      setSignatureActionHttpStatus(null);
      return;
    }
    setDraftSignature(signatureDataUri);
    setDraftSignatureHasTransparency(signatureDataUri.startsWith('data:image/png;'));
    setSignatureActionError('');
    setSignatureActionHttpStatus(null);
    setSignatureFeedback('เพิ่มลายเซ็นลงในแบบร่างแล้ว กรุณาบันทึกหรือใช้กับเอกสารแยกต่างหาก');
  };

  const handleConfirmSignature = async () => {
    const nameError = validateSignatureName(signatureName);
    const imageError = validateSignatureDataUri(draftSignature);
    if (nameError || imageError || signatureSaving) {
      setSignatureActionError(nameError || imageError || 'กรุณารอให้ระบบอ่านภาพเสร็จก่อน');
      setSignatureActionHttpStatus(null);
      return;
    }
    const requestSessionKey = signatureSessionKey;
    const requestId = signatureRequestIdRef.current;
    const normalizedName = signatureName.trim();
    const shouldSave = rememberSignature && signatureApiAvailable && signatureLoadState === 'ready';
    setSignatureActionError('');
    setSignatureActionHttpStatus(null);
    setSignatureFeedback('');

    if (shouldSave) {
      setSignatureSaving(true);
      try {
        await saveUserSignature({
          signature_name: normalizedName,
          signature_image: draftSignature
        }, csrfToken);
        if (signatureRequestIdRef.current !== requestId
          || activeSessionKeyRef.current !== requestSessionKey) return;
        const saved = {
          signatureName: normalizedName,
          signatureImage: draftSignature,
          mimeType: draftSignature.startsWith('data:image/png;') ? 'image/png' : 'image/jpeg',
          hasTransparency: draftSignatureHasTransparency
        };
        setSavedSignature(saved);
        setAppliedSignature(saved);
        setEditingSignature(false);
        setSignatureFeedback('บันทึกและใช้ลายเซ็นกับเอกสารแล้ว');
      } catch (error) {
        if (signatureRequestIdRef.current === requestId
          && activeSessionKeyRef.current === requestSessionKey) {
          setSignatureActionError(signatureRequestErrorMessage(error));
          setSignatureActionHttpStatus(error && error.response ? error.response.status : null);
        }
      } finally {
        if (signatureRequestIdRef.current === requestId
          && activeSessionKeyRef.current === requestSessionKey) setSignatureSaving(false);
      }
      return;
    }

    setAppliedSignature({
      signatureName: normalizedName,
      signatureImage: draftSignature,
      mimeType: draftSignature.startsWith('data:image/png;') ? 'image/png' : 'image/jpeg',
      hasTransparency: draftSignatureHasTransparency
    });
    setEditingSignature(false);
    setSignatureFeedback('ใช้ลายเซ็นกับเอกสารนี้แล้ว โดยไม่ได้บันทึกไว้');
  };

  const startSignatureEdit = () => {
    setDraftSignature('');
    setDraftSignatureHasTransparency(false);
    setSignatureName(savedSignature ? savedSignature.signatureName : reporterName);
    setRememberSignature(Boolean(signatureApiAvailable));
    setSignatureActionError('');
    setSignatureActionHttpStatus(null);
    setSignatureFeedback('');
    setEditingSignature(true);
  };

  const cancelSignatureEdit = () => {
    setDraftSignature('');
    setDraftSignatureHasTransparency(false);
    setSignatureName(savedSignature ? savedSignature.signatureName : reporterName);
    setSignatureActionError('');
    setSignatureActionHttpStatus(null);
    setEditingSignature(Boolean(!savedSignature));
  };

  const applySavedSignature = () => {
    if (!savedSignature) return;
    setAppliedSignature(savedSignature);
    setSignatureFeedback('ใช้ลายเซ็นที่บันทึกไว้กับเอกสารนี้แล้ว');
    setSignatureActionError('');
    setSignatureActionHttpStatus(null);
  };

  const removeAppliedSignature = () => {
    setAppliedSignature(null);
    setSignatureFeedback('นำลายเซ็นออกจากเอกสารนี้แล้ว');
    setSignatureActionError('');
    setSignatureActionHttpStatus(null);
  };

  const confirmDeleteSavedSignature = async () => {
    if (!savedSignature || !signatureApiAvailable || signatureDeleting) return;
    const requestSessionKey = signatureSessionKey;
    const requestId = signatureRequestIdRef.current;
    setSignatureDeleting(true);
    setSignatureActionError('');
    setSignatureActionHttpStatus(null);
    try {
      await deleteUserSignature(csrfToken);
      if (signatureRequestIdRef.current !== requestId
        || activeSessionKeyRef.current !== requestSessionKey) return;
      setSavedSignature(null);
      setAppliedSignature((current) => (
        current
        && current.signatureImage === savedSignature.signatureImage
        && current.signatureName === savedSignature.signatureName ? null : current
      ));
      setSignatureActionHttpStatus(null);
      setSignatureName(reporterName);
      setEditingSignature(true);
      setDraftSignature('');
      setDraftSignatureHasTransparency(false);
      setSignatureFeedback('ลบลายเซ็นที่บันทึกไว้แล้ว');
      setDeleteConfirmationOpen(false);
    } catch (error) {
      if (signatureRequestIdRef.current === requestId
        && activeSessionKeyRef.current === requestSessionKey) {
        setSignatureActionError(signatureRequestErrorMessage(error));
        setSignatureActionHttpStatus(error && error.response ? error.response.status : null);
        setDeleteConfirmationOpen(false);
      }
    } finally {
      if (signatureRequestIdRef.current === requestId
        && activeSessionKeyRef.current === requestSessionKey) setSignatureDeleting(false);
    }
  };

  const invalidateRestrictedPreview = () => {
    printRequestId.current += 1;
    printInProgress.current = false;
    setPreviewInvalidated(true);
    setLoadedDocumentHtml('');
    setAppliedSignature(null);
    setDraftSignature('');
    setDraftSignatureHasTransparency(false);
    const previewWindow = previewRef.current && previewRef.current.contentWindow;
    if (previewWindow) {
      try {
        previewWindow.document.open();
        previewWindow.document.write('');
        previewWindow.document.close();
      } catch (error) {
        // Clearing iframe srcDoc below remains the fallback when direct access is unavailable.
      }
    }
    onClose();
  };

  const printDocument = async () => {
    if (!previewIsCurrent || previewInvalidated || signatureSaving || signatureDeleting
      || signatureLoadState === 'loading' || printInProgress.current) return;
    const initialProfile = getCurrentProfile();
    const initialIdentity = getCurrentIdentity();
    if (!initialIdentity || !canReadSensitiveDriverInformation(initialProfile)) {
      invalidateRestrictedPreview();
      return;
    }

    printInProgress.current = true;
    const requestId = ++printRequestId.current;
    try {
      const freshProfile = await refreshPermissions();
      const latestProfile = getCurrentProfile();
      const latestIdentity = getCurrentIdentity();
      const revisionAfterRefresh = getProfileRevision();
      if (!freshProfile || !latestProfile || !componentMounted.current || !dialogOpen.current
        || printRequestId.current !== requestId
        || latestIdentity !== initialIdentity
        || !canReadSensitiveDriverInformation(freshProfile)
        || !canReadSensitiveDriverInformation(latestProfile)) {
        invalidateRestrictedPreview();
        return;
      }
      if (getProfileRevision() !== revisionAfterRefresh) {
        invalidateRestrictedPreview();
        return;
      }
      const previewWindow = previewRef.current && previewRef.current.contentWindow;
      if (previewWindow && previewIsCurrent && !previewInvalidated
        && dialogOpen.current && printRequestId.current === requestId) {
        previewWindow.focus();
        previewWindow.print();
      }
    } catch (error) {
      invalidateRestrictedPreview();
    } finally {
      if (printRequestId.current === requestId) printInProgress.current = false;
    }
  };

  const handlePreviewLoad = () => {
    if (previewInvalidated) return;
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
    setLoadedDocumentHtml(documentHtml);
  };

  const nameValidationError = validateSignatureName(signatureName);
  const draftValidationError = validateSignatureDataUri(draftSignature);
  const canConfirmDraft = Boolean(draftSignature)
    && !nameValidationError
    && !draftValidationError
    && !signatureSaving
    && signatureLoadState !== 'loading';
  const canPersistSignature = signatureApiAvailable && signatureLoadState === 'ready';
  const isSignatureBusy = signatureSaving || signatureDeleting;
  const isSavedSignatureVisible = signatureLoadState === 'ready'
    && savedSignature && !editingSignature;
  const isAppliedDraftVisible = appliedSignature && !editingSignature
    && (!savedSignature || appliedSignature.signatureImage !== savedSignature.signatureImage);
  let confirmSignatureLabel = 'ใช้ลายเซ็นครั้งนี้';
  if (rememberSignature && canPersistSignature) confirmSignatureLabel = 'บันทึกและใช้ลายเซ็น';
  if (signatureSaving) confirmSignatureLabel = 'กำลังบันทึก...';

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
        <Box className={classes.zoomControls}>
          <Button
            size="small"
            aria-label="ย่อเอกสาร"
            disabled={documentZoom <= 0.6}
            onClick={() => setDocumentZoom((zoom) => (
              Math.max(0.6, Number((zoom - 0.2).toFixed(1)))
            ))}
          >
            −
          </Button>
          <Typography variant="body2">
            {Math.round(documentZoom * 100)}
            %
          </Typography>
          <Button
            size="small"
            aria-label="ขยายเอกสาร"
            disabled={documentZoom >= 2.5}
            onClick={() => setDocumentZoom((zoom) => (
              Math.min(2.5, Number((zoom + 0.2).toFixed(1)))
            ))}
          >
            +
          </Button>
        </Box>
        <Box className={classes.previewGrid}>
          <Box ref={previewSurfaceRef} className={classes.previewSurface}>
            <iframe
              ref={previewRef}
              className={classes.preview}
              srcDoc={previewInvalidated ? '' : documentHtml}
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
              {signatureLoadState === 'loading' && (
                <Box display="flex" alignItems="center" py={2}>
                  <CircularProgress size={20} />
                  <Typography variant="body2" color="textSecondary" style={{ marginLeft: 8 }}>
                    กำลังโหลดลายเซ็นที่บันทึกไว้
                  </Typography>
                </Box>
              )}
              {signatureLoadState === 'error' && (
                <Alert
                  severity="error"
                  action={signatureLoadHttpStatus === 401 || signatureLoadHttpStatus === 403 ? (
                    <Button color="inherit" size="small" onClick={recoverVerifiedSignatureSession}>
                      ยืนยันบัญชีใหม่
                    </Button>
                  ) : (
                    <Button color="inherit" size="small" onClick={loadSavedSignature}>
                      ลองอีกครั้ง
                    </Button>
                  )}
                >
                  {signatureLoadError}
                </Alert>
              )}
              {signatureLoadState === 'blocked' && (
                <Alert severity="info">
                  {developmentAuthEnabled
                    ? 'โหมด Development Login Bypass ใช้บริการลายเซ็นไม่ได้ ลายเซ็นจะใช้ได้เฉพาะเอกสารนี้'
                    : 'ไม่พบ Microsoft Session ที่ยืนยันแล้ว ลายเซ็นจะใช้ได้เฉพาะเอกสารนี้'}
                </Alert>
              )}
              {signatureActionError && (
                <Alert
                  severity="error"
                  style={{ marginTop: 8 }}
                  action={signatureActionHttpStatus === 401 || signatureActionHttpStatus === 403 ? (
                    <Button color="inherit" size="small" onClick={recoverVerifiedSignatureSession}>
                      ยืนยันบัญชีใหม่
                    </Button>
                  ) : null}
                >
                  {signatureActionError}
                </Alert>
              )}

              {isSavedSignatureVisible && (
                <Box>
                  <Box className={`${classes.signaturePreview} ${
                    (savedSignature.hasTransparency || savedSignature.mimeType === 'image/png')
                      ? classes.checkerboard : ''
                  }`}
                  >
                    <img src={savedSignature.signatureImage} alt="ลายเซ็นที่บันทึกไว้" />
                  </Box>
                  <Typography variant="body1">{savedSignature.signatureName}</Typography>
                  <Alert severity="success" style={{ marginTop: 8 }}>
                    มีลายเซ็นที่บันทึกไว้แล้ว
                  </Alert>
                  {appliedSignature
                    && appliedSignature.signatureImage === savedSignature.signatureImage && (
                    <Alert severity="info" style={{ marginTop: 8 }}>
                      กำลังใช้ลายเซ็นนี้กับเอกสารปัจจุบัน
                    </Alert>
                  )}
                  <Box className={classes.signatureUploadActions} style={{ marginTop: 12 }}>
                    <Button color="primary" variant="contained" onClick={applySavedSignature}>
                      ใช้ลายเซ็นที่บันทึกไว้
                    </Button>
                    <Button variant="outlined" onClick={startSignatureEdit}>
                      เปลี่ยนลายเซ็น
                    </Button>
                    <Button color="secondary" onClick={() => setDeleteConfirmationOpen(true)}>
                      ลบลายเซ็นที่บันทึกไว้
                    </Button>
                    {appliedSignature
                      && appliedSignature.signatureImage === savedSignature.signatureImage && (
                      <Button onClick={removeAppliedSignature}>
                        นำลายเซ็นออกจากเอกสาร
                      </Button>
                    )}
                  </Box>
                </Box>
              )}

              {isAppliedDraftVisible && (
                <Box>
                  <Box className={`${classes.signaturePreview} ${
                    (draftSignatureHasTransparency || appliedSignature.mimeType === 'image/png')
                      ? classes.checkerboard : ''
                  }`}
                  >
                    <img src={appliedSignature.signatureImage} alt="ลายเซ็นที่ใช้กับเอกสาร" />
                  </Box>
                  <Typography variant="body1">{appliedSignature.signatureName}</Typography>
                  <Alert severity="info" style={{ marginTop: 8 }}>
                    ใช้ลายเซ็นนี้กับเอกสารปัจจุบันเท่านั้น
                  </Alert>
                  <Box className={classes.signatureUploadActions} style={{ marginTop: 12 }}>
                    <Button onClick={removeAppliedSignature}>นำลายเซ็นออกจากเอกสาร</Button>
                    <Button variant="outlined" onClick={startSignatureEdit}>เปลี่ยนลายเซ็น</Button>
                  </Box>
                </Box>
              )}

              {signatureFeedback && !editingSignature && (
                <Alert severity="success" style={{ marginTop: 8 }}>{signatureFeedback}</Alert>
              )}

              {editingSignature && signatureLoadState !== 'loading' && (
                <Box>
                  {savedSignature && signatureLoadState === 'ready' && (
                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      ลายเซ็นเดิมยังคงบันทึกอยู่ จนกว่าจะบันทึกลายเซ็นใหม่สำเร็จ
                    </Typography>
                  )}
                  <Box className={`${classes.signaturePreview} ${draftSignatureHasTransparency
                    ? classes.checkerboard : ''}`}
                  >
                    {draftSignature ? (
                      <img src={draftSignature} alt="ตัวอย่างลายเซ็นที่กำลังแก้ไข" />
                    ) : (
                      <Typography variant="body2">ยังไม่มีลายเซ็น</Typography>
                    )}
                  </Box>
                  <Box className={classes.signatureUploadActions}>
                    <Button
                      variant="outlined"
                      size="small"
                      disabled={isSignatureBusy}
                      startIcon={<ImageIcon size={16} />}
                      onClick={() => setScannerOpen(true)}
                    >
                      เพิ่มรูปภาพลายเซ็น
                    </Button>
                  </Box>
                  <Box className={classes.signatureUploadActions} style={{ marginTop: 8 }}>
                    <Button
                      variant="outlined"
                      disabled={isSignatureBusy}
                      onClick={() => setHandwritingOpen(true)}
                    >
                      เซ็นด้วยมือ
                    </Button>
                  </Box>
                  <TextField
                    fullWidth
                    margin="normal"
                    label="ชื่อ-นามสกุลใต้ลายเซ็น"
                    value={signatureName}
                    onChange={(event) => {
                      setSignatureName(event.target.value);
                      setSignatureActionError('');
                      setSignatureActionHttpStatus(null);
                      setSignatureFeedback('');
                    }}
                    inputProps={{ maxLength: 300 }}
                    error={Boolean(nameValidationError && signatureName)}
                    helperText={nameValidationError || 'ชื่อที่แสดงใต้ลายเซ็นในเอกสาร'}
                    disabled={isSignatureBusy}
                  />
                  {canPersistSignature && (
                    <FormControlLabel
                      control={(
                        <Checkbox
                          checked={rememberSignature}
                          onChange={(event) => setRememberSignature(event.target.checked)}
                          color="primary"
                          disabled={isSignatureBusy}
                        />
                      )}
                      label="บันทึกลายเซ็นไว้ใช้ครั้งถัดไป"
                    />
                  )}
                  {signatureFeedback && (
                    <Alert severity="success" style={{ marginTop: 8 }}>{signatureFeedback}</Alert>
                  )}
                  <Box className={classes.signatureUploadActions} style={{ marginTop: 12 }}>
                    <Button
                      color="primary"
                      variant="contained"
                      disabled={!canConfirmDraft || isSignatureBusy}
                      onClick={handleConfirmSignature}
                    >
                      {confirmSignatureLabel}
                    </Button>
                    {savedSignature && signatureLoadState === 'ready' && (
                      <Button onClick={cancelSignatureEdit} disabled={isSignatureBusy}>
                        ยกเลิกการเปลี่ยนลายเซ็น
                      </Button>
                    )}
                  </Box>
                </Box>
              )}
            </Paper>
          </Box>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ปิด</Button>
        <Button
          aria-label="Print driver history document"
          onClick={printDocument}
          color="primary"
          variant="contained"
          disabled={!previewIsCurrent || isSignatureBusy || signatureLoadState === 'loading'}
        >
          พิมพ์ / บันทึก PDF
        </Button>
      </DialogActions>

      <Dialog
        open={deleteConfirmationOpen}
        onClose={() => !signatureDeleting && setDeleteConfirmationOpen(false)}
        aria-labelledby="delete-signature-title"
      >
        <DialogTitle id="delete-signature-title">ลบลายเซ็นที่บันทึกไว้</DialogTitle>
        <DialogContent>
          <Typography>
            ลายเซ็นและชื่อผู้รายงานจะถูกลบจากฐานข้อมูลของบัญชีนี้ ต้องการดำเนินการต่อหรือไม่
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmationOpen(false)} disabled={signatureDeleting}>
            ยกเลิก
          </Button>
          <Button
            color="secondary"
            variant="contained"
            onClick={confirmDeleteSavedSignature}
            disabled={signatureDeleting}
          >
            {signatureDeleting ? 'กำลังลบ...' : 'ยืนยันลบ'}
          </Button>
        </DialogActions>
      </Dialog>
      <DocumentScannerDialog
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onConfirm={handleScannerConfirm}
      />
      <HandwrittenSignatureDialog
        open={handwritingOpen}
        sessionKey={signatureSessionKey}
        onClose={() => setHandwritingOpen(false)}
        onConfirm={handleHandwritingConfirm}
      />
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
