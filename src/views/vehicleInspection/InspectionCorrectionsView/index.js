import React, {
  useCallback, useEffect, useMemo, useState
} from 'react';
import { useHistory, useParams } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, Container, Grid, InputAdornment, MenuItem,
  Tab, Tabs, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import BuildOutlinedIcon from '@material-ui/icons/BuildOutlined';
import SearchIcon from '@material-ui/icons/Search';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { ReportColumnDialog } from 'src/components/ExportReportModal';
import { searchInspections } from 'src/services/vehicleInspectionRecordService';
import { downloadWorkbook, workbookBlob } from 'src/utils/xlsxExport';
import { listInspectionRounds } from '../inspectionRoundService';
import { formatThaiInspectionDate, getBangkokDateString } from '../vehicleInspectionDateUtils';
import { VEHICLE_GROUP_LABELS } from '../planUtils';
import {
  buildCorrectionSheets, findingsList
} from '../correctionSheet';
import SignDocumentDialog from '../SignDocumentDialog';
import { companyLabel } from '../historyUtils';
import usePageStyles from '../pageStyles';
import {
  CORRECTION_EXPORT_COLUMNS, CORRECTION_TABS, correctionExportRows, correctionState,
  correctionStateLabel
} from '../correctionUtils';
import CorrectionDialog from '../CorrectionDialog';
import useInspectionSession from '../useInspectionSession';

const useStyles = makeStyles((theme) => ({
  tabs: { borderBottom: `1px solid ${theme.palette.divider}`, marginBottom: theme.spacing(2) },
  card: { marginBottom: theme.spacing(1.5), borderRadius: 12 },
  overdueCard: { borderLeft: '4px solid #e53935' },
  plate: { fontWeight: 700 },
  findings: { margin: theme.spacing(0.5, 0), paddingLeft: theme.spacing(2.5) },
  pdfExport: { textAlign: 'center' },
  chips: { display: 'flex', marginTop: theme.spacing(1) },
  chip: { flex: '1 1 0', '& + &': { marginLeft: theme.spacing(1) } },
  overdueChip: { backgroundColor: '#ffcdd2', color: '#b71c1c' },
  waitingChip: { backgroundColor: '#fff3cd', color: '#8a6100' },
  fixedChip: { backgroundColor: '#c8e6c9', color: '#1b5e20' },
}));

const EXPORT_GROUPS = ['ข้อมูลรถ', 'รายการแก้ไข', 'การแก้ไข'];

/**
 * "รายการแก้ไข": vehicles of a round that needed correction, by tab (overdue / waiting / fixed).
 * /corrections/:inspectionId opens the re-check window of that vehicle (from the notification
 * calendar). Exports: the findings list to Excel (chosen columns) and the F-MA-008 sheets.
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
  const [roundId, setRoundId] = useState('');
  const [entries, setEntries] = useState(null);
  const [tab, setTab] = useState('waiting');
  const [filters, setFilters] = useState({
    customerCode: '', query: '', vehicleGroup: 'subcontract'
  });
  const [error, setError] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [signing, setSigning] = useState(null);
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
      const name = companyLabel(entry.customerShortName, entry.customerFactory, entry.customerCode);
      if (entry.customerCode) byCode.set(entry.customerCode, name);
    });
    return [...byCode.entries()];
  }, [firsts]);
  const inFactory = (entry) => !filters.customerCode || entry.customerCode === filters.customerCode;
  const query = filters.query.trim().toLowerCase();
  const matches = (entry) => inFactory(entry)
    && (!query || `${entry.registrationPlate} ${entry.vehicleCode || ''}`.toLowerCase().includes(query));
  const corrections = firsts.filter((entry) => entry.status === 'PENDING_CORRECTION')
    .map((entry) => ({ entry, state: correctionState(entry, today) }))
    .filter(({ entry }) => matches(entry));
  const counts = CORRECTION_TABS.reduce((all, item) => ({
    ...all, [item.value]: corrections.filter(({ state }) => state.state === item.value).length
  }), {});
  const shown = corrections.filter(({ state }) => state.state === tab)
    .sort((a, b) => String(a.state.dueDate || a.state.fixedOn)
      .localeCompare(String(b.state.dueDate || b.state.fixedOn)));

  const exportSheets = () => buildCorrectionSheets(
    firsts.filter(inFactory), round, filters.vehicleGroup
  );
  const exportPdf = () => setSigning({
    data: exportSheets(), fileName: `F-MA-008_${round.year}_ครั้งที่${round.roundNumber}.pdf`
  });
  const exportList = async ({ columns }) => {
    const rows = correctionExportRows(shown.map(({ entry }) => entry), entries || [], {
      today, roundTitle: round.title, formatDate: formatThaiInspectionDate
    });
    const picked = CORRECTION_EXPORT_COLUMNS.filter((column) => columns.includes(column.key));
    const sheet = [['ลำดับ', ...picked.map((column) => column.label)]]
      .concat(rows.map((row, index) => [index + 1, ...picked.map((column) => row[column.key])]));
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
  const field = { fullWidth: true, variant: 'outlined', size: 'small' };
  const chipClass = {
    overdue: classes.overdueChip, waiting: classes.waitingChip, fixed: classes.fixedChip
  };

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
                    {factories.map(([code, name]) => (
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
                <Grid item xs={12} md={4}>
                  <TextField {...field} select label="หัวเอกสาร F-MA-008" value={filters.vehicleGroup} onChange={setFilter('vehicleGroup')}>
                    {Object.entries(VEHICLE_GROUP_LABELS).map(([value, label]) => (
                      <MenuItem key={value} value={value} className={page.menuItem}>{`สรุปบันทึกการตรวจ${label}`}</MenuItem>
                    ))}
                  </TextField>
                </Grid>
              </Grid>
              <Box mt={2}>
                <Grid container spacing={1}>
                  <Grid item xs={6}>
                    <Button
                      fullWidth
                      variant="contained"
                      color="primary"
                      disabled={!entries || shown.length === 0}
                      onClick={() => setExportOpen(true)}
                    >
                      ส่งออก Excel
                    </Button>
                  </Grid>
                  <Grid item xs={6} className={classes.pdfExport}>
                    <Button fullWidth variant="outlined" disabled={!canExport} onClick={exportPdf}>
                      ส่งออก PDF
                    </Button>
                    <Typography variant="caption" color="textSecondary" component="p">F-MA-008</Typography>
                  </Grid>
                </Grid>
              </Box>
            </Card>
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
                <Typography variant="body2" color="textSecondary">{`ตรวจเมื่อ ${formatThaiInspectionDate(entry.inspectionDate)}`}</Typography>
              </Box>
              <Typography variant="body2" color="textSecondary">
                {companyLabel(entry.customerShortName, entry.customerFactory, entry.customerCode)}
              </Typography>
              <ul className={classes.findings}>
                {findingsList(entry).map((finding) => (
                  <Typography component="li" variant="body2" key={finding}>{finding}</Typography>
                ))}
              </ul>
              <Box className={classes.chips}>
                <Chip className={`${classes.chip} ${chipClass[state.state]}`} size="small" label={correctionStateLabel(state)} />
                {state.dueDate && (
                  <Chip className={classes.chip} size="small" variant="outlined" label={`นัดตรวจ ${formatThaiInspectionDate(state.dueDate)}`} />
                )}
                {state.fixedOn && (
                  <Chip className={classes.chip} size="small" variant="outlined" label={`แก้ไขเมื่อ ${formatThaiInspectionDate(state.fixedOn)}`} />
                )}
              </Box>
              <Box mt={1.5}>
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
              </Box>
            </CardContent>
          </Card>
        ))}
      </Container>
      {canWrite && inspectionId && (
        <CorrectionDialog
          key={inspectionId}
          inspectionId={Number(inspectionId)}
          onClose={closeDialog}
          onSaved={onSaved}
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
