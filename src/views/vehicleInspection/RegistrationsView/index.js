import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useHistory } from 'react-router-dom';
import {
  Box, Button, Card, CardActionArea, CardContent, Chip, CircularProgress, Tab, Tabs,
  Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import AddIcon from '@material-ui/icons/Add';
import LocalShippingOutlinedIcon from '@material-ui/icons/LocalShippingOutlined';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { listRegistrations } from 'src/services/vehicleInspectionRecordService';
import { formatThaiInspectionDate } from '../vehicleInspectionDateUtils';
import useInspectionSession from '../useInspectionSession';

const useStyles = makeStyles((theme) => ({
  root: { minHeight: '100%', paddingTop: theme.spacing(3), paddingBottom: theme.spacing(3) },
  header: { marginBottom: theme.spacing(2) },
  tabs: { borderBottom: `1px solid ${theme.palette.divider}`, marginBottom: theme.spacing(2) },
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

/**
 * "ลงทะเบียนรถร่วมใหม่": waiting list of subcontract vehicles checked before they are taken on.
 * waitingForHr: the notification-center inbox of accepted vehicles AdminHR has not entered yet.
 */
function RegistrationsView({ waitingForHr }) {
  const classes = useStyles();
  const history = useHistory();
  const { canWrite, canApprove } = useInspectionSession();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState(canApprove ? 'approval' : 'fixing');

  useEffect(() => {
    listRegistrations(waitingForHr)
      .then(setRows)
      .catch(() => { setRows([]); setError('โหลดรายการลงทะเบียนไม่สำเร็จ กรุณาลองใหม่'); });
  }, [waitingForHr]);

  const visible = (rows || []).filter((row) => waitingForHr || registrationTab(row) === tab);
  const count = (value) => (rows || []).filter((row) => registrationTab(row) === value).length;

  return (
    <Page className={classes.root} title={waitingForHr ? 'รถร่วมใหม่รอบันทึก' : 'ลงทะเบียนรถร่วมใหม่'}>
      <Box px={{ xs: 1, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow={waitingForHr ? 'NOTIFICATIONS / NEW SUBCONTRACT' : 'VEHICLE INSPECTION / NEW SUBCONTRACT'}
          title={waitingForHr ? 'รถร่วมใหม่รอบันทึก' : 'ลงทะเบียนรถร่วมใหม่'}
          description={waitingForHr
            ? 'รถร่วมที่ Maintenance รับเข้าทำงานแล้ว กรอกเข้าระบบข้อมูลรถ แล้วกดยืนยันในรายการ'
            : 'ตรวจรถร่วมก่อนรับเข้าทำงาน หัวหน้ายืนยันแล้วส่งให้ AdminHR บันทึกเข้าระบบ'}
          icon={<LocalShippingOutlinedIcon />}
          actions={canWrite && !waitingForHr && (
            <Button
              color="primary"
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => history.push('/app/vehicle-inspection/registrations/new')}
            >
              ลงทะเบียนรถร่วมใหม่
            </Button>
          )}
        />
        {!waitingForHr && (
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
      </Box>
    </Page>
  );
}

RegistrationsView.propTypes = { waitingForHr: PropTypes.bool };
RegistrationsView.defaultProps = { waitingForHr: false };

export const HrRegistrationInboxView = () => <RegistrationsView waitingForHr />;

export default RegistrationsView;
