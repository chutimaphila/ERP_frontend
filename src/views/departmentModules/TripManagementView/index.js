import React, {
  useCallback, useEffect, useMemo, useRef, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Card,
  CircularProgress,
  Container,
  IconButton,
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
import ChevronLeftIcon from '@material-ui/icons/ChevronLeft';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import SearchIcon from '@material-ui/icons/Search';
import { Alert } from '@material-ui/lab';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import DateField from 'src/components/DateField';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import useCsrfToken from 'src/hooks/useCsrfToken';
import {
  canConfirmTrips, canCutTrips, canReadTrips, canUnlockTrips
} from 'src/utils/permissions';
import {
  confirmTripForDriver, cutTrip, fetchTripCompanies, fetchTrips, tripErrorCode, unlockTrip
} from 'src/services/tripService';
import { factoryLogoPath } from 'src/utils/factoryLogos';
import { downloadSheetExcel, printSheet } from 'src/utils/tripSheetExport';
import { vehicleName } from 'src/utils/extraVehicle';
import CountModeToggle from './CountModeToggle';
import {
  bangkokToday, directionLabel, errorMessage, thaiDate, thaiDateTime, tripKey
} from './tripRows';
import {
  CELL_STATES, NIGHT_SHIFT, STATE_COLORS, STATE_LABELS, cellNote, cellState, cellText, dayGrid,
  busLabel, daySheet,
  personShort, shiftDate, thaiLongDate, typedBusNo
} from './dayGrid';
import SheetHeader from './SheetHeader';
import TripPanel from './TripPanel';

const SHEET_TITLE = 'เอกสารการรับ - ส่งพนักงานสำหรับพนักงานขับรถ';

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
  dateBar: { display: 'flex', alignItems: 'center' },
  progress: {
    display: 'flex',
    alignItems: 'center',
    marginLeft: 'auto !important',
    '& > *': { marginLeft: theme.spacing(1.5) }
  },
  bar: {
    width: 200,
    height: 12,
    borderRadius: 9,
    background: '#E5E7EB',
    overflow: 'hidden',
    '& > div': { height: '100%', background: '#22C55E' }
  },
  muted: { color: theme.palette.text.secondary, fontSize: 13 },
  sheet: { marginTop: theme.spacing(2), padding: theme.spacing(2) },
  tools: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    margin: theme.spacing(1.5, 0, 1),
    '& > *': { marginRight: theme.spacing(2) }
  },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    fontSize: 13,
    flex: 1,
    '& > span': { margin: theme.spacing(0.25, 2, 0.25, 0), whiteSpace: 'nowrap' }
  },
  swatch: {
    display: 'inline-block',
    width: 14,
    height: 14,
    borderRadius: 3,
    border: '1px solid rgba(0,0,0,0.12)',
    marginRight: 5,
    verticalAlign: -2
  },
  table: {
    '& th, & td': {
      border: '1px solid #D9E4EB',
      padding: theme.spacing(0.5, 0.75),
      textAlign: 'center',
      fontSize: 13
    }
  },
  first: {
    position: 'sticky',
    left: 0,
    zIndex: 1,
    backgroundColor: theme.palette.background.paper,
    textAlign: 'left !important',
    whiteSpace: 'nowrap',
    fontWeight: 600
  },
  head: { backgroundColor: '#F4F7F9', fontWeight: 600, color: theme.palette.primary.main },
  sub: {
    display: 'block', fontWeight: 400, color: theme.palette.text.secondary, fontSize: 12
  },
  cell: {
    cursor: 'pointer',
    minWidth: 92,
    height: 54,
    '&:hover': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
    '& small': { display: 'block', fontSize: 11 },
    '& b': { fontWeight: 600, whiteSpace: 'nowrap' }
  },
  selected: { outline: `3px solid ${theme.palette.primary.main}`, outlineOffset: -3 },
  none: { color: '#CBD5E1' },
  total: { backgroundColor: '#F4F7F9', fontWeight: 700 },
  full: { color: '#15803D' },
  empty: { padding: theme.spacing(4), textAlign: 'center' },
  // the night shift's round of the next morning on a shift day (2026-12-18): stands out
  nightRow: { '& > td': { borderTop: `3px solid ${NIGHT_SHIFT.border} !important` } },
  nightLabel: {
    backgroundColor: `${NIGHT_SHIFT.background} !important`,
    color: `${NIGHT_SHIFT.color} !important`,
    '& small': {
      display: 'block', fontWeight: 400, fontSize: 12, whiteSpace: 'nowrap'
    }
  }
}));

const ratio = ({ done, of }) => `${done}/${of}`;

/**
 * "จัดการเที่ยววิ่ง" (redesigned 2026-12-16): one day of a factory as a grid like the trip
 * summary sheet, under the paper sheet's header. A cell's colour = whether the driver scanned the
 * round. Tapping a cell opens its panel (details, map of the scan, unlock / confirm / cut).
 * The grid exports to PDF and Excel.
 */
function TripManagementView({ module }) {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const { user, profileReady } = useNavigationProfile();
  const csrfToken = useCsrfToken();
  const canRead = profileReady && canReadTrips(user);
  const allowedActions = {
    unlock: profileReady && canUnlockTrips(user) && csrfToken !== null,
    confirm: profileReady && canConfirmTrips(user) && csrfToken !== null,
    cut: profileReady && canCutTrips(user) && csrfToken !== null
  };

  const [companies, setCompanies] = useState([]);
  const [company, setCompany] = useSessionState('trips.company', '');
  const [factorySearch, setFactorySearch] = useState('');
  const filteredCompanies = companies.filter((name) => (
    name.toLocaleLowerCase().includes(factorySearch.trim().toLocaleLowerCase())
  ));
  const [date, setDate] = useSessionState('trips.date', bangkokToday());
  // วันกะ by default (2026-12-18): OP bills the night shift on the day it started
  const [by, setBy] = useSessionState('trips.by', 'shift');
  const [today, setToday] = useState(bangkokToday());
  const [trips, setTrips] = useState([]);
  const [loaded, setLoaded] = useState(null); // { company, date } of the rounds shown
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedKey, setSelectedKey] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [exporting, setExporting] = useState(false);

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

  const latestLoad = useRef(0);
  /** quiet = by itself: what is on screen stays, also when it fails */
  const loadTrips = useCallback(async ({ quiet = false } = {}) => {
    if (!canRead || !company || !date) return;
    latestLoad.current += 1;
    const mine = latestLoad.current;
    const isLatest = () => isMountedRef.current && mine === latestLoad.current;
    if (!quiet) setLoading(true);
    setError('');
    try {
      const result = await fetchTrips({ company, date, by });
      if (!isLatest()) return;
      setTrips(result.trips);
      setLoaded({ company, date: result.date || date, by: result.by });
      if (result.today) setToday(result.today);
    } catch (err) {
      if (isLatest()) {
        if (!quiet) {
          setTrips([]);
          setLoaded(null);
        }
        setError(errorMessage(tripErrorCode(err)));
      }
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [canRead, company, date, by, isMountedRef]);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);
  useAutoRefresh(() => loadTrips({ quiet: true }), !loading && !busy);

  const loadedDate = loaded ? loaded.date : null;
  const grid = useMemo(() => dayGrid(trips, loadedDate), [trips, loadedDate]);
  const selected = selectedKey ? trips.find((trip) => tripKey(trip) === selectedKey) || null : null;
  const logoUrl = loaded ? factoryLogoPath(loaded.company) : null;
  const percent = grid.total.of ? Math.round((grid.total.done / grid.total.of) * 100) : 0;

  const openTrip = (trip) => {
    setSelectedKey(tripKey(trip));
    setActionError('');
  };

  const closePanel = () => {
    if (!busy) setSelectedKey(null);
  };

  const submitAction = async (mode, reason, signature = null) => {
    const trip = selected;
    if (!trip || !canRead || !allowedActions[mode]) return;
    if (mode !== 'unlock' && reason.trim() === '') {
      setActionError('กรุณาใส่เหตุผล');
      return;
    }
    setBusy(true);
    setActionError('');
    const round = {
      company: loaded ? loaded.company : company,
      date: trip.date,
      busNo: trip.busNo,
      roundTime: trip.roundTime,
      direction: trip.direction,
      reason
    };
    const name = `รอบ ${trip.roundTime} ${directionLabel(trip.direction)} ${trip.extraVehicle ? '' : 'รถ '}${vehicleName(trip)}`;
    try {
      let message;
      if (mode === 'confirm') {
        // OP signs with their own signature (2026-12-30)
        const result = await confirmTripForDriver({ ...round, signature }, csrfToken);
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
      setSelectedKey(null);
      setNotice(message);
      loadTrips();
    } catch (err) {
      if (isMountedRef.current) setActionError(errorMessage(tripErrorCode(err), err.message));
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };

  const sheet = () => daySheet(grid, {
    company: loaded.company, date: loaded.date, logoUrl, by: loaded.by
  });

  const exportPdf = () => {
    if (loaded && grid.rounds.length) printSheet(sheet());
  };

  const exportExcel = async () => {
    if (!loaded || !grid.rounds.length) return;
    setExporting(true);
    try {
      await downloadSheetExcel(sheet());
    } catch (err) {
      if (isMountedRef.current) setError('ส่งออก Excel ไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      if (isMountedRef.current) setExporting(false);
    }
  };

  const gridCell = (round, bus) => {
    const trip = grid.cell(round.key, bus.busNo);
    if (!trip) return <TableCell key={bus.busNo} className={classes.none}>-</TableCell>;
    const state = cellState(trip);
    const note = cellNote(trip);
    const flagged = (trip.flags || []).length > 0;
    return (
      <TableCell
        key={bus.busNo}
        className={`${classes.cell} ${selectedKey === tripKey(trip) ? classes.selected : ''}`}
        style={STATE_COLORS[state]}
        onClick={() => openTrip(trip)}
        title={STATE_LABELS[state]}
        data-state={state}
      >
        <small>{trip.route || 'ไม่ระบุสาย'}</small>
        <b>{cellText(trip)}</b>
        {flagged && <b title="มีคำเตือน แตะเพื่อดู">{' ⚠'}</b>}
        {note && <small>{note}</small>}
      </TableCell>
    );
  };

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
                label="บริษัท"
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
                    placeholder="พิมพ์ค้นหาบริษัท..."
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
                  <MenuItem disabled>ไม่พบบริษัทที่ค้นหา</MenuItem>
                )}
                {filteredCompanies.map((name) => (
                  <MenuItem key={name} value={name}>{name}</MenuItem>
                ))}
              </TextField>
              <div className={classes.dateBar}>
                <IconButton size="small" aria-label="วันก่อนหน้า" onClick={() => setDate(shiftDate(date, -1))}>
                  <ChevronLeftIcon />
                </IconButton>
                <DateField
                  label="วันที่"
                  variant="outlined"
                  size="small"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ max: today }}
                />
                <IconButton
                  size="small"
                  aria-label="วันถัดไป"
                  disabled={date >= today}
                  onClick={() => setDate(shiftDate(date, 1))}
                >
                  <ChevronRightIcon />
                </IconButton>
              </div>
              <CountModeToggle value={by} onChange={setBy} disabled={loading} />
              <Button variant="outlined" color="primary" onClick={loadTrips} disabled={loading || !company}>
                โหลดใหม่
              </Button>
              {loaded && grid.total.of > 0 && (
                <div className={classes.progress}>
                  <Typography variant="body2">
                    <strong>{`ยืนยันแล้ว ${grid.total.done} / ${grid.total.of} เที่ยว`}</strong>
                  </Typography>
                  <div className={classes.bar}><div style={{ width: `${percent}%` }} /></div>
                </div>
              )}
            </Card>

            {notice && (
              <Box mt={2}><Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert></Box>
            )}
            {error && (
              <Box mt={2}><Alert severity="error">{error}</Alert></Box>
            )}

            <Card className={classes.sheet}>
              {loading && (
                <div className={classes.empty}><CircularProgress size={28} /></div>
              )}
              {!loading && loaded && (
                <>
                  <SheetHeader
                    company={loaded.company}
                    logoUrl={logoUrl}
                    title={SHEET_TITLE}
                    dateText={loaded.by === 'shift'
                      ? `${thaiLongDate(loaded.date)} (นับตามวันกะ)` : thaiLongDate(loaded.date)}
                  />
                  <div className={classes.tools}>
                    <div className={classes.legend}>
                      {CELL_STATES.map((state) => (
                        <span key={state}>
                          <i
                            className={classes.swatch}
                            style={{ background: STATE_COLORS[state].background }}
                          />
                          {STATE_LABELS[state]}
                        </span>
                      ))}
                      <span className={classes.muted}>
                        - = ไม่มีรอบ · ⚠ = มีคำเตือน · แตะช่องเพื่อดูรายละเอียด / จัดการ
                      </span>
                    </div>
                    <Button variant="outlined" size="small" onClick={exportPdf} disabled={!grid.rounds.length}>
                      ส่งออก PDF
                    </Button>
                    <Button
                      variant="outlined"
                      size="small"
                      onClick={exportExcel}
                      disabled={!grid.rounds.length || exporting}
                    >
                      {exporting ? 'กำลังสร้างไฟล์…' : 'ส่งออก Excel'}
                    </Button>
                  </div>
                  {grid.rounds.length === 0 ? (
                    <div className={classes.empty}>
                      <Typography className={classes.muted}>
                        {`ไม่มีรอบวิ่งของ ${loaded.company} วันที่ ${thaiDate(loaded.date)}`}
                      </Typography>
                    </div>
                  ) : (
                    <TableContainer>
                      <Table size="small" className={classes.table}>
                        <TableHead>
                          <TableRow>
                            <TableCell className={`${classes.first} ${classes.head}`}>รอบเวลา</TableCell>
                            {grid.buses.map((bus) => (
                              <TableCell key={bus.busNo} className={classes.head}>
                                {busLabel(bus)}
                                {bus.extra && (
                                  <span className={classes.sub}>{typedBusNo(bus)}</span>
                                )}
                                <span className={classes.sub}>{personShort(bus.driver) || '-'}</span>
                              </TableCell>
                            ))}
                            <TableCell className={classes.total}>ยืนยันแล้ว</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {grid.rounds.map((round) => (
                            <TableRow
                              key={round.key}
                              className={round.nextMorning ? classes.nightRow : undefined}
                            >
                              <TableCell
                                className={`${classes.first} ${round.nextMorning ? classes.nightLabel : ''}`}
                              >
                                {round.label}
                                {round.nextMorning && <small>{NIGHT_SHIFT.note}</small>}
                              </TableCell>
                              {grid.buses.map((bus) => gridCell(round, bus))}
                              <TableCell className={classes.total}>
                                {ratio(grid.rowTotal(round.key))}
                              </TableCell>
                            </TableRow>
                          ))}
                          <TableRow>
                            <TableCell className={`${classes.first} ${classes.total}`}>ยืนยันแล้ว</TableCell>
                            {grid.buses.map((bus) => {
                              const sum = grid.busTotal(bus.busNo);
                              return (
                                <TableCell
                                  key={bus.busNo}
                                  className={`${classes.total} ${sum.of && sum.done === sum.of ? classes.full : ''}`}
                                >
                                  {ratio(sum)}
                                </TableCell>
                              );
                            })}
                            <TableCell className={classes.total}>{ratio(grid.total)}</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                  <Box mt={1}>
                    <Typography className={classes.muted}>
                      ยืนยันแล้ว = คนขับสแกนบัตร หรือ OP ยืนยันแทน · เที่ยวที่ตัดไม่นับ
                      {' · ปลดล็อกได้ทุกรอบที่ “ไม่ได้สแกน” · ยืนยันแทน / ตัดเที่ยว ได้เฉพาะวันในรอบบิลปัจจุบัน'}
                    </Typography>
                  </Box>
                </>
              )}
              {!loading && !loaded && !error && (
                <div className={classes.empty}>
                  <Typography className={classes.muted}>เลือกบริษัท</Typography>
                </div>
              )}
            </Card>
          </>
        )}

        <TripPanel
          trip={selected}
          company={loaded ? loaded.company : company}
          allowed={{
            unlock: Boolean(selected && selected.canUnlock && allowedActions.unlock),
            confirm: Boolean(selected && selected.canConfirm && allowedActions.confirm),
            cut: Boolean(selected && selected.canCut && allowedActions.cut)
          }}
          busy={busy}
          error={actionError}
          signerName={(user && user.fullname) || ''}
          onClose={closePanel}
          onSubmit={submitAction}
        />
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
