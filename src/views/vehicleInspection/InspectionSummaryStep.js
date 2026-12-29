import React from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CardContent,
  TextField, Typography, makeStyles
} from '@material-ui/core';
import Alert from '@material-ui/lab/Alert';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import CheckCircleOutlineIcon from '@material-ui/icons/CheckCircleOutline';
import DirectionsBusOutlinedIcon from '@material-ui/icons/DirectionsBusOutlined';
import AddCircleOutlineIcon from '@material-ui/icons/AddCircleOutline';
import AssignmentTurnedInOutlinedIcon from '@material-ui/icons/AssignmentTurnedInOutlined';
import ErrorOutlineIcon from '@material-ui/icons/ErrorOutline';
import HowToRegOutlinedIcon from '@material-ui/icons/HowToRegOutlined';
import EventOutlinedIcon from '@material-ui/icons/EventOutlined';
import PersonOutlineOutlinedIcon from '@material-ui/icons/PersonOutlineOutlined';
import DateField from 'src/components/DateField';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import DriverSupportNotice from './DriverSupportNotice';
import ImageAttachments from './ImageAttachments';
import { INSPECTION_CHECKLIST_ITEMS } from './inspectionChecklist';
import {
  getChecklistProgress,
  requiresReinspection, validateFinalSubmission, validateReinspectionDate
} from './inspectionValidation';
import { formatThaiInspectionDate, formatThaiInspectionShortDate } from './vehicleInspectionDateUtils';

const useStyles = makeStyles((theme) => ({
  card: {
    marginTop: theme.spacing(1.5), minWidth: 0, borderRadius: 12, boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)'
  },
  sectionTitle: { fontWeight: 700, fontSize: 16 },
  sectionHead: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: theme.spacing(1)
  },
  sectionIcon: { fontSize: 22, marginRight: theme.spacing(1), color: theme.palette.text.secondary },
  countPill: {
    fontSize: 12, fontWeight: 700, borderRadius: 10, padding: '2px 10px', flexShrink: 0
  },
  badgeCount: {
    display: 'block', fontSize: 22, fontWeight: 700, lineHeight: 1.2
  },
  badgeLabel: { display: 'block', fontSize: 13, fontWeight: 600 },
  header: {
    display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: theme.spacing(1), flexWrap: 'wrap'
  },
  back: { minHeight: 40, color: theme.palette.text.secondary },
  brief: {
    marginTop: theme.spacing(0.5),
    padding: theme.spacing(2),
    borderRadius: 12,
    borderLeft: `4px solid ${theme.palette.primary.main}`,
    backgroundColor: '#F3F8FB'
  },
  briefTitle: {
    fontWeight: 700, fontSize: 17, color: theme.palette.primary.main, marginBottom: theme.spacing(1)
  },
  briefLine: {
    display: 'flex', alignItems: 'center', minWidth: 0, marginTop: theme.spacing(0.75)
  },
  briefIcon: {
    fontSize: 20, color: theme.palette.text.secondary, marginRight: theme.spacing(1), flexShrink: 0
  },
  briefStrong: { fontWeight: 600, overflowWrap: 'anywhere' },
  // three equal boxes across the full width; child margins instead of flex gap
  totals: { display: 'flex', width: '100%', marginTop: theme.spacing(1) },
  badge: {
    flex: '1 1 0',
    minWidth: 0,
    textAlign: 'center',
    borderRadius: 12,
    padding: theme.spacing(1.25, 0.5),
    fontWeight: 600,
    '& + &': { marginLeft: theme.spacing(1) }
  },
  value: { overflowWrap: 'anywhere', whiteSpace: 'pre-line' },
  success: { backgroundColor: 'rgba(76, 175, 80, 0.16)', color: '#2e7d32' },
  danger: { backgroundColor: 'rgba(239, 68, 68, 0.16)', color: '#b91c1c' },
  warning: { backgroundColor: 'rgba(251, 146, 60, 0.2)', color: '#c2410c' },
  issue: {
    padding: theme.spacing(1.5),
    minWidth: 0,
    marginTop: theme.spacing(1),
    borderRadius: 8,
    borderLeft: '3px solid #ef4444',
    backgroundColor: '#FEF6F6'
  },
  additionIssue: { borderLeftColor: '#fb923c', backgroundColor: '#FFF8F1' },
  issueTitle: { fontWeight: 600, lineHeight: 1.4, overflowWrap: 'anywhere' },
  issueHead: { display: 'flex', alignItems: 'flex-start', minWidth: 0 },
  issueNo: {
    width: 26,
    height: 26,
    borderRadius: '50%',
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing(1.25),
    fontSize: 13,
    fontWeight: 700,
    color: '#fff',
    backgroundColor: '#ef4444'
  },
  additionNo: { backgroundColor: '#fb923c' },
  // aligns details under the title, past the number circle
  issueBody: { marginLeft: 26 + theme.spacing(1.25), minWidth: 0 },
  tag: {
    display: 'inline-block',
    marginTop: theme.spacing(0.75),
    fontSize: 12,
    fontWeight: 600,
    borderRadius: 10,
    padding: '2px 10px',
    color: '#b91c1c',
    backgroundColor: '#fff',
    border: '1px solid rgba(239, 68, 68, 0.35)'
  },
  detail: {
    marginTop: theme.spacing(0.75), color: theme.palette.text.secondary, overflowWrap: 'anywhere', whiteSpace: 'pre-line'
  },
  field: { marginTop: theme.spacing(1.5) },
  actions: {
    display: 'flex', justifyContent: 'space-between', gap: theme.spacing(1), flexWrap: 'wrap', marginTop: theme.spacing(2)
  },
  action: { minHeight: 46 },
  errors: { marginTop: theme.spacing(1), paddingLeft: theme.spacing(2.5) }
}));

const joinParts = (parts) => parts.filter(Boolean).join('  ·  ');

function getReinspectionHelperText(dateError, showErrors, reinspectionDate, startDate) {
  if (dateError) return dateError;
  if (showErrors && !reinspectionDate) return 'กรุณาระบุวันที่ตรวจซ้ำ';
  if (reinspectionDate) return `วันที่ ${formatThaiInspectionDate(reinspectionDate)}`;
  return `เลือกวันที่ตั้งแต่ ${formatThaiInspectionDate(startDate)} เป็นต้นไป`;
}

function InspectionSummaryStep({
  round, vehicle, inspectionFormType, mileage, startDate, results, additions,
  reinspectionDate, remarks, processingCount, submission,
  showValidationErrors, submitting, onBack, onReinspectionDateChange,
  onRemarksChange, onCancel, onSubmit, onInspectNext, onBackToRounds
}) {
  const classes = useStyles();
  const user = useCurrentAppUser();
  const progress = getChecklistProgress(results);
  const correctionRequired = requiresReinspection(results, additions);
  const submissionData = {
    round,
    vehicle,
    mileage,
    inspectionFormType,
    startDate,
    results,
    additions,
    reinspectionDate,
    processingCount
  };
  const validation = validateFinalSubmission(submissionData);
  const dateError = correctionRequired && reinspectionDate
    ? validateReinspectionDate(reinspectionDate, startDate) : '';
  const failedItems = INSPECTION_CHECKLIST_ITEMS.filter((item) => results[item.id].result === 'FAIL');
  const sameType = vehicle.vehicleType === inspectionFormType;

  return (
    <Box data-testid="inspection-summary-step">
      <Box display="flex" justifyContent="flex-end">
        <Button className={classes.back} onClick={onBack} startIcon={<ArrowBackIcon />}>
          กลับไปแก้ไขผลตรวจ
        </Button>
      </Box>
      <Box className={classes.brief}>
        <Typography className={classes.briefTitle}>{round.title}</Typography>
        <Box className={classes.briefLine}>
          <DirectionsBusOutlinedIcon className={classes.briefIcon} />
          <Typography variant="body1" className={classes.briefStrong}>
            {joinParts([
              vehicle.registrationPlate,
              sameType ? vehicle.vehicleType : `${vehicle.vehicleType} (ตรวจแบบ ${inspectionFormType})`,
              vehicle.customerShortName || vehicle.customerFactory
            ])}
          </Typography>
        </Box>
        <Box className={classes.briefLine}>
          <PersonOutlineOutlinedIcon className={classes.briefIcon} />
          <Typography variant="body2">
            {joinParts([
              `พขร. ${vehicle.driverName || '-'}`,
              vehicle.drivingLicenseType && `ใบขับขี่ ${vehicle.drivingLicenseType}`
            ])}
          </Typography>
        </Box>
        <Box className={classes.briefLine}>
          <EventOutlinedIcon className={classes.briefIcon} />
          <Typography variant="body2">
            {joinParts([
              `เลขไมล์ ${mileage} กม.`,
              `วันที่ตรวจ ${formatThaiInspectionShortDate(startDate)}`
            ])}
          </Typography>
        </Box>
      </Box>

      <Card className={classes.card}>
        <CardContent>
          <Box display="flex" alignItems="center" mb={1}>
            <AssignmentTurnedInOutlinedIcon className={classes.sectionIcon} />
            <Typography className={classes.sectionTitle}>ผลการตรวจ</Typography>
          </Box>
          <Box className={classes.totals} aria-label="สรุปจำนวนผลตรวจ">
            <Typography className={`${classes.badge} ${classes.success}`} component="div">
              <span className={classes.badgeCount}>{progress.passed}</span>
              <span className={classes.badgeLabel}>ผ่าน</span>
            </Typography>
            <Typography className={`${classes.badge} ${classes.danger}`} component="div">
              <span className={classes.badgeCount}>{progress.failed}</span>
              <span className={classes.badgeLabel}>ไม่ผ่าน</span>
            </Typography>
            <Typography className={`${classes.badge} ${classes.warning}`} component="div">
              <span className={classes.badgeCount}>{additions.length}</span>
              <span className={classes.badgeLabel}>Addition</span>
            </Typography>
          </Box>
        </CardContent>
      </Card>

      <Card className={classes.card}>
        <CardContent>
          <Box className={classes.sectionHead}>
            <Box display="flex" alignItems="center">
              <ErrorOutlineIcon className={classes.sectionIcon} style={{ color: '#ef4444' }} />
              <Typography className={classes.sectionTitle}>รายการที่ไม่ผ่าน</Typography>
            </Box>
            {failedItems.length > 0 && (
              <span className={`${classes.countPill} ${classes.danger}`}>{`${failedItems.length} ข้อ`}</span>
            )}
          </Box>
          {failedItems.length === 0 ? (
            <Alert severity="success" icon={<CheckCircleOutlineIcon />}>ไม่มีรายการตรวจที่ไม่ผ่าน</Alert>
          ) : failedItems.map((item) => {
            const answer = results[item.id];
            return (
              <Box className={classes.issue} key={item.id}>
                <Box className={classes.issueHead}>
                  <span className={classes.issueNo} aria-label={`ข้อ ${item.id}`}>{item.id}</span>
                  <Typography variant="subtitle1" className={classes.issueTitle}>{item.label}</Typography>
                </Box>
                <Box className={classes.issueBody}>
                  {answer.problemType && <span className={classes.tag}>{answer.problemType}</span>}
                  <Typography className={classes.detail} variant="body2">
                    {answer.description || 'ไม่ได้ระบุรายละเอียด'}
                  </Typography>
                  <ImageAttachments attachments={answer.attachments} readOnly />
                </Box>
              </Box>
            );
          })}
        </CardContent>
      </Card>

      {additions.length > 0 && (
        <Card className={classes.card}>
          <CardContent>
            <Box className={classes.sectionHead}>
              <Box display="flex" alignItems="center">
                <AddCircleOutlineIcon className={classes.sectionIcon} style={{ color: '#fb923c' }} />
                <Typography className={classes.sectionTitle}>Addition</Typography>
              </Box>
              <span className={`${classes.countPill} ${classes.warning}`}>{`${additions.length} รายการ`}</span>
            </Box>
            {additions.map((addition, index) => (
              <Box className={`${classes.issue} ${classes.additionIssue}`} key={addition.id}>
                <Box className={classes.issueHead}>
                  <span className={`${classes.issueNo} ${classes.additionNo}`}>{index + 1}</span>
                  <Typography variant="subtitle1" className={classes.issueTitle}>{addition.name}</Typography>
                </Box>
                <Box className={classes.issueBody}>
                  <Typography className={classes.detail} variant="body2">{addition.description}</Typography>
                  <ImageAttachments attachments={addition.attachments} readOnly />
                </Box>
              </Box>
            ))}
          </CardContent>
        </Card>
      )}

      {correctionRequired && (
        <Card className={classes.card}>
          <CardContent>
            <Box display="flex" alignItems="center" mb={1}>
              <EventOutlinedIcon className={classes.sectionIcon} />
              <Typography className={classes.sectionTitle}>กำหนดวันตรวจซ้ำ</Typography>
            </Box>
            <DateField
              className={classes.field}
              fullWidth
              label="วันที่เข้าตรวจอีกครั้ง"
              variant="outlined"
              InputLabelProps={{ shrink: true }}
              inputProps={{ min: startDate, 'aria-label': 'วันที่เข้าตรวจอีกครั้ง' }}
              value={reinspectionDate}
              onChange={(event) => onReinspectionDateChange(event.target.value)}
              error={Boolean(dateError || (showValidationErrors && !reinspectionDate))}
              helperText={getReinspectionHelperText(
                dateError, showValidationErrors, reinspectionDate, startDate
              )}
            />
          </CardContent>
        </Card>
      )}

      <Card className={classes.card}>
        <CardContent>
          <Box display="flex" alignItems="center" mb={1}>
            <HowToRegOutlinedIcon className={classes.sectionIcon} />
            <Typography className={classes.sectionTitle}>ผู้ตรวจ</Typography>
          </Box>
          <Box>
            <Typography variant="body1" className={classes.briefStrong}>{(user && user.fullname) || '-'}</Typography>
          </Box>
        </CardContent>
      </Card>

      <Card className={classes.card}>
        <CardContent>
          <TextField
            fullWidth
            multiline
            rows={3}
            variant="outlined"
            label="หมายเหตุเพิ่มเติม"
            value={remarks}
            onChange={(event) => onRemarksChange(event.target.value)}
          />
        </CardContent>
      </Card>

      {correctionRequired && !submission && (
        <DriverSupportNotice className={classes.card} driverName={vehicle.driverName} />
      )}

      {submission && (
        <Alert className={classes.card} severity="success">
          บันทึกผลการตรวจจำลองเรียบร้อย — ยังไม่ได้บันทึกลงฐานข้อมูลจริง
          {' '}
          สถานะ:
          {submission.status === 'PASSED' ? 'ผ่าน' : 'รอแก้ไข'}
        </Alert>
      )}
      {showValidationErrors && !validation.valid && !submission && (
        <Alert className={classes.card} severity="error" role="alert">
          <Typography variant="subtitle2">กรุณาตรวจสอบข้อมูลก่อนบันทึกผล</Typography>
          <Box component="ul" className={classes.errors}>
            {validation.errors.slice(0, 8).map((error) => <li key={error}>{error}</li>)}
          </Box>
        </Alert>
      )}
      {processingCount > 0 && (
      <Alert severity="info">
        กำลังประมวลผลรูปภาพ
        {processingCount}
        {' '}
        รายการ
      </Alert>
      )}

      {submission ? (
        <Box className={classes.actions}>
          <Button className={classes.action} onClick={onBackToRounds}>กลับไปรอบตรวจ</Button>
          <Button className={classes.action} color="primary" variant="contained" onClick={onInspectNext}>
            ตรวจรถคันถัดไป
          </Button>
        </Box>
      ) : (
        <Box className={classes.actions}>
          <Button className={classes.action} variant="outlined" style={{ color: '#c62828', borderColor: '#c62828' }} onClick={onCancel}>
            ยกเลิกการตรวจ
          </Button>
          <Button
            className={classes.action}
            color="primary"
            variant="contained"
            onClick={onSubmit}
            disabled={submitting || processingCount > 0}
          >
            {submitting ? 'กำลังบันทึก…' : 'บันทึกผลการตรวจ'}
          </Button>
        </Box>
      )}
    </Box>
  );
}

InspectionSummaryStep.propTypes = {
  round: PropTypes.object.isRequired,
  vehicle: PropTypes.object.isRequired,
  inspectionFormType: PropTypes.string.isRequired,
  mileage: PropTypes.string.isRequired,
  startDate: PropTypes.string.isRequired,
  results: PropTypes.object.isRequired,
  additions: PropTypes.array.isRequired,
  reinspectionDate: PropTypes.string.isRequired,
  remarks: PropTypes.string.isRequired,
  processingCount: PropTypes.number.isRequired,
  submission: PropTypes.object,
  showValidationErrors: PropTypes.bool.isRequired,
  submitting: PropTypes.bool.isRequired,
  onBack: PropTypes.func.isRequired,
  onReinspectionDateChange: PropTypes.func.isRequired,
  onRemarksChange: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  onInspectNext: PropTypes.func.isRequired,
  onBackToRounds: PropTypes.func.isRequired
};
InspectionSummaryStep.defaultProps = { submission: null };

export default InspectionSummaryStep;
