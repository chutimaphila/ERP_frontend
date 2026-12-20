import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography
} from '@material-ui/core';
import { writeDriver } from 'src/services/driverService';
import { describeSaveError, useActionFeedback } from 'src/components/ActionFeedback';

const RFID_PATTERN = /^[0-9A-Za-z]{1,10}$/;
const ERRORS = {
  401: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่',
  403: 'ไม่มีสิทธิ์แก้ไข RFID',
  404: 'ไม่พบพนักงานคนนี้แล้ว',
  409: 'เลข RFID นี้เป็นของพนักงานคนอื่นอยู่แล้ว',
  422: 'เลข RFID ต้องเป็นตัวอักษรหรือตัวเลข ไม่เกิน 10 ตัว',
  500: 'ระบบบันทึก RFID ไม่สำเร็จ กรุณาแจ้งผู้ดูแลระบบ'
};

/**
 * Shows an employee's RFID. With update permission it adds, edits or clears the card number
 * through the regular employee update API.
 */
function DriverRfidDialog({
  driver, registry, canEdit, refreshPermissions, onClose, onSaved
}) {
  const { confirm, notify } = useActionFeedback();
  const current = driver ? String(driver.RFID || '').trim() : '';
  const [mode, setMode] = useState('view');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(driver && !current && canEdit ? 'edit' : 'view');
    setValue(current);
    setError('');
    setBusy(false);
  }, [driver, current, canEdit]);

  const save = async (rfid) => {
    if (busy) return;
    if (rfid !== null && !RFID_PATTERN.test(rfid)) {
      setError(ERRORS[422]);
      return;
    }
    // Delete is confirmed by its own step in this dialog; add and edit ask here.
    if (rfid !== null && !(await confirm({
      title: current ? 'ยืนยันการแก้ไข RFID' : 'ยืนยันการเพิ่ม RFID',
      message: `บันทึกเลข RFID ${rfid} ให้รหัสพนักงาน ${driver.EMPLOYEE_CODE} ใช่ไหม`
    }))) return;
    setBusy(true);
    setError('');
    try {
      const profile = await refreshPermissions();
      if (!profile || !profile.permissions.includes(`${registry}.update`)) throw new Error(ERRORS[403]);
      await writeDriver('update', driver.CODE, { RFID: rfid }, profile.csrfToken, {}, { registry });
      notify({ success: true, message: rfid === null ? 'ลบ RFID เรียบร้อยแล้ว' : 'บันทึก RFID เรียบร้อยแล้ว' });
      onSaved(driver.CODE, rfid);
    } catch (requestError) {
      const message = describeSaveError(requestError, ERRORS);
      setError(message);
      notify({ success: false, message });
      setBusy(false);
    }
  };

  const editing = mode === 'edit';
  const confirmingDelete = mode === 'delete';
  return (
    <Dialog open={Boolean(driver)} onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{`RFID รหัสพนักงาน ${driver ? driver.EMPLOYEE_CODE : ''}`}</DialogTitle>
      <DialogContent dividers>
        {editing ? (
          <TextField
            autoFocus
            fullWidth
            variant="outlined"
            label="เลข RFID"
            helperText="แตะบัตรที่เครื่องอ่าน หรือพิมพ์เลข (ตัวอักษร/ตัวเลข ไม่เกิน 10 ตัว)"
            value={value}
            disabled={busy}
            inputProps={{ maxLength: 10, 'aria-label': 'RFID number' }}
            onChange={(event) => setValue(event.target.value.trim())}
            onKeyDown={(event) => {
              // Card readers type the number and press Enter.
              if (event.key === 'Enter') {
                event.preventDefault();
                save(value);
              }
            }}
          />
        ) : (
          <Box textAlign="center" py={2}>
            <Typography variant="caption" color="textSecondary" component="p">เลข RFID</Typography>
            <Typography variant="h3" component="p">
              <strong>{current || '-'}</strong>
            </Typography>
            {confirmingDelete && (
              <Typography color="error">ต้องการลบ RFID ของพนักงานคนนี้ใช่ไหม</Typography>
            )}
          </Box>
        )}
        {error && <Typography color="error" role="alert">{error}</Typography>}
      </DialogContent>
      <DialogActions>
        {mode === 'view' && canEdit && current && (
          <>
            <Button color="secondary" onClick={() => setMode('delete')}>ลบ RFID</Button>
            <Button color="primary" onClick={() => setMode('edit')}>แก้ไข RFID</Button>
          </>
        )}
        {confirmingDelete && (
          <Button color="secondary" variant="contained" disabled={busy} onClick={() => save(null)}>
            ยืนยันลบ
          </Button>
        )}
        {editing && (
          <Button
            color="primary"
            variant="contained"
            disabled={busy || !value || value === current}
            onClick={() => save(value)}
          >
            บันทึก
          </Button>
        )}
        <Button onClick={mode !== 'view' && current ? () => setMode('view') : onClose} disabled={busy}>
          {mode !== 'view' && current ? 'ยกเลิก' : 'ปิด'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

DriverRfidDialog.propTypes = {
  driver: PropTypes.shape({
    CODE: PropTypes.string, EMPLOYEE_CODE: PropTypes.string, RFID: PropTypes.string
  }),
  registry: PropTypes.oneOf(['driver', 'employee']),
  canEdit: PropTypes.bool,
  refreshPermissions: PropTypes.func,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func
};

DriverRfidDialog.defaultProps = {
  driver: null, registry: 'driver', canEdit: false, refreshPermissions: async () => null, onSaved: () => {}
};

export default DriverRfidDialog;
