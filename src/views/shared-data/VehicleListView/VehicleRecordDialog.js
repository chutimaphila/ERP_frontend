import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  Grid, TextField, Typography
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import DateField from 'src/components/DateField';
import { fetchVehicleDetail, updateVehicle } from 'src/services/vehicleService';
import { formatDateToAD } from 'src/utils/dateConverter';

const EDITABLE_FIELDS = [
  { name: 'VH_CODE', label: 'เบอร์รถ', required: true },
  { name: 'VH_TYPE', label: 'ประเภทรถ', required: true },
  { name: 'VH_GPS', label: 'GPS' },
  { name: 'DRIVER_CODE_OLD', label: 'รหัสผู้ขับรถเดิม' },
  { name: 'DRIVER_NAME', label: 'ผู้ขับรถ' },
  { name: 'OWNER_NAME', label: 'เจ้าของรถ' },
  { name: 'TAX_EXP_DATE', label: 'วันหมดอายุป้ายทะเบียนภาษี', type: 'date' },
  { name: 'ACT_EXP_DATE', label: 'วันหมดอายุ พ.ร.บ.', type: 'date' },
  { name: 'INRC_EXP_DATE', label: 'วันหมดอายุประกัน', type: 'date' }
];

const DETAIL_FIELDS = [
  { name: 'VH_CODE', label: 'เบอร์รถ' },
  { name: 'VH_TYPE', label: 'ประเภทรถ' },
  { name: 'VH_REGIS_PLATE', label: 'ทะเบียนรถ' },
  { name: 'VH_REGIS_PROVINCE', label: 'จังหวัด' },
  { name: 'VH_GPS', label: 'GPS' },
  { name: 'CUSTOMER_SHORT_NAME', label: 'บริษัทวิ่งงาน' },
  { name: 'OWNER_NAME', label: 'เจ้าของรถ' },
  { name: 'DRIVER_NAME', label: 'ผู้ขับรถ' },
  { name: 'TAX_EXP_DATE', label: 'วันหมดอายุป้ายทะเบียนภาษี', date: true },
  { name: 'ACT_EXP_DATE', label: 'วันหมดอายุ พ.ร.บ.', date: true },
  { name: 'INRC_EXP_DATE', label: 'วันหมดอายุประกัน', date: true },
  { name: 'UDATE', label: 'อัปเดตล่าสุด', date: true }
];

function dateInputValue(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)
    ? value.slice(0, 10)
    : '';
}

function fieldValue(record, name, type) {
  if (type === 'date') return dateInputValue(record[name]);
  return record[name] == null ? '' : String(record[name]);
}

function VehicleRecordDialog({
  open, vehicle, initialEdit, canEdit, csrfToken, onClose, onUpdated
}) {
  const [detail, setDetail] = useState(null);
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!open || !vehicle) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    setSuccess('');
    setEditing(initialEdit && canEdit);
    fetchVehicleDetail(vehicle.ID).then((record) => {
      if (active) {
        setDetail(record);
        const initial = {};
        EDITABLE_FIELDS.forEach(({ name, type }) => {
          initial[name] = fieldValue(record, name, type);
        });
        setValues(initial);
      }
    }).catch((requestError) => {
      if (active) setError(requestError.message || 'ไม่สามารถโหลดรายละเอียดรถได้');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [open, vehicle, initialEdit, canEdit]);

  const changedFields = useMemo(() => {
    if (!detail) return {};
    const changed = {};
    EDITABLE_FIELDS.forEach(({ name, type, required }) => {
      const next = values[name] == null ? '' : String(values[name]);
      const previous = type === 'date' ? dateInputValue(detail[name]) : (detail[name] || '');
      if (next !== previous) {
        changed[name] = next === '' && !required ? null : next;
      }
    });
    return changed;
  }, [detail, values]);

  const save = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await updateVehicle({ id: vehicle.ID, fields: changedFields, csrfToken });
      const updated = await fetchVehicleDetail(vehicle.ID);
      setDetail(updated);
      const nextValues = {};
      EDITABLE_FIELDS.forEach(({ name, type }) => {
        nextValues[name] = fieldValue(updated, name, type);
      });
      setValues(nextValues);
      setEditing(false);
      setSuccess('บันทึกข้อมูลรถแล้ว');
      onUpdated();
    } catch (requestError) {
      setError(requestError.response && requestError.response.status === 403
        ? 'บัญชีนี้ไม่มีสิทธิ์แก้ไขข้อมูลรถ'
        : (requestError.message || 'บันทึกข้อมูลรถไม่สำเร็จ'));
    } finally {
      setSaving(false);
    }
  };

  const title = vehicle ? `รถ ${vehicle.VH_CODE || vehicle.ID}` : 'รายละเอียดรถ';

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="md" aria-labelledby="vehicle-record-title">
      <DialogTitle id="vehicle-record-title">{editing ? `แก้ไข${title}` : `รายละเอียด${title}`}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" role="alert">{error}</Alert>}
        {success && <Alert severity="success">{success}</Alert>}
        {loading ? <CircularProgress aria-label="กำลังโหลดรายละเอียดรถ" /> : detail && (
          editing ? (
            <Grid container spacing={2}>
              {EDITABLE_FIELDS.map(({
                name, label, type, required
              }) => {
                const Field = type === 'date' ? DateField : TextField;
                return (
                  <Grid item xs={12} sm={6} key={name}>
                    <Field
                      fullWidth
                      variant="outlined"
                      size="small"
                      label={label}
                      type={type || 'text'}
                      required={Boolean(required)}
                      value={values[name] || ''}
                      onChange={(event) => setValues((current) => ({
                        ...current,
                        [name]: event.target.value
                      }))}
                      InputLabelProps={type === 'date' ? { shrink: true } : undefined}
                      inputProps={type === 'date' ? {} : { maxLength: name === 'VH_CODE' ? 15 : 100 }}
                    />
                  </Grid>
                );
              })}
            </Grid>
          ) : (
            <Grid container spacing={2}>
              {DETAIL_FIELDS.map(({ name, label, date }) => (
                <Grid item xs={12} sm={6} key={name}>
                  <Typography variant="caption" color="textSecondary">{label}</Typography>
                  <Typography variant="body1">
                    {date ? formatDateToAD(detail[name]) : (detail[name] || '-')}
                  </Typography>
                </Grid>
              ))}
            </Grid>
          )
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>ปิด</Button>
        {!loading && detail && canEdit && !editing && (
          <Button color="primary" variant="outlined" onClick={() => setEditing(true)}>แก้ไข</Button>
        )}
        {editing && <Button onClick={() => { setEditing(false); setError(''); }}>ยกเลิก</Button>}
        {editing && (
          <Button color="primary" variant="contained" disabled={saving || Object.keys(changedFields).length === 0} onClick={save}>
            {saving ? 'กำลังบันทึก…' : 'บันทึก'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

VehicleRecordDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  vehicle: PropTypes.shape({ ID: PropTypes.number, VH_CODE: PropTypes.string }),
  initialEdit: PropTypes.bool,
  canEdit: PropTypes.bool.isRequired,
  csrfToken: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onUpdated: PropTypes.func.isRequired
};

VehicleRecordDialog.defaultProps = { vehicle: null, initialEdit: false, csrfToken: null };

export default VehicleRecordDialog;
