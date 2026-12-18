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
  caseRangeText, changeText, clamp, pointsAfter, pointsRange, reasonOf, scoreColor, scoreText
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
    '& > div': { flex: 1, textAlign: 'center', fontWeight: 700 }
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
 * The deduct / add dialog: a suggested incident (or "อื่น ๆ"), the date, the points and the
 * detail. The driver sees
 * the date, the score change and the reason in the LINE app (never who recorded it).
 */
function ConductDialog({
  open, driver, initialKind, cases, today, busy, error, onClose, onSubmit
}) {
  const classes = useStyles();
  const [kind, setKind] = useState(initialKind);
  const [caseKey, setCaseKey] = useState(OTHER);
  const [points, setPoints] = useState(1);
  const [date, setDate] = useState(today);
  const [detail, setDetail] = useState('');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setCaseKey(OTHER);
    setPoints(1);
    setDate(today);
    setDetail('');
    setLocalError('');
  }, [open, initialKind, today]);

  if (!driver) return null;

  const deductCases = cases.filter((item) => item.kind === 'deduct');
  const chosenCase = kind === 'deduct' ? deductCases.find((item) => item.key === caseKey) || null : null;
  const range = pointsRange(kind, chosenCase, driver.points);
  const value = clamp(points, range);
  const after = pointsAfter(driver.points, kind, value);
  const nothingToAdd = kind === 'add' && driver.points >= 50;
  const reason = reasonOf(chosenCase, detail);
  const color = kind === 'add' ? ADD_GREEN : DEDUCT_RED;

  const chooseCase = (key) => {
    setCaseKey(key);
    const next = deductCases.find((item) => item.key === key);
    if (next) setPoints(next.min);
  };

  const submit = () => {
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
      kind, points: value, reason, date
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
            <span className={classes.big} style={{ color: scoreColor(driver.points) }}>
              {scoreText(driver.points)}
            </span>
            <span className={classes.muted}>{` / 10 · ${driver.points} / 50 แต้ม`}</span>
          </div>
        </div>

        <div className={classes.modes}>
          <button
            type="button"
            onClick={() => setKind('deduct')}
            style={kind === 'deduct' ? { background: '#FEE2E2', color: DEDUCT_RED, fontWeight: 700 } : null}
          >
            − หักคะแนน
          </button>
          <button
            type="button"
            onClick={() => setKind('add')}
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
                  <span>{caseRangeText(item)}</span>
                </button>
              ))}
              <button
                type="button"
                className={`${classes.caseButton} ${caseKey === OTHER ? classes.chosen : ''}`}
                onClick={() => chooseCase(OTHER)}
              >
                <span>อื่น ๆ (ระบุเอง)</span>
                <span>1–50 แต้ม</span>
              </button>
            </div>
          </>
        )}
        {nothingToAdd && (
          <Box mt={1}><Alert severity="info">คะแนนเต็มอยู่แล้ว เพิ่มไม่ได้ (เพิ่มได้แค่คืนแต้มที่เสียไป ไม่เกิน 10)</Alert></Box>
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
              {`${kind === 'add' ? 'เพิ่ม' : 'หัก'}กี่แต้ม (${range.min === range.max ? range.min : `${range.min}–${range.max}`}) *`}
            </Typography>
            <div className={classes.stepper}>
              <IconButton size="small" aria-label="ลดแต้ม" disabled={value <= range.min} onClick={() => setPoints(value - 1)}>
                <RemoveIcon fontSize="small" />
              </IconButton>
              <div data-testid="points">
                {`${value} แต้ม `}
                <span style={{ color, fontWeight: 400 }}>{`= ${changeText(kind, value)}`}</span>
              </div>
              <IconButton size="small" aria-label="เพิ่มแต้ม" disabled={value >= range.max} onClick={() => setPoints(value + 1)}>
                <AddIcon fontSize="small" />
              </IconButton>
            </div>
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
          <span className={classes.big} style={{ color: scoreColor(after) }}>{`${scoreText(after)} / 10`}</span>
          <span className={classes.muted}>{`${after} / 50 แต้ม`}</span>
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
          {busy ? 'กำลังบันทึก…' : `ยืนยัน${kind === 'add' ? 'เพิ่ม' : 'หัก'} ${value} แต้ม`}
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
    points: PropTypes.number.isRequired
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
