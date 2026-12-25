import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import AddIcon from '@material-ui/icons/Add';
import RemoveIcon from '@material-ui/icons/Remove';
import { Alert } from '@material-ui/lab';
import {
  FULL_SCORE, amountOf, amountRange, clamp, rangeText, reasonOf, scoreAfter, scoreColor
} from './conductRows';

const OTHER = 'other';
const DEDUCT_RED = '#DC2626';
const ADD_GREEN = '#16A34A';

const useStyles = makeStyles((theme) => ({
  person: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    background: '#F4F7F9',
    borderRadius: 8,
    padding: theme.spacing(1.5, 2),
    marginBottom: theme.spacing(2)
  },
  muted: { color: theme.palette.text.secondary, fontSize: 13 },
  big: { fontSize: 22, fontWeight: 700 },
  modes: {
    display: 'flex',
    border: '1px solid #CBD5E1',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: theme.spacing(2),
    '& > button': {
      flex: 1, border: 0, padding: theme.spacing(1), cursor: 'pointer', background: '#fff', fontSize: 14
    }
  },
  label: { fontWeight: 600, fontSize: 14, margin: theme.spacing(1, 0, 0.75) },
  cases: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
    gridGap: theme.spacing(1)
  },
  caseButton: {
    display: 'flex',
    justifyContent: 'space-between',
    border: '1px solid #CBD5E1',
    borderRadius: 8,
    background: '#fff',
    padding: theme.spacing(1, 1.5),
    cursor: 'pointer',
    fontSize: 13,
    textAlign: 'left',
    '& > span:last-child': { color: DEDUCT_RED, whiteSpace: 'nowrap', marginLeft: theme.spacing(1) }
  },
  chosen: { borderColor: theme.palette.primary.main, boxShadow: `0 0 0 1px ${theme.palette.primary.main}`, background: '#F0F9FF' },
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    '& > *': { flex: '1 1 220px', margin: theme.spacing(0, 2, 1, 0) }
  },
  stepper: {
    display: 'flex',
    alignItems: 'center',
    border: '1px solid #CBD5E1',
    borderRadius: 8,
    height: 40,
    '& > input': {
      flex: 1,
      minWidth: 0,
      height: '100%',
      border: 0,
      outline: 'none',
      background: 'transparent',
      textAlign: 'center',
      fontFamily: 'inherit',
      fontSize: 18,
      fontWeight: 700
    }
  },
  after: {
    display: 'flex',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    background: '#FFFBEB',
    border: '1px solid #FDE68A',
    borderRadius: 8,
    padding: theme.spacing(1.25, 2),
    marginTop: theme.spacing(1.5),
    '& > *': { marginRight: theme.spacing(1.5) }
  },
  footNote: {
    flex: 1, fontSize: 12, color: theme.palette.text.secondary, paddingLeft: theme.spacing(2)
  }
}));

/**
 * The deduct / add dialog: a suggested incident (or "อื่น ๆ"), the date, how much and the
 * detail. The driver sees
 * the date, the score change and the reason in the LINE app (never who recorded it).
 */
function ConductDialog({
  open, driver, initialKind, cases, today, busy, error, onClose, onSubmit
}) {
  const classes = useStyles();
  const [kind, setKind] = useState(initialKind);
  const [caseKey, setCaseKey] = useState(OTHER);
  const [typed, setTyped] = useState('1');
  const [date, setDate] = useState(today);
  const [detail, setDetail] = useState('');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setCaseKey(OTHER);
    setTyped('1');
    setDate(today);
    setDetail('');
    setLocalError('');
  }, [open, initialKind, today]);

  if (!driver) return null;

  const deductCases = cases.filter((item) => item.kind === 'deduct');
  const chosenCaseOf = (key) => deductCases.find((item) => item.key === key) || null;
  const chosenCase = kind === 'deduct' ? chosenCaseOf(caseKey) : null;
  const range = amountRange(kind, chosenCase, driver.score);
  const amount = amountOf(typed, range); // null = not a number OP may give here
  const after = amount === null ? null : scoreAfter(driver.score, kind, amount);
  const nothingToAdd = kind === 'add' && driver.score >= FULL_SCORE;
  const reason = reasonOf(chosenCase, detail);
  const color = kind === 'add' ? ADD_GREEN : DEDUCT_RED;
  const amountText = amount === null ? '' : ` ${amount} คะแนน`;
  const confirmText = `ยืนยัน${kind === 'add' ? 'เพิ่ม' : 'หัก'}${amountText}`;

  const chooseCase = (key) => {
    setCaseKey(key);
    const next = chosenCaseOf(key);
    if (next) setTyped(String(next.min));
  };

  const chooseKind = (next) => {
    setKind(next);
    setTyped(String(next === 'deduct' && chosenCaseOf(caseKey) ? chosenCaseOf(caseKey).min : 1));
  };

  const step = (change) => setTyped(String(clamp((Number(typed) || 0) + change, range)));

  const submit = () => {
    if (amount === null) {
      setLocalError(`ใส่คะแนนเป็นเลขจำนวนเต็ม ${rangeText(range)}`);
      return;
    }
    if (detail.trim() === '') {
      setLocalError('กรุณาใส่รายละเอียด (คนขับจะเห็นข้อความนี้)');
      return;
    }
    if (reason.length > 255) {
      setLocalError('รายละเอียดยาวเกินไป (ไม่เกิน 255 ตัวอักษรรวมชื่อเหตุการณ์)');
      return;
    }
    if (!date || date > today) {
      setLocalError('เลือกวันที่เกิดเหตุ (ไม่เกินวันนี้)');
      return;
    }
    setLocalError('');
    onSubmit({
      kind, score: amount, reason, date
    });
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>บันทึกคะแนนความประพฤติ</DialogTitle>
      <DialogContent dividers>
        <div className={classes.person}>
          <div>
            <Typography><strong>{driver.name}</strong></Typography>
            <Typography className={classes.muted}>{driver.employeeCode}</Typography>
          </div>
          <div style={{ textAlign: 'right' }}>
            <Typography className={classes.muted}>คะแนนตอนนี้</Typography>
            <span className={classes.big} style={{ color: scoreColor(driver.score) }}>
              {driver.score}
            </span>
            <span className={classes.muted}>{` / ${FULL_SCORE}`}</span>
          </div>
        </div>

        <div className={classes.modes}>
          <button
            type="button"
            onClick={() => chooseKind('deduct')}
            style={kind === 'deduct' ? { background: '#FEE2E2', color: DEDUCT_RED, fontWeight: 700 } : null}
          >
            − หักคะแนน
          </button>
          <button
            type="button"
            onClick={() => chooseKind('add')}
            style={kind === 'add' ? { background: '#DCFCE7', color: ADD_GREEN, fontWeight: 700 } : null}
          >
            + เพิ่มคะแนน
          </button>
        </div>

        {kind === 'deduct' && (
          <>
            <Typography className={classes.label}>เหตุการณ์ *</Typography>
            <div className={classes.cases}>
              {deductCases.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`${classes.caseButton} ${caseKey === item.key ? classes.chosen : ''}`}
                  onClick={() => chooseCase(item.key)}
                >
                  <span>{item.label}</span>
                  <span>{`−${rangeText(item)}`}</span>
                </button>
              ))}
              <button
                type="button"
                className={`${classes.caseButton} ${caseKey === OTHER ? classes.chosen : ''}`}
                onClick={() => chooseCase(OTHER)}
              >
                <span>อื่น ๆ (ระบุเอง)</span>
                <span>1–100</span>
              </button>
            </div>
          </>
        )}
        {nothingToAdd && (
          <Box mt={1}><Alert severity="info">คะแนนเต็ม 100 อยู่แล้ว เพิ่มไม่ได้</Alert></Box>
        )}

        <div className={classes.row}>
          <div>
            <Typography className={classes.label}>วันที่เกิดเหตุ *</Typography>
            <TextField
              type="date"
              variant="outlined"
              size="small"
              fullWidth
              value={date}
              onChange={(event) => setDate(event.target.value)}
              inputProps={{ max: today, 'aria-label': 'วันที่เกิดเหตุ' }}
            />
          </div>
          <div>
            <Typography className={classes.label}>
              {`${kind === 'add' ? 'เพิ่ม' : 'หัก'}กี่คะแนน (${rangeText(range)}) *`}
            </Typography>
            <div
              className={classes.stepper}
              style={amount === null ? { borderColor: DEDUCT_RED } : null}
            >
              <IconButton
                size="small"
                aria-label="ลดจำนวน"
                disabled={amount === range.min}
                onClick={() => step(-1)}
              >
                <RemoveIcon fontSize="small" />
              </IconButton>
              <input
                type="text"
                inputMode="numeric"
                maxLength={3}
                aria-label="กี่คะแนน"
                style={{ color }}
                value={typed}
                onChange={(event) => setTyped(event.target.value.replace(/\D/g, ''))}
                onFocus={(event) => event.target.select()}
              />
              <IconButton
                size="small"
                aria-label="เพิ่มจำนวน"
                disabled={amount === range.max}
                onClick={() => step(1)}
              >
                <AddIcon fontSize="small" />
              </IconButton>
            </div>
            {amount === null && (
              <Typography style={{ color: DEDUCT_RED, fontSize: 12 }}>
                {`ใส่ได้ ${rangeText(range)}`}
              </Typography>
            )}
          </div>
        </div>

        <Typography className={classes.label}>รายละเอียด * (คนขับเห็นข้อความนี้)</Typography>
        <TextField
          variant="outlined"
          multiline
          rows={3}
          fullWidth
          value={detail}
          onChange={(event) => setDetail(event.target.value)}
          placeholder={kind === 'add' ? 'เช่น ลูกค้าชมการบริการ' : 'เช่น GPS 108 กม./ชม. ถนนสาย 36 ช่วงรอบ 17:00 ขาออก'}
          inputProps={{ maxLength: 255, 'aria-label': 'รายละเอียด' }}
        />

        <div className={classes.after}>
          <span className={classes.muted}>คะแนนหลังบันทึก</span>
          <span
            className={classes.big}
            style={after === null ? null : { color: scoreColor(after) }}
          >
            {`${after === null ? '-' : after} / ${FULL_SCORE}`}
          </span>
        </div>
        {(localError || error) && (
          <Box mt={1.5}><Alert severity="error">{localError || error}</Alert></Box>
        )}
      </DialogContent>
      <DialogActions>
        <span className={classes.footNote}>
          {'คนขับเห็นคะแนนใหม่และเหตุผลในแอปทันที '}
          (ไม่เห็นชื่อผู้บันทึก)
        </span>
        <Button onClick={onClose} disabled={busy}>ยกเลิก</Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={busy || nothingToAdd}
          style={busy || nothingToAdd ? null : { background: color, color: '#fff' }}
        >
          {busy ? 'กำลังบันทึก…' : confirmText}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const caseShape = PropTypes.shape({
  key: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  kind: PropTypes.string.isRequired,
  min: PropTypes.number.isRequired,
  max: PropTypes.number.isRequired
});

ConductDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  driver: PropTypes.shape({
    employeeCode: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    score: PropTypes.number.isRequired
  }),
  initialKind: PropTypes.oneOf(['deduct', 'add']).isRequired,
  cases: PropTypes.arrayOf(caseShape).isRequired,
  today: PropTypes.string.isRequired,
  busy: PropTypes.bool.isRequired,
  error: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired
};

ConductDialog.defaultProps = {
  driver: null,
  error: ''
};

export default ConductDialog;
