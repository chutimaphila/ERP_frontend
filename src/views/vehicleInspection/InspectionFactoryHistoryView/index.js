import React, { useEffect, useState } from 'react';
import { useHistory, useParams } from 'react-router-dom';
import {
  Box, ButtonBase, Button, Card, CardContent, Chip, CircularProgress, Container, Grid,
  InputAdornment, MenuItem, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import CheckCircleOutlineIcon from '@material-ui/icons/CheckCircleOutline';
import DoneAllIcon from '@material-ui/icons/DoneAll';
import ErrorOutlineIcon from '@material-ui/icons/ErrorOutline';
import HistoryOutlinedIcon from '@material-ui/icons/HistoryOutlined';
import ListAltIcon from '@material-ui/icons/ListAlt';
import SearchIcon from '@material-ui/icons/Search';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { getInspection, searchInspections } from 'src/services/vehicleInspectionRecordService';
import { ReportColumnDialog } from 'src/components/ExportReportModal';
import { downloadWorkbook, workbookBlob } from 'src/utils/xlsxExport';
import { listInspectionRounds } from '../inspectionRoundService';
import { formatThaiInspectionDate } from '../vehicleInspectionDateUtils';
import { VEHICLE_GROUP_LABELS } from '../planUtils';
import { buildCorrectionSheets } from '../correctionSheet';
import SignDocumentDialog from '../SignDocumentDialog';
import usePageStyles from '../pageStyles';
import {
  HISTORY_EXPORT_COLUMNS, OTHER_FACTORY_CODE, OTHER_FACTORY_NOTE, entryOutcome, factoryFilter,
  historyExportRows
} from '../historyUtils';

// colour, icon and short label of each result; 'all' is only a filter tile
const OUTCOME_UI = {
  all: {
    label: 'ทั้งหมด', color: '#37474f', tint: '#eceff1', icon: ListAltIcon
  },
  passed: {
    label: 'ผ่าน', color: '#2e7d32', tint: '#e8f5e9', icon: CheckCircleOutlineIcon
  },
  pending: {
    label: 'รอแก้ไข', color: '#c62828', tint: '#ffebee', icon: ErrorOutlineIcon
  },
  fixed: {
    label: 'แก้ไขแล้ว', color: '#1565c0', tint: '#e3f2fd', icon: DoneAllIcon
  }
};
const TILES = ['all', 'passed', 'pending', 'fixed'];
const EXPORT_GROUPS = ['ข้อมูลรถ', 'ผลการตรวจ', 'การแก้ไข'];

const useStyles = makeStyles((theme) => ({
  tile: {
    display: 'block',
    width: '100%',
    padding: theme.spacing(1.25, 1.5),
    textAlign: 'left',
    border: '1px solid transparent',
    borderRadius: 12,
    backgroundColor: theme.palette.background.paper,
    boxShadow: '0 1px 2px rgba(16, 24, 40, 0.08)'
  },
  tileTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  tileCount: { fontSize: 24, fontWeight: 700, lineHeight: 1.1 },
  tileLabel: {
    display: 'block', fontSize: 12, fontWeight: 600, marginTop: theme.spacing(0.5)
  },
  list: { marginTop: theme.spacing(2) },
  card: { marginBottom: theme.spacing(1.5), borderRadius: 12, borderLeft: '5px solid' },
  head: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'
  },
  plate: { fontWeight: 700, lineHeight: 1.3, overflowWrap: 'anywhere' },
  status: { fontWeight: 600, marginLeft: theme.spacing(1) },
  facts: { marginTop: theme.spacing(1) },
  fact: { display: 'flex', fontSize: 14, marginTop: theme.spacing(0.25) },
  factLabel: { color: theme.palette.text.secondary, width: 72, flex: '0 0 auto' },
  pdf: { textAlign: 'center' }
}));

const factoryLabel = (entries, code) => {
  if (code === OTHER_FACTORY_CODE) return 'อื่นๆ';
  const named = entries.find((entry) => entry.customerShortName || entry.customerFactory);
  return named ? named.customerShortName || named.customerFactory : code;
};

const caption = (label) => (
  <Typography variant="caption" color="textSecondary" component="p">{label}</Typography>
);

/**
 * "ประวัติการตรวจเช็ค" of one company in one round (picked on the company list): its vehicles with
 * a status filter, F-MA-008 (company) and F-MA-003 (per vehicle) documents.
 */
function InspectionFactoryHistoryView() {
  const classes = useStyles();
  const page = usePageStyles();
  const history = useHistory();
  const params = useParams();
  const code = decodeURIComponent(params.code);
  const roundId = Number(params.roundId);
  const [state, setState] = useState({ status: 'loading', rounds: [], entries: [] });
  const [outcome, setOutcome] = useState('all');
  const [query, setQuery] = useState('');
  const [vehicleGroup, setVehicleGroup] = useState('subcontract');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [signing, setSigning] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setState({ status: 'loading', rounds: [], entries: [] });
    Promise.all([
      listInspectionRounds(),
      searchInspections({
        roundId, ...factoryFilter(code), firstOnly: true, findings: true
      })
    ])
      .then(([rounds, entries]) => { if (active) setState({ status: 'ready', rounds, entries }); })
      .catch(() => { if (active) setState({ status: 'error', rounds: [], entries: [] }); });
    return () => { active = false; };
  }, [code, roundId]);

  const factory = factoryLabel(state.entries, code);
  const round = state.rounds.find((item) => item.id === roundId);
  const text = query.trim().toLowerCase();
  const countOf = (key) => state.entries
    .filter((entry) => key === 'all' || entryOutcome(entry) === key).length;
  const vehicles = state.entries
    .filter((entry) => (outcome === 'all' || entryOutcome(entry) === outcome)
      && (!text || `${entry.registrationPlate} ${entry.vehicleCode || ''}`.toLowerCase().includes(text)))
    .sort((a, b) => String(a.vehicleCode || a.registrationPlate)
      .localeCompare(String(b.vehicleCode || b.registrationPlate), 'th', { numeric: true }));

  const run = async (key, task) => {
    setBusy(key);
    setError('');
    try {
      await task();
    } catch (taskError) {
      setError('สร้างเอกสารไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setBusy('');
    }
  };
  const sheets = () => buildCorrectionSheets(state.entries, round, vehicleGroup);
  const fileCode = code === OTHER_FACTORY_CODE ? 'อื่นๆ' : code;
  const fileBase = round ? `${fileCode}_${round.year}_ครั้งที่${round.roundNumber}` : fileCode;
  const exportList = async ({ columns }) => {
    const rows = historyExportRows(vehicles, {
      roundTitle: round.title, formatDate: formatThaiInspectionDate
    });
    const picked = HISTORY_EXPORT_COLUMNS.filter((column) => columns.includes(column.key));
    const sheet = [['ลำดับ', ...picked.map((column) => column.label)]]
      .concat(rows.map((row, index) => [index + 1, ...picked.map((column) => row[column.key])]));
    downloadWorkbook(await workbookBlob(sheet, 'ประวัติการตรวจเช็ค'), `ประวัติการตรวจเช็ค_${fileBase}.xlsx`);
  };
  const printVehicle = (entry) => run(`vehicle-${entry.id}`, async () => {
    setSigning({
      type: 'f003',
      data: await getInspection(entry.id),
      fileName: `F-MA-003_${entry.registrationPlate}_${entry.inspectionDate}.pdf`
    });
  });
  const canExport = Boolean(round) && state.entries.length > 0;

  return (
    <Page className={page.root} title="ประวัติการตรวจเช็ค">
      <Container maxWidth="xl" disableGutters>
        <SectionHeader
          eyebrow="VEHICLE INSPECTION / HISTORY"
          title={round ? `${factory} · ${round.title}` : factory}
          description="ผลตรวจรายคันในรอบนี้"
          icon={<HistoryOutlinedIcon />}
          actions={(
            <Box display="flex" justifyContent="flex-end" width="100%">
              <Button
                variant="outlined"
                startIcon={<ArrowBackIcon />}
                onClick={() => history.push('/app/vehicle-inspection/history')}
              >
                กลับรายการบริษัท
              </Button>
            </Box>
          )}
        />
        {state.status === 'loading' && (
          <Box display="flex" justifyContent="center" p={4}>
            <CircularProgress aria-label="กำลังโหลดประวัติ" />
          </Box>
        )}
        {state.status === 'error' && <Alert severity="error">โหลดประวัติไม่สำเร็จ กรุณาลองใหม่</Alert>}
        {error && <Box mb={2}><Alert severity="error" role="alert">{error}</Alert></Box>}
        {code === OTHER_FACTORY_CODE && <Box mb={2}><Alert severity="info">{OTHER_FACTORY_NOTE}</Alert></Box>}

        {state.status === 'ready' && (
          <>
            <Card className={page.filters}>
              <Grid container spacing={2}>
                <Grid item xs={12} md={5}>
                  <TextField
                    fullWidth
                    variant="outlined"
                    size="small"
                    label="ค้นหาทะเบียน / เบอร์รถ"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>
                      )
                    }}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    variant="outlined"
                    size="small"
                    select
                    label="หัวเอกสาร F-MA-008"
                    value={vehicleGroup}
                    onChange={(event) => setVehicleGroup(event.target.value)}
                  >
                    {Object.entries(VEHICLE_GROUP_LABELS).map(([value, label]) => (
                      <MenuItem key={value} value={value} className={page.menuItem}>
                        {`สรุปบันทึกการตรวจ${label}`}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
              </Grid>
              <Box mt={2}>
                <Grid container spacing={1}>
                  <Grid item xs={6} className={classes.pdf}>
                    <Button
                      fullWidth
                      variant="contained"
                      color="primary"
                      disabled={!canExport || vehicles.length === 0}
                      onClick={() => setExportOpen(true)}
                    >
                      ส่งออก Excel
                    </Button>
                  </Grid>
                  <Grid item xs={6} className={classes.pdf}>
                    <Button
                      fullWidth
                      variant="outlined"
                      disabled={!canExport}
                      onClick={() => setSigning({
                        type: 'f008', data: sheets(), fileName: `F-MA-008_${fileBase}.pdf`
                      })}
                    >
                      ส่งออก PDF
                    </Button>
                    {caption('F-MA-008')}
                  </Grid>
                </Grid>
              </Box>
            </Card>

            <Grid container spacing={1}>
              {TILES.map((key) => {
                const ui = OUTCOME_UI[key];
                const Icon = ui.icon;
                const selected = outcome === key;
                return (
                  <Grid item xs={6} sm={3} key={key}>
                    <ButtonBase
                      className={classes.tile}
                      aria-pressed={selected}
                      style={{
                        backgroundColor: selected ? ui.tint : undefined,
                        borderColor: selected ? ui.color : undefined
                      }}
                      onClick={() => setOutcome(key)}
                    >
                      <span className={classes.tileTop}>
                        <span className={classes.tileCount} style={{ color: ui.color }}>
                          {countOf(key)}
                        </span>
                        <Icon style={{ color: ui.color }} />
                      </span>
                      <span className={classes.tileLabel} style={{ color: ui.color }}>
                        {ui.label}
                      </span>
                    </ButtonBase>
                  </Grid>
                );
              })}
            </Grid>

            <Box className={classes.list}>
              {vehicles.length === 0 && (
                <Typography color="textSecondary">ไม่มีผลตรวจตามตัวกรองนี้</Typography>
              )}
              {vehicles.map((entry) => {
                const ui = OUTCOME_UI[entryOutcome(entry)];
                const Icon = ui.icon;
                return (
                  <Card
                    className={classes.card}
                    style={{ borderLeftColor: ui.color }}
                    key={entry.id}
                  >
                    <CardContent>
                      <Box className={classes.head}>
                        <Typography variant="h6" className={classes.plate}>
                          {[entry.registrationPlate, entry.vehicleCode, entry.formType]
                            .filter(Boolean).join(' · ')}
                        </Typography>
                        <Chip
                          size="small"
                          className={classes.status}
                          icon={<Icon style={{ color: ui.color }} />}
                          label={ui.label}
                          style={{ backgroundColor: ui.tint, color: ui.color }}
                        />
                      </Box>
                      <Box className={classes.facts}>
                        <Typography className={classes.fact} component="div">
                          <span className={classes.factLabel}>ตรวจเมื่อ</span>
                          {formatThaiInspectionDate(entry.inspectionDate)}
                        </Typography>
                        <Typography className={classes.fact} component="div">
                          <span className={classes.factLabel}>ผู้ตรวจ</span>
                          {entry.recordedBy || '-'}
                        </Typography>
                      </Box>
                      <Box mt={1.5}>
                        <Grid container spacing={1}>
                          <Grid item xs={6}>
                            <Button
                              fullWidth
                              variant="outlined"
                              onClick={() => history.push(
                                `/app/vehicle-inspection/history/${entry.id}`
                              )}
                            >
                              ดูรายละเอียด
                            </Button>
                          </Grid>
                          <Grid item xs={6} className={classes.pdf}>
                            <Button
                              fullWidth
                              variant="outlined"
                              color="primary"
                              disabled={busy === `vehicle-${entry.id}`}
                              onClick={() => printVehicle(entry)}
                            >
                              ส่งออก PDF
                            </Button>
                            {caption('F-MA-003')}
                          </Grid>
                        </Grid>
                      </Box>
                    </CardContent>
                  </Card>
                );
              })}
            </Box>
          </>
        )}
      </Container>
      {round && (
        <ReportColumnDialog
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          selectedCount={0}
          filteredCount={vehicles.length}
          onConfirmExport={exportList}
          permittedColumns={HISTORY_EXPORT_COLUMNS}
          groups={EXPORT_GROUPS}
          title="ส่งออกประวัติการตรวจเช็ค"
          subtitle={`${factory} · ${round.title}`}
          selectedLabel="ส่งออกเฉพาะที่เลือก"
          unit="คัน"
        />
      )}
      {signing && (
        <SignDocumentDialog
          type={signing.type}
          data={signing.data}
          fileName={signing.fileName}
          onClose={() => setSigning(null)}
        />
      )}
    </Page>
  );
}

export default InspectionFactoryHistoryView;
