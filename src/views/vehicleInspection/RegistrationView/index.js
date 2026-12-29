import React, { useEffect, useState } from 'react';
import { useHistory, useParams } from 'react-router-dom';
import {
  Box, Button, Card, CardContent, CircularProgress, Container,
  Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert, Autocomplete } from '@material-ui/lab';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import LocalShippingOutlinedIcon from '@material-ui/icons/LocalShippingOutlined';
import DateField from 'src/components/DateField';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import {
  decideRegistration, deleteRegistration, getRegistration, receiveRegistration, saveRegistration
} from 'src/services/vehicleInspectionRecordService';
import { fetchVehicleCustomers } from 'src/services/vehicleService';
import { ChecklistGroup } from '../ChecklistItem';
import {
  INSPECTION_CHECKLIST_GROUPS, INSPECTION_CHECKLIST_ITEMS, createEmptyChecklistResults
} from '../inspectionChecklist';
import { isMeaningfulText } from '../inspectionValidation';
import { formatThaiInspectionDateTime, getBangkokDateString } from '../vehicleInspectionDateUtils';
import { FORM_TYPES } from '../correctionSheet';
import { RESULT_LABELS, registrationStage } from '../RegistrationsView';
import useInspectionSession from '../useInspectionSession';
import usePageStyles from '../pageStyles';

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
  drivingLicenseType: '',
  formType: 'VAN',
  mileage: '',
  customer: null,
  inspectionDate: getBangkokDateString(),
  remarks: ''
});

/** Factory master row -> { code, name } with the "short · full" label used across the app. */
export const toCustomerOption = (row) => ({
  code: row.CODE,
  name: [row.SHORT_NAME || row.CODE, row.FULL_NAME]
    .filter((name, index, all) => name && all.indexOf(name) === index).join(' · ')
});

/** Licence types shown in full; the short value is what the API stores. */
export const DRIVING_LICENSE_TYPES = [
  { value: 'รถยนต์ส่วนบุคคล', label: 'ใบอนุญาตขับรถยนต์ส่วนบุคคล' },
  { value: 'รถยนต์ส่วนบุคคลตลอดชีพ', label: 'ใบอนุญาตขับรถยนต์ส่วนบุคคลตลอดชีพ' },
  ...[1, 2, 3, 4, 5].map((type) => ({ value: `ท.${type}`, label: `ใบอนุญาตเป็นผู้ขับรถทุกประเภทชนิดที่ ${type}` }))
];

const validMileage = (value) => /^[0-9]{1,7}$/.test(String(value).trim());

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

/** null when every item is answered and each FAIL has a note. */
export function checklistError(results) {
  const missing = INSPECTION_CHECKLIST_ITEMS.filter((item) => !results[item.id].result);
  if (missing.length > 0) return `ยังตรวจไม่ครบ เหลือ ${missing.length} ข้อ`;
  const incomplete = INSPECTION_CHECKLIST_ITEMS.find((item) => results[item.id].result === 'FAIL'
    && !isMeaningfulText(results[item.id].description));
  return incomplete ? `ข้อ ${incomplete.id}: ระบุหมายเหตุของข้อที่ไม่ผ่าน` : null;
}

export const toItemsBody = (results) => INSPECTION_CHECKLIST_ITEMS.map((item) => {
  const answer = results[item.id];
  const note = answer.description.trim();
  return answer.result === 'FAIL' || note
    ? { itemNo: item.id, result: answer.result, description: note }
    : { itemNo: item.id, result: 'PASS' };
});

// Draft of an unsaved new registration: kept while the user moves between pages, gone on refresh
// (same rule as the inspection workflow draft).
let newRegistrationDraft = null;

/** /registrations/new and /registrations/:id: a new vehicle's check before it is taken on. */
function RegistrationView() {
  const classes = useStyles();
  const page = usePageStyles();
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
  const [customers, setCustomers] = useState([]);
  const [customerError, setCustomerError] = useState('');

  useEffect(() => {
    fetchVehicleCustomers()
      .then((rows) => setCustomers(rows.map(toCustomerOption)))
      .catch(() => setCustomerError('โหลดรายชื่อบริษัทไม่สำเร็จ รีเฟรชหน้าเพื่อลองใหม่'));
  }, []);

  useEffect(() => {
    if (isNew) return;
    getRegistration(Number(registrationId))
      .then((loaded) => {
        setRecord(loaded);
        setFields({
          registrationPlate: loaded.registrationPlate,
          province: loaded.province || '',
          driverName: loaded.driverName,
          drivingLicenseType: loaded.drivingLicenseType || '',
          formType: loaded.formType,
          mileage: loaded.mileage === null || loaded.mileage === undefined ? '' : String(loaded.mileage),
          customer: loaded.customerCode
            ? { code: loaded.customerCode, name: loaded.customerName || loaded.customerCode }
            : null,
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
        setActionError('รายการนี้ถูกพิจารณาไปแล้ว รีเฟรชหน้าเพื่อดูสถานะล่าสุด');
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
    if (problem || !fields.registrationPlate.trim() || !fields.driverName.trim()
      || !fields.drivingLicenseType || !validMileage(fields.mileage) || !fields.customer) {
      setShowErrors(true);
      setActionError(problem
        || 'กรอกทะเบียนรถ ชื่อพนักงานขับรถ ประเภทใบขับขี่ เลขไมล์ และบริษัทที่จะวิ่งงาน');
      return;
    }
    const body = {
      ...(isNew ? {} : { id: record.id }),
      registrationPlate: fields.registrationPlate.trim(),
      province: fields.province.trim() || null,
      driverName: fields.driverName.trim(),
      drivingLicenseType: fields.drivingLicenseType,
      formType: fields.formType,
      mileage: Number(fields.mileage.trim()),
      customerCode: fields.customer.code,
      customerName: fields.customer.name,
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
    accepted: record && record.result !== 'PASSED'
      ? 'รถคันนี้ยังมีข้อที่ไม่ผ่าน ยืนยันส่งให้ AdminHR บันทึกรถเข้าระบบเลย? จะแก้ไขรายการนี้ไม่ได้อีก'
      : 'ยืนยันรับรถคันนี้? ระบบจะส่งให้ AdminHR บันทึกรถเข้าระบบ และจะแก้ไขรายการนี้ไม่ได้อีก',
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
      <Page title="ลงทะเบียนรถเข้าใหม่">
        <Box p={3} display="flex" justifyContent="center">
          {loadError ? <Alert severity="error">{loadError}</Alert> : <CircularProgress aria-label="กำลังโหลด" />}
        </Box>
      </Page>
    );
  }

  return (
    <Page className={page.root} title="ลงทะเบียนรถเข้าใหม่">
      <Container maxWidth="md" disableGutters>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION / NEW VEHICLE"
          title={isNew ? 'ตรวจสภาพรถก่อนรับเข้าใช้งาน' : `รถเข้าใหม่ ${record.registrationPlate}`}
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
        {pending && !canApprove && (
          <Box mb={2}><Alert severity="info">รอหัวหน้า (Supervisor ขึ้นไป) ยืนยันก่อนส่งให้ AdminHR</Alert></Box>
        )}
        {pending && record.result !== 'PASSED' && (
          <Box mb={2}>
            <Alert severity="warning">
              ยังมีข้อที่ไม่ผ่าน หัวหน้ายืนยันส่งให้ AdminHR ได้เลย
              หรือแก้ไขรถแล้วบันทึกผลตรวจใหม่ก่อนก็ได้
            </Alert>
          </Box>
        )}
        {record && record.decision === 'accepted' && record.result !== 'PASSED' && (
          <Box mb={2}><Alert severity="warning">รถคันนี้ถูกส่งให้ AdminHR ทั้งที่ยังมีข้อที่ไม่ผ่าน ดูรายการด้านล่าง</Alert></Box>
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
              <TextField
                className={classes.field}
                select
                label="ประเภทใบขับขี่"
                value={fields.drivingLicenseType}
                onChange={setField('drivingLicenseType')}
                error={showErrors && !fields.drivingLicenseType}
                helperText={showErrors && !fields.drivingLicenseType ? 'เลือกประเภทใบขับขี่' : ''}
                disabled={!editable}
                fullWidth
                required
              >
                {DRIVING_LICENSE_TYPES.map((type) => (
                  <MenuItem key={type.value} value={type.value}>{type.label}</MenuItem>
                ))}
              </TextField>
              <TextField className={classes.field} select label="ประเภทรถ" value={fields.formType} onChange={setField('formType')} disabled={!editable} fullWidth>
                {FORM_TYPES.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
              </TextField>
              <TextField
                className={classes.field}
                label="เลขไมล์ (กม.)"
                value={fields.mileage}
                onChange={setField('mileage')}
                inputProps={{ inputMode: 'numeric', maxLength: 7 }}
                error={showErrors && !validMileage(fields.mileage)}
                helperText={showErrors && !validMileage(fields.mileage) ? 'กรอกเลขไมล์เป็นตัวเลข' : ''}
                disabled={!editable}
                fullWidth
                required
              />
              <Autocomplete
                className={classes.field}
                options={customers}
                value={fields.customer}
                onChange={(event, value) => setFields({ ...fields, customer: value })}
                getOptionLabel={(option) => option.name}
                getOptionSelected={(option, value) => option.code === value.code}
                noOptionsText="ไม่พบบริษัท"
                disabled={!editable}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="บริษัทที่จะวิ่งงาน"
                    required
                    error={Boolean(customerError) || (showErrors && !fields.customer)}
                    helperText={customerError || (showErrors && !fields.customer ? 'เลือกบริษัทที่จะวิ่งงาน' : '')}
                  />
                )}
              />
              <DateField
                className={classes.field}
                label="วันที่ตรวจ"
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
                    {`${item.id}. ${item.label}: ${results[item.id].description}`}
                  </Typography>
                ))}
                {INSPECTION_CHECKLIST_ITEMS.every((item) => results[item.id].result !== 'FAIL') && (
                  <Typography color="textSecondary">ผ่านทุกข้อ</Typography>
                )}
                {INSPECTION_CHECKLIST_ITEMS.some((item) => results[item.id].result === 'PASS' && results[item.id].description) && (
                  <Box mt={2}>
                    <Typography variant="subtitle2" gutterBottom>หมายเหตุข้อที่ผ่าน</Typography>
                    {INSPECTION_CHECKLIST_ITEMS
                      .filter((item) => results[item.id].result === 'PASS' && results[item.id].description)
                      .map((item) => (
                        <Typography key={item.id} variant="body2">
                          {`${item.id}. ${item.label}: ${results[item.id].description}`}
                        </Typography>
                      ))}
                  </Box>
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

          <Box className={page.toolbar}>
            {editable && (
              <Button type="submit" color="primary" variant="contained" disabled={busy}>
                {isNew ? 'บันทึกผลตรวจ' : 'บันทึกการแก้ไข'}
              </Button>
            )}
            {canApprove && pending && (
              <>
                <Button
                  variant="contained"
                  color="primary"
                  disabled={busy}
                  onClick={() => setConfirm('accepted')}
                >
                  ยืนยัน (ส่ง AdminHR)
                </Button>
                <Button variant="outlined" disabled={busy} onClick={() => setConfirm('rejected')}>ไม่รับ</Button>
              </>
            )}
            {editable && !isNew && (
              <Button variant="outlined" disabled={busy} onClick={() => setConfirm('delete')}>ลบ</Button>
            )}
            {canReceive && record && record.decision === 'accepted' && !record.hrReceivedAt && (
              <Button variant="contained" color="primary" disabled={busy} onClick={() => setConfirm('receive')}>
                บันทึกเข้าระบบข้อมูลรถแล้ว
              </Button>
            )}
          </Box>
        </form>
      </Container>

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
