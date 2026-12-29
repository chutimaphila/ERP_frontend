import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField, Typography,
  makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import {
  dayAndTime, expiryNote, litersText, money, STATIONS
} from './fuelRows';

const useStyles = makeStyles((theme) => ({
  facts: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gridGap: theme.spacing(1, 2),
    padding: theme.spacing(1.5),
    borderRadius: 8,
    backgroundColor: '#F4F7F9'
  },
  field: { marginTop: theme.spacing(2) }
}));

/** Confirms a fill: the petrol station, and the odometer / receipt number / card if typed wrong. */
export default function BillDialog({
  record, cards, today, busy, error, onClose, onSubmit
}) {
  const classes = useStyles();
  const [station, setStation] = useState('');
  const [odometer, setOdometer] = useState('');
  const [billNo, setBillNo] = useState('');
  const [cardId, setCardId] = useState('');
  useEffect(() => {
    // a name no longer on the list is picked again
    setStation(record && STATIONS.includes(record.station) ? record.station : '');
    setOdometer(record && record.odometer !== null ? String(record.odometer) : '');
    setBillNo((record && record.billNo) || '');
    setCardId(record && record.card ? record.card.id : '');
  }, [record]);
  if (!record) return null;
  const [day, time] = dayAndTime(record.filledAt);
  const facts = [
    ['เติมเมื่อ', `${day} ${time} น.`],
    ['คนขับ', [record.driverName, record.employeeCode].filter(Boolean).join(' ')],
    ['จำนวน', `${litersText(record.liters)} ลิตร`],
    ['จ่าย', `${money(record.amount)} บาท`]
  ];
  const km = Number(odometer.replace(/,/g, ''));
  const previous = record.previousOdometer;
  // a number left as it was is not checked again: only a change can be refused
  const tooLow = previous !== null && km !== record.odometer && km < previous;
  const canSave = station !== '' && Number.isInteger(km) && km > 0 && km <= 9999999 && !tooLow
    && billNo.trim() !== '' && cardId !== '';
  const submit = (event) => {
    event.preventDefault();
    if (canSave) {
      onSubmit({
        billNo, cardId, station, odometer: km
      });
    }
  };
  return (
    <Dialog open onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth aria-labelledby="fuel-bill-title">
      <form onSubmit={submit}>
        <DialogTitle id="fuel-bill-title">{`แก้ไข / ยืนยัน · ${record.plate || record.busNo || '-'}`}</DialogTitle>
        <DialogContent>
          <div className={classes.facts}>
            {facts.map(([label, value]) => (
              <div key={label}>
                <Typography variant="caption" color="textSecondary">{label}</Typography>
                <Typography variant="body2">{value || '-'}</Typography>
              </div>
            ))}
          </div>
          {record.billedBy && (
            <Box mt={2}>
              <Alert severity="success">{`ยืนยันแล้วโดย ${record.billedBy} · ${dayAndTime(record.billedAt).join(' ')} น.`}</Alert>
            </Box>
          )}
          <TextField
            className={classes.field}
            fullWidth
            required
            select
            variant="outlined"
            size="small"
            label="ปั๊มน้ำมัน"
            value={station}
            onChange={(event) => setStation(event.target.value)}
            inputProps={{ 'aria-label': 'ปั๊มน้ำมัน' }}
          >
            {STATIONS.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
          </TextField>
          <TextField
            className={classes.field}
            fullWidth
            required
            variant="outlined"
            size="small"
            label="เลขไมล์ (กม.)"
            value={odometer}
            onChange={(event) => setOdometer(event.target.value)}
            inputProps={{ maxLength: 9, inputMode: 'numeric', 'aria-label': 'เลขไมล์' }}
            error={tooLow}
            helperText={previous === null ? '' : `ครั้งก่อน ${money(previous, 0)} กม. · ต้องไม่ต่ำกว่านี้`}
          />
          <TextField
            className={classes.field}
            fullWidth
            required
            variant="outlined"
            size="small"
            label="เลขที่ใบเสร็จ"
            value={billNo}
            onChange={(event) => setBillNo(event.target.value)}
            inputProps={{ maxLength: 30, 'aria-label': 'เลขที่ใบเสร็จ' }}
          />
          <TextField
            className={classes.field}
            fullWidth
            required
            select
            variant="outlined"
            size="small"
            label="บัตรที่ใช้เติมน้ำมัน"
            value={cardId}
            onChange={(event) => setCardId(event.target.value)}
            inputProps={{ 'aria-label': 'บัตรที่ใช้เติมน้ำมัน' }}
            helperText={cards.length === 0 ? 'ยังไม่มีบัตร ลงทะเบียนในแท็บบัตรน้ำมันก่อน' : ''}
          >
            {cards.map((card) => {
              const note = expiryNote(card.expiresOn, today);
              return (
                <MenuItem key={card.id} value={card.id}>
                  {`${card.name}${note && note.expired ? ' (หมดอายุแล้ว)' : ''}`}
                </MenuItem>
              );
            })}
          </TextField>
          {error && <Box mt={2}><Alert severity="error">{error}</Alert></Box>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={busy}>ยกเลิก</Button>
          <Button type="submit" variant="contained" color="primary" disabled={busy || !canSave}>
            {busy ? 'กำลังบันทึก…' : '✓ บันทึกและยืนยัน'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

BillDialog.propTypes = {
  record: PropTypes.object,
  cards: PropTypes.array.isRequired,
  today: PropTypes.string.isRequired,
  busy: PropTypes.bool.isRequired,
  error: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired
};

BillDialog.defaultProps = { record: null, error: '' };
