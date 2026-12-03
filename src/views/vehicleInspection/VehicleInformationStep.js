import React from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  MenuItem,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';

const useStyles = makeStyles((theme) => ({
  card: { marginTop: theme.spacing(2), minWidth: 0 },
  field: {
    height: '100%',
    minWidth: 0,
    padding: theme.spacing(1.5),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.spacing(1),
    overflowWrap: 'anywhere'
  },
  label: { color: theme.palette.text.secondary, marginBottom: theme.spacing(0.5) },
  value: { overflowWrap: 'anywhere', minWidth: 0 },
  action: { minHeight: 44, width: '100%' }
}));

const formTypes = ['BUS', 'VAN', 'MINIBUS'];

export function mapVehicleTypeToFormType(vehicleType) {
  const normalized = typeof vehicleType === 'string' ? vehicleType.trim().toUpperCase() : '';
  return formTypes.includes(normalized) ? normalized : '';
}

function displayCustomerName(vehicle) {
  const shortName = typeof vehicle.customerShortName === 'string' ? vehicle.customerShortName.trim() : '';
  const fullName = typeof vehicle.customerFactory === 'string' ? vehicle.customerFactory.trim() : '';
  if (shortName && fullName && shortName !== fullName) return `${shortName}\n${fullName}`;
  return shortName || fullName || '-';
}

function formatTimestamp(value) {
  if (!value) return '-';
  return new Intl.DateTimeFormat('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(value);
}

function InformationField({ label, value }) {
  const classes = useStyles();
  return (
    <Grid item xs={12} sm={6}>
      <Box className={classes.field}>
        <Typography className={classes.label} variant="body2">{label}</Typography>
        <Typography className={classes.value} style={{ whiteSpace: 'pre-line' }} color="textPrimary">{value || '-'}</Typography>
      </Box>
    </Grid>
  );
}

InformationField.propTypes = { label: PropTypes.string.isRequired, value: PropTypes.node };
InformationField.defaultProps = { value: '-' };

function VehicleInformationStep({
  vehicle,
  startTime,
  mileage,
  inspectionFormType,
  onMileageChange,
  onFormTypeChange,
  onBack,
  onStart,
  mileageError
}) {
  const classes = useStyles();

  return (
    <Box>
      <Button className={classes.action} onClick={onBack} startIcon={<ArrowBackIcon />}>
        กลับไปค้นหารถ
      </Button>
      <Card className={classes.card} data-testid="inspection-vehicle-information">
        <CardContent>
          <Typography variant="h5" gutterBottom>ข้อมูลยานพาหนะ</Typography>
          <Grid container spacing={1.5}>
            <InformationField label="ทะเบียนรถ" value={vehicle.registrationPlate} />
            <InformationField label="ชื่อพนักงานขับรถ" value={vehicle.driverName} />
            <InformationField label="ประเภทรถ" value={vehicle.vehicleType} />
            <InformationField label="บริษัทที่วิ่งงาน" value={displayCustomerName(vehicle)} />
            <InformationField label="ประเภทใบขับขี่" value={vehicle.drivingLicenseType} />
            <InformationField label="วันและเวลาเริ่มตรวจ (เวลาอุปกรณ์ชั่วคราว)" value={formatTimestamp(startTime)} />
          </Grid>
        </CardContent>
      </Card>

      <Card className={classes.card}>
        <CardContent>
          <Typography variant="h5" gutterBottom>ข้อมูลการตรวจ</Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                required
                type="number"
                label="เลขไมล์ (กม.)"
                variant="outlined"
                value={mileage}
                onChange={(event) => onMileageChange(event.target.value)}
                error={Boolean(mileageError)}
                helperText={mileageError || 'ระบุเลขไมล์เป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป'}
                inputProps={{
                  min: 0, step: 1, inputMode: 'numeric', 'aria-label': 'เลขไมล์ (กม.)'
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                required
                select
                label="ประเภทแบบตรวจ"
                variant="outlined"
                value={inspectionFormType}
                onChange={(event) => onFormTypeChange(event.target.value)}
                inputProps={{ 'aria-label': 'ประเภทแบบตรวจ' }}
              >
                {formTypes.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
              </TextField>
            </Grid>
          </Grid>
          <Box mt={2}>
            <Button
              className={classes.action}
              color="primary"
              variant="contained"
              onClick={onStart}
              disabled={Boolean(mileageError) || mileage === '' || inspectionFormType === ''}
            >
              เริ่มตรวจเช็ค
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}

VehicleInformationStep.propTypes = {
  vehicle: PropTypes.object.isRequired,
  startTime: PropTypes.instanceOf(Date),
  mileage: PropTypes.string.isRequired,
  inspectionFormType: PropTypes.string.isRequired,
  onMileageChange: PropTypes.func.isRequired,
  onFormTypeChange: PropTypes.func.isRequired,
  onBack: PropTypes.func.isRequired,
  onStart: PropTypes.func.isRequired,
  mileageError: PropTypes.string
};
VehicleInformationStep.defaultProps = { startTime: null, mileageError: '' };

export default VehicleInformationStep;
