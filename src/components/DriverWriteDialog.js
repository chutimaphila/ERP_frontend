import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Card, CardContent, CardHeader, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, TextField, Typography
} from '@material-ui/core';
import { User, Briefcase, CreditCard, MapPin, Truck, Upload } from 'react-feather';
import { Alert } from '@material-ui/lab';
import { writeDriver } from 'src/services/driverService';
import { describeSaveError, useActionFeedback } from 'src/components/ActionFeedback';

const fields = [
  ['EMPLOYEE_CODE', 'รหัสพนักงาน', 6],
  ['EMPLOYEE_TYPE', 'ประเภทพนักงาน', 5],
  ['TITLE_NAME', 'คำนำหน้า', 6],
  ['FNAME', 'ชื่อ', 50],
  ['LNAME', 'นามสกุล', 50],
  ['DEPT', 'แผนก', 50],
  ['POSIT', 'ตำแหน่ง', 50],
  ['BDATE', 'วันเกิด', 0],
  ['REGISTOR', 'วันที่เริ่มงาน', 0],
  ['IDENNO', 'เลขประจำตัวประชาชน', 13],
  ['TEL', 'โทรศัพท์', 11],
  ['ADDRESS', 'ที่อยู่', 100],
  ['DISTRICTS', 'ตำบล', 20],
  ['AMPHURES', 'อำเภอ', 20],
  ['PROVINCES', 'จังหวัด', 20],
  ['ZIPCODE', 'รหัสไปรษณีย์', 20],
  ['DRIVER_LC_NO', 'เลขที่ใบขับขี่', 50],
  ['DRIVER_LC_TYPE', 'ประเภทใบขับขี่', 50],
  ['DRIVER_LC_EXP', 'วันหมดอายุใบขับขี่', 0]
];
const optionalFields = [
  ['EnglishTitlename', 'คำนำหน้า (อังกฤษ)', 5],
  ['EnglishFirstname', 'ชื่อ (อังกฤษ)', 50],
  ['EnglishLastname', 'นามสกุล (อังกฤษ)', 50],
  ['IDCARD_EXP', 'วันหมดอายุบัตรประชาชน', 0],
  ['DRIVER_LC_ISSUE', 'วันที่ออกใบขับขี่', 0],
  ['DRIVER_LC_ISSUE_LOCA', 'สถานที่ออกใบขับขี่', 500],
  ['HEALTHCHECKUP_DATE', 'วันที่ตรวจสุขภาพ', 0],
  ['BANK_NAME', 'ชื่อธนาคาร', 50],
  ['BANK_ACCOUNT', 'เลขบัญชี', 50],
  ['BANK_OWNER', 'ชื่อบัญชี', 50],
  ['M_CUSTOMER', 'รหัสบริษัทที่วิ่งประจำ', 5]
];
const positions = ['Driver', 'Driver Subcontract', 'Driver Addon', 'Driver Standy'];
const REASON_MAX_LENGTH = 100;
const titles = {
  driver: { create: 'ลงทะเบียนพนักงานขับรถใหม่', update: 'แก้ไขข้อมูลพนักงานขับรถ', resign: 'ลบพนักงานขับรถ' },
  employee: { create: 'ลงทะเบียนพนักงานบริษัทใหม่', update: 'แก้ไขข้อมูลพนักงานบริษัท', resign: 'ลบพนักงานบริษัท' }
};

export default function DriverWriteDialog({
  action, driver, refreshPermissions, onClose, onSaved, documentActions, registry
}) {
  const isEmployee = registry === 'employee';
  const { confirm, notify } = useActionFeedback();
  const permission = `${registry}.${action === 'resign' ? 'delete' : action}`;
  const [reason, setReason] = useState('');
  const [changes, setChanges] = useState({});
  const [files, setFiles] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const resign = action === 'resign';
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const profile = await refreshPermissions();
      if (!profile || !profile.permissions.includes(permission)) throw new Error('ไม่มีสิทธิ์บันทึกรายการนี้');
      if (resign && !reason.trim()) throw new Error('กรุณาระบุเหตุผล');
      const fieldsToSave = {};
      Object.entries(changes).forEach(([name, value]) => {
        if (!driver || value !== (driver[name] || '')) fieldsToSave[name] = value.trim() || null;
      });
      if (action === 'update' && !Object.keys(fieldsToSave).length) { onClose(); return; }
      // Resign is already confirmed by this dialog (with its reason); create and update ask here.
      if (!resign && !(await confirm({
        title: action === 'create' ? 'ยืนยันการเพิ่มข้อมูล' : 'ยืนยันการแก้ไขข้อมูล',
        message: action === 'create'
          ? 'ต้องการบันทึกพนักงานใหม่ใช่ไหม'
          : `ต้องการบันทึกการแก้ไข ${Object.keys(fieldsToSave).length} รายการใช่ไหม`
      }))) {
        setBusy(false);
        return;
      }
      await writeDriver(action, driver && driver.CODE, fieldsToSave, profile.csrfToken, files, {
        registry, reason: reason.trim()
      });
      notify({
        success: true,
        message: {
          create: 'เพิ่มข้อมูลพนักงานเรียบร้อยแล้ว',
          update: 'บันทึกการแก้ไขข้อมูลพนักงานเรียบร้อยแล้ว',
          resign: 'ลบข้อมูลพนักงานและเก็บประวัติเรียบร้อยแล้ว'
        }[action]
      });
      onSaved();
    } catch (requestError) {
      const message = describeSaveError(requestError);
      setError(message);
      notify({ success: false, message });
      setBusy(false);
    }
  };
  const visibleFields = fields.concat(optionalFields);
  const renderField = ([name, label, length]) => (
                <Grid item xs={12} sm={6} key={name}>
                  <TextField fullWidth variant="outlined" size="small" label={label}
                    required={!name.startsWith('DRIVER_LC_') && !optionalFields.some(([key]) => key === name)}
                    disabled={busy || (action === 'update' && ['EMPLOYEE_CODE', 'EMPLOYEE_TYPE'].includes(name))}
                    select={name === 'POSIT' && !isEmployee}
                    type={length ? 'text' : 'date'}
                    InputLabelProps={{ shrink: true }}
                    inputProps={length ? { maxLength: length } : {}}
                    value={changes[name] ?? (driver && driver[name]) ?? ''}
                    onChange={(event) => {
                      const { value } = event.target;
                      setChanges((current) => ({ ...current, [name]: value }));
                    }}
                  >
                    {name === 'POSIT' && !isEmployee && positions.map((position) => <MenuItem key={position} value={position}>{position}</MenuItem>)}
                  </TextField>
                </Grid>
  );
  if (!resign) {
    const groups = [
      ['ข้อมูลการจ้างงาน', Briefcase, ['EMPLOYEE_TYPE', 'DEPT', 'POSIT', 'REGISTOR', 'M_CUSTOMER']],
      ['ข้อมูลส่วนบุคคล', User, ['TITLE_NAME', 'FNAME', 'LNAME', 'EnglishTitlename', 'EnglishFirstname', 'EnglishLastname', 'BDATE', 'IDENNO', 'IDCARD_EXP']],
      ['ที่อยู่และช่องทางติดต่อ', MapPin, ['TEL', 'ADDRESS', 'DISTRICTS', 'AMPHURES', 'PROVINCES', 'ZIPCODE']],
      ['ใบขับขี่และสุขภาพ', Truck, ['DRIVER_LC_NO', 'DRIVER_LC_TYPE', 'DRIVER_LC_ISSUE', 'DRIVER_LC_ISSUE_LOCA', 'DRIVER_LC_EXP', 'HEALTHCHECKUP_DATE']],
      ['ข้อมูลธนาคาร', CreditCard, ['BANK_NAME', 'BANK_ACCOUNT', 'BANK_OWNER']]
    ];
    return (
      <form onSubmit={submit}>
        {action === 'create' && <Typography color="textSecondary" paragraph>ระบบจะออกรหัสพนักงานตามประเภทเมื่อบันทึกสำเร็จ</Typography>}
        <Grid container spacing={3}>
          {groups.map(([title, Icon, names]) => (
            <Grid item xs={12} md={title === 'ข้อมูลการจ้างงาน' ? 12 : 6} key={title}>
              <Card>
                <CardHeader title={title} avatar={<Box bgcolor="#E7F3F7" color="primary.main" p={1.5} borderRadius={10}><Icon size={24} /></Box>} />
                <CardContent><Grid container spacing={2}>{names.map((name) => renderField(visibleFields.find(([key]) => key === name)))}</Grid></CardContent>
              </Card>
            </Grid>
          ))}
          {action === 'create' ? <Grid item xs={12}>
            <Card>
              <CardHeader title="เอกสารพนักงาน" avatar={<Box p={1.5} bgcolor="#E7F3F7" color="primary.main" borderRadius={10}><Upload size={24} /></Box>} />
              <CardContent><Grid container spacing={2}>
                {Object.entries({ profile: 'รูปพนักงาน (JPG)', idcard: 'สำเนาบัตรประชาชน', drivinglicense: 'ใบขับขี่', healthcheckup: 'ใบตรวจสุขภาพ', criminalrecord: 'ประวัติอาชญากรรม' }).map(([type, label]) => (
                  <Grid item xs={12} sm={6} key={type}>
                    <Typography variant="subtitle2">{label}</Typography>
                    <Button component="label" variant="outlined" color="primary" startIcon={<Upload size={16} />} disabled={busy}>
                      {files[type] ? files[type].name : type === 'profile' ? 'เลือกรูป JPG' : 'เลือก PDF หรือ JPG'}
                      <input hidden type="file" accept={type === 'profile' ? 'image/jpeg' : 'application/pdf,image/jpeg'}
                        onChange={(event) => {
                          const file = event.target.files[0];
                          event.target.value = '';
                          if (!file) return;
                          if (!file.size || file.size > 10485760 || !(type === 'profile' ? ['image/jpeg'] : ['image/jpeg', 'application/pdf']).includes(file.type)) {
                            setError('กรุณาเลือกชนิดไฟล์ตามที่ระบุ ขนาดไม่เกิน 10 MiB');
                            return;
                          }
                          setError('');
                          setFiles((current) => ({ ...current, [type]: file }));
                        }} />
                    </Button>
                    {files[type] && <Button disabled={busy} onClick={() => setFiles((current) => ({ ...current, [type]: null }))}>ยกเลิกไฟล์</Button>}
                  </Grid>
                ))}
              </Grid></CardContent>
            </Card>
          </Grid> : documentActions}
        </Grid>
        {error && <Alert severity="error">{error}</Alert>}
        <Box mt={3} display="flex" justifyContent="flex-end">
          <Button onClick={onClose} disabled={busy}>ยกเลิก</Button>
          <Button type="submit" color="primary" variant="contained" disabled={busy}>{busy ? 'กำลังบันทึก…' : action === 'update' ? 'บันทึกการแก้ไข' : 'ลงทะเบียน'}</Button>
        </Box>
      </form>
    );
  }
  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth={resign ? 'xs' : 'md'}>
      <form onSubmit={submit}>
        <DialogTitle>{titles[registry][action]}</DialogTitle>
        <DialogContent dividers>
          {error && <Alert severity="error">{error}</Alert>}
          <Typography paragraph>
            {`ลบ ${driver.FULL_NAME || '-'} (${driver.EMPLOYEE_CODE || '-'}) ออกจากรายการ ข้อมูลจะถูกย้ายไปเก็บในประวัติพนักงานที่ออกแล้ว`}
          </Typography>
          <TextField
            fullWidth
            required
            multiline
            rows={3}
            variant="outlined"
            label="เหตุผล"
            value={reason}
            disabled={busy}
            onChange={(event) => setReason(event.target.value)}
            inputProps={{ maxLength: REASON_MAX_LENGTH, 'aria-label': 'Resign reason' }}
            helperText={`${reason.length}/${REASON_MAX_LENGTH} ตัวอักษร`}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={busy}>ยกเลิก</Button>
          <Button type="submit" variant="contained" color={resign ? 'secondary' : 'primary'} disabled={busy}>
            {busy ? 'กำลังบันทึก…' : resign ? 'ยืนยันลบ' : action === 'create' ? 'ลงทะเบียน' : 'บันทึก'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

DriverWriteDialog.propTypes = {
  action: PropTypes.oneOf(['create', 'update', 'resign']).isRequired,
  documentActions: PropTypes.node,
  driver: PropTypes.object,
  refreshPermissions: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
  registry: PropTypes.oneOf(['driver', 'employee'])
};

DriverWriteDialog.defaultProps = { registry: 'driver' };
