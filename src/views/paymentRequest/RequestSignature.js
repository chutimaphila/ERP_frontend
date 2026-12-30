import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import {
  Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, TextField, Typography, makeStyles
} from '@material-ui/core';
import CheckCircleIcon from '@material-ui/icons/CheckCircle';
import GestureIcon from '@material-ui/icons/Gesture';
import { Alert } from '@material-ui/lab';
import { Image as ImageIcon } from 'react-feather';
import DocumentScannerDialog from 'src/components/DocumentScanner/DocumentScannerDialog';
import HandwrittenSignatureDialog from 'src/components/HandwrittenSignatureDialog';
import SignatureGuideButton from 'src/components/SignatureGuideButton';
import useCsrfToken from 'src/hooks/useCsrfToken';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import { deleteUserSignature, getUserSignature, saveUserSignature } from 'src/services/userSignatureService';
import signatureRequestErrorMessage from 'src/utils/signatureRequestErrorMessage';
import { validateSignatureDataUri, validateSignatureName } from 'src/utils/signatureValidation';

const useStyles = makeStyles((theme) => ({
  // flex gap does not render in this app; use child margins
  // no frame of its own: it already sits in the card of the actions
  panel: { marginBottom: theme.spacing(2) },
  header: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    '& > *': { margin: theme.spacing(0.5, 1, 0.5, 0) }
  },
  title: { color: theme.palette.primary.main, fontWeight: 700 },
  signed: { color: '#1B5E20', backgroundColor: '#E3F4E4', '& .MuiChip-icon': { color: '#2E7D32' } },
  unsigned: { color: '#B23C00', backgroundColor: '#FFE8D9' },
  body: {
    display: 'flex',
    alignItems: 'center',
    paddingTop: theme.spacing(1),
    [theme.breakpoints.down('xs')]: { flexDirection: 'column', alignItems: 'stretch' }
  },
  // a signature line on paper, with the name under it
  paper: {
    flex: '0 0 360px',
    [theme.breakpoints.down('sm')]: { flex: '0 0 240px' },
    minWidth: 0,
    textAlign: 'center',
    [theme.breakpoints.down('xs')]: { flex: '0 0 auto' }
  },
  picture: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 120,
    marginBottom: theme.spacing(0.5),
    borderBottom: `1px dashed ${theme.palette.text.secondary}`,
    color: theme.palette.text.secondary,
    '& img': { maxWidth: '100%', maxHeight: 112, objectFit: 'contain' }
  },
  notUsed: { opacity: 0.45 },
  controls: {
    flex: '1 1 0',
    minWidth: 0,
    marginLeft: theme.spacing(4),
    [theme.breakpoints.down('xs')]: { flex: '0 0 auto', marginLeft: 0, marginTop: theme.spacing(2) }
  },
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    margin: theme.spacing(0, -0.5),
    '& > *': { margin: theme.spacing(0.5) }
  },
  // in a narrow box the controls go under the signature
  stacked: {
    '&&': { flexDirection: 'column', alignItems: 'stretch' },
    '& > $paper, & > $controls': { flex: '0 0 auto', marginLeft: 0 },
    '& > $controls': { marginTop: theme.spacing(2) }
  },
  // as tall as the buttons beside it
  tool: { height: 40 },
  name: { flex: '1 1 220px', maxWidth: 360 },
  remember: { marginRight: theme.spacing(1) }
}));

/**
 * Whoever sends, checks or approves signs first, with the same steps as the
 * driver history document.
 * A stored signature is only used after a click.
 */
function RequestSignature({
  value, label, ownerName, stacked, disabled, onChange
}) {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const csrfToken = useCsrfToken();
  const [loadState, setLoadState] = useState('loading');
  const [saved, setSaved] = useState(null); // { image, name }
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [name, setName] = useState(ownerName);
  const [remember, setRemember] = useState(true);
  const [adding, setAdding] = useState(''); // 'photo' or 'draw'
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoadState('loading');
    setError('');
    try {
      const { hasSignature, signatureImage, signatureName } = await getUserSignature();
      if (!isMountedRef.current) return;
      setSaved(hasSignature ? { image: signatureImage, name: signatureName } : null);
      setName(signatureName || ownerName);
      setLoadState('ready');
    } catch (err) {
      if (!isMountedRef.current) return;
      // signing for this request only still works
      setError(signatureRequestErrorMessage(err));
      setLoadState('error');
    }
  }, [isMountedRef, ownerName]);

  useEffect(() => {
    load();
  }, [load]);

  const locked = disabled || busy;
  const canStore = loadState === 'ready' && csrfToken !== null;
  const stores = canStore && remember;
  const usesSaved = Boolean(value && saved)
    && value.image === saved.image && value.name === saved.name;
  const nameProblem = validateSignatureName(name);
  let mode = 'edit';
  if (loadState === 'loading') mode = 'loading';
  else if (!editing && value && !usesSaved) mode = 'once';
  else if (!editing && saved) mode = 'saved';

  const addPicture = (image) => {
    const problem = validateSignatureDataUri(image);
    setError(problem);
    if (!problem) setDraft(image);
  };

  const startEdit = () => {
    setDraft('');
    setName((saved && saved.name) || name);
    setRemember(true);
    setError('');
    setEditing(true);
  };

  // a failed request to the signature service keeps everything as it was
  const run = async (request, done) => {
    setBusy(true);
    setError('');
    try {
      await request();
      if (isMountedRef.current) done();
    } catch (err) {
      if (isMountedRef.current) setError(signatureRequestErrorMessage(err));
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };

  const confirmDraft = () => {
    const signature = { image: draft, name: name.trim() };
    const use = () => {
      onChange(signature);
      setDraft('');
      setEditing(false);
    };
    if (!stores) {
      use();
      return;
    }
    run(() => saveUserSignature({
      signature_name: signature.name, signature_image: signature.image
    }, csrfToken), () => {
      setSaved(signature);
      use();
    });
  };

  const deleteSaved = () => run(() => deleteUserSignature(csrfToken), () => {
    if (usesSaved) onChange(null);
    setSaved(null);
    setDraft('');
    setName(ownerName);
  }).then(() => {
    if (isMountedRef.current) setDeleting(false);
  });

  const renderPaper = (image, alt, signer, used = true) => (
    <div className={classes.paper}>
      <div className={`${classes.picture} ${used ? '' : classes.notUsed}`}>
        {image ? <img src={image} alt={alt} /> : <Typography variant="body2">ยังไม่มีลายเซ็น</Typography>}
      </div>
      <Typography variant="body2" noWrap title={signer}>{signer || '-'}</Typography>
    </div>
  );
  const removeButton = (
    <Button disabled={locked} onClick={() => onChange(null)}>นำลายเซ็นออกจากเอกสาร</Button>
  );
  const changeButton = (
    <Button variant="outlined" disabled={locked} onClick={startEdit}>เปลี่ยนลายเซ็น</Button>
  );
  let confirmLabel = stores ? 'บันทึกและใช้ลายเซ็น' : 'ใช้ลายเซ็นครั้งนี้';
  if (busy) confirmLabel = 'กำลังบันทึก...';

  return (
    <div role="group" aria-label={label}>
      <div className={classes.panel}>
        <div className={classes.header}>
          <GestureIcon color="primary" />
          <Typography className={classes.title} variant="subtitle1">{`${label} *`}</Typography>
          {value ? (
            <Chip className={classes.signed} size="small" icon={<CheckCircleIcon />} label={editing ? 'ยังใช้ลายเซ็นเดิมอยู่' : 'ใช้ลายเซ็นนี้แล้ว'} />
          ) : (
            <Chip className={classes.unsigned} size="small" label="ต้องใส่ลายเซ็นก่อน" />
          )}
          <SignatureGuideButton />
        </div>
        {error && (
          <Alert
            severity="error"
            action={loadState === 'error'
              ? <Button color="inherit" size="small" onClick={load}>ลองอีกครั้ง</Button> : null}
          >
            {error}
          </Alert>
        )}
        {mode === 'loading' && (
          <div className={classes.body}>
            <CircularProgress size={20} />
            <Typography variant="body2" color="textSecondary" style={{ marginLeft: 8 }}>
              กำลังโหลดลายเซ็นที่บันทึกไว้
            </Typography>
          </div>
        )}
        {mode === 'saved' && (
          <div className={clsx(classes.body, stacked && classes.stacked)}>
            {renderPaper(saved.image, 'ลายเซ็นที่บันทึกไว้', saved.name, usesSaved)}
            <div className={classes.controls}>
              <Typography variant="body2" color="textSecondary" gutterBottom>
                {usesSaved ? 'กำลังใช้ลายเซ็นที่บันทึกไว้' : 'มีลายเซ็นที่บันทึกไว้แล้ว กดใช้ได้เลย หรือเปลี่ยนใหม่'}
              </Typography>
              <div className={classes.row}>
                {!usesSaved && (
                  <Button color="primary" variant="contained" disabled={locked} onClick={() => onChange(saved)}>
                    ใช้ลายเซ็นที่บันทึกไว้
                  </Button>
                )}
                {changeButton}
                {usesSaved && removeButton}
                {canStore && (
                  <Button color="secondary" disabled={locked} onClick={() => setDeleting(true)}>
                    ลบลายเซ็นที่บันทึกไว้
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
        {mode === 'once' && (
          <div className={clsx(classes.body, stacked && classes.stacked)}>
            {renderPaper(value.image, 'ลายเซ็นที่ใช้กับเอกสาร', value.name)}
            <div className={classes.controls}>
              <Typography variant="body2" color="textSecondary" gutterBottom>
                ใช้ลายเซ็นนี้กับเอกสารปัจจุบันเท่านั้น
              </Typography>
              <div className={classes.row}>
                {changeButton}
                {removeButton}
              </div>
            </div>
          </div>
        )}
        {mode === 'edit' && (
          <div className={clsx(classes.body, stacked && classes.stacked)}>
            {renderPaper(draft, 'ตัวอย่างลายเซ็นที่กำลังแก้ไข', name)}
            <div className={classes.controls}>
              <div className={classes.row}>
                <Button
                  variant="outlined"
                  disabled={locked}
                  className={classes.tool}
                  startIcon={<GestureIcon />}
                  onClick={() => setAdding('draw')}
                >
                  เซ็นด้วยมือ
                </Button>
                <Button
                  variant="outlined"
                  disabled={locked}
                  className={classes.tool}
                  startIcon={<ImageIcon size={18} />}
                  onClick={() => setAdding('photo')}
                >
                  อัปโหลดรูปลายเซ็น
                </Button>
                <TextField
                  className={classes.name}
                  variant="outlined"
                  size="small"
                  id="payment-request-signatureName"
                  label="ชื่อ-นามสกุลใต้ลายเซ็น"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  inputProps={{ maxLength: 300 }}
                  error={Boolean(nameProblem)}
                  helperText={nameProblem}
                  disabled={locked}
                />
              </div>
              {canStore && (
                <div className={classes.row}>
                  <FormControlLabel
                    className={classes.remember}
                    control={(
                      <Checkbox
                        size="small"
                        checked={remember}
                        onChange={(event) => setRemember(event.target.checked)}
                        color="primary"
                        disabled={locked}
                      />
                    )}
                    label="บันทึกลายเซ็นไว้ใช้ครั้งถัดไป"
                  />
                  {saved && remember && (
                    <Typography variant="caption" color="textSecondary">
                      ลายเซ็นเดิมจะถูกลบและแทนที่
                    </Typography>
                  )}
                </div>
              )}
              <div className={classes.row}>
                <Button
                  className={classes.tool}
                  color="primary"
                  variant="contained"
                  disabled={locked || !draft || Boolean(nameProblem)}
                  onClick={confirmDraft}
                >
                  {confirmLabel}
                </Button>
                {editing && (saved || value) && (
                  <Button
                    className={classes.tool}
                    disabled={locked}
                    onClick={() => { setError(''); setEditing(false); }}
                  >
                    ยกเลิกการเปลี่ยนลายเซ็น
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      <Dialog
        open={deleting}
        onClose={busy ? undefined : () => setDeleting(false)}
        aria-labelledby="delete-request-signature"
      >
        <DialogTitle id="delete-request-signature">ลบลายเซ็นที่บันทึกไว้</DialogTitle>
        <DialogContent>
          <Typography>
            ลายเซ็นและชื่อใต้ลายเซ็นจะถูกลบจากฐานข้อมูลของบัญชีนี้
            {' '}
            และจะใช้กับเอกสารอื่นไม่ได้ด้วย ต้องการดำเนินการต่อหรือไม่
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setDeleting(false)}>ยกเลิก</Button>
          <Button color="secondary" variant="contained" disabled={busy} onClick={deleteSaved}>
            {busy ? 'กำลังลบ...' : 'ยืนยันลบ'}
          </Button>
        </DialogActions>
      </Dialog>
      <DocumentScannerDialog
        open={adding === 'photo'}
        onClose={() => setAdding('')}
        onConfirm={({ dataUri }) => addPicture(dataUri)}
      />
      <HandwrittenSignatureDialog
        open={adding === 'draw'}
        sessionKey="payment-request"
        onClose={() => setAdding('')}
        onConfirm={addPicture}
      />
    </div>
  );
}

export const signatureShape = PropTypes.shape({
  /** data URI */
  image: PropTypes.string.isRequired,
  /** typed under the signature */
  name: PropTypes.string.isRequired
});

RequestSignature.propTypes = {
  /** null = not signed yet */
  value: signatureShape,
  /** whose signature, e.g. "ลายเซ็นผู้เบิกเงิน" */
  label: PropTypes.string.isRequired,
  /** suggested under the signature when none is stored */
  ownerName: PropTypes.string,
  stacked: PropTypes.bool,
  disabled: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired
};
RequestSignature.defaultProps = { value: null, ownerName: '', stacked: false };

export default RequestSignature;
