import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import { useSnackbar } from 'notistack';
import {
  Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  TextField, Typography, makeStyles, useMediaQuery, useTheme
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import CheckIcon from '@material-ui/icons/Check';
import CloseIcon from '@material-ui/icons/Close';
import BuildOutlinedIcon from '@material-ui/icons/BuildOutlined';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import {
  createInspection, getInspection, uploadInspectionImage
} from 'src/services/vehicleInspectionRecordService';
import DriverSupportNotice from './DriverSupportNotice';
import ImageAttachments from './ImageAttachments';
import { compressInspectionImage, getImageErrorMessage } from './imageCompression';
import {
  buildCorrectionBody, correctionProblems, correctionTargets, correctionUploads, photoAllowed
} from './correctionUtils';
import { formatThaiInspectionDate, getBangkokDateString } from './vehicleInspectionDateUtils';
import useInspectionSession from './useInspectionSession';

const useStyles = makeStyles((theme) => ({
  title: { display: 'flex', alignItems: 'center', '& > svg': { color: '#f59e0b', marginRight: theme.spacing(1) } },
  vehicle: {
    padding: theme.spacing(1.5, 2),
    borderRadius: 12,
    backgroundColor: '#EEF6FB',
    border: '1px solid #CFE3F0',
    marginBottom: theme.spacing(2)
  },
  plate: { fontWeight: 700, fontSize: 18 },
  target: {
    padding: theme.spacing(1.5),
    borderRadius: 10,
    border: `1px solid ${theme.palette.divider}`,
    marginBottom: theme.spacing(1.5),
    backgroundColor: '#FAFBFC'
  },
  targetTitle: { fontWeight: 700, overflowWrap: 'anywhere' },
  problem: { color: theme.palette.text.secondary, marginTop: theme.spacing(0.5), overflowWrap: 'anywhere' },
  buttons: { display: 'flex', marginTop: theme.spacing(1.5), '& > :first-child': { marginRight: theme.spacing(1) } },
  // same colours and no tap delay as the checklist buttons
  resultButton: {
    flex: '1 1 50%', minHeight: 48, textTransform: 'none', transition: 'none', touchAction: 'manipulation'
  },
  passSelected: { color: '#1b5e20', backgroundColor: '#c8e6c9', '&:hover, &:focus, &:active': { backgroundColor: '#c8e6c9' } },
  failSelected: { color: '#b71c1c', backgroundColor: '#ffcdd2', '&:hover, &:focus, &:active': { backgroundColor: '#ffcdd2' } },
  field: { marginTop: theme.spacing(1.5) },
  footer: {
    padding: theme.spacing(1.5),
    borderRadius: 10,
    border: `1px solid ${theme.palette.divider}`
  }
}));

let nextAttachmentId = 1;

/**
 * "บันทึกรายการแก้ไข": re-check only what the latest entry of the vehicle still fails. Saves a
 * correction entry (all 32 items, see buildCorrectionBody) recorded by the logged-in user, then
 * uploads the evidence photos. inspectionId may be the first inspection or any of its corrections.
 */
function CorrectionDialog({ inspectionId, onClose, onSaved }) {
  const classes = useStyles();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('xs'));
  const snackbar = useSnackbar();
  const user = useCurrentAppUser();
  const { csrfToken } = useInspectionSession();
  const today = getBangkokDateString();
  const [chain, setChain] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [answers, setAnswers] = useState({});
  const [photos, setPhotos] = useState({});
  const [processing, setProcessing] = useState({});
  const [photoErrors, setPhotoErrors] = useState({});
  const [reinspectionDate, setReinspectionDate] = useState('');
  const [problems, setProblems] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const opened = await getInspection(inspectionId);
      const first = opened.parentId === null ? opened : await getInspection(opened.parentId);
      const ids = first.correctionIds || [];
      const latestId = ids.length ? ids[ids.length - 1] : first.id;
      const latest = latestId === opened.id ? opened : await getInspection(latestId);
      return { first, latest, attempt: ids.length + 1 };
    })()
      .then((loaded) => { if (active) setChain(loaded); })
      .catch(() => { if (active) setLoadError('โหลดผลตรวจไม่สำเร็จ กรุณาลองใหม่'); });
    return () => { active = false; };
  }, [inspectionId]);

  const targets = chain ? correctionTargets(chain.latest) : [];
  const answer = (key) => answers[key] || {};
  const setAnswer = (key, patch) => setAnswers((current) => ({
    ...current, [key]: { ...current[key], ...patch }
  }));
  const anyFailing = targets.some((target) => answer(target.key).result === 'FAIL');
  const takesPhotos = (target) => photoAllowed(target, answers);

  const addPhotos = (key, files) => {
    setPhotoErrors((current) => ({ ...current, [key]: '' }));
    setProcessing((current) => ({ ...current, [key]: true }));
    files.reduce((queue, file) => queue.then(async () => {
      try {
        const compressed = await compressInspectionImage(file);
        const attachment = { id: `correction-photo-${nextAttachmentId}`, ...compressed };
        nextAttachmentId += 1;
        setPhotos((current) => ({ ...current, [key]: (current[key] || []).concat(attachment) }));
      } catch (error) {
        setPhotoErrors((current) => ({ ...current, [key]: getImageErrorMessage(error) }));
      }
    }), Promise.resolve()).then(() => setProcessing((current) => ({ ...current, [key]: false })));
  };

  const save = async () => {
    const found = correctionProblems(chain.latest, answers, reinspectionDate, today);
    setProblems(found);
    if (found.length) {
      if (snackbar) snackbar.enqueueSnackbar(found.join(' · '), { variant: 'warning', anchorOrigin: { vertical: 'top', horizontal: 'center' } });
      return;
    }
    setSaving(true);
    try {
      const body = buildCorrectionBody({
        first: chain.first, latest: chain.latest, answers, reinspectionDate, today
      });
      const saved = await createInspection(body, csrfToken);
      const uploads = correctionUploads(targets, answers, photos, saved.additionIds);
      let failedPhotos = 0;
      await uploads.reduce((queue, upload) => queue.then(() => uploadInspectionImage({
        inspectionId: saved.id, ...upload
      }, csrfToken).catch(() => { failedPhotos += 1; })), Promise.resolve());
      onSaved({ status: saved.status, failedPhotos });
    } catch (error) {
      setProblems([error && error.code === 'SESSION_REQUIRED' ? 'กรุณาเข้าสู่ระบบใหม่ก่อนบันทึก' : 'บันทึกไม่สำเร็จ กรุณาลองใหม่']);
      setSaving(false);
    }
  };

  const busy = saving || Object.values(processing).some(Boolean);
  const vehicle = chain && chain.first;
  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}>
      <DialogTitle disableTypography>
        <Typography variant="h5" className={classes.title}>
          <BuildOutlinedIcon />
          {chain ? `บันทึกรายการแก้ไข ครั้งที่ ${chain.attempt}` : 'บันทึกรายการแก้ไข'}
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        {loadError && <Alert severity="error">{loadError}</Alert>}
        {!chain && !loadError && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลดผลตรวจ" /></Box>}
        {chain && (
          <>
            <Box className={classes.vehicle}>
              <Typography className={classes.plate}>{vehicle.registrationPlate}</Typography>
              <Typography variant="body2" color="textSecondary">
                {[vehicle.formType, vehicle.customerShortName || vehicle.customerFactory || vehicle.customerCode].filter(Boolean).join(' · ')}
              </Typography>
              {chain.latest.reinspectionDate && (
                <Typography variant="body2">{`นัดตรวจ ${formatThaiInspectionDate(chain.latest.reinspectionDate)}`}</Typography>
              )}
            </Box>
            {targets.length === 0 && <Alert severity="success">คันนี้ไม่มีรายการที่ต้องแก้ไขแล้ว</Alert>}
            {targets.map((target) => {
              const { result, note = '' } = answer(target.key);
              return (
                <Box className={classes.target} key={target.key}>
                  <Typography className={classes.targetTitle}>{target.title}</Typography>
                  <Typography variant="body2" className={classes.problem}>
                    {`ปัญหาที่พบ: ${[target.problemType, target.description].filter(Boolean).join(' · ') || '-'}`}
                  </Typography>
                  <Box className={classes.buttons}>
                    <Button
                      variant="outlined"
                      className={clsx(classes.resultButton, result === 'PASS' && classes.passSelected)}
                      startIcon={<CheckIcon />}
                      aria-pressed={result === 'PASS'}
                      onClick={() => setAnswer(target.key, { result: 'PASS' })}
                    >
                      ผ่าน
                    </Button>
                    <Button
                      variant="outlined"
                      className={clsx(classes.resultButton, result === 'FAIL' && classes.failSelected)}
                      startIcon={<CloseIcon />}
                      aria-pressed={result === 'FAIL'}
                      onClick={() => setAnswer(target.key, { result: 'FAIL' })}
                    >
                      ไม่ผ่าน
                    </Button>
                  </Box>
                  <TextField
                    className={classes.field}
                    label="หมายเหตุเพิ่มเติม"
                    value={note}
                    onChange={(event) => setAnswer(target.key, { note: event.target.value })}
                    fullWidth
                    multiline
                    variant="outlined"
                    size="small"
                    inputProps={{ maxLength: 2000 }}
                  />
                  {result && (
                    <Box mt={1.5}>
                      {takesPhotos(target) ? (
                        <ImageAttachments
                          attachments={photos[target.key] || []}
                          onAddFiles={(files) => addPhotos(target.key, files)}
                          onRemove={(id) => setPhotos((current) => ({
                            ...current,
                            [target.key]: (current[target.key] || [])
                              .filter((photo) => photo.id !== id)
                          }))}
                          processing={Boolean(processing[target.key])}
                          error={photoErrors[target.key] || ''}
                        />
                      ) : (
                        <Typography variant="caption" color="textSecondary">
                          Addition ที่แก้ไขแล้วบันทึกเป็นหมายเหตุของผลตรวจ (ไม่มีรูปแนบ)
                        </Typography>
                      )}
                    </Box>
                  )}
                </Box>
              );
            })}
            <Box className={classes.footer}>
              {anyFailing && (
                <TextField
                  label="วันนัดตรวจครั้งถัดไป"
                  type="date"
                  value={reinspectionDate}
                  onChange={(event) => setReinspectionDate(event.target.value)}
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ min: today }}
                  fullWidth
                  variant="outlined"
                  size="small"
                  required
                />
              )}
              <Typography variant="body2" color="textSecondary" className={anyFailing ? classes.field : undefined}>
                {`ผู้ตรวจซ้ำ: ${(user && (user.fullname || user.displayName)) || '-'} · วันที่ตรวจ ${formatThaiInspectionDate(today)}`}
              </Typography>
            </Box>
            {targets.length > 0 && (
              <Box mt={2}><DriverSupportNotice unknownDriver passed={!anyFailing} /></Box>
            )}
            {problems.length > 0 && (
              <Box mt={2}><Alert severity="warning" role="alert">{problems.join(' · ')}</Alert></Box>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>ยกเลิก</Button>
        <Button
          color="primary"
          variant="contained"
          onClick={save}
          disabled={!chain || targets.length === 0 || busy}
          startIcon={saving ? <CircularProgress size={16} /> : null}
        >
          {saving ? 'กำลังบันทึก...' : 'บันทึกผลการแก้ไข'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

CorrectionDialog.propTypes = {
  inspectionId: PropTypes.number.isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired
};

export default CorrectionDialog;
