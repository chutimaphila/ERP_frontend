import React, {
  useCallback, useEffect, useRef, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import AssignmentTurnedInOutlinedIcon from '@material-ui/icons/AssignmentTurnedInOutlined';
import ChevronLeftIcon from '@material-ui/icons/ChevronLeft';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import DateField from 'src/components/DateField';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import {
  dailyCheckErrorCode, fetchDailyCheck, fetchDailyCheckCompanies, fetchDailyChecks
} from 'src/services/dailyCheckService';
import { bangkokToday } from 'src/views/departmentModules/TripManagementView/tripRows';
import { shiftDate } from 'src/views/departmentModules/TripManagementView/dayGrid';
import usePageStyles from '../pageStyles';
import DailyCheckExportDialog from './DailyCheckExportDialog';
import { VEHICLE_TYPES, failedItemText } from './dailyCheckExport';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    boxSizing: 'border-box',
    minHeight: '100%',
    minWidth: 0,
    padding: theme.spacing(3, 0),
    [theme.breakpoints.down('xs')]: { paddingTop: theme.spacing(2) }
  },
  header: { marginBottom: theme.spacing(2) },
  filters: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    padding: theme.spacing(2),
    marginBottom: theme.spacing(2),
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.spacing(1.5),
    boxShadow: theme.shadows[1],
    '& > *': { margin: theme.spacing(0.5, 1.5, 0.5, 0) }
  },
  company: { minWidth: 220, flex: '1 1 220px' },
  dateBar: { display: 'flex', alignItems: 'center' },
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing(1)
  },
  summary: { '& > *': { margin: theme.spacing(0, 1, 1, 0) } },
  exports: {
    marginTop: 0,
    marginBottom: theme.spacing(1),
    marginLeft: 'auto',
    [theme.breakpoints.down('xs')]: { width: '100%' }
  },
  tableCard: { overflowX: 'auto' },
  row: { cursor: 'pointer' },
  failed: { margin: 0, paddingLeft: theme.spacing(2) },
  empty: { textAlign: 'center', padding: theme.spacing(5, 2) },
  details: { marginBottom: theme.spacing(2), '& > *': { marginBottom: theme.spacing(0.5) } },
  itemFailed: { backgroundColor: theme.palette.error.light, '& td': { color: theme.palette.error.contrastText } }
}));

const ERRORS = {
  PERMISSION_DENIED: 'คุณไม่มีสิทธิ์ดูรายงานตรวจรถประจำวัน',
  TRIP_SERVICE_UNAVAILABLE: 'เชื่อมต่อระบบ Driver Support ไม่ได้ในขณะนี้ ลองใหม่อีกครั้ง',
  TRIP_ACCESS_UNAVAILABLE: 'เชื่อมต่อระบบ Driver Support ไม่ได้ในขณะนี้ ลองใหม่อีกครั้ง'
};
const errorText = (error) => ERRORS[dailyCheckErrorCode(error)] || 'โหลดข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง';

function FailedItems({ items, className }) {
  if (items.length === 0) return '—';
  return (
    <ul className={className}>
      {items.map((item) => (
        <li key={`${item.no}-${item.name}`}>
          {failedItemText(item)}
        </li>
      ))}
    </ul>
  );
}

FailedItems.propTypes = {
  items: PropTypes.arrayOf(PropTypes.object).isRequired,
  className: PropTypes.string
};
FailedItems.defaultProps = { className: undefined };

function DetailDialog({ id, onClose, onGone }) {
  const classes = useStyles();
  const [state, setState] = useState({ loading: true, check: null, error: null });

  useEffect(() => {
    let active = true;
    setState({ loading: true, check: null, error: null });
    fetchDailyCheck(id)
      .then((check) => active && setState({ loading: false, check, error: null }))
      .catch((error) => {
        if (!active) return;
        if (dailyCheckErrorCode(error) === 'NOT_FOUND') {
          onGone();
          return;
        }
        setState({ loading: false, check: null, error: errorText(error) });
      });
    return () => { active = false; };
  }, [id, onGone]);

  const { loading, check, error } = state;
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        {check ? `${check.busNo || ''} ${check.plate || ''}`.trim() || 'ผลตรวจรถ' : 'ผลตรวจรถ'}
      </DialogTitle>
      <DialogContent dividers>
        {loading && <Box textAlign="center" py={3}><CircularProgress size={28} /></Box>}
        {error && <Alert severity="error">{error}</Alert>}
        {check && (
          <>
            <Box className={classes.details}>
              <Typography variant="body2">{`คนขับ: ${check.driver.name || '—'}${check.driver.employeeCode ? ` (${check.driver.employeeCode})` : ''}`}</Typography>
              <Typography variant="body2">{`เวลาส่ง: ${check.submittedAtThai || '—'} น.`}</Typography>
              <Typography variant="body2">{`ประเภทรถ: ${VEHICLE_TYPES[check.vehicleType] || check.vehicleType || '—'} · ใบขับขี่: ${check.licenseType || '—'}`}</Typography>
              <Typography variant="body2">{`เลขไมล์: ${Number.isInteger(check.odometer) ? check.odometer.toLocaleString('th-TH') : '—'}`}</Typography>
              <Typography variant="body2">{`แบบฟอร์ม: ${check.formVersion || '—'}`}</Typography>
              {check.addition && <Typography variant="body2">{`เพิ่มเติม: ${check.addition}`}</Typography>}
            </Box>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>ข้อ</TableCell>
                  <TableCell>รายการ</TableCell>
                  <TableCell>ผล</TableCell>
                  <TableCell>หมายเหตุ</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(check.items || []).map((item) => (
                  <TableRow key={`${item.no}-${item.name}`} className={item.passed ? undefined : classes.itemFailed}>
                    <TableCell>{item.no || '—'}</TableCell>
                    <TableCell>{item.name || '—'}</TableCell>
                    <TableCell>{item.passed ? 'ผ่าน' : 'ไม่ผ่าน'}</TableCell>
                    <TableCell>{item.note || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ปิด</Button>
      </DialogActions>
    </Dialog>
  );
}

DetailDialog.propTypes = {
  id: PropTypes.number.isRequired,
  onClose: PropTypes.func.isRequired,
  onGone: PropTypes.func.isRequired
};

export default function DailyCheckReportView() {
  const page = usePageStyles();
  const classes = useStyles();
  const today = bangkokToday();
  const [companies, setCompanies] = useState({ loading: true, list: [], error: null });
  const [company, setCompany] = useSessionState('daily-checks.company', '');
  const [date, setDate] = useSessionState('daily-checks.date', today);
  const [result, setResult] = useState({ loading: false, rows: null, error: null });
  const [exporting, setExporting] = useState('');
  const [openId, setOpenId] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    let active = true;
    fetchDailyCheckCompanies()
      .then((list) => active && setCompanies({ loading: false, list, error: null }))
      .catch((error) => active
        && setCompanies({ loading: false, list: [], error: errorText(error) }));
    return () => { active = false; };
  }, []);

  const load = useCallback(() => {
    if (!company || !date) return undefined;
    let active = true;
    setResult((current) => ({ ...current, loading: true, error: null }));
    fetchDailyChecks({ company, date })
      .then((rows) => active && setResult({ loading: false, rows, error: null }))
      .catch((error) => active
        && setResult({ loading: false, rows: null, error: errorText(error) }));
    return () => { active = false; };
  }, [company, date]);

  useEffect(() => load(), [load]);

  const shown = useRef(null);
  shown.current = result.rows;
  useEffect(() => () => { shown.current = undefined; }, []);
  useAutoRefresh(() => {
    const before = result.rows;
    fetchDailyChecks({ company, date })
      .then((next) => {
        // other filters or a reload meanwhile
        if (shown.current === before) setResult({ loading: false, rows: next, error: null });
      })
      .catch((error) => {
        if (shown.current === before) setResult((now) => ({ ...now, error: errorText(error) }));
      });
  }, Boolean(result.rows) && !result.loading);

  const closeGone = useCallback(() => {
    setOpenId(null);
    setNotice('ผลตรวจนี้ถูกส่งใหม่แล้ว โหลดรายการใหม่ให้แล้ว');
    load();
  }, [load]);

  const rows = result.rows || [];
  const failedCount = rows.filter((row) => !row.passed).length;

  return (
    <Page className={classes.root} title="รายงานตรวจรถประจำวัน">
      <Box px={{ xs: 2, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION / DAILY CHECK"
          title="รายงานตรวจรถประจำวัน"
          description="ผลตรวจรถก่อนออกวิ่งที่ พขร. ส่งจากระบบ Driver Support"
          icon={<AssignmentTurnedInOutlinedIcon />}
        />

        <Box className={classes.filters}>
          <TextField
            select
            className={classes.company}
            label="บริษัท"
            variant="outlined"
            size="small"
            value={company}
            disabled={companies.loading}
            onChange={(event) => setCompany(event.target.value)}
            helperText={companies.loading ? 'กำลังโหลดรายชื่อบริษัท...' : undefined}
          >
            {companies.list.length === 0 && <MenuItem value="" disabled>ไม่มีรายชื่อบริษัท</MenuItem>}
            {companies.list.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
          </TextField>
          <div className={classes.dateBar}>
            <IconButton size="small" aria-label="วันก่อนหน้า" onClick={() => setDate(shiftDate(date, -1))}>
              <ChevronLeftIcon />
            </IconButton>
            <DateField
              label="วันที่"
              variant="outlined"
              size="small"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              InputLabelProps={{ shrink: true }}
              inputProps={{ max: today }}
            />
            <IconButton
              size="small"
              aria-label="วันถัดไป"
              disabled={date >= today}
              onClick={() => setDate(shiftDate(date, 1))}
            >
              <ChevronRightIcon />
            </IconButton>
          </div>
          <Button variant="outlined" color="primary" onClick={load} disabled={result.loading || !company}>
            โหลดใหม่
          </Button>
        </Box>

        {companies.error && <Box mb={2}><Alert severity="error">{companies.error}</Alert></Box>}
        {result.error && <Box mb={2}><Alert severity="error">{result.error}</Alert></Box>}
        {notice && <Box mb={2}><Alert severity="info" onClose={() => setNotice(null)}>{notice}</Alert></Box>}

        <Box className={classes.toolbar}>
          <Box className={classes.summary}>
            {company && result.rows && (
              <>
                <Chip label={`ส่งผลตรวจ ${rows.length} คัน`} />
                <Chip label={`ผ่าน ${rows.length - failedCount}`} style={{ color: '#2e7d32' }} variant="outlined" />
                <Chip label={`ไม่ผ่าน ${failedCount}`} color={failedCount > 0 ? 'secondary' : 'default'} variant="outlined" />
              </>
            )}
          </Box>
          <Box className={`${page.exports} ${classes.exports}`}>
            <Button
              variant="contained"
              color="primary"
              disabled={companies.list.length === 0}
              onClick={() => setExporting('excel')}
            >
              ส่งออก Excel
            </Button>
            <Button
              variant="outlined"
              color="primary"
              disabled={companies.list.length === 0}
              onClick={() => setExporting('pdf')}
            >
              <span>
                {'ส่งออก PDF '}
                <span className={page.docCode}>F-MA-003</span>
              </span>
            </Button>
          </Box>
        </Box>

        {!company && !companies.loading && !companies.error && (
          <Card className={classes.empty}>
            <Typography color="textSecondary">เลือกบริษัทเพื่อดูผลตรวจรถประจำวัน</Typography>
          </Card>
        )}
        {company && result.loading && !result.rows && (
          <Box textAlign="center" py={5}><CircularProgress size={32} /></Box>
        )}
        {company && result.rows && (
          rows.length === 0 ? (
            <Card className={classes.empty}>
              <Typography color="textSecondary">ยังไม่มี พขร. ส่งผลตรวจรถของวันนี้</Typography>
            </Card>
          ) : (
            <Card className={classes.tableCard}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>เบอร์รถ</TableCell>
                    <TableCell>ทะเบียน</TableCell>
                    <TableCell>พขร.</TableCell>
                    <TableCell>เวลาส่ง</TableCell>
                    <TableCell>ผล</TableCell>
                    <TableCell>ข้อที่ไม่ผ่าน</TableCell>
                    <TableCell>เพิ่มเติม</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow
                      key={`${row.busNo}-${row.driver.employeeCode}-${row.id}`}
                      hover
                      className={classes.row}
                      onClick={() => row.id && setOpenId(row.id)}
                    >
                      <TableCell>{row.busNo || '—'}</TableCell>
                      <TableCell>{row.plate || '—'}</TableCell>
                      <TableCell>{row.driver.name || '—'}</TableCell>
                      <TableCell>{row.submittedAtThai || '—'}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={row.passed ? 'ผ่าน' : 'ไม่ผ่าน'}
                          color={row.passed ? 'primary' : 'secondary'}
                          variant={row.passed ? 'outlined' : 'default'}
                        />
                      </TableCell>
                      <TableCell>
                        <FailedItems items={row.failedItems} className={classes.failed} />
                      </TableCell>
                      <TableCell>{row.addition || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )
        )}
      </Box>
      {exporting && (
        <DailyCheckExportDialog
          kind={exporting}
          companies={companies.list}
          company={company}
          date={date}
          today={today}
          errorText={errorText}
          onClose={() => setExporting('')}
        />
      )}
      {openId && <DetailDialog id={openId} onClose={() => setOpenId(null)} onGone={closeGone} />}
    </Page>
  );
}
