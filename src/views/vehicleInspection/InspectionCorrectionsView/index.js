import React, {
  useCallback, useEffect, useMemo, useRef, useState
} from 'react';
import { useHistory, useParams } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import {
  Box, Button, Card, Chip, CircularProgress, Container, Grid, InputAdornment, MenuItem,
  Tab, Tabs, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import BuildOutlinedIcon from '@material-ui/icons/BuildOutlined';
import DoneAllIcon from '@material-ui/icons/DoneAll';
import ErrorOutlineIcon from '@material-ui/icons/ErrorOutline';
import ScheduleIcon from '@material-ui/icons/Schedule';
import SearchIcon from '@material-ui/icons/Search';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { ReportColumnDialog } from 'src/components/ExportReportModal';
import { searchInspections } from 'src/services/vehicleInspectionRecordService';
import { downloadWorkbook, workbookBlob } from 'src/utils/xlsxExport';
import { listInspectionRounds } from '../inspectionRoundService';
import { formatThaiInspectionDate, getBangkokDateString } from '../vehicleInspectionDateUtils';
import {
  buildCorrectionSheets, findingsList
} from '../correctionSheet';
import SignDocumentDialog from '../SignDocumentDialog';
import {
  companyLabel, companyOptions, exportTable, inCompany
} from '../historyUtils';
import usePageStyles from '../pageStyles';
import {
  CORRECTION_EXPORT_COLUMNS, CORRECTION_TABS, correctionExportRows, correctionState,
  correctionStateLabel
} from '../correctionUtils';
import CorrectionDialog from '../CorrectionDialog';
import ExportScopeDialog from '../ExportScopeDialog';
import useInspectionSession from '../useInspectionSession';

const tabColors = (color, tint) => ({
  color,
  '&.Mui-selected': { backgroundColor: tint, borderColor: color }
});

const TAB_ICONS = { overdue: ErrorOutlineIcon, waiting: ScheduleIcon, fixed: DoneAllIcon };

// red = overdue, yellow = waiting, green = fixed, on the tab, the card edge and the chip
const useStyles = makeStyles((theme) => ({
  tabs: { marginBottom: theme.spacing(2) },
  // same look as the result tiles of the inspection history page
  tab: {
    minWidth: 0,
    padding: theme.spacing(1.25, 1.5),
    border: '1px solid transparent',
    borderRadius: 12,
    opacity: 1,
    backgroundColor: theme.palette.background.paper,
    boxShadow: '0 1px 2px rgba(16, 24, 40, 0.08)',
    '& + &': { marginLeft: theme.spacing(1) }
  },
  tabContent: { width: '100%', textAlign: 'left' },
  tabTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  tabCount: { fontSize: 24, fontWeight: 700, lineHeight: 1.1 },
  tabLabel: {
    display: 'block', fontSize: 12, fontWeight: 600, marginTop: theme.spacing(0.5)
  },
  overdueTab: tabColors('#c62828', '#ffebee'),
  waitingTab: tabColors('#a16207', '#fff8e1'),
  fixedTab: tabColors('#2e7d32', '#e8f5e9'),
  overdueCard: { borderLeftColor: '#c62828' },
  waitingCard: { borderLeftColor: '#fbc02d' },
  fixedCard: { borderLeftColor: '#2e7d32' },
  overdueChip: { backgroundColor: '#ffcdd2', color: '#b71c1c' },
  waitingChip: { backgroundColor: '#fff3cd', color: '#7a5200' },
  fixedChip: { backgroundColor: '#c8e6c9', color: '#1b5e20' },
  overdueText: { color: '#b71c1c' }
}));

const EXPORT_GROUPS = ['ข้อมูลรถ', 'รายการแก้ไข', 'การแก้ไข'];

/**
 * "รายการแก้ไข": vehicles of a round that needed correction, by tab (overdue / waiting / fixed).
 * /corrections/:inspectionId opens the re-check window of that vehicle (from the notification
 * calendar). Exports: the findings list to Excel (the tab as filtered, or the whole round) and the
 * F-MA-008 sheets of one factory or all of them.
 */
function InspectionCorrectionsView() {
  const classes = useStyles();
  const page = usePageStyles();
  const history = useHistory();
  const { inspectionId } = useParams();
  const snackbar = useSnackbar();
  const { canWrite } = useInspectionSession();
  const today = getBangkokDateString();
  const [rounds, setRounds] = useState(null);
  const [chosenRound, setRoundId] = useSessionState('corrections.round', '');
  const newestId = rounds && rounds.length > 0 ? String(rounds[0].id) : '';
  const roundId = (rounds || []).some((item) => String(item.id) === chosenRound)
    ? chosenRound : newestId;
  const [entries, setEntries] = useState(null);
  const [tab, setTab] = useSessionState('corrections.tab', 'waiting');
  const [filters, setFilters] = useSessionState('corrections.filters', { customerCode: '', query: '' });
  const [error, setError] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [signing, setSigning] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    listInspectionRounds()
      .then((rows) => {
        setRounds([...rows].reverse());
      })
      .catch(() => { setRounds([]); setError('โหลดรอบการตรวจไม่สำเร็จ'); });
  }, []);

  useEffect(() => {
    if (!roundId) return undefined;
    let active = true;
    setEntries(null);
    setError('');
    // every entry of the round: first inspections for the list, corrections for the export
    searchInspections({ roundId: Number(roundId), findings: true })
      .then((rows) => { if (active) setEntries(rows); })
      .catch(() => { if (active) { setEntries([]); setError('โหลดรายการแก้ไขไม่สำเร็จ กรุณาลองใหม่'); } });
    return () => { active = false; };
  }, [roundId, reload]);

  const shownEntries = useRef(null);
  shownEntries.current = entries;
  useEffect(() => () => { shownEntries.current = undefined; }, []);
  useAutoRefresh(() => {
    const before = entries;
    searchInspections({ roundId: Number(roundId), findings: true })
      .then((rows) => {
        // another round or a save meanwhile
        if (shownEntries.current !== before) return;
        setError('');
        setEntries(rows);
      })
      .catch(() => { if (shownEntries.current === before) setError('โหลดรายการแก้ไขไม่สำเร็จ กรุณาลองใหม่'); });
  }, Boolean(entries) && Boolean(roundId));

  const round = rounds && rounds.find((item) => String(item.id) === roundId);
  const firsts = useMemo(
    () => (entries || []).filter((entry) => entry.parentId === null),
    [entries]
  );
  const factories = useMemo(() => companyOptions(firsts), [firsts]);
  const query = filters.query.trim().toLowerCase();
  const matches = (entry) => inCompany(entry, filters.customerCode)
    && (!query || `${entry.registrationPlate} ${entry.vehicleCode || ''}`.toLowerCase().includes(query));
  const allCorrections = firsts.filter((entry) => entry.status === 'PENDING_CORRECTION')
    .map((entry) => ({ entry, state: correctionState(entry, today) }));
  const corrections = allCorrections.filter(({ entry }) => matches(entry));
  const counts = CORRECTION_TABS.reduce((all, item) => ({
    ...all, [item.value]: corrections.filter(({ state }) => state.state === item.value).length
  }), {});
  const inTab = (list, value) => list.filter(({ state }) => state.state === value)
    .sort((a, b) => String(a.state.dueDate || a.state.fixedOn)
      .localeCompare(String(b.state.dueDate || b.state.fixedOn)));
  const shown = inTab(corrections, tab);

  const openPdf = ({ code, vehicleGroup }) => {
    const data = buildCorrectionSheets(
      firsts.filter((entry) => inCompany(entry, code)), round, vehicleGroup
    );
    const factory = code ? `_${factories.find((item) => item.code === code).shortName}` : '';
    setPdfOpen(false);
    setSigning({ data, fileName: `F-MA-008_${round.year}_ครั้งที่${round.roundNumber}${factory}.pdf` });
  };
  const exportList = async ({ scope, columns }) => {
    const chosen = scope === 'ALL'
      ? CORRECTION_TABS.reduce((all, item) => all.concat(inTab(allCorrections, item.value)), [])
      : shown;
    const rows = correctionExportRows(chosen.map(({ entry }) => entry), entries || [], {
      today, roundTitle: round.title, formatDate: formatThaiInspectionDate
    });
    const picked = CORRECTION_EXPORT_COLUMNS.filter((column) => columns.includes(column.key));
    downloadWorkbook(await workbookBlob(exportTable(picked, rows), 'รายการแก้ไข'), `รายการแก้ไข_${round.year}_ครั้งที่${round.roundNumber}.xlsx`);
  };

  const closeDialog = () => history.replace('/app/vehicle-inspection/corrections');
  const onSaved = useCallback(({ status, failedPhotos }) => {
    history.replace('/app/vehicle-inspection/corrections');
    setReload((value) => value + 1);
    if (snackbar) {
      snackbar.enqueueSnackbar(
        `${status === 'PASSED' ? 'บันทึกแล้ว: แก้ไขครบทุกรายการ' : 'บันทึกแล้ว: ยังมีรายการรอแก้ไข'}${failedPhotos ? ` (อัปโหลดรูปไม่สำเร็จ ${failedPhotos} รูป)` : ''}`,
        { variant: failedPhotos ? 'warning' : 'success', anchorOrigin: { vertical: 'top', horizontal: 'center' } }
      );
    }
  }, [history, snackbar]);

  const setFilter = (key) => (event) => setFilters({ ...filters, [key]: event.target.value });
  const field = { fullWidth: true, variant: 'outlined', size: 'small' };

  return (
    <Page className={page.root} title="รายการแก้ไข">
      <Container maxWidth="xl" disableGutters>
        <SectionHeader
          eyebrow="VEHICLE INSPECTION / CORRECTIONS"
          title="รายการแก้ไข"
          description="รถที่ตรวจไม่ผ่าน บันทึกผลการแก้ไข และส่งออกรายการ"
          icon={<BuildOutlinedIcon />}
        />
        {!rounds && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลดรอบการตรวจ" /></Box>}
        {rounds && rounds.length === 0 && !error && <Typography color="textSecondary">ยังไม่มีรอบการตรวจ</Typography>}
        {rounds && rounds.length > 0 && (
          <>
            <Card className={page.filters}>
              <Grid container spacing={2}>
                <Grid item xs={12} md={4}>
                  <TextField
                    {...field}
                    select
                    label="รอบการตรวจ"
                    value={roundId}
                    onChange={(event) => setRoundId(event.target.value)}
                  >
                    {rounds.map((item) => (
                      <MenuItem key={item.id} value={String(item.id)} className={page.menuItem}>
                        {item.title}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    {...field}
                    select
                    label="บริษัทที่วิ่งงาน"
                    value={filters.customerCode}
                    onChange={setFilter('customerCode')}
                  >
                    <MenuItem value="">ทุกบริษัท</MenuItem>
                    {factories.map(({ code, name }) => (
                      <MenuItem key={code} value={code} className={page.menuItem}>{name}</MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    {...field}
                    label="ค้นหาทะเบียน / เบอร์รถ"
                    value={filters.query}
                    onChange={setFilter('query')}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>
                      )
                    }}
                  />
                </Grid>
              </Grid>
              <Box className={page.exports}>
                <Button
                  variant="contained"
                  color="primary"
                  disabled={!round || allCorrections.length === 0}
                  onClick={() => setExportOpen(true)}
                >
                  ส่งออก Excel
                </Button>
                <Button
                  variant="outlined"
                  color="primary"
                  disabled={!round || firsts.length === 0}
                  onClick={() => setPdfOpen(true)}
                >
                  <span>
                    {'ส่งออก PDF '}
                    <span className={page.docCode}>F-MA-008</span>
                  </span>
                </Button>
              </Box>
            </Card>
            <Tabs
              className={classes.tabs}
              value={tab}
              onChange={(event, value) => setTab(value)}
              variant="fullWidth"
              aria-label="สถานะรายการแก้ไข"
              TabIndicatorProps={{ style: { display: 'none' } }}
            >
              {CORRECTION_TABS.map((item) => {
                const Icon = TAB_ICONS[item.value];
                return (
                  <Tab
                    key={item.value}
                    value={item.value}
                    className={`${classes.tab} ${classes[`${item.value}Tab`]}`}
                    label={(
                      <span className={classes.tabContent}>
                        <span className={classes.tabTop}>
                          <span className={classes.tabCount}>{entries ? counts[item.value] : '-'}</span>
                          <Icon />
                        </span>
                        <span className={classes.tabLabel}>{item.label}</span>
                      </span>
                    )}
                  />
                );
              })}
            </Tabs>
          </>
        )}
        {error && <Box mb={2}><Alert severity="error" role="alert">{error}</Alert></Box>}
        {roundId && !entries && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลดรายการแก้ไข" /></Box>}
        {entries && shown.length === 0 && !error && <Typography color="textSecondary">ไม่มีรายการในแท็บนี้</Typography>}
        <Grid container spacing={2}>
          {shown.map(({ entry, state }) => {
            const findings = findingsList(entry);
            return (
              <Grid item xs={12} md={6} lg={4} key={entry.id}>
                <Card className={`${page.record} ${classes[`${state.state}Card`]}`}>
                  <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                    <Box>
                      <Typography variant="h5" component="h2">
                        {entry.registrationPlate}
                        {entry.vehicleCode && ` · ${entry.vehicleCode}`}
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        {companyLabel(
                          entry.customerShortName, entry.customerFactory, entry.customerCode
                        )}
                      </Typography>
                    </Box>
                    <Chip className={`${page.recordChip} ${classes[`${state.state}Chip`]}`} size="small" label={correctionStateLabel(state)} />
                  </Box>
                  <Typography variant="body2" className={page.recordFacts}>
                    {`ตรวจเมื่อ ${formatThaiInspectionDate(entry.inspectionDate)}`}
                    {state.dueDate && (
                      <strong className={state.state === 'overdue' ? classes.overdueText : ''}>
                        {` · นัดตรวจ ${formatThaiInspectionDate(state.dueDate)}`}
                      </strong>
                    )}
                    {state.fixedOn && <strong>{` · แก้ไขเมื่อ ${formatThaiInspectionDate(state.fixedOn)}`}</strong>}
                  </Typography>
                  <Box className={page.recordBody}>
                    <Typography variant="subtitle2">{`รายการที่ตรวจไม่ผ่าน (${findings.length})`}</Typography>
                    <ul>
                      {findings.map((finding) => (
                        <Typography component="li" variant="body2" key={finding}>{finding}</Typography>
                      ))}
                    </ul>
                  </Box>
                  {canWrite && state.state !== 'fixed' ? (
                    <Button
                      fullWidth
                      variant="contained"
                      color="primary"
                      onClick={() => history.push(`/app/vehicle-inspection/corrections/${entry.id}`)}
                    >
                      ตรวจใหม่
                    </Button>
                  ) : (
                    <Button
                      fullWidth
                      variant="outlined"
                      onClick={() => history.push(`/app/vehicle-inspection/history/${entry.id}`)}
                    >
                      ดูรายละเอียด
                    </Button>
                  )}
                </Card>
              </Grid>
            );
          })}
        </Grid>
      </Container>
      {canWrite && inspectionId && (
        <CorrectionDialog
          key={inspectionId}
          inspectionId={Number(inspectionId)}
          onClose={closeDialog}
          onSaved={onSaved}
        />
      )}
      {pdfOpen && (
        <ExportScopeDialog
          title="ส่งออก PDF F-MA-008"
          description="รวมรถทุกคันที่ตรวจในรอบนี้ ทั้งผ่านและไม่ผ่าน"
          companies={factories}
          initialCode={filters.customerCode}
          withHeading
          confirmLabel="เปิดเอกสาร"
          onClose={() => setPdfOpen(false)}
          onConfirm={openPdf}
        />
      )}
      {signing && (
        <SignDocumentDialog
          type="f008"
          data={signing.data}
          fileName={signing.fileName}
          onClose={() => setSigning(null)}
        />
      )}
      {round && (
        <ReportColumnDialog
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          selectedCount={0}
          filteredCount={shown.length}
          filteredScope="FILTERED"
          allCount={allCorrections.length}
          allLabel="ส่งออกรายการแก้ไขทั้งหมดในรอบนี้"
          onConfirmExport={exportList}
          permittedColumns={CORRECTION_EXPORT_COLUMNS}
          groups={EXPORT_GROUPS}
          title="ส่งออกรายการแก้ไข"
          subtitle={`${round.title} · แท็บ ${CORRECTION_TABS.find((item) => item.value === tab).label}`}
          unit="คัน"
        />
      )}
    </Page>
  );
}

export default InspectionCorrectionsView;
