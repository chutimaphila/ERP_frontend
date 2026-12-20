import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { deleteVehicle } from 'src/services/vehicleService';
import { describeSaveError, useActionFeedback } from 'src/components/ActionFeedback';

const useStyles = makeStyles((theme) => ({
  deleteButton: { color: theme.palette.error.main, borderColor: theme.palette.error.main }
}));

const ERROR_MESSAGES = {
  401: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่',
  403: 'บัญชีนี้ไม่มีสิทธิ์ลบข้อมูลยานพาหนะ',
  404: 'ไม่พบข้อมูลยานพาหนะนี้ อาจถูกลบไปแล้ว',
  409: 'ลบไม่ได้ เพราะยังไม่มีวันที่จดทะเบียน หรือข้อมูลชนกับข้อมูลสำรองเดิม'
};

/** Confirms and deletes one vehicle; the backend archives it to vehicles_data_bk with DDATE. */
export default function VehicleDeleteDialog({
  vehicle, csrfToken, onClose, onDeleted
}) {
  const classes = useStyles();
  const { notify } = useActionFeedback();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const close = () => {
    if (!deleting) onClose();
  };

  const confirm = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteVehicle({ id: vehicle.ID, csrfToken });
      notify({ success: true, title: 'ลบสำเร็จ', message: 'ลบข้อมูลยานพาหนะและเก็บสำรองเรียบร้อยแล้ว' });
      onDeleted(vehicle);
    } catch (requestError) {
      const message = describeSaveError(requestError, ERROR_MESSAGES);
      setError(message);
      notify({ success: false, title: 'ลบไม่สำเร็จ', message });
      setDeleting(false);
    }
  };

  return (
    <Dialog open onClose={close} aria-labelledby="delete-vehicle-title">
      <DialogTitle id="delete-vehicle-title">ยืนยันการลบยานพาหนะ</DialogTitle>
      <DialogContent>
        <DialogContentText>
          {`ลบเบอร์รถ ${vehicle.VH_CODE || '-'} ทะเบียน ${vehicle.VH_REGIS_PLATE || '-'} ข้อมูลจะถูกย้ายไปเก็บในข้อมูลสำรองและไม่แสดงในรายการอีก`}
        </DialogContentText>
        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={deleting}>ยกเลิก</Button>
        <Button
          className={classes.deleteButton}
          variant="outlined"
          onClick={confirm}
          disabled={deleting}
          aria-label="Confirm delete vehicle"
        >
          {deleting ? 'กำลังลบ...' : 'ยืนยันลบ'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

VehicleDeleteDialog.propTypes = {
  vehicle: PropTypes.shape({
    ID: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
    VH_CODE: PropTypes.string,
    VH_REGIS_PLATE: PropTypes.string
  }).isRequired,
  csrfToken: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onDeleted: PropTypes.func.isRequired
};
