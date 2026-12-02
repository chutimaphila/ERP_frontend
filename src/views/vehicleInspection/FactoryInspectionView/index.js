import React, { useRef, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  Grid,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import searchMockVehicleByPlate from './vehicleLookupMock';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    boxSizing: 'border-box',
    minHeight: '100%',
    minWidth: 0,
    paddingTop: theme.spacing(3),
    paddingBottom: theme.spacing(3)
  },
  subtitle: {
    marginTop: theme.spacing(0.5)
  },
  card: {
    boxSizing: 'border-box',
    marginTop: theme.spacing(2),
    maxWidth: '100%',
    minWidth: 0
  },
  fieldLabel: {
    color: theme.palette.text.secondary,
    marginBottom: theme.spacing(0.5)
  },
  fieldValue: {
    minWidth: 0,
    overflowWrap: 'anywhere'
  },
  loading: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.5),
    minWidth: 0
  },
  loadingText: {
    flex: '1 1 180px',
    minWidth: 0,
    overflowWrap: 'anywhere'
  },
  responsiveAlert: {
    maxWidth: '100%',
    minWidth: 0,
    '& .MuiAlert-message': {
      minWidth: 0,
      overflowWrap: 'anywhere'
    }
  },
  searchButton: {
    minHeight: 44
  },
  resetButton: {
    minHeight: 44,
    [theme.breakpoints.down('sm')]: {
      width: '100%'
    }
  }
}));

const vehicleFields = [
  { key: 'driverName', label: 'พนักงานขับรถ' },
  { key: 'customerFactory', label: 'ลูกค้า/โรงงาน' },
  { key: 'registrationPlate', label: 'ทะเบียนรถ' },
  { key: 'drivingLicenseType', label: 'ประเภทใบขับขี่' }
];

function FactoryInspectionView() {
  const classes = useStyles();
  const requestSequence = useRef(0);
  const [registrationPlate, setRegistrationPlate] = useState('');
  const [lookupState, setLookupState] = useState('initial');
  const [vehicle, setVehicle] = useState(null);
  const [validationError, setValidationError] = useState('');

  const handlePlateChange = (event) => {
    requestSequence.current += 1;
    setRegistrationPlate(event.target.value);
    setLookupState('initial');
    setVehicle(null);
    setValidationError('');
  };

  const handleSearch = async (event) => {
    event.preventDefault();
    const normalizedPlate = registrationPlate.trim();

    setVehicle(null);
    setValidationError('');
    if (!normalizedPlate) {
      requestSequence.current += 1;
      setRegistrationPlate('');
      setLookupState('initial');
      setValidationError('กรุณากรอกทะเบียนรถ');
      return;
    }

    const requestId = requestSequence.current + 1;
    requestSequence.current = requestId;
    setRegistrationPlate(normalizedPlate);
    setLookupState('loading');

    try {
      const result = await searchMockVehicleByPlate(normalizedPlate);
      if (requestSequence.current !== requestId) return;

      if (!result) {
        setLookupState('not-found');
        return;
      }

      setVehicle(result);
      setLookupState('success');
    } catch (error) {
      if (requestSequence.current !== requestId) return;
      setLookupState('error');
    }
  };

  const handleReset = () => {
    requestSequence.current += 1;
    setRegistrationPlate('');
    setLookupState('initial');
    setVehicle(null);
    setValidationError('');
  };

  const missingFields = vehicleFields.filter((field) => (
    !vehicle || !String(vehicle[field.key] || '').trim()
  ));

  return (
    <Page className={classes.root} title="ตรวจเช็คยานพาหนะ">
      <Container maxWidth="md">
        <Box mb={3}>
          <Typography variant="h3" color="textPrimary">
            ตรวจเช็คยานพาหนะ
          </Typography>
          <Typography className={classes.subtitle} variant="body2" color="textSecondary">
            ค้นหาทะเบียนรถเพื่อเริ่มการตรวจเช็ค
          </Typography>
        </Box>

        <Alert className={classes.responsiveAlert} severity="info">
          หน้าจอนี้ใช้ข้อมูลจำลองสำหรับพัฒนาเท่านั้น ยังไม่ได้เชื่อมต่อฐานข้อมูลหรือระบบจริง
        </Alert>

        <Card className={classes.card}>
          <CardContent>
            <form onSubmit={handleSearch} noValidate>
              <Grid container spacing={2} alignItems="flex-start">
                <Grid item xs={12} sm={9}>
                  <TextField
                    fullWidth
                    id="vehicle-registration-plate"
                    label="ทะเบียนรถ"
                    variant="outlined"
                    value={registrationPlate}
                    onChange={handlePlateChange}
                    error={Boolean(validationError)}
                    helperText={validationError}
                    inputProps={{ 'aria-label': 'ทะเบียนรถ' }}
                  />
                </Grid>
                <Grid item xs={12} sm={3}>
                  <Button
                    className={classes.searchButton}
                    fullWidth
                    type="submit"
                    color="primary"
                    variant="contained"
                    disabled={lookupState === 'loading'}
                  >
                    ค้นหา
                  </Button>
                </Grid>
                <Grid item xs={12}>
                  <Button
                    className={classes.resetButton}
                    type="button"
                    color="default"
                    variant="outlined"
                    onClick={handleReset}
                    disabled={lookupState === 'initial' && !registrationPlate && !validationError}
                  >
                    ล้างการค้นหา
                  </Button>
                </Grid>
              </Grid>
            </form>
          </CardContent>
        </Card>

        {lookupState === 'loading' && (
          <Card className={classes.card}>
            <CardContent className={classes.loading}>
              <CircularProgress size={22} aria-label="กำลังค้นหาทะเบียนรถ" />
              <Typography className={classes.loadingText} variant="body2" color="textSecondary">
                กำลังค้นหาข้อมูลยานพาหนะจำลอง...
              </Typography>
            </CardContent>
          </Card>
        )}

        {lookupState === 'not-found' && (
          <Box className={classes.card}>
            <Alert className={classes.responsiveAlert} severity="warning">
              ไม่พบข้อมูลทะเบียนรถในชุดข้อมูลจำลอง
            </Alert>
          </Box>
        )}

        {lookupState === 'error' && (
          <Box className={classes.card}>
            <Alert className={classes.responsiveAlert} severity="error">
              เกิดข้อผิดพลาดระหว่างค้นหาข้อมูลจำลอง กรุณาลองอีกครั้ง
            </Alert>
          </Box>
        )}

        {lookupState === 'success' && vehicle && (
          <>
            <Card className={classes.card} data-testid="vehicle-information">
              <CardContent>
                <Typography variant="h5" gutterBottom>
                  ข้อมูลยานพาหนะ
                </Typography>
                <Grid container spacing={2}>
                  {vehicleFields.map((field) => (
                    <Grid item xs={12} sm={6} key={field.key}>
                      <Typography className={classes.fieldLabel} variant="body2">
                        {field.label}
                      </Typography>
                      <Typography className={classes.fieldValue} variant="body1" color="textPrimary">
                        {vehicle[field.key] || '-'}
                      </Typography>
                    </Grid>
                  ))}
                </Grid>
              </CardContent>
            </Card>

            {missingFields.length > 0 && (
              <Box className={classes.card}>
                <Alert className={classes.responsiveAlert} severity="warning">
                  ข้อมูลที่เชื่อมโยงยังไม่ครบ:
                  {' '}
                  {missingFields.map((field) => field.label).join(', ')}
                </Alert>
              </Box>
            )}

            <Card className={classes.card}>
              <CardContent>
                <Typography variant="h5" gutterBottom>
                  รายการตรวจสภาพ 32 ข้อ
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  ส่วนนี้เป็น placeholder สำหรับแบบตรวจในอนาคต ยังไม่มีคำถามหรือการบันทึกผลตรวจ
                </Typography>
              </CardContent>
            </Card>
          </>
        )}
      </Container>
    </Page>
  );
}

export default FactoryInspectionView;
