import React, {
  useCallback, useEffect, useMemo, useState
} from 'react';
import { useHistory, useParams } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, InputAdornment, MenuItem, Tab, Tabs,
  TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import BuildOutlinedIcon from '@material-ui/icons/BuildOutlined';
import SearchIcon from '@material-ui/icons/Search';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { ReportColumnDialog } from 'src/components/ExportReportModal';
import { searchInspections } from 'src/services/vehicleInspectionRecordService';
import { downloadWorkbook, workbookBlob } from 'src/utils/xlsxExport';
import { printHtml } from 'src/utils/tripSheetExport';
import { listInspectionRounds } from '../inspectionRoundService';
import { formatThaiInspectionDate, getBangkokDateString } from '../vehicleInspectionDateUtils';
import { VEHICLE_GROUP_LABELS } from '../planUtils';
import {
  buildCorrectionSheets, correctionSheetsHtml, correctionWorkbookBlob, findingsText
} from '../correctionSheet';
import {
  CORRECTION_EXPORT_COLUMNS, CORRECTION_TABS, correctionExportRows, correctionState,
  correctionStateLabel
} from '../correctionUtils';
import CorrectionDialog from '../CorrectionDialog';
import useInspectionSession from '../useInspectionSession';

const useStyles = makeStyles((theme) => ({
  root: { minHeight: '100%', paddingTop: theme.spacing(3), paddingBottom: theme.spacing(3) },
  header: { marginBottom: theme.spacing(2) },
  filters: {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', marginBottom: theme.spacing(1)
  },
  filter: {
    minWidth: 160, flex: '1 1 160px', marginRight: theme.spacing(1), marginBottom: theme.spacing(1)
  },
  button: { marginRight: theme.spacing(1), marginBottom: theme.spacing(1) },
  tabs: { borderBottom: `1px solid ${theme.palette.divider}`, marginBottom: theme.spacing(2) },
  card: { marginBottom: theme.spacing(1.5), borderRadius: 12 },
  overdueCard: { borderLeft: '4px solid #e53935' },
  plate: { fontWeight: 700 },
  chip: { marginRight: theme.spacing(1), marginTop: theme.spacing(0.5) },
  overdueChip: { backgroundColor: '#ffcdd2', color: '#b71c1c' },
  waitingChip: { backgroundColor: '#fff3cd', color: '#8a6100' },
  fixedChip: { backgroundColor: '#c8e6c9', color: '#1b5e20' },
  actions: {
    display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: theme.spacing(1)
  }
}));

const EXPORT_GROUPS = ['ข้อมูลรถ', 'รายการแก้ไข', 'การแก้ไข'];

/**
 * "รายการแก้ไข": vehicles of a round that needed correction, by tab (overdue / waiting / fixed).
 * /corrections/:inspectionId opens the re-check window of that vehicle (from the notification
 * calendar). Exports: the findings list to Excel (chosen columns) and the F-MA-008 sheets.
 */
function InspectionCorrectionsView() {
  const classes = useStyles();
  const history = useHistory();
  const { inspectionId } = useParams();
  const snackbar = useSnackbar();
  const { canWrite } = useInspectionSession();
  const today = getBangkokDateString();
  const [rounds, setRounds] = useState(null);
  const [roundId, setRoundId] = useState('');
  const [entries, setEntries] = useState(null);
  const [tab, setTab] = useState('waiting');
  const [filters, setFilters] = useState({
    customerCode: '', query: '', dateFrom: '', dateTo: '', vehicleGroup: 'subcontract'
  });
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    listInspectionRounds()
      .then((rows) => {
        const newest = [...rows].reverse();
        setRounds(newest);
        if (newest.length > 0) setRoundId(String(newest[0].id));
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

  const round = rounds && rounds.find((item) => String(item.id) === roundId);
  const firsts = useMemo(
    () => (entries || []).filter((entry) => entry.parentId === null),
    [entries]
  );
  const factories = useMemo(() => {
    const byCode = new Map();
    firsts.forEach((entry) => {
      const name = entry.customerShortName || entry.customerFactory || entry.customerCode;
      if (entry.customerCode) byCode.set(entry.customerCode, name);
    });
    return [...byCode.entries()];
  }, [firsts]);
  const inFactory = (entry) => !filters.customerCode || entry.customerCode === filters.customerCode;
  const query = filters.query.trim().toLowerCase();
  const matches = (entry, state) => {
    const date = state.state === 'fixed' ? state.fixedOn : state.dueDate;
    return inFactory(entry)
      && (!query || `${entry.registrationPlate} ${entry.vehicleCode || ''}`.toLowerCase().includes(query))
      && (!filters.dateFrom || (date && date >= filters.dateFrom))
      && (!filters.dateTo || (date && date <= filters.dateTo));
  };
  const corrections = firsts.filter((entry) => entry.status === 'PENDING_CORRECTION')
    .map((entry) => ({ entry, state: correctionState(entry, today) }))
    .filter(({ entry, state }) => matches(entry, state));
  const counts = CORRECTION_TABS.reduce((all, item) => ({
    ...all, [item.value]: corrections.filter(({ state }) => state.state === item.value).length
  }), {});
  const shown = corrections.filter(({ state }) => state.state === tab)
    .sort((a, b) => String(a.state.dueDate || a.state.fixedOn)
      .localeCompare(String(b.state.dueDate || b.state.fixedOn)));

  const exportSheets = () => buildCorrectionSheets(
    firsts.filter(inFactory), round, filters.vehicleGroup
  );
  const exportFma008 = async () => {
    setExporting(true);
    try {
      downloadWorkbook(await correctionWorkbookBlob(exportSheets()), `F-MA-008_${round.year}_ครั้งที่${round.roundNumber}.xlsx`);
    } catch (exportError) {
      setError('สร้างไฟล์ Excel ไม่สำเร็จ');
    } finally {
      setExporting(false);
    }
  };
  const exportList = async ({ columns }) => {
    const rows = correctionExportRows(shown.map(({ entry }) => entry), entries || [], {
      today, roundTitle: round.title, formatDate: formatThaiInspectionDate
    });
    const picked = CORRECTION_EXPORT_COLUMNS.filter((column) => columns.includes(column.key));
    const sheet = [picked.map((column) => column.label)]
      .concat(rows.map((row) => picked.map((column) => row[column.key])));
    downloadWorkbook(await workbookBlob(sheet, 'รายการแก้ไข'), `รายการแก้ไข_${round.year}_ครั้งที่${round.roundNumber}.xlsx`);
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
  const canExport = Boolean(round) && firsts.some(inFactory);
  const chipClass = {
    overdue: classes.overdueChip, waiting: classes.waitingChip, fixed: classes.fixedChip
  };

  return (
    <Page className={classes.root} title="รายการแก้ไข">
      <Box px={{ xs: 1, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION / CORRECTIONS"
          title="รายการแก้ไข"
          description="รถที่ตรวจไม่ผ่าน บันทึกผลการแก้ไข และส่งออกรายการ"
          icon={<BuildOutlinedIcon />}
        />
        {!rounds && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลดรอบการตรวจ" /></Box>}
        {rounds && rounds.length === 0 && !error && <Typography color="textSecondary">ยังไม่มีรอบการตรวจ</Typography>}
        {rounds && rounds.length > 0 && (
          <>
            <Box className={classes.filters}>
              <TextField className={classes.filter} select label="รอบการตรวจ" value={roundId} onChange={(event) => setRoundId(event.target.value)}>
                {rounds.map((item) => (
                  <MenuItem key={item.id} value={String(item.id)}>{item.title}</MenuItem>
                ))}
              </TextField>
              <TextField className={classes.filter} select label="โรงงาน" value={filters.customerCode} onChange={setFilter('customerCode')}>
                <MenuItem value="">ทุกโรงงาน</MenuItem>
                {factories.map(([code, name]) => <MenuItem key={code} value={code}>{`${code} · ${name}`}</MenuItem>)}
              </TextField>
              <TextField
                className={classes.filter}
                label="ค้นหาทะเบียน / เบอร์รถ"
                value={filters.query}
                onChange={setFilter('query')}
                InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
              />
            </Box>
            <Box className={classes.filters}>
              {['dateFrom', 'dateTo'].map((key) => (
                <TextField
                  key={key}
                  className={classes.filter}
                  type="date"
                  label={key === 'dateFrom' ? 'วันนัด / วันที่แก้ไข ตั้งแต่' : 'ถึงวันที่'}
                  value={filters[key]}
                  onChange={setFilter(key)}
                  InputLabelProps={{ shrink: true }}
                />
              ))}
              <Button className={classes.button} variant="contained" color="primary" disabled={!entries || shown.length === 0} onClick={() => setExportOpen(true)}>
                ส่งออก Excel
              </Button>
            </Box>
            <Box className={classes.filters}>
              <TextField className={classes.filter} select label="หัวเอกสาร F-MA-008" value={filters.vehicleGroup} onChange={setFilter('vehicleGroup')}>
                {Object.entries(VEHICLE_GROUP_LABELS).map(([value, label]) => (
                  <MenuItem key={value} value={value}>{`สรุปบันทึกการตรวจ${label}`}</MenuItem>
                ))}
              </TextField>
              <Button className={classes.button} variant="outlined" disabled={!canExport} onClick={() => printHtml(correctionSheetsHtml(exportSheets()))}>
                F-MA-008 PDF
              </Button>
              <Button className={classes.button} variant="outlined" disabled={!canExport || exporting} onClick={exportFma008}>
                F-MA-008 Excel
              </Button>
            </Box>
            <Tabs className={classes.tabs} value={tab} onChange={(event, value) => setTab(value)} indicatorColor="primary" textColor="primary" variant="fullWidth">
              {CORRECTION_TABS.map((item) => (
                <Tab key={item.value} value={item.value} label={`${item.label} (${entries ? counts[item.value] : '-'})`} />
              ))}
            </Tabs>
          </>
        )}
        {error && <Box mb={2}><Alert severity="error" role="alert">{error}</Alert></Box>}
        {roundId && !entries && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลดรายการแก้ไข" /></Box>}
        {entries && shown.length === 0 && !error && <Typography color="textSecondary">ไม่มีรายการในแท็บนี้</Typography>}
        {shown.map(({ entry, state }) => (
          <Card className={`${classes.card} ${state.state === 'overdue' ? classes.overdueCard : ''}`} key={entry.id}>
            <CardContent>
              <Box display="flex" justifyContent="space-between" flexWrap="wrap">
                <Typography variant="h6" className={classes.plate}>
                  {entry.registrationPlate}
                  {entry.vehicleCode && ` · ${entry.vehicleCode}`}
                </Typography>
                <Typography variant="body2" color="textSecondary">{`ตรวจพบ ${formatThaiInspectionDate(entry.inspectionDate)}`}</Typography>
              </Box>
              <Typography variant="body2" color="textSecondary">
                {entry.customerShortName || entry.customerFactory || entry.customerCode || 'ไม่ระบุโรงงาน'}
              </Typography>
              <Typography variant="body2">{findingsText(entry)}</Typography>
              <Chip className={`${classes.chip} ${chipClass[state.state]}`} size="small" label={correctionStateLabel(state)} />
              {state.dueDate && (
                <Chip className={classes.chip} size="small" variant="outlined" label={`นัดตรวจ ${formatThaiInspectionDate(state.dueDate)}`} />
              )}
              {state.fixedOn && (
                <Chip className={classes.chip} size="small" variant="outlined" label={`แก้ไขเมื่อ ${formatThaiInspectionDate(state.fixedOn)}`} />
              )}
              <Box className={classes.actions}>
                <Button className={classes.button} onClick={() => history.push(`/app/vehicle-inspection/history/${entry.id}`)}>
                  ดูรายละเอียด
                </Button>
                {canWrite && state.state !== 'fixed' && (
                  <Button
                    className={classes.button}
                    variant="contained"
                    color="primary"
                    onClick={() => history.push(`/app/vehicle-inspection/corrections/${entry.id}`)}
                  >
                    บันทึกรายการแก้ไข
                  </Button>
                )}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>
      {canWrite && inspectionId && (
        <CorrectionDialog
          key={inspectionId}
          inspectionId={Number(inspectionId)}
          onClose={closeDialog}
          onSaved={onSaved}
        />
      )}
      {round && (
        <ReportColumnDialog
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          selectedCount={0}
          filteredCount={shown.length}
          onConfirmExport={exportList}
          permittedColumns={CORRECTION_EXPORT_COLUMNS}
          groups={EXPORT_GROUPS}
          title="ส่งออกรายการแก้ไข"
          subtitle={`${round.title} · แท็บ ${CORRECTION_TABS.find((item) => item.value === tab).label}`}
          selectedLabel="ส่งออกเฉพาะที่เลือก"
          unit="คัน"
        />
      )}
    </Page>
  );
}

export default InspectionCorrectionsView;
