import React, {
  useCallback, useEffect, useMemo, useState
} from 'react';
import PropTypes from 'prop-types';
import { useHistory, useParams } from 'react-router-dom';
import {
  Box, Button, Card, CardContent, CardHeader, CircularProgress,
  Container, Divider, Grid, Popper, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert, Autocomplete } from '@material-ui/lab';
import DirectionsCarOutlinedIcon from '@material-ui/icons/DirectionsCarOutlined';
import DescriptionOutlinedIcon from '@material-ui/icons/DescriptionOutlined';
import LocalTaxiOutlinedIcon from '@material-ui/icons/LocalTaxiOutlined';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import VerifiedUserOutlinedIcon from '@material-ui/icons/VerifiedUserOutlined';
import SecurityOutlinedIcon from '@material-ui/icons/SecurityOutlined';
import PersonOutlineOutlinedIcon from '@material-ui/icons/PersonOutlineOutlined';
import BusinessOutlinedIcon from '@material-ui/icons/BusinessOutlined';
import BuildOutlinedIcon from '@material-ui/icons/BuildOutlined';
import { ArrowLeft as BackIcon, Save as SaveIcon } from 'react-feather';
import { SAFETY_API_BASE_URL, SAFETY_API_CONFIGURATION_ERROR } from 'src/config';
import { formatDateToAD } from 'src/utils/dateConverter';
import Page from 'src/components/Page';
import { useNavigationPreview } from 'src/context/NavigationPreviewContext';
import {
  createVehicle, fetchVehicleDetail, fetchVehicleCustomers, fetchVehicleFilters, fetchVehicleTypes, updateVehicle
} from 'src/services/vehicleService';
import DocumentUploadButton from 'src/components/DocumentUploadButton';
import { describeSaveError, useActionFeedback } from 'src/components/ActionFeedback';
import { fetchDrivers } from 'src/services/driverService';
import { hasPermission } from 'src/utils/permissions';

const EDITABLE_FIELDS = [
  {
    name: 'VH_CODE', label: 'เบอร์รถ', required: true, maxLength: 15
  },
  {
    name: 'VH_TYPE', label: 'ประเภทรถ', required: true, maxLength: 50
  },
  { name: 'VH_GPS', label: 'GPS', maxLength: 50 },
  { name: 'VH_REGIS_DATE', label: 'วันที่จดทะเบียนรถ', type: 'date' },
  { name: 'INRC_NAME', label: 'บริษัทประกันภัย', maxLength: 50 },
  { name: 'INRC_POLICY_NO', label: 'เลขที่กรมธรรม์ประกันภัย', maxLength: 50 },
  { name: 'ACT_NAME', label: 'บริษัทประกันภัย', maxLength: 50 },
  { name: 'ACT_POLICY_NO', label: 'เลขที่กรมธรรม์ประกันภัย', maxLength: 50 },
  { name: 'VH_CHECKUP_DATE', label: 'วันที่ตรวจสภาพรถ', type: 'date' },
  { name: 'TAX_PAY_DATE', label: 'วันที่ยื่นชำระภาษี', type: 'date' },
  { name: 'TAX_REF_NO', label: 'เลขที่อ้างอิง', maxLength: 50 },
  { name: 'VH_MIDYEAR_CHECKUP_DATE', label: 'วันที่ตรวจสภาพรถกลางปี', type: 'date' },
  { name: 'M_CUSTOMER', label: 'บริษัทที่วิ่งประจำ', maxLength: 5 },
  { name: 'DRIVER_CODE_OLD', label: 'รหัสพนักงานขับรถ', maxLength: 100 },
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

const BottomPopper = (props) => <Popper {...props} placement="bottom-start" />;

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
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: theme.spacing(2),
    marginTop: theme.spacing(3),
    paddingTop: theme.spacing(2),
    borderTop: `1px solid ${theme.palette.divider}`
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
  const [driverQuery, setDriverQuery] = useState('');
  const [driverError, setDriverError] = useState('');
  const [driversLoading, setDriversLoading] = useState(false);
  const [gpsOptions, setGpsOptions] = useState([]);
  const [vehicleTypes, setVehicleTypes] = useState([]);
  const canReadDrivers = canEdit && hasPermission(actualUser.permissions, 'driver.read');
  const selectedDriver = useMemo(() => (values.DRIVER_NAME ? {
    FULL_NAME: values.DRIVER_NAME, EMPLOYEE_CODE: values.DRIVER_CODE_OLD
  } : null), [values.DRIVER_NAME, values.DRIVER_CODE_OLD]);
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
      if (next !== previous) changes[name] = next === '' && !required ? null : next;
    });
    return changes;
  }, [values, vehicle]);

  const markDocumentUploaded = (type) => setVehicle((current) => ({
    ...current, DOCUMENTS: { ...(current.DOCUMENTS || {}), [type]: true }
  }));

  const save = async (event) => {
    event.preventDefault();
    if (!canEdit || saving || Object.keys(changedFields).length === 0) return;
    setSaving(true);
    setError('');
    try {
      const fields = { ...changedFields };
      if ((creating || Object.prototype.hasOwnProperty.call(fields, 'VH_GPS'))
        && (!values.VH_GPS || ['ไม่มี GPS', '__MISSING__'].includes(values.VH_GPS.trim()))) fields.VH_GPS = null;
      EDITABLE_FIELDS.forEach(({ name, type }) => {
        if (type !== 'date' || !fields[name]) return;
        const value = fields[name];
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || dateValue(value) !== value) {
          throw new Error('กรุณาระบุวันที่ที่ถูกต้อง (ค.ศ.)');
        }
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
        const newId = await createVehicle({
          fields: { ...fields, VH_REGIS_PLATE: values.VH_REGIS_PLATE.trim(), VH_REGIS_PROVINCE: values.VH_REGIS_PROVINCE.trim() },
          files, csrfToken: actualUser.csrfToken
        });
        notify({ success: true, message: 'เพิ่มข้อมูลยานพาหนะเรียบร้อยแล้ว' });
        history.replace(`/app/master-data/vehicles/${newId}`);
        return;
      }
      await updateVehicle({
        id: vehicle.ID,
        fields,
        csrfToken: actualUser && actualUser.csrfToken
      });
      setSaving(false);
      notify({ success: true, message: 'บันทึกการแก้ไขข้อมูลยานพาหนะเรียบร้อยแล้ว' });
      history.replace(`/app/master-data/vehicles/${vehicle.ID}`);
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

  const backToDetail = () => {
    if (!creating && vehicle) history.push(`/app/master-data/vehicles/${vehicle.ID}`);
    else history.push('/app/master-data/vehicles');
  };

  const changeField = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
  };

  const renderField = (field) => (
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
        <TextField
          inputProps={{
            ...(field.maxLength ? { maxLength: field.maxLength } : {}),
            'data-testid': `vehicle-field-${field.name}`
          }}
          fullWidth
          variant="outlined"
          size="small"
          id={field.name}
          label={field.label}
          type={field.type === 'date' ? 'date' : 'text'}
          disabled={saving}
          required={Boolean(field.required)}
          value={values[field.name] || ''}
          onChange={(event) => changeField(field.name, event.target.value)}
          InputLabelProps={{ shrink: true }}
        />
      )}
    </Grid>
  );

  const pageTitle = creating ? 'ลงทะเบียนยานพาหนะใหม่' : vehicle
    ? `แก้ไขข้อมูลยานพาหนะ ${vehicle.VH_CODE || vehicle.ID}`
    : 'แก้ไขข้อมูลยานพาหนะ';

  return (
    <Page className={classes.root} title={pageTitle}>
      <Container maxWidth="xl">
        <Box className={classes.breadcrumb}>
          <Button
            className={classes.breadcrumbButton}
            startIcon={<BackIcon size={16} />}
            onClick={backToDetail}
          >
            หน้าข้อมูลยานพาหนะ
          </Button>
          <ChevronRightIcon fontSize="small" color="disabled" />
          <Typography className={classes.breadcrumbCurrent} variant="body2">{creating ? 'ลงทะเบียน' : 'แก้ไขข้อมูล'}</Typography>
        </Box>

        {error && <Alert className={classes.error} severity="error">{error}</Alert>}
        {loading || !profileReady ? (
          <Box display="flex" justifyContent="center" py={8}><CircularProgress /></Box>
        ) : null}
        {!loading && profileReady && vehicle && canEdit && (
          <form onSubmit={save}>
            <Typography variant="h3" gutterBottom>{pageTitle}</Typography>
            <Typography variant="body2" color="textSecondary">
              {[vehicle.VH_REGIS_PLATE, vehicle.VH_REGIS_PROVINCE].filter(Boolean).join(' ')}
            </Typography>
            <Grid container spacing={3} className={classes.groups}>
              {SECTIONS.map((section) => {
                const Icon = section.icon;
                const available = vehicle.DOCUMENTS && vehicle.DOCUMENTS[section.document];
                return (
                  <Grid item xs={12} md={['ข้อมูลยานพาหนะ', 'ข้อมูลชำระภาษี', 'การตรวจสภาพรถกลางปี', 'เจ้าของรถ'].includes(section.title) ? 12 : 6} key={section.title}>
                    <Card className={classes.groupCard}>
                      <CardHeader
                        className={classes.cardHeader}
                        avatar={<Box className={classes.sectionIcon}><Icon /></Box>}
                        title={section.title}
                      />
                      <Divider />
                      <CardContent className={classes.profileContent}>
                        <Grid container spacing={3}>
                          {section.document === 'registration' && ['VH_REGIS_PROVINCE', 'VH_REGIS_PLATE'].map((name, index) => (
                            <Grid item xs={12} sm={6} key={name}>
                              <TextField
                                fullWidth
                                variant="outlined"
                                size="small"
                                label={index === 0 ? 'จังหวัด' : 'เลขทะเบียนรถ'}
                                value={(creating ? values[name] : vehicle[name]) || ''}
                                required={creating}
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
                                getOptionLabel={(option) => option.FULL_NAME || option.EMPLOYEE_CODE || ''}
                                getOptionSelected={(option, selected) => (
                                  option.EMPLOYEE_CODE === selected.EMPLOYEE_CODE
                                )}
                                filterOptions={(options) => options}
                                loading={driversLoading}
                                loadingText="กำลังค้นหา…"
                                noOptionsText="ไม่พบพนักงานขับรถ"
                                disabled={saving || !canReadDrivers}
                                onInputChange={(event, value, reason) => { if (reason === 'input') setDriverQuery(value); }}
                                onChange={(event, selected) => setValues((current) => ({
                                  ...current,
                                  DRIVER_NAME: selected ? selected.FULL_NAME : '',
                                  DRIVER_CODE_OLD: selected ? selected.EMPLOYEE_CODE : ''
                                }))}
                                renderOption={(option) => (
                                  <span>
                                    {option.FULL_NAME}
                                    {' '}
                                    ·
                                    {' '}
                                    {option.EMPLOYEE_CODE}
                                  </span>
                                )}
                                renderInput={(params) => (
                                  <TextField
                                    {...params}
                                    label="ชื่อพขร."
                                    variant="outlined"
                                    size="small"
                                    error={Boolean(driverError)}
                                    helperText={driverError || (!canReadDrivers ? 'ไม่มีสิทธิ์ค้นหาพนักงานขับรถ' : 'ค้นหาด้วยชื่อหรือรหัสพนักงาน')}
                                  />
                                )}
                              />
                            </Grid>
                          )}
                        </Grid>
                        {section.document && (
                          <Box className={classes.documentRow}>
                            <Box display="flex" alignItems="center">
                              <DescriptionOutlinedIcon color="primary" />
                              <Box ml={1.5}>
                                <Typography variant="body2">{creating && files[section.document] ? 'เลือกเอกสารแล้ว' : available ? 'มีเอกสารในระบบ' : 'ยังไม่มีเอกสาร'}</Typography>
                              </Box>
                            </Box>
                            {creating && (
                              <Button component="label" variant="outlined" size="small" disabled={saving}>
                                {files[section.document] ? files[section.document].name : 'เลือกไฟล์ PDF, JPG หรือ PNG'}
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
                                ยกเลิกไฟล์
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
                                ดูเอกสาร
                              </Button>
                            )}
                          </Box>
                        )}
                      </CardContent>
                    </Card>
                  </Grid>
                );
              })}
            </Grid>

            <Box className={classes.formActions}>
              <Button onClick={backToDetail} disabled={saving}>{creating ? 'ยกเลิก' : 'ยกเลิกการแก้ไข'}</Button>
              <Button
                type="submit"
                variant="contained"
                color="primary"
                startIcon={<SaveIcon size={16} />}
                disabled={saving || Object.keys(changedFields).length === 0}
              >
                {saving ? 'กำลังบันทึก…' : creating ? 'ลงทะเบียนยานพาหนะ' : 'บันทึกข้อมูล'}
              </Button>
            </Box>
          </form>
        )}
        {!loading && profileReady && !canEdit && (
          <Alert severity="error">{creating ? 'ไม่มีสิทธิ์ลงทะเบียนยานพาหนะ' : 'ไม่มีสิทธิ์แก้ไขข้อมูลยานพาหนะ'}</Alert>
        )}
      </Container>
    </Page>
  );
}

VehicleForm.propTypes = { creating: PropTypes.bool };

export default function VehicleEditView() {
  return <VehicleForm />;
}
