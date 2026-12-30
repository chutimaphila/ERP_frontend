import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { cutTrip, tripErrorCode } from 'src/services/tripService';
import { confirmTripsForDriver } from 'src/services/tripBillingService';
import RequestSignature from 'src/views/paymentRequest/RequestSignature';
import { errorMessage } from '../TripManagementView/tripRows';
import {
  billingTripKey, cycleLabel, driverName, isUnconfirmed, shortDate, tripRound, tripStatusText,
  tripStatusTone
} from './billing';

const MAX_REASON = 255;

const useStyles = makeStyles((theme) => ({
  title: { backgroundColor: theme.palette.primary.main, color: '#fff' },
  boxes: {
    display: 'flex',
    margin: theme.spacing(2, -0.5),
    '& > div': {
      flex: 1, margin: theme.spacing(0, 0.5), padding: theme.spacing(1, 2), border: '1px solid #D9E4EB', borderRadius: 8
    }
  },
  number: { fontSize: 24, fontWeight: 700 },
  table: {
    '& th, & td': { border: '1px solid #D9E4EB', padding: theme.spacing(0.5, 1), fontSize: 14 },
    '& th': { backgroundColor: '#F4F7F9', color: theme.palette.primary.main, fontWeight: 600 }
  },
  nowrap: { whiteSpace: 'nowrap' },
  tag: {
    display: 'inline-block', padding: '2px 10px', borderRadius: 12, fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap'
  },
  cut: { color: '#b91c1c', borderColor: '#b91c1c', whiteSpace: 'nowrap' },
  // the driver's finger signature on the cycle (2026-12-30)
  signed: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: theme.spacing(2),
    '& img': {
      maxWidth: 220, maxHeight: 72, objectFit: 'contain', marginRight: theme.spacing(2), borderBottom: '1px dashed #94a3b8'
    }
  },
  actions: { padding: theme.spacing(2, 3) }
}));

const tripName = (trip) => `${shortDate(trip.shiftDate)} · ${tripRound(trip)} · ${trip.busNo}`;

/**
 * One driver's rounds of the cycle. OP ticks the forgotten rounds and confirms them for the driver
 * with one reason, or cuts one round (can't be undone). View only once the cycle is closed or
 * without the permission.
 */
export default function BillingDialog({
  company, cycle, driver, canConfirm, canCut, csrfToken, signerName, onChanged, onClose
}) {
  const classes = useStyles();
  const waiting = driver.trips.filter(isUnconfirmed);
  const [showAll, setShowAll] = useState(waiting.length === 0);
  const [ticked, setTicked] = useState([]);
  const [reason, setReason] = useState('');
  // OP confirming for the driver signs with their own signature (2026-12-30)
  const [signature, setSignature] = useState(null);
  const [cutting, setCutting] = useState(null);
  const [cutReason, setCutReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const mayConfirm = canConfirm && cycle.editable;
  const mayCut = canCut && cycle.editable;
  const rows = showAll ? driver.trips : waiting;
  // a round confirmed or cut meanwhile is no longer ticked
  const chosen = waiting.filter((trip) => ticked.includes(billingTripKey(trip)));

  const toggle = (trip) => {
    const key = billingTripKey(trip);
    setTicked((before) => (
      before.includes(key) ? before.filter((item) => item !== key) : before.concat([key])
    ));
  };

  const toggleAll = () => {
    setTicked(chosen.length === waiting.length ? [] : waiting.map(billingTripKey));
  };

  const confirm = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await confirmTripsForDriver({
        company, reason, rounds: chosen, signature
      }, csrfToken);
      const failed = result.failed.map((round) => (
        `${shortDate(round.date)} ${round.roundTime} ${round.busNo}: ${errorMessage(round.code)}`
      ));
      setMessage({
        severity: failed.length ? 'warning' : 'success',
        lines: [`ยืนยันแทนแล้ว ${result.confirmed} เที่ยว`]
          .concat(failed.length ? [`ยืนยันไม่ได้ ${failed.length} เที่ยว`] : [], failed)
      });
      setTicked([]);
    } catch (error) {
      setMessage({
        severity: 'error',
        lines: [errorMessage(tripErrorCode(error))]
          .concat(error.confirmed ? [`ยืนยันไปแล้ว ${error.confirmed} เที่ยว ที่เหลือยังไม่ได้ยืนยัน`] : [])
      });
    }
    setBusy(false);
    // also after an error: some rounds may have been confirmed
    onChanged();
  };

  const cut = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await cutTrip({ ...cutting, company, reason: cutReason }, csrfToken);
      setMessage({ severity: 'success', lines: [`ตัดเที่ยวแล้ว: ${tripName(cutting)}`] });
    } catch (error) {
      setMessage({ severity: 'error', lines: [errorMessage(tripErrorCode(error))] });
    }
    setCutting(null);
    setCutReason('');
    setBusy(false);
    onChanged();
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="md">
      <DialogTitle className={classes.title} disableTypography>
        <Typography variant="h5" color="inherit">
          {[
            `${driverName(driver)}${driver.name && driver.employeeCode ? ` (${driver.employeeCode})` : ''}`,
            driver.busNos.join(', ')
          ].filter(Boolean).join(' · ')}
        </Typography>
        <Typography variant="body2" color="inherit">{`รอบบิล ${cycleLabel(cycle)}`}</Typography>
      </DialogTitle>
      <DialogContent>
        <div className={classes.boxes}>
          <div>
            <Typography variant="body2" color="textSecondary">เที่ยวที่ได้รับ</Typography>
            <span className={classes.number}>{driver.received}</span>
          </div>
          <div>
            <Typography variant="body2" color="textSecondary">สแกนยืนยันเที่ยววิ่งแล้ว</Typography>
            <span className={classes.number} style={{ color: '#15803d' }}>{driver.counted}</span>
          </div>
          <div>
            <Typography variant="body2" color="textSecondary">ยังไม่ยืนยัน</Typography>
            <span className={classes.number} style={{ color: driver.unconfirmed ? '#b91c1c' : undefined }}>{driver.unconfirmed}</span>
          </div>
        </div>
        {message && (
          <Box mb={2}>
            <Alert severity={message.severity}>
              {message.lines.map((line) => <div key={line}>{line}</div>)}
            </Alert>
          </Box>
        )}
        {driver.confirmed && driver.confirmed.signature && (
          <div className={classes.signed}>
            <a href={driver.confirmed.signature.url} target="_blank" rel="noopener noreferrer">
              <img src={driver.confirmed.signature.url} alt={`ลายเซ็น ${driverName(driver)}`} />
            </a>
            <Typography variant="body2">
              {`ลายเซ็นคนขับ · ยืนยัน ${driver.confirmed.count} เที่ยว`}
            </Typography>
          </div>
        )}
        {!cycle.editable && (
          <Box mb={2}><Alert severity="info">{`รอบบิลนี้ปิดแล้ว (แก้ได้ถึง ${shortDate(cycle.until)}) ดูได้อย่างเดียว`}</Alert></Box>
        )}
        <Box mb={1}>
          <Button size="small" color="primary" onClick={() => setShowAll((before) => !before)}>
            {showAll ? `ดูเฉพาะที่ยังไม่ยืนยัน (${waiting.length})` : `ดูทุกเที่ยว (${driver.trips.length})`}
          </Button>
        </Box>
        {rows.length === 0 ? (
          <Typography color="textSecondary">{showAll ? 'ไม่มีเที่ยวในรอบบิลนี้' : 'ยืนยันครบทุกเที่ยวแล้ว'}</Typography>
        ) : (
          <TableContainer>
            <Table size="small" className={classes.table}>
              <TableHead>
                <TableRow>
                  {mayConfirm && (
                    <TableCell padding="checkbox">
                      <Checkbox
                        color="primary"
                        size="small"
                        disabled={busy || waiting.length === 0}
                        checked={waiting.length > 0 && chosen.length === waiting.length}
                        indeterminate={chosen.length > 0 && chosen.length < waiting.length}
                        onChange={toggleAll}
                        inputProps={{ 'aria-label': 'เลือกทุกเที่ยวที่ยังไม่ยืนยัน' }}
                      />
                    </TableCell>
                  )}
                  <TableCell>วันที่</TableCell>
                  <TableCell>รอบ</TableCell>
                  {driver.busNos.length > 1 && <TableCell>รถ</TableCell>}
                  <TableCell>สาย</TableCell>
                  <TableCell align="center">สถานะ</TableCell>
                  {mayCut && <TableCell />}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((trip) => {
                  const tone = tripStatusTone(trip);
                  return (
                    <TableRow key={billingTripKey(trip)}>
                      {mayConfirm && (
                        <TableCell padding="checkbox">
                          {isUnconfirmed(trip) && (
                            <Checkbox
                              color="primary"
                              size="small"
                              disabled={busy}
                              checked={ticked.includes(billingTripKey(trip))}
                              onChange={() => toggle(trip)}
                              inputProps={{ 'aria-label': tripName(trip) }}
                            />
                          )}
                        </TableCell>
                      )}
                      <TableCell className={classes.nowrap}>{shortDate(trip.shiftDate)}</TableCell>
                      <TableCell className={classes.nowrap}>{tripRound(trip)}</TableCell>
                      {driver.busNos.length > 1 && <TableCell>{trip.busNo}</TableCell>}
                      <TableCell>{trip.route || '-'}</TableCell>
                      <TableCell align="center">
                        <span
                          className={classes.tag}
                          style={{ color: tone.color, background: tone.background }}
                        >
                          {tripStatusText(trip)}
                        </span>
                      </TableCell>
                      {mayCut && (
                        <TableCell align="center">
                          {trip.status !== 'cut' && (
                            <Button size="small" variant="outlined" className={classes.cut} disabled={busy} onClick={() => setCutting(trip)}>
                              ตัดเที่ยว
                            </Button>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        {mayConfirm && waiting.length > 0 && (
          <Box mt={2}>
            <TextField
              fullWidth
              required
              variant="outlined"
              size="small"
              label="เหตุผล (ใช้กับทุกเที่ยวที่ติ๊ก)"
              value={reason}
              disabled={busy}
              onChange={(event) => setReason(event.target.value)}
              inputProps={{ maxLength: MAX_REASON }}
              InputLabelProps={{ shrink: true }}
              placeholder="เช่น คนขับยังไม่ได้เริ่มใช้แอป"
            />
            <Box mt={2}>
              <RequestSignature
                value={signature}
                label="ลายเซ็น OP (เซ็นแทนคนขับ)"
                ownerName={signerName}
                disabled={busy}
                onChange={setSignature}
              />
            </Box>
          </Box>
        )}
      </DialogContent>
      <DialogActions className={classes.actions}>
        <Button variant="outlined" color="primary" onClick={onClose} disabled={busy}>ปิด</Button>
        {mayConfirm && waiting.length > 0 && (
          <Button
            variant="contained"
            color="primary"
            disabled={busy || chosen.length === 0 || reason.trim() === '' || !signature}
            onClick={confirm}
          >
            {busy ? 'กำลังบันทึก…' : `✓ ยืนยันแทน ${chosen.length} เที่ยว`}
          </Button>
        )}
      </DialogActions>

      <Dialog open={cutting !== null} onClose={busy ? undefined : () => setCutting(null)} fullWidth maxWidth="xs">
        {cutting && (
          <>
            <DialogTitle>ตัดเที่ยวนี้</DialogTitle>
            <DialogContent>
              <Typography gutterBottom>{tripName(cutting)}</Typography>
              <Box mb={2}><Alert severity="warning">ตัดแล้วไม่นับเที่ยว และยกเลิกไม่ได้ คนขับจะเห็นเหตุผลนี้</Alert></Box>
              <TextField
                fullWidth
                required
                variant="outlined"
                size="small"
                label="เหตุผลที่ตัด"
                value={cutReason}
                disabled={busy}
                onChange={(event) => setCutReason(event.target.value)}
                inputProps={{ maxLength: MAX_REASON }}
              />
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setCutting(null)} disabled={busy}>ไม่ตัด</Button>
              <Button variant="outlined" className={classes.cut} disabled={busy || cutReason.trim() === ''} onClick={cut}>
                ยืนยันตัดเที่ยว
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Dialog>
  );
}

BillingDialog.propTypes = {
  company: PropTypes.string.isRequired,
  cycle: PropTypes.object.isRequired,
  driver: PropTypes.object.isRequired,
  canConfirm: PropTypes.bool.isRequired,
  canCut: PropTypes.bool.isRequired,
  csrfToken: PropTypes.string,
  signerName: PropTypes.string,
  onChanged: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
};

BillingDialog.defaultProps = { csrfToken: null, signerName: '' };
