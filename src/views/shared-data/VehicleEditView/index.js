import React, {
  useCallback, useEffect, useMemo, useState
} from 'react';
import PropTypes from 'prop-types';
import { useHistory, useParams } from 'react-router-dom';
import {
  Box, Button, Checkbox, Dialog, DialogActions, DialogContent, FormControlLabel, Grid, Popper, TextField,
  Typography, makeStyles
} from '@material-ui/core';
import { Alert, Autocomplete } from '@material-ui/lab';
import DirectionsCarOutlinedIcon from '@material-ui/icons/DirectionsCarOutlined';
import DescriptionOutlinedIcon from '@material-ui/icons/DescriptionOutlined';
import LocalTaxiOutlinedIcon from '@material-ui/icons/LocalTaxiOutlined';
import VerifiedUserOutlinedIcon from '@material-ui/icons/VerifiedUserOutlined';
import SecurityOutlinedIcon from '@material-ui/icons/SecurityOutlined';
import PersonOutlineOutlinedIcon from '@material-ui/icons/PersonOutlineOutlined';
import BusinessOutlinedIcon from '@material-ui/icons/BusinessOutlined';
import BuildOutlinedIcon from '@material-ui/icons/BuildOutlined';
import PeopleOutlineIcon from '@material-ui/icons/PeopleOutline';
import AddCircleOutlineIcon from '@material-ui/icons/AddCircleOutline';
import EditOutlinedIcon from '@material-ui/icons/EditOutlined';
import CloudUploadOutlinedIcon from '@material-ui/icons/CloudUploadOutlined';
import DateField from 'src/components/DateField';
import { SAFETY_API_BASE_URL, SAFETY_API_CONFIGURATION_ERROR } from 'src/config';
import { formatDateToAD } from 'src/utils/dateConverter';
import { useNavigationPreview } from 'src/context/NavigationPreviewContext';
import {
  createVehicle, fetchVehicleDetail, fetchVehicleCustomers, fetchVehicleFilters, fetchVehicleTypes, updateVehicle
} from 'src/services/vehicleService';
import DocumentUploadButton from 'src/components/DocumentUploadButton';
import FormStepDialog from 'src/components/FormStepDialog';
import { describeSaveError, useActionFeedback } from 'src/components/ActionFeedback';
import { fetchDrivers } from 'src/services/driverService';
import { hasPermission } from 'src/utils/permissions';
import { DATE_INPUT_LIMITS, gregorianYearError } from 'src/utils/gregorianDate';
import VehicleListView from '../VehicleListView';

const EDITABLE_FIELDS = [
  {
    name: 'VH_CODE', label: 'เบอร์รถ', maxLength: 15
  },
  {
    name: 'VH_TYPE', label: 'ประเภทรถ', maxLength: 50
  },
  { name: 'VH_GPS', label: 'GPS', maxLength: 50 },
  { name: 'VH_REGIS_DATE', label: 'วันที่จดทะเบียนรถ', type: 'date' },
  { name: 'INRC_NAME', label: 'บริษัทประกันภัย', maxLength: 50 },
  { name: 'INRC_POLICY_NO', label: 'เลขที่กรมธรรม์ประกันภัย', maxLength: 50 },
  { name: 'ACT_NAME', label: 'บริษัทประกันภัย', maxLength: 50 },
  { name: 'ACT_POLICY_NO', label: 'เลขที่กรมธรรม์ประกันภัย', maxLength: 50 },
  { name: 'VH_CHECKUP_DATE', label: 'วันที่ตรวจสภาพก่อนต่อภาษี (ตรอ.)', type: 'date' },
  { name: 'TAX_PAY_DATE', label: 'วันที่ยื่นชำระภาษี', type: 'date' },
  { name: 'TAX_REF_NO', label: 'เลขที่อ้างอิง', maxLength: 50 },
  { name: 'VH_MIDYEAR_CHECKUP_DATE', label: 'วันที่ตรวจสภาพกลางปี', type: 'date' },
  { name: 'M_CUSTOMER', label: 'บริษัทที่วิ่งประจำ', maxLength: 5 },
  { name: 'DRIVER_CODE', label: 'รหัสพนักงานขับรถ', maxLength: 6 },
  { name: 'DRIVER_NAME', label: 'ผู้ขับรถ', maxLength: 100 },
  { name: 'OWNER_NAME', label: 'ชื่อเจ้าของรถ', maxLength: 100 },
  { name: 'OWNER_TEL', label: 'เบอร์โทรติดต่อ', maxLength: 50 },
  { name: 'OWNER_ADDRESS', label: 'ที่อยู่', maxLength: 100 },
  { name: 'OWNER_DISTRICTS', label: 'ตำบล', maxLength: 50 },
  { name: 'OWNER_AMPHURES', label: 'อำเภอ', maxLength: 50 },
  { name: 'OWNER_PROVINCES', label: 'จังหวัด', maxLength: 50 },
  { name: 'OWNER_ZIPCODE', label: 'รหัสไปรษณีย์', maxLength: 10 },
  { name: 'TAX_EXP_DATE', label: 'วันต่ออายุภาษี', type: 'date' },
  { name: 'ACT_EXP_DATE', label: 'วันหมดอายุ พ.ร.บ.', type: 'date' },
  { name: 'INRC_EXP_DATE', label: 'วันสิ้นอายุประกันภัย', type: 'date' }
];

const SECTIONS = [
  {
    title: 'ข้อมูลยานพาหนะ', icon: DirectionsCarOutlinedIcon, fields: ['VH_REGIS_DATE', 'VH_TYPE', 'VH_CODE', 'VH_GPS'], document: 'registration'
  },
  {
    title: 'ประกันภัยรถยนต์', icon: VerifiedUserOutlinedIcon, fields: ['INRC_NAME', 'INRC_POLICY_NO', 'INRC_EXP_DATE'], document: 'insurance'
  },
  {
    title: 'ประกันภัยภาคบังคับ (พ.ร.บ.)', icon: SecurityOutlinedIcon, fields: ['ACT_NAME', 'ACT_POLICY_NO', 'ACT_EXP_DATE'], document: 'act'
  },
  {
    title: 'ข้อมูลชำระภาษี', icon: LocalTaxiOutlinedIcon, fields: ['VH_CHECKUP_DATE', 'TAX_PAY_DATE', 'TAX_EXP_DATE', 'TAX_REF_NO'], document: 'tax'
  },
  { title: 'การตรวจสภาพรถกลางปี', icon: BuildOutlinedIcon, fields: ['VH_MIDYEAR_CHECKUP_DATE'] },
  { title: 'บริษัทที่วิ่งประจำ', icon: BusinessOutlinedIcon, fields: [] },
  { title: 'คนขับประจำรถ', icon: PersonOutlineOutlinedIcon, fields: [] },
  { title: 'เจ้าของรถ', icon: PersonOutlineOutlinedIcon, fields: ['OWNER_NAME', 'OWNER_TEL', 'OWNER_ADDRESS', 'OWNER_DISTRICTS', 'OWNER_AMPHURES', 'OWNER_PROVINCES', 'OWNER_ZIPCODE'] }
];

// Filled in when the vehicle belongs to the company itself.
export const COMPANY_OWNER = {
  OWNER_NAME: 'บริษัท กุ้งพัฒนา ทรานสปอร์ต จำกัด',
  OWNER_TEL: '038-391979',
  OWNER_ADDRESS: '254 ถนนบางแสนล่าง',
  OWNER_DISTRICTS: 'แสนสุข',
  OWNER_AMPHURES: 'เมือง',
  OWNER_PROVINCES: 'ชลบุรี',
  OWNER_ZIPCODE: '20130'
};

// Steps follow the paperwork order: registration, insurance, tax, then people.
const STEPS = [
  {
    label: 'ข้อมูลรถ', icon: DirectionsCarOutlinedIcon, sections: ['ข้อมูลยานพาหนะ'], hint: 'เริ่มจากข้อมูลตามเล่มทะเบียนรถ'
  },
  {
    label: 'ประกันภัยและ พ.ร.บ.', icon: VerifiedUserOutlinedIcon, sections: ['ประกันภัยรถยนต์', 'ประกันภัยภาคบังคับ (พ.ร.บ.)']
  },
  {
    label: 'ภาษีและตรวจสภาพ', icon: LocalTaxiOutlinedIcon, sections: ['ข้อมูลชำระภาษี', 'การตรวจสภาพรถกลางปี']
  },
  {
    label: 'ลูกค้า คนขับ และเจ้าของ', icon: PeopleOutlineIcon, sections: ['บริษัทที่วิ่งประจำ', 'คนขับประจำรถ', 'เจ้าของรถ']
  }
];

// vehicles_data.DRIVER_NAME is stored as "FNAME LNAME", without a title.
const NOT_NULL_TEXT = ['VH_CODE', 'VH_TYPE'];
const TITLE_PREFIX = /^(นางสาว|นาย|นาง|น\.ส\.|Mr\.|Mrs\.|Ms\.|Miss)\s+/i;
const withoutTitle = (name) => name.trim().replace(TITLE_PREFIX, '').replace(/\s+/g, ' ');
const driverName = (driver) => [driver.FNAME, driver.LNAME]
  .map((part) => (part || '').trim()).filter(Boolean).join(' ') || withoutTitle(driver.FULL_NAME || '');

const BottomPopper = (props) => <Popper {...props} placement="bottom-start" />;

// What each section's attachment is, shown on its document row (like the employee form).
const DOCUMENT_LABELS = {
  registration: 'สำเนาทะเบียนรถ (เล่มทะเบียน)',
  insurance: 'กรมธรรม์ประกันภัยรถยนต์',
  act: 'กรมธรรม์ประกันภัยภาคบังคับ (พ.ร.บ.)',
  tax: 'ใบเสร็จหรือป้ายแสดงการชำระภาษีรถ'
};

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    paddingTop: theme.spacing(3),
    paddingBottom: theme.spacing(3),
    backgroundColor: theme.palette.background.dark
  },
  breadcrumb: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: theme.spacing(2)
  },
  breadcrumbButton: {
    paddingLeft: 0,
    color: theme.palette.primary.main
  },
  breadcrumbCurrent: {
    color: theme.palette.text.secondary
  },
  cardHeader: {
    padding: theme.spacing(2, 2.5),
    '& .MuiCardHeader-title': { fontWeight: 400 },
    '& .MuiCardHeader-avatar': { marginRight: theme.spacing(1.5) }
  },
  sectionIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: '#E3F2FD',
    color: theme.palette.primary.main
  },
  profileContent: {
    padding: theme.spacing(3),
    '&:last-child': { paddingBottom: theme.spacing(3) },
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
  groups: { marginTop: theme.spacing(3) },
  groupCard: {
    height: '100%',
    borderRadius: 12,
    border: `1px solid ${theme.palette.divider}`,
    boxShadow: `0 1px 3px ${theme.palette.action.disabledBackground}`
  },
  documentRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    padding: theme.spacing(1.5),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 8,
    // Flex gap does not render in the supported browsers; space the buttons with margins.
    '& > * + *': { marginLeft: theme.spacing(1) }
  },
  formActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: theme.spacing(1.5),
    marginTop: theme.spacing(3),
    [theme.breakpoints.down('xs')]: { flexDirection: 'column-reverse' }
  },
  error: { marginBottom: theme.spacing(2) }
}));

function dateValue(value) {
  return formatDateToAD(value, { fallback: '' }).split('/').reverse().join('-');
}

export function VehicleForm({ creating = false }) {
  const classes = useStyles();
  const history = useHistory();
  const { id } = useParams();
  const { actualUser, profileReady } = useNavigationPreview();
  const canEdit = profileReady && hasPermission(actualUser && actualUser.permissions,
    creating ? 'vehicle.create' : 'vehicle.update')
    && (creating || hasPermission(actualUser.permissions, 'vehicle.read'));
  const { confirm, notify } = useActionFeedback();
  const [files, setFiles] = useState({});
  const [vehicle, setVehicle] = useState(null);
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [customers, setCustomers] = useState([]);
  const [customerError, setCustomerError] = useState('');
  const [customersLoading, setCustomersLoading] = useState(false);
  const [drivers, setDrivers] = useState([]);
  // Employee record of the assigned code; record is null when that code is not a working driver.
  const [driverLookup, setDriverLookup] = useState({ code: '', record: null });
  const [driverQuery, setDriverQuery] = useState('');
  const [driverError, setDriverError] = useState('');
  const [driversLoading, setDriversLoading] = useState(false);
  const [gpsOptions, setGpsOptions] = useState([]);
  const [vehicleTypes, setVehicleTypes] = useState([]);
  const canReadDrivers = canEdit && hasPermission(actualUser.permissions, 'driver.read');
  const selectedDriver = useMemo(() => {
    // Without driver.read the field is read-only and can only show what the vehicle stores.
    if (!canReadDrivers) {
      return values.DRIVER_NAME
        ? { FULL_NAME: values.DRIVER_NAME, EMPLOYEE_CODE: values.DRIVER_CODE } : null;
    }
    return driverLookup.code === values.DRIVER_CODE ? driverLookup.record : null;
  }, [canReadDrivers, driverLookup, values.DRIVER_NAME, values.DRIVER_CODE]);
  const selectedCustomer = useMemo(() => {
    if (!values.M_CUSTOMER) return null;
    return customers.find((item) => item.CODE === values.M_CUSTOMER) || {
      CODE: values.M_CUSTOMER,
      FULL_NAME: vehicle && vehicle.CUSTOMER_FULL_NAME,
      SHORT_NAME: vehicle && vehicle.CUSTOMER_SHORT_NAME
    };
  }, [customers, values.M_CUSTOMER, vehicle]);
  const driverOptions = useMemo(() => {
    if (selectedDriver && !drivers.some((item) => (
      item.EMPLOYEE_CODE === selectedDriver.EMPLOYEE_CODE
    ))) return [selectedDriver, ...drivers];
    return drivers;
  }, [drivers, selectedDriver]);

  useEffect(() => {
    if (!canEdit) return undefined;
    let active = true;
    setCustomersLoading(true);
    fetchVehicleCustomers().then((items) => {
      if (active) { setCustomers(items); setCustomerError(''); }
    }).catch(() => {
      if (active) setCustomerError('โหลดรายชื่อลูกค้าไม่สำเร็จ กรุณาโหลดหน้านี้ใหม่เพื่อลองอีกครั้ง');
    }).finally(() => { if (active) setCustomersLoading(false); });
    return () => { active = false; };
  }, [canEdit]);

  useEffect(() => {
    if (!canEdit) return undefined;
    let active = true;
    fetchVehicleTypes().then((types) => {
      if (active) setVehicleTypes(types);
    }).catch(() => {
      if (active) setVehicleTypes([]);
    });
    return () => { active = false; };
  }, [canEdit]);

  useEffect(() => {
    if (!canEdit) return undefined;
    let active = true;
    fetchVehicleFilters().then((filters) => {
      if (active) setGpsOptions(filters.gps.filter((option) => option.value !== 'ALL'));
    }).catch(() => {
      if (active) setGpsOptions([]);
    });
    return () => { active = false; };
  }, [canEdit]);

  useEffect(() => {
    if (!canReadDrivers) return undefined;
    let active = true;
    setDriversLoading(true);
    const timer = setTimeout(() => {
      fetchDrivers({ keyword: driverQuery, limit: 25 }).then((result) => {
        if (active) { setDrivers(result.drivers); setDriverError(''); }
      }).catch(() => {
        if (active) setDriverError('โหลดรายชื่อคนขับไม่สำเร็จ กรุณาค้นหาอีกครั้ง');
      }).finally(() => { if (active) setDriversLoading(false); });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [canReadDrivers, driverQuery]);

  useEffect(() => {
    const code = values.DRIVER_CODE;
    if (!canReadDrivers || !code || driverLookup.code === code) return undefined;
    let active = true;
    fetchDrivers({ keyword: code, limit: 100 }).then((result) => {
      const record = result.drivers.find((item) => item.EMPLOYEE_CODE === code) || null;
      if (active) setDriverLookup({ code, record });
    }).catch(() => {
      if (active) setDriverError('โหลดข้อมูลคนขับไม่สำเร็จ กรุณาค้นหาอีกครั้ง');
    });
    return () => { active = false; };
  }, [canReadDrivers, driverLookup.code, values.DRIVER_CODE]);

  const loadVehicle = useCallback(() => {
    if (!profileReady) return undefined;
    if (!canEdit) {
      setError('');
      setLoading(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setError('');
    if (creating) {
      setVehicle({});
      setLoading(false);
      return undefined;
    }
    fetchVehicleDetail(id).then((record) => {
      if (!active) return;
      setVehicle(record);
      const initialValues = {};
      EDITABLE_FIELDS.forEach(({ name, type }) => {
        const value = record[name];
        initialValues[name] = type === 'date' ? dateValue(value) : String(value == null ? '' : value);
      });
      // An older name with a title counts as a change, so the next save cleans it.
      initialValues.DRIVER_NAME = withoutTitle(initialValues.DRIVER_NAME);
      setValues(initialValues);
    }).catch((requestError) => {
      if (active) setError(requestError.message || 'ไม่สามารถโหลดข้อมูลรถได้');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [canEdit, creating, id, profileReady]);

  useEffect(() => loadVehicle(), [loadVehicle]);

  const changedFields = useMemo(() => {
    if (!vehicle) return {};
    const changes = {};
    EDITABLE_FIELDS.forEach(({ name, type, required }) => {
      const next = values[name] == null ? '' : String(values[name]);
      const previous = type === 'date' ? dateValue(vehicle[name]) : (vehicle[name] || '');
      // Blank NOT NULL text columns are saved as '': the API rejects null for them.
      if (next !== previous) changes[name] = next === '' && !required && !NOT_NULL_TEXT.includes(name) ? null : next;
    });
    return changes;
  }, [values, vehicle]);

  const markDocumentUploaded = (type) => setVehicle((current) => ({
    ...current, DOCUMENTS: { ...(current.DOCUMENTS || {}), [type]: true }
  }));

  const save = async (event) => {
    if (event && event.preventDefault) event.preventDefault();
    if (!canEdit || saving || Object.keys(changedFields).length === 0) return;
    setSaving(true);
    setError('');
    try {
      const fields = { ...changedFields };
      if ((creating || Object.prototype.hasOwnProperty.call(fields, 'VH_GPS'))
        && (!values.VH_GPS || ['ไม่มี GPS', '__MISSING__'].includes(values.VH_GPS.trim()))) fields.VH_GPS = null;
      EDITABLE_FIELDS.forEach(({ name, type, label }) => {
        if (type !== 'date' || !fields[name]) return;
        const value = fields[name];
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || dateValue(value) !== value) {
          throw new Error('กรุณาระบุวันที่ที่ถูกต้อง (ค.ศ.)');
        }
        const yearError = gregorianYearError(value, label);
        if (yearError) throw new Error(yearError);
      });
      if (!(await confirm({
        title: creating ? 'ยืนยันการเพิ่มยานพาหนะ' : 'ยืนยันการแก้ไขข้อมูลยานพาหนะ',
        message: creating
          ? `ต้องการบันทึกรถทะเบียน ${values.VH_REGIS_PLATE || '-'} ใช่ไหม`
          : `ต้องการบันทึกการแก้ไข ${Object.keys(fields).length} รายการใช่ไหม`
      }))) {
        setSaving(false);
        return;
      }
      if (creating) {
        await createVehicle({
          fields: {
            ...fields,
            VH_CODE: (values.VH_CODE || '').trim(),
            VH_REGIS_PLATE: values.VH_REGIS_PLATE.trim(),
            VH_REGIS_PROVINCE: (values.VH_REGIS_PROVINCE || '').trim()
          },
          files, csrfToken: actualUser.csrfToken
        });
        notify({ success: true, message: 'เพิ่มข้อมูลยานพาหนะเรียบร้อยแล้ว' });
        // Back to the list, which reloads with its search and filters.
        history.replace('/app/master-data/vehicles');
        return;
      }
      await updateVehicle({
        id: vehicle.ID,
        fields,
        csrfToken: actualUser && actualUser.csrfToken
      });
      setSaving(false);
      notify({ success: true, message: 'บันทึกการแก้ไขข้อมูลยานพาหนะเรียบร้อยแล้ว' });
      history.replace('/app/master-data/vehicles');
    } catch (requestError) {
      const message = describeSaveError(requestError, {
        403: 'บัญชีนี้ไม่มีสิทธิ์บันทึกข้อมูลยานพาหนะ',
        409: 'ข้อมูลขัดแย้งกับทะเบียนรถที่มีอยู่'
      });
      setError(message);
      notify({ success: false, message });
      setSaving(false);
    }
  };

  // Edit opened from the detail page closes back to it; otherwise back to the list.
  const backToDetail = () => {
    const fromDetail = !creating && vehicle && history.location.state?.fromDetail;
    history.push(fromDetail ? `/app/master-data/vehicles/${vehicle.ID}` : '/app/master-data/vehicles');
  };

  const changeField = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
  };

  const renderField = (field) => {
    const Field = field.type === 'date' ? DateField : TextField;
    return (
      <Grid item xs={12} sm={field.name === 'OWNER_ADDRESS' ? 12 : 6} key={field.name}>
        {['VH_TYPE', 'VH_GPS'].includes(field.name) ? (
          <Autocomplete
            freeSolo
            forcePopupIcon
            openOnFocus
            openText="แสดงตัวเลือก"
            closeText="ปิดตัวเลือก"
            options={field.name === 'VH_TYPE' ? vehicleTypes : ['ไม่มี GPS', ...gpsOptions.filter((option) => !option.missing && option.value !== '__MISSING__').map((option) => option.value)]}
            value={field.name === 'VH_GPS' && (!values.VH_GPS || values.VH_GPS === '__MISSING__') ? 'ไม่มี GPS' : values[field.name] || ''}
            PopperComponent={BottomPopper}
            disabled={saving}
            onChange={(event, value) => changeField(field.name, value || '')}
            onInputChange={(event, value, reason) => {
              if (reason === 'input') changeField(field.name, value);
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                fullWidth
                variant="outlined"
                size="small"
                label={field.label}
                required={Boolean(field.required)}
                inputProps={{
                  ...params.inputProps,
                  maxLength: field.maxLength,
                  'data-testid': `vehicle-field-${field.name}`
                }}
                InputLabelProps={{ shrink: true }}
              />
            )}
          />
        ) : (
          <Field
            inputProps={{
              ...(field.maxLength ? { maxLength: field.maxLength } : {}),
              ...(field.type === 'date' ? DATE_INPUT_LIMITS : {}),
              'data-testid': `vehicle-field-${field.name}`
            }}
            fullWidth
            variant="outlined"
            size="small"
            id={field.name}
            label={field.label}
            type={field.type}
            disabled={saving}
            required={Boolean(field.required)}
            value={values[field.name] || ''}
            onChange={(event) => changeField(field.name, event.target.value)}
            InputLabelProps={{ shrink: true }}
          />
        )}
      </Grid>
    );
  };

  const pageTitle = creating ? 'ลงทะเบียนยานพาหนะใหม่' : vehicle
    ? `แก้ไขข้อมูลยานพาหนะ ${vehicle.VH_CODE || vehicle.ID}`
    : 'แก้ไขข้อมูลยานพาหนะ';

  // The vehicle names someone who is not a working driver (resigned, or saved without a code).
  const staleDriverName = canReadDrivers && !selectedDriver && values.DRIVER_NAME
    && (!values.DRIVER_CODE || driverLookup.code === values.DRIVER_CODE) ? values.DRIVER_NAME : '';
  let driverHelp = 'ค้นหาด้วยชื่อหรือรหัสพนักงาน';
  if (staleDriverName) driverHelp = `ข้อมูลรถระบุ "${staleDriverName}" ซึ่งไม่อยู่ในรายชื่อคนขับปัจจุบัน กรุณาเลือกใหม่`;
  if (!canReadDrivers) driverHelp = 'ไม่มีสิทธิ์ค้นหาพนักงานขับรถ';
  const driverLabel = (option) => [driverName(option), option.EMPLOYEE_CODE].filter(Boolean).join(' · ');

  const renderSection = (section, withHeading) => {
    const Icon = section.icon;
    const available = vehicle.DOCUMENTS && vehicle.DOCUMENTS[section.document];
    return (
      <Box key={section.title} mb={3}>
        {withHeading && (
          <Box display="flex" alignItems="center" mb={1.5}>
            <Icon color="action" fontSize="small" />
            <Box ml={1}><Typography variant="subtitle1">{section.title}</Typography></Box>
            {section.title === 'เจ้าของรถ' && (
              <Box ml={3}>
                <FormControlLabel
                  label={`เจ้าของคือ ${COMPANY_OWNER.OWNER_NAME}`}
                  control={(
                    <Checkbox
                      color="primary"
                      size="small"
                      disabled={saving}
                      // Derived from the fields, so editing any of them unticks it.
                      checked={Object.keys(COMPANY_OWNER).every((key) => values[key] === COMPANY_OWNER[key])}
                      onChange={(event) => setValues((current) => ({
                        ...current,
                        ...(event.target.checked
                          ? COMPANY_OWNER
                          : Object.fromEntries(Object.keys(COMPANY_OWNER).map((key) => [key, ''])))
                      }))}
                    />
                  )}
                />
              </Box>
            )}
          </Box>
        )}
        <Grid container spacing={3}>
          {section.document === 'registration' && ['VH_REGIS_PROVINCE', 'VH_REGIS_PLATE'].map((name, index) => (
            <Grid item xs={12} sm={6} key={name}>
              <TextField
                fullWidth
                variant="outlined"
                size="small"
                label={index === 0 ? 'จังหวัด' : 'เลขทะเบียนรถ'}
                value={(creating ? values[name] : vehicle[name]) || ''}
                required={creating && name === 'VH_REGIS_PLATE'}
                disabled={saving}
                inputProps={{ maxLength: 50 }}
                onChange={(event) => changeField(name, event.target.value)}
                InputProps={{ readOnly: !creating }}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
          ))}
          {section.fields.map((name) => (
            renderField(EDITABLE_FIELDS.find((field) => field.name === name))
          ))}
          {section.title === 'บริษัทที่วิ่งประจำ' && (
            <Grid item xs={12}>
              <Autocomplete
                options={customers}
                value={selectedCustomer}
                PopperComponent={BottomPopper}
                getOptionLabel={(item) => (
                  [item.SHORT_NAME, item.FULL_NAME].filter(Boolean).join(' · ')
                    || item.CODE
                )}
                getOptionSelected={(option, selected) => (
                  option.CODE === selected.CODE
                )}
                disabled={saving || customersLoading || Boolean(customerError)}
                onChange={(event, selected) => (
                  changeField('M_CUSTOMER', selected ? selected.CODE : '')
                )}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="บริษัทที่วิ่งประจำ"
                    variant="outlined"
                    size="small"
                    error={Boolean(customerError)}
                    helperText={customerError}
                  />
                )}
              />
            </Grid>
          )}
          {section.title === 'คนขับประจำรถ' && (
            <Grid item xs={12}>
              <Autocomplete
                options={driverOptions}
                value={selectedDriver}
                PopperComponent={BottomPopper}
                getOptionLabel={driverLabel}
                getOptionSelected={(option, selected) => (
                  option.EMPLOYEE_CODE === selected.EMPLOYEE_CODE
                )}
                filterOptions={(options) => options}
                loading={driversLoading}
                loadingText="กำลังค้นหา…"
                noOptionsText="ไม่พบพนักงานขับรถ"
                disabled={saving || !canReadDrivers}
                onInputChange={(event, value, reason) => { if (reason === 'input') setDriverQuery(value); }}
                onChange={(event, selected) => {
                  setDriverLookup({ code: selected ? selected.EMPLOYEE_CODE : '', record: selected || null });
                  setValues((current) => ({
                    ...current,
                    DRIVER_NAME: selected ? driverName(selected) : '',
                    DRIVER_CODE: selected ? selected.EMPLOYEE_CODE : ''
                  }));
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="ชื่อพขร."
                    variant="outlined"
                    size="small"
                    error={Boolean(driverError)}
                    helperText={driverError || driverHelp}
                  />
                )}
              />
            </Grid>
          )}
        </Grid>
        {section.document && (
          <Box mt={3}>
            <Typography variant="subtitle1" gutterBottom>เอกสาร</Typography>
            <Box className={classes.documentRow}>
              <Box display="flex" alignItems="center" flexGrow={1} minWidth={0}>
                <DescriptionOutlinedIcon color={available || files[section.document] ? 'primary' : 'disabled'} />
                <Box ml={1.5} minWidth={0}>
                  <Typography variant="body2">{DOCUMENT_LABELS[section.document]}</Typography>
                  <Typography variant="caption" color="textSecondary" noWrap component="p">
                    {creating
                      ? (files[section.document] && files[section.document].name) || 'ยังไม่ได้เลือกไฟล์ (PDF, JPG หรือ PNG ไม่เกิน 10 MB)'
                      : (available && 'มีเอกสารในระบบ') || 'ยังไม่มีเอกสาร'}
                  </Typography>
                </Box>
              </Box>
              {creating && !files[section.document] && (
                <Button component="label" variant="outlined" color="primary" size="small" startIcon={<CloudUploadOutlinedIcon />} disabled={saving}>
                  เลือกไฟล์
                  <input hidden type="file" accept="application/pdf,image/jpeg,image/png" onChange={(event) => {
                    const file = event.target.files[0];
                    if (!file) return;
                    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)
                      || !file.size || file.size > 10 * 1024 * 1024) {
                      event.target.value = '';
                      setError('เลือกไฟล์ PDF, JPG หรือ PNG ขนาดไม่เกิน 10 MB');
                      setFiles((current) => ({ ...current, [section.document]: null }));
                      return;
                    }
                    setError('');
                    setFiles((current) => ({ ...current, [section.document]: file }));
                  }} />
                </Button>
              )}
              {creating && files[section.document] && (
                <Button size="small" disabled={saving}
                  onClick={() => setFiles((current) => ({ ...current, [section.document]: null }))}>
                  ยกเลิก
                </Button>
              )}
              {!creating && (
                <DocumentUploadButton
                  registry="vehicle"
                  locator={vehicle.ID}
                  type={section.document}
                  hasFile={Boolean(available)}
                  getCsrfToken={async () => actualUser && actualUser.csrfToken}
                  onUploaded={markDocumentUploaded}
                />
              )}
              {available && (
                <Button
                  variant="outlined"
                  color="primary"
                  size="small"
                  target="_blank"
                  rel="noopener noreferrer"
                  disabled={Boolean(SAFETY_API_CONFIGURATION_ERROR)}
                  href={SAFETY_API_CONFIGURATION_ERROR ? undefined : `${SAFETY_API_BASE_URL}/api/vehicle/document?id=${vehicle.ID}&type=${section.document}`}
                >
                  ดูไฟล์เอกสาร
                </Button>
              )}
            </Box>
          </Box>
        )}
      </Box>
    );
  };

  if (!profileReady || loading) return null;
  // A failed load leaves no vehicle; a failed save keeps the form open with its error.
  if (!canEdit || !vehicle) {
    return (
      <Dialog open onClose={backToDetail} maxWidth="xs" fullWidth>
        <DialogContent>
          <Alert className={classes.error} severity="error">
            {error || (creating ? 'ไม่มีสิทธิ์ลงทะเบียนยานพาหนะ' : 'ไม่มีสิทธิ์แก้ไขข้อมูลยานพาหนะ')}
          </Alert>
        </DialogContent>
        <DialogActions><Button onClick={backToDetail}>ปิด</Button></DialogActions>
      </Dialog>
    );
  }

  const missing = (index) => {
    if (index !== 0) return [];
    const empty = [];
    if (creating && !String(values.VH_REGIS_PLATE || '').trim()) empty.push('เลขทะเบียนรถ');
    EDITABLE_FIELDS.filter((field) => field.required && !String(values[field.name] || '').trim())
      .forEach((field) => empty.push(field.label));
    return empty;
  };
  const steps = STEPS.map((step) => ({
    label: step.label,
    icon: step.icon,
    hint: step.hint,
    content: step.sections.map((title) => renderSection(
      SECTIONS.find((section) => section.title === title),
      step.sections.length > 1
    ))
  }));

  return (
    <FormStepDialog
      title={pageTitle}
      subtitle={[vehicle.VH_REGIS_PLATE, vehicle.VH_REGIS_PROVINCE].filter(Boolean).join(' ')}
      icon={creating ? AddCircleOutlineIcon : EditOutlinedIcon}
      steps={steps}
      editing={!creating}
      busy={saving}
      error={error}
      missing={missing}
      canSubmit={Object.keys(changedFields).length > 0}
      submitLabel={creating ? 'ลงทะเบียนยานพาหนะ' : 'บันทึกข้อมูล'}
      onClose={backToDetail}
      onSubmit={save}
    />
  );
}

VehicleForm.propTypes = { creating: PropTypes.bool };

// /:id/edit opens the editor dialog over the vehicle list.
export default function VehicleEditView() {
  return (
    <>
      <VehicleListView />
      <VehicleForm />
    </>
  );
}
