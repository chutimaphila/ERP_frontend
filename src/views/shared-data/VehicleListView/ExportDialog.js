import React from 'react';
import PropTypes from 'prop-types';
import { ReportColumnDialog } from 'src/components/ExportReportModal';

const COLUMN_LABELS = {
  VH_CODE: 'เบอร์รถ',
  VH_TYPE: 'ประเภทรถ',
  VH_REGIS_PLATE: 'ทะเบียนรถ',
  VH_REGIS_PROVINCE: 'จังหวัดทะเบียน',
  TAX_EXP_DATE: 'วันหมดอายุป้ายทะเบียนภาษี',
  ACT_EXP_DATE: 'วันหมดอายุ พ.ร.บ.',
  INRC_EXP_DATE: 'วันหมดอายุประกัน',
  VH_GPS: 'GPS',
  OWNER_NAME: 'เจ้าของรถ',
  DRIVER_NAME: 'ผู้ขับรถ',
  CUSTOMER_SHORT_NAME: 'บริษัทที่วิ่งงาน',
  UDATE: 'อัปเดตล่าสุด'
};

const COLUMN_GROUPS = [
  { title: 'ข้อมูลรถ', columns: ['VH_CODE', 'VH_TYPE', 'VH_REGIS_PLATE', 'VH_REGIS_PROVINCE', 'VH_GPS'] },
  { title: 'ผู้เกี่ยวข้อง', columns: ['CUSTOMER_SHORT_NAME', 'OWNER_NAME', 'DRIVER_NAME'] },
  { title: 'วันสำคัญ', columns: ['TAX_EXP_DATE', 'ACT_EXP_DATE', 'INRC_EXP_DATE', 'UDATE'] }
];

const groups = COLUMN_GROUPS.map((group) => group.title);
const columns = COLUMN_GROUPS.reduce((all, group) => all.concat(group.columns.map((key) => ({
  key, label: COLUMN_LABELS[key], group: group.title, defaultChecked: true
}))), []);

function VehicleExportDialog({ open, onClose, selectedCount, total, onExport }) {
  return (
    <ReportColumnDialog
      open={open}
      onClose={onClose}
      selectedCount={selectedCount}
      filteredCount={total}
      onConfirmExport={onExport}
      permittedColumns={columns}
      groups={groups}
      title="ส่งออกรายการยานพาหนะ"
      subtitle="ส่งออกรายการยานพาหนะ"
      selectedLabel="ส่งออกเฉพาะรายการที่เลือก"
      unit="คัน"
      filteredScope="FILTERED"
    />
  );
}

VehicleExportDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  selectedCount: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  onExport: PropTypes.func.isRequired
};

export default VehicleExportDialog;
