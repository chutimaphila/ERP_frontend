import React, { useCallback, useEffect, useState } from 'react';
import { useHistory } from 'react-router-dom';
import {
  Box, Card, CardActionArea, CardContent, Chip, CircularProgress, MenuItem, TextField, Typography,
  makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import HistoryOutlinedIcon from '@material-ui/icons/HistoryOutlined';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { fetchVehicleCustomers } from 'src/services/vehicleService';
import { searchInspections } from 'src/services/vehicleInspectionRecordService';
import { formatThaiInspectionDate, getBangkokDateString } from '../vehicleInspectionDateUtils';
import { factoryName, toCustomerOption } from '../planUtils';

const useStyles = makeStyles((theme) => ({
  root: { minHeight: '100%', paddingTop: theme.spacing(3), paddingBottom: theme.spacing(3) },
  header: { marginBottom: theme.spacing(2) },
  filters: { display: 'flex', flexWrap: 'wrap', marginBottom: theme.spacing(1) },
  filter: {
    minWidth: 150, flex: '1 1 150px', marginRight: theme.spacing(1), marginBottom: theme.spacing(1)
  },
  card: { marginBottom: theme.spacing(1.5) },
  chip: { marginRight: theme.spacing(1), marginTop: theme.spacing(0.5) }
}));

export const STATUS_LABELS = { PASSED: 'ผ่าน', PENDING_CORRECTION: 'รอแก้ไข' };

/** "ประวัติการตรวจเช็ค": entries of one date range (today by default), newest day first. */
function InspectionRecordsView() {
  const classes = useStyles();
  const history = useHistory();
  const today = getBangkokDateString();
  const [filters, setFilters] = useState({
    dateFrom: today, dateTo: today, customerCode: '', status: ''
  });
  const [customers, setCustomers] = useState([]);
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchVehicleCustomers()
      .then((rows) => setCustomers(rows.map(toCustomerOption)))
      .catch(() => setCustomers([]));
  }, []);

  const load = useCallback(async () => {
    setEntries(null);
    setError('');
    if (!filters.dateFrom || !filters.dateTo || filters.dateTo < filters.dateFrom) {
      setError('เลือกช่วงวันที่ให้ถูกต้อง');
      setEntries([]);
      return;
    }
    try {
      const rows = await searchInspections(filters);
      setEntries([...rows].sort((a, b) => b.inspectionDate.localeCompare(a.inspectionDate)));
    } catch (loadError) {
      setError(loadError.code === 'INVALID_REQUEST' ? 'ช่วงวันที่ต้องไม่เกิน 1 ปี' : 'โหลดประวัติไม่สำเร็จ กรุณาลองใหม่');
      setEntries([]);
    }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const setFilter = (key) => (event) => setFilters({ ...filters, [key]: event.target.value });

  return (
    <Page className={classes.root} title="ประวัติการตรวจเช็ค">
      <Box px={{ xs: 1, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION / HISTORY"
          title="ประวัติการตรวจเช็ค"
          description="ผลตรวจของวันนี้ และย้อนหลังตามช่วงวันที่"
          icon={<HistoryOutlinedIcon />}
        />
        <Box className={classes.filters}>
          <TextField className={classes.filter} label="ตั้งแต่วันที่" type="date" value={filters.dateFrom} onChange={setFilter('dateFrom')} InputLabelProps={{ shrink: true }} />
          <TextField className={classes.filter} label="ถึงวันที่" type="date" value={filters.dateTo} onChange={setFilter('dateTo')} InputLabelProps={{ shrink: true }} />
          <TextField className={classes.filter} select label="โรงงาน" value={filters.customerCode} onChange={setFilter('customerCode')}>
            <MenuItem value="">ทุกโรงงาน</MenuItem>
            {customers.map((customer) => (
              <MenuItem key={customer.code} value={customer.code}>{`${customer.code} · ${factoryName(customer)}`}</MenuItem>
            ))}
          </TextField>
          <TextField className={classes.filter} select label="สถานะ" value={filters.status} onChange={setFilter('status')}>
            <MenuItem value="">ทุกสถานะ</MenuItem>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <MenuItem key={value} value={value}>{label}</MenuItem>
            ))}
          </TextField>
        </Box>
        {error && <Box mb={2}><Alert severity="error" role="alert">{error}</Alert></Box>}
        {!entries && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลดประวัติ" /></Box>}
        {entries && entries.length === 0 && !error && (
          <Typography color="textSecondary">ไม่มีผลตรวจในช่วงนี้</Typography>
        )}
        {entries && entries.length > 0 && (
          <Typography variant="body2" color="textSecondary" gutterBottom>{`${entries.length} รายการ`}</Typography>
        )}
        {entries && entries.map((entry) => (
          <Card className={classes.card} key={entry.id}>
            <CardActionArea onClick={() => history.push(`/app/vehicle-inspection/history/${entry.id}`)}>
              <CardContent>
                <Box display="flex" justifyContent="space-between" flexWrap="wrap">
                  <Typography variant="h6">
                    {entry.registrationPlate}
                    {entry.vehicleCode && ` · ${entry.vehicleCode}`}
                  </Typography>
                  <Typography variant="body2">{formatThaiInspectionDate(entry.inspectionDate)}</Typography>
                </Box>
                <Typography variant="body2" color="textSecondary">
                  {`${entry.customerShortName || entry.customerFactory || entry.customerCode || 'ไม่ระบุโรงงาน'} · ${entry.formType} · ผู้บันทึก ${entry.recordedBy}`}
                </Typography>
                <Chip
                  className={classes.chip}
                  size="small"
                  color={entry.status === 'PASSED' ? 'primary' : 'secondary'}
                  label={STATUS_LABELS[entry.status] || entry.status}
                />
                {entry.isCorrection && <Chip className={classes.chip} size="small" variant="outlined" label="รายการแก้ไข" />}
              </CardContent>
            </CardActionArea>
          </Card>
        ))}
      </Box>
    </Page>
  );
}

export default InspectionRecordsView;
