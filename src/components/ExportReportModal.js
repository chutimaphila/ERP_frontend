import React, { useMemo, useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormGroup,
  Grid,
  Radio,
  RadioGroup,
  Typography
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { makeStyles } from '@material-ui/core/styles';
import clsx from 'clsx';
import { FileText as ExportIcon, Download as DownloadIcon } from 'react-feather';
import {
  getPermittedDriverExportColumns
} from 'src/utils/driverExportPolicy';

const useStyles = makeStyles((theme) => ({
  paper: {
    borderRadius: 16,
    overflow: 'hidden'
  },
  title: {
    padding: theme.spacing(2.5, 3),
    borderBottom: `1px solid ${theme.palette.divider}`
  },
  titleRow: { display: 'flex', alignItems: 'center' },
  titleIcon: {
    width: 42,
    height: 42,
    flex: '0 0 auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    color: theme.palette.primary.main,
    backgroundColor: '#E3F2F8',
    marginRight: theme.spacing(1.5),
    '& svg': { width: 22, height: 22 }
  },
  titleText: { fontWeight: 700 },
  subtitle: { color: theme.palette.text.secondary, marginTop: theme.spacing(0.25) },
  content: {
    padding: theme.spacing(2.5, 3),
    backgroundColor: '#F8FAFB',
    maxHeight: '70vh',
    overflowY: 'auto'
  },
  step: { marginBottom: theme.spacing(2.5) },
  stepHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing(1.25)
  },
  stepTitle: { fontWeight: 700, color: theme.palette.text.primary },
  scopeOption: {
    width: '100%',
    margin: theme.spacing(0, 0, 1),
    padding: theme.spacing(0.5, 1),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 10,
    backgroundColor: '#fff',
    '& .MuiFormControlLabel-label': { fontSize: 14 },
    '& .MuiRadio-colorPrimary.Mui-checked': { color: theme.palette.primary.main }
  },
  scopeSelected: {
    borderColor: theme.palette.primary.main,
    backgroundColor: '#F0F8FA'
  },
  columnGroup: {
    padding: theme.spacing(1.5),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 12,
    backgroundColor: '#fff',
    height: '100%'
  },
  groupTitle: {
    fontSize: 12,
    fontWeight: 700,
    color: theme.palette.primary.dark,
    marginBottom: theme.spacing(0.5)
  },
  columnOption: {
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    minHeight: 36,
    margin: 0,
    borderRadius: 7,
    '& .MuiCheckbox-root': { padding: theme.spacing(0.75) },
    '& .MuiFormControlLabel-label': { fontSize: 13 }
  },
  columnOptionSelected: { backgroundColor: '#F0F8FA' },
  actions: {
    padding: theme.spacing(1.5, 3),
    borderTop: `1px solid ${theme.palette.divider}`,
    backgroundColor: '#fff'
  },
  cancelButton: { color: theme.palette.text.secondary },
  submitButton: { borderRadius: 9, paddingLeft: theme.spacing(2), paddingRight: theme.spacing(2) }
}));

export const DRIVER_EXPORT_COLUMNS = [
  {
    key: 'EMPLOYEE_CODE', label: 'รหัสพนักงาน', defaultChecked: true, group: 'ข้อมูลพนักงาน'
  },
  {
    key: 'TITLE_NAME', label: 'คำนำหน้า', defaultChecked: false, group: 'ข้อมูลพนักงาน'
  },
  {
    key: 'FULL_NAME', label: 'ชื่อ-นามสกุล', defaultChecked: true, group: 'ข้อมูลพนักงาน'
  },
  {
    key: 'ENGLISH_NAME', label: 'ชื่อ-นามสกุล (อังกฤษ)', defaultChecked: false, group: 'ข้อมูลพนักงาน'
  },
  {
    key: 'EMPLOYEE_TYPE', label: 'ประเภทพนักงาน', defaultChecked: false, group: 'ข้อมูลพนักงาน'
  },
  {
    key: 'DEPT', label: 'แผนก', defaultChecked: false, group: 'ข้อมูลพนักงาน'
  },
  {
    key: 'POSIT', label: 'ตำแหน่ง', defaultChecked: true, group: 'ข้อมูลพนักงาน'
  },
  {
    key: 'TEL', label: 'เบอร์โทร', defaultChecked: false, group: 'ข้อมูลพนักงาน'
  },
  {
    key: 'RFID', label: 'RFID', defaultChecked: false, group: 'ข้อมูลพนักงาน'
  },
  {
    key: 'REGISTOR', label: 'วันที่เริ่มงาน', defaultChecked: false, group: 'ข้อมูลพนักงาน'
  },
  {
    key: 'IDENNO', label: 'เลขบัตรประจำตัวประชาชน', defaultChecked: false, group: 'บัตรประชาชน'
  },
  {
    key: 'BDATE', label: 'วันเกิด', defaultChecked: false, group: 'บัตรประชาชน'
  },
  {
    key: 'DRIVER_ADDRESS', label: 'ที่อยู่', defaultChecked: false, group: 'บัตรประชาชน'
  },
  {
    key: 'IDCARD_EXP', label: 'วันหมดอายุบัตรประชาชน', defaultChecked: false, group: 'บัตรประชาชน'
  },
  {
    key: 'BANK_OWNER', label: 'ชื่อบัญชี', defaultChecked: false, group: 'ข้อมูลธนาคาร'
  },
  {
    key: 'BANK_ACCOUNT', label: 'เลขบัญชี', defaultChecked: false, group: 'ข้อมูลธนาคาร'
  },
  {
    key: 'BANK_NAME', label: 'ธนาคาร', defaultChecked: false, group: 'ข้อมูลธนาคาร'
  },
  {
    key: 'DRIVER_LC_NO', label: 'เลขที่ใบขับขี่', defaultChecked: true, group: 'ใบขับขี่และสุขภาพ'
  },
  {
    key: 'DRIVER_LC_TYPE', label: 'ประเภทใบขับขี่', defaultChecked: true, group: 'ใบขับขี่และสุขภาพ'
  },
  {
    key: 'DRIVER_LC_ISSUE', label: 'วันออกใบขับขี่', defaultChecked: false, group: 'ใบขับขี่และสุขภาพ'
  },
  {
    key: 'DRIVER_LC_EXP', label: 'วันหมดอายุใบขับขี่', defaultChecked: true, group: 'ใบขับขี่และสุขภาพ'
  },
  {
    key: 'LICENSE_STATUS',
    label: 'สถานะใบขับขี่',
    defaultChecked: true,
    group: 'ใบขับขี่และสุขภาพ'
  },
  {
    key: 'HEALTHCHECKUP_DATE',
    label: 'วันที่ตรวจสุขภาพล่าสุด',
    defaultChecked: true,
    group: 'ใบขับขี่และสุขภาพ'
  },
  {
    key: 'DRIVER_LC_ISSUE_LOCA',
    label: 'นายทะเบียนประจำจังหวัด',
    defaultChecked: false,
    group: 'ใบขับขี่และสุขภาพ'
  },
  {
    key: 'CUSTOMER_SHORT_NAME', label: 'ชื่อลูกค้า (ย่อ)', defaultChecked: true, group: 'ลูกค้า'
  },
  {
    key: 'CUSTOMER_FULL_NAME', label: 'ชื่อลูกค้า (เต็ม)', defaultChecked: false, group: 'ลูกค้า'
  },
  {
    key: 'M_CUSTOMER', label: 'รหัสลูกค้า', defaultChecked: true, group: 'ลูกค้า'
  },
  {
    key: 'VEHICLE_CODES', label: 'เบอร์รถ', defaultChecked: false, group: 'ยานพาหนะ'
  },
  {
    key: 'VEHICLE_REGISTRATIONS', label: 'ทะเบียนรถ', defaultChecked: true, group: 'ยานพาหนะ'
  },
  {
    key: 'VEHICLE_PROVINCES', label: 'จังหวัดทะเบียนรถ', defaultChecked: false, group: 'ยานพาหนะ'
  },
  {
    key: 'VEHICLE_TYPES', label: 'ประเภทรถ', defaultChecked: false, group: 'ยานพาหนะ'
  },
  {
    key: 'UDATE',
    label: 'อัปเดตข้อมูลล่าสุด',
    defaultChecked: true,
    group: 'การอัปเดต'
  },
];

const DRIVER_EXPORT_GROUPS = [
  'ข้อมูลพนักงาน', 'บัตรประชาชน', 'ข้อมูลธนาคาร', 'ใบขับขี่และสุขภาพ', 'ลูกค้า', 'ยานพาหนะ', 'การอัปเดต'
];

export const DRIVER_EXPORT_PROFILE_COLUMNS = [
  'ENGLISH_NAME', 'IDENNO', 'BDATE', 'DRIVER_ADDRESS', 'IDCARD_EXP',
  'IDCARD_AVAILABLE', 'BANK_OWNER', 'BANK_ACCOUNT', 'BANK_NAME',
  'DRIVER_LC_ISSUE_LOCA', 'TITLE_NAME', 'DEPT', 'TEL', 'RFID', 'DRIVER_LC_ISSUE'
];

export function ReportColumnDialog({
  open, onClose, selectedCount, filteredCount, onConfirmExport, permittedColumns,
  groups, title, subtitle, selectedLabel, unit, filteredScope = 'ALL', allCount, allLabel
}) {
  const classes = useStyles();
  const [scope, setScope] = useState('SELECTED');
  const [selectedCols, setSelectedCols] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const permittedColumnKeys = permittedColumns.map((column) => column.key);
  const hasAllScope = allCount !== undefined;
  const unselectedScope = hasAllScope && filteredCount === 0 ? 'ALL' : filteredScope;

  useEffect(() => {
    if (open) {
      setScope(selectedCount > 0 ? 'SELECTED' : unselectedScope);
      setSubmitError('');
      setSelectedCols(
        permittedColumns.filter((column) => column.defaultChecked).map((column) => column.key)
      );
    }
  }, [unselectedScope, open, permittedColumns, selectedCount]);

  const handleToggleColumn = (key) => {
    setSelectedCols((prev) => (
      !permittedColumnKeys.includes(key)
        ? prev
        : prev.includes(key)
          ? prev.filter((item) => item !== key)
          : [...prev, key]
    ));
  };

  const handleSelectAllCols = () => {
    if (selectedCols.length === permittedColumnKeys.length) {
      setSelectedCols([]);
    } else {
      setSelectedCols(permittedColumnKeys);
    }
  };

  const handleSubmit = async () => {
    const safeSelectedCols = selectedCols.filter((key) => permittedColumnKeys.includes(key));
    if (submitting || safeSelectedCols.length === 0) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      await onConfirmExport({
        scope,
        columns: safeSelectedCols
      });
      onClose();
    } catch (error) {
      setSubmitError(error.message || 'ไม่สามารถสร้างรายงานได้ กรุณาลองใหม่');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{ className: classes.paper }}
    >
      <DialogTitle className={classes.title}>
        <Box className={classes.titleRow}>
          <Box className={classes.titleIcon}><ExportIcon /></Box>
          <Box>
            <Typography variant="h6" className={classes.titleText}>
              {title}
            </Typography>
            <Typography variant="body2" className={classes.subtitle}>
              {subtitle}
            </Typography>
          </Box>
        </Box>
      </DialogTitle>
      <DialogContent className={classes.content}>
        <Box className={classes.step}>
          <Box className={classes.stepHeader}>
            <Typography className={classes.stepTitle}>1. ขอบเขตข้อมูล</Typography>
          </Box>
          <FormControl component="fieldset" fullWidth>
            <RadioGroup value={scope} onChange={(e) => setScope(e.target.value)}>
              {selectedLabel && (
                <FormControlLabel
                  className={clsx(classes.scopeOption, scope === 'SELECTED' && classes.scopeSelected)}
                  value="SELECTED"
                  disabled={selectedCount === 0}
                  control={<Radio color="primary" />}
                  label={`${selectedLabel} (${selectedCount} ${unit})`}
                />
              )}
              <FormControlLabel
                className={clsx(classes.scopeOption, scope === filteredScope && classes.scopeSelected)}
                value={filteredScope}
                disabled={hasAllScope && filteredCount === 0}
                control={<Radio color="primary" />}
                label={`ส่งออกตามตัวกรองปัจจุบัน (${filteredCount} ${unit})`}
              />
              {hasAllScope && (
                <FormControlLabel
                  className={clsx(classes.scopeOption, scope === 'ALL' && classes.scopeSelected)}
                  value="ALL"
                  control={<Radio color="primary" />}
                  label={`${allLabel} (${allCount} ${unit})`}
                />
              )}
            </RadioGroup>
          </FormControl>
        </Box>

        <Box className={classes.step}>
          <Box className={classes.stepHeader}>
            <Typography className={classes.stepTitle}>2. คอลัมน์ข้อมูล</Typography>
            <Box display="flex" alignItems="center">
              <Button size="small" color="primary" onClick={handleSelectAllCols}>
                {selectedCols.length === permittedColumnKeys.length
                  ? 'ล้างทั้งหมด'
                  : 'เลือกทุกคอลัมน์'}
              </Button>
              <Chip
                size="small"
                color="primary"
                variant="outlined"
                label={`${selectedCols.length}/${permittedColumnKeys.length}`}
              />
            </Box>
          </Box>
          <Grid container spacing={0}>
            {groups.map((group) => {
              const groupColumns = permittedColumns.filter((column) => column.group === group);
              if (groupColumns.length === 0) return null;
              return (
                <Grid item xs={12} sm={6} key={group}>
                  <Box className={classes.columnGroup}>
                    <Typography className={classes.groupTitle}>{group}</Typography>
                    <FormGroup>
                    {groupColumns.map((col) => (
                      <FormControlLabel
                        key={col.key}
                        className={clsx(
                          classes.columnOption,
                          selectedCols.includes(col.key) && classes.columnOptionSelected
                        )}
                        control={(
                          <Checkbox
                            color="primary"
                            checked={selectedCols.includes(col.key)}
                            onChange={() => handleToggleColumn(col.key)}
                          />
                        )}
                        label={col.label}
                      />
                    ))}
                    </FormGroup>
                  </Box>
                </Grid>
              );
            })}
          </Grid>
          {submitError && (
            <Box mt={2}>
              <Alert severity="error">{submitError}</Alert>
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions className={classes.actions}>
        <Button
          className={classes.cancelButton}
          onClick={onClose}
          disabled={submitting}
        >
          ยกเลิก
        </Button>
        <Button
          className={classes.submitButton}
          variant="contained"
          color="primary"
          disabled={selectedCols.length === 0 || submitting}
          onClick={handleSubmit}
          startIcon={submitting ? <CircularProgress size={16} /> : <DownloadIcon size={16} />}
        >
          {submitting ? 'กำลังเตรียมรายงาน...' : 'ดาวน์โหลดไฟล์ Excel'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// Company employees have no customer or vehicle, so those groups are left out.
const EMPLOYEE_EXCLUDED_GROUPS = ['ลูกค้า', 'ยานพาหนะ'];

function ExportReportModal({
  canReadSensitive = false,
  title = 'ส่งออกรายงานพนักงานขับรถ',
  employeeRegistry = false,
  ...props
}) {
  const permittedColumns = useMemo(() => getPermittedDriverExportColumns(
    DRIVER_EXPORT_COLUMNS, canReadSensitive
  ).filter((column) => !employeeRegistry || !EMPLOYEE_EXCLUDED_GROUPS.includes(column.group)),
  [canReadSensitive, employeeRegistry]);
  const groups = employeeRegistry
    ? DRIVER_EXPORT_GROUPS.filter((group) => !EMPLOYEE_EXCLUDED_GROUPS.includes(group))
    : DRIVER_EXPORT_GROUPS;
  return (
    <ReportColumnDialog
      {...props}
      permittedColumns={permittedColumns}
      groups={groups}
      title={title}
      subtitle={title}
      selectedLabel="ส่งออกเฉพาะรายชื่อที่เลือก"
      unit="คน"
    />
  );
}

ReportColumnDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  selectedCount: PropTypes.number.isRequired,
  filteredCount: PropTypes.number.isRequired,
  onConfirmExport: PropTypes.func.isRequired,
  permittedColumns: PropTypes.arrayOf(PropTypes.object).isRequired,
  groups: PropTypes.arrayOf(PropTypes.string).isRequired,
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string.isRequired,
  // left out by pages without row selection
  selectedLabel: PropTypes.string,
  unit: PropTypes.string.isRequired,
  filteredScope: PropTypes.string,
  // adds an 'ALL' scope next to the filtered one; needs a filteredScope other than 'ALL'
  allCount: PropTypes.number,
  allLabel: PropTypes.string
};

ExportReportModal.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  selectedCount: PropTypes.number.isRequired,
  filteredCount: PropTypes.number.isRequired,
  onConfirmExport: PropTypes.func.isRequired,
  canReadSensitive: PropTypes.bool,
  title: PropTypes.string,
  employeeRegistry: PropTypes.bool
};

export default ExportReportModal;
