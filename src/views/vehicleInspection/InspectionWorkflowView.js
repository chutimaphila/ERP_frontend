import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Step,
  StepLabel,
  Stepper,
  Typography,
  makeStyles,
  useMediaQuery,
  useTheme
} from '@material-ui/core';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import Page from 'src/components/Page';
import { getVehicleByPlate } from 'src/services/vehicleInspectionService';
import VehicleInformationStep, { mapVehicleTypeToFormType } from './VehicleInformationStep';
import VehicleSearchStep from './VehicleSearchStep';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    boxSizing: 'border-box',
    minHeight: '100%',
    minWidth: 0,
    padding: theme.spacing(3, 0),
    [theme.breakpoints.down('xs')]: { paddingTop: theme.spacing(2) }
  },
  context: {
    marginTop: theme.spacing(1),
    padding: theme.spacing(1.5),
    borderRadius: theme.spacing(1),
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${theme.palette.divider}`,
    overflowWrap: 'anywhere'
  },
  stepper: { backgroundColor: 'transparent', padding: theme.spacing(2, 0) },
  actions: {
    display: 'flex', justifyContent: 'space-between', gap: theme.spacing(1), marginTop: theme.spacing(2), flexWrap: 'wrap'
  },
  action: { minHeight: 44 },
  placeholder: { marginTop: theme.spacing(2), minWidth: 0 }
}));

const stepLabels = ['เลือกรถ', 'ข้อมูล', 'ตรวจเช็ค', 'สรุป'];

export function isValidMileage(value) {
  return typeof value === 'string' && /^\d+$/.test(value) && Number.isSafeInteger(Number(value));
}

function getVehicleDetailErrorMessage(error) {
  if (error && error.code === 'AUTHENTICATION_REQUIRED') return 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่';
  if (error && error.code === 'ACCESS_FORBIDDEN') return 'บัญชีนี้ไม่มีสิทธิ์ vehicle.read';
  if (error && error.code === 'INVALID_RESPONSE') return 'ระบบส่งข้อมูลยานพาหนะในรูปแบบที่ไม่ถูกต้อง';
  return 'ไม่สามารถโหลดข้อมูลยานพาหนะได้ กรุณาลองเลือกรายการอีกครั้ง';
}

function InspectionWorkflowView({ initialRound, onBackToRounds }) {
  const classes = useStyles();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('xs'));
  const selectionSequence = useRef(0);
  const mounted = useRef(true);
  const [round] = useState(initialRound);
  const [activeStep, setActiveStep] = useState(0);
  const [vehicle, setVehicle] = useState(null);
  const [startTime, setStartTime] = useState(null);
  const [mileage, setMileage] = useState('');
  const [inspectionFormType, setInspectionFormType] = useState('');
  const [formTypeTouched, setFormTypeTouched] = useState(false);
  const [mileageError, setMileageError] = useState('');
  const [selectionLoadingId, setSelectionLoadingId] = useState('');
  const [selectionError, setSelectionError] = useState('');
  const [discardAction, setDiscardAction] = useState(null);

  useEffect(() => () => {
    mounted.current = false;
    selectionSequence.current += 1;
  }, []);

  const loadVehicle = async (result) => {
    selectionSequence.current += 1;
    const requestId = selectionSequence.current;
    setVehicle(null);
    setStartTime(null);
    setMileage('');
    setMileageError('');
    setInspectionFormType('');
    setFormTypeTouched(false);
    setSelectionError('');
    setSelectionLoadingId(result.vehicleId);
    try {
      const detail = await getVehicleByPlate(result.registrationPlate);
      if (!mounted.current || selectionSequence.current !== requestId) return;
      if (!detail) {
        setSelectionError('ไม่พบข้อมูลทะเบียนรถนี้แล้ว กรุณาค้นหาใหม่');
        return;
      }
      setVehicle(detail);
      setInspectionFormType(mapVehicleTypeToFormType(detail.vehicleType));
      setStartTime(new Date());
      setActiveStep(1);
    } catch (error) {
      if (!mounted.current || selectionSequence.current !== requestId) return;
      setSelectionError(getVehicleDetailErrorMessage(error));
    } finally {
      if (mounted.current && selectionSequence.current === requestId) setSelectionLoadingId('');
    }
  };

  const handleSelectVehicle = (result) => {
    if (vehicle && vehicle.vehicleId === result.vehicleId) {
      setActiveStep(1);
      return;
    }
    if (vehicle && (mileage || formTypeTouched)) {
      setDiscardAction({ type: 'select', result });
      return;
    }
    loadVehicle(result);
  };

  const handleMileageChange = (value) => {
    setMileage(value);
    if (value !== '' && !isValidMileage(value)) {
      setMileageError('เลขไมล์ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป');
    } else {
      setMileageError('');
    }
  };

  const handleStartInspection = () => {
    if (!vehicle) return;
    if (!isValidMileage(mileage)) {
      setMileageError(mileage === ''
        ? 'กรุณาระบุเลขไมล์'
        : 'เลขไมล์ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป');
      return;
    }
    if (!inspectionFormType) return;
    setActiveStep(2);
  };

  const handleExit = () => {
    const hasUnsavedInput = Boolean(mileage || formTypeTouched);
    if (hasUnsavedInput) {
      setDiscardAction({ type: 'leave' });
      return;
    }
    selectionSequence.current += 1;
    onBackToRounds();
  };

  const handleConfirmDiscard = () => {
    const action = discardAction;
    setDiscardAction(null);
    if (!action) return;
    if (action.type === 'leave') {
      selectionSequence.current += 1;
      onBackToRounds();
      return;
    }
    loadVehicle(action.result);
  };

  const goBack = () => {
    if (activeStep > 0) setActiveStep((step) => step - 1);
  };

  return (
    <Page className={classes.root} title="ตรวจเช็คยานพาหนะ">
      <Box px={{ xs: 2, sm: 3 }}>
        <Box display="flex" alignItems="flex-start" justifyContent="space-between" flexWrap="wrap" gridGap={8}>
          <Box minWidth={0}>
            <Typography variant="h3" color="textPrimary">ตรวจเช็คยานพาหนะ</Typography>
            <Typography color="textSecondary">Workflow ตรวจยานพาหนะ</Typography>
          </Box>
          <Button className={classes.action} onClick={handleExit} startIcon={<ArrowBackIcon />}>
            กลับไปยังรอบตรวจ
          </Button>
        </Box>

        <Card className={classes.context}>
          <CardContent>
            <Typography variant="subtitle1">รอบตรวจที่เลือก</Typography>
            <Typography variant="body1">{round.title}</Typography>
            {round.remarks && (
              <Typography color="textSecondary" variant="body2">
                หมายเหตุ:
                {' '}
                {round.remarks}
              </Typography>
            )}
            <Typography variant="caption" color="textSecondary">
              Development preview: รอบตรวจและข้อมูลฟอร์มยังไม่ถูกบันทึกลงฐานข้อมูล
            </Typography>
          </CardContent>
        </Card>

        <Stepper className={classes.stepper} activeStep={activeStep} orientation={isMobile ? 'vertical' : 'horizontal'}>
          {stepLabels.map((label) => <Step key={label}><StepLabel>{label}</StepLabel></Step>)}
        </Stepper>

        <Box display={activeStep === 0 ? 'block' : 'none'}>
          <VehicleSearchStep
            onSelectVehicle={handleSelectVehicle}
            selectionLoadingId={selectionLoadingId}
            selectionError={selectionError}
          />
        </Box>

        {activeStep === 1 && vehicle && (
          <VehicleInformationStep
            vehicle={vehicle}
            startTime={startTime}
            mileage={mileage}
            inspectionFormType={inspectionFormType}
            onMileageChange={handleMileageChange}
            onFormTypeChange={(value) => {
              setInspectionFormType(value);
              setFormTypeTouched(true);
            }}
            onBack={goBack}
            onStart={handleStartInspection}
            mileageError={mileageError}
          />
        )}

        {activeStep === 2 && (
          <Card className={classes.placeholder}>
            <CardContent>
              <Typography variant="h5" gutterBottom>รายการตรวจเช็ค</Typography>
              <Typography color="textSecondary">
                ส่วนนี้เป็น placeholder สำหรับ checklist 32 ข้อใน phase ถัดไป
                ยังไม่มี checklist หรือการบันทึกผล
              </Typography>
              <Typography variant="body2" color="textSecondary">
                แบบตรวจ:
                {' '}
                {inspectionFormType}
                {' · เลขไมล์: '}
                {mileage}
                {' กม.'}
              </Typography>
            </CardContent>
          </Card>
        )}

        {activeStep === 3 && (
          <Card className={classes.placeholder}>
            <CardContent>
              <Typography variant="h5" gutterBottom>สรุปผลตรวจ</Typography>
              {vehicle && (
                <Typography variant="body2" color="textPrimary">
                  {vehicle.registrationPlate}
                  {' · '}
                  {inspectionFormType}
                  {' · '}
                  {mileage}
                  {' กม.'}
                </Typography>
              )}
              <Typography color="textSecondary">
                หน้าสรุปนี้เป็น placeholder เท่านั้น ยังไม่มีการบันทึกหรือส่งข้อมูล
              </Typography>
            </CardContent>
          </Card>
        )}

        {activeStep > 0 && (
          <Box className={classes.actions}>
            <Button className={classes.action} onClick={goBack}>ย้อนกลับ</Button>
            {activeStep === 2 && (
              <Button className={classes.action} color="primary" variant="contained" onClick={() => setActiveStep(3)}>
                ไปหน้าสรุป
              </Button>
            )}
          </Box>
        )}
      </Box>
      <Dialog open={Boolean(discardAction)} onClose={() => setDiscardAction(null)}>
        <DialogTitle>ยืนยันการละทิ้งข้อมูลตรวจ</DialogTitle>
        <DialogContent>
          <Typography color="textSecondary">
            ข้อมูลใน workflow นี้ยังไม่ถูกบันทึก หากดำเนินการต่อ ข้อมูลที่กรอกไว้จะหายไป
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDiscardAction(null)}>กลับไปแก้ไขต่อ</Button>
          <Button color="secondary" onClick={handleConfirmDiscard}>
            ละทิ้งและดำเนินการต่อ
          </Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}

InspectionWorkflowView.propTypes = {
  initialRound: PropTypes.shape({
    id: PropTypes.string.isRequired,
    year: PropTypes.number.isRequired,
    roundNumber: PropTypes.number.isRequired,
    title: PropTypes.string.isRequired,
    remarks: PropTypes.string
  }).isRequired,
  onBackToRounds: PropTypes.func.isRequired
};

export default InspectionWorkflowView;
