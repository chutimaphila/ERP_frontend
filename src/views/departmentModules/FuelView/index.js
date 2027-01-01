import React, {
  useCallback, useEffect, useMemo, useRef, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CircularProgress, Container, MenuItem, Tab, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Tabs, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import DateField from 'src/components/DateField';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useCsrfToken from 'src/hooks/useCsrfToken';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { canReadFuel, canWriteFuel } from 'src/utils/permissions';
import {
  fetchFuelCards, fetchFuelRecords, fuelErrorMessage, saveFuelBill, saveFuelCard
} from 'src/services/fuelService';
import { bangkokToday, thaiDate } from '../TripManagementView/tripRows';
import {
  dayAndTime, distanceOf, excelRows, expiryNote, factoriesOf, filterRecords, isConfirmed,
  isDistanceOdd, isPriceOdd, kmPerLiterOf, litersText, maskedNumber, money, priceOf, STATIONS,
  summaryOf
} from './fuelRows';
import BillDialog from './BillDialog';
import CardDialog from './CardDialog';
import EditLogDialog from './EditLogDialog';

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
  tabs: { marginTop: theme.spacing(2), borderBottom: '1px solid #D9E4EB' },
  count: {
    marginLeft: theme.spacing(1), padding: '1px 9px', borderRadius: 10, background: '#E2E8F0', fontSize: 12
  },
  filters: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    padding: theme.spacing(2, 2, 1),
    marginTop: theme.spacing(2),
    '& > *': { margin: theme.spacing(0, 2, 1, 0) }
  },
  factory: { minWidth: 170 },
  push: { marginLeft: 'auto !important' },
  cards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gridGap: theme.spacing(2),
    marginTop: theme.spacing(2)
  },
  stat: { padding: theme.spacing(1.5, 2), '& b': { display: 'block', fontSize: 21 } },
  table: {
    marginTop: theme.spacing(2),
    '& th': { backgroundColor: '#F4F7F9', color: theme.palette.primary.main, fontWeight: 600 },
    '& th, & td': { whiteSpace: 'nowrap', padding: theme.spacing(1, 1.25) }
  },
  small: { display: 'block', color: theme.palette.text.secondary, fontSize: 12 },
  warn: { color: '#B45309', fontWeight: 600 },
  bad: { color: '#B91C1C', fontWeight: 600 },
  status: {
    display: 'inline-block', padding: '3px 12px', borderRadius: 14, fontWeight: 600, fontSize: 13
  },
  waiting: { backgroundColor: '#FEF3C7', color: '#92400E' },
  confirmed: { backgroundColor: '#DCFCE7', color: '#166534' },
  none: { color: '#94A3B8' },
  empty: { padding: theme.spacing(4), textAlign: 'center', color: theme.palette.text.secondary }
}));

const WAITING = 'waiting';
const CONFIRMED = 'confirmed';
const CARDS = 'cards';

/**
 * "จัดการน้ำมัน" (2026-12-24, replaces Manage Oil of the old ERP): the fills drivers save in the
 * K-PATT Driver app with their receipt number and card. The office checks each one, picks its
 * petrol station and confirms it (2026-12-28): it moves from "รอยืนยัน" to "ยืนยันแล้ว". Every
 * change is logged. Last tab: the company fuel cards, never their PIN. ACCOUNT's menu
 * "จัดการบัตรน้ำมัน" (2026-12-29) opens the same page with that tab alone.
 */
function FuelView({ module }) {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const { user, profileReady } = useNavigationProfile();
  const csrfToken = useCsrfToken();
  const canRead = profileReady && canReadFuel(user);
  const canWrite = canRead && canWriteFuel(user) && csrfToken !== null;
  const today = bangkokToday();

  const cardsOnly = module.id === 'fuel-cards';
  const [tab, setTab] = useSessionState(`${module.id}.tab`, cardsOnly ? CARDS : WAITING);
  const [records, setRecords] = useState([]);
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [days, setDays] = useSessionState(`${module.id}.days`, { from: `${today.slice(0, 8)}01`, to: today });
  const [company, setCompany] = useSessionState(`${module.id}.company`, '');
  const [station, setStation] = useSessionState(`${module.id}.station`, '');
  const [search, setSearch] = useSessionState(`${module.id}.search`, '');
  const [bill, setBill] = useState(null);
  const [log, setLog] = useState(null);
  const [cardForm, setCardForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [exporting, setExporting] = useState(false);
  const latestLoad = useRef(0);

  const daysProblem = useMemo(() => {
    if (!days.from || !days.to) return 'เลือกวันที่ให้ครบ';
    if (days.to < days.from) return 'วันสิ้นสุดต้องไม่อยู่ก่อนวันเริ่มต้น';
    return Date.parse(days.to) - Date.parse(days.from) > 92 * 86400000 ? 'เลือกได้ไม่เกิน 93 วันต่อครั้ง' : '';
  }, [days]);

  const load = useCallback(async () => {
    if (!canRead || daysProblem) return;
    latestLoad.current += 1;
    const mine = latestLoad.current;
    // an answer for days picked before must not replace the newer one
    const isLatest = () => isMountedRef.current && mine === latestLoad.current;
    setLoading(true);
    setError('');
    try {
      const [rows, cardRows] = await Promise.all([
        cardsOnly ? [] : fetchFuelRecords(days), fetchFuelCards()
      ]);
      if (!isLatest()) return;
      setRecords(rows);
      setCards(cardRows);
    } catch (err) {
      if (isLatest()) setError(fuelErrorMessage(err));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [canRead, cardsOnly, days, daysProblem, isMountedRef]);

  useEffect(() => {
    load();
  }, [load]);
  useAutoRefresh(load, !loading && !busy);

  const factories = useMemo(() => factoriesOf(records), [records]);
  // a factory with no fill in the new days would hide every row: then all factories show
  const factory = factories.includes(company) ? company : '';
  const shown = useMemo(
    () => filterRecords(records.filter((row) => isConfirmed(row) === (tab === CONFIRMED)), {
      // a fill gets its station when it is confirmed, so only that tab has the choice
      company: factory, station: tab === CONFIRMED ? station : '', search
    }),
    [records, tab, factory, station, search]
  );
  const confirmedCount = useMemo(() => records.filter(isConfirmed).length, [records]);
  const summary = useMemo(() => summaryOf(shown), [shown]);

  const act = async (work, message, close) => {
    setBusy(true);
    setActionError('');
    try {
      await work();
      if (!isMountedRef.current) return;
      close(null);
      setNotice(message);
      load();
    } catch (err) {
      if (isMountedRef.current) setActionError(fuelErrorMessage(err));
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };
  const openDialog = (open, value) => {
    setActionError('');
    setNotice('');
    open(value);
  };
  const exportExcel = async () => {
    setExporting(true);
    try {
      const { default: downloadFuelExcel } = await import('./fuelExcel');
      await downloadFuelExcel(excelRows(shown), `น้ำมัน-${tab === CONFIRMED ? 'ยืนยันแล้ว' : 'รอยืนยัน'}-${days.from}-${days.to}.xlsx`);
    } catch (err) {
      if (isMountedRef.current) setError('สร้างไฟล์ Excel ไม่สำเร็จ ลองอีกครั้ง');
    } finally {
      if (isMountedRef.current) setExporting(false);
    }
  };

  const tabLabel = (label, count) => (
    <span>
      {label}
      <span className={classes.count}>{count}</span>
    </span>
  );
  const none = <span className={classes.none}>–</span>;

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title={module.title}
          description={cardsOnly
            ? 'ลงทะเบียนบัตรน้ำมันของบริษัท และดูยอดที่ใช้ไปในเดือนนี้'
            : 'ตรวจรายการเติมน้ำมันที่คนขับบันทึกในแอป K-PATT Driver แล้วยืนยันบิล'}
        />
        {profileReady && !canRead && (
          <Box mt={2}>
            <Alert severity="warning">บัญชีนี้ไม่มีสิทธิ์ใช้งานเมนูนี้ (ต้องมีสิทธิ์ fuel.read)</Alert>
          </Box>
        )}
        {canRead && (
          <>
            <Tabs className={classes.tabs} value={tab} onChange={(event, value) => setTab(value)} indicatorColor="primary" textColor="primary" variant="scrollable">
              {!cardsOnly && <Tab value={WAITING} label={tabLabel('รอยืนยัน', records.length - confirmedCount)} />}
              {!cardsOnly && <Tab value={CONFIRMED} label={tabLabel('ยืนยันแล้ว', confirmedCount)} />}
              <Tab value={CARDS} label={tabLabel('บัตรน้ำมัน', cards.length)} />
            </Tabs>
            {notice && <Box mt={2}><Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert></Box>}
            {error && <Box mt={2}><Alert severity="error">{error}</Alert></Box>}

            <Card className={classes.filters}>
              {tab === CARDS ? (
                <Typography variant="body2" color="textSecondary">รหัสบัตร (PIN) ไม่เก็บและไม่แสดงในหน้านี้</Typography>
              ) : (
                <>
                  {[['from', 'ตั้งแต่วันที่'], ['to', 'ถึงวันที่']].map(([key, label]) => (
                    <DateField
                      key={key}
                      size="small"
                      variant="outlined"
                      label={label}
                      value={days[key]}
                      onChange={(event) => setDays({ ...days, [key]: event.target.value })}
                      InputLabelProps={{ shrink: true }}
                      inputProps={{ 'aria-label': label }}
                    />
                  ))}
                  <TextField
                    select
                    size="small"
                    variant="outlined"
                    label="โรงงาน"
                    className={classes.factory}
                    value={factory}
                    onChange={(event) => setCompany(event.target.value)}
                    InputLabelProps={{ shrink: true }}
                    SelectProps={{ displayEmpty: true }}
                  >
                    <MenuItem value="">ทุกโรงงาน</MenuItem>
                    {factories.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                  </TextField>
                  {tab === CONFIRMED && (
                    <TextField
                      select
                      size="small"
                      variant="outlined"
                      label="ปั๊มน้ำมัน"
                      className={classes.factory}
                      value={station}
                      onChange={(event) => setStation(event.target.value)}
                      InputLabelProps={{ shrink: true }}
                      inputProps={{ 'aria-label': 'ปั๊มน้ำมัน' }}
                      SelectProps={{ displayEmpty: true }}
                    >
                      <MenuItem value="">ทุกปั๊ม</MenuItem>
                      {STATIONS.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                    </TextField>
                  )}
                  <TextField
                    size="small"
                    variant="outlined"
                    label="ค้นหา"
                    placeholder="ทะเบียน เบอร์รถ ชื่อ บัตร"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    InputLabelProps={{ shrink: true }}
                    inputProps={{ 'aria-label': 'ค้นหา' }}
                  />
                </>
              )}
              <Button className={classes.push} variant="outlined" color="primary" onClick={load} disabled={loading || daysProblem !== ''}>โหลดใหม่</Button>
              {tab === CARDS ? canWrite && (
                <Button variant="contained" color="primary" onClick={() => openDialog(setCardForm, {})}>+ ลงทะเบียนบัตร</Button>
              ) : (
                <Button variant="outlined" color="primary" onClick={exportExcel} disabled={exporting || shown.length === 0}>
                  {exporting ? 'กำลังสร้างไฟล์…' : 'ส่งออก Excel'}
                </Button>
              )}
              {loading && <CircularProgress size={22} />}
            </Card>
            {tab !== CARDS && daysProblem && <Box mt={2}><Alert severity="info">{daysProblem}</Alert></Box>}

            {tab === CARDS ? (
              <Card className={classes.table}>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>บัตร</TableCell>
                        <TableCell>หมายเลขบัตร</TableCell>
                        <TableCell>วันออกบัตร</TableCell>
                        <TableCell>วันหมดอายุ</TableCell>
                        <TableCell align="right">ยอดเงินบัตร</TableCell>
                        <TableCell align="right">ใช้ไปเดือนนี้</TableCell>
                        <TableCell align="right">เติม (ครั้ง)</TableCell>
                        <TableCell>หมายเหตุ</TableCell>
                        <TableCell />
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {cards.map((card) => {
                        const expiry = expiryNote(card.expiresOn, today);
                        return (
                          <TableRow key={card.id}>
                            <TableCell><b>{card.name}</b></TableCell>
                            <TableCell>{maskedNumber(card.number)}</TableCell>
                            <TableCell>{thaiDate(card.issuedOn)}</TableCell>
                            <TableCell>
                              {thaiDate(card.expiresOn)}
                              {expiry && <span className={`${classes.small} ${expiry.expired ? classes.bad : classes.warn}`}>{`⚠ ${expiry.text}`}</span>}
                            </TableCell>
                            <TableCell align="right">{money(card.amount)}</TableCell>
                            <TableCell align="right">{money(card.usedThisMonth)}</TableCell>
                            <TableCell align="right">{card.fillsThisMonth}</TableCell>
                            <TableCell>{card.note || none}</TableCell>
                            <TableCell>
                              {canWrite && <Button size="small" variant="outlined" color="primary" onClick={() => openDialog(setCardForm, card)}>แก้ไข</Button>}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
                {cards.length === 0 && !loading && (
                  <div className={classes.empty}>ยังไม่มีบัตรน้ำมัน</div>
                )}
              </Card>
            ) : (
              <>
                <div className={classes.cards}>
                  {[
                    ['รายการ', money(summary.count, 0)],
                    ['ลิตรรวม', litersText(summary.liters)],
                    ['เงินรวม (บาท)', money(summary.amount)],
                    ['ระยะทางรวม (กม.)', money(summary.distance, 0)],
                    ['เฉลี่ย กม./ลิตร', summary.kmPerLiter === null ? '–' : money(summary.kmPerLiter)]
                  ].map(([label, value]) => (
                    <Card key={label} className={classes.stat}>
                      <Typography variant="body2" color="textSecondary">{label}</Typography>
                      <b>{value}</b>
                    </Card>
                  ))}
                </div>
                <Card className={classes.table}>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>วันเวลาที่เติม</TableCell>
                          <TableCell>รถ</TableCell>
                          <TableCell>คนขับ</TableCell>
                          <TableCell align="right">เลขไมล์</TableCell>
                          <TableCell align="right">ระยะทาง</TableCell>
                          <TableCell align="right">ลิตร</TableCell>
                          <TableCell align="right">บาท</TableCell>
                          <TableCell align="right">บาท/ลิตร</TableCell>
                          <TableCell align="right">กม./ลิตร</TableCell>
                          <TableCell>ใบเสร็จ / บัตร</TableCell>
                          <TableCell>ปั๊มน้ำมัน</TableCell>
                          <TableCell>ประวัติแก้ไข</TableCell>
                          <TableCell>สถานะ</TableCell>
                          <TableCell />
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {shown.map((row) => {
                          const [day, time] = dayAndTime(row.filledAt);
                          const [savedDay, savedTime] = dayAndTime(row.savedAt);
                          const distance = distanceOf(row);
                          const jumped = isDistanceOdd(row);
                          const price = priceOf(row);
                          const kmPerLiter = kmPerLiterOf(row);
                          return (
                            <TableRow key={row.id}>
                              <TableCell>
                                {`${day} ${time} น.`}
                                <span className={classes.small}>{`บันทึก ${savedDay} ${savedTime}`}</span>
                              </TableCell>
                              <TableCell>
                                <b>{row.plate || '-'}</b>
                                <span className={classes.small}>{`${row.company || '-'} · ${row.busNo || '-'}`}</span>
                              </TableCell>
                              <TableCell>
                                {row.driverName || '-'}
                                <span className={classes.small}>{row.employeeCode}</span>
                              </TableCell>
                              <TableCell align="right" className={jumped ? classes.bad : undefined}>
                                {row.odometer === null ? none : money(row.odometer, 0)}
                                {jumped && <span className={`${classes.small} ${classes.bad}`}>⚠ เลขไมล์ผิดปกติ</span>}
                              </TableCell>
                              <TableCell align="right" className={jumped ? classes.bad : undefined}>{distance === null ? none : money(distance, 0)}</TableCell>
                              <TableCell align="right">{litersText(row.liters)}</TableCell>
                              <TableCell align="right">{money(row.amount)}</TableCell>
                              <TableCell align="right">
                                {price === null ? none : money(price)}
                                {isPriceOdd(row) && <span className={`${classes.small} ${classes.warn}`}>⚠ ราคาผิดปกติ</span>}
                              </TableCell>
                              <TableCell align="right">{kmPerLiter === null ? none : money(kmPerLiter)}</TableCell>
                              <TableCell>
                                {row.billNo || '-'}
                                <span className={classes.small}>{row.card ? row.card.name : '-'}</span>
                              </TableCell>
                              <TableCell>{row.station || none}</TableCell>
                              <TableCell>
                                {row.edits.length === 0 ? none : (
                                  <Button size="small" className={classes.warn} onClick={() => setLog(row)}>{`แก้ ${row.edits.length} ครั้ง`}</Button>
                                )}
                              </TableCell>
                              <TableCell>
                                {isConfirmed(row) ? (
                                  <>
                                    <span className={`${classes.status} ${classes.confirmed}`}>✓ ยืนยันแล้ว</span>
                                    <span className={classes.small}>{`${dayAndTime(row.billedAt).join(' ')} · ${row.billedBy || '-'}`}</span>
                                  </>
                                ) : <span className={`${classes.status} ${classes.waiting}`}>รอยืนยัน</span>}
                              </TableCell>
                              <TableCell>
                                {canWrite && (
                                  <Button size="small" variant="outlined" color="primary" onClick={() => openDialog(setBill, row)}>แก้ไข</Button>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  {shown.length === 0 && !loading && (
                    <div className={classes.empty}>{tab === CONFIRMED ? 'ไม่มีรายการที่ยืนยันแล้ว' : 'ไม่มีรายการรอยืนยัน'}</div>
                  )}
                </Card>
              </>
            )}
          </>
        )}
      </Container>
      <BillDialog
        record={bill}
        cards={cards}
        today={today}
        busy={busy}
        error={actionError}
        onClose={() => setBill(null)}
        onSubmit={(values) => act(
          () => saveFuelBill({ id: bill.id, ...values }, csrfToken),
          `ยืนยันรายการของ ${bill.plate || bill.busNo} แล้ว ดูได้ในแท็บ "ยืนยันแล้ว"`,
          setBill
        )}
      />
      <EditLogDialog record={log} onClose={() => setLog(null)} />
      <CardDialog
        card={cardForm}
        busy={busy}
        error={actionError}
        onClose={() => setCardForm(null)}
        onSubmit={(card) => act(
          () => saveFuelCard(card, csrfToken),
          `บันทึกบัตร ${card.name.trim().toUpperCase()} แล้ว`,
          setCardForm
        )}
      />
    </Page>
  );
}

FuelView.propTypes = {
  module: PropTypes.shape({
    id: PropTypes.string,
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string,
    title: PropTypes.string.isRequired
  }).isRequired
};

export default FuelView;
