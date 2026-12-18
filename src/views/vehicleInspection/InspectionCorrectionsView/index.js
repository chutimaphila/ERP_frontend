import React, { useEffect, useMemo, useState } from 'react';
import { useHistory } from 'react-router-dom';
import {
  Box, Button, Card, CardActionArea, CardContent, Chip, CircularProgress, MenuItem, TextField,
  Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import BuildOutlinedIcon from '@material-ui/icons/BuildOutlined';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { searchInspections } from 'src/services/vehicleInspectionRecordService';
import { downloadWorkbook } from 'src/utils/xlsxExport';
import { printHtml } from 'src/utils/tripSheetExport';
import { listInspectionRounds } from '../inspectionRoundService';
import { formatThaiInspectionDate } from '../vehicleInspectionDateUtils';
import { VEHICLE_GROUP_LABELS } from '../planUtils';
import {
  buildCorrectionSheets, correctionSheetsHtml, correctionWorkbookBlob, findingsText
} from '../correctionSheet';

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
  card: { marginBottom: theme.spacing(1.5) },
  chip: { marginRight: theme.spacing(1), marginTop: theme.spacing(0.5) }
}));

export const CORRECTION_STATES = { waiting: 'รอนัดเข้าตรวจ', fixed: 'แก้ผ่านแล้ว' };

export const correctionState = (entry) => (
  entry.latestCorrection && entry.latestCorrection.status === 'PASSED' ? 'fixed' : 'waiting'
);

/** "รวมรายการแก้ไข": first inspections needing correction in a round, and its F-MA-008 export. */
function InspectionCorrectionsView() {
  const classes = useStyles();
  const history = useHistory();
  const [rounds, setRounds] = useState(null);
  const [roundId, setRoundId] = useState('');
  const [entries, setEntries] = useState(null);
  const [filters, setFilters] = useState({ customerCode: '', state: '', vehicleGroup: 'subcontract' });
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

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
    searchInspections({ roundId: Number(roundId), firstOnly: true, findings: true })
      .then((rows) => { if (active) setEntries(rows); })
      .catch(() => { if (active) { setEntries([]); setError('โหลดรายการแก้ไขไม่สำเร็จ กรุณาลองใหม่'); } });
    return () => { active = false; };
  }, [roundId]);

  const round = rounds && rounds.find((item) => String(item.id) === roundId);
  const factories = useMemo(() => {
    const byCode = new Map();
    (entries || []).forEach((entry) => {
      const name = entry.customerShortName || entry.customerFactory || entry.customerCode;
      if (entry.customerCode) byCode.set(entry.customerCode, name);
    });
    return [...byCode.entries()];
  }, [entries]);
  const inFactory = (entry) => !filters.customerCode || entry.customerCode === filters.customerCode;
  const corrections = (entries || []).filter((entry) => entry.status === 'PENDING_CORRECTION' && inFactory(entry)
    && (!filters.state || correctionState(entry) === filters.state));

  const exportSheets = () => buildCorrectionSheets(
    (entries || []).filter(inFactory), round, filters.vehicleGroup
  );

  const exportExcel = async () => {
    setExporting(true);
    try {
      downloadWorkbook(await correctionWorkbookBlob(exportSheets()), `F-MA-008_${round.year}_ครั้งที่${round.roundNumber}.xlsx`);
    } catch (exportError) {
      setError('สร้างไฟล์ Excel ไม่สำเร็จ');
    } finally {
      setExporting(false);
    }
  };

  const setFilter = (key) => (event) => setFilters({ ...filters, [key]: event.target.value });
  const canExport = Boolean(round) && entries && entries.some(inFactory);

  return (
    <Page className={classes.root} title="รวมรายการแก้ไข">
      <Box px={{ xs: 1, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION / CORRECTIONS"
          title="รวมรายการแก้ไข"
          description="รถที่ต้องแก้ไขในแต่ละรอบ และส่งออกสรุปบันทึกการตรวจ (F-MA-008)"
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
              <TextField className={classes.filter} select label="สถานะการแก้ไข" value={filters.state} onChange={setFilter('state')}>
                <MenuItem value="">ทั้งหมด</MenuItem>
                {Object.entries(CORRECTION_STATES).map(([value, label]) => (
                  <MenuItem key={value} value={value}>{label}</MenuItem>
                ))}
              </TextField>
            </Box>
            <Box className={classes.filters}>
              <TextField className={classes.filter} select label="หัวเอกสาร" value={filters.vehicleGroup} onChange={setFilter('vehicleGroup')}>
                {Object.entries(VEHICLE_GROUP_LABELS).map(([value, label]) => (
                  <MenuItem key={value} value={value}>{`สรุปบันทึกการตรวจ${label}`}</MenuItem>
                ))}
              </TextField>
              <Button className={classes.button} variant="outlined" disabled={!canExport} onClick={() => printHtml(correctionSheetsHtml(exportSheets()))}>
                PDF / พิมพ์
              </Button>
              <Button className={classes.button} variant="outlined" disabled={!canExport || exporting} onClick={exportExcel}>
                Excel
              </Button>
            </Box>
            <Typography variant="caption" color="textSecondary" component="p" gutterBottom>
              เอกสารแยกตามโรงงานและวันที่เข้าตรวจ มีรถทุกคันที่ตรวจ (รวมคันที่ผ่าน)
              ส่วน PDF ให้เลือก &quot;บันทึกเป็น PDF&quot; ในหน้าต่างพิมพ์
            </Typography>
          </>
        )}
        {error && <Box mb={2}><Alert severity="error" role="alert">{error}</Alert></Box>}
        {roundId && !entries && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลดรายการแก้ไข" /></Box>}
        {entries && corrections.length === 0 && !error && <Typography color="textSecondary">ไม่มีรายการแก้ไขตามตัวกรองนี้</Typography>}
        {corrections.map((entry) => {
          const state = correctionState(entry);
          return (
            <Card className={classes.card} key={entry.id}>
              <CardActionArea onClick={() => history.push(`/app/vehicle-inspection/history/${entry.id}`)}>
                <CardContent>
                  <Box display="flex" justifyContent="space-between" flexWrap="wrap">
                    <Typography variant="h6">
                      {entry.registrationPlate}
                      {entry.vehicleCode && ` · ${entry.vehicleCode}`}
                    </Typography>
                    <Typography variant="body2">{`ตรวจ ${formatThaiInspectionDate(entry.inspectionDate)}`}</Typography>
                  </Box>
                  <Typography variant="body2" color="textSecondary">
                    {entry.customerShortName || entry.customerFactory || entry.customerCode || 'ไม่ระบุโรงงาน'}
                  </Typography>
                  <Typography variant="body2">{findingsText(entry)}</Typography>
                  <Chip className={classes.chip} size="small" color={state === 'fixed' ? 'primary' : 'secondary'} label={CORRECTION_STATES[state]} />
                  {entry.reinspectionDate && (
                    <Chip className={classes.chip} size="small" variant="outlined" label={`นัดตรวจใหม่ ${formatThaiInspectionDate(entry.reinspectionDate)}`} />
                  )}
                </CardContent>
              </CardActionArea>
            </Card>
          );
        })}
      </Box>
    </Page>
  );
}

export default InspectionCorrectionsView;
