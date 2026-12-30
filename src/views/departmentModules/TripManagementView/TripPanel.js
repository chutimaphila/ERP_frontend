import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Drawer,
  IconButton,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import CloseIcon from '@material-ui/icons/Close';
import { Alert } from '@material-ui/lab';
import { vehicleName } from 'src/utils/extraVehicle';
import RequestSignature from 'src/views/paymentRequest/RequestSignature';
import ScanMap from './ScanMap';
import {
  STATE_COLORS, cellState, cellText
} from './dayGrid';
import {
  directionLabel, flagLabel, thaiDate, thaiDateTime
} from './tripRows';

const useStyles = makeStyles((theme) => ({
  paper: {
    width: 440,
    maxWidth: '100vw',
    padding: theme.spacing(2.5, 3)
  },
  close: { position: 'absolute', right: theme.spacing(1), top: theme.spacing(1) },
  kicker: {
    color: theme.palette.primary.main, fontSize: 12, fontWeight: 600, paddingRight: theme.spacing(4)
  },
  badge: {
    display: 'inline-block',
    borderRadius: 999,
    padding: theme.spacing(0.25, 1.25),
    fontSize: 13,
    fontWeight: 700,
    border: '1px solid rgba(0,0,0,0.08)',
    marginTop: theme.spacing(0.5)
  },
  facts: {
    border: '1px solid #E2E8F0',
    borderRadius: 8,
    padding: theme.spacing(1, 1.5),
    margin: theme.spacing(1.5, 0)
  },
  fact: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: theme.spacing(0.5, 0),
    fontSize: 13,
    '& > span:first-child': { color: theme.palette.text.secondary, marginRight: theme.spacing(2) },
    '& > span:last-child': { textAlign: 'right' }
  },
  section: { fontWeight: 700, marginTop: theme.spacing(2) },
  // OP's signature kept with the round (2026-12-30)
  signature: {
    display: 'block', maxWidth: 220, maxHeight: 80, objectFit: 'contain', borderBottom: '1px dashed #94a3b8'
  },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    fontSize: 13,
    marginTop: theme.spacing(1),
    '& > span': { marginRight: theme.spacing(2) }
  },
  dot: {
    display: 'inline-block',
    width: 11,
    height: 11,
    borderRadius: '50%',
    background: '#DC2626',
    marginRight: 4,
    verticalAlign: -1
  },
  warn: {
    border: '1px solid #FCD34D',
    background: '#FFFBEB',
    color: '#92400E',
    borderRadius: 8,
    padding: theme.spacing(1, 1.5),
    marginTop: theme.spacing(1.5),
    fontSize: 13
  },
  links: {
    display: 'flex',
    marginTop: theme.spacing(1.5),
    '& > *': { flex: 1, marginRight: theme.spacing(1) },
    '& > *:last-child': { marginRight: 0 }
  },
  action: {
    display: 'block',
    width: '100%',
    textAlign: 'left',
    border: '1px solid #CBD5E1',
    borderRadius: 8,
    padding: theme.spacing(1.25, 1.5),
    marginTop: theme.spacing(1),
    background: theme.palette.background.paper,
    cursor: 'pointer',
    font: 'inherit',
    '& b': { display: 'block', fontSize: 15 },
    '& small': { color: theme.palette.text.secondary }
  },
  actionOn: { border: `2px solid ${theme.palette.primary.main}`, background: '#F0F7FB' },
  muted: { color: theme.palette.text.secondary, fontSize: 13 }
}));

export const ACTIONS = {
  unlock: {
    title: '🔓 ปลดล็อกให้คนขับสแกนเอง',
    help: 'คนขับเห็นรอบนี้ในใบงาน สแกนบัตรตัวเองได้ภายใน 24 ชม. · OP ไม่ได้ยืนยันแทน',
    button: 'ปลดล็อก'
  },
  confirm: {
    title: '✓ ยืนยันแทนคนขับ',
    help: 'ใช้เมื่อคนขับสแกนไม่ได้ เช่น มือถือพัง · นับเที่ยวให้ทันที คนขับเห็น “OP ยืนยันแทน”',
    button: 'ยืนยันแทน'
  },
  cut: {
    title: '✂ ตัดเที่ยว',
    help: 'รถวิ่งจริง แต่ไม่นับเที่ยวนี้ในรอบบิล · ตัดแล้วยกเลิกไม่ได้ · คนขับเห็นป้ายพร้อมเหตุผล',
    button: 'ตัดเที่ยว'
  }
};

const mapsUrl = (spot) => `https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`;

const personText = (person) => (person
  ? `${person.name || '-'}${person.employeeCode ? ` · ${person.employeeCode}` : ''}`
  : '-');

function Fact({ label, children }) {
  const classes = useStyles();
  return (
    <div className={classes.fact}>
      <span>{label}</span>
      <span>{children}</span>
    </div>
  );
}

Fact.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node.isRequired };

/**
 * The round's panel (2026-12-16): its details, where it was scanned (map) and only the actions
 * its state allows. Tapping a cell of the day grid opens it.
 */
function TripPanel({
  trip, company, allowed, busy, error, signerName, onClose, onSubmit
}) {
  const classes = useStyles();
  const [mode, setMode] = useState(null);
  const [reason, setReason] = useState('');
  // OP confirming for the driver signs with their own signature (2026-12-30)
  const [signature, setSignature] = useState(null);

  const actions = trip ? Object.keys(ACTIONS).filter((key) => allowed[key]) : [];
  // A new round (or a change in what it allows) starts the form again; one action is preselected.
  const actionKey = actions.join(',');
  useEffect(() => {
    setMode(actionKey !== '' && !actionKey.includes(',') ? actionKey : null);
    setReason('');
    setSignature(null);
  }, [trip, actionKey]);

  if (!trip) return <Drawer anchor="right" open={false} onClose={onClose} />;

  const state = cellState(trip);
  const location = trip.location || null;
  const away = Boolean(location && location.status === 'away');
  const reasonRequired = mode === 'confirm' || mode === 'cut';
  const scanned = state === 'scanned';
  const actionInfo = trip.cut || trip.opConfirm || trip.unlock;

  return (
    <Drawer anchor="right" open onClose={busy ? undefined : onClose} classes={{ paper: classes.paper }}>
      <IconButton className={classes.close} onClick={onClose} disabled={busy} aria-label="ปิด">
        <CloseIcon />
      </IconButton>
      <div className={classes.kicker}>
        {`รอบ ${trip.roundTime || '-'} · ${directionLabel(trip.direction)} · ${thaiDate(trip.date)}`}
      </div>
      <Typography variant="h4">
        {`${vehicleName(trip)} · ${trip.route || 'ไม่ระบุสาย'}`}
      </Typography>
      <span className={classes.badge} style={STATE_COLORS[state]}>{cellText(trip)}</span>

      <div className={classes.facts}>
        <Fact label={scanned ? 'คนที่สแกน' : 'คนขับ (ตอนเวลารอบ)'}>
          {personText(scanned ? trip.confirmedBy || trip.driver : trip.driver)}
        </Fact>
        <Fact label="ออก → ถึง">{`${trip.out || '-'} → ${trip.arrive || '-'}`}</Fact>
        <Fact label="จาก → ถึง">{`${trip.from || '-'} → ${trip.to || '-'}`}</Fact>
        <Fact label="ผู้โดยสาร">{trip.passengerCount === null ? '-' : `${trip.passengerCount} คน`}</Fact>
        {trip.confirmedAt && <Fact label="วันเวลาที่สแกน">{`${thaiDateTime(trip.confirmedAt)} น.`}</Fact>}
        {!trip.confirmedAt && trip.scanUntil && (
          <Fact label="สแกนได้ถึง">{`${thaiDateTime(trip.scanUntil)} น.`}</Fact>
        )}
        {trip.unlock && trip.unlock.active && (
          <Fact label="ปลดล็อกแล้ว สแกนได้ถึง">{`${thaiDateTime(trip.unlock.until)} น.`}</Fact>
        )}
        {actionInfo && actionInfo.by && (
          <Fact label={(trip.cut && 'ตัดโดย') || (trip.opConfirm && 'OP ยืนยันแทนโดย') || 'ปลดล็อกโดย'}>
            {`${actionInfo.by} · ${thaiDateTime(actionInfo.at)}`}
          </Fact>
        )}
        {actionInfo && actionInfo.reason && <Fact label="เหตุผล">{actionInfo.reason}</Fact>}
        {trip.opConfirm && trip.opConfirm.signature && (
          <Fact label="ลายเซ็น (เซ็นแทน)">
            <a href={trip.opConfirm.signature.url} target="_blank" rel="noopener noreferrer">
              <img
                className={classes.signature}
                src={trip.opConfirm.signature.url}
                alt={`ลายเซ็น ${trip.opConfirm.signature.name || ''} (เซ็นแทน)`}
              />
            </a>
            {`${trip.opConfirm.signature.name || '-'} (เซ็นแทนคนขับ)`}
          </Fact>
        )}
      </div>

      {(trip.flags || []).map((flag) => (
        <div key={flag} className={classes.warn}>
          <b>{`⚠ ${flagLabel(flag, trip)}`}</b>
          <div className={classes.muted}>แค่เตือน ไม่ได้บล็อก · เที่ยวนี้ยังนับ</div>
        </div>
      ))}

      {location && (location.phone || location.vehicle) && (
        <>
          <Typography className={classes.section}>
            <span role="img" aria-label="ตำแหน่ง">📍</span>
            {' ตำแหน่งตอนสแกน'}
          </Typography>
          <Box mt={1}>
            <ScanMap phone={location.phone} vehicle={location.vehicle} away={away} />
          </Box>
          <div className={classes.legend}>
            {location.phone && (
              <span>
                <i className={classes.dot} />
                {`มือถือคนขับ${location.phone.accuracyM !== null ? ` (±${location.phone.accuracyM} ม.)` : ''}`}
              </span>
            )}
            {location.vehicle && (
              <span>{`🚐 รถ${location.vehicle.at ? ` (GPS ${thaiDateTime(location.vehicle.at)})` : ''}`}</span>
            )}
            {location.distanceM !== null && (
              <span>{`ห่างกัน ${location.distanceM.toLocaleString('th-TH')} ม.`}</span>
            )}
          </div>
          <div className={classes.links}>
            {location.phone && (
              <Button variant="outlined" size="small" href={mapsUrl(location.phone)} target="_blank" rel="noopener noreferrer">
                มือถือใน Google Maps
              </Button>
            )}
            {location.vehicle && (
              <Button variant="outlined" size="small" href={mapsUrl(location.vehicle)} target="_blank" rel="noopener noreferrer">
                รถใน Google Maps
              </Button>
            )}
          </div>
        </>
      )}

      {actions.length > 0 && (
        <>
          <Typography className={classes.section}>จะทำอะไรกับเที่ยวนี้</Typography>
          {actions.map((key) => (
            <button
              type="button"
              key={key}
              className={`${classes.action} ${mode === key ? classes.actionOn : ''}`}
              onClick={() => setMode(key)}
              disabled={busy}
            >
              <b>{ACTIONS[key].title}</b>
              <small>{ACTIONS[key].help}</small>
            </button>
          ))}
          {mode === 'unlock' && (
            <Typography className={classes.muted} style={{ marginTop: 8 }}>
              {trip.driver
                ? `คนขับ ${personText(trip.driver)} (เข้าแอปจากเครื่องไหนก็ได้) จะสแกนบัตรพนักงานของตัวเองได้อีกครั้ง`
                : 'ยังไม่มีคนขับผูกรถตอนเวลารอบ · คนขับที่ผูกรถคันนี้อยู่ จะเห็นรอบนี้และสแกนยืนยันได้'}
            </Typography>
          )}
          {mode === 'confirm' && !trip.driver && (
            <Typography className={classes.muted} style={{ marginTop: 8 }}>
              ยังไม่มีคนขับผูกรถตอนเวลารอบ · เที่ยวนี้จะนับตามรถ ไม่เข้ายอดของคนขับคนไหน
            </Typography>
          )}
          {mode === 'cut' && (
            <Box mt={1}><Alert severity="warning">ตัดแล้วยกเลิกไม่ได้</Alert></Box>
          )}
          {mode && (
            <>
              <TextField
                label={reasonRequired ? 'เหตุผล (บังคับ)' : 'เหตุผล (ไม่บังคับ)'}
                required={reasonRequired}
                variant="outlined"
                fullWidth
                multiline
                rows={2}
                margin="normal"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                inputProps={{ maxLength: 255 }}
              />
              {mode === 'confirm' && (
                <RequestSignature
                  value={signature}
                  label="ลายเซ็น OP (เซ็นแทนคนขับ)"
                  ownerName={signerName}
                  stacked
                  disabled={busy}
                  onChange={setSignature}
                />
              )}
              {error && <Alert severity="error">{error}</Alert>}
              <Box mt={1}>
                <Button
                  fullWidth
                  color="primary"
                  variant="contained"
                  disabled={busy || (reasonRequired && reason.trim() === '') || (mode === 'confirm' && !signature)}
                  onClick={() => onSubmit(mode, reason, signature)}
                >
                  {busy ? 'กำลังบันทึก…' : ACTIONS[mode].button}
                </Button>
              </Box>
            </>
          )}
        </>
      )}
      {actions.length === 0 && (
        <Typography className={classes.muted} style={{ marginTop: 16 }}>
          {`ไม่มีอะไรต้องทำกับเที่ยวนี้ · ${company}`}
        </Typography>
      )}
    </Drawer>
  );
}

TripPanel.propTypes = {
  trip: PropTypes.object,
  company: PropTypes.string.isRequired,
  allowed: PropTypes.shape({
    unlock: PropTypes.bool, confirm: PropTypes.bool, cut: PropTypes.bool
  }).isRequired,
  busy: PropTypes.bool,
  error: PropTypes.string,
  signerName: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired
};

TripPanel.defaultProps = {
  trip: null, busy: false, error: '', signerName: ''
};

export default TripPanel;
