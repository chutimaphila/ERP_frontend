import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, TextField,
  Typography
} from '@material-ui/core';
import WorkOutlineIcon from '@material-ui/icons/WorkOutline';
import PersonOutlineIcon from '@material-ui/icons/PersonOutline';
import HomeOutlinedIcon from '@material-ui/icons/HomeOutlined';
import DriveEtaOutlinedIcon from '@material-ui/icons/DriveEtaOutlined';
import AccountBalanceOutlinedIcon from '@material-ui/icons/AccountBalanceOutlined';
import DescriptionOutlinedIcon from '@material-ui/icons/DescriptionOutlined';
import CloudUploadOutlinedIcon from '@material-ui/icons/CloudUploadOutlined';
import PersonAddOutlinedIcon from '@material-ui/icons/PersonAddOutlined';
import EditOutlinedIcon from '@material-ui/icons/EditOutlined';
import FormStepDialog from 'src/components/FormStepDialog';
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
const DOCUMENT_TYPES = {
  profile: 'รูปพนักงาน (JPG)',
  idcard: 'สำเนาบัตรประชาชน',
  drivinglicense: 'ใบขับขี่',
  healthcheckup: 'ใบตรวจสุขภาพ',
  criminalrecord: 'ประวัติอาชญากรรม'
};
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
    if (event && event.preventDefault) event.preventDefault();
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
  const isRequired = (name) => !name.startsWith('DRIVER_LC_') && !optionalFields.some(([key]) => key === name);
  const valueOf = (name) => changes[name] ?? (driver && driver[name]) ?? '';
  const renderField = ([name, label, length]) => (
    <Grid item xs={12} sm={name === 'ADDRESS' ? 12 : 6} key={name}>
      <TextField
        fullWidth
        variant="outlined"
        size="small"
        label={label}
        required={isRequired(name)}
        disabled={busy || (action === 'update' && ['EMPLOYEE_CODE', 'EMPLOYEE_TYPE'].includes(name))}
        select={name === 'POSIT' && !isEmployee}
        type={length ? 'text' : 'date'}
        InputLabelProps={{ shrink: true }}
        inputProps={length ? { maxLength: length } : {}}
        value={valueOf(name)}
        onChange={(event) => {
          const { value } = event.target;
          setChanges((current) => ({ ...current, [name]: value }));
        }}
      >
        {name === 'POSIT' && !isEmployee && positions.map((position) => (
          <MenuItem key={position} value={position}>{position}</MenuItem>
        ))}
      </TextField>
    </Grid>
  );
  if (!resign) {
    // Steps follow how HR fills the form: job, person, address, licence, then bank and files.
    const groups = [
      ['ข้อมูลการจ้างงาน', WorkOutlineIcon, ['EMPLOYEE_TYPE', 'DEPT', 'POSIT', 'REGISTOR', 'M_CUSTOMER'],
        action === 'create' ? 'ระบบจะออกรหัสพนักงานตามประเภทเมื่อบันทึกสำเร็จ' : ''],
      ['ข้อมูลส่วนตัว', PersonOutlineIcon, ['TITLE_NAME', 'FNAME', 'LNAME', 'EnglishTitlename', 'EnglishFirstname', 'EnglishLastname', 'BDATE', 'IDENNO', 'IDCARD_EXP'], ''],
      ['ที่อยู่และการติดต่อ', HomeOutlinedIcon, ['TEL', 'ADDRESS', 'PROVINCES', 'AMPHURES', 'DISTRICTS', 'ZIPCODE'], ''],
      ['ใบขับขี่และสุขภาพ', DriveEtaOutlinedIcon, ['DRIVER_LC_NO', 'DRIVER_LC_TYPE', 'DRIVER_LC_ISSUE', 'DRIVER_LC_ISSUE_LOCA', 'DRIVER_LC_EXP', 'HEALTHCHECKUP_DATE'], ''],
      ['ธนาคารและเอกสาร', AccountBalanceOutlinedIcon, ['BANK_NAME', 'BANK_ACCOUNT', 'BANK_OWNER'], '']
    ];
    const missing = (index) => groups[index][2]
      .filter((name) => isRequired(name) && !String(valueOf(name)).trim())
      .map((name) => visibleFields.find(([key]) => key === name)[1]);
    const documentPickers = (
      <Box mt={3}>
        <Typography variant="subtitle1" gutterBottom>เอกสารพนักงาน</Typography>
        <Grid container spacing={2}>
          {Object.entries(DOCUMENT_TYPES).map(([type, label]) => (
            <Grid item xs={12} sm={6} key={type}>
              <Box border={1} borderColor="divider" borderRadius={8} p={1.5} display="flex" alignItems="center">
                <DescriptionOutlinedIcon color={files[type] ? 'primary' : 'disabled'} />
                <Box ml={1.5} flexGrow={1} minWidth={0}>
                  <Typography variant="body2">{label}</Typography>
                  <Typography variant="caption" color="textSecondary" noWrap component="p">
                    {files[type] ? files[type].name : 'ยังไม่ได้เลือกไฟล์'}
                  </Typography>
                </Box>
                {files[type] ? (
                  <Button size="small" disabled={busy} onClick={() => setFiles((current) => ({ ...current, [type]: null }))}>
                    ยกเลิก
                  </Button>
                ) : (
                  <Button component="label" size="small" variant="outlined" color="primary" startIcon={<CloudUploadOutlinedIcon />} disabled={busy}>
                    เลือกไฟล์
                    <input
                      hidden
                      type="file"
                      accept={type === 'profile' ? 'image/jpeg' : 'application/pdf,image/jpeg,image/png'}
                      onChange={(event) => {
                        const input = event.target;
                        const file = input.files[0];
                        input.value = '';
                        if (!file) return;
                        const allowed = type === 'profile' ? ['image/jpeg'] : ['image/jpeg', 'image/png', 'application/pdf'];
                        if (!file.size || file.size > 10485760 || !allowed.includes(file.type)) {
                          setError(type === 'profile' ? 'รูปพนักงานต้องเป็น JPG ขนาดไม่เกิน 10 MB' : 'เอกสารต้องเป็น PDF, JPG หรือ PNG ขนาดไม่เกิน 10 MB');
                          return;
                        }
                        setError('');
                        setFiles((current) => ({ ...current, [type]: file }));
                      }}
                    />
                  </Button>
                )}
              </Box>
            </Grid>
          ))}
        </Grid>
      </Box>
    );
    const steps = groups.map(([label, icon, names, hint], index) => ({
      label,
      icon,
      hint,
      content: (
        <>
          <Grid container spacing={2}>
            {names.map((name) => renderField(visibleFields.find(([key]) => key === name)))}
          </Grid>
          {index === groups.length - 1 && (action === 'create' ? documentPickers : documentActions)}
        </>
      )
    }));
    return (
      <FormStepDialog
        title={titles[registry][action]}
        subtitle={action === 'update' && driver ? `${driver.FULL_NAME || '-'} · รหัส ${driver.EMPLOYEE_CODE || '-'}` : ''}
        icon={action === 'create' ? PersonAddOutlinedIcon : EditOutlinedIcon}
        steps={steps}
        editing={action === 'update'}
        busy={busy}
        error={error}
        missing={missing}
        submitLabel={action === 'update' ? 'บันทึกการแก้ไข' : 'ลงทะเบียน'}
        onClose={onClose}
        onSubmit={submit}
      />
    );
  }
  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="xs">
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
          <Button type="submit" variant="contained" color="secondary" disabled={busy}>
            {busy ? 'กำลังบันทึก…' : 'ยืนยันลบ'}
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
