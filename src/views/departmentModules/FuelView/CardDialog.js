import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import DateField from 'src/components/DateField';

const useStyles = makeStyles((theme) => ({
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gridGap: theme.spacing(2),
    [theme.breakpoints.down('xs')]: { gridTemplateColumns: '1fr' }
  }
}));

const EMPTY = {
  name: '', number: '', issuedOn: '', expiresOn: '', amount: '', note: ''
};

function problemOf(form, amount) {
  if (!/^[A-Za-z0-9 -]{1,20}$/.test(form.name.trim())) return 'ชื่อบัตรใช้ตัวอังกฤษและตัวเลข เช่น VIP05';
  if (!/^[0-9][0-9 -]{3,28}[0-9]$/.test(form.number.trim())) return 'หมายเลขบัตรต้องเป็นตัวเลข';
  if (!form.issuedOn || !form.expiresOn) return 'เลือกวันออกบัตรและวันหมดอายุ';
  if (form.expiresOn <= form.issuedOn) return 'วันหมดอายุต้องอยู่หลังวันออกบัตร';
  if (!(amount >= 0 && amount <= 9999999.99)) return 'ยอดเงินไม่ถูกต้อง';
  return '';
}

/** Registers a fuel card (card = {}) or changes one. The PIN is never asked for. */
export default function CardDialog({
  card, busy, error, onClose, onSubmit
}) {
  const classes = useStyles();
  const [form, setForm] = useState(EMPTY);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    setProblem('');
    setForm(card && card.id ? { ...EMPTY, ...card, amount: String(card.amount) } : EMPTY);
  }, [card]);
  if (!card) return null;
  const field = (name, label, {
    type, maxLength, optional = false
  } = {}) => {
    const Field = type === 'date' ? DateField : TextField;
    return (
      <Field
        fullWidth
        variant="outlined"
        size="small"
        label={label}
        value={form[name] || ''}
        onChange={(event) => {
          const { value } = event.target;
          setForm((current) => ({ ...current, [name]: value }));
        }}
        inputProps={{ 'aria-label': label, maxLength }}
        type={type}
        required={!optional}
        InputLabelProps={type === 'date' ? { shrink: true } : undefined}
      />
    );
  };
  const submit = (event) => {
    event.preventDefault();
    const amount = form.amount.trim() === '' ? NaN : Number(form.amount.replace(/,/g, ''));
    const found = problemOf(form, amount);
    setProblem(found);
    if (!found) onSubmit({ ...form, id: card.id || null, amount });
  };
  return (
    <Dialog open onClose={busy ? undefined : onClose} maxWidth="sm" fullWidth aria-labelledby="fuel-card-title">
      <form onSubmit={submit} noValidate>
        <DialogTitle id="fuel-card-title">{card.id ? `แก้ไขบัตร · ${card.name}` : 'ลงทะเบียนบัตรน้ำมัน'}</DialogTitle>
        <DialogContent>
          <Box className={classes.grid} pt={1}>
            {field('name', 'ชื่อบัตร (VIP)', { maxLength: 20 })}
            {field('number', 'หมายเลขบัตร', { maxLength: 30 })}
            {field('issuedOn', 'วันออกบัตร', { type: 'date' })}
            {field('expiresOn', 'วันหมดอายุบัตร', { type: 'date' })}
            {field('amount', 'ยอดเงินบัตร (บาท)', { maxLength: 15 })}
            {field('note', 'หมายเหตุ', { maxLength: 200, optional: true })}
          </Box>
          <Box mt={1.5}>
            <Typography variant="caption" color="textSecondary">ไม่ต้องใส่รหัสบัตร (PIN) ระบบไม่เก็บ และอย่าพิมพ์ไว้ในหมายเหตุ</Typography>
          </Box>
          {(problem || error) && <Box mt={1.5}><Alert severity="error">{problem || error}</Alert></Box>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={busy}>ยกเลิก</Button>
          <Button type="submit" variant="contained" color="primary" disabled={busy}>
            {busy ? 'กำลังบันทึก…' : 'บันทึก'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

CardDialog.propTypes = {
  card: PropTypes.object,
  busy: PropTypes.bool.isRequired,
  error: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired
};

CardDialog.defaultProps = { card: null, error: '' };
