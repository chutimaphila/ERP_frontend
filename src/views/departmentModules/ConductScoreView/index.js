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
  InputAdornment,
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
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { localMsalAuthEnabled, productionErpAuthEnabled } from 'src/auth/developmentAuth';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';
import { canReadConduct, canWriteConduct } from 'src/utils/permissions';
import {
  cancelConduct, conductErrorCode, conductErrorMessage, fetchConductDrivers, fetchConductFactories,
  fetchConductHistory, newRequestId, recordConduct
} from 'src/services/conductService';
import { bangkokToday, thaiDate } from '../TripManagementView/tripRows';
import {
  FILTERS, FULL_SCORE, LOW_SCORE, changeText, filterDrivers, scoreColor, summaryOf
} from './conductRows';
import ConductDialog from './ConductDialog';
import HistoryPanel from './HistoryPanel';

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
  intro: { color: theme.palette.text.secondary, fontSize: 13, marginTop: theme.spacing(0.5) },
  cards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gridGap: theme.spacing(2),
    marginTop: theme.spacing(2)
  },
  stat: {
    padding: theme.spacing(2, 2.5),
    '& b': { fontSize: 28, marginRight: theme.spacing(0.75) }
  },
  filters: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    padding: theme.spacing(2, 3),
    marginTop: theme.spacing(2),
    '& > *': { margin: theme.spacing(0, 2, 1, 0) }
  },
  factory: { minWidth: 220 },
  search: { minWidth: 240 },
  chips: { marginLeft: 'auto !important', '& > button': { marginLeft: theme.spacing(1) } },
  chip: {
    border: '1px solid #CBD5E1', borderRadius: 999, padding: theme.spacing(0.5, 1.5), background: '#fff', cursor: 'pointer'
  },
  chipOn: { background: theme.palette.primary.main, borderColor: theme.palette.primary.main, color: '#fff' },
  table: { marginTop: theme.spacing(2) },
  bar: {
    display: 'inline-block',
    width: 110,
    height: 8,
    borderRadius: 9,
    background: '#E5E7EB',
    overflow: 'hidden',
    verticalAlign: 'middle',
    marginRight: theme.spacing(1.5),
    '& > span': { display: 'block', height: '100%' }
  },
  tag: {
    display: 'inline-block', borderRadius: 999, padding: '1px 8px', fontSize: 12, marginRight: 4, whiteSpace: 'nowrap'
  },
  actions: { whiteSpace: 'nowrap', '& > button': { marginLeft: theme.spacing(0.75) } },
  muted: { color: theme.palette.text.secondary, fontSize: 13 },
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

/**
 * "คะแนนความประพฤติ" (2026-12-18): a factory's drivers with their behaviour score
 * (out of 100, the driver sees the same number). OP takes some off for an incident or
 * gives some back; the driver sees the date, the change and the reason in the K-PATT
 * Driver app, never who recorded it. History per driver, with cancel for an entry
 * recorded by mistake.
 */
function ConductScoreView({ module }) {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const { user, profileReady } = useNavigationProfile();
  const csrfToken = useCsrfToken();
  const canRead = profileReady && canReadConduct(user);
  const canWrite = canRead && canWriteConduct(user) && csrfToken !== null;

  const [factories, setFactories] = useState([]);
  const [today, setToday] = useState(bangkokToday());
  const [company, setCompany] = useSessionState('conduct.company', '');
  const [drivers, setDrivers] = useState([]);
  const [loadedCompany, setLoadedCompany] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useSessionState('conduct.search', '');
  const [filter, setFilter] = useSessionState('conduct.filter', 'all');

  const [dialog, setDialog] = useState(null); // { driver, kind }
  const requestIdRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const [historyOf, setHistoryOf] = useState(null);
  const [history, setHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  useEffect(() => {
    if (!canRead) return;
    fetchConductFactories()
      .then((result) => {
        if (!isMountedRef.current) return;
        setFactories(result.factories);
        if (result.today) setToday(result.today);
        setCompany((current) => current || (result.factories[0] ? result.factories[0].company : ''));
      })
      .catch((err) => {
        if (isMountedRef.current) setError(conductErrorMessage(conductErrorCode(err)));
      });
  }, [canRead, isMountedRef]);

  const latestLoad = useRef(0);
  /** quiet = by itself: what is on screen stays, also when it fails */
  const loadDrivers = useCallback(async ({ quiet = false } = {}) => {
    if (!canRead || !company) return;
    latestLoad.current += 1;
    const mine = latestLoad.current;
    const isLatest = () => isMountedRef.current && mine === latestLoad.current;
    if (!quiet) setLoading(true);
    setError('');
    try {
      const list = await fetchConductDrivers(company);
      if (!isLatest()) return;
      setDrivers(list);
      setLoadedCompany(company);
    } catch (err) {
      if (isLatest()) {
        if (!quiet) {
          setDrivers([]);
          setLoadedCompany(null);
        }
        setError(conductErrorMessage(conductErrorCode(err)));
      }
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [canRead, company, isMountedRef]);

  useEffect(() => {
    loadDrivers();
  }, [loadDrivers]);
  useAutoRefresh(() => loadDrivers({ quiet: true }), !loading && !busy);

  const loadHistory = useCallback(async (driver) => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const result = await fetchConductHistory(driver.employeeCode);
      if (isMountedRef.current) setHistory(result);
    } catch (err) {
      if (isMountedRef.current) {
        setHistory(null);
        setHistoryError(conductErrorMessage(conductErrorCode(err)));
      }
    } finally {
      if (isMountedRef.current) setHistoryLoading(false);
    }
  }, [isMountedRef]);

  const openHistory = (driver) => {
    setHistoryOf(driver);
    setHistory(null);
    loadHistory(driver);
  };

  const openDialog = (driver, kind) => {
    requestIdRef.current = newRequestId();
    setActionError('');
    setDialog({ driver, kind });
  };

  const submitEntry = async ({
    kind, score, reason, date
  }) => {
    if (!dialog || !canWrite) return;
    const { driver } = dialog;
    setBusy(true);
    setActionError('');
    try {
      const result = await recordConduct({
        employeeCode: driver.employeeCode,
        kind,
        score,
        reason,
        date,
        requestId: requestIdRef.current
      }, csrfToken);
      if (!isMountedRef.current) return;
      setDialog(null);
      setNotice(`${kind === 'add' ? 'เพิ่ม' : 'หัก'}คะแนน ${driver.name} (${driver.employeeCode}) ${changeText(kind, score)} แล้ว`
        + ` · คะแนนตอนนี้ ${result.score} / ${FULL_SCORE}${result.duplicate ? ' (รายการนี้บันทึกไว้แล้ว)' : ''}`);
      loadDrivers();
      if (historyOf && historyOf.employeeCode === driver.employeeCode) loadHistory(driver);
    } catch (err) {
      if (isMountedRef.current) {
        setActionError(conductErrorMessage(conductErrorCode(err), err.message));
      }
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };

  const cancelEntry = async (entry) => {
    if (!historyOf || !canWrite) return;
    const driver = historyOf;
    setBusy(true);
    setHistoryError('');
    try {
      const result = await cancelConduct(
        { employeeCode: driver.employeeCode, ref: entry.ref },
        csrfToken
      );
      if (!isMountedRef.current) return;
      setNotice(`ยกเลิกรายการของ ${driver.name} แล้ว · คะแนนตอนนี้ ${result.score} / ${FULL_SCORE}`);
      loadDrivers();
      loadHistory(driver);
    } catch (err) {
      if (isMountedRef.current) {
        setHistoryError(conductErrorMessage(conductErrorCode(err), err.message));
      }
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };

  const summary = useMemo(() => summaryOf(drivers), [drivers]);
  const shown = useMemo(
    () => filterDrivers(drivers, { filter, search }),
    [drivers, filter, search]
  );

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title={module.title}
        />
        <Typography className={classes.intro}>
          {'ทุกคนเริ่มที่ 100 คะแนน · '}
          {'คนขับเห็นคะแนนเดียวกันนี้และเหตุผลในแอป K-PATT Driver '}
          {'(ไม่เห็นชื่อผู้บันทึก) · เพิ่มคืนได้ไม่เกิน 100'}
        </Typography>

        {profileReady && !canRead && (
          <Box mt={2}>
            <Alert severity="warning">บัญชีนี้ไม่มีสิทธิ์ใช้งานเมนูนี้ (ต้องมีสิทธิ์ conduct.read)</Alert>
          </Box>
        )}

        {canRead && (
          <>
            {loadedCompany && (
              <div className={classes.cards}>
                <Card className={classes.stat}>
                  <Typography className={classes.muted}>{`คนขับทั้งหมด (${loadedCompany})`}</Typography>
                  <b>{summary.total}</b>
                  คน
                </Card>
                <Card className={classes.stat}>
                  <Typography className={classes.muted}>คะแนนเต็ม 100</Typography>
                  <b style={{ color: '#16A34A' }}>{summary.full}</b>
                  คน
                </Card>
                <Card className={classes.stat}>
                  <Typography className={classes.muted}>ถูกหักคะแนน (ยังไม่เต็ม)</Typography>
                  <b style={{ color: '#D97706' }}>{summary.deducted}</b>
                  คน
                </Card>
                <Card className={classes.stat}>
                  <Typography className={classes.muted}>{`ต่ำกว่า ${LOW_SCORE} คะแนน`}</Typography>
                  <b style={{ color: '#DC2626' }}>{summary.low}</b>
                  คน
                </Card>
              </div>
            )}

            <Card className={classes.filters}>
              <TextField
                select
                label="บริษัท"
                variant="outlined"
                size="small"
                className={classes.factory}
                value={factories.some((row) => row.company === company) ? company : ''}
                onChange={(event) => setCompany(event.target.value)}
                SelectProps={{ MenuProps: { PaperProps: { style: { maxHeight: 340 } } } }}
              >
                {factories.length === 0 && <MenuItem value="" disabled>ไม่มีบริษัทที่ดูแล</MenuItem>}
                {factories.map((row) => (
                  <MenuItem key={row.company} value={row.company}>{`${row.company} (${row.drivers} คน)`}</MenuItem>
                ))}
              </TextField>
              <TextField
                variant="outlined"
                size="small"
                className={classes.search}
                placeholder="ค้นหารหัส / ชื่อ"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start"><SearchIcon fontSize="small" color="action" /></InputAdornment>
                  )
                }}
              />
              <Button variant="outlined" color="primary" onClick={loadDrivers} disabled={loading || !company}>
                โหลดใหม่
              </Button>
              <div className={classes.chips}>
                {FILTERS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`${classes.chip} ${filter === item.key ? classes.chipOn : ''}`}
                    onClick={() => setFilter(item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </Card>

            {notice && <Box mt={2}><Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert></Box>}
            {error && <Box mt={2}><Alert severity="error">{error}</Alert></Box>}

            <Card className={classes.table}>
              {loading && <div className={classes.empty}><CircularProgress size={28} /></div>}
              {!loading && loadedCompany && shown.length === 0 && (
                <div className={classes.empty}>
                  <Typography className={classes.muted}>
                    {drivers.length === 0 ? `ไม่พบพนักงานขับรถของ ${loadedCompany} ใน ERP` : 'ไม่มีคนขับตามที่ค้นหา'}
                  </Typography>
                </div>
              )}
              {!loading && shown.length > 0 && (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>รหัส</TableCell>
                        <TableCell>ชื่อ - สกุล</TableCell>
                        <TableCell>คะแนน</TableCell>
                        <TableCell>หัก / เพิ่ม</TableCell>
                        <TableCell>ล่าสุด</TableCell>
                        <TableCell align="right" />
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {shown.map((driver) => (
                        <TableRow key={driver.employeeCode} hover data-testid="driver-row">
                          <TableCell><strong>{driver.employeeCode}</strong></TableCell>
                          <TableCell>{driver.name}</TableCell>
                          <TableCell style={{ whiteSpace: 'nowrap' }}>
                            <span className={classes.bar}>
                              <span
                                style={{
                                  width: `${(driver.score / FULL_SCORE) * 100}%`,
                                  background: scoreColor(driver.score)
                                }}
                              />
                            </span>
                            <strong style={{ color: scoreColor(driver.score) }}>
                              {driver.score}
                            </strong>
                          </TableCell>
                          <TableCell>
                            {driver.deducted === 0 && driver.added === 0 && '-'}
                            {driver.deducted > 0 && (
                              <span className={classes.tag} style={{ background: '#FEE2E2', color: '#DC2626' }}>
                                {`หัก ${driver.deducted}`}
                              </span>
                            )}
                            {driver.added > 0 && (
                              <span className={classes.tag} style={{ background: '#DCFCE7', color: '#16A34A' }}>
                                {`เพิ่ม ${driver.added}`}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className={classes.muted}>{driver.lastDate ? thaiDate(driver.lastDate) : '-'}</TableCell>
                          <TableCell align="right" className={classes.actions}>
                            <Button size="small" variant="outlined" color="primary" onClick={() => openHistory(driver)}>
                              ประวัติ
                            </Button>
                            {canWrite && (
                              <>
                                <Button
                                  size="small"
                                  variant="contained"
                                  style={{ background: '#DC2626', color: '#fff' }}
                                  onClick={() => openDialog(driver, 'deduct')}
                                >
                                  หัก
                                </Button>
                                <Button
                                  size="small"
                                  variant="contained"
                                  style={driver.score >= FULL_SCORE ? null : { background: '#16A34A', color: '#fff' }}
                                  disabled={driver.score >= FULL_SCORE}
                                  onClick={() => openDialog(driver, 'add')}
                                >
                                  เพิ่ม
                                </Button>
                              </>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
              {!loading && loadedCompany && (
                <Box p={1.5}>
                  <Typography className={classes.muted}>
                    {`เรียงจากคะแนนน้อยไปมาก · แสดง ${shown.length} จาก ${drivers.length} คน`
                      + ' · รายชื่อจาก ERP (พนักงานขับรถที่ยังไม่ลาออก ตามลูกค้าของพนักงาน)'}
                  </Typography>
                </Box>
              )}
            </Card>
          </>
        )}

        <ConductDialog
          open={Boolean(dialog)}
          driver={dialog ? dialog.driver : null}
          initialKind={dialog ? dialog.kind : 'deduct'}
          today={today}
          busy={busy}
          error={actionError}
          onClose={() => { if (!busy) setDialog(null); }}
          onSubmit={submitEntry}
        />
        <HistoryPanel
          driver={historyOf}
          history={history}
          loading={historyLoading}
          error={historyError}
          canCancel={canWrite}
          busy={busy}
          onCancel={cancelEntry}
          onClose={() => { if (!busy) setHistoryOf(null); }}
        />
      </Container>
    </Page>
  );
}

ConductScoreView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired
  }).isRequired
};

export default ConductScoreView;
