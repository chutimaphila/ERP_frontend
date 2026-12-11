import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, FormControl, FormControlLabel, FormGroup, Radio, RadioGroup, Typography
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { VEHICLE_EXPORT_COLUMNS } from 'src/services/vehicleService';

const COLUMN_LABELS = {
  VH_CODE: 'เบอร์รถ',
  VH_TYPE: 'ประเภทรถ',
  VH_REGIS_PLATE: 'ทะเบียนรถ',
  TAX_EXP_DATE: 'วันหมดอายุภาษี',
  VH_GPS: 'GPS',
  OWNER_NAME: 'เจ้าของรถ',
  DRIVER_NAME: 'ผู้ขับรถ',
  CUSTOMER_SHORT_NAME: 'ชื่อลูกค้า'
};

function VehicleExportDialog({
  open, onClose, selectedCount, total, onExport, isExporting
}) {
  const [scope, setScope] = useState('FILTERED');
  const [columns, setColumns] = useState(VEHICLE_EXPORT_COLUMNS);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setScope('FILTERED');
      setColumns(VEHICLE_EXPORT_COLUMNS);
      setError('');
    }
  }, [open]);

  const toggleColumn = (column) => {
    setColumns((previous) => (previous.includes(column)
      ? previous.filter((value) => value !== column)
      : VEHICLE_EXPORT_COLUMNS.filter((value) => previous.includes(value) || value === column)));
  };

  const submit = async () => {
    setError('');
    try {
      await onExport({ scope, columns });
    } catch (requestError) {
      setError(requestError.message || 'ไม่สามารถส่งออกรายการยานพาหนะได้');
    }
  };

  return (
    <Dialog open={open} onClose={isExporting ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="vehicle-export-title">
      <DialogTitle id="vehicle-export-title">ส่งออกรายการยานพาหนะ</DialogTitle>
      <DialogContent dividers>
        <Typography variant="subtitle2" gutterBottom>ขอบเขตข้อมูล</Typography>
        <FormControl component="fieldset" fullWidth>
          <RadioGroup value={scope} onChange={(event) => setScope(event.target.value)}>
            <FormControlLabel value="SELECTED" disabled={selectedCount === 0} control={<Radio color="primary" />} label={`รายการที่เลือก (${selectedCount})`} />
            <FormControlLabel value="FILTERED" control={<Radio color="primary" />} label={`รายการตามตัวกรอง (${total})`} />
            <FormControlLabel value="ALL" control={<Radio color="primary" />} label="รถทั้งหมด" />
          </RadioGroup>
        </FormControl>
        <Typography variant="subtitle2" gutterBottom>คอลัมน์ที่ส่งออก</Typography>
        <FormGroup>
          {VEHICLE_EXPORT_COLUMNS.map((column) => (
            <FormControlLabel
              key={column}
              control={<Checkbox color="primary" checked={columns.includes(column)} onChange={() => toggleColumn(column)} />}
              label={COLUMN_LABELS[column]}
            />
          ))}
        </FormGroup>
        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={isExporting}>ยกเลิก</Button>
        <Button
          color="primary"
          variant="contained"
          onClick={submit}
          disabled={isExporting || columns.length === 0 || (scope === 'SELECTED' && selectedCount === 0)}
          startIcon={isExporting ? <CircularProgress size={16} /> : null}
        >
          {isExporting ? 'กำลังส่งออก…' : 'ดาวน์โหลด CSV'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

VehicleExportDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  selectedCount: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  onExport: PropTypes.func.isRequired,
  isExporting: PropTypes.bool
};

VehicleExportDialog.defaultProps = { isExporting: false };

export default VehicleExportDialog;
