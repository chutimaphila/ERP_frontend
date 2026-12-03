import React from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CardContent, FormControl, FormControlLabel, Grid, Radio, RadioGroup,
  TextField, Typography, makeStyles
} from '@material-ui/core';
import Alert from '@material-ui/lab/Alert';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import CheckCircleOutlineIcon from '@material-ui/icons/CheckCircleOutline';
import ImageAttachments from './ImageAttachments';
import { INSPECTION_CHECKLIST_ITEMS } from './inspectionChecklist';
import {
  calculateInspectionStatus, getChecklistProgress, MANUAL_INSPECTORS,
  requiresReinspection, validateFinalSubmission, validateReinspectionDate
} from './inspectionValidation';
import { formatThaiInspectionDate } from './vehicleInspectionDateUtils';

const useStyles = makeStyles((theme) => ({
  card: { marginTop: theme.spacing(1.5), minWidth: 0 },
  header: {
    display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: theme.spacing(1), flexWrap: 'wrap'
  },
  back: { marginLeft: 'auto', minHeight: 44 },
  item: { minWidth: 0, padding: theme.spacing(0.75, 0) },
  label: { color: theme.palette.text.secondary },
  value: { overflowWrap: 'anywhere', whiteSpace: 'pre-line' },
  totals: {
    display: 'flex', flexWrap: 'wrap', gap: theme.spacing(1), marginTop: theme.spacing(1)
  },
  badge: { borderRadius: 999, padding: theme.spacing(0.5, 1.25), fontWeight: 600 },
  neutral: { backgroundColor: theme.palette.action.hover, color: theme.palette.text.primary },
  success: { backgroundColor: 'rgba(76, 175, 80, 0.16)', color: '#2e7d32' },
  danger: { backgroundColor: 'rgba(239, 68, 68, 0.16)', color: '#b91c1c' },
  warning: { backgroundColor: 'rgba(251, 146, 60, 0.2)', color: '#c2410c' },
  issue: { padding: theme.spacing(1.5, 0), minWidth: 0 },
  inspectorGroup: { display: 'flex', flexDirection: 'column' },
  inspectorOption: { minHeight: 44, margin: 0 },
  field: { marginTop: theme.spacing(1.5) },
  actions: {
    display: 'flex', justifyContent: 'space-between', gap: theme.spacing(1), flexWrap: 'wrap', marginTop: theme.spacing(2)
  },
  action: { minHeight: 46 },
  errors: { marginTop: theme.spacing(1), paddingLeft: theme.spacing(2.5) }
}));

function DataItem({ label, value }) {
  const classes = useStyles();
  return (
    <Grid item xs={12} sm={6}>
      <Box className={classes.item}>
        <Typography className={classes.label} variant="caption">{label}</Typography>
        <Typography className={classes.value} variant="body2">{value || '-'}</Typography>
      </Box>
    </Grid>
  );
}
DataItem.propTypes = { label: PropTypes.string.isRequired, value: PropTypes.node };

function getStatusLabel(status) {
  if (status === 'PASSED') return 'ผ่าน';
  if (status === 'PENDING_CORRECTION') return 'รอแก้ไข';
  if (status === 'DRAFT') return 'แบบร่าง';
  return 'รอข้อมูลให้ครบ';
}

function getInspectorRadioValue(inspector) {
  if (inspector.type === 'named') return inspector.name;
  if (inspector.type === 'other') return 'OTHER';
  return '';
}

function getInspectorFromSelection(value, inspector) {
  if (value === 'OTHER') {
    return { type: 'other', name: inspector.type === 'other' ? inspector.name : '' };
  }
  return { type: 'named', name: value };
}

function getReinspectionHelperText(dateError, showErrors, reinspectionDate, startDate) {
  if (dateError) return dateError;
  if (showErrors && !reinspectionDate) return 'กรุณาระบุวันที่ตรวจซ้ำ';
  if (reinspectionDate) return `วันที่ ${formatThaiInspectionDate(reinspectionDate)}`;
  return `เลือกวันที่ตั้งแต่ ${formatThaiInspectionDate(startDate)} เป็นต้นไป`;
}

function InspectionSummaryStep({
  round, vehicle, inspectionFormType, mileage, startDate, results, additions,
  inspector, reinspectionDate, remarks, processingCount, submission,
  showValidationErrors, submitting, onBack, onInspectorChange, onReinspectionDateChange,
  onRemarksChange, onSaveDraft, onSubmit, onInspectNext, onBackToRounds
}) {
  const classes = useStyles();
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
    inspector,
    reinspectionDate,
    processingCount
  };
  const validation = validateFinalSubmission(submissionData);
  const predictedStatus = submission
    ? submission.status : calculateInspectionStatus(submissionData);
  const dateError = correctionRequired && reinspectionDate
    ? validateReinspectionDate(reinspectionDate, startDate) : '';
  const failedItems = INSPECTION_CHECKLIST_ITEMS.filter((item) => results[item.id].result === 'FAIL');
  const sameType = vehicle.vehicleType === inspectionFormType;

  return (
    <Box data-testid="inspection-summary-step">
      <Card className={classes.card}>
        <CardContent>
          <Box className={classes.header}>
            <Typography variant="h6">ข้อมูลการตรวจ</Typography>
            <Button className={classes.back} onClick={onBack} startIcon={<ArrowBackIcon />}>
              กลับไปแก้ไขผลตรวจ
            </Button>
          </Box>
          <Grid container spacing={1}>
            <DataItem label="รอบการตรวจ" value={round.title} />
            <DataItem label="ทะเบียนรถ" value={vehicle.registrationPlate} />
            <DataItem label="พนักงานขับรถ" value={vehicle.driverName} />
            <DataItem
              label="ลูกค้า / โรงงาน"
              value={[vehicle.customerShortName, vehicle.customerFactory]
                .filter((value, index, names) => value && names.indexOf(value) === index).join(' / ')}
            />
            <DataItem label="ประเภทรถจาก ERP" value={vehicle.vehicleType} />
            {!sameType && <DataItem label="ประเภทแบบตรวจที่เลือก" value={inspectionFormType} />}
            <DataItem label="เลขไมล์" value={`${mileage} กม.`} />
            <DataItem label="วันที่เริ่มตรวจ" value={formatThaiInspectionDate(startDate)} />
          </Grid>
        </CardContent>
      </Card>

      <Card className={classes.card}>
        <CardContent>
          <Typography variant="h6">ผลการตรวจ</Typography>
          <Box className={classes.totals} aria-label="สรุปจำนวนผลตรวจ">
            <Typography className={`${classes.badge} ${classes.neutral}`} variant="body2">
              ทั้งหมด
              {progress.total}
              {' '}
              ข้อ
            </Typography>
            <Typography className={`${classes.badge} ${classes.success}`} variant="body2">
              ผ่าน
              {progress.passed}
            </Typography>
            <Typography className={`${classes.badge} ${classes.danger}`} variant="body2">
              ไม่ผ่าน
              {progress.failed}
            </Typography>
            <Typography className={`${classes.badge} ${classes.warning}`} variant="body2">
              Addition
              {additions.length}
            </Typography>
          </Box>
          <Typography variant="body2" color="textSecondary">
            สถานะที่คาดการณ์:
            {' '}
            {getStatusLabel(predictedStatus)}
          </Typography>
        </CardContent>
      </Card>

      <Card className={classes.card}>
        <CardContent>
          <Typography variant="h6">รายการที่ไม่ผ่าน</Typography>
          {failedItems.length === 0 ? (
            <Alert severity="success" icon={<CheckCircleOutlineIcon />}>ไม่มีรายการตรวจที่ไม่ผ่าน</Alert>
          ) : failedItems.map((item) => {
            const answer = results[item.id];
            return (
              <Box className={classes.issue} key={item.id}>
                <Typography variant="subtitle1">
                  ข้อ
                  {item.id}
                  {' '}
                  {item.label}
                </Typography>
                <Typography variant="body2">
                  ประเภทปัญหา:
                  {answer.problemType || '-'}
                </Typography>
                <Typography className={classes.value} variant="body2">
                  รายละเอียด:
                  {answer.description || '-'}
                </Typography>
                <ImageAttachments attachments={answer.attachments} readOnly />
              </Box>
            );
          })}
        </CardContent>
      </Card>

      {additions.length > 0 && (
        <Card className={classes.card}>
          <CardContent>
            <Typography variant="h6">Addition</Typography>
            {additions.map((addition) => (
              <Box className={classes.issue} key={addition.id}>
                <Typography variant="subtitle1">{addition.name}</Typography>
                <Typography className={classes.value} variant="body2">{addition.description}</Typography>
                <ImageAttachments attachments={addition.attachments} readOnly />
              </Box>
            ))}
          </CardContent>
        </Card>
      )}

      {correctionRequired && (
        <Card className={classes.card}>
          <CardContent>
            <Typography variant="h6">กำหนดวันตรวจซ้ำ</Typography>
            <TextField
              className={classes.field}
              fullWidth
              type="date"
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
          <Typography variant="h6">ผู้ตรวจ</Typography>
          <FormControl component="fieldset" fullWidth>
            <RadioGroup
              className={classes.inspectorGroup}
              value={getInspectorRadioValue(inspector)}
              onChange={(event) => onInspectorChange(
                getInspectorFromSelection(event.target.value, inspector)
              )}
              aria-label="ผู้ตรวจ"
            >
              {MANUAL_INSPECTORS.map((name) => (
                <FormControlLabel className={classes.inspectorOption} key={name} value={name} control={<Radio color="primary" />} label={name} />
              ))}
              <FormControlLabel className={classes.inspectorOption} value="OTHER" control={<Radio color="primary" />} label="อื่น ๆ (ระบุชื่อ)" />
            </RadioGroup>
          </FormControl>
          {inspector.type === 'other' && (
            <TextField
              className={classes.field}
              fullWidth
              variant="outlined"
              label="ชื่อ-นามสกุลผู้ตรวจ"
              value={inspector.name}
              onChange={(event) => onInspectorChange({ type: 'other', name: event.target.value })}
              error={showValidationErrors && !inspector.name.trim()}
              helperText={showValidationErrors && !inspector.name.trim() ? 'กรุณาระบุชื่อ-นามสกุลผู้ตรวจ' : ''}
            />
          )}
          {showValidationErrors && !inspector.type && <Typography color="error" role="alert">กรุณาเลือกผู้ตรวจ</Typography>}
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
          <Button className={classes.action} variant="outlined" onClick={onSaveDraft}>บันทึกแบบร่าง</Button>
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
  inspector: PropTypes.shape({ type: PropTypes.string, name: PropTypes.string }).isRequired,
  reinspectionDate: PropTypes.string.isRequired,
  remarks: PropTypes.string.isRequired,
  processingCount: PropTypes.number.isRequired,
  submission: PropTypes.object,
  showValidationErrors: PropTypes.bool.isRequired,
  submitting: PropTypes.bool.isRequired,
  onBack: PropTypes.func.isRequired,
  onInspectorChange: PropTypes.func.isRequired,
  onReinspectionDateChange: PropTypes.func.isRequired,
  onRemarksChange: PropTypes.func.isRequired,
  onSaveDraft: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  onInspectNext: PropTypes.func.isRequired,
  onBackToRounds: PropTypes.func.isRequired
};
InspectionSummaryStep.defaultProps = { submission: null };

export default InspectionSummaryStep;
