import React, { useRef, useState } from 'react';
import PropTypes from 'prop-types';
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
import getVehicleByPlate from 'src/services/vehicleInspectionService';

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
  fieldCard: {
    boxSizing: 'border-box',
    backgroundColor: theme.palette.background.default,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.spacing(1),
    height: '100%',
    minWidth: 0,
    overflowWrap: 'anywhere',
    padding: theme.spacing(1.5)
  },
  fieldLabel: {
    color: theme.palette.text.secondary,
    marginBottom: theme.spacing(0.5)
  },
  fieldValue: {
    minWidth: 0,
    overflowWrap: 'anywhere'
  },
  customerShortName: {
    fontWeight: theme.typography.fontWeightMedium
  },
  registrationValue: {
    color: theme.palette.primary.dark,
    fontWeight: theme.typography.fontWeightMedium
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
  { key: 'customerFactory', label: 'บริษัทที่วิ่งงาน' },
  { key: 'registrationPlate', label: 'ทะเบียนรถ' },
  { key: 'drivingLicenseType', label: 'ประเภทใบขับขี่' }
];

function hasText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function getLookupErrorMessage(error) {
  if (error && error.code === 'INVALID_REGISTRATION') {
    return 'ทะเบียนรถไม่ถูกต้อง กรุณาตรวจสอบข้อมูลและลองอีกครั้ง';
  }
  if (error && error.code === 'AUTHENTICATION_REQUIRED') {
    return 'ไม่พบ ERP session หรือ session หมดอายุ กรุณาเข้าสู่ระบบใหม่';
  }
  if (error && error.code === 'ACCESS_FORBIDDEN') {
    return 'บัญชีนี้ไม่มีสิทธิ์ vehicle.read สำหรับค้นหายานพาหนะ';
  }
  if (error && error.code === 'INVALID_RESPONSE') {
    return 'ระบบส่งข้อมูลยานพาหนะกลับมาในรูปแบบที่ไม่ถูกต้อง';
  }
  if (error && error.code === 'API_CONFIGURATION_ERROR') {
    return 'การตั้งค่าการเชื่อมต่อ API ไม่พร้อมใช้งาน';
  }
  if (error && (error.code === 'SERVER_ERROR' || error.status === 500)) {
    return 'ระบบค้นหายานพาหนะขัดข้อง กรุณาลองใหม่ภายหลัง';
  }
  return 'ไม่สามารถเชื่อมต่อระบบค้นหายานพาหนะได้ กรุณาลองอีกครั้ง';
}

function FactoryInspectionView({ lookupVehicle, mockPreview }) {
  const classes = useStyles();
  const requestSequence = useRef(0);
  const [registrationPlate, setRegistrationPlate] = useState('');
  const [lookupState, setLookupState] = useState('initial');
  const [vehicle, setVehicle] = useState(null);
  const [validationError, setValidationError] = useState('');
  const [lookupErrorMessage, setLookupErrorMessage] = useState('');

  const handlePlateChange = (event) => {
    requestSequence.current += 1;
    setRegistrationPlate(event.target.value);
    setLookupState('initial');
    setVehicle(null);
    setValidationError('');
    setLookupErrorMessage('');
  };

  const handleSearch = async (event) => {
    event.preventDefault();
    if (lookupState === 'loading') return;

    const normalizedPlate = registrationPlate.trim();

    setVehicle(null);
    setValidationError('');
    setLookupErrorMessage('');
    if (!normalizedPlate) {
      requestSequence.current += 1;
      setRegistrationPlate('');
      setLookupState('initial');
      setValidationError('กรุณากรอกทะเบียนรถ');
      return;
    }

    if (Array.from(normalizedPlate).length > 50) {
      requestSequence.current += 1;
      setLookupState('initial');
      setValidationError('ทะเบียนรถต้องมีความยาวไม่เกิน 50 ตัวอักษร');
      return;
    }

    const requestId = requestSequence.current + 1;
    requestSequence.current = requestId;
    setRegistrationPlate(normalizedPlate);
    setLookupState('loading');

    try {
      const result = await lookupVehicle(normalizedPlate);
      if (requestSequence.current !== requestId) return;

      if (!result) {
        setLookupState('not-found');
        return;
      }

      setVehicle(result);
      setLookupState('success');
    } catch (error) {
      if (requestSequence.current !== requestId) return;
      setLookupErrorMessage(getLookupErrorMessage(error));
      setLookupState('error');
    }
  };

  const handleReset = () => {
    requestSequence.current += 1;
    setRegistrationPlate('');
    setLookupState('initial');
    setVehicle(null);
    setValidationError('');
    setLookupErrorMessage('');
  };

  const hasCustomerNames = Boolean(vehicle && (
    hasText(vehicle.customerFactory) || hasText(vehicle.customerShortName)
  ));
  const missingFields = vehicleFields.filter((field) => {
    if (!vehicle) return true;
    if (field.key === 'customerFactory') {
      return !hasCustomerNames;
    }
    return !hasText(vehicle[field.key]);
  });

  return (
    <Page className={classes.root} title="ตรวจเช็คยานพาหนะ">
      <Container maxWidth={false} data-testid="vehicle-view-container">
        <Box mb={3}>
          <Typography variant="h3" color="textPrimary">
            ตรวจเช็คยานพาหนะ
          </Typography>
          <Typography className={classes.subtitle} variant="body2" color="textSecondary">
            ค้นหาทะเบียนรถเพื่อเริ่มการตรวจเช็ค
          </Typography>
        </Box>

        {mockPreview && (
          <Alert className={classes.responsiveAlert} severity="info">
            Preview นี้ใช้ข้อมูลจำลองเท่านั้น ไม่ได้เรียก Vehicle Lookup API หรือข้อมูลจากระบบจริง
          </Alert>
        )}

        <Card className={classes.card}>
          <CardContent>
            <form onSubmit={handleSearch} noValidate>
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} md={8}>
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
                <Grid item xs={6} md={2}>
                  <Button
                    className={classes.resetButton}
                    fullWidth
                    type="button"
                    color="default"
                    variant="outlined"
                    onClick={handleReset}
                    disabled={lookupState === 'initial' && !registrationPlate && !validationError}
                  >
                    ล้างการค้นหา
                  </Button>
                </Grid>
                <Grid item xs={6} md={2}>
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
              </Grid>
            </form>
          </CardContent>
        </Card>

        {lookupState === 'loading' && (
          <Card className={classes.card}>
            <CardContent className={classes.loading}>
              <CircularProgress size={22} aria-label="กำลังค้นหาทะเบียนรถ" />
              <Typography className={classes.loadingText} variant="body2" color="textSecondary">
                กำลังค้นหาข้อมูลยานพาหนะ...
              </Typography>
            </CardContent>
          </Card>
        )}

        {lookupState === 'not-found' && (
          <Box className={classes.card}>
            <Alert className={classes.responsiveAlert} severity="warning">
              ไม่พบข้อมูลทะเบียนรถในระบบ
            </Alert>
          </Box>
        )}

        {lookupState === 'error' && (
          <Box className={classes.card}>
            <Alert className={classes.responsiveAlert} severity="error">
              {lookupErrorMessage}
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
                    <Grid item xs={12} sm={6} lg={3} key={field.key}>
                      <Box className={classes.fieldCard} data-testid={`vehicle-field-${field.key}`}>
                        <Typography className={classes.fieldLabel} variant="body2">
                          {field.label}
                        </Typography>
                        {field.key === 'customerFactory' ? (
                          <>
                            {hasText(vehicle.customerShortName) && (
                              <Typography
                                className={`${classes.fieldValue} ${classes.customerShortName}`}
                                variant="subtitle2"
                                color="primary"
                              >
                                {vehicle.customerShortName}
                              </Typography>
                            )}
                            {hasText(vehicle.customerFactory)
                              && vehicle.customerFactory.trim() !== (vehicle.customerShortName || '').trim()
                              && (
                                <Typography className={classes.fieldValue} variant="body1" color="textPrimary">
                                  {vehicle.customerFactory}
                                </Typography>
                              )}
                            {!hasCustomerNames && (
                              <Typography className={classes.fieldValue} variant="body1" color="textPrimary">
                                -
                              </Typography>
                            )}
                          </>
                        ) : (
                          <Typography
                            className={`${classes.fieldValue} ${field.key === 'registrationPlate'
                              ? classes.registrationValue : ''}`}
                            variant="body1"
                            color="textPrimary"
                          >
                            {vehicle[field.key] || '-'}
                          </Typography>
                        )}
                      </Box>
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

FactoryInspectionView.propTypes = {
  lookupVehicle: PropTypes.func,
  mockPreview: PropTypes.bool
};

FactoryInspectionView.defaultProps = {
  lookupVehicle: getVehicleByPlate,
  mockPreview: false
};

export default FactoryInspectionView;
