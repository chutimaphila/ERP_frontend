import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField, Typography,
  makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { dayAndTime, expiryNote, money } from './fuelRows';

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

/** Puts the bill into a fill, or changes the one already in (record.billNo set). */
export default function BillDialog({
  record, cards, today, busy, error, onClose, onSubmit
}) {
  const classes = useStyles();
  const [billNo, setBillNo] = useState('');
  const [cardId, setCardId] = useState('');
  useEffect(() => {
    setBillNo((record && record.billNo) || '');
    setCardId(record && record.card ? record.card.id : '');
  }, [record]);
  if (!record) return null;
  const [day, time] = dayAndTime(record.filledAt);
  const facts = [
    ['เติมเมื่อ', `${day} ${time} น.`],
    ['คนขับ', [record.driverName, record.employeeCode].filter(Boolean).join(' ')],
    ['จำนวน', `${money(record.liters)} ลิตร`],
    ['จ่าย', `${money(record.amount)} บาท`]
  ];
  const submit = (event) => {
    event.preventDefault();
    if (billNo.trim() && cardId) onSubmit({ billNo, cardId });
  };
  return (
    <Dialog open onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth aria-labelledby="fuel-bill-title">
      <form onSubmit={submit}>
        <DialogTitle id="fuel-bill-title">{`${record.billNo ? 'แก้บิล' : 'ใส่บิล'} · ${record.plate || record.busNo || '-'}`}</DialogTitle>
        <DialogContent>
          <div className={classes.facts}>
            {facts.map(([label, value]) => (
              <div key={label}>
                <Typography variant="caption" color="textSecondary">{label}</Typography>
                <Typography variant="body2">{value || '-'}</Typography>
              </div>
            ))}
          </div>
          {record.billNo && (
            <Box mt={2}>
              <Alert severity="warning">{`รายการนี้ใส่บิลแล้วโดย ${record.billedBy || '-'} ถ้าบันทึกจะแทนของเดิม`}</Alert>
            </Box>
          )}
          <TextField
            className={classes.field}
            fullWidth
            required
            autoFocus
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
          <Button type="submit" variant="contained" color="primary" disabled={busy || !billNo.trim() || !cardId}>
            {busy ? 'กำลังบันทึก…' : 'บันทึก'}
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
