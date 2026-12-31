import React, {
  useCallback, useEffect, useMemo, useRef, useState
} from 'react';
import PropTypes from 'prop-types';
import { Link as RouterLink, useHistory } from 'react-router-dom';
import {
  Box, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText,
  DialogTitle, InputAdornment, LinearProgress, ListSubheader, MenuItem, Paper, Tab, Table,
  TableBody, TableCell,
  TableContainer, TableHead, TableRow, Tabs,
  TextField, Tooltip, Typography, makeStyles, useMediaQuery, useTheme
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import DeleteOutlineIcon from '@material-ui/icons/DeleteOutline';
import EditOutlinedIcon from '@material-ui/icons/EditOutlined';
import PictureAsPdfOutlinedIcon from '@material-ui/icons/PictureAsPdfOutlined';
import LockOpenOutlinedIcon from '@material-ui/icons/LockOpenOutlined';
import LockOutlinedIcon from '@material-ui/icons/LockOutlined';
import HowToRegOutlinedIcon from '@material-ui/icons/HowToRegOutlined';
import NfcIcon from '@material-ui/icons/Nfc';
import RefreshIcon from '@material-ui/icons/Refresh';
import SearchOutlinedIcon from '@material-ui/icons/SearchOutlined';
import ShareOutlinedIcon from '@material-ui/icons/ShareOutlined';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import Label from 'src/components/Label';
import {
  checkinErrorMessage, deleteSession, getSession, markParticipant, scanCard, setSessionOpen
} from 'src/services/checkinService';
import useInspectionSession from 'src/views/vehicleInspection/useInspectionSession';
import { formatThaiInspectionDate } from 'src/views/vehicleInspection/vehicleInspectionDateUtils';
import SignDocumentDialog from 'src/views/vehicleInspection/SignDocumentDialog';
import {
  affiliationOf, describeAudience, factoryDisplayName, methodLabel, stampOf, timeOf
} from './checkinLabels';
import { checkinDocument, checkinPdfFileName, exportStamp } from './checkinPdf';
import ShareSessionDialog from './ShareSessionDialog';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    minHeight: '100%',
    padding: theme.spacing(3, 0),
    [theme.breakpoints.down('xs')]: { paddingTop: theme.spacing(2) }
  },
  pageHeader: { marginBottom: theme.spacing(2) },
  headerActions: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    // flex gap does not render in this app; use child margins
    '& > *': { margin: theme.spacing(0.5, 0, 0.5, 1) }
  },
  headerButton: {
    minHeight: 40,
    padding: theme.spacing(0, 2),
    borderRadius: theme.spacing(1),
    fontWeight: 600,
    whiteSpace: 'nowrap'
  },
  actionDivider: {
    width: 1,
    height: 28,
    backgroundColor: theme.palette.divider,
    [theme.breakpoints.down('xs')]: { display: 'none' }
  },
  deleteButton: {
    color: theme.palette.error.main,
    borderColor: theme.palette.error.light,
    '&:hover': { borderColor: theme.palette.error.main, backgroundColor: 'rgba(244, 67, 54, 0.06)' }
  },
  exportButton: {
    minHeight: 40, borderRadius: theme.spacing(1), fontWeight: 600, whiteSpace: 'nowrap'
  },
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
  scanNotice: { marginBottom: theme.spacing(2) },
  scanSteps: { margin: theme.spacing(0.5, 0, 0), paddingLeft: theme.spacing(2.5) },
  scanResult: { marginTop: theme.spacing(1.5), '& .MuiAlert-message': { fontSize: theme.typography.pxToRem(18) } },
  filters: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    padding: theme.spacing(1, 2, 0),
    '& > *': { margin: theme.spacing(0, 2, 1, 0) }
  },
  search: { minWidth: 240, flexGrow: 1 },
  factory: { minWidth: 260 },
  factoryMenu: { maxHeight: 340 },
  factorySearch: { backgroundColor: theme.palette.background.paper, padding: theme.spacing(1, 2) },
  mobileRow: {
    display: 'flex',
    alignItems: 'flex-start',
    padding: theme.spacing(1.5, 1.5, 1.5, 0.5),
    borderTop: `1px solid ${theme.palette.divider}`
  },
  mobileName: { fontWeight: 600, overflowWrap: 'anywhere' },
  mobileStamp: { color: theme.palette.success.dark, fontWeight: 500 },
  checkedRow: { backgroundColor: 'rgba(76, 175, 80, 0.08)' },
  lastRow: { backgroundColor: 'rgba(76, 175, 80, 0.28)', transition: 'background-color 0.6s' },
  state: { padding: theme.spacing(6, 2), textAlign: 'center' },
  danger: { color: theme.palette.error.main }
}));

const SCAN_KEYBOARD_HINT = 'แป้นพิมพ์เป็นภาษาไทยอยู่ กรุณาเปลี่ยนภาษาเป็นภาษาอังกฤษ (EN) แล้วแตะบัตรใหม่';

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
  const isMobile = useMediaQuery(useTheme().breakpoints.down('xs'));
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
  const [keyword, setKeyword] = useSessionState(`checkin.${sessionId}.keyword`, '');
  const [tab, setTab] = useSessionState(`checkin.${sessionId}.tab`, 'all');
  const [factoryFilter, setFactoryFilter] = useSessionState(`checkin.${sessionId}.factory`, 'ALL');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [documentData, setDocumentData] = useState(null);
  const [factorySearch, setFactorySearch] = useState('');
  const [sharing, setSharing] = useState(false);
  // the participant being ticked by hand, waiting for an optional remark
  const [remarkFor, setRemarkFor] = useState(null);
  const [remarkText, setRemarkText] = useState('');
  const scanInput = useRef(null);
  const rowRefs = useRef({});

  const load = useCallback(() => getSession(sessionId)
    .then((data) => { setSession(data); setLoadState('ready'); })
    .catch((error) => setLoadState(error.code === 'NOT_FOUND' ? 'not_found' : 'error')), [sessionId]);

  useEffect(() => { load(); }, [load]);

  // other people may be scanning the same round; an answer older than an own scan is dropped
  const changes = useRef(0);
  useEffect(() => () => { changes.current += 1; }, []);
  useAutoRefresh(() => {
    const before = changes.current;
    getSession(sessionId)
      .then((data) => { if (changes.current === before) setSession(data); })
      .catch(() => { /* the list on screen stays; the next round tries again */ });
  }, loadState === 'ready' && !busy && pendingIds.length === 0);

  // Replace one participant and recount, without reloading the whole list.
  const applyParticipant = (participant) => {
    changes.current += 1;
    setSession((current) => {
      const participants = current.participants
        .map((row) => (row.id === participant.id ? participant : row));
      const checked = participants.filter((row) => row.checkedInAt).length;
      return { ...current, participants, checked };
    });
  };

  useEffect(() => {
    const row = lastId && rowRefs.current[lastId];
    if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [lastId]);

  const handleScan = async (event) => {
    event.preventDefault();
    const tag = scanValue.trim();
    setScanValue('');
    if (!tag) return;
    // a Thai keyboard layout turns the reader's digits into Thai characters
    if (/[^\x20-\x7E]/.test(tag)) {
      setScanAlert({ severity: 'error', text: SCAN_KEYBOARD_HINT });
      if (scanInput.current) scanInput.current.focus();
      return;
    }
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

  const handleMark = async (participant, remark = null) => {
    setPendingIds((ids) => ids.concat(participant.id));
    setActionError('');
    try {
      const checked = !participant.checkedInAt;
      applyParticipant(await markParticipant(participant.id, checked, csrfToken, remark));
    } catch (error) {
      setActionError(checkinErrorMessage(error));
    } finally {
      setPendingIds((ids) => ids.filter((id) => id !== participant.id));
    }
  };

  const handleStatus = async () => {
    setBusy(true);
    setActionError('');
    changes.current += 1;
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
      if (!row.customerCode) return;
      const { customerCode, factoryName, factoryFullName } = row;
      names[customerCode] = factoryDisplayName(customerCode, factoryName, factoryFullName);
    });
    return Object.keys(names).map((code) => ({ code, label: names[code] }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [session]);
  const factoryTerm = factorySearch.trim().toLowerCase();
  const shownFactories = factories.filter((factory) => !factoryTerm
    || `${factory.code} ${factory.label}`.toLowerCase().includes(factoryTerm));

  const visibleRows = useMemo(() => {
    if (!session) return [];
    const term = keyword.trim().toLowerCase();
    return session.participants.filter((row) => (tab === 'all' || (tab === 'checked') === Boolean(row.checkedInAt))
      && (factoryFilter === 'ALL' || row.customerCode === factoryFilter)
      && (!term || `${row.employeeCode || ''} ${row.fullName}`.toLowerCase().includes(term)));
  }, [session, keyword, tab, factoryFilter]);

  // The document lists exactly the rows the filters show, frozen when the window opens.
  const openDocument = () => {
    const factory = factories.find((item) => item.code === factoryFilter);
    const filterText = [
      { all: 'ทั้งหมด', unchecked: 'ยังไม่เช็ค', checked: 'เช็คแล้ว' }[tab],
      factory ? `บริษัท ${factory.label}` : '',
      keyword.trim() ? `ค้นหา "${keyword.trim()}"` : ''
    ].filter(Boolean).join(' · ');
    setDocumentData({
      // the checked count only adds something when both groups are listed
      session, rows: visibleRows, filterText, showCheckedCount: tab === 'all', exportedAt: exportStamp()
    });
  };

  if (loadState !== 'ready') {
    return (
      <Page className={classes.root} title="เช็คชื่อเข้าร่วมกิจกรรม">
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
  // Creator, or Admin/AdminHR on each other's rounds; the backend enforces the same rule.
  const { canEdit } = session;
  // scan and tick: editors and users the round is shared with (older backends send canEdit only)
  const canCheck = session.canCheck === undefined ? canEdit : session.canCheck;
  const sharedWith = session.sharedWith || [];
  const percent = session.total ? Math.round((session.checked / session.total) * 100) : 0;

  const rowClassOf = (row) => {
    if (row.id === lastId) return classes.lastRow;
    return row.checkedInAt ? classes.checkedRow : '';
  };
  const renderCheckbox = (row) => (
    <Checkbox
      color="primary"
      checked={Boolean(row.checkedInAt)}
      disabled={!canCheck || !isOpen || pendingIds.includes(row.id)}
      onChange={() => {
        if (row.checkedInAt) { handleMark(row); return; }
        setRemarkText('');
        setRemarkFor(row);
      }}
      inputProps={{ 'aria-label': `เช็คชื่อ ${row.fullName}` }}
    />
  );
  // Phones get one block per person; the eight table columns do not fit.
  const renderMobileList = () => (
    <Box>
      {visibleRows.map((row) => (
        <div
          key={row.id}
          className={`${classes.mobileRow} ${rowClassOf(row)}`}
          ref={(element) => { rowRefs.current[row.id] = element; }}
        >
          {renderCheckbox(row)}
          <Box flexGrow={1} minWidth={0} pt={0.75}>
            <Typography variant="body1" className={classes.mobileName}>{row.fullName}</Typography>
            <Typography variant="body2" color="textSecondary">
              {[row.employeeCode, row.position, row.department].filter(Boolean).join(' · ')}
            </Typography>
            <Typography variant="body2" color="textSecondary">{affiliationOf(row)}</Typography>
            {row.checkedInAt && (
              <Typography variant="body2" className={classes.mobileStamp}>
                {[stampOf(row.checkedInAt), row.checkMethod && methodLabel(row)].filter(Boolean).join(' · ')}
              </Typography>
            )}
          </Box>
        </div>
      ))}
      {!visibleRows.length && <Box className={classes.state}>ไม่พบรายชื่อตามตัวกรอง</Box>}
    </Box>
  );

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
              <Button
                className={classes.headerButton}
                variant="outlined"
                component={RouterLink}
                to="/app/checkin"
                startIcon={<ArrowBackIcon />}
              >
                ทุกรอบ
              </Button>
              <Tooltip title="โหลดรายชื่อใหม่ (เมื่อมีหลายเครื่องสแกนพร้อมกัน)">
                <Button className={classes.headerButton} variant="outlined" onClick={load} startIcon={<RefreshIcon />}>
                  รีเฟรช
                </Button>
              </Tooltip>
              {canEdit && (
                <>
                  <span className={classes.actionDivider} />
                  <Button
                    className={classes.headerButton}
                    variant="outlined"
                    color="primary"
                    component={RouterLink}
                    to={`/app/checkin?edit=${session.id}`}
                    startIcon={<EditOutlinedIcon />}
                  >
                    แก้ไข
                  </Button>
                  <Button
                    className={classes.headerButton}
                    variant="outlined"
                    color="primary"
                    onClick={() => setSharing(true)}
                    startIcon={<ShareOutlinedIcon />}
                  >
                    {sharedWith.length ? `แชร์รอบ (${sharedWith.length})` : 'แชร์รอบ'}
                  </Button>
                  <Button
                    className={classes.headerButton}
                    variant="contained"
                    color="primary"
                    disableElevation
                    onClick={handleStatus}
                    disabled={busy}
                    startIcon={isOpen ? <LockOutlinedIcon /> : <LockOpenOutlinedIcon />}
                  >
                    {isOpen ? 'ปิดรอบ' : 'เปิดรอบอีกครั้ง'}
                  </Button>
                  <Button
                    className={`${classes.headerButton} ${classes.deleteButton}`}
                    variant="outlined"
                    onClick={() => setConfirmDelete(true)}
                    disabled={busy}
                    startIcon={<DeleteOutlineIcon />}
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
          {sharedWith.length > 0 && (
            <Box mt={1}>
              <Typography variant="body2" color="textSecondary">
                {`แชร์ให้เช็คชื่อได้: ${sharedWith.map((user) => user.name).join(', ')}`}
              </Typography>
            </Box>
          )}
        </Paper>

        {!canCheck && (
          <Box mb={2}>
            <Alert severity="info">
              {`ดูได้อย่างเดียว: เฉพาะผู้สร้างรอบ (${session.createdByName}) และคนที่ได้รับแชร์ที่เช็คชื่อรอบนี้ได้`}
            </Alert>
          </Box>
        )}
        {canCheck && !canEdit && (
          <Box mb={2}>
            <Alert severity="info">
              {`${session.createdByName} แชร์รอบนี้ให้คุณ: สแกนบัตรและติ๊กชื่อได้ ส่วนปิดหรือลบรอบเป็นของผู้สร้างรอบ`}
            </Alert>
          </Box>
        )}
        {canCheck && isOpen && (
          <Paper className={`${classes.scanPanel} ${scanFocused ? classes.scanReady : ''}`}>
            <Alert severity="warning" className={classes.scanNotice}>
              <strong>ก่อนเริ่มเช็ค</strong>
              <ol className={classes.scanSteps}>
                <li>เสียบเครื่องอ่านบัตร RFID READER เข้ากับคอมพิวเตอร์ก่อนใช้งาน</li>
                <li>เปลี่ยนภาษาแป้นพิมพ์เป็นภาษาอังกฤษ (EN)</li>
                <li>คลิกที่ช่องด้านล่าง แล้วให้พนักงานแตะบัตร</li>
              </ol>
            </Alert>
            <form onSubmit={handleScan} autoComplete="off">
              <TextField
                className={classes.scanInput}
                inputRef={scanInput}
                fullWidth
                autoFocus
                variant="outlined"
                label={scanFocused ? 'พร้อมสแกน: แตะบัตร RFID ที่เครื่องอ่าน' : 'คลิกที่ช่องนี้ก่อนสแกนบัตร'}
                helperText="เครื่องอ่านบัตรต้องเสียบอยู่ และแป้นพิมพ์ต้องเป็นภาษาอังกฤษ (EN)"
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
        )}
        {canCheck && !isOpen && (
          <Box mb={2}>
            <Alert severity="info">
              {canEdit
                ? 'รอบนี้ปิดแล้ว ดูผลได้อย่างเดียว กดปุ่ม เปิดรอบอีกครั้ง เพื่อเช็คชื่อต่อ'
                : 'รอบนี้ปิดแล้ว ดูผลได้อย่างเดียว ผู้สร้างรอบต้องเปิดรอบก่อนจึงจะเช็คชื่อต่อได้'}
            </Alert>
          </Box>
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
            <Button
              className={classes.exportButton}
              variant="outlined"
              color="primary"
              startIcon={<PictureAsPdfOutlinedIcon />}
              onClick={openDocument}
              disabled={!visibleRows.length}
            >
              ส่งออก PDF
            </Button>
            {factories.length > 1 && (
              <TextField
                className={classes.factory}
                select
                size="small"
                variant="outlined"
                label="สังกัด"
                value={factoryFilter}
                onChange={(event) => setFactoryFilter(event.target.value)}
                SelectProps={{
                  MenuProps: {
                    PaperProps: { className: classes.factoryMenu },
                    autoFocus: false,
                    onExited: () => setFactorySearch('')
                  }
                }}
              >
                <ListSubheader
                  className={classes.factorySearch}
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
                      startAdornment: <InputAdornment position="start"><SearchOutlinedIcon fontSize="small" color="action" /></InputAdornment>
                    }}
                  />
                </ListSubheader>
                <MenuItem value="ALL">ทุกบริษัท</MenuItem>
                {shownFactories.length === 0 && <MenuItem disabled>ไม่พบบริษัทที่ค้นหา</MenuItem>}
                {shownFactories.map((factory) => (
                  <MenuItem key={factory.code} value={factory.code}>{factory.label}</MenuItem>
                ))}
              </TextField>
            )}
          </Box>
          {isMobile ? renderMobileList() : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell padding="checkbox">เช็ค</TableCell>
                    <TableCell>รหัส</TableCell>
                    <TableCell>ชื่อ - นามสกุล</TableCell>
                    <TableCell>แผนก</TableCell>
                    <TableCell>ตำแหน่ง</TableCell>
                    <TableCell>สังกัด</TableCell>
                    <TableCell>เวลาที่เช็ค</TableCell>
                    <TableCell>วิธีเช็ค</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {visibleRows.map((row) => (
                    <TableRow
                      key={row.id}
                      className={rowClassOf(row)}
                      ref={(element) => { rowRefs.current[row.id] = element; }}
                    >
                      <TableCell padding="checkbox">{renderCheckbox(row)}</TableCell>
                      <TableCell>{row.employeeCode || '-'}</TableCell>
                      <TableCell>{row.fullName}</TableCell>
                      <TableCell>{row.department || '-'}</TableCell>
                      <TableCell>{row.position || '-'}</TableCell>
                      <TableCell>{affiliationOf(row)}</TableCell>
                      <TableCell>{stampOf(row.checkedInAt)}</TableCell>
                      <TableCell>
                        {row.checkMethod && (
                          <Tooltip title={row.checkedByName ? `บันทึกโดย ${row.checkedByName}` : ''}>
                            <span>{methodLabel(row)}</span>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {!visibleRows.length && (
                    <TableRow><TableCell colSpan={8} align="center">ไม่พบรายชื่อตามตัวกรอง</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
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
      <Dialog open={Boolean(remarkFor)} onClose={() => setRemarkFor(null)} fullWidth maxWidth="xs">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const participant = remarkFor;
            setRemarkFor(null);
            handleMark(participant, remarkText.trim() || null);
          }}
        >
          <DialogTitle>{remarkFor ? `เช็คชื่อ ${remarkFor.fullName}` : ''}</DialogTitle>
          <DialogContent>
            <TextField
              fullWidth
              autoFocus
              variant="outlined"
              label="หมายเหตุ (ไม่บังคับ)"
              placeholder="เช่น ลืมบัตร"
              inputProps={{ maxLength: 255, 'aria-label': 'หมายเหตุการเช็คชื่อ' }}
              value={remarkText}
              onChange={(event) => setRemarkText(event.target.value)}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setRemarkFor(null)}>ยกเลิก</Button>
            <Button type="submit" color="primary" variant="contained" disableElevation>เช็คชื่อ</Button>
          </DialogActions>
        </form>
      </Dialog>
      {sharing && (
        <ShareSessionDialog
          session={session}
          csrfToken={csrfToken}
          onClose={() => setSharing(false)}
          onShared={(shares) => {
            setSession((current) => ({ ...current, sharedWith: shares }));
            setSharing(false);
          }}
        />
      )}
      {documentData && (
        <SignDocumentDialog
          form={checkinDocument(session)}
          data={documentData}
          fileName={checkinPdfFileName(session)}
          onClose={() => setDocumentData(null)}
        />
      )}
    </Page>
  );
}

CheckinSessionView.propTypes = {
  match: PropTypes.shape({ params: PropTypes.shape({ sessionId: PropTypes.string }) }).isRequired
};

export default CheckinSessionView;
