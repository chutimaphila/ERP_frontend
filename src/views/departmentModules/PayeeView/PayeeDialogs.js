import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, TextField,
  Typography, makeStyles
} from '@material-ui/core';
import { Alert, Autocomplete } from '@material-ui/lab';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import { getPayeeHistory, payeeErrorMessage } from 'src/services/paymentRequestService';
import { BANKS, dateTimeText } from 'src/views/paymentRequest/paymentRequestUtils';

const useStyles = makeStyles((theme) => ({
  field: { marginTop: theme.spacing(2) },
  entry: { padding: theme.spacing(1.5, 0), '& + &': { borderTop: '1px solid #D9E4EB' } },
  changes: { margin: theme.spacing(0.5, 0, 0), paddingLeft: theme.spacing(2.5), overflowWrap: 'anywhere' }
}));

const vehicleText = ({ plate, province, code }) => (
  [plate, province].filter(Boolean).join(' ') || code || '-'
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
  const classes = useStyles();
  const saved = vehicle.account;
  const [form, setForm] = useState({
    bankName: saved ? saved.bankName : '',
    accountName: saved ? saved.accountName : '',
    accountNumber: saved ? saved.accountNumber : ''
  });
  const [problem, setProblem] = useState('');
  const set = (name, value) => setForm((current) => ({ ...current, [name]: value }));

  const submit = (event) => {
    event.preventDefault();
    let found = '';
    if (!form.bankName.trim() || !form.accountName.trim()) found = 'กรอกธนาคารและชื่อบัญชี';
    else if (!/^\d{6,20}$/.test(form.accountNumber.replace(/[\s-]/g, ''))) found = 'เลขบัญชีต้องเป็นตัวเลข 6-20 หลัก';
    setProblem(found);
    if (!found) onSubmit({ vehicleId: vehicle.vehicleId, ...form });
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth aria-labelledby="payee-form-title">
      <form onSubmit={submit} noValidate>
        <DialogTitle id="payee-form-title">{`${saved ? 'แก้ไข' : 'เพิ่ม'}ข้อมูลผู้รับเงิน`}</DialogTitle>
        <DialogContent>
          <Typography>{`ทะเบียน ${vehicleText(vehicle)}`}</Typography>
          <Typography>{`เจ้าของรถ ${vehicle.ownerName || '-'}`}</Typography>
          {saved && saved.ownerChanged && (
            <Box mt={2}>
              <Alert severity="warning">
                {`บัญชีนี้บันทึกไว้ตอนเจ้าของรถคือ ${saved.savedOwnerName || '-'} ตรวจให้ตรงกับเจ้าของปัจจุบันแล้วกดบันทึก`}
              </Alert>
            </Box>
          )}
          <Autocomplete
            freeSolo
            className={classes.field}
            options={BANKS}
            inputValue={form.bankName}
            value={form.bankName || null}
            onInputChange={(event, value) => set('bankName', value)}
            renderInput={(params) => (
              <TextField {...params} required variant="outlined" size="small" label="ธนาคาร" />
            )}
            id="payee-bankName"
          />
          <TextField
            className={classes.field}
            fullWidth
            required
            variant="outlined"
            size="small"
            id="payee-accountName"
            label="ชื่อบัญชี"
            inputProps={{ maxLength: 255 }}
            value={form.accountName}
            onChange={(event) => set('accountName', event.target.value)}
          />
          <TextField
            className={classes.field}
            fullWidth
            required
            variant="outlined"
            size="small"
            id="payee-accountNumber"
            label="เลขที่บัญชี"
            inputProps={{ inputMode: 'numeric', maxLength: 30 }}
            value={form.accountNumber}
            onChange={(event) => set('accountNumber', event.target.value)}
          />
          {(problem || error) && <Box mt={2}><Alert severity="error">{problem || error}</Alert></Box>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={busy}>ยกเลิก</Button>
          <Button type="submit" color="primary" variant="contained" disabled={busy}>บันทึก</Button>
        </DialogActions>
      </form>
    </Dialog>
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
  bank_name: 'ธนาคาร', account_name: 'ชื่อบัญชี', account_number: 'เลขที่บัญชี', owner_name: 'เจ้าของรถ'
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
