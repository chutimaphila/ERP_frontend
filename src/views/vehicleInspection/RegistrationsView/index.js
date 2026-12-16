import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useHistory } from 'react-router-dom';
import {
  Box, Button, Card, CardActionArea, CardContent, Chip, CircularProgress, MenuItem, TextField,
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
  filter: { minWidth: 200, marginBottom: theme.spacing(2) },
  card: { marginBottom: theme.spacing(1.5) },
  chip: { marginRight: theme.spacing(1), marginTop: theme.spacing(0.5) }
}));

export const DECISION_LABELS = {
  pending: 'รอพิจารณา', accepted: 'รับเข้าทำงาน', rejected: 'ไม่รับ'
};
export const RESULT_LABELS = { PASSED: 'ผ่าน', PENDING_CORRECTION: 'ไม่ผ่าน' };

export function registrationStage(registration) {
  if (registration.decision !== 'accepted') return DECISION_LABELS[registration.decision];
  return registration.hrReceivedAt ? 'HR บันทึกเข้าระบบแล้ว' : 'รับเข้าทำงาน · รอ HR บันทึก';
}

/**
 * "ลงทะเบียนรถร่วมใหม่": waiting list of subcontract vehicles checked before they are taken on.
 * waitingForHr: the notification-center inbox of accepted vehicles AdminHR has not entered yet.
 */
function RegistrationsView({ waitingForHr }) {
  const classes = useStyles();
  const history = useHistory();
  const { canWrite } = useInspectionSession();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [decision, setDecision] = useState(waitingForHr ? '' : 'pending');

  useEffect(() => {
    listRegistrations(waitingForHr)
      .then(setRows)
      .catch(() => { setRows([]); setError('โหลดรายการลงทะเบียนไม่สำเร็จ กรุณาลองใหม่'); });
  }, [waitingForHr]);

  const visible = (rows || []).filter((row) => !decision || row.decision === decision);

  return (
    <Page className={classes.root} title={waitingForHr ? 'รถร่วมใหม่รอบันทึก' : 'ลงทะเบียนรถร่วมใหม่'}>
      <Box px={{ xs: 1, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow={waitingForHr ? 'NOTIFICATIONS / NEW SUBCONTRACT' : 'VEHICLE INSPECTION / NEW SUBCONTRACT'}
          title={waitingForHr ? 'รถร่วมใหม่รอบันทึก' : 'ลงทะเบียนรถร่วมใหม่'}
          description={waitingForHr
            ? 'รถร่วมที่ Maintenance รับเข้าทำงานแล้ว กรอกเข้าระบบข้อมูลรถ แล้วกดยืนยันในรายการ'
            : 'ตรวจรถร่วมก่อนรับเข้าทำงาน เมื่อรับแล้วส่งให้ AdminHR บันทึกเข้าระบบ'}
          icon={<LocalShippingOutlinedIcon />}
          actions={canWrite && !waitingForHr && (
            <Button
              color="primary"
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => history.push('/app/vehicle-inspection/registrations/new')}
            >
              ตรวจรถร่วมใหม่
            </Button>
          )}
        />
        {!waitingForHr && (
        <TextField
          className={classes.filter}
          select
          label="สถานะ"
          value={decision}
          onChange={(event) => setDecision(event.target.value)}
        >
          <MenuItem value="">ทั้งหมด</MenuItem>
          {Object.entries(DECISION_LABELS).map(([value, label]) => (
            <MenuItem key={value} value={value}>{label}</MenuItem>
          ))}
        </TextField>
        )}
        {error && <Box mb={2}><Alert severity="error" role="alert">{error}</Alert></Box>}
        {!rows && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลด" /></Box>}
        {rows && visible.length === 0 && !error && <Typography color="textSecondary">ไม่มีรายการ</Typography>}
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
