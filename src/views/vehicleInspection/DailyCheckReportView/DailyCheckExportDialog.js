import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, LinearProgress, MenuItem,
  TextField, Typography
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import DateField from 'src/components/DateField';
import { dailyCheckErrorCode } from 'src/services/dailyCheckService';
import { downloadWorkbook, workbookBlob } from 'src/utils/xlsxExport';
import { exportTable } from '../historyUtils';
import { formatThaiInspectionDate } from '../vehicleInspectionDateUtils';
import {
  DAILY_EXPORT_COLUMNS, MAX_EXPORT_DAYS, MAX_PDF_CHECKS, dailyExportRows, dayList,
  loadChecks, loadDetails, saveDailyPdf
} from './dailyCheckExport';

/** Period and company of a daily check export; kind: 'excel' or 'pdf' (F-MA-003 per check). */
function DailyCheckExportDialog({
  kind, companies, company: initialCompany, date, today, errorText, onClose
}) {
  const [company, setCompany] = useState(initialCompany);
  const [from, setFrom] = useState(date);
  const [to, setTo] = useState(date);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const cancelled = useRef(false);
  useEffect(() => () => { cancelled.current = true; }, []);

  const days = dayList(from, to);
  let problem = '';
  if (!from || !to || from > to) problem = 'วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด';
  else if (to > today) problem = 'เลือกได้ไม่เกินวันนี้';
  else if (days.length > MAX_EXPORT_DAYS) problem = `เลือกได้ไม่เกิน ${MAX_EXPORT_DAYS} วันต่อครั้ง`;

  const run = async () => {
    const isCancelled = () => cancelled.current;
    const step = (label) => (done, total) => {
      if (!isCancelled()) setProgress({ label, done, total });
    };
    setError('');
    step('กำลังโหลดผลตรวจ')(0, 1);
    try {
      const found = await loadChecks(company ? [company] : companies, days, step('กำลังโหลดผลตรวจ'), isCancelled);
      if (isCancelled()) return;
      const name = `${company || 'ทุกบริษัท'}_${from === to ? from : `${from}_ถึง_${to}`}`;
      if (found.length === 0) {
        setError('ไม่มีผลตรวจในช่วงเวลาที่เลือก');
      } else if (kind === 'excel') {
        const rows = dailyExportRows(found, formatThaiInspectionDate);
        const blob = await workbookBlob(exportTable(DAILY_EXPORT_COLUMNS, rows), 'ตรวจรถประจำวัน');
        if (isCancelled()) return;
        downloadWorkbook(blob, `รายงานตรวจรถประจำวัน_${name}.xlsx`);
        onClose();
        return;
      } else if (found.length > MAX_PDF_CHECKS) {
        setError(`มีผลตรวจ ${found.length} คัน เกิน ${MAX_PDF_CHECKS} คันต่อไฟล์ กรุณาลดช่วงเวลาหรือเลือกบริษัทเดียว`);
      } else {
        const entries = await loadDetails(found, step('กำลังโหลดรายละเอียด'), isCancelled);
        if (isCancelled()) return;
        await saveDailyPdf(entries, `F-MA-003_ตรวจรถประจำวัน_${name}.pdf`, step('กำลังสร้างเอกสาร'), isCancelled);
        if (isCancelled()) return;
        onClose();
        return;
      }
    } catch (exportError) {
      if (isCancelled()) return;
      // a driver who resends a check gives it a new id
      setError(dailyCheckErrorCode(exportError) === 'NOT_FOUND'
        ? 'มีผลตรวจถูกส่งใหม่ระหว่างส่งออก กรุณาลองอีกครั้ง'
        : errorText(exportError));
    }
    setProgress(null);
  };

  const field = {
    fullWidth: true, variant: 'outlined', size: 'small', disabled: Boolean(progress)
  };
  const dateField = {
    ...field, InputLabelProps: { shrink: true }, inputProps: { max: today }
  };

  return (
    <Dialog open onClose={progress ? undefined : onClose} maxWidth="sm" fullWidth aria-labelledby="daily-export-title">
      <DialogTitle id="daily-export-title">{kind === 'pdf' ? 'ส่งออก PDF F-MA-003' : 'ส่งออก Excel ตรวจรถประจำวัน'}</DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <DateField {...dateField} label="ตั้งแต่วันที่" value={from} onChange={(event) => setFrom(event.target.value)} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <DateField {...dateField} label="ถึงวันที่" value={to} onChange={(event) => setTo(event.target.value)} />
          </Grid>
          <Grid item xs={12}>
            <TextField
              {...field}
              select
              label="บริษัท"
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              InputLabelProps={{ shrink: true }}
              SelectProps={{ displayEmpty: true }}
            >
              <MenuItem value="">{`ทุกบริษัท (${companies.length})`}</MenuItem>
              {companies.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
            </TextField>
          </Grid>
        </Grid>
        <Box mt={2}>
          <Typography variant="body2" color="textSecondary">
            {kind === 'pdf'
              ? `1 คันต่อ 1 หน้า ไม่เกิน ${MAX_PDF_CHECKS} คันต่อไฟล์ และไม่เกิน ${MAX_EXPORT_DAYS} วันต่อครั้ง`
              : `ไม่เกิน ${MAX_EXPORT_DAYS} วันต่อครั้ง ถ้าเลือกทุกบริษัทหลายวันอาจใช้เวลาหลายนาที`}
          </Typography>
        </Box>
        {(problem || error) && <Box mt={2}><Alert severity={problem ? 'warning' : 'error'} role="alert">{problem || error}</Alert></Box>}
        {progress && (
          <Box mt={2}>
            <Typography variant="body2" role="status">{`${progress.label} ${progress.done}/${progress.total}`}</Typography>
            <LinearProgress variant="determinate" value={(progress.done * 100) / progress.total} />
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ยกเลิก</Button>
        <Button variant="contained" color="primary" disabled={Boolean(problem || progress)} onClick={run}>
          {kind === 'pdf' ? 'ดาวน์โหลด PDF' : 'ดาวน์โหลดไฟล์ Excel'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

DailyCheckExportDialog.propTypes = {
  kind: PropTypes.oneOf(['excel', 'pdf']).isRequired,
  companies: PropTypes.arrayOf(PropTypes.string).isRequired,
  company: PropTypes.string.isRequired,
  date: PropTypes.string.isRequired,
  today: PropTypes.string.isRequired,
  errorText: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
};

export default DailyCheckExportDialog;
