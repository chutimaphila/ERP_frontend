import React, {
  useCallback, useEffect, useRef, useState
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
import HeaderActions from 'src/components/shared/HeaderActions';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { localMsalAuthEnabled, productionErpAuthEnabled } from 'src/auth/developmentAuth';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';
import { canConfirmTrips, canReadTrips } from 'src/utils/permissions';
import { fetchTripCompanies } from 'src/services/tripService';
import {
  createExtraLink, driverMessage, extraLinkErrorCode, fetchExtraVehicles, revokeExtraLink,
  showExtraLink
} from 'src/services/extraLinkService';
import { extraLabel, vehicleName } from 'src/utils/extraVehicle';
import {
  bangkokToday, thaiDate, thaiDateTime
} from '../TripManagementView/tripRows';
import { shiftDate } from '../TripManagementView/dayGrid';
import SlipDialog from './SlipDialog';
import DriverPicker from './DriverPicker';
import ExtraDriversDialog from './ExtraDriversDialog';
import {
  LINK_STATE_COLORS, errorText, linkStateText, roundsText, routesText
} from './extraRows';

const nameOf = (vehicle) => vehicleName({ ...vehicle, extraVehicle: true });

// links can be made ahead for the days the queue system already planned
const DAYS_AHEAD = 7;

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
    '& > *': { margin: theme.spacing(0, 3, 1, 0) },
    marginTop: theme.spacing(2)
  },
  factory: { minWidth: 220 },
  factorySearchHeader: { paddingTop: theme.spacing(1), paddingBottom: theme.spacing(1) },
  dateBar: { display: 'flex', alignItems: 'center' },
  summary: { marginLeft: 'auto !important', color: theme.palette.text.secondary },
  sheet: { marginTop: theme.spacing(2), padding: theme.spacing(2) },
  table: {
    '& th, & td': { border: '1px solid #D9E4EB', padding: theme.spacing(0.75, 1), fontSize: 13 },
    '& th': { backgroundColor: '#F4F7F9', fontWeight: 600, color: theme.palette.primary.main }
  },
  tag: {
    display: 'inline-block',
    padding: '1px 10px',
    borderRadius: 999,
    background: '#7C3AED',
    color: '#FFFFFF',
    fontWeight: 700,
    fontSize: 12
  },
  state: {
    display: 'inline-block', padding: '2px 10px', borderRadius: 999, fontWeight: 600, fontSize: 12
  },
  sub: { display: 'block', color: theme.palette.text.secondary, fontSize: 12 },
  actions: {
    whiteSpace: 'nowrap',
    '& > *': { margin: theme.spacing(0.25) }
  },
  slipMake: { background: '#15803D', color: '#FFFFFF', '&:hover': { background: '#166534' } },
  make: { background: '#7C3AED', color: '#FFFFFF', '&:hover': { background: '#6D28D9' } },
  center: { textAlign: 'center' },
  empty: { padding: theme.spacing(4), textAlign: 'center' },
  muted: { color: theme.palette.text.secondary, fontSize: 13 },
  code: {
    border: '2px dashed #7C3AED',
    borderRadius: 10,
    background: '#FAF5FF',
    color: '#4C1D95',
    textAlign: 'center',
    fontSize: 40,
    fontWeight: 800,
    letterSpacing: 12,
    padding: theme.spacing(1),
    margin: theme.spacing(1, 0, 2)
  },
  message: {
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-all',
    background: '#F0FDF4',
    border: '1px solid #BBF7D0',
    borderRadius: 8,
    padding: theme.spacing(1.5),
    fontSize: 14
  }
}));

function useCsrfToken() {
  const localProfile = useLocalAccountProfile();
  const erpAuth = useStandaloneErpAuth();
  let currentUser = null;
  if (productionErpAuthEnabled) currentUser = erpAuth.user;
  else if (localMsalAuthEnabled) currentUser = localProfile.profile;
  return currentUser && typeof currentUser.csrfToken === 'string' ? currentUser.csrfToken : null;
}

/**
 * "ลิงก์รถเสริม" (OPERATION CONTROL, 2026-12-22): the day's extra vehicles (รถเสริม) the queue
 * system planned; OP makes a link + 3-digit code for each and sends both to its outside driver,
 * who confirms every round from the link. One vehicle, one day, one link; a new link cancels the
 * old one.
 */
function ExtraLinkView({ module }) {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const { user, profileReady } = useNavigationProfile();
  const csrfToken = useCsrfToken();
  const canRead = profileReady && canReadTrips(user);
  const canMake = profileReady && canConfirmTrips(user) && csrfToken !== null;

  const [companies, setCompanies] = useState([]);
  const [company, setCompany] = useSessionState('extra-link.company', '');
  const [factorySearch, setFactorySearch] = useState('');
  const filteredCompanies = companies.filter((name) => (
    name.toLocaleLowerCase().includes(factorySearch.trim().toLocaleLowerCase())
  ));
  const [date, setDate] = useSessionState('extra-link.date', bangkokToday());
  const [today, setToday] = useState(bangkokToday());
  const [vehicles, setVehicles] = useState([]);
  const [loaded, setLoaded] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  // { mode: 'create' | 'result' | 'revoke', vehicle, answer? }
  const [dialog, setDialog] = useState(null);
  const [slipFor, setSlipFor] = useState(null); // the vehicle whose payment slip is open
  const [driversOpen, setDriversOpen] = useState(false); // "คนขับที่เคยวิ่ง"
  const [driverName, setDriverName] = useState('');
  const [plate, setPlate] = useState('');
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const [copied, setCopied] = useState(false);
  const lastDay = shiftDate(today, DAYS_AHEAD);

  useEffect(() => {
    if (!canRead) return;
    fetchTripCompanies()
      .then((list) => {
        if (!isMountedRef.current) return;
        setCompanies(list);
        setCompany((current) => current || list[0] || '');
      })
      .catch((err) => {
        if (isMountedRef.current) setError(errorText(extraLinkErrorCode(err)));
      });
  }, [canRead, isMountedRef]);

  const latestLoad = useRef(0);
  /** quiet = by itself: what is on screen stays, also when it fails */
  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!canRead || !company || !date) return;
    latestLoad.current += 1;
    const mine = latestLoad.current;
    const isLatest = () => isMountedRef.current && mine === latestLoad.current;
    if (!quiet) setLoading(true);
    setError('');
    try {
      const result = await fetchExtraVehicles({ company, date });
      if (!isLatest()) return;
      setVehicles(result.vehicles);
      setLoaded({ company, date: result.date || date });
      if (result.today) setToday(result.today);
    } catch (err) {
      if (isLatest()) {
        if (!quiet) {
          setVehicles([]);
          setLoaded(null);
        }
        setError(errorText(extraLinkErrorCode(err)));
      }
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [canRead, company, date, isMountedRef]);

  useEffect(() => {
    load();
  }, [load]);
  useAutoRefresh(() => load({ quiet: true }), !loading && !busy);

  const openCreate = (vehicle) => {
    setDriverName(vehicle.link && vehicle.link.driverName ? vehicle.link.driverName : '');
    setPlate(vehicle.link && vehicle.link.plate ? vehicle.link.plate : '');
    setDialogError('');
    setCopied(false);
    setDialog({ mode: 'create', vehicle });
  };

  const closeDialog = () => {
    if (!busy) setDialog(null);
  };

  const run = async (work) => {
    setBusy(true);
    setDialogError('');
    try {
      await work();
    } catch (err) {
      if (isMountedRef.current) setDialogError(errorText(extraLinkErrorCode(err), err.message));
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };

  const submitCreate = () => run(async () => {
    const answer = await createExtraLink({
      company: loaded.company, date: loaded.date, busNo: dialog.vehicle.busNo, driverName, plate
    }, csrfToken);
    if (!isMountedRef.current) return;
    setCopied(false);
    setDialog({ mode: 'result', vehicle: dialog.vehicle, answer });
    load();
  });

  const openShow = (vehicle) => {
    setDialogError('');
    setCopied(false);
    setDialog({ mode: 'result', vehicle, answer: null });
    run(async () => {
      const answer = await showExtraLink(vehicle.link.id, csrfToken);
      if (isMountedRef.current) setDialog({ mode: 'result', vehicle, answer });
    });
  };

  const submitRevoke = () => run(async () => {
    await revokeExtraLink(dialog.vehicle.link.id, csrfToken);
    if (!isMountedRef.current) return;
    setDialog(null);
    setNotice(`ยกเลิกลิงก์ของ${nameOf(dialog.vehicle)} แล้ว · ลิงก์และรหัสเดิมใช้ไม่ได้ทันที`);
    load();
  });

  const message = dialog && dialog.answer ? driverMessage(dialog.answer, thaiDate(dialog.answer.link.date)) : '';

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message);
      if (isMountedRef.current) setCopied(true);
    } catch (err) {
      if (isMountedRef.current) setDialogError('คัดลอกไม่สำเร็จ ลองเลือกข้อความแล้วคัดลอกเอง');
    }
  };

  const confirmed = vehicles.reduce((sum, vehicle) => sum + vehicle.confirmed, 0);
  const total = vehicles.reduce((sum, vehicle) => sum + vehicle.total, 0);

  const linkCell = (vehicle) => {
    const { link } = vehicle;
    if (!link) {
      return <span className={classes.state} style={LINK_STATE_COLORS.none}>ยังไม่สร้าง</span>;
    }
    return (
      <>
        <span className={classes.state} style={LINK_STATE_COLORS[link.state]}>
          {linkStateText(link)}
        </span>
        {link.signed && (
          <span className={classes.sub}>
            <span role="img" aria-label="ลายเซ็น">✍️</span>
            {' เซ็นจบงานแล้ว'}
          </span>
        )}
        <span className={classes.sub}>{`สร้างโดย ${link.createdBy || '-'}`}</span>
      </>
    );
  };

  // ใบส่งบัญชี (2026-12-28): where to pay the outside driver, printed for accounting
  const slipCell = (vehicle) => {
    const { slip } = vehicle;
    if (!slip && vehicle.confirmed === 0) {
      return <span className={classes.muted}>ยังไม่มีเที่ยวที่ยืนยัน</span>;
    }
    if (!slip) {
      return canMake ? (
        <Button variant="contained" size="small" className={classes.slipMake} onClick={() => setSlipFor(vehicle)}>
          {`ทำใบ ${vehicle.confirmed} เที่ยว`}
        </Button>
      ) : <span className={classes.muted}>ยังไม่ทำใบ</span>;
    }
    return (
      <>
        <span className={classes.state} style={{ background: '#DCFCE7', color: '#166534' }}>
          {`✓ ทำใบแล้ว ${slip.tripCount} เที่ยว`}
        </span>
        {canMake && (
          <Button variant="outlined" size="small" color="primary" style={{ marginLeft: 6 }} onClick={() => setSlipFor(vehicle)}>
            เปิดใบ
          </Button>
        )}
        <span className={classes.sub}>{`${thaiDateTime(slip.at)} · ${slip.by || '-'}`}</span>
        {slip.tripCount !== vehicle.confirmed && (
          <span className={classes.sub} style={{ color: '#B45309', fontWeight: 700 }}>
            {`⚠ ตอนนี้ยืนยันแล้ว ${vehicle.confirmed} เที่ยว`}
          </span>
        )}
      </>
    );
  };

  const actionCell = (vehicle) => {
    if (!canMake) return <span className={classes.muted}>ดูได้อย่างเดียว</span>;
    const { link } = vehicle;
    const live = link && (link.state === 'active' || link.state === 'locked');
    if (!live) {
      return (
        <Button
          variant="contained"
          size="small"
          className={classes.make}
          onClick={() => openCreate(vehicle)}
        >
          สร้างลิงก์
        </Button>
      );
    }
    return (
      <>
        {link.state === 'active' && (
          <Button variant="outlined" size="small" color="primary" onClick={() => openShow(vehicle)}>ดูรหัส</Button>
        )}
        <Button variant="outlined" size="small" onClick={() => openCreate(vehicle)}>สร้างใหม่</Button>
        <Button
          variant="outlined"
          size="small"
          style={{ color: '#B91C1C', borderColor: '#FCA5A5' }}
          onClick={() => {
            setDialogError('');
            setDialog({ mode: 'revoke', vehicle });
          }}
        >
          ยกเลิก
        </Button>
      </>
    );
  };

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title={module.title}
          description="สร้างลิงก์ใบงานให้คนขับรถเสริม และติดตามการยืนยันเที่ยวของแต่ละคัน"
          action={canRead && (
            <HeaderActions onReload={load} loading={loading} reloadDisabled={!company} />
          )}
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
                  inputProps={{ max: lastDay }}
                />
                <IconButton
                  size="small"
                  aria-label="วันถัดไป"
                  disabled={date >= lastDay}
                  onClick={() => setDate(shiftDate(date, 1))}
                >
                  <ChevronRightIcon />
                </IconButton>
              </div>
              {canMake && (
                <Button variant="outlined" onClick={() => setDriversOpen(true)}>
                  <span role="img" aria-label="คนขับ">👥</span>
                  &nbsp;คนขับที่เคยวิ่ง
                </Button>
              )}
              {loaded && vehicles.length > 0 && (
                <Typography variant="body2" className={classes.summary}>
                  {`รถเสริมวันนี้ ${vehicles.length} คัน · ยืนยันแล้ว ${confirmed} / ${total} เที่ยว`}
                </Typography>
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
              {!loading && loaded && vehicles.length === 0 && (
                <div className={classes.empty}>
                  <Typography className={classes.muted}>
                    {`ไม่มีรถเสริมในแผนของ ${loaded.company} วันที่ ${thaiDate(loaded.date)}`}
                  </Typography>
                </div>
              )}
              {!loading && loaded && vehicles.length > 0 && (
                <TableContainer>
                  <Table size="small" className={classes.table}>
                    <TableHead>
                      <TableRow>
                        <TableCell>รถ (จากระบบจองรถ)</TableCell>
                        <TableCell>รอบวันนี้</TableCell>
                        <TableCell>สายวิ่ง</TableCell>
                        <TableCell className={classes.center}>ผู้โดยสาร</TableCell>
                        <TableCell>คนขับพิเศษ</TableCell>
                        <TableCell className={classes.center}>ลิงก์</TableCell>
                        <TableCell className={classes.center}>ยืนยันแล้ว</TableCell>
                        <TableCell />
                        <TableCell>ใบส่งบัญชี</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {vehicles.map((vehicle) => (
                        <TableRow key={vehicle.busNo}>
                          <TableCell>
                            <span className={classes.tag}>{extraLabel(vehicle.extraNo)}</span>
                            <span className={classes.sub}>{vehicle.busNo}</span>
                          </TableCell>
                          <TableCell>{roundsText(vehicle.rounds)}</TableCell>
                          <TableCell>{routesText(vehicle.rounds)}</TableCell>
                          <TableCell className={classes.center}>{vehicle.passengerCount}</TableCell>
                          <TableCell>
                            {vehicle.link && vehicle.link.driverName ? vehicle.link.driverName : '-'}
                            {vehicle.link && vehicle.link.plate && (
                              <span className={classes.sub}>{vehicle.link.plate}</span>
                            )}
                          </TableCell>
                          <TableCell className={classes.center}>{linkCell(vehicle)}</TableCell>
                          <TableCell className={classes.center}>
                            <strong>{`${vehicle.confirmed} / ${vehicle.total}`}</strong>
                          </TableCell>
                          <TableCell className={classes.actions}>{actionCell(vehicle)}</TableCell>
                          <TableCell>{slipCell(vehicle)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <Box mt={1}>
                    <Typography className={classes.muted}>
                      {'รถเสริม = เบอร์รถหรือทะเบียนในระบบจองรถที่ไม่ตรงกับรถของคนขับเรา หรือ Bus Master เขียนว่า "รถเสริม"'
                        + ' · แต่ละคันมีเลขของตัวเอง ตรงกันในจัดการเที่ยววิ่ง / สรุปเที่ยววิ่ง · 1 คัน 1 วัน = 1 ลิงก์ + 1 รหัส'}
                    </Typography>
                  </Box>
                </TableContainer>
              )}
            </Card>
          </>
        )}

        {slipFor && loaded && (
          <SlipDialog
            vehicle={vehicles.find((vehicle) => vehicle.busNo === slipFor.busNo) || slipFor}
            company={loaded.company}
            date={loaded.date}
            csrfToken={csrfToken}
            onClose={() => setSlipFor(null)}
            onSaved={load}
          />
        )}

        <ExtraDriversDialog
          open={driversOpen}
          csrfToken={csrfToken}
          onClose={() => setDriversOpen(false)}
        />

        <Dialog open={Boolean(dialog)} onClose={closeDialog} fullWidth maxWidth="sm">
          {dialog && dialog.mode === 'create' && (
            <>
              <DialogTitle>
                {`สร้างลิงก์${nameOf(dialog.vehicle)} · ${loaded ? loaded.company : ''} · ${thaiDate(loaded ? loaded.date : '')}`}
              </DialogTitle>
              <DialogContent>
                {dialog.vehicle.link && (
                  <Box mb={2}>
                    <Alert severity="warning">ลิงก์และรหัสเดิมของคันนี้จะใช้ไม่ได้ทันที</Alert>
                  </Box>
                )}
                <Typography className={classes.muted}>
                  {`รอบ: ${roundsText(dialog.vehicle.rounds)} · ชื่อและทะเบียนไม่บังคับ (ให้ OP รู้ว่าใครขับ)`}
                </Typography>
                <Box mt={2}>
                  <DriverPicker
                    disabled={busy}
                    onPick={(driver) => {
                      setDriverName(driver.name);
                      setPlate(driver.plate || '');
                    }}
                  />
                </Box>
                <Box display="flex" mt={2}>
                  <Box flex={1} mr={2}>
                    <TextField
                      label="ชื่อคนขับพิเศษ"
                      variant="outlined"
                      size="small"
                      fullWidth
                      value={driverName}
                      onChange={(event) => setDriverName(event.target.value)}
                      inputProps={{ maxLength: 200, 'aria-label': 'ชื่อคนขับพิเศษ' }}
                    />
                  </Box>
                  <Box flex={1}>
                    <TextField
                      label="ทะเบียนรถ"
                      variant="outlined"
                      size="small"
                      fullWidth
                      value={plate}
                      onChange={(event) => setPlate(event.target.value)}
                      inputProps={{ maxLength: 30, 'aria-label': 'ทะเบียนรถ' }}
                    />
                  </Box>
                </Box>
                {dialogError && <Box mt={2}><Alert severity="error">{dialogError}</Alert></Box>}
              </DialogContent>
              <DialogActions>
                <Button onClick={closeDialog} disabled={busy}>ยกเลิก</Button>
                <Button variant="contained" className={classes.make} onClick={submitCreate} disabled={busy}>
                  {busy ? 'กำลังสร้าง…' : 'สร้างลิงก์ + รหัส'}
                </Button>
              </DialogActions>
            </>
          )}

          {dialog && dialog.mode === 'result' && (
            <>
              <DialogTitle>{`ลิงก์${nameOf(dialog.vehicle)}`}</DialogTitle>
              <DialogContent>
                {!dialog.answer && !dialogError && (
                  <div className={classes.empty}><CircularProgress size={28} /></div>
                )}
                {dialog.answer && (
                  <>
                    <Typography className={classes.muted}>{`รหัสสำหรับคนขับ (${dialog.answer.code.length} หลัก)`}</Typography>
                    <div className={classes.code}>{dialog.answer.code}</div>
                    <Typography className={classes.muted}>
                      ข้อความสำหรับส่ง (คัดลอกแล้ววางใน LINE / SMS)
                    </Typography>
                    <div className={classes.message}>{message}</div>
                    <Box mt={1}>
                      <Typography className={classes.muted}>
                        {`ใช้ได้ถึง ${thaiDateTime(dialog.answer.link.validUntil)} น. · กรอกรหัสผิด 5 ครั้ง ลิงก์จะล็อก ต้องสร้างใหม่`}
                      </Typography>
                    </Box>
                  </>
                )}
                {dialogError && <Box mt={2}><Alert severity="error">{dialogError}</Alert></Box>}
              </DialogContent>
              <DialogActions>
                {dialog.answer && (
                  <Button variant="contained" className={classes.make} onClick={copyMessage}>
                    {copied ? '✓ คัดลอกแล้ว' : 'คัดลอกข้อความ'}
                  </Button>
                )}
                <Button onClick={closeDialog} disabled={busy}>ปิด</Button>
              </DialogActions>
            </>
          )}

          {dialog && dialog.mode === 'revoke' && (
            <>
              <DialogTitle>{`ยกเลิกลิงก์ของ${nameOf(dialog.vehicle)}?`}</DialogTitle>
              <DialogContent>
                <Typography>
                  ลิงก์และรหัสจะใช้ไม่ได้ทันที เที่ยวที่คนขับยืนยันไปแล้วยังนับเหมือนเดิม
                </Typography>
                {dialogError && <Box mt={2}><Alert severity="error">{dialogError}</Alert></Box>}
              </DialogContent>
              <DialogActions>
                <Button onClick={closeDialog} disabled={busy}>ไม่ยกเลิก</Button>
                <Button variant="contained" style={{ background: '#B91C1C', color: '#FFFFFF' }} onClick={submitRevoke} disabled={busy}>
                  {busy ? 'กำลังยกเลิก…' : 'ยกเลิกลิงก์'}
                </Button>
              </DialogActions>
            </>
          )}
        </Dialog>
      </Container>
    </Page>
  );
}

ExtraLinkView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired
  }).isRequired
};

export default ExtraLinkView;
