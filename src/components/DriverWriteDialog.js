import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Avatar, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, TextField,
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
import DateField from 'src/components/DateField';
import FormStepDialog from 'src/components/FormStepDialog';
import { Alert, Autocomplete } from '@material-ui/lab';
import { fetchEmployeeOptions, writeDriver } from 'src/services/driverService';
import { fetchVehicleCustomers } from 'src/services/vehicleService';
import { addressChoices, loadThaiAddresses } from 'src/utils/thaiAddress';
import { describeSaveError, useActionFeedback } from 'src/components/ActionFeedback';
import { DATE_INPUT_LIMITS, gregorianYearError } from 'src/utils/gregorianDate';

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
// May be left blank: text columns are stored as '', BDATE and REGISTOR as NULL (needs migration 20261222_employee_blank_dates.sql).
const BLANKABLE_FIELDS = ['TITLE_NAME', 'DEPT', 'TEL', 'ADDRESS', 'DISTRICTS', 'AMPHURES', 'PROVINCES', 'ZIPCODE', 'BDATE', 'REGISTOR'];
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
  ['M_CUSTOMER', 'บริษัทที่วิ่งประจำ', 5],
  ['RFID', 'RFID (ไม่บังคับ)', 10]
];
const positions = ['Driver', 'Driver Subcontract', 'Driver Addon', 'Driver Standy'];
const DRIVER_EMPLOYEE_TYPES = ['KPN', 'SUB'];
// EnglishTitlename is varchar(5).
const ENGLISH_TITLES = ['Mr.', 'Mrs.', 'Miss', 'Ms.'];
// [stored short value, full name shown in the dropdown].
export const LICENSE_TYPES = [
  ['รถยนต์ส่วนบุคคล', 'ใบอนุญาตขับรถยนต์ส่วนบุคคล'],
  ['รถยนต์ส่วนบุคคลตลอดชีพ', 'ใบอนุญาตขับรถยนต์ส่วนบุคคลตลอดชีพ'],
  ...[1, 2, 3, 4, 5].map((n) => [`ท.${n}`, `ใบอนุญาตเป็นผู้ขับรถทุกประเภทชนิดที่ ${n}`])
];
// Picked from existing values or typed as new ones.
const FREE_CHOICE_FIELDS = ['DEPT', 'POSIT', 'TITLE_NAME', 'BANK_NAME'];
const ADDRESS_FIELDS = ['PROVINCES', 'AMPHURES', 'DISTRICTS'];
// Picking a parent clears what depended on it.
const ADDRESS_CHILDREN = { PROVINCES: ['AMPHURES', 'DISTRICTS', 'ZIPCODE'], AMPHURES: ['DISTRICTS', 'ZIPCODE'], DISTRICTS: [] };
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
  action, driver, refreshPermissions, onClose, onSaved, documentActions, profileAction,
  profileImageUrl, registry
}) {
  const isEmployee = registry === 'employee';
  const { confirm, notify } = useActionFeedback();
  const permission = `${registry}.${action === 'resign' ? 'delete' : action}`;
  const [reason, setReason] = useState('');
  // Fixed on create, enforced by the backend too: employees are KPN, drivers are Operation.
  const [changes, setChanges] = useState(() => {
    if (action !== 'create') return {};
    return isEmployee ? { EMPLOYEE_TYPE: 'KPN' } : { DEPT: 'Operation' };
  });
  const [options, setOptions] = useState({});
  const [addresses, setAddresses] = useState(null);
  const [customers, setCustomers] = useState(null);
  const [files, setFiles] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const resign = action === 'resign';
  const [profilePreview, setProfilePreview] = useState('');
  useEffect(() => {
    if (!files.profile) { setProfilePreview(''); return undefined; }
    const url = URL.createObjectURL(files.profile);
    setProfilePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [files.profile]);
  useEffect(() => {
    if (resign) return undefined;
    let active = true;
    // Both lists are conveniences: on failure the fields fall back to plain text boxes.
    fetchEmployeeOptions(registry)
      .then((data) => { if (active) setOptions(data); })
      .catch(() => {});
    loadThaiAddresses().then((data) => { if (active) setAddresses(data); }).catch(() => {});
    if (!isEmployee) {
      fetchVehicleCustomers().then((data) => { if (active) setCustomers(data); }).catch(() => {});
    }
    return () => { active = false; };
  }, [registry, resign, isEmployee]);
  const submit = async (event) => {
    if (event && event.preventDefault) event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const profile = await refreshPermissions();
      if (!profile || !profile.permissions.includes(permission)) throw new Error('ไม่มีสิทธิ์บันทึกรายการนี้');
      const fieldsToSave = {};
      Object.entries(changes).forEach(([name, value]) => {
        if (!driver || value !== (driver[name] || '')) fieldsToSave[name] = value.trim() || null;
      });
      if (action === 'update' && !Object.keys(fieldsToSave).length) { onClose(); return; }
      const yearError = fields.concat(optionalFields)
        .filter(([name, , length]) => !length && fieldsToSave[name])
        .map(([name, label]) => gregorianYearError(fieldsToSave[name], label)).find(Boolean);
      if (yearError) throw new Error(yearError);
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
  const isRequired = (name) => !name.startsWith('DRIVER_LC_') && !BLANKABLE_FIELDS.includes(name)
    && !optionalFields.some(([key]) => key === name);
  const valueOf = (name) => changes[name] ?? (driver && driver[name]) ?? '';
  const setField = (name, value) => setChanges((current) => ({ ...current, [name]: value }));
  const locked = (name) => (action === 'update' && ['EMPLOYEE_CODE', 'EMPLOYEE_TYPE'].includes(name))
    || (isEmployee && name === 'EMPLOYEE_TYPE') || (!isEmployee && name === 'DEPT')
    || (name === 'M_CUSTOMER' && !customers); // no free typing while the customer list is unavailable
  const choices = addresses && addressChoices(addresses, valueOf('PROVINCES'), valueOf('AMPHURES'));
  const pickAddress = (name, value) => setChanges((current) => {
    const next = { ...current, [name]: value };
    if (value !== valueOf(name)) ADDRESS_CHILDREN[name].forEach((child) => { next[child] = ''; });
    if (name === 'DISTRICTS' && value) next.ZIPCODE = choices.zipOf(value) || next.ZIPCODE || '';
    return next;
  });
  const renderCombo = (name, label, length) => {
    const address = ADDRESS_FIELDS.includes(name);
    const value = valueOf(name);
    const list = (address ? choices[name] : options[name]) || [];
    return (
      <Autocomplete
        freeSolo={!address}
        forcePopupIcon
        openOnFocus
        openText="แสดงตัวเลือก"
        closeText="ปิดตัวเลือก"
        noOptionsText={address ? 'เลือกรายการด้านบนก่อน' : 'ไม่มีตัวเลือก'}
        // Keep a stored value that is not in the list, so editing never hides existing data.
        options={value && !list.includes(value) ? [value, ...list] : list}
        value={value || null}
        disabled={busy}
        onChange={(event, picked) => (address ? pickAddress(name, picked || '') : setField(name, picked || ''))}
        onInputChange={(event, typed, cause) => { if (!address && cause === 'input') setField(name, typed); }}
        renderInput={(params) => (
          <TextField
            {...params}
            variant="outlined"
            size="small"
            label={label}
            required={isRequired(name)}
            InputLabelProps={{ shrink: true }}
            inputProps={{ ...params.inputProps, maxLength: length }}
          />
        )}
      />
    );
  };
  // Customers come only from the customer list; new companies cannot be typed in here.
  const renderCustomer = (label) => {
    const code = valueOf('M_CUSTOMER');
    const known = customers.find((item) => item.CODE === code);
    const value = code ? known || {
      CODE: code,
      SHORT_NAME: driver && driver.CUSTOMER_SHORT_NAME,
      FULL_NAME: driver && driver.CUSTOMER_FULL_NAME
    } : null;
    return (
      <Autocomplete
        forcePopupIcon
        openOnFocus
        openText="แสดงตัวเลือก"
        closeText="ปิดตัวเลือก"
        noOptionsText="ไม่พบบริษัท"
        options={value && !known ? [value, ...customers] : customers}
        value={value}
        getOptionLabel={(item) => [item.SHORT_NAME, item.FULL_NAME].filter(Boolean).join(' · ') || item.CODE}
        getOptionSelected={(option, selected) => option.CODE === selected.CODE}
        disabled={busy}
        onChange={(event, picked) => setField('M_CUSTOMER', picked ? picked.CODE : '')}
        renderInput={(params) => (
          <TextField {...params} variant="outlined" size="small" label={label} InputLabelProps={{ shrink: true }} />
        )}
      />
    );
  };
  const isCombo = (name) => (ADDRESS_FIELDS.includes(name) && choices)
    || (FREE_CHOICE_FIELDS.includes(name) && !locked(name) && !(name === 'POSIT' && !isEmployee));
  const selectChoices = (name) => {
    if (name === 'POSIT' && !isEmployee) return positions;
    if (name === 'EMPLOYEE_TYPE' && !isEmployee && !locked(name)) return DRIVER_EMPLOYEE_TYPES;
    if (name === 'EnglishTitlename') {
      // Keep a stored title outside the list so editing never hides it.
      const current = valueOf(name);
      const known = !current || ENGLISH_TITLES.includes(current);
      return ['', ...(known ? ENGLISH_TITLES : [current, ...ENGLISH_TITLES])]; // '' clears the optional title
    }
    if (name === 'DRIVER_LC_TYPE') {
      const current = valueOf(name);
      const known = !current || LICENSE_TYPES.some(([value]) => value === current);
      return known ? LICENSE_TYPES : [[current, current], ...LICENSE_TYPES];
    }
    return null;
  };
  const renderText = (name, label, length) => {
    const Field = length ? TextField : DateField;
    return (
      <Field
        fullWidth
        variant="outlined"
        size="small"
        label={label}
        required={isRequired(name)}
        disabled={busy || locked(name)}
        select={Boolean(selectChoices(name))}
        type={length ? 'text' : 'date'}
        InputLabelProps={{ shrink: true }}
        inputProps={length ? { maxLength: length } : DATE_INPUT_LIMITS}
        value={valueOf(name)}
        // RFID: card numbers are letters and digits only (the backend refuses anything else).
        onChange={(event) => setField(name, name === 'RFID'
          ? event.target.value.replace(/[^0-9A-Za-z]/g, '')
          : event.target.value)}
      >
        {(selectChoices(name) || []).map((choice) => {
          const [value, text] = Array.isArray(choice) ? choice : [choice, choice || 'ไม่ระบุ'];
          return <MenuItem key={value || 'none'} value={value}>{text}</MenuItem>;
        })}
      </Field>
    );
  };
  const renderField = ([name, label, length]) => (
    <Grid item xs={12} sm={name === 'ADDRESS' ? 12 : 6} key={name}>
      {name === 'M_CUSTOMER' && customers && renderCustomer(label)}
      {!(name === 'M_CUSTOMER' && customers) && (isCombo(name)
        ? renderCombo(name, label, length)
        : renderText(name, label, length))}
    </Grid>
  );
  if (!resign) {
    // Steps follow how HR fills the form: job, person, address, licence, then bank and files.
    const groups = [
      // Company employees do not run customer routes, so they have no customer field.
      ['ข้อมูลการจ้างงาน', WorkOutlineIcon, [
        'EMPLOYEE_TYPE', 'DEPT', 'POSIT', 'REGISTOR', ...(isEmployee ? [] : ['M_CUSTOMER']), 'RFID'
      ],
      action === 'create' ? 'ระบบจะออกรหัสพนักงานตามประเภทเมื่อบันทึกสำเร็จ' : ''],
      ['ข้อมูลส่วนตัว', PersonOutlineIcon, ['TITLE_NAME', 'FNAME', 'LNAME', 'EnglishTitlename', 'EnglishFirstname', 'EnglishLastname', 'BDATE', 'IDENNO', 'IDCARD_EXP'], ''],
      ['ที่อยู่และการติดต่อ', HomeOutlinedIcon, ['TEL', 'ADDRESS', 'PROVINCES', 'AMPHURES', 'DISTRICTS', 'ZIPCODE'], ''],
      ['ใบขับขี่และสุขภาพ', DriveEtaOutlinedIcon, ['DRIVER_LC_NO', 'DRIVER_LC_TYPE', 'DRIVER_LC_ISSUE', 'DRIVER_LC_ISSUE_LOCA', 'DRIVER_LC_EXP', 'HEALTHCHECKUP_DATE'], ''],
      ['ข้อมูลธนาคาร', AccountBalanceOutlinedIcon, ['BANK_NAME', 'BANK_ACCOUNT', 'BANK_OWNER'], '']
    ];
    const filePicker = (type) => (files[type] ? (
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
    ));
    // Files sit in their step: photo with job, ID card with person, the rest with the licence.
    const stepDocuments = { 1: ['idcard'], 3: ['drivinglicense', 'healthcheckup', 'criminalrecord'] };
    const photo = action === 'create' ? profilePreview : profileImageUrl;
    const profilePhoto = (
      <Box display="flex" alignItems="center" mb={3}>
        <Avatar src={photo || undefined} alt="รูปพนักงาน" style={{ width: 96, height: 96 }}>
          <PersonOutlineIcon fontSize="large" />
        </Avatar>
        <Box ml={2} flexGrow={1} minWidth={0}>
          <Typography variant="subtitle1">รูปพนักงาน (JPG)</Typography>
          <Typography variant="caption" color="textSecondary" noWrap component="p">
            {(action === 'create' && files.profile && files.profile.name) || (photo ? 'รูปที่ใช้ในระบบ' : 'ยังไม่มีรูป')}
          </Typography>
        </Box>
        {action === 'create' ? filePicker('profile') : profileAction}
      </Box>
    );
    const missing = (index) => groups[index][2]
      .filter((name) => isRequired(name) && !String(valueOf(name)).trim())
      .map((name) => visibleFields.find(([key]) => key === name)[1]);
    const documentPickers = (types) => (
      <Box mt={3}>
        <Typography variant="subtitle1" gutterBottom>เอกสาร</Typography>
        <Grid container spacing={2}>
          {types.map((type) => [type, DOCUMENT_TYPES[type]]).map(([type, label]) => (
            <Grid item xs={12} sm={6} key={type}>
              <Box border={1} borderColor="divider" borderRadius={8} p={1.5} display="flex" alignItems="center">
                <DescriptionOutlinedIcon color={files[type] ? 'primary' : 'disabled'} />
                <Box ml={1.5} flexGrow={1} minWidth={0}>
                  <Typography variant="body2">{label}</Typography>
                  <Typography variant="caption" color="textSecondary" noWrap component="p">
                    {files[type] ? files[type].name : 'ยังไม่ได้เลือกไฟล์'}
                  </Typography>
                </Box>
                {filePicker(type)}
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
          {index === 0 && profilePhoto}
          <Grid container spacing={2}>
            {names.map((name) => renderField(visibleFields.find(([key]) => key === name)))}
          </Grid>
          {stepDocuments[index] && (action === 'create'
            ? documentPickers(stepDocuments[index])
            : documentActions && documentActions(stepDocuments[index]))}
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
            multiline
            rows={3}
            variant="outlined"
            label="เหตุผล (ไม่บังคับ)"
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
  // (uploadTypes) => node: the update-mode document rows for one step.
  documentActions: PropTypes.func,
  profileImageUrl: PropTypes.string,
  // Update mode: the upload button shown beside the photo.
  profileAction: PropTypes.node,
  driver: PropTypes.object,
  refreshPermissions: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
  registry: PropTypes.oneOf(['driver', 'employee'])
};

DriverWriteDialog.defaultProps = { registry: 'driver' };
