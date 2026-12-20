import React, { useEffect, useLayoutEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton,
  Paper, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import CloseIcon from '@material-ui/icons/Close';
import DocumentScannerDialog from 'src/components/DocumentScanner/DocumentScannerDialog';
import HandwrittenSignatureDialog from 'src/components/HandwrittenSignatureDialog';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import {
  canAcknowledgeVehicleInspection, canApproveVehicleRegistration, canWriteVehicleInspection
} from 'src/utils/permissions';
import { getUserSignature } from 'src/services/userSignatureService';
import { DOCUMENTS, loadImage, savePdf } from './inspectionPdf';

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
    padding: theme.spacing(1.5)
  },
  zoom: {
    display: 'flex', alignItems: 'center', justifyContent: 'flex-end', marginBottom: theme.spacing(1)
  },
  columns: {
    display: 'flex',
    alignItems: 'flex-start',
    [theme.breakpoints.down('sm')]: { flexDirection: 'column', alignItems: 'stretch' }
  },
  surface: {
    flex: '2 1 0',
    minWidth: 0,
    maxHeight: '65vh',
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
    [theme.breakpoints.down('sm')]: { marginLeft: 0, marginTop: theme.spacing(1.5) }
  },
  panel: {
    padding: theme.spacing(2),
    marginTop: theme.spacing(1.5),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 16,
    boxShadow: '0 1px 2px rgba(16, 24, 40, 0.08)'
  },
  preview: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 92,
    border: '1px dashed #38a9d1',
    backgroundColor: '#f1f8fa',
    '& img': { maxWidth: '100%', maxHeight: 84, objectFit: 'contain' }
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
  buttons: { '& > *': { marginRight: theme.spacing(1), marginTop: theme.spacing(1) } }
}));

/**
 * Preview of an F-MA-003 / F-MA-008 document. Each signature box can be signed on screen or filled
 * with the user's saved signature, then the signed PDF is downloaded. Signatures stay in this
 * window only; nothing is uploaded.
 */
function SignDocumentDialog({
  type, data, fileName, onClose
}) {
  const classes = useStyles();
  const { title, draw, slots: allSlots } = DOCUMENTS[type];
  const user = useCurrentAppUser();
  // a person signs only their own box; the backend permissions decide which one that is
  const maySign = {
    checker: canWriteVehicleInspection(user),
    acknowledger: canAcknowledgeVehicleInspection(user),
    approver: canApproveVehicleRegistration(user)
  };
  const slots = allSlots.filter((slot) => maySign[slot.key]);
  const [signatures, setSignatures] = useState({});
  const [signing, setSigning] = useState('');
  const [scanning, setScanning] = useState('');
  const [saved, setSaved] = useState(null);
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
      .then((signature) => { if (active && signature.hasSignature) setSaved(signature); })
      .catch(() => { /* no saved signature offered; signing on screen still works */ });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (logo === undefined) return undefined;
    let active = true;
    const entries = Object.entries(signatures);
    Promise.all(entries.map(([, source]) => loadImage(source, false)))
      .then(async (images) => {
        if (document.fonts) await document.fonts.ready;
        const byKey = Object.fromEntries(entries.map(([key], index) => [key, images[index]]));
        const canvases = draw(data, () => document.createElement('canvas'), logo, byKey);
        if (active) setPages(canvases);
      })
      .catch(() => { if (active) setError('สร้างตัวอย่างเอกสารไม่สำเร็จ'); });
    return () => { active = false; };
  }, [data, draw, logo, signatures]);

  const previews = React.useMemo(
    () => (pages || []).map((canvas) => canvas.toDataURL('image/jpeg', 0.92)), [pages]
  );

  const sign = (key, image) => setSignatures((current) => ({ ...current, [key]: image }));
  const clear = (key) => setSignatures((current) => {
    const next = { ...current };
    delete next[key];
    return next;
  });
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
            <Typography variant="h6" gutterBottom>ลายเซ็นเอกสาร</Typography>
            <Typography variant="body2" color="textSecondary">
              แนบภาพลายเซ็น ถ่ายภาพ หรือเซ็นด้วยมือ ลายเซ็นจะแสดงบนเอกสารตัวอย่าง
            </Typography>
            {pages && pages.length > 1 && (
              <Box mt={1}>
                <Alert severity="info">{`เอกสารมี ${pages.length} หน้า ลายเซ็นจะใส่เหมือนกันทุกหน้า`}</Alert>
              </Box>
            )}
            {slots.length === 0 && (
              <Box mt={1}><Alert severity="info">บัญชีนี้ไม่มีช่องลายเซ็นในเอกสารนี้</Alert></Box>
            )}
            {slots.map((slot) => {
              const image = signatures[slot.key];
              const isSaved = Boolean(image && saved && image === saved.signatureImage);
              return (
                <Paper className={classes.panel} elevation={0} key={slot.key}>
                  <Typography variant="subtitle1" gutterBottom>{slot.label}</Typography>
                  <Box className={`${classes.preview} ${image ? classes.checkerboard : ''}`}>
                    {image
                      ? <img src={image} alt={`ลายเซ็น ${slot.label}`} />
                      : <Typography variant="body2" color="textSecondary">ยังไม่มีลายเซ็น</Typography>}
                  </Box>
                  {isSaved && (
                    <>
                      <Typography variant="body1">{saved.signatureName}</Typography>
                      <Box mt={1}><Alert severity="success">ใช้ลายเซ็นที่บันทึกไว้</Alert></Box>
                    </>
                  )}
                  <Box className={classes.buttons}>
                    {saved && !isSaved && (
                      <Button variant="contained" color="primary" onClick={() => sign(slot.key, saved.signatureImage)}>
                        ใช้ลายเซ็นที่บันทึกไว้
                      </Button>
                    )}
                    <Button variant="outlined" onClick={() => setSigning(slot.key)}>เซ็นด้วยมือ</Button>
                    <Button variant="outlined" onClick={() => setScanning(slot.key)}>เพิ่มรูปภาพลายเซ็น</Button>
                    {image && (
                      <Button color="secondary" onClick={() => clear(slot.key)}>นำลายเซ็นออกจากเอกสาร</Button>
                    )}
                  </Box>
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
        onConfirm={({ dataUri }) => sign(scanning, dataUri)}
      />
      <HandwrittenSignatureDialog
        open={Boolean(signing)}
        sessionKey={signing}
        onClose={() => setSigning('')}
        onConfirm={(image) => sign(signing, image)}
      />
    </Dialog>
  );
}

SignDocumentDialog.propTypes = {
  type: PropTypes.oneOf(['f003', 'f008']).isRequired,
  data: PropTypes.oneOfType([PropTypes.array, PropTypes.object]).isRequired,
  fileName: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired
};

export default SignDocumentDialog;
