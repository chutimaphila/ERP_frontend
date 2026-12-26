import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, MenuItem, Radio, RadioGroup, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { VEHICLE_GROUP_LABELS } from './planUtils';

const useStyles = makeStyles((theme) => ({
  field: { margin: theme.spacing(1, 0, 2) },
  companies: {
    flexWrap: 'nowrap',
    maxHeight: '40vh',
    overflowY: 'auto',
    margin: theme.spacing(1, 0)
  },
  option: {
    flexShrink: 0,
    margin: theme.spacing(0, 0, 1),
    padding: theme.spacing(0.5, 1),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 10
  },
  selected: { borderColor: theme.palette.primary.main, backgroundColor: '#F0F8FA' }
}));

/**
 * What an export covers: a round (when rounds is given), one company or all of them (when companies
 * is given; null while loading) and the F-MA-008 heading (withHeading).
 * onConfirm({ code, vehicleGroup }): code '' = every company.
 */
function ExportScopeDialog({
  title, description, rounds, roundId, onRoundChange, companies, initialCode, withHeading,
  confirmLabel, busy, error, onClose, onConfirm
}) {
  const classes = useStyles();
  const [code, setCode] = useState(initialCode);
  const [vehicleGroup, setVehicleGroup] = useState('subcontract');
  const field = {
    className: classes.field, fullWidth: true, select: true, variant: 'outlined', size: 'small'
  };
  const total = (companies || []).reduce((sum, company) => sum + company.count, 0);
  const options = [{ code: '', name: 'ทุกบริษัท', count: total }].concat(companies || []);
  const nothing = companies !== undefined && total === 0;

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth aria-labelledby="export-scope-title">
      <DialogTitle id="export-scope-title">{title}</DialogTitle>
      <DialogContent dividers>
        {description && <Typography variant="body2" color="textSecondary" gutterBottom>{description}</Typography>}
        {rounds && (
          <TextField
            {...field}
            label="รอบการตรวจ"
            value={roundId}
            onChange={(event) => { setCode(''); onRoundChange(event.target.value); }}
          >
            {rounds.map((round) => (
              <MenuItem key={round.id} value={round.id}>{round.title}</MenuItem>
            ))}
          </TextField>
        )}
        {companies !== undefined && (
          <Typography variant="subtitle1" id="export-scope-company">เลือกบริษัท</Typography>
        )}
        {companies === null && !error && (
          <Box display="flex" justifyContent="center" p={3}>
            <CircularProgress aria-label="กำลังโหลดบริษัท" />
          </Box>
        )}
        {companies && nothing && <Alert severity="info">ยังไม่มีผลตรวจในรอบนี้</Alert>}
        {companies && !nothing && (
          <RadioGroup
            className={classes.companies}
            aria-labelledby="export-scope-company"
            value={code}
            onChange={(event) => setCode(event.target.value)}
          >
            {options.map((option) => (
              <FormControlLabel
                key={option.code}
                className={`${classes.option} ${option.code === code ? classes.selected : ''}`}
                value={option.code}
                control={<Radio color="primary" />}
                label={`${option.name} (${option.count} คัน)`}
              />
            ))}
          </RadioGroup>
        )}
        {withHeading && (
          <TextField
            {...field}
            label="หัวเอกสาร"
            value={vehicleGroup}
            onChange={(event) => setVehicleGroup(event.target.value)}
          >
            {Object.entries(VEHICLE_GROUP_LABELS).map(([value, label]) => (
              <MenuItem key={value} value={value}>{`สรุปบันทึกการตรวจ${label}`}</MenuItem>
            ))}
          </TextField>
        )}
        {error && <Alert severity="error" role="alert">{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ยกเลิก</Button>
        <Button
          variant="contained"
          color="primary"
          disabled={busy || nothing}
          onClick={() => onConfirm({ code, vehicleGroup })}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

ExportScopeDialog.propTypes = {
  title: PropTypes.string.isRequired,
  description: PropTypes.string,
  rounds: PropTypes.arrayOf(PropTypes.object),
  roundId: PropTypes.number,
  onRoundChange: PropTypes.func,
  companies: PropTypes.arrayOf(PropTypes.shape({
    code: PropTypes.string, name: PropTypes.string, count: PropTypes.number
  })),
  initialCode: PropTypes.string,
  withHeading: PropTypes.bool,
  confirmLabel: PropTypes.string.isRequired,
  busy: PropTypes.bool,
  error: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired
};

ExportScopeDialog.defaultProps = { initialCode: '', error: '' };

export default ExportScopeDialog;
