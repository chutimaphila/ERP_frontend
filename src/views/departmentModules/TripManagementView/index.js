import React, {
  useCallback, useEffect, useMemo, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Card,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  ListSubheader,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import SearchIcon from '@material-ui/icons/Search';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { localMsalAuthEnabled, productionErpAuthEnabled } from 'src/auth/developmentAuth';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';
import {
  canConfirmTrips, canCutTrips, canReadTrips, canUnlockTrips
} from 'src/utils/permissions';
import {
  confirmTripForDriver, cutTrip, fetchTripCompanies, fetchTrips, tripErrorCode, unlockTrip
} from 'src/services/tripService';
import {
  STATUS_COLORS, STATUS_LABELS, bangkokToday, directionLabel, errorMessage, filterTrips,
  sortTrips, summarize, thaiDate, thaiDateTime, tripKey
} from './tripRows';

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
  filters: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    padding: theme.spacing(2.5, 3),
    // margins instead of flex `gap`, which did not render here
    '& > *': { margin: theme.spacing(0, 3, 1, 0) },
    marginTop: theme.spacing(2)
  },
  factory: { minWidth: 220 },
  factorySearchHeader: { paddingTop: theme.spacing(1), paddingBottom: theme.spacing(1) },
  summary: {
    display: 'flex',
    flexWrap: 'wrap',
    marginTop: theme.spacing(2),
    // margins instead of flex `gap`, which did not render here
    '& > *': { margin: theme.spacing(0, 1, 1, 0) }
  },
  chip: {
    border: '1px solid #D9E4EB',
    borderRadius: 999,
    padding: theme.spacing(0.5, 1.5),
    fontSize: 14,
    cursor: 'pointer',
    backgroundColor: theme.palette.background.paper,
    font: 'inherit'
  },
  chipActive: {
    borderColor: theme.palette.primary.main,
    color: theme.palette.primary.main,
    fontWeight: 600
  },
  tableCard: { marginTop: theme.spacing(2) },
  status: {
    display: 'inline-block',
    borderRadius: 999,
    padding: theme.spacing(0.25, 1.25),
    fontSize: 13,
    fontWeight: 600,
    whiteSpace: 'nowrap'
  },
  muted: { color: theme.palette.text.secondary, fontSize: 13 },
  removed: { opacity: 0.55 },
  actions: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.5),
    alignItems: 'flex-start'
  },
  empty: { padding: theme.spacing(4), textAlign: 'center' }
}));

function useCsrfToken() {
  const localProfile = useLocalAccountProfile();
  const erpAuth = useStandaloneErpAuth();
  let currentUser = null;
  if (productionErpAuthEnabled) currentUser = erpAuth.user;
  else if (localMsalAuthEnabled) currentUser = localProfile.profile;
  return currentUser && typeof currentUser.csrfToken === 'string' ? currentUser.csrfToken : null;
}

function StatusBadge({ trip }) {
  const classes = useStyles();
  if (trip.removedFromPlan) {
    return <span className={classes.status} style={STATUS_COLORS.pending}>ถอดออกจากแผน</span>;
  }
  return (
    <span className={classes.status} style={STATUS_COLORS[trip.status]}>
      {STATUS_LABELS[trip.status]}
    </span>
  );
}

StatusBadge.propTypes = {
  trip: PropTypes.shape({
    removedFromPlan: PropTypes.bool,
    status: PropTypes.string
  }).isRequired
};

function TripManagementView({ module }) {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const { user, profileReady } = useNavigationProfile();
  const csrfToken = useCsrfToken();
  const canRead = profileReady && canReadTrips(user);
  const canUnlock = profileReady && canUnlockTrips(user) && csrfToken !== null;
  // OP ยืนยันแทนคนขับ / ตัดเที่ยว (2026-12-14)
  const canConfirm = profileReady && canConfirmTrips(user) && csrfToken !== null;
  const canCut = profileReady && canCutTrips(user) && csrfToken !== null;

  const [companies, setCompanies] = useState([]);
  const [company, setCompany] = useState('');
  const [factorySearch, setFactorySearch] = useState('');
  const filteredCompanies = companies.filter((name) => (
    name.toLocaleLowerCase().includes(factorySearch.trim().toLocaleLowerCase())
  ));
  const [date, setDate] = useState(bangkokToday());
  const [today, setToday] = useState(bangkokToday());
  const [trips, setTrips] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [target, setTarget] = useState(null);
  const [mode, setMode] = useState('unlock'); // unlock · confirm · cut
  const [reason, setReason] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  useEffect(() => {
    if (!canRead) return;
    fetchTripCompanies()
      .then((list) => {
        if (!isMountedRef.current) return;
        setCompanies(list);
        setCompany((current) => current || list[0] || '');
      })
      .catch((err) => {
        if (isMountedRef.current) setError(errorMessage(tripErrorCode(err)));
      });
  }, [canRead, isMountedRef]);

  const loadTrips = useCallback(async () => {
    if (!canRead || !company || !date) return;
    setLoading(true);
    setError('');
    try {
      const result = await fetchTrips({ company, date });
      if (!isMountedRef.current) return;
      setTrips(result.trips);
      if (result.today) setToday(result.today);
    } catch (err) {
      if (isMountedRef.current) {
        setTrips([]);
        setError(errorMessage(tripErrorCode(err)));
      }
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [canRead, company, date, isMountedRef]);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const counts = useMemo(() => summarize(trips), [trips]);
  const shown = useMemo(() => filterTrips(sortTrips(trips), statusFilter), [trips, statusFilter]);

  const openAction = (trip, nextMode) => {
    setMode(nextMode);
    setTarget(trip);
    setReason('');
    setUnlockError('');
  };
  const reasonRequired = mode !== 'unlock';

  const closeUnlock = () => {
    if (!unlocking) setTarget(null);
  };

  const submitAction = async () => {
    const allowed = { unlock: canUnlock, confirm: canConfirm, cut: canCut }[mode];
    if (!target || !canRead || !allowed) return;
    if (reasonRequired && reason.trim() === '') {
      setUnlockError('กรุณาใส่เหตุผล');
      return;
    }
    setUnlocking(true);
    setUnlockError('');
    const round = {
      company,
      date: target.date,
      busNo: target.busNo,
      roundTime: target.roundTime,
      direction: target.direction,
      reason
    };
    const name = `รอบ ${target.roundTime} ${directionLabel(target.direction)} รถ ${target.busNo}`;
    try {
      let message;
      if (mode === 'confirm') {
        const result = await confirmTripForDriver(round, csrfToken);
        message = `ยืนยันแทนคนขับ ${name} แล้ว · นับเที่ยวให้ `
          + `${result.driver ? `${result.driver.name || '-'} (${result.driver.employeeCode || '-'})` : 'รถคันนี้ (ยังไม่มีคนขับผูกรถตอนเวลารอบ)'}`;
      } else if (mode === 'cut') {
        await cutTrip(round, csrfToken);
        message = `ตัดเที่ยว ${name} แล้ว · ไม่นับเที่ยวนี้`;
      } else {
        const result = await unlockTrip(round, csrfToken);
        message = `ปลดล็อก${name} แล้ว`
          + ` คนขับสแกนบัตรยืนยันได้ถึง ${thaiDateTime(result.until)} น.`;
      }
      if (!isMountedRef.current) return;
      setTarget(null);
      setNotice(message);
      loadTrips();
    } catch (err) {
      if (isMountedRef.current) setUnlockError(errorMessage(tripErrorCode(err), err.message));
    } finally {
      if (isMountedRef.current) setUnlocking(false);
    }
  };

  const filterChip = (key, label, count) => (
    <button
      type="button"
      key={key}
      className={`${classes.chip} ${statusFilter === key ? classes.chipActive : ''}`}
      onClick={() => setStatusFilter(key)}
    >
      {`${label} ${count}`}
    </button>
  );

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
            <Alert severity="warning">บัญชีนี้ไม่มีสิทธิ์ใช้งานเมนูนี้ (ต้องมีสิทธิ์ trip.read)</Alert>
          </Box>
        )}

        {canRead && (
          <>
            <Card className={classes.filters}>
              <TextField
                select
                label="โรงงาน"
                variant="outlined"
                size="small"
                className={classes.factory}
                value={companies.includes(company) ? company : ''}
                onChange={(event) => setCompany(event.target.value)}
                SelectProps={{
                  autoFocus: false,
                  MenuProps: {
                    PaperProps: { style: { maxHeight: 340 } },
                    onExited: () => setFactorySearch('')
                  }
                }}
              >
                <ListSubheader
                  className={classes.factorySearchHeader}
                  disableSticky
                  onClick={(event) => event.stopPropagation()}
                >
                  <TextField
                    size="small"
                    fullWidth
                    variant="outlined"
                    placeholder="พิมพ์ค้นหาโรงงาน..."
                    value={factorySearch}
                    onChange={(event) => setFactorySearch(event.target.value)}
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={(event) => event.stopPropagation()}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchIcon fontSize="small" color="action" />
                        </InputAdornment>
                      )
                    }}
                  />
                </ListSubheader>
                {filteredCompanies.length === 0 && (
                  <MenuItem disabled>ไม่พบโรงงานที่ค้นหา</MenuItem>
                )}
                {filteredCompanies.map((name) => (
                  <MenuItem key={name} value={name}>{name}</MenuItem>
                ))}
              </TextField>
              <TextField
                type="date"
                label="วันที่"
                variant="outlined"
                size="small"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                InputLabelProps={{ shrink: true }}
                inputProps={{ max: today }}
              />
              <Button variant="outlined" color="primary" onClick={loadTrips} disabled={loading || !company}>
                โหลดใหม่
              </Button>
              <Typography className={classes.muted}>
                ปลดล็อกได้ทุกรอบที่ “ไม่ได้สแกน” ย้อนหลังกี่วันก็ได้
                {' · คนขับต้องสแกนบัตรตัวเองภายใน 24 ชั่วโมง'}
                {' · ยืนยันแทน / ตัดเที่ยว ได้เฉพาะวันในรอบบิลปัจจุบัน'}
              </Typography>
            </Card>

            {notice && (
              <Box mt={2}><Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert></Box>
            )}
            {error && (
              <Box mt={2}><Alert severity="error">{error}</Alert></Box>
            )}

            <div className={classes.summary}>
              {filterChip('ALL', 'ทั้งหมด', counts.total)}
              {filterChip('confirmed', STATUS_LABELS.confirmed, counts.confirmed)}
              {filterChip('missed', STATUS_LABELS.missed, counts.missed)}
              {filterChip('unlocked', 'ปลดล็อกแล้ว', counts.unlocked)}
              {filterChip('pending', STATUS_LABELS.pending, counts.pending)}
              {filterChip('cut', 'ตัดเที่ยว', counts.cut)}
            </div>

            <Card className={classes.tableCard}>
              {loading && (
                <div className={classes.empty}><CircularProgress size={28} /></div>
              )}
              {!loading && shown.length === 0 && (
                <div className={classes.empty}>
                  <Typography className={classes.muted}>
                    {company ? `ไม่มีรอบวิ่งของ ${company} วันที่ ${thaiDate(date)}` : 'เลือกโรงงาน'}
                  </Typography>
                </div>
              )}
              {!loading && shown.length > 0 && (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>รอบ</TableCell>
                        <TableCell>รถ</TableCell>
                        <TableCell>สายวิ่ง</TableCell>
                        <TableCell>ออก → ถึง</TableCell>
                        <TableCell align="right">ผู้โดยสาร</TableCell>
                        <TableCell>สถานะ</TableCell>
                        <TableCell>วันเวลาที่สแกน</TableCell>
                        <TableCell>ตำแหน่ง ณ ที่สแกน</TableCell>
                        <TableCell>จัดการ</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {shown.map((trip) => (
                        <TableRow
                          key={tripKey(trip)}
                          className={trip.removedFromPlan ? classes.removed : undefined}
                        >
                          <TableCell>
                            <strong>{trip.roundTime || '-'}</strong>
                            <div className={classes.muted}>{directionLabel(trip.direction)}</div>
                          </TableCell>
                          <TableCell>{trip.busNo || '-'}</TableCell>
                          <TableCell>{trip.route || '-'}</TableCell>
                          <TableCell>
                            {`${trip.out || '-'} → ${trip.arrive || '-'}`}
                            <div className={classes.muted}>{`${trip.from || '-'} → ${trip.to || '-'}`}</div>
                          </TableCell>
                          <TableCell align="right">{trip.passengerCount === null ? '-' : trip.passengerCount}</TableCell>
                          <TableCell className={classes.statusCell}>
                            <StatusBadge trip={trip} />
                            {trip.unlock && (
                              <div className={classes.muted}>
                                {`ปลดล็อกโดย ${trip.unlock.by || '-'} · ${thaiDateTime(trip.unlock.at)}`}
                                {trip.unlock.active && ` · สแกนได้ถึง ${thaiDateTime(trip.unlock.until)}`}
                                {trip.unlock.reason && <div>{`เหตุผล: ${trip.unlock.reason}`}</div>}
                              </div>
                            )}
                            {trip.cut && (
                              <div className={classes.muted}>
                                {`ตัดโดย ${trip.cut.by || '-'} · ${thaiDateTime(trip.cut.at)}`}
                                {trip.cut.reason && <div>{`เหตุผล: ${trip.cut.reason}`}</div>}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className={classes.nowrap}>
                            {/* วันและเวลาที่คนขับสแกนบัตรยืนยัน + คนที่สแกน (2026-12-14) */}
                            {trip.confirmedAt ? `${thaiDateTime(trip.confirmedAt)} น.` : '-'}
                            {/* OP ยืนยันแทนคนขับ (2026-12-14) */}
                            {trip.opConfirm && (
                              <div className={classes.muted}>
                                {`OP ยืนยันแทนโดย ${trip.opConfirm.by || '-'}`}
                                {trip.opConfirm.reason && <div>{`เหตุผล: ${trip.opConfirm.reason}`}</div>}
                              </div>
                            )}
                            {trip.confirmedBy && (
                              <div className={classes.muted}>
                                {`${trip.confirmedBy.name || '-'} (${trip.confirmedBy.employeeCode || '-'})`}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            {trip.location && trip.location.phone ? (
                              <a
                                href={`https://www.google.com/maps/search/?api=1&query=${trip.location.phone.lat},${trip.location.phone.lng}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                ดูตำแหน่ง ณ ที่สแกน
                              </a>
                            ) : '-'}
                          </TableCell>
                          <TableCell className={classes.nowrap}>
                            {(trip.canUnlock && canUnlock) || (trip.canConfirm && canConfirm)
                              || (trip.canCut && canCut) ? (
                                <div className={classes.actions}>
                                  {trip.canUnlock && canUnlock && (
                                  <Button size="small" variant="contained" color="primary" onClick={() => openAction(trip, 'unlock')}>
                                    ปลดล็อก
                                  </Button>
                                  )}
                                  {trip.canConfirm && canConfirm && (
                                  <Button size="small" variant="outlined" color="primary" onClick={() => openAction(trip, 'confirm')}>
                                    ยืนยันแทน
                                  </Button>
                                  )}
                                  {trip.canCut && canCut && (
                                  <Button size="small" variant="outlined" onClick={() => openAction(trip, 'cut')}>
                                    ตัดเที่ยว
                                  </Button>
                                  )}
                                </div>
                              ) : '-'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Card>
          </>
        )}

        <Dialog open={target !== null} onClose={closeUnlock} maxWidth="sm" fullWidth>
          <DialogTitle>
            {{ unlock: 'ปลดล็อกให้คนขับสแกนยืนยันใหม่', confirm: 'ยืนยันเที่ยวแทนคนขับ', cut: 'ตัดเที่ยว (ไม่นับเที่ยวนี้)' }[mode]}
          </DialogTitle>
          {target && (
            <DialogContent>
              <Typography gutterBottom>
                {`รอบ ${target.roundTime} ${directionLabel(target.direction)} · รถ ${target.busNo} · วันที่ ${thaiDate(target.date)}`}
              </Typography>
              <Typography gutterBottom>
                {`คนขับ: ${target.driver ? `${target.driver.name || '-'} (${target.driver.employeeCode || '-'})` : 'ยังไม่มีคนขับผูกรถตอนเวลารอบ'}`}
              </Typography>
              {mode === 'unlock' && (
                <Typography className={classes.muted} gutterBottom>
                  {target.driver
                    ? 'OP ไม่ได้ยืนยันแทน: ระบบจะเปิดรอบนี้ให้คนขับคนนี้ (เข้าแอปจากเครื่องไหนก็ได้) สแกนบัตรพนักงานของตัวเองได้อีกครั้งภายใน 24 ชั่วโมง'
                    : 'OP ไม่ได้ยืนยันแทน: คนขับที่ผูกรถคันนี้อยู่ จะเห็นรอบนี้และสแกนบัตรพนักงานของตัวเองยืนยันได้ภายใน 24 ชั่วโมง'}
                </Typography>
              )}
              {mode === 'confirm' && (
                <Typography className={classes.muted} gutterBottom>
                  {target.driver
                    ? 'ใช้เมื่อคนขับสแกนไม่ได้ เช่น มือถือพัง · เที่ยวนี้จะนับให้คนขับคนนี้ คนขับเห็นในใบงานว่า “OP ยืนยันแทน”'
                    : 'ยังไม่มีคนขับผูกรถตอนเวลารอบ · เที่ยวนี้จะนับตามรถ ไม่เข้ายอดของคนขับคนไหน'}
                </Typography>
              )}
              {mode === 'cut' && (
                <Alert severity="warning">
                  รถวิ่งจริง แต่ไม่นับเที่ยวนี้ในรอบบิล · ตัดแล้วยกเลิกไม่ได้
                  {' · คนขับจะเห็นป้าย “OP ตัดเที่ยวนี้” พร้อมเหตุผล'}
                </Alert>
              )}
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
              {unlockError && <Alert severity="error">{unlockError}</Alert>}
            </DialogContent>
          )}
          <DialogActions>
            <Button onClick={closeUnlock} disabled={unlocking}>ยกเลิก</Button>
            <Button
              onClick={submitAction}
              color="primary"
              variant="contained"
              disabled={unlocking || (reasonRequired && reason.trim() === '')}
            >
              {unlocking ? 'กำลังบันทึก…' : { unlock: 'ปลดล็อก', confirm: 'ยืนยันแทน', cut: 'ตัดเที่ยว' }[mode]}
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Page>
  );
}

TripManagementView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired
  }).isRequired
};

export default TripManagementView;
