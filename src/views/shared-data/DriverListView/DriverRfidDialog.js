import React from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography
} from '@material-ui/core';

function DriverRfidDialog({ driver, onClose }) {
  return (
    <Dialog open={Boolean(driver)} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{`RFID รหัสพนักงาน ${driver ? driver.EMPLOYEE_CODE : ''}`}</DialogTitle>
      <DialogContent dividers>
        <Box textAlign="center" py={2}>
          <Typography variant="caption" color="textSecondary" component="p">เลข RFID</Typography>
          <Typography variant="h3" component="p">
            <strong>{driver ? String(driver.RFID || '').trim() : ''}</strong>
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ปิด</Button>
      </DialogActions>
    </Dialog>
  );
}

DriverRfidDialog.propTypes = {
  driver: PropTypes.shape({ EMPLOYEE_CODE: PropTypes.string, RFID: PropTypes.string }),
  onClose: PropTypes.func.isRequired
};

DriverRfidDialog.defaultProps = { driver: null };

export default DriverRfidDialog;
