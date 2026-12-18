import React from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CardContent, FormControl, FormControlLabel, Grid, Radio, RadioGroup,
  TextField, Typography, makeStyles
} from '@material-ui/core';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import { formatThaiInspectionDate } from './vehicleInspectionDateUtils';

const useStyles = makeStyles((theme) => ({
  card: { marginTop: theme.spacing(1.5), minWidth: 0 },
  cardHeader: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing(1), flexWrap: 'wrap'
  },
  informationGrid: { marginTop: theme.spacing(0.5) },
  inspectionGrid: { paddingTop: theme.spacing(1.5) },
  row: {
    display: 'grid',
    gridTemplateColumns: 'minmax(112px, 0.8fr) minmax(0, 1.7fr)',
    alignItems: 'start',
    gap: theme.spacing(1),
    padding: theme.spacing(1, 0),
    borderBottom: `1px solid ${theme.palette.divider}`,
    minWidth: 0
  },
  label: { color: theme.palette.text.secondary, overflowWrap: 'anywhere' },
  value: { minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-line' },
  action: { minHeight: 44, marginLeft: 'auto' },
  formTypeGroup: {
    display: 'flex', flexDirection: 'row', flexWrap: 'nowrap', justifyContent: 'space-between'
  },
  formTypeOption: {
    minWidth: 0, minHeight: 44, margin: 0, flex: '1 1 0'
  },
  formTypeLabel: { whiteSpace: 'nowrap' },
  startAction: { minHeight: 48, width: '100%' },
  [theme.breakpoints.down('xs')]: {
    row: { gridTemplateColumns: 'minmax(104px, 0.85fr) minmax(0, 1.4fr)', gap: theme.spacing(0.75) },
    formTypeOption: { '& .MuiFormControlLabel-label': { fontSize: '0.78rem' } }
  }
}));

const formTypes = ['BUS', 'VAN', 'MINIBUS'];

export function mapVehicleTypeToFormType(vehicleType) {
  const normalized = typeof vehicleType === 'string' ? vehicleType.trim().toUpperCase() : '';
  return formTypes.includes(normalized) ? normalized : '';
}

function displayCustomerName(vehicle) {
  const shortName = typeof vehicle.customerShortName === 'string' ? vehicle.customerShortName.trim() : '';
  const fullName = typeof vehicle.customerFactory === 'string' ? vehicle.customerFactory.trim() : '';
  if (shortName && fullName && shortName !== fullName) {
    return (
      <>
        <Typography variant="body2" color="textPrimary">{shortName}</Typography>
        <Typography variant="body2" color="textPrimary">{fullName}</Typography>
      </>
    );
  }
  return shortName || fullName || '-';
}

function InformationRow({ label, value }) {
  const classes = useStyles();
  return (
    <Box className={classes.row}>
      <Typography className={classes.label} variant="body2">{label}</Typography>
      <Box className={classes.value}>{value || '-'}</Box>
    </Box>
  );
}

InformationRow.propTypes = { label: PropTypes.string.isRequired, value: PropTypes.node };
InformationRow.defaultProps = { value: '-' };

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
      <Card className={classes.card} data-testid="inspection-vehicle-information">
        <CardContent>
          <Box className={classes.cardHeader}>
            <Typography variant="h5">ข้อมูลยานพาหนะ</Typography>
            <Button
              className={classes.action}
              color="primary"
              variant="outlined"
              onClick={onBack}
              startIcon={<ArrowBackIcon />}
            >
              กลับไปค้นหารถ
            </Button>
          </Box>
          <Grid container spacing={2} className={classes.informationGrid}>
            <Grid item xs={12} md={6}>
              <InformationRow label="ทะเบียนรถ" value={vehicle.registrationPlate} />
              <InformationRow label="ชื่อพนักงานขับรถ" value={vehicle.driverName} />
              <InformationRow label="ประเภทรถ" value={vehicle.vehicleType} />
            </Grid>
            <Grid item xs={12} md={6}>
              <InformationRow label="บริษัท" value={displayCustomerName(vehicle)} />
              <InformationRow label="ประเภทใบขับขี่" value={vehicle.drivingLicenseType} />
              <InformationRow label="วันที่เริ่มตรวจ" value={formatThaiInspectionDate(startTime)} />
            </Grid>
          </Grid>
        </CardContent>
      </Card>
      <Card className={classes.card}>
        <CardContent>
          <Typography variant="h5" gutterBottom>ข้อมูลการตรวจ</Typography>
          <Grid container spacing={2} className={classes.inspectionGrid}>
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
              <Typography variant="body2" gutterBottom>ประเภทแบบตรวจ *</Typography>
              <FormControl component="fieldset" fullWidth>
                <RadioGroup
                  row
                  className={classes.formTypeGroup}
                  value={inspectionFormType}
                  onChange={(event) => onFormTypeChange(event.target.value)}
                  aria-label="ประเภทแบบตรวจ"
                >
                  {formTypes.map((type) => (
                    <FormControlLabel
                      className={classes.formTypeOption}
                      key={type}
                      value={type}
                      control={<Radio color="primary" />}
                      label={type}
                      classes={{ label: classes.formTypeLabel }}
                    />
                  ))}
                </RadioGroup>
              </FormControl>
            </Grid>
          </Grid>
          <Box mt={2}>
            <Button
              className={classes.startAction}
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
  startTime: PropTypes.oneOfType([PropTypes.instanceOf(Date), PropTypes.string]),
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
