import React, {
  useCallback, useEffect, useMemo, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CircularProgress, Container, MenuItem, Tab, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Tabs, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import LockOutlinedIcon from '@material-ui/icons/LockOutlined';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useCsrfToken from 'src/hooks/useCsrfToken';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { canReadFuel, canUnlockFuel, canWriteFuel } from 'src/utils/permissions';
import {
  fetchFuelCards, fetchFuelRecords, fuelErrorMessage, saveFuelBill, saveFuelCard
} from 'src/services/fuelService';
import { bangkokToday, thaiDate } from '../TripManagementView/tripRows';
import {
  dayAndTime, distanceOf, excelRows, expiryNote, factoriesOf, filterRecords, isOdometerLower,
  isPriceOdd, kmPerLiterOf, maskedNumber, money, priceOf, summaryOf
} from './fuelRows';
import BillDialog from './BillDialog';
import CardDialog from './CardDialog';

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
  none: { color: '#94A3B8' },
  empty: { padding: theme.spacing(4), textAlign: 'center', color: theme.palette.text.secondary }
}));

const WAITING = 'waiting';
const DONE = 'done';
const CARDS = 'cards';

/**
 * "จัดการน้ำมัน" (2026-12-24, replaces Manage Oil of the old ERP): the fills drivers save in the
 * K-PATT Driver app wait here for their bill; with a bill they are locked (only Managing Director /
 * Admin may change it). Third tab: the company fuel cards, never their PIN.
 */
function FuelView({ module }) {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const { user, profileReady } = useNavigationProfile();
  const csrfToken = useCsrfToken();
  const canRead = profileReady && canReadFuel(user);
  const canWrite = canRead && canWriteFuel(user) && csrfToken !== null;
  const canUnlock = canRead && canUnlockFuel(user) && csrfToken !== null;
  const today = bangkokToday();

  const [tab, setTab] = useState(WAITING);
  const [waiting, setWaiting] = useState([]);
  const [done, setDone] = useState([]);
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  // waiting: empty = every fill, however old · done: read from the server for these days
  const [waitingDays, setWaitingDays] = useState({ from: '', to: '' });
  const [doneDays, setDoneDays] = useState({ from: `${today.slice(0, 8)}01`, to: today });
  const [company, setCompany] = useState('');
  const [search, setSearch] = useState('');
  const [bill, setBill] = useState(null);
  const [cardForm, setCardForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [exporting, setExporting] = useState(false);

  const doneProblem = useMemo(() => {
    if (!doneDays.from || !doneDays.to) return 'เลือกวันที่ให้ครบ';
    if (doneDays.to < doneDays.from) return 'วันสิ้นสุดต้องไม่อยู่ก่อนวันเริ่มต้น';
    return Date.parse(doneDays.to) - Date.parse(doneDays.from) > 92 * 86400000 ? 'เลือกได้ไม่เกิน 93 วันต่อครั้ง' : '';
  }, [doneDays]);

  const load = useCallback(async () => {
    if (!canRead) return;
    setLoading(true);
    setError('');
    try {
      const [waitingRows, doneRows, cardRows] = await Promise.all([
        fetchFuelRecords({ state: WAITING }),
        doneProblem ? null : fetchFuelRecords({ state: DONE, ...doneDays }),
        fetchFuelCards()
      ]);
      if (!isMountedRef.current) return;
      setWaiting(waitingRows);
      if (doneRows) setDone(doneRows);
      setCards(cardRows);
    } catch (err) {
      if (isMountedRef.current) setError(fuelErrorMessage(err));
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [canRead, doneDays, doneProblem, isMountedRef]);

  useEffect(() => {
    load();
  }, [load]);

  const isDone = tab === DONE;
  const all = isDone ? done : waiting;
  const days = isDone ? doneDays : waitingDays;
  const setDays = isDone ? setDoneDays : setWaitingDays;
  const factories = useMemo(() => factoriesOf(waiting.concat(done)), [waiting, done]);
  const shown = useMemo(
    () => filterRecords(all, { ...days, company, search }),
    [all, days, company, search]
  );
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
      await downloadFuelExcel(excelRows(shown), `น้ำมัน-${isDone ? 'ครบแล้ว' : 'รอใส่บิล'}-${today}.xlsx`);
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
        />
        {profileReady && !canRead && (
          <Box mt={2}>
            <Alert severity="warning">บัญชีนี้ไม่มีสิทธิ์ใช้งานเมนูนี้ (ต้องมีสิทธิ์ fuel.read)</Alert>
          </Box>
        )}
        {canRead && (
          <>
            <Tabs className={classes.tabs} value={tab} onChange={(event, value) => setTab(value)} indicatorColor="primary" textColor="primary" variant="scrollable">
              <Tab value={WAITING} label={tabLabel('รอใส่บิล', waiting.length)} />
              <Tab value={DONE} label={tabLabel('ครบแล้ว', done.length)} />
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
                    <TextField
                      key={key}
                      type="date"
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
                    value={factories.includes(company) ? company : ''}
                    onChange={(event) => setCompany(event.target.value)}
                    InputLabelProps={{ shrink: true }}
                    SelectProps={{ displayEmpty: true }}
                  >
                    <MenuItem value="">ทุกโรงงาน</MenuItem>
                    {factories.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                  </TextField>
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
              <Button className={classes.push} variant="outlined" color="primary" onClick={load} disabled={loading}>โหลดใหม่</Button>
              {tab === CARDS ? canWrite && (
                <Button variant="contained" color="primary" onClick={() => openDialog(setCardForm, {})}>+ ลงทะเบียนบัตร</Button>
              ) : (
                <Button variant="outlined" color="primary" onClick={exportExcel} disabled={exporting || shown.length === 0}>
                  {exporting ? 'กำลังสร้างไฟล์…' : 'ส่งออก Excel'}
                </Button>
              )}
              {loading && <CircularProgress size={22} />}
            </Card>
            {isDone && doneProblem && <Box mt={2}><Alert severity="info">{doneProblem}</Alert></Box>}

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
                    ['ลิตรรวม', money(summary.liters)],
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
                          <TableCell />
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {shown.map((row) => {
                          const [day, time] = dayAndTime(row.filledAt);
                          const [savedDay, savedTime] = dayAndTime(row.savedAt);
                          const distance = distanceOf(row);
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
                              <TableCell align="right">
                                {row.odometer === null ? none : money(row.odometer, 0)}
                                {isOdometerLower(row) && <span className={`${classes.small} ${classes.bad}`}>น้อยกว่าครั้งก่อน</span>}
                              </TableCell>
                              <TableCell align="right">{distance === null ? none : money(distance, 0)}</TableCell>
                              <TableCell align="right">{money(row.liters)}</TableCell>
                              <TableCell align="right">{money(row.amount)}</TableCell>
                              <TableCell align="right">
                                {price === null ? none : money(price)}
                                {isPriceOdd(row) && <span className={`${classes.small} ${classes.warn}`}>⚠ ราคาผิดปกติ</span>}
                              </TableCell>
                              <TableCell align="right">{kmPerLiter === null ? none : money(kmPerLiter)}</TableCell>
                              <TableCell>
                                {row.billNo ? (
                                  <span title={`ใส่บิลโดย ${row.billedBy || '-'}`}>
                                    {row.billNo}
                                    <span className={classes.small}>{row.card ? row.card.name : '-'}</span>
                                  </span>
                                ) : <span className={classes.none}>ยังไม่ใส่</span>}
                              </TableCell>
                              <TableCell>
                                {!row.billNo && canWrite && (
                                  <Button size="small" variant="contained" color="primary" onClick={() => openDialog(setBill, row)}>ใส่บิล</Button>
                                )}
                                {row.billNo && (canUnlock ? (
                                  <Button size="small" variant="outlined" color="primary" startIcon={<LockOutlinedIcon />} onClick={() => openDialog(setBill, row)}>ปลดล็อก</Button>
                                ) : (
                                  <span title="แก้ได้เฉพาะ Managing Director / Admin">
                                    <LockOutlinedIcon fontSize="small" color="disabled" titleAccess="ล็อกแล้ว" />
                                  </span>
                                ))}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  {shown.length === 0 && !loading && (
                    <div className={classes.empty}>ไม่มีรายการ</div>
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
        onSubmit={({ billNo, cardId }) => act(
          () => saveFuelBill({
            id: bill.id, billNo, cardId, replace: bill.billNo !== null
          }, csrfToken),
          `บันทึกบิล ${billNo.trim()} ของ ${bill.plate || bill.busNo} แล้ว`,
          setBill
        )}
      />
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
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string,
    title: PropTypes.string.isRequired
  }).isRequired
};

export default FuelView;
