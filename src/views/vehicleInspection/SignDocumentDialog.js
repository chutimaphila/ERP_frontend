import React, { useEffect, useLayoutEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton,
  Paper, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import AddPhotoAlternateOutlinedIcon from '@material-ui/icons/AddPhotoAlternateOutlined';
import BookmarkBorderIcon from '@material-ui/icons/BookmarkBorder';
import CheckCircleIcon from '@material-ui/icons/CheckCircle';
import CloseIcon from '@material-ui/icons/Close';
import DeleteOutlineIcon from '@material-ui/icons/DeleteOutline';
import GestureIcon from '@material-ui/icons/Gesture';
import SaveOutlinedIcon from '@material-ui/icons/SaveOutlined';
import DocumentScannerDialog from 'src/components/DocumentScanner/DocumentScannerDialog';
import HandwrittenSignatureDialog from 'src/components/HandwrittenSignatureDialog';
import SignatureGuideButton from 'src/components/SignatureGuideButton';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import {
  canAcknowledgeVehicleInspection, canApproveVehicleRegistration, canWriteVehicleInspection
} from 'src/utils/permissions';
import { getUserSignature, saveUserSignature } from 'src/services/userSignatureService';
import signatureRequestErrorMessage from 'src/utils/signatureRequestErrorMessage';
import {
  DOCUMENTS, loadImage, savePdf, signerLine
} from './inspectionPdf';

// same layout as the driver history document window (DriverHistoryDocumentDialog)
const useStyles = makeStyles((theme) => ({
  root: {
    position: 'fixed',
    width: 'auto',
    height: 'auto',
    zIndex: theme.zIndex.modal + 10
  },
  paper: {
    width: '100%', maxWidth: '100%', height: '100%', maxHeight: '100%', margin: 0, borderRadius: 0
  },
  content: {
    backgroundColor: '#edf2f6',
    padding: theme.spacing(1.5),
    // desktop: the document and the signature column fill the window and scroll on their own
    [theme.breakpoints.up('md')]: { display: 'flex', flexDirection: 'column', overflow: 'hidden' }
  },
  zoom: {
    display: 'flex', alignItems: 'center', justifyContent: 'flex-end', marginBottom: theme.spacing(1)
  },
  columns: {
    display: 'flex',
    [theme.breakpoints.up('md')]: { flex: '1 1 0', minHeight: 0 },
    [theme.breakpoints.down('sm')]: { flexDirection: 'column' }
  },
  surface: {
    flex: '2 1 0',
    minWidth: 0,
    overflow: 'auto',
    padding: theme.spacing(1.5),
    borderRadius: theme.shape.borderRadius,
    backgroundColor: '#e1e8ed',
    [theme.breakpoints.down('sm')]: { flex: '0 0 auto', maxHeight: '50vh' }
  },
  page: { display: 'block', margin: '0 auto 12px', backgroundColor: '#fff' },
  column: {
    flex: '1 1 0',
    minWidth: 0,
    marginLeft: theme.spacing(2),
    padding: theme.spacing(2),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: '#fff',
    [theme.breakpoints.up('md')]: { overflowY: 'auto' },
    [theme.breakpoints.down('sm')]: { marginLeft: 0, marginTop: theme.spacing(1.5) }
  },
  panel: {
    padding: theme.spacing(2),
    marginTop: theme.spacing(1.5),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 16,
    boxShadow: '0 1px 2px rgba(16, 24, 40, 0.08)'
  },
  slotHeader: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: theme.spacing(1)
  },
  ready: {
    display: 'flex', alignItems: 'center', color: theme.palette.success.main, '& svg': { marginRight: 4 }
  },
  step: { display: 'block', margin: theme.spacing(1.5, 0, 0.75), fontWeight: 600 },
  // flex gap does not render in this app; use child margins
  sources: { display: 'flex', margin: theme.spacing(0, -0.5) },
  source: {
    flex: '1 1 0',
    minWidth: 0,
    margin: theme.spacing(0, 0.5),
    padding: theme.spacing(1, 0.5),
    flexDirection: 'column',
    lineHeight: 1.3,
    fontSize: theme.typography.pxToRem(13),
    '& .MuiButton-label': { flexDirection: 'column' },
    '& svg': { marginBottom: 2 }
  },
  remove: {
    position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(255, 255, 255, 0.9)'
  },
  field: { marginTop: theme.spacing(1.5) },
  preview: {
    position: 'relative',
    marginTop: theme.spacing(1.5),
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 120,
    border: '1px dashed #38a9d1',
    backgroundColor: '#f1f8fa',
    '& img': { maxWidth: '100%', maxHeight: 108, objectFit: 'contain' }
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
}));

const SOURCES = [
  { key: 'saved', label: 'ใช้ลายเซ็นที่บันทึกไว้', icon: BookmarkBorderIcon },
  { key: 'draw', label: 'เซ็นด้วยมือ', icon: GestureIcon },
  { key: 'upload', label: 'อัปโหลดรูปลายเซ็น', icon: AddPhotoAlternateOutlinedIcon }
];

/**
 * Preview of an F-MA-003 / F-MA-008 document. Each signature box can be signed on screen or filled
 * with the user's saved signature, then the signed PDF is downloaded. A new signature stays in this
 * window unless the user saves it, which replaces their one saved signature.
 */
function SignDocumentDialog({
  type, form, data, fileName, onClose
}) {
  const classes = useStyles();
  const {
    title, draw, slots: allSlots, signsLastPage
  } = form || DOCUMENTS[type];
  const user = useCurrentAppUser();
  // a person signs only their own box; the backend permissions decide which one that is
  const maySign = {
    checker: canWriteVehicleInspection(user),
    acknowledger: canAcknowledgeVehicleInspection(user),
    approver: canApproveVehicleRegistration(user)
  };
  // a slot of a custom form carries its own rule in allowed
  const slots = allSlots.filter((slot) => ('allowed' in slot ? slot.allowed : maySign[slot.key]));
  const [signatures, setSignatures] = useState({});
  // the way each signature was added, and the name and position typed under it
  const [sources, setSources] = useState({});
  const [signers, setSigners] = useState(() => Object.fromEntries(
    slots.map((slot) => [slot.key, { name: slot.defaultName || '', position: '' }])
  ));
  const [drawnSigners, setDrawnSigners] = useState(signers);
  const [signing, setSigning] = useState('');
  const [scanning, setScanning] = useState('');
  const [saved, setSaved] = useState(null);
  // loading | ready | error (error: an earlier signature may exist, we cannot tell)
  const [savedState, setSavedState] = useState('loading');
  // saved signature's name, or the account's full name when there is none
  const [accountName, setAccountName] = useState('');
  const [storing, setStoring] = useState('');
  const [storeResult, setStoreResult] = useState({});
  const [zoom, setZoom] = useState(1);
  const [logo, setLogo] = useState(undefined);
  const [pages, setPages] = useState(null);
  const [error, setError] = useState('');
  const [bounds, setBounds] = useState(null);
  const [saving, setSaving] = useState(false);

  // keep the window inside the page content, beside the sidebar, like the driver history window
  useLayoutEffect(() => {
    const main = document.querySelector('[data-dashboard-main-content]');
    if (!main) return undefined;
    const update = () => {
      const rect = main.getBoundingClientRect();
      setBounds({
        left: Math.max(0, rect.left),
        right: Math.max(0, window.innerWidth - rect.right)
      });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    let active = true;
    loadImage('static/K-PATT-logo.svg').then((image) => { if (active) setLogo(image); });
    getUserSignature()
      .then((signature) => {
        if (!active) return;
        if (signature.hasSignature) setSaved(signature);
        setAccountName((signature.signatureName || '').trim());
        setSavedState('ready');
      })
      // no saved signature offered; signing on screen still works
      .catch(() => { if (active) setSavedState('error'); });
    return () => { active = false; };
  }, []);

  // redraw shortly after typing stops: a long document has many pages
  useEffect(() => {
    const timer = setTimeout(() => setDrawnSigners(signers), 300);
    return () => clearTimeout(timer);
  }, [signers]);

  useEffect(() => {
    if (logo === undefined) return undefined;
    let active = true;
    const entries = Object.entries(signatures);
    Promise.all(entries.map(([, source]) => loadImage(source, false)))
      .then(async (images) => {
        if (document.fonts) await document.fonts.ready;
        const byKey = Object.fromEntries(entries.map(([key], index) => [key, images[index]]));
        const canvases = draw(data, () => document.createElement('canvas'), logo, byKey, drawnSigners);
        if (active) setPages(canvases);
      })
      .catch(() => { if (active) setError('สร้างตัวอย่างเอกสารไม่สำเร็จ'); });
    return () => { active = false; };
  }, [data, draw, drawnSigners, logo, signatures]);

  const previews = React.useMemo(
    () => (pages || []).map((canvas) => canvas.toDataURL('image/jpeg', 0.92)), [pages]
  );

  const setSigner = (key, field, value) => setSigners((current) => ({
    ...current, [key]: { ...current[key], [field]: value }
  }));
  const sign = (key, image, source) => {
    setSignatures((current) => ({ ...current, [key]: image }));
    setSources((current) => ({ ...current, [key]: source }));
    setStoreResult({});
  };
  const applySaved = (key) => {
    sign(key, saved.signatureImage, 'saved');
    if (!signers[key].name.trim()) setSigner(key, 'name', saved.signatureName || '');
  };
  const clear = (key) => {
    setSignatures((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setSources((current) => ({ ...current, [key]: '' }));
  };
  // the backend keeps one signature per account, so this replaces the old one
  const store = async (key) => {
    const signatureImage = signatures[key];
    const signatureName = signers[key].name.trim() || accountName;
    setStoring(key);
    setStoreResult({});
    try {
      await saveUserSignature(
        { signature_name: signatureName, signature_image: signatureImage }, user.csrfToken
      );
      setSaved({ hasSignature: true, signatureName, signatureImage });
      setSavedState('ready');
      setSources((current) => ({ ...current, [key]: 'saved' }));
      setStoreResult({ key, severity: 'success', text: 'บันทึกลายเซ็นแล้ว ใช้ได้กับเอกสารครั้งต่อไป' });
    } catch (storeError) {
      setStoreResult({ key, severity: 'error', text: signatureRequestErrorMessage(storeError) });
    } finally {
      setStoring('');
    }
  };
  const chooseSource = (key, source) => {
    if (source === 'saved') applySaved(key);
    if (source === 'draw') setSigning(key);
    if (source === 'upload') setScanning(key);
  };
  const stepZoom = (step) => setZoom((value) => (
    Math.min(2.5, Math.max(0.6, Number((value + step).toFixed(1))))
  ));
  const download = async () => {
    setSaving(true);
    setError('');
    try {
      await savePdf(previews, fileName);
    } catch (saveError) {
      setError('สร้างไฟล์ PDF ไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidth={false}
      style={{
        top: 0, bottom: 0, left: 0, right: 0, ...bounds
      }}
      classes={{ root: classes.root, paper: classes.paper }}
      aria-labelledby="sign-document-title"
    >
      <DialogTitle id="sign-document-title" disableTypography>
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Typography variant="h5">{`ออกเอกสาร ${title}`}</Typography>
          <IconButton aria-label="ปิดหน้าต่างเอกสาร" onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent dividers className={classes.content}>
        {error && <Box mb={2}><Alert severity="error" role="alert">{error}</Alert></Box>}
        <Box className={classes.zoom}>
          <Button size="small" aria-label="ย่อเอกสาร" disabled={zoom <= 0.6} onClick={() => stepZoom(-0.2)}>
            −
          </Button>
          <Typography variant="body2">{`${Math.round(zoom * 100)}%`}</Typography>
          <Button size="small" aria-label="ขยายเอกสาร" disabled={zoom >= 2.5} onClick={() => stepZoom(0.2)}>
            +
          </Button>
        </Box>
        <Box className={classes.columns}>
          <Box className={classes.surface}>
            {!pages && !error && (
              <Box display="flex" justifyContent="center" p={3}>
                <CircularProgress aria-label="กำลังสร้างตัวอย่างเอกสาร" />
              </Box>
            )}
            {previews.map((source, index) => (
              <img
                // eslint-disable-next-line react/no-array-index-key
                key={index}
                className={classes.page}
                style={{ width: `${zoom * 100}%`, maxWidth: zoom > 1 ? 'none' : 794 }}
                src={source}
                alt={`เอกสารหน้า ${index + 1}`}
              />
            ))}
          </Box>
          <Box className={classes.column}>
            <Box display="flex" flexWrap="wrap" alignItems="center" justifyContent="space-between" mb={0.5}>
              <Typography variant="h6">ลายเซ็นเอกสาร</Typography>
              <SignatureGuideButton />
            </Box>
            <Typography variant="body2" color="textSecondary">
              เลือกวิธีใส่ลายเซ็น แล้วตรวจดูบนเอกสารตัวอย่างก่อนบันทึก PDF
            </Typography>
            {pages && pages.length > 1 && (
              <Box mt={1}>
                <Alert severity="info">
                  {signsLastPage
                    ? `เอกสารมี ${pages.length} หน้า ลายเซ็นอยู่ท้ายตารางในหน้าสุดท้าย`
                    : `เอกสารมี ${pages.length} หน้า ลายเซ็นจะใส่เหมือนกันทุกหน้า`}
                </Alert>
              </Box>
            )}
            {slots.length === 0 && (
              <Box mt={1}><Alert severity="info">บัญชีนี้ไม่มีช่องลายเซ็นในเอกสารนี้</Alert></Box>
            )}
            {slots.map((slot) => {
              const image = signatures[slot.key];
              const signer = signers[slot.key];
              const isNew = Boolean(image) && ['draw', 'upload'].includes(sources[slot.key]);
              return (
                <Paper className={classes.panel} elevation={0} key={slot.key}>
                  <Box className={classes.slotHeader}>
                    <Typography variant="subtitle1">{slot.label}</Typography>
                    {image
                      ? (
                        <Typography variant="body2" className={classes.ready}>
                          <CheckCircleIcon fontSize="small" />
                          พร้อมแล้ว
                        </Typography>
                      )
                      : <Typography variant="body2" color="textSecondary">ยังไม่ได้เซ็น</Typography>}
                  </Box>
                  <Typography variant="caption" className={classes.step}>1. เลือกวิธีใส่ลายเซ็น</Typography>
                  <Box className={classes.sources}>
                    {SOURCES.map(({ key, label, icon: Icon }) => (
                      <Button
                        key={key}
                        className={classes.source}
                        variant={sources[slot.key] === key ? 'contained' : 'outlined'}
                        color={sources[slot.key] === key ? 'primary' : 'default'}
                        disableElevation
                        disabled={key === 'saved' && !saved}
                        onClick={() => chooseSource(slot.key, key)}
                      >
                        <Icon fontSize="small" />
                        {label}
                      </Button>
                    ))}
                  </Box>
                  <Box className={`${classes.preview} ${image ? classes.checkerboard : ''}`}>
                    {image
                      ? <img src={image} alt={`ลายเซ็น ${slot.label}`} />
                      : <Typography variant="body2" color="textSecondary">ยังไม่มีลายเซ็น</Typography>}
                    {image && (
                      <IconButton
                        size="small"
                        className={classes.remove}
                        aria-label="นำลายเซ็นออกจากเอกสาร"
                        onClick={() => clear(slot.key)}
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    )}
                  </Box>
                  {isNew && user && user.csrfToken && (
                    <Box mt={1.5}>
                      <Button
                        fullWidth
                        variant="outlined"
                        color="primary"
                        startIcon={<SaveOutlinedIcon />}
                        disabled={Boolean(storing) || savedState === 'loading' || !(signer.name.trim() || accountName)}
                        onClick={() => store(slot.key)}
                      >
                        {storing === slot.key ? 'กำลังบันทึก…' : 'บันทึกลายเซ็นใหม่'}
                      </Button>
                      <Box mt={0.5}>
                        <Typography variant="caption" color="textSecondary">
                          {!signer.name.trim() && !accountName && 'กรอกชื่อ - นามสกุลด้านล่างก่อนบันทึก '}
                          {saved && '*หมายเหตุ: คุณมีลายเซ็นที่บันทึกไว้แล้ว หากบันทึกลายเซ็นใหม่ ลายเซ็นเดิมจะถูกลบและแทนที่'}
                          {!saved && savedState === 'error' && '*หมายเหตุ: หากเคยบันทึกลายเซ็นไว้ ลายเซ็นเดิมจะถูกลบและแทนที่'}
                          {!saved && savedState === 'ready' && 'บันทึกไว้ใช้กับเอกสารครั้งต่อไป'}
                        </Typography>
                      </Box>
                    </Box>
                  )}
                  {storeResult.key === slot.key && (
                    <Box mt={1}><Alert severity={storeResult.severity} role="status">{storeResult.text}</Alert></Box>
                  )}
                  <Typography variant="caption" className={classes.step}>2. ชื่อและตำแหน่งใต้ลายเซ็น</Typography>
                  <TextField
                    fullWidth
                    size="small"
                    variant="outlined"
                    label="ชื่อ - นามสกุล"
                    value={signer.name}
                    inputProps={{ maxLength: 120 }}
                    onChange={(event) => setSigner(slot.key, 'name', event.target.value)}
                  />
                  <TextField
                    className={classes.field}
                    fullWidth
                    size="small"
                    variant="outlined"
                    label="ตำแหน่ง (ไม่บังคับ)"
                    placeholder="เช่น HR"
                    value={signer.position}
                    inputProps={{ maxLength: 60 }}
                    onChange={(event) => setSigner(slot.key, 'position', event.target.value)}
                  />
                  {signer.name.trim() && (
                    <Box mt={1}>
                      <Typography variant="body2" color="textSecondary">
                        {`แสดงในเอกสาร: ${signerLine(signer.name.trim(), signer.position.trim())}`}
                      </Typography>
                    </Box>
                  )}
                </Paper>
              );
            })}
          </Box>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ปิด</Button>
        <Button variant="contained" color="primary" disabled={!pages || saving} onClick={download}>
          บันทึก PDF
        </Button>
      </DialogActions>
      <DocumentScannerDialog
        open={Boolean(scanning)}
        onClose={() => setScanning('')}
        onConfirm={({ dataUri }) => sign(scanning, dataUri, 'upload')}
      />
      <HandwrittenSignatureDialog
        open={Boolean(signing)}
        sessionKey={signing}
        onClose={() => setSigning('')}
        onConfirm={(image) => sign(signing, image, 'draw')}
      />
    </Dialog>
  );
}

SignDocumentDialog.propTypes = {
  /** A form of inspectionPdf DOCUMENTS, or pass form instead. */
  type: PropTypes.oneOf(['f003', 'f008']),
  form: PropTypes.shape({
    title: PropTypes.string.isRequired,
    draw: PropTypes.func.isRequired,
    signsLastPage: PropTypes.bool,
    slots: PropTypes.arrayOf(PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      allowed: PropTypes.bool,
      defaultName: PropTypes.string
    })).isRequired
  }),
  data: PropTypes.oneOfType([PropTypes.array, PropTypes.object]).isRequired,
  fileName: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired
};

SignDocumentDialog.defaultProps = { type: undefined, form: undefined };

export default SignDocumentDialog;
