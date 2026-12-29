import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Grid, TextField,
  Typography, makeStyles
} from '@material-ui/core';
import { Alert, Autocomplete } from '@material-ui/lab';
import AccountBalanceOutlinedIcon from '@material-ui/icons/AccountBalanceOutlined';
import AddOutlinedIcon from '@material-ui/icons/AddOutlined';
import EditOutlinedIcon from '@material-ui/icons/EditOutlined';
import FormStepDialog from 'src/components/FormStepDialog';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import { getPayeeHistory, payeeErrorMessage } from 'src/services/paymentRequestService';
import {
  BANKS, BRANCH_CODE_PROBLEM, dateTimeText, isBranchCode
} from 'src/views/paymentRequest/paymentRequestUtils';

const useStyles = makeStyles((theme) => ({
  entry: { padding: theme.spacing(1.5, 0), '& + &': { borderTop: '1px solid #D9E4EB' } },
  changes: { margin: theme.spacing(0.5, 0, 0), paddingLeft: theme.spacing(2.5), overflowWrap: 'anywhere' }
}));

const vehicleText = ({ plate, province, code }) => (
  [plate, province].filter(Boolean).join(' ') || code || '-'
);

/** Short name of the company the vehicle runs for, else what is known of it. */
export const companyText = ({ customerShortName, customerFullName, customerCode }) => (
  customerShortName || customerFullName || customerCode || ''
);

const vehicleType = PropTypes.shape({
  vehicleId: PropTypes.number.isRequired,
  ownerName: PropTypes.string,
  account: PropTypes.object
});

/** Adds or changes the account of one vehicle. The vehicle itself is only shown. */
export function PayeeFormDialog({
  vehicle, busy, error, onClose, onSubmit
}) {
  const saved = vehicle.account;
  const [form, setForm] = useState({
    bankName: saved ? saved.bankName : '',
    accountName: saved ? saved.accountName : '',
    accountNumber: saved ? saved.accountNumber : '',
    branchCode: (saved && saved.branchCode) || ''
  });
  const [problem, setProblem] = useState('');
  const set = (name, value) => setForm((current) => ({ ...current, [name]: value }));

  const submit = () => {
    let wrong = '';
    if (!/^\d{6,20}$/.test(form.accountNumber.replace(/[\s-]/g, ''))) wrong = 'เลขบัญชีต้องเป็นตัวเลข 6-20 หลัก';
    else if (!isBranchCode(form.branchCode)) wrong = BRANCH_CODE_PROBLEM;
    setProblem(wrong);
    if (!wrong) onSubmit({ vehicleId: vehicle.vehicleId, ...form });
  };

  const required = { bankName: 'ธนาคาร', accountName: 'ชื่อบัญชี', accountNumber: 'เลขที่บัญชี' };
  const labels = { ...required, branchCode: 'รหัสสาขา (ถ้าทราบ)' };
  const readOnly = (label, value) => (
    <TextField fullWidth disabled variant="outlined" size="small" label={label} InputLabelProps={{ shrink: true }} value={value || '-'} />
  );
  const input = (name, inputProps) => (
    <TextField
      fullWidth
      required={name in required}
      variant="outlined"
      size="small"
      id={`payee-${name}`}
      label={labels[name]}
      InputLabelProps={{ shrink: true }}
      disabled={busy}
      inputProps={inputProps}
      value={form[name]}
      onChange={(event) => set(name, event.target.value)}
    />
  );

  return (
    <FormStepDialog
      title={`${saved ? 'แก้ไข' : 'เพิ่ม'}ข้อมูลผู้รับเงิน`}
      subtitle={`ทะเบียน ${vehicleText(vehicle)}`}
      icon={saved ? EditOutlinedIcon : AddOutlinedIcon}
      editing={Boolean(saved)}
      busy={busy}
      error={problem || error}
      missing={() => Object.keys(required).filter((name) => !form[name].trim())
        .map((name) => labels[name])}
      submitLabel={saved ? 'บันทึกการแก้ไข' : 'บันทึก'}
      onClose={onClose}
      onSubmit={submit}
      steps={[{
        label: 'ข้อมูลบัญชีธนาคาร',
        icon: AccountBalanceOutlinedIcon,
        hint: 'ข้อมูลรถและเจ้าของรถแก้ไขที่หน้านี้ไม่ได้ ถ้าไม่ถูกต้องให้แจ้งแผนก HR & GA',
        content: (
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>{readOnly('เจ้าของรถ', vehicle.ownerName)}</Grid>
            <Grid item xs={12} sm={6}>
              {readOnly('เบอร์รถ / บริษัทที่วิ่งงาน', [vehicle.code, companyText(vehicle)].filter(Boolean).join(' / '))}
            </Grid>
            {saved && saved.ownerChanged && (
              <Grid item xs={12}>
                <Alert severity="warning">
                  {`บัญชีนี้บันทึกไว้ตอนเจ้าของรถคือ ${saved.savedOwnerName || '-'} ตรวจให้ตรงกับเจ้าของปัจจุบันแล้วกดบันทึก`}
                </Alert>
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <Autocomplete
                freeSolo
                forcePopupIcon
                openOnFocus
                openText="แสดงตัวเลือก"
                closeText="ปิดตัวเลือก"
                options={BANKS}
                disabled={busy}
                inputValue={form.bankName}
                value={form.bankName || null}
                onInputChange={(event, value) => set('bankName', value)}
                renderInput={(params) => (
                  <TextField {...params} required variant="outlined" size="small" label={labels.bankName} InputLabelProps={{ shrink: true }} />
                )}
                id="payee-bankName"
              />
            </Grid>
            <Grid item xs={12} sm={6}>{input('accountNumber', { inputMode: 'numeric', maxLength: 30 })}</Grid>
            <Grid item xs={12} sm={6}>{input('accountName', { maxLength: 255 })}</Grid>
            <Grid item xs={12} sm={6}>{input('branchCode', { inputMode: 'numeric', maxLength: 10 })}</Grid>
          </Grid>
        )
      }]}
    />
  );
}

PayeeFormDialog.propTypes = {
  vehicle: vehicleType.isRequired,
  busy: PropTypes.bool.isRequired,
  error: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired
};

export function PayeeDeleteDialog({
  vehicle, busy, error, onClose, onConfirm
}) {
  return (
    <Dialog open onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth aria-labelledby="payee-delete-title">
      <DialogTitle id="payee-delete-title">ลบข้อมูลผู้รับเงิน</DialogTitle>
      <DialogContent>
        <Typography>
          {`ลบบัญชี ${vehicle.account.bankName} ${vehicle.account.accountNumber} ของรถทะเบียน ${vehicleText(vehicle)}?`}
        </Typography>
        <Typography variant="body2" color="textSecondary">ข้อมูลรถไม่ถูกลบ และยังดูบัญชีเดิมได้ในประวัติ</Typography>
        {error && <Box mt={2}><Alert severity="error">{error}</Alert></Box>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>ยกเลิก</Button>
        <Button color="secondary" variant="contained" disabled={busy} onClick={onConfirm}>ลบ</Button>
      </DialogActions>
    </Dialog>
  );
}

PayeeDeleteDialog.propTypes = {
  vehicle: vehicleType.isRequired,
  busy: PropTypes.bool.isRequired,
  error: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired
};

const ACTION_LABELS = { create: 'เพิ่มข้อมูล', update: 'แก้ไขข้อมูล', delete: 'ลบข้อมูล' };
const FIELD_LABELS = {
  bank_name: 'ธนาคาร', account_name: 'ชื่อบัญชี', account_number: 'เลขที่บัญชี', branch_code: 'รหัสสาขา', owner_name: 'เจ้าของรถ'
};

/** Who changed the account of a vehicle, from what to what; newest first. */
export function PayeeHistoryDialog({ vehicle, onClose }) {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const [history, setHistory] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getPayeeHistory(vehicle.vehicleId)
      .then((rows) => { if (isMountedRef.current) setHistory(rows); })
      .catch((err) => { if (isMountedRef.current) setError(payeeErrorMessage(err)); });
  }, [isMountedRef, vehicle.vehicleId]);

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth aria-labelledby="payee-history-title">
      <DialogTitle id="payee-history-title">{`ประวัติ · ทะเบียน ${vehicleText(vehicle)}`}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error">{error}</Alert>}
        {!history && !error && <Box py={3} textAlign="center"><CircularProgress /></Box>}
        {history && history.length === 0 && <Typography color="textSecondary">ยังไม่มีประวัติ</Typography>}
        {(history || []).map((entry) => (
          <div key={entry.id} className={classes.entry}>
            <Typography variant="h6">{ACTION_LABELS[entry.action]}</Typography>
            <Typography variant="body2" color="textSecondary">
              {`${dateTimeText(entry.createdAt)} น. โดย ${entry.actorName}`}
            </Typography>
            <ul className={classes.changes}>
              {entry.changes.map(({ field, before, after }) => (
                <li key={field}>{`${FIELD_LABELS[field]}: ${before || '-'} → ${after || '-'}`}</li>
              ))}
            </ul>
          </div>
        ))}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>ปิด</Button></DialogActions>
    </Dialog>
  );
}

PayeeHistoryDialog.propTypes = {
  vehicle: vehicleType.isRequired,
  onClose: PropTypes.func.isRequired
};
