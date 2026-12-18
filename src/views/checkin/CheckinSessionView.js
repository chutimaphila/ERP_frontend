import React, {
  useCallback, useEffect, useMemo, useRef, useState
} from 'react';
import PropTypes from 'prop-types';
import { Link as RouterLink, useHistory } from 'react-router-dom';
import {
  Box, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText,
  DialogTitle, LinearProgress, MenuItem, Paper, Tab, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Tabs,
  TextField, Tooltip, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import HowToRegOutlinedIcon from '@material-ui/icons/HowToRegOutlined';
import NfcIcon from '@material-ui/icons/Nfc';
import RefreshIcon from '@material-ui/icons/Refresh';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import Label from 'src/components/Label';
import {
  checkinErrorMessage, deleteSession, getSession, markParticipant, scanCard, setSessionOpen
} from 'src/services/checkinService';
import useInspectionSession from 'src/views/vehicleInspection/useInspectionSession';
import { formatThaiInspectionDate } from 'src/views/vehicleInspection/vehicleInspectionDateUtils';
import { describeAudience, timeOf } from './checkinLabels';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    minHeight: '100%',
    padding: theme.spacing(3, 0),
    [theme.breakpoints.down('xs')]: { paddingTop: theme.spacing(2) }
  },
  pageHeader: { marginBottom: theme.spacing(2) },
  headerActions: { '& > *': { marginLeft: theme.spacing(1) } },
  panel: {
    padding: theme.spacing(2),
    marginBottom: theme.spacing(2),
    borderRadius: theme.spacing(1.5)
  },
  summaryRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    '& > *': { margin: theme.spacing(0, 3, 1, 0) }
  },
  bigCount: { fontWeight: 700 },
  progress: { height: 10, borderRadius: 5 },
  scanPanel: {
    padding: theme.spacing(2),
    marginBottom: theme.spacing(2),
    borderRadius: theme.spacing(1.5),
    border: `2px dashed ${theme.palette.divider}`
  },
  scanReady: { borderColor: theme.palette.success.main, borderStyle: 'solid' },
  scanInput: { '& input': { fontSize: theme.typography.pxToRem(22), letterSpacing: 2 } },
  scanIcon: { marginRight: theme.spacing(1) },
  scanResult: { marginTop: theme.spacing(1.5), '& .MuiAlert-message': { fontSize: theme.typography.pxToRem(18) } },
  filters: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    padding: theme.spacing(1, 2, 0),
    '& > *': { margin: theme.spacing(0, 2, 1, 0) }
  },
  search: { minWidth: 240, flexGrow: 1 },
  factory: { minWidth: 200 },
  checkedRow: { backgroundColor: 'rgba(76, 175, 80, 0.08)' },
  lastRow: { backgroundColor: 'rgba(76, 175, 80, 0.28)', transition: 'background-color 0.6s' },
  state: { padding: theme.spacing(6, 2), textAlign: 'center' },
  danger: { color: theme.palette.error.main }
}));

const RESULT_ALERTS = {
  checked: (scan) => ({ severity: 'success', text: `✓ ${scan.participant.fullName} เช็คชื่อแล้ว ${timeOf(scan.participant.checkedInAt)}` }),
  already: (scan) => ({ severity: 'info', text: `${scan.participant.fullName} เช็คชื่อไปแล้วเมื่อ ${timeOf(scan.participant.checkedInAt)}` }),
  not_in_list: (scan) => ({ severity: 'warning', text: `${scan.name} ไม่อยู่ในรายชื่อรอบนี้` }),
  unknown: () => ({ severity: 'error', text: 'ไม่พบบัตรนี้ในข้อมูลพนักงาน (หรือพนักงานลาออกแล้ว)' }),
  ambiguous: () => ({ severity: 'error', text: 'บัตรนี้ผูกกับพนักงานหลายคนในรายชื่อ กรุณาแจ้ง HR ตรวจข้อมูล RFID' })
};

function CheckinSessionView({ match }) {
  const classes = useStyles();
  const history = useHistory();
  const sessionId = Number(match.params.sessionId);
  const { csrfToken } = useInspectionSession();
  const [session, setSession] = useState(null);
  const [loadState, setLoadState] = useState('loading');
  const [scanValue, setScanValue] = useState('');
  const [scanFocused, setScanFocused] = useState(false);
  const [scanAlert, setScanAlert] = useState(null);
  const [lastId, setLastId] = useState(null);
  const [pendingIds, setPendingIds] = useState([]);
  const [actionError, setActionError] = useState('');
  const [keyword, setKeyword] = useState('');
  const [tab, setTab] = useState('all');
  const [factoryFilter, setFactoryFilter] = useState('ALL');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const scanInput = useRef(null);
  const rowRefs = useRef({});

  const load = useCallback(() => getSession(sessionId)
    .then((data) => { setSession(data); setLoadState('ready'); })
    .catch((error) => setLoadState(error.code === 'NOT_FOUND' ? 'not_found' : 'error')), [sessionId]);

  useEffect(() => { load(); }, [load]);

  // Replace one participant and recount, without reloading the whole list.
  const applyParticipant = (participant) => setSession((current) => {
    const participants = current.participants
      .map((row) => (row.id === participant.id ? participant : row));
    const checked = participants.filter((row) => row.checkedInAt).length;
    return { ...current, participants, checked };
  });

  useEffect(() => {
    const row = lastId && rowRefs.current[lastId];
    if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [lastId]);

  const handleScan = async (event) => {
    event.preventDefault();
    const tag = scanValue.trim();
    setScanValue('');
    if (!tag) return;
    try {
      const scan = await scanCard(sessionId, tag, csrfToken);
      const build = RESULT_ALERTS[scan.result];
      setScanAlert(build ? build(scan) : { severity: 'error', text: 'ผลการสแกนไม่ถูกต้อง' });
      if (scan.participant) {
        applyParticipant(scan.participant);
        setLastId(scan.participant.id);
      }
    } catch (error) {
      setScanAlert({
        severity: 'error',
        text: error.code === 'INVALID_REQUEST' ? 'อ่านเลขบัตรไม่ได้ ลองแตะบัตรใหม่' : checkinErrorMessage(error)
      });
    } finally {
      if (scanInput.current) scanInput.current.focus();
    }
  };

  const handleMark = async (participant) => {
    setPendingIds((ids) => ids.concat(participant.id));
    setActionError('');
    try {
      applyParticipant(await markParticipant(participant.id, !participant.checkedInAt, csrfToken));
    } catch (error) {
      setActionError(checkinErrorMessage(error));
    } finally {
      setPendingIds((ids) => ids.filter((id) => id !== participant.id));
    }
  };

  const handleStatus = async () => {
    setBusy(true);
    setActionError('');
    try {
      await setSessionOpen(sessionId, session.status !== 'open', csrfToken);
      await load();
    } catch (error) {
      setActionError(checkinErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteSession(sessionId, csrfToken);
      history.push('/app/checkin');
    } catch (error) {
      setActionError(checkinErrorMessage(error));
      setConfirmDelete(false);
      setBusy(false);
    }
  };

  const factories = useMemo(() => {
    const names = {};
    (session ? session.participants : []).forEach((row) => {
      if (row.customerCode) names[row.customerCode] = row.factoryName;
    });
    return Object.keys(names).sort().map((code) => ({ code, name: names[code] }));
  }, [session]);

  const visibleRows = useMemo(() => {
    if (!session) return [];
    const term = keyword.trim().toLowerCase();
    return session.participants.filter((row) => (tab === 'all' || (tab === 'checked') === Boolean(row.checkedInAt))
      && (factoryFilter === 'ALL' || row.customerCode === factoryFilter)
      && (!term || `${row.employeeCode || ''} ${row.fullName}`.toLowerCase().includes(term)));
  }, [session, keyword, tab, factoryFilter]);

  if (loadState !== 'ready') {
    return (
      <Page className={classes.root} title="เช็คชื่อพนักงาน">
        <Box px={{ xs: 2, sm: 3 }} className={classes.state}>
          {loadState === 'loading' && <CircularProgress />}
          {loadState === 'not_found' && <Alert severity="warning">ไม่พบรอบเช็คชื่อนี้ (อาจถูกลบแล้ว)</Alert>}
          {loadState === 'error' && <Alert severity="error">โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่</Alert>}
          <Box mt={2}><Button component={RouterLink} to="/app/checkin" startIcon={<ArrowBackIcon />}>กลับไปหน้ารอบเช็คชื่อ</Button></Box>
        </Box>
      </Page>
    );
  }

  const isOpen = session.status === 'open';
  const percent = session.total ? Math.round((session.checked / session.total) * 100) : 0;

  return (
    <Page className={classes.root} title={session.title}>
      <Box px={{ xs: 2, sm: 3 }}>
        <SectionHeader
          className={classes.pageHeader}
          eyebrow="CHECK-IN / ROUND"
          title={session.title}
          description={`${formatThaiInspectionDate(session.sessionDate)} · ${describeAudience(session)}${session.location ? ` · ${session.location}` : ''}`}
          icon={<HowToRegOutlinedIcon />}
          actions={(
            <Box className={classes.headerActions}>
              <Button component={RouterLink} to="/app/checkin" startIcon={<ArrowBackIcon />}>ทุกรอบ</Button>
              <Tooltip title="โหลดรายชื่อใหม่ (เมื่อมีหลายเครื่องสแกนพร้อมกัน)">
                <Button onClick={load} startIcon={<RefreshIcon />}>รีเฟรช</Button>
              </Tooltip>
              {session.createdByMe && (
                <>
                  <Button variant="outlined" onClick={handleStatus} disabled={busy}>
                    {isOpen ? 'ปิดรอบ' : 'เปิดรอบอีกครั้ง'}
                  </Button>
                  <Button
                    className={classes.danger}
                    onClick={() => setConfirmDelete(true)}
                    disabled={busy}
                  >
                    ลบรอบ
                  </Button>
                </>
              )}
            </Box>
          )}
        />

        <Paper className={classes.panel}>
          <Box className={classes.summaryRow}>
            <Label color={isOpen ? 'success' : 'secondary'}>{isOpen ? 'เปิดเช็คชื่อ' : 'ปิดแล้ว'}</Label>
            <Typography variant="h3" className={classes.bigCount}>{`${session.checked} / ${session.total}`}</Typography>
            <Typography color="textSecondary">{`เช็คแล้ว ${percent}% · ยังไม่เช็ค ${session.total - session.checked} คน`}</Typography>
            <Typography variant="body2" color="textSecondary">{`สร้างโดย ${session.createdByName}`}</Typography>
          </Box>
          <LinearProgress className={classes.progress} variant="determinate" value={percent} />
          {session.remarks && <Box mt={1}><Typography variant="body2" color="textSecondary">{`หมายเหตุ: ${session.remarks}`}</Typography></Box>}
        </Paper>

        {isOpen ? (
          <Paper className={`${classes.scanPanel} ${scanFocused ? classes.scanReady : ''}`}>
            <form onSubmit={handleScan} autoComplete="off">
              <TextField
                className={classes.scanInput}
                inputRef={scanInput}
                fullWidth
                autoFocus
                variant="outlined"
                label={scanFocused ? 'พร้อมสแกน: แตะบัตร RFID ที่เครื่องอ่าน' : 'คลิกที่ช่องนี้ก่อนแตะบัตร'}
                value={scanValue}
                onChange={(event) => setScanValue(event.target.value)}
                onFocus={() => setScanFocused(true)}
                onBlur={() => setScanFocused(false)}
                InputProps={{
                  startAdornment: <NfcIcon className={classes.scanIcon} color={scanFocused ? 'primary' : 'disabled'} />,
                  inputProps: { maxLength: 80, 'aria-label': 'เลขบัตร RFID' }
                }}
              />
            </form>
            {scanAlert && (
              <Alert className={classes.scanResult} severity={scanAlert.severity}>
                {scanAlert.text}
              </Alert>
            )}
          </Paper>
        ) : (
          <Box mb={2}><Alert severity="info">รอบนี้ปิดแล้ว ดูผลได้อย่างเดียว ผู้สร้างรอบสามารถเปิดรอบอีกครั้งได้</Alert></Box>
        )}

        {actionError && <Box mb={2}><Alert severity="error" onClose={() => setActionError('')}>{actionError}</Alert></Box>}

        <Paper className={classes.panel} style={{ padding: 0 }}>
          <Tabs value={tab} onChange={(event, value) => setTab(value)} indicatorColor="primary" textColor="primary">
            <Tab value="all" label={`ทั้งหมด (${session.total})`} />
            <Tab value="unchecked" label={`ยังไม่เช็ค (${session.total - session.checked})`} />
            <Tab value="checked" label={`เช็คแล้ว (${session.checked})`} />
          </Tabs>
          <Box className={classes.filters}>
            <TextField className={classes.search} size="small" variant="outlined" label="ค้นหารหัส / ชื่อ" value={keyword} onChange={(event) => setKeyword(event.target.value)} />
            {factories.length > 1 && (
              <TextField className={classes.factory} select size="small" variant="outlined" label="โรงงาน" value={factoryFilter} onChange={(event) => setFactoryFilter(event.target.value)}>
                <MenuItem value="ALL">ทุกโรงงาน</MenuItem>
                {factories.map((factory) => (
                  <MenuItem key={factory.code} value={factory.code}>{`${factory.code} ${factory.name || ''}`}</MenuItem>
                ))}
              </TextField>
            )}
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox">เช็ค</TableCell>
                  <TableCell>รหัส</TableCell>
                  <TableCell>ชื่อ - นามสกุล</TableCell>
                  <TableCell>ตำแหน่ง</TableCell>
                  <TableCell>โรงงาน</TableCell>
                  <TableCell>เวลา</TableCell>
                  <TableCell>วิธี</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visibleRows.map((row) => {
                  let rowClass = '';
                  if (row.id === lastId) rowClass = classes.lastRow;
                  else if (row.checkedInAt) rowClass = classes.checkedRow;
                  return (
                    <TableRow
                      key={row.id}
                      className={rowClass}
                      ref={(element) => { rowRefs.current[row.id] = element; }}
                    >
                      <TableCell padding="checkbox">
                        <Checkbox
                          color="primary"
                          checked={Boolean(row.checkedInAt)}
                          disabled={!isOpen || pendingIds.includes(row.id)}
                          onChange={() => handleMark(row)}
                          inputProps={{ 'aria-label': `เช็คชื่อ ${row.fullName}` }}
                        />
                      </TableCell>
                      <TableCell>{row.employeeCode || '-'}</TableCell>
                      <TableCell>{row.fullName}</TableCell>
                      <TableCell>{row.position || '-'}</TableCell>
                      <TableCell>{row.customerCode ? `${row.customerCode} ${row.factoryName || ''}` : '-'}</TableCell>
                      <TableCell>{row.checkedInAt ? timeOf(row.checkedInAt) : '-'}</TableCell>
                      <TableCell>
                        {row.checkMethod && (
                          <Tooltip title={row.checkedByName ? `บันทึกโดย ${row.checkedByName}` : ''}>
                            <span>{row.checkMethod === 'rfid' ? 'RFID' : 'ติ๊กเอง'}</span>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {!visibleRows.length && (
                  <TableRow><TableCell colSpan={7} align="center">ไม่พบรายชื่อตามตัวกรอง</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Box>

      <Dialog open={confirmDelete} onClose={() => !busy && setConfirmDelete(false)}>
        <DialogTitle>ลบรอบเช็คชื่อ?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {`ลบ "${session.title}" และผลการเช็คชื่อทั้งหมด ${session.checked} รายการ ลบแล้วกู้คืนไม่ได้`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)} disabled={busy}>ยกเลิก</Button>
          <Button onClick={handleDelete} disabled={busy} className={classes.danger}>ลบรอบ</Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}

CheckinSessionView.propTypes = {
  match: PropTypes.shape({ params: PropTypes.shape({ sessionId: PropTypes.string }) }).isRequired
};

export default CheckinSessionView;
