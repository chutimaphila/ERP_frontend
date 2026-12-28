import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { extraLinkErrorCode, saveExtraSlip, showExtraSlip } from 'src/services/extraLinkService';
import { printHtml } from 'src/utils/tripSheetExport';
import { vehicleName } from 'src/utils/extraVehicle';
import { thaiDate, thaiDateTime } from '../TripManagementView/tripRows';
import { errorText } from './extraRows';
import {
  BANKS, confirmedRounds, roundText, slipContent, slipErrors, slipHtml
} from './slip';

const EMPTY = {
  bank: '', accountNumber: '', accountName: '', phone: ''
};

const useStyles = makeStyles((theme) => ({
  muted: { color: theme.palette.text.secondary, fontSize: 13 },
  rounds: {
    border: '1px solid #D9E4EB', borderRadius: 8, overflow: 'hidden', margin: theme.spacing(1, 0, 2)
  },
  round: {
    display: 'flex', justifyContent: 'space-between', padding: theme.spacing(1, 1.5), borderBottom: '1px solid #D9E4EB', fontSize: 14
  },
  total: {
    display: 'flex', justifyContent: 'space-between', padding: theme.spacing(1, 1.5), background: '#F4F7F9', fontWeight: 700
  },
  field: { marginTop: theme.spacing(2) },
  green: { background: '#15803D', color: '#FFFFFF', '&:hover': { background: '#166534' } },
  paperHead: {
    display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #111827', paddingBottom: theme.spacing(1)
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gridGap: theme.spacing(0.5, 2),
    margin: theme.spacing(1.5, 0),
    [theme.breakpoints.down('xs')]: { gridTemplateColumns: '1fr' }
  },
  account: {
    border: '2px solid #111827', borderRadius: 8, padding: theme.spacing(1.5, 2), margin: theme.spacing(2, 0, 1)
  },
  number: { fontSize: 22, fontWeight: 800 },
  center: { textAlign: 'center' }
}));

/**
 * "ใบส่งบัญชี" of one extra vehicle's day (2026-12-28): OP checks the confirmed rounds, types the
 * bank account, then prints the slip. A slip made before opens as the slip, with "แก้ไข".
 */
function SlipDialog({
  vehicle, company, date, csrfToken, onClose, onSaved
}) {
  const classes = useStyles();
  const mounted = useRef(true);
  const [slip, setSlip] = useState(null);
  const [form, setForm] = useState({
    ...EMPTY, accountName: (vehicle.link && vehicle.link.driverName) || ''
  });
  const [editing, setEditing] = useState(!vehicle.slip);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { busNo } = vehicle;
  const wasMade = useRef(Boolean(vehicle.slip));
  const rounds = confirmedRounds(vehicle);
  const errors = checked ? slipErrors(form) : {};

  useEffect(() => () => {
    mounted.current = false;
  }, []);

  useEffect(() => {
    if (!wasMade.current) return;
    showExtraSlip({ company, date, busNo }, csrfToken)
      .then((answer) => {
        if (mounted.current) setSlip(answer);
      })
      .catch((err) => {
        if (mounted.current) setError(errorText(extraLinkErrorCode(err)));
      });
  }, [company, date, busNo, csrfToken]);

  const change = (name) => (event) => {
    const { value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const edit = () => {
    setForm({
      bank: slip.bank,
      accountNumber: slip.accountNumber,
      accountName: slip.accountName,
      phone: slip.phone || ''
    });
    setChecked(false);
    setError('');
    setEditing(true);
  };

  const save = async () => {
    setChecked(true);
    if (Object.keys(slipErrors(form)).length) return;
    setBusy(true);
    setError('');
    try {
      const answer = await saveExtraSlip({
        company, date, busNo, ...form
      }, csrfToken);
      if (!mounted.current) return;
      setSlip(answer);
      setEditing(false);
      onSaved();
    } catch (err) {
      if (mounted.current) setError(errorText(extraLinkErrorCode(err)));
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const close = () => {
    if (!busy) onClose();
  };
  const changed = slip !== null && slip.tripCount !== rounds.length;
  const content = slip && !editing ? slipContent({ slip, vehicle }) : null;

  return (
    <Dialog open onClose={close} fullWidth maxWidth="sm">
      <DialogTitle>
        {`ใบส่งบัญชี · ${vehicleName({ ...vehicle, extraVehicle: true })}`}
        <Typography className={classes.muted}>{`${company} · ${thaiDate(date)}`}</Typography>
      </DialogTitle>
      <DialogContent>
        {editing && (
          <>
            <div className={classes.rounds}>
              {rounds.map((round) => (
                <div key={`${round.roundTime}|${round.direction}`} className={classes.round}>
                  <span>{`✓ ${roundText(round)} · ${round.route || '-'}`}</span>
                  <span className={classes.muted}>
                    {round.confirmedAt ? `ยืนยัน ${thaiDateTime(round.confirmedAt)} น.` : 'ยืนยันแล้ว'}
                  </span>
                </div>
              ))}
              <div className={classes.total}>
                <span>รวม</span>
                <span>{`${rounds.length} เที่ยว`}</span>
              </div>
            </div>
            <Typography variant="h6">บัญชีรับเงิน</Typography>
            <TextField
              select
              required
              fullWidth
              id="slip-bank"
              label="ธนาคาร"
              variant="outlined"
              size="small"
              className={classes.field}
              value={form.bank}
              onChange={change('bank')}
              error={Boolean(errors.bank)}
              helperText={errors.bank}
            >
              {BANKS.map((bank) => <MenuItem key={bank} value={bank}>{bank}</MenuItem>)}
            </TextField>
            <TextField
              required
              fullWidth
              label="เลขที่บัญชี"
              variant="outlined"
              size="small"
              className={classes.field}
              value={form.accountNumber}
              onChange={change('accountNumber')}
              error={Boolean(errors.accountNumber)}
              helperText={errors.accountNumber}
              inputProps={{
                inputMode: 'numeric', maxLength: 20, autoComplete: 'off', 'aria-label': 'เลขที่บัญชี'
              }}
            />
            <TextField
              required
              fullWidth
              label="ชื่อบัญชี"
              variant="outlined"
              size="small"
              className={classes.field}
              value={form.accountName}
              onChange={change('accountName')}
              error={Boolean(errors.accountName)}
              helperText={errors.accountName || 'ให้ตรงกับหน้าสมุดบัญชี'}
              inputProps={{ maxLength: 200, autoComplete: 'off', 'aria-label': 'ชื่อบัญชี' }}
            />
            <TextField
              fullWidth
              label="เบอร์โทร"
              variant="outlined"
              size="small"
              className={classes.field}
              value={form.phone}
              onChange={change('phone')}
              error={Boolean(errors.phone)}
              helperText={errors.phone}
              inputProps={{
                inputMode: 'tel', maxLength: 15, autoComplete: 'off', 'aria-label': 'เบอร์โทร'
              }}
            />
          </>
        )}

        {!editing && !slip && !error && (
          <Box p={4} className={classes.center}><CircularProgress size={28} /></Box>
        )}

        {content && (
          <>
            {changed && (
              <Box mb={2}>
                <Alert severity="warning">
                  {`เที่ยวที่ยืนยันเปลี่ยนจาก ${slip.tripCount} เป็น ${rounds.length} เที่ยว · กดแก้ไข แล้วทำใบใหม่ก่อนพิมพ์`}
                </Alert>
              </Box>
            )}
            <div className={classes.paperHead}>
              <strong>กุ้งพัฒนา</strong>
              <div style={{ textAlign: 'right' }}>
                <strong>ใบสรุปเที่ยวรถเสริม</strong>
                <Typography className={classes.muted}>{`วันที่ทำ ${content.madeAt}`}</Typography>
              </div>
            </div>
            <div className={classes.facts}>
              {content.facts.map(([label, value]) => (
                <div key={label}>
                  <span className={classes.muted}>{`${label} `}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>รอบ</TableCell>
                  <TableCell>สายวิ่ง</TableCell>
                  <TableCell>ยืนยันเมื่อ</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {content.rows.map(([round, route, at]) => (
                  <TableRow key={round}>
                    <TableCell>{round}</TableCell>
                    <TableCell>{route}</TableCell>
                    <TableCell>{at}</TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell colSpan={2}><strong>รวม</strong></TableCell>
                  <TableCell><strong>{content.total}</strong></TableCell>
                </TableRow>
              </TableBody>
            </Table>
            <div className={classes.account}>
              <Typography className={classes.muted}>บัญชีรับเงิน</Typography>
              <div>{content.bank}</div>
              <div className={classes.number}>{content.account}</div>
              <div>{content.holder}</div>
            </div>
            <Typography className={classes.muted}>{`ผู้ทำ: ${content.by}`}</Typography>
          </>
        )}
        {error && <Box mt={2}><Alert severity="error">{error}</Alert></Box>}
      </DialogContent>
      <DialogActions>
        {editing ? (
          <>
            <Button onClick={slip ? () => setEditing(false) : close} disabled={busy}>ยกเลิก</Button>
            <Button variant="contained" className={classes.green} onClick={save} disabled={busy || rounds.length === 0}>
              {busy ? 'กำลังบันทึก…' : 'ทำใบสรุป'}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={close}>ปิด</Button>
            {slip && <Button color="primary" onClick={edit}>แก้ไข</Button>}
            {slip && (
              <Button
                variant="contained"
                className={classes.green}
                disabled={changed}
                onClick={() => printHtml(slipHtml({ slip, vehicle }))}
              >
                พิมพ์ / บันทึก PDF
              </Button>
            )}
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

SlipDialog.propTypes = {
  vehicle: PropTypes.shape({
    busNo: PropTypes.string.isRequired,
    extraNo: PropTypes.number,
    rounds: PropTypes.arrayOf(PropTypes.object).isRequired,
    link: PropTypes.shape({ driverName: PropTypes.string, plate: PropTypes.string }),
    slip: PropTypes.shape({ tripCount: PropTypes.number })
  }).isRequired,
  company: PropTypes.string.isRequired,
  date: PropTypes.string.isRequired,
  csrfToken: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired
};

export default SlipDialog;
