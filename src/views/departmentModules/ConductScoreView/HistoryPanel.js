import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  CircularProgress,
  Drawer,
  IconButton,
  Typography,
  makeStyles
} from '@material-ui/core';
import CloseIcon from '@material-ui/icons/Close';
import { Alert } from '@material-ui/lab';
import { thaiDate, thaiDateTime } from '../TripManagementView/tripRows';
import { changeText, scoreColor, scoreText } from './conductRows';

const useStyles = makeStyles((theme) => ({
  paper: { width: 440, maxWidth: '100vw', padding: theme.spacing(2.5, 3) },
  close: { position: 'absolute', right: theme.spacing(1), top: theme.spacing(1) },
  muted: { color: theme.palette.text.secondary, fontSize: 13 },
  big: { fontSize: 40, fontWeight: 700, lineHeight: 1.1 },
  entry: {
    display: 'flex',
    borderTop: '1px solid #E2E8F0',
    padding: theme.spacing(1.5, 0),
    '& > div:nth-child(2)': { flex: 1, minWidth: 0 }
  },
  change: {
    minWidth: 52,
    textAlign: 'center',
    borderRadius: 8,
    padding: theme.spacing(0.75, 0.5),
    fontWeight: 700,
    marginRight: theme.spacing(1.5),
    alignSelf: 'flex-start'
  },
  reason: { fontSize: 13, wordBreak: 'break-word' },
  note: {
    border: '1px dashed #93C5FD',
    background: '#EFF6FF',
    borderRadius: 8,
    padding: theme.spacing(1, 1.5),
    fontSize: 12,
    color: theme.palette.text.secondary,
    marginTop: theme.spacing(2)
  }
}));

/**
 * One driver's points and every entry, newest first; an entry recorded by mistake can be
 * cancelled.
 */
function HistoryPanel({
  driver, history, loading, error, canCancel, busy, onCancel, onClose
}) {
  const classes = useStyles();
  const [confirming, setConfirming] = useState(null);

  useEffect(() => {
    setConfirming(null);
  }, [driver, history]);

  const points = history ? history.points : (driver && driver.points);

  return (
    <Drawer anchor="right" open={Boolean(driver)} onClose={busy ? undefined : onClose} classes={{ paper: classes.paper }}>
      {driver && (
        <>
          <IconButton className={classes.close} aria-label="ปิด" onClick={onClose} disabled={busy}>
            <CloseIcon />
          </IconButton>
          <Typography variant="h5">ประวัติคะแนน</Typography>
          <Typography className={classes.muted}>{`${driver.employeeCode} · ${driver.name}`}</Typography>
          <Box mt={1.5} mb={1.5}>
            <span className={classes.big} style={{ color: scoreColor(points) }}>
              {scoreText(points)}
            </span>
            <span className={classes.muted}>{` / 10 คะแนน · เหลือ ${points} / 50 แต้ม`}</span>
          </Box>

          {loading && <Box textAlign="center" p={3}><CircularProgress size={26} /></Box>}
          {error && <Alert severity="error">{error}</Alert>}
          {!loading && history && history.entries.length === 0 && (
            <Typography className={classes.muted}>ยังไม่มีรายการหักหรือเพิ่มคะแนน</Typography>
          )}
          {!loading && history && history.entries.map((entry) => {
            const add = entry.kind === 'add';
            return (
              <div className={classes.entry} key={entry.ref} data-testid="entry">
                <div
                  className={classes.change}
                  style={add ? { background: '#DCFCE7', color: '#16A34A' } : { background: '#FEE2E2', color: '#DC2626' }}
                >
                  {changeText(entry.kind, entry.points)}
                </div>
                <div>
                  <Typography variant="body2">
                    <strong>{`${add ? 'เพิ่ม' : 'หัก'} ${entry.points} แต้ม`}</strong>
                  </Typography>
                  <div className={classes.reason}>{entry.reason || '-'}</div>
                  <div className={classes.muted}>
                    {`${thaiDate(entry.date)} · โดย ${entry.givenBy || '-'}`}
                    {entry.createdAt ? ` · บันทึก ${thaiDateTime(entry.createdAt)}` : ''}
                  </div>
                </div>
                {canCancel && (
                  <div>
                    {confirming === entry.ref ? (
                      <>
                        <Button size="small" style={{ color: '#DC2626' }} disabled={busy} onClick={() => onCancel(entry)}>
                          ยืนยันยกเลิก
                        </Button>
                        <Button size="small" disabled={busy} onClick={() => setConfirming(null)}>ไม่</Button>
                      </>
                    ) : (
                      <Button size="small" disabled={busy} onClick={() => setConfirming(entry.ref)}>ยกเลิก</Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <div className={classes.note}>
            {'เพิ่มคะแนนได้แค่คืนแต้มที่เสียไป ไม่เกิน 10 · '}
            {'“ยกเลิก” = ลบรายการนั้นออก คะแนนคำนวณใหม่ทันที '}
            {'ใช้เมื่อบันทึกผิดคน / ผิดเหตุการณ์ · '}
            {'คนขับเห็นวันที่ คะแนน และเหตุผล แต่ไม่เห็นชื่อผู้บันทึก'}
          </div>
        </>
      )}
    </Drawer>
  );
}

HistoryPanel.propTypes = {
  driver: PropTypes.shape({
    employeeCode: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    points: PropTypes.number.isRequired
  }),
  history: PropTypes.shape({
    points: PropTypes.number.isRequired,
    entries: PropTypes.arrayOf(PropTypes.shape({
      ref: PropTypes.string.isRequired,
      kind: PropTypes.string.isRequired,
      points: PropTypes.number.isRequired,
      reason: PropTypes.string,
      date: PropTypes.string,
      givenBy: PropTypes.string,
      createdAt: PropTypes.string
    })).isRequired
  }),
  loading: PropTypes.bool.isRequired,
  error: PropTypes.string,
  canCancel: PropTypes.bool.isRequired,
  busy: PropTypes.bool.isRequired,
  onCancel: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
};

HistoryPanel.defaultProps = {
  driver: null,
  history: null,
  error: ''
};

export default HistoryPanel;
