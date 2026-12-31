import React, { useCallback, useEffect, useState } from 'react';
import { useHistory } from 'react-router-dom';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import {
  Box, Button, Card, Container, CardActionArea, CardContent, Chip, CircularProgress, Dialog,
  DialogActions,
  DialogContent, DialogTitle, Tab, Tabs,
  Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import AddIcon from '@material-ui/icons/Add';
import LocalShippingOutlinedIcon from '@material-ui/icons/LocalShippingOutlined';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { listRegistrations, receiveRegistration } from 'src/services/vehicleInspectionRecordService';
import { formatThaiInspectionDate, formatThaiInspectionDateTime } from '../vehicleInspectionDateUtils';
import { PLAN_NOTICE_CHANGED_EVENT } from '../PlanNoticeBadge';
import { waitingForHr } from '../registrationNotices';
import useInspectionSession from '../useInspectionSession';
import usePageStyles from '../pageStyles';

const useStyles = makeStyles((theme) => ({
  tabs: {
    borderBottom: `1px solid ${theme.palette.divider}`, margin: theme.spacing(2, 0)
  },
  card: { marginBottom: theme.spacing(1.5), borderRadius: 12 },
  chip: { marginRight: theme.spacing(1), marginTop: theme.spacing(0.5) }
}));

export const RESULT_LABELS = { PASSED: 'ผ่าน', PENDING_CORRECTION: 'ไม่ผ่าน' };

export const REGISTRATION_TABS = [
  { value: 'fixing', label: 'รอแก้ไข' },
  { value: 'approval', label: 'รอหัวหน้ายืนยัน' },
  { value: 'hr', label: 'รอ HR ยืนยัน' },
  { value: 'done', label: 'ยืนยันแล้ว' },
  { value: 'rejected', label: 'ไม่รับ' }
];

/** Where a registration is: failed checks wait for a fix, passed ones for a Supervisor, then HR. */
export function registrationTab(registration) {
  if (registration.decision === 'rejected') return 'rejected';
  if (registration.decision === 'accepted') return registration.hrReceivedAt ? 'done' : 'hr';
  return registration.result === 'PASSED' ? 'approval' : 'fixing';
}

export const registrationStage = (registration) => (
  REGISTRATION_TABS.find((tab) => tab.value === registrationTab(registration)).label
);

/** Loads the list; a failed refresh keeps the rows already on screen. */
function useQuietList(setRows, setError, message) {
  const isMountedRef = useIsMountedRef();
  return useCallback(() => listRegistrations()
    .then((rows) => { if (isMountedRef.current) { setRows(rows); setError(''); } })
    .catch(() => {
      if (!isMountedRef.current) return;
      setRows((rows) => rows || []);
      setError(message);
    }), [isMountedRef, setRows, setError, message]);
}

/** "ลงทะเบียนรถเข้าใหม่": vehicles checked before they are taken on, by stage. */
function RegistrationsView() {
  const classes = useStyles();
  const page = usePageStyles();
  const history = useHistory();
  const { canWrite, canApprove } = useInspectionSession();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useSessionState('registrations.tab', canApprove ? 'approval' : 'fixing');

  const load = useQuietList(setRows, setError, 'โหลดรายการลงทะเบียนไม่สำเร็จ กรุณาลองใหม่');
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, rows !== null);

  const visible = (rows || []).filter((row) => registrationTab(row) === tab);
  const count = (value) => (rows || []).filter((row) => registrationTab(row) === value).length;

  return (
    <Page className={page.root} title="ลงทะเบียนรถเข้าใหม่">
      <Container maxWidth="xl" disableGutters>
        <SectionHeader
          eyebrow="VEHICLE INSPECTION / NEW VEHICLE"
          title="ตรวจสภาพรถก่อนรับเข้าใช้งาน"
          description="ตรวจสภาพรถ 32 ข้อก่อนรับเข้าวิ่งงาน หัวหน้ายืนยันแล้วส่งให้ AdminHR บันทึกเข้าระบบ"
          icon={<LocalShippingOutlinedIcon />}
          actions={canWrite && (
            <Button
              color="primary"
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => history.push('/app/vehicle-inspection/registrations/new')}
            >
              เพิ่มรถเข้าใหม่
            </Button>
          )}
        />
        {(
          <Tabs
            className={classes.tabs}
            value={tab}
            onChange={(event, value) => setTab(value)}
            indicatorColor="primary"
            textColor="primary"
            variant="scrollable"
            scrollButtons="auto"
          >
            {REGISTRATION_TABS.map((item) => (
              <Tab key={item.value} value={item.value} label={`${item.label} (${rows ? count(item.value) : '-'})`} />
            ))}
          </Tabs>
        )}
        {error && <Box mb={2}><Alert severity="error" role="alert">{error}</Alert></Box>}
        {!rows && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลด" /></Box>}
        {rows && visible.length === 0 && !error && <Typography color="textSecondary">ไม่มีรายการในแท็บนี้</Typography>}
        {visible.map((row) => (
          <Card className={classes.card} key={row.id}>
            <CardActionArea onClick={() => history.push(`/app/vehicle-inspection/registrations/${row.id}`)}>
              <CardContent>
                <Box display="flex" justifyContent="space-between" flexWrap="wrap">
                  <Typography variant="h6">
                    {row.registrationPlate}
                    {row.province && ` ${row.province}`}
                  </Typography>
                  <Typography variant="body2">{formatThaiInspectionDate(row.inspectionDate)}</Typography>
                </Box>
                <Typography variant="body2" color="textSecondary">
                  {`พขร. ${row.driverName} · ${row.formType} · ผู้ตรวจ ${row.recordedBy}`}
                </Typography>
                {row.customerName && (
                  <Typography variant="body2" color="textSecondary">{`บริษัทที่จะวิ่งงาน ${row.customerName}`}</Typography>
                )}
                <Chip
                  className={classes.chip}
                  size="small"
                  color={row.result === 'PASSED' ? 'primary' : 'secondary'}
                  label={`ผลตรวจ ${RESULT_LABELS[row.result]}`}
                />
                <Chip className={classes.chip} size="small" variant="outlined" label={registrationStage(row)} />
              </CardContent>
            </CardActionArea>
          </Card>
        ))}
      </Container>
    </Page>
  );
}

const HR_TABS = [{ value: 'waiting', label: 'รอยืนยัน' }, { value: 'done', label: 'ยืนยันแล้ว' }];

/**
 * "รถเข้าใหม่รอบันทึก" (Admin, AdminHR, AdminIT): vehicles a Supervisor accepted. HR enters each
 * into the vehicle data by hand, then confirms here; the inspection team sees the confirmation.
 */
export function HrRegistrationInboxView() {
  const classes = useStyles();
  const page = usePageStyles();
  const history = useHistory();
  const { canReceive, csrfToken } = useInspectionSession();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useSessionState('hr-registrations.tab', 'waiting');
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useQuietList(setRows, setError, 'โหลดรายการไม่สำเร็จ กรุณาลองใหม่');
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, rows !== null && !busy);

  const waiting = waitingForHr(rows || []);
  const done = (rows || []).filter((row) => row.hrReceivedAt)
    .sort((a, b) => b.hrReceivedAt.localeCompare(a.hrReceivedAt));
  const shown = tab === 'waiting' ? waiting : done;

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await receiveRegistration(confirming.id, csrfToken);
      window.dispatchEvent(new Event(PLAN_NOTICE_CHANGED_EVENT));
      setConfirming(null);
      await load();
    } catch (receiveError) {
      setError(receiveError.code === 'CONFLICT'
        ? 'รายการนี้ถูกยืนยันไปแล้ว รีเฟรชเพื่อดูสถานะล่าสุด'
        : 'ยืนยันไม่สำเร็จ กรุณาลองใหม่');
      setConfirming(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page className={page.root} title="รถเข้าใหม่รอบันทึกเข้าระบบ">
      <Container maxWidth="xl" disableGutters>
        <SectionHeader
          eyebrow="NOTIFICATIONS / NEW SUBCONTRACT"
          title="รถเข้าใหม่รอบันทึกเข้าระบบ"
          description="รถเข้าใหม่ที่หัวหน้า Maintenance ยืนยันแล้ว กรอกเข้าระบบข้อมูลรถ แล้วกดยืนยัน"
          icon={<LocalShippingOutlinedIcon />}
        />
        <Tabs className={classes.tabs} value={tab} onChange={(event, value) => setTab(value)} indicatorColor="primary" textColor="primary" variant="fullWidth">
          {HR_TABS.map((item) => (
            <Tab
              key={item.value}
              value={item.value}
              label={`${item.label} (${rows ? (item.value === 'waiting' ? waiting : done).length : '-'})`}
            />
          ))}
        </Tabs>
        {error && <Box mb={2}><Alert severity="error" role="alert">{error}</Alert></Box>}
        {!rows && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลด" /></Box>}
        {rows && shown.length === 0 && <Typography color="textSecondary">ไม่มีรายการในแท็บนี้</Typography>}
        {shown.map((row) => (
          <Card className={classes.card} key={row.id}>
            <CardContent>
              <Box display="flex" justifyContent="space-between" flexWrap="wrap">
                <Typography variant="h6">
                  {row.registrationPlate}
                  {row.province && ` ${row.province}`}
                </Typography>
                <Typography variant="body2">{`ตรวจ ${formatThaiInspectionDate(row.inspectionDate)}`}</Typography>
              </Box>
              <Typography variant="body2" color="textSecondary">
                {`พขร. ${row.driverName} · ${row.formType} · ผู้ตรวจ ${row.recordedBy}`}
              </Typography>
              {row.customerName && (
                <Typography variant="body2" color="textSecondary">
                  {`บริษัทที่จะวิ่งงาน ${row.customerName}${row.mileage === null || row.mileage === undefined ? '' : ` · เลขไมล์ ${row.mileage.toLocaleString('th-TH')} กม.`}`}
                </Typography>
              )}
              <Typography variant="body2" color="textSecondary">
                {`หัวหน้ายืนยัน ${row.decidedBy || '-'}${row.decidedAt ? ` · ${formatThaiInspectionDateTime(row.decidedAt)}` : ''}`}
              </Typography>
              {row.result !== 'PASSED' && (
                <Chip className={classes.chip} size="small" color="secondary" label="ยังมีข้อที่ไม่ผ่าน" />
              )}
              {row.hrReceivedAt && (
                <Chip
                  className={classes.chip}
                  size="small"
                  color="primary"
                  label={`บันทึกเข้าระบบโดย ${row.hrReceivedBy || '-'} · ${formatThaiInspectionDateTime(row.hrReceivedAt)}`}
                />
              )}
              <Box className={page.actions}>
                <Button onClick={() => history.push(`/app/vehicle-inspection/registrations/${row.id}`)}>ดูผลตรวจ</Button>
                {canReceive && !row.hrReceivedAt && (
                  <Button variant="contained" color="primary" onClick={() => setConfirming(row)}>
                    ยืนยันบันทึกเข้าระบบแล้ว
                  </Button>
                )}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Container>
      <Dialog open={Boolean(confirming)} onClose={() => !busy && setConfirming(null)} fullWidth maxWidth="xs">
        <DialogTitle>ยืนยันบันทึกเข้าระบบแล้ว</DialogTitle>
        <DialogContent>
          <Typography>
            {confirming && `ยืนยันว่ากรอกรถ ${confirming.registrationPlate} เข้าระบบข้อมูลรถแล้ว? ระบบจะแจ้ง Maintenance ว่าทะเบียนนี้ยืนยันแล้ว`}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(null)} disabled={busy}>ยกเลิก</Button>
          <Button color="primary" variant="contained" onClick={confirm} disabled={busy}>ยืนยัน</Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}

export default RegistrationsView;
