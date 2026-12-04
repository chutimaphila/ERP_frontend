import React from 'react';
import PropTypes from 'prop-types';
import { Box, Typography, makeStyles } from '@material-ui/core';
import Logo from 'src/components/Logo';
import { INSPECTION_CHECKLIST_ITEMS } from '../inspectionChecklist';

const useStyles = makeStyles((theme) => ({
  sheet: {
    width: '100%',
    maxWidth: 820,
    minHeight: 940,
    margin: '0 auto',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.common.white,
    color: '#111',
    border: '1px solid #D7DEE3',
    boxShadow: theme.shadows[2],
    fontFamily: theme.typography.fontFamily,
    [theme.breakpoints.down('xs')]: { minHeight: 0, padding: theme.spacing(1.5) }
  },
  formHeader: { position: 'relative', minHeight: 64, marginBottom: theme.spacing(1) },
  logo: {
    position: 'absolute', right: 0, top: 0, width: 120, height: 42, objectFit: 'contain'
  },
  formTitle: { textAlign: 'center', padding: theme.spacing(1, 14, 1, 0), fontWeight: 700 },
  fields: {
    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: theme.spacing(0.75, 2), marginBottom: theme.spacing(1)
  },
  field: {
    display: 'flex', alignItems: 'baseline', gap: theme.spacing(1), minWidth: 0, borderBottom: '1px dotted #444', paddingBottom: 2
  },
  fieldLabel: { flex: '0 0 auto', fontWeight: 600 },
  fieldValue: { flex: '1 1 auto', minHeight: 19, overflowWrap: 'anywhere' },
  vehicleTypes: {
    display: 'flex', gap: theme.spacing(2), flexWrap: 'wrap', margin: theme.spacing(1, 0)
  },
  check: { display: 'inline-flex', alignItems: 'center', gap: theme.spacing(0.5) },
  square: {
    display: 'inline-block', width: 15, height: 15, border: '1px solid #168AC2', flex: '0 0 auto'
  },
  table: {
    width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize: 11
  },
  cell: {
    border: '1px solid #555', padding: '3px 4px', verticalAlign: 'top', overflowWrap: 'anywhere'
  },
  numberCell: { width: '6%', textAlign: 'center' },
  resultCell: { width: '7%', textAlign: 'center' },
  remarkCell: { width: '32%' },
  additionLabel: {
    width: '13%', textAlign: 'center', verticalAlign: 'middle', fontWeight: 600
  },
  additionLine: { height: 22 },
  resultSummary: { display: 'flex', gap: theme.spacing(4), margin: theme.spacing(1.5, 0, 3) },
  signatures: {
    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: theme.spacing(3), marginTop: 'auto'
  },
  signature: { textAlign: 'center', paddingTop: theme.spacing(3) },
  signatureLine: {
    position: 'relative',
    borderBottom: '1px dotted #333',
    height: 48,
    marginBottom: theme.spacing(0.5)
  },
  signatureImage: { maxWidth: '100%', maxHeight: 44, objectFit: 'contain' },
  code: { textAlign: 'right', marginTop: theme.spacing(2), fontWeight: 600 },
  factoryFields: {
    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: theme.spacing(0.5, 2), margin: theme.spacing(1, 0)
  },
  factoryTable: { fontSize: 9, '& th': { textAlign: 'center', verticalAlign: 'middle' } },
  factoryRegistration: { width: '14%' },
  factoryNo: { width: '8%' },
  factoryType: { width: '6%' },
  factoryResult: { width: '6%' },
  factoryDefects: { width: '34%' },
  factoryReinspection: { width: '16%' },
  factorySignatures: { gridTemplateColumns: 'repeat(3, 1fr)', gap: theme.spacing(1), marginTop: theme.spacing(3) },
  factorySignatureCell: {
    border: '1px solid #555', minHeight: 80, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', textAlign: 'center'
  },
  factorySignatureImage: {
    display: 'block', maxWidth: '90%', maxHeight: 52, objectFit: 'contain', margin: 'auto'
  },
  factorySignatureTitle: { borderTop: '1px solid #555', padding: theme.spacing(0.5), fontSize: 10 },
  emptyRows: { height: 36 }
}));

function FormField({ label, value }) {
  const classes = useStyles();
  return (
    <Box className={classes.field}>
      <Typography className={classes.fieldLabel} variant="caption">{label}</Typography>
      <Typography className={classes.fieldValue} variant="caption">{value || ''}</Typography>
    </Box>
  );
}
FormField.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number])
};

function CheckBox({ checked, label }) {
  const classes = useStyles();
  return (
    <span className={classes.check}>
      <span className={classes.square} aria-hidden="true">{checked ? '✓' : ''}</span>
      <span>{label}</span>
    </span>
  );
}
CheckBox.propTypes = { checked: PropTypes.bool, label: PropTypes.string.isRequired };

function IndividualDocumentTemplate({ record = {}, signatures = {} }) {
  const classes = useStyles();
  const results = record.checklistResults || record.results || {};
  const getValue = (id) => (Array.isArray(results)
    ? results.find((item) => item.itemId === id || item.id === id)
    : results[id]);
  let overall = '';
  if (record.result === 'PASSED' || record.result === 'PASS') overall = 'PASS';
  if (record.result === 'FAILED' || record.result === 'FAIL') overall = 'FAIL';

  return (
    <Box className={classes.sheet} data-testid="form-f-ma-003">
      <Box className={classes.formHeader}>
        <Logo className={classes.logo} />
        <Typography className={classes.formTitle} variant="h5">ตารางตรวจเช็คยานพาหนะ</Typography>
      </Box>
      <Box className={classes.fields}>
        <FormField label="ชื่อ พขร." value={record.driverName} />
        <FormField label="วันที่" value={record.inspectionDate} />
        <FormField label="ชื่อบริษัทที่วิ่งงาน" value={record.factoryName} />
        <FormField label="ทะเบียน" value={record.registrationPlate} />
        <FormField label="ประเภทใบขับขี่" value={record.drivingLicenseType} />
        <FormField label="เลขไมล์" value={record.mileage} />
      </Box>
      <Box className={classes.vehicleTypes}>
        <CheckBox checked={record.vehicleType === 'BUS'} label="Bus" />
        <CheckBox checked={record.vehicleType === 'VAN'} label="Van" />
        <CheckBox checked={record.vehicleType === 'MINIBUS'} label="Minibus" />
      </Box>
      <table className={classes.table}>
        <thead>
          <tr>
            <th className={`${classes.cell} ${classes.numberCell}`}>ที่</th>
            <th className={classes.cell}>รายการ</th>
            <th className={`${classes.cell} ${classes.resultCell}`}>ผ่าน</th>
            <th className={`${classes.cell} ${classes.resultCell}`}>ไม่ผ่าน</th>
            <th className={`${classes.cell} ${classes.remarkCell}`}>หมายเหตุ</th>
          </tr>
        </thead>
        <tbody>
          {INSPECTION_CHECKLIST_ITEMS.map((item) => {
            const result = getValue(item.id);
            const status = result && typeof result === 'object' ? result.result : result;
            const remark = result && typeof result === 'object'
              ? result.description || result.remark || '' : '';
            return (
              <tr key={item.id}>
                <td className={`${classes.cell} ${classes.numberCell}`}>{item.id}</td>
                <td className={classes.cell}>{item.label}</td>
                <td className={`${classes.cell} ${classes.resultCell}`}>{status === 'PASS' ? '✓' : ''}</td>
                <td className={`${classes.cell} ${classes.resultCell}`}>{status === 'FAIL' ? '✓' : ''}</td>
                <td className={classes.cell}>{remark}</td>
              </tr>
            );
          })}
          {(() => {
            const additions = Array.isArray(record.additions) ? record.additions : [];
            const lineCount = Math.max(4, additions.length);
            return Array.from({ length: lineCount }, (_, index) => (
              <tr key={`addition-${index}`}>
                {index === 0 && (
                  <th className={`${classes.cell} ${classes.additionLabel}`} rowSpan={lineCount}>Addition</th>
                )}
                <td className={`${classes.cell} ${classes.additionLine}`} colSpan="4">
                  {additions[index] && [additions[index].name, additions[index].description].filter(Boolean).join(' — ')}
                </td>
              </tr>
            ));
          })()}
        </tbody>
      </table>
      <Box className={classes.resultSummary}>
        <CheckBox checked={overall === 'PASS'} label="ผ่าน" />
        <CheckBox checked={overall === 'FAIL'} label="ไม่ผ่าน" />
      </Box>
      <Box className={classes.signatures}>
        <Box className={classes.signature}>
          <Box className={classes.signatureLine}>
            {signatures.inspector && (
              <img className={classes.signatureImage} src={signatures.inspector} alt="ลายเซ็นผู้ตรวจ" />
            )}
          </Box>
          <Typography variant="caption">ผู้ตรวจ</Typography>
        </Box>
        <Box className={classes.signature}>
          <Box className={classes.signatureLine}>
            {signatures.acknowledger && (
              <img
                className={classes.signatureImage}
                src={signatures.acknowledger}
                alt="ลายเซ็นผู้รับทราบ/อนุมัติ"
              />
            )}
          </Box>
          <Typography variant="caption">ผู้รับทราบ/อนุมัติ</Typography>
        </Box>
      </Box>
      <Typography className={classes.code} variant="caption">F-MA-003 Rev.05</Typography>
    </Box>
  );
}

function FactoryDocumentTemplate({ context = {}, records = [], signatures = {} }) {
  const classes = useStyles();
  const {
    monthName, roundNumber, inspectionDate, factoryName
  } = context;
  const renderRows = (rows) => rows.map((record, index) => (
    <tr key={record.inspectionId || `${record.vehicleCode || 'vehicle'}-${index}`}>
      <td className={classes.cell}>{record.rowNumber || index + 1}</td>
      <td className={`${classes.cell} ${classes.factoryRegistration}`}>{record.registrationPlate || ''}</td>
      <td className={`${classes.cell} ${classes.factoryNo}`}>{record.vehicleCode || ''}</td>
      <td className={`${classes.cell} ${classes.factoryType}`}>{record.vehicleType === 'BUS' ? '✓' : ''}</td>
      <td className={`${classes.cell} ${classes.factoryType}`}>{record.vehicleType === 'MINIBUS' ? '✓' : ''}</td>
      <td className={`${classes.cell} ${classes.factoryType}`}>{record.vehicleType === 'VAN' ? '✓' : ''}</td>
      <td className={`${classes.cell} ${classes.factoryResult}`}>{record.result === 'PASSED' ? '✓' : ''}</td>
      <td className={`${classes.cell} ${classes.factoryResult}`}>{record.result === 'FAILED' ? '✓' : ''}</td>
      <td className={`${classes.cell} ${classes.factoryDefects}`}>{record.correctionDetails || ''}</td>
      <td className={`${classes.cell} ${classes.factoryReinspection}`}>{record.reinspectionDate || ''}</td>
    </tr>
  ));

  return (
    <Box className={classes.sheet} data-testid="form-f-ma-008">
      <Box className={classes.formHeader}>
        <Logo className={classes.logo} />
        <Typography className={classes.formTitle} variant="h5">สรุปบันทึกการตรวจรถร่วม</Typography>
      </Box>
      <Box className={classes.factoryFields}>
        <FormField label="ตรวจประจำเดือน" value={monthName} />
        <FormField label="ครั้งที่" value={roundNumber} />
        <FormField label="วันที่เข้าตรวจ" value={inspectionDate} />
        <FormField label="โรงงาน" value={factoryName} />
      </Box>
      <table className={`${classes.table} ${classes.factoryTable}`}>
        <thead>
          <tr>
            <th className={classes.cell} rowSpan="2">ลำดับที่</th>
            <th className={classes.cell} rowSpan="2">ทะเบียน</th>
            <th className={classes.cell} rowSpan="2">No.</th>
            <th className={classes.cell} colSpan="3">ประเภทรถ</th>
            <th className={classes.cell} colSpan="2">ผลการตรวจ</th>
            <th className={classes.cell} rowSpan="2">รายการที่ต้องแก้ไข</th>
            <th className={classes.cell} rowSpan="2">กำหนดเข้าตรวจใหม่</th>
          </tr>
          <tr>
            <th className={classes.cell}>BUS</th>
            <th className={classes.cell}>MINIBUS</th>
            <th className={classes.cell}>VAN</th>
            <th className={classes.cell}>ผ่าน</th>
            <th className={classes.cell}>ไม่ผ่าน</th>
          </tr>
        </thead>
        <tbody>
          {renderRows(records)}
          {records.length === 0 && (
            <tr aria-label="ยังไม่มีรายการตรวจจริง">
              <td className={`${classes.cell} ${classes.emptyRows}`} colSpan="10" />
            </tr>
          )}
        </tbody>
      </table>
      <Box className={`${classes.signatures} ${classes.factorySignatures}`}>
        <Box className={classes.factorySignatureCell}>
          {signatures.inspector && (
            <img
              className={classes.factorySignatureImage}
              src={signatures.inspector}
              alt="ลายเซ็นผู้ตรวจสอบ"
            />
          )}
          <Typography className={classes.factorySignatureTitle}>
            ผู้ตรวจสอบ
            <br />
            Maintenance
          </Typography>
        </Box>
        <Box className={classes.factorySignatureCell}>
          {signatures.acknowledger && (
            <img
              className={classes.factorySignatureImage}
              src={signatures.acknowledger}
              alt="ลายเซ็นผู้รับทราบ"
            />
          )}
          <Typography className={classes.factorySignatureTitle}>
            ผู้รับทราบ
            <br />
            OP
          </Typography>
        </Box>
        <Box className={classes.factorySignatureCell}>
          {signatures.approver && (
            <img
              className={classes.factorySignatureImage}
              src={signatures.approver}
              alt="ลายเซ็นผู้อนุมัติ"
            />
          )}
          <Typography className={classes.factorySignatureTitle}>
            ผู้อนุมัติ
            <br />
            หัวหน้าแผนก Maintenance
          </Typography>
        </Box>
      </Box>
      <Typography className={classes.code} variant="caption">F-MA-008</Typography>
    </Box>
  );
}

IndividualDocumentTemplate.propTypes = {
  record: PropTypes.object,
  signatures: PropTypes.object
};
FactoryDocumentTemplate.propTypes = {
  context: PropTypes.object,
  records: PropTypes.arrayOf(PropTypes.object),
  signatures: PropTypes.object
};

export { IndividualDocumentTemplate, FactoryDocumentTemplate };
