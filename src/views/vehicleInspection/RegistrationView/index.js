import React, { useEffect, useState } from 'react';
import { useHistory, useParams } from 'react-router-dom';
import {
  Box, Button, Card, CardContent, CircularProgress,
  Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import LocalShippingOutlinedIcon from '@material-ui/icons/LocalShippingOutlined';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import {
  decideRegistration, deleteRegistration, getRegistration, receiveRegistration, saveRegistration
} from 'src/services/vehicleInspectionRecordService';
import { ChecklistGroup } from '../ChecklistItem';
import {
  INSPECTION_CHECKLIST_GROUPS, INSPECTION_CHECKLIST_ITEMS, createEmptyChecklistResults
} from '../inspectionChecklist';
import { isMeaningfulText } from '../inspectionValidation';
import { formatThaiInspectionDateTime, getBangkokDateString } from '../vehicleInspectionDateUtils';
import { FORM_TYPES } from '../correctionSheet';
import { RESULT_LABELS, registrationStage } from '../RegistrationsView';
import useInspectionSession from '../useInspectionSession';

const useStyles = makeStyles((theme) => ({
  root: { minHeight: '100%', paddingTop: theme.spacing(3), paddingBottom: theme.spacing(3) },
  header: { marginBottom: theme.spacing(2) },
  card: { marginBottom: theme.spacing(2) },
  field: { marginBottom: theme.spacing(2) },
  button: { marginRight: theme.spacing(1), marginBottom: theme.spacing(1), minHeight: 44 }
}));

const emptyFields = () => ({
  registrationPlate: '',
  province: '',
  driverName: '',
  formType: 'VAN',
  inspectionDate: getBangkokDateString(),
  remarks: ''
});

/** API items -> checklist answers (no photos for registrations). */
export function toChecklistResults(items) {
  const results = createEmptyChecklistResults();
  items.forEach((item) => {
    results[item.itemNo] = {
      result: item.result,
      problemType: item.problemType || '',
      description: item.description || '',
      attachments: []
    };
  });
  return results;
}

/** null when every item is answered and each FAIL has a problem type and description. */
export function checklistError(results) {
  const missing = INSPECTION_CHECKLIST_ITEMS.filter((item) => !results[item.id].result);
  if (missing.length > 0) return `ยังตรวจไม่ครบ เหลือ ${missing.length} ข้อ`;
  const incomplete = INSPECTION_CHECKLIST_ITEMS.find((item) => results[item.id].result === 'FAIL'
    && (!isMeaningfulText(results[item.id].problemType)
      || !isMeaningfulText(results[item.id].description)));
  return incomplete ? `ข้อ ${incomplete.id}: ระบุประเภทและรายละเอียดปัญหา` : null;
}

export const toItemsBody = (results) => INSPECTION_CHECKLIST_ITEMS.map((item) => {
  const answer = results[item.id];
  return answer.result === 'FAIL'
    ? {
      itemNo: item.id, result: 'FAIL', problemType: answer.problemType.trim(), description: answer.description.trim()
    }
    : { itemNo: item.id, result: 'PASS' };
});

// Draft of an unsaved new registration: kept while the user moves between pages, gone on refresh
// (same rule as the inspection workflow draft).
let newRegistrationDraft = null;

/** /registrations/new and /registrations/:id: new subcontract vehicle check and decision. */
function RegistrationView() {
  const classes = useStyles();
  const history = useHistory();
  const { registrationId } = useParams();
  const isNew = registrationId === 'new';
  const {
    csrfToken, canWrite, canReceive, canApprove
  } = useInspectionSession();
  const [record, setRecord] = useState(null);
  const [fields, setFields] = useState(() => (
    isNew && newRegistrationDraft ? newRegistrationDraft.fields : emptyFields()
  ));
  const [results, setResults] = useState(() => (
    isNew && newRegistrationDraft ? newRegistrationDraft.results : createEmptyChecklistResults()
  ));
  const [expanded, setExpanded] = useState(() => new Set([INSPECTION_CHECKLIST_GROUPS[0].id]));
  const [showErrors, setShowErrors] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isNew) return;
    getRegistration(Number(registrationId))
      .then((loaded) => {
        setRecord(loaded);
        setFields({
          registrationPlate: loaded.registrationPlate,
          province: loaded.province || '',
          driverName: loaded.driverName,
          formType: loaded.formType,
          inspectionDate: loaded.inspectionDate,
          remarks: loaded.remarks || ''
        });
        setResults(toChecklistResults(loaded.items));
      })
      .catch((error) => setLoadError(error.status === 404 ? 'ไม่พบรายการนี้' : 'โหลดรายการไม่สำเร็จ กรุณาลองใหม่'));
  }, [isNew, registrationId]);

  useEffect(() => {
    if (isNew) newRegistrationDraft = { fields, results };
  }, [isNew, fields, results]);

  const editable = canWrite && (isNew || (record && record.decision === 'pending'));
  const pending = Boolean(record && record.decision === 'pending');
  // HR opens a registration from its inbox, so an existing one goes back where it came from
  const backToList = () => (isNew ? history.push('/app/vehicle-inspection/registrations') : history.goBack());

  const run = async (action, after) => {
    setBusy(true);
    setActionError('');
    try {
      await action();
      after();
    } catch (error) {
      if (error.code === 'CONFLICT') {
        setActionError('รายการนี้ถูกพิจารณาไปแล้ว หรือยังตรวจไม่ผ่านครบ 32 ข้อ รีเฟรชหน้าเพื่อดูสถานะล่าสุด');
      } else if (error.status === 403) setActionError('บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้');
      else setActionError('บันทึกไม่สำเร็จ กรุณาตรวจข้อมูลแล้วลองใหม่');
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  };

  const save = (event) => {
    event.preventDefault();
    const problem = checklistError(results);
    if (problem || !fields.registrationPlate.trim() || !fields.driverName.trim()) {
      setShowErrors(true);
      setActionError(problem || 'กรอกทะเบียนรถและชื่อพนักงานขับรถ');
      return;
    }
    const body = {
      ...(isNew ? {} : { id: record.id }),
      registrationPlate: fields.registrationPlate.trim(),
      province: fields.province.trim() || null,
      driverName: fields.driverName.trim(),
      formType: fields.formType,
      inspectionDate: fields.inspectionDate,
      remarks: fields.remarks.trim() || null,
      items: toItemsBody(results)
    };
    run(() => saveRegistration(body, csrfToken), () => {
      if (isNew) newRegistrationDraft = null;
      backToList();
    });
  };

  const confirmActions = {
    accepted: () => run(() => decideRegistration(record.id, 'accepted', csrfToken), backToList),
    rejected: () => run(() => decideRegistration(record.id, 'rejected', csrfToken), backToList),
    delete: () => run(() => deleteRegistration(record.id, csrfToken), backToList),
    receive: () => run(() => receiveRegistration(record.id, csrfToken), backToList)
  };
  const confirmTexts = {
    accepted: 'ยืนยันรับรถคันนี้? ระบบจะส่งให้ AdminHR บันทึกรถเข้าระบบ และจะแก้ไขรายการนี้ไม่ได้อีก',
    rejected: 'ไม่รับรถคันนี้? จะแก้ไขรายการนี้ไม่ได้อีก',
    delete: 'ลบรายการตรวจนี้?',
    receive: 'ยืนยันว่าบันทึกรถคันนี้เข้าระบบข้อมูลรถแล้ว?'
  };

  const setField = (key) => (event) => setFields({ ...fields, [key]: event.target.value });
  const setResult = (itemId, result, clearDefect) => setResults((current) => ({
    ...current,
    [itemId]: result === 'PASS' && clearDefect
      ? {
        result, problemType: '', description: '', attachments: []
      }
      : { ...current[itemId], result }
  }));
  const updateFailure = (itemId, patch) => setResults((current) => ({
    ...current, [itemId]: { ...current[itemId], ...patch }
  }));
  const toggleGroup = (groupId) => setExpanded((current) => {
    const next = new Set(current);
    if (next.has(groupId)) next.delete(groupId); else next.add(groupId);
    return next;
  });

  if (!isNew && !record) {
    return (
      <Page title="ลงทะเบียนรถร่วมใหม่">
        <Box p={3} display="flex" justifyContent="center">
          {loadError ? <Alert severity="error">{loadError}</Alert> : <CircularProgress aria-label="กำลังโหลด" />}
        </Box>
      </Page>
    );
  }

  return (
    <Page className={classes.root} title="ลงทะเบียนรถร่วมใหม่">
      <Box px={{ xs: 1, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION / NEW SUBCONTRACT"
          title={isNew ? 'ลงทะเบียนรถร่วมใหม่' : `รถร่วม ${record.registrationPlate}`}
          description={record ? `${registrationStage(record)} · ผลตรวจ ${RESULT_LABELS[record.result]}` : 'กรอกข้อมูลรถและเช็คลิสต์ 32 ข้อ'}
          icon={<LocalShippingOutlinedIcon />}
          actions={(
            <Button variant="outlined" startIcon={<ArrowBackIcon />} onClick={backToList}>รายการทั้งหมด</Button>
          )}
        />
        {record && (
          <Typography variant="body2" color="textSecondary" gutterBottom>
            {`ผู้ตรวจ ${record.recordedBy}`}
            {record.decidedBy && ` · พิจารณาโดย ${record.decidedBy} เมื่อ ${formatThaiInspectionDateTime(record.decidedAt)}`}
            {record.hrReceivedBy && ` · HR บันทึกโดย ${record.hrReceivedBy} เมื่อ ${formatThaiInspectionDateTime(record.hrReceivedAt)}`}
          </Typography>
        )}
        {isNew && (
          <Typography variant="caption" color="textSecondary" component="p" gutterBottom>
            ระบบบันทึกแบบร่างอัตโนมัติ โดยจะหายไปเมื่อรีเฟรชหน้าจอ
          </Typography>
        )}
        {pending && !canApprove && record.result === 'PASSED' && (
          <Box mb={2}><Alert severity="info">ตรวจผ่านครบแล้ว รอหัวหน้า (Supervisor ขึ้นไป) ยืนยันก่อนส่งให้ AdminHR</Alert></Box>
        )}
        {pending && record.result !== 'PASSED' && (
          <Box mb={2}><Alert severity="warning">ยังไม่ผ่านบางข้อ แก้ไขรถแล้วบันทึกผลตรวจใหม่ จึงจะส่งให้หัวหน้ายืนยันได้</Alert></Box>
        )}
        {actionError && !confirm && <Box mb={2}><Alert severity="error" role="alert">{actionError}</Alert></Box>}
        <form onSubmit={save}>
          <Card className={classes.card}>
            <CardContent>
              <TextField
                className={classes.field}
                label="ทะเบียนรถ"
                value={fields.registrationPlate}
                onChange={setField('registrationPlate')}
                inputProps={{ maxLength: 50 }}
                error={showErrors && !fields.registrationPlate.trim()}
                disabled={!editable}
                fullWidth
                required
              />
              <TextField className={classes.field} label="จังหวัด" value={fields.province} onChange={setField('province')} inputProps={{ maxLength: 100 }} disabled={!editable} fullWidth />
              <TextField
                className={classes.field}
                label="ชื่อพนักงานขับรถ"
                value={fields.driverName}
                onChange={setField('driverName')}
                inputProps={{ maxLength: 300 }}
                error={showErrors && !fields.driverName.trim()}
                disabled={!editable}
                fullWidth
                required
              />
              <TextField className={classes.field} select label="ประเภทรถ" value={fields.formType} onChange={setField('formType')} disabled={!editable} fullWidth>
                {FORM_TYPES.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
              </TextField>
              <TextField
                className={classes.field}
                label="วันที่ตรวจ"
                type="date"
                value={fields.inspectionDate}
                onChange={setField('inspectionDate')}
                InputLabelProps={{ shrink: true }}
                disabled={!editable}
                fullWidth
                required
              />
              <TextField label="หมายเหตุ" value={fields.remarks} onChange={setField('remarks')} disabled={!editable} multiline fullWidth />
            </CardContent>
          </Card>

          {!editable && (
            <Card className={classes.card} data-testid="registration-findings">
              <CardContent>
                <Typography variant="h6" gutterBottom>ข้อที่ไม่ผ่าน</Typography>
                {INSPECTION_CHECKLIST_ITEMS.filter((item) => results[item.id].result === 'FAIL').map((item) => (
                  <Typography key={item.id} variant="body2">
                    {`${item.id}. ${item.label}: ${results[item.id].problemType} · ${results[item.id].description}`}
                  </Typography>
                ))}
                {INSPECTION_CHECKLIST_ITEMS.every((item) => results[item.id].result !== 'FAIL') && (
                  <Typography color="textSecondary">ผ่านทุกข้อ</Typography>
                )}
              </CardContent>
            </Card>
          )}
          <Box className={classes.card} display={editable ? 'block' : 'none'}>
            {INSPECTION_CHECKLIST_GROUPS.map((group) => (
              <ChecklistGroup
                key={group.id}
                group={group}
                results={results}
                expanded={expanded.has(group.id)}
                onToggle={() => toggleGroup(group.id)}
                showValidationErrors={showErrors}
                onSetResult={setResult}
                onUpdateFailure={updateFailure}
                processingKeys={new Set()}
                attachmentErrors={{}}
              />
            ))}
          </Box>

          <Box display="flex" flexWrap="wrap">
            {editable && (
              <Button className={classes.button} type="submit" color="primary" variant="contained" disabled={busy}>
                {isNew ? 'บันทึกผลตรวจ' : 'บันทึกการแก้ไข'}
              </Button>
            )}
            {canApprove && pending && (
              <>
                <Button
                  className={classes.button}
                  variant="contained"
                  color="primary"
                  disabled={busy || record.result !== 'PASSED'}
                  onClick={() => setConfirm('accepted')}
                >
                  ยืนยัน (ส่ง AdminHR)
                </Button>
                <Button className={classes.button} variant="outlined" disabled={busy} onClick={() => setConfirm('rejected')}>ไม่รับ</Button>
              </>
            )}
            {editable && !isNew && (
              <Button className={classes.button} variant="outlined" disabled={busy} onClick={() => setConfirm('delete')}>ลบ</Button>
            )}
            {canReceive && record && record.decision === 'accepted' && !record.hrReceivedAt && (
              <Button className={classes.button} variant="contained" color="primary" disabled={busy} onClick={() => setConfirm('receive')}>
                บันทึกเข้าระบบข้อมูลรถแล้ว
              </Button>
            )}
          </Box>
        </form>
      </Box>

      <Dialog open={Boolean(confirm)} onClose={() => !busy && setConfirm(null)} fullWidth maxWidth="xs">
        <DialogTitle>ยืนยัน</DialogTitle>
        <DialogContent>
          <Typography>{confirm && confirmTexts[confirm]}</Typography>
          {actionError && <Alert severity="error" role="alert">{actionError}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)} disabled={busy}>ยกเลิก</Button>
          <Button color="primary" variant="contained" disabled={busy} onClick={() => confirm && confirmActions[confirm]()}>ยืนยัน</Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}

export default RegistrationView;
