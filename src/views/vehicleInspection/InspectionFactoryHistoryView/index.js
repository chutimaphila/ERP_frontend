import React, { useEffect, useState } from 'react';
import { useHistory, useParams } from 'react-router-dom';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, Container, Grid,
  InputAdornment, MenuItem, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import HistoryOutlinedIcon from '@material-ui/icons/HistoryOutlined';
import SearchIcon from '@material-ui/icons/Search';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { getInspection, searchInspections } from 'src/services/vehicleInspectionRecordService';
import { downloadWorkbook } from 'src/utils/xlsxExport';
import { listInspectionRounds } from '../inspectionRoundService';
import { formatThaiInspectionDate } from '../vehicleInspectionDateUtils';
import { VEHICLE_GROUP_LABELS } from '../planUtils';
import {
  buildCorrectionSheets, correctionWorkbookBlob
} from '../correctionSheet';
import SignDocumentDialog from '../SignDocumentDialog';
import usePageStyles from '../pageStyles';
import { OUTCOMES, entryOutcome } from '../historyUtils';

const useStyles = makeStyles((theme) => ({
  card: { marginBottom: theme.spacing(1.5), borderRadius: 12 },
  row: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap'
  },
  plate: { fontWeight: 700 },
  chip: { marginRight: theme.spacing(1), marginBottom: theme.spacing(1) },
  passed: { backgroundColor: '#c8e6c9', color: '#1b5e20' },
  pending: { backgroundColor: '#ffcdd2', color: '#b71c1c' },
  fixed: { backgroundColor: '#e3f2fd', color: '#0d47a1' }
}));

const factoryLabel = (entries, code) => {
  const named = entries.find((entry) => entry.customerShortName || entry.customerFactory);
  return named ? named.customerShortName || named.customerFactory : code;
};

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
  const [outcome, setOutcome] = useState('');
  const [query, setQuery] = useState('');
  const [vehicleGroup, setVehicleGroup] = useState('subcontract');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [signing, setSigning] = useState(null);

  useEffect(() => {
    let active = true;
    setState({ status: 'loading', rounds: [], entries: [] });
    Promise.all([
      listInspectionRounds(),
      searchInspections({
        roundId, customerCode: code, firstOnly: true, findings: true
      })
    ])
      .then(([rounds, entries]) => { if (active) setState({ status: 'ready', rounds, entries }); })
      .catch(() => { if (active) setState({ status: 'error', rounds: [], entries: [] }); });
    return () => { active = false; };
  }, [code, roundId]);

  const factory = factoryLabel(state.entries, code);
  const round = state.rounds.find((item) => item.id === roundId);
  const text = query.trim().toLowerCase();
  const vehicles = state.entries
    .filter((entry) => (!outcome || entryOutcome(entry) === outcome)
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
  const printVehicle = (entry) => run(`vehicle-${entry.id}`, async () => {
    setSigning({
      type: 'f003',
      data: await getInspection(entry.id),
      fileName: `F-MA-003_${entry.registrationPlate}_${entry.inspectionDate}.pdf`
    });
  });

  const loading = state.status === 'loading' && (
    <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลดประวัติ" /></Box>
  );
  const failed = state.status === 'error' && <Alert severity="error">โหลดประวัติไม่สำเร็จ กรุณาลองใหม่</Alert>;

  return (
    <Page className={page.root} title="ประวัติการตรวจเช็ค">
      <Container maxWidth="xl" disableGutters>
        <SectionHeader
          eyebrow="VEHICLE INSPECTION / HISTORY"
          title={round ? `${factory} · ${round.title}` : factory}
          description="ผลตรวจรายคันในรอบนี้"
          icon={<HistoryOutlinedIcon />}
          actions={(
            <Button
              variant="outlined"
              startIcon={<ArrowBackIcon />}
              onClick={() => history.push('/app/vehicle-inspection/history')}
            >
              กลับรายการบริษัท
            </Button>
          )}
        />
        {loading}
        {failed}
        {error && <Box mb={2}><Alert severity="error" role="alert">{error}</Alert></Box>}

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
                    InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField fullWidth variant="outlined" size="small" select label="หัวเอกสาร F-MA-008" value={vehicleGroup} onChange={(event) => setVehicleGroup(event.target.value)}>
                    {Object.entries(VEHICLE_GROUP_LABELS).map(([value, label]) => (
                      <MenuItem key={value} value={value} className={page.menuItem}>{`สรุปบันทึกการตรวจ${label}`}</MenuItem>
                    ))}
                  </TextField>
                </Grid>
              </Grid>
              <Box className={page.toolbar}>
                <Button
                  variant="outlined"
                  disabled={!round || state.entries.length === 0}
                  onClick={() => setSigning({
                    type: 'f008',
                    data: sheets(),
                    fileName: `F-MA-008_${code}_${round.year}_ครั้งที่${round.roundNumber}.pdf`
                  })}
                >
                  ดาวน์โหลด F-MA-008 PDF
                </Button>
                <Button
                  variant="outlined"
                  disabled={!round || state.entries.length === 0 || busy === 'excel'}
                  onClick={() => run('excel', async () => downloadWorkbook(
                    await correctionWorkbookBlob(sheets()), `F-MA-008_${code}_${round.year}_ครั้งที่${round.roundNumber}.xlsx`
                  ))}
                >
                  F-MA-008 Excel
                </Button>
              </Box>
            </Card>
            <Box>
              {[{ value: '', label: 'ทั้งหมด' }].concat(OUTCOMES).map((item) => (
                <Chip
                  key={item.value || 'all'}
                  className={classes.chip}
                  label={`${item.label} (${state.entries.filter((entry) => !item.value || entryOutcome(entry) === item.value).length})`}
                  color={outcome === item.value ? 'primary' : 'default'}
                  onClick={() => setOutcome(item.value)}
                  clickable
                />
              ))}
            </Box>
            {vehicles.length === 0 && <Typography color="textSecondary">ไม่มีผลตรวจตามตัวกรองนี้</Typography>}
            {vehicles.map((entry) => {
              const result = entryOutcome(entry);
              return (
                <Card className={classes.card} key={entry.id}>
                  <CardContent>
                    <Box className={classes.row}>
                      <Typography variant="h6" className={classes.plate}>
                        {entry.registrationPlate}
                        {entry.vehicleCode && ` · ${entry.vehicleCode}`}
                      </Typography>
                      <Chip size="small" className={classes[result]} label={OUTCOMES.find((item) => item.value === result).label} />
                    </Box>
                    <Typography variant="body2" color="textSecondary">
                      {`${entry.formType} · ตรวจ ${formatThaiInspectionDate(entry.inspectionDate)} · ผู้ตรวจ ${entry.recordedBy || '-'}`}
                    </Typography>
                    <Box className={page.actions}>
                      <Button onClick={() => history.push(`/app/vehicle-inspection/history/${entry.id}`)}>
                        ดูรายละเอียด
                      </Button>
                      <Button variant="outlined" disabled={busy === `vehicle-${entry.id}`} onClick={() => printVehicle(entry)}>
                        ดาวน์โหลด F-MA-003 PDF
                      </Button>
                    </Box>
                  </CardContent>
                </Card>
              );
            })}
          </>
        )}
      </Container>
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
