import React, { useEffect, useRef, useState } from 'react';
import { useHistory, useParams } from 'react-router-dom';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import {
  Box, Button, Card, Chip, CircularProgress, Container, Grid, InputAdornment, TextField, Typography
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import HistoryOutlinedIcon from '@material-ui/icons/HistoryOutlined';
import SearchIcon from '@material-ui/icons/Search';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { getInspection, searchInspections } from 'src/services/vehicleInspectionRecordService';
import { ReportColumnDialog } from 'src/components/ExportReportModal';
import { downloadWorkbook, workbookBlob } from 'src/utils/xlsxExport';
import { listInspectionRounds } from '../inspectionRoundService';
import { formatThaiInspectionDate } from '../vehicleInspectionDateUtils';
import { buildCorrectionSheets, findingsList } from '../correctionSheet';
import SignDocumentDialog from '../SignDocumentDialog';
import { loadF003Entry } from '../f003Entry';
import ExportScopeDialog from '../ExportScopeDialog';
import OutcomeTiles, { OUTCOME_UI } from '../OutcomeTiles';
import usePageStyles from '../pageStyles';
import {
  HISTORY_EXPORT_COLUMNS, OTHER_FACTORY_CODE, OTHER_FACTORY_NOTE, entryOutcome, exportTable,
  factoryFilter, historyExportRows, summarize
} from '../historyUtils';

const EXPORT_GROUPS = ['ข้อมูลรถ', 'ผลการตรวจ', 'การแก้ไข'];

const factoryLabel = (entries, code) => {
  if (code === OTHER_FACTORY_CODE) return 'อื่นๆ';
  const named = entries.find((entry) => entry.customerShortName || entry.customerFactory);
  return named ? named.customerShortName || named.customerFactory : code;
};

/**
 * "ประวัติการตรวจเช็ค" of one company in one round (picked on the company list): its vehicles with
 * a status filter, F-MA-008 (company) and F-MA-003 (per vehicle) documents.
 */
function InspectionFactoryHistoryView() {
  const page = usePageStyles();
  const history = useHistory();
  const params = useParams();
  const code = decodeURIComponent(params.code);
  const roundId = Number(params.roundId);
  const [state, setState] = useState({ status: 'loading', rounds: [], entries: [] });
  const [outcome, setOutcome] = useSessionState(`history.${code}.outcome`, 'all');
  const [query, setQuery] = useSessionState(`history.${code}.query`, '');
  const [pdfOpen, setPdfOpen] = useState(false);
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

  const isMountedRef = useIsMountedRef();
  const shownRound = useRef('');
  shownRound.current = `${code}|${roundId}`;
  useAutoRefresh(() => {
    const before = shownRound.current;
    searchInspections({
      roundId, ...factoryFilter(code), firstOnly: true, findings: true
    }).then((entries) => {
      if (isMountedRef.current && shownRound.current === before) {
        setState((current) => ({ ...current, entries }));
      }
    }).catch(() => { /* the list on screen stays; the next round tries again */ });
  }, state.status === 'ready' && !busy);

  const factory = factoryLabel(state.entries, code);
  const round = state.rounds.find((item) => item.id === roundId);
  const text = query.trim().toLowerCase();
  const summary = summarize(state.entries);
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
  const fileCode = code === OTHER_FACTORY_CODE ? 'อื่นๆ' : code;
  const fileBase = round ? `${fileCode}_${round.year}_ครั้งที่${round.roundNumber}` : fileCode;
  const exportList = async ({ columns }) => {
    const rows = historyExportRows(vehicles, {
      roundTitle: round.title, formatDate: formatThaiInspectionDate
    });
    const picked = HISTORY_EXPORT_COLUMNS.filter((column) => columns.includes(column.key));
    downloadWorkbook(await workbookBlob(exportTable(picked, rows), 'ประวัติการตรวจเช็ค'), `ประวัติการตรวจเช็ค_${fileBase}.xlsx`);
  };
  const openPdf = ({ vehicleGroup }) => {
    setPdfOpen(false);
    setSigning({
      type: 'f008',
      data: buildCorrectionSheets(state.entries, round, vehicleGroup),
      fileName: `F-MA-008_${fileBase}.pdf`
    });
  };
  const printVehicle = (entry) => run(`vehicle-${entry.id}`, async () => {
    setSigning({
      type: 'f003',
      data: await loadF003Entry(await getInspection(entry.id)),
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
              <Box className={page.searchRow}>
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
                <Box className={page.exports}>
                  <Button
                    variant="contained"
                    color="primary"
                    disabled={!canExport || vehicles.length === 0}
                    onClick={() => setExportOpen(true)}
                  >
                    ส่งออก Excel
                  </Button>
                  <Button variant="outlined" color="primary" disabled={!canExport} onClick={() => setPdfOpen(true)}>
                    <span>
                      {'ส่งออก PDF '}
                      <span className={page.docCode}>F-MA-008</span>
                    </span>
                  </Button>
                </Box>
              </Box>
            </Card>

            <OutcomeTiles
              counts={{ ...summary, all: summary.total }}
              value={outcome}
              onChange={setOutcome}
            />

            {vehicles.length === 0 && (
              <Typography color="textSecondary">ไม่มีผลตรวจตามตัวกรองนี้</Typography>
            )}
            <Grid container spacing={2}>
              {vehicles.map((entry) => {
                const result = entryOutcome(entry);
                const ui = OUTCOME_UI[result];
                const findings = result === 'passed' ? [] : findingsList(entry);
                return (
                  <Grid item xs={12} md={6} lg={4} key={entry.id}>
                    <Card className={page.record} style={{ borderLeftColor: ui.color }}>
                      <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                        <Typography variant="h5" component="h2">
                          {[entry.registrationPlate, entry.vehicleCode, entry.formType]
                            .filter(Boolean).join(' · ')}
                        </Typography>
                        <Chip
                          size="small"
                          className={page.recordChip}
                          label={ui.label}
                          style={{ backgroundColor: ui.tint, color: ui.color }}
                        />
                      </Box>
                      <Typography variant="body2" className={page.recordFacts}>
                        {`ตรวจเมื่อ ${formatThaiInspectionDate(entry.inspectionDate)} · ผู้ตรวจ ${entry.recordedBy || '-'}`}
                      </Typography>
                      <Box className={page.recordBody}>
                        {findings.length > 0 && (
                          <>
                            <Typography variant="subtitle2">{`รายการที่ตรวจไม่ผ่าน (${findings.length})`}</Typography>
                            <ul>
                              {findings.map((finding) => (
                                <Typography component="li" variant="body2" key={finding}>{finding}</Typography>
                              ))}
                            </ul>
                          </>
                        )}
                      </Box>
                      <Grid container spacing={1}>
                        <Grid item xs={6}>
                          <Button
                            fullWidth
                            variant="outlined"
                            onClick={() => history.push(`/app/vehicle-inspection/history/${entry.id}`)}
                          >
                            ดูรายละเอียด
                          </Button>
                        </Grid>
                        <Grid item xs={6}>
                          <Button
                            fullWidth
                            variant="outlined"
                            color="primary"
                            disabled={busy === `vehicle-${entry.id}`}
                            onClick={() => printVehicle(entry)}
                          >
                            <span className={page.docCode}>PDF F-MA-003</span>
                          </Button>
                        </Grid>
                      </Grid>
                    </Card>
                  </Grid>
                );
              })}
            </Grid>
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
          unit="คัน"
        />
      )}
      {pdfOpen && (
        <ExportScopeDialog
          title="ส่งออก PDF F-MA-008"
          description={`${factory} · ${round.title}`}
          withHeading
          confirmLabel="เปิดเอกสาร"
          onClose={() => setPdfOpen(false)}
          onConfirm={openPdf}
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
