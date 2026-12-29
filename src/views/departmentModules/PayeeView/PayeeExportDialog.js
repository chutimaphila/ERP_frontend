import React from 'react';
import PropTypes from 'prop-types';
import { ReportColumnDialog } from 'src/components/ExportReportModal';
import { downloadWorkbook, workbookBlob } from 'src/utils/xlsxExport';
import { companyText } from './PayeeDialogs';

const VEHICLE = 'ข้อมูลรถ';
const ACCOUNT = 'บัญชีธนาคาร';
const column = (key, label, group, value) => ({
  key, label, group, value, defaultChecked: true
});
const COLUMNS = [
  column('code', 'เบอร์รถ', VEHICLE, ({ code }) => code),
  column('company', 'บริษัทที่วิ่งงาน', VEHICLE, companyText),
  column('plate', 'ทะเบียนรถ', VEHICLE, ({ plate }) => plate),
  column('province', 'จังหวัดทะเบียน', VEHICLE, ({ province }) => province),
  column('gps', 'GPS', VEHICLE, ({ gps }) => gps),
  column('owner', 'เจ้าของรถ', VEHICLE, ({ ownerName }) => ownerName),
  column('type', 'ประเภทรถ', VEHICLE, ({ type }) => type),
  column('bank', 'ธนาคาร', ACCOUNT, ({ account }) => account && account.bankName),
  column('accountName', 'ชื่อบัญชี', ACCOUNT, ({ account }) => account && account.accountName),
  column('accountNumber', 'เลขบัญชี', ACCOUNT, ({ account }) => account && account.accountNumber),
  column('branchCode', 'รหัสสาขา', ACCOUNT, ({ account }) => account && account.branchCode)
];
const GROUPS = [VEHICLE, ACCOUNT];

/** Excel of the picked or the filtered vehicles; all cells are text to keep leading zeros. */
function PayeeExportDialog({
  open, selected, filtered, onClose
}) {
  const download = async ({ scope, columns }) => {
    const vehicles = scope === 'SELECTED' ? selected : filtered;
    const picked = COLUMNS.filter(({ key }) => columns.includes(key));
    const blob = await workbookBlob([
      picked.map(({ label }) => label),
      ...vehicles.map((vehicle) => picked.map(({ value }) => value(vehicle) || '-'))
    ], 'ข้อมูลผู้รับเงิน');
    const now = new Date();
    const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((part) => String(part).padStart(2, '0')).join('-');
    downloadWorkbook(blob, `ข้อมูลผู้รับเงิน_${date}.xlsx`);
  };
  return (
    <ReportColumnDialog
      open={open}
      onClose={onClose}
      selectedCount={selected.length}
      filteredCount={filtered.length}
      onConfirmExport={download}
      permittedColumns={COLUMNS}
      groups={GROUPS}
      title="ส่งออกข้อมูลผู้รับเงิน"
      subtitle="ข้อมูลรถและบัญชีธนาคารของเจ้าของรถ"
      selectedLabel="ส่งออกเฉพาะรายการที่เลือก"
      unit="คัน"
      filteredScope="FILTERED"
    />
  );
}

PayeeExportDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  selected: PropTypes.arrayOf(PropTypes.object).isRequired,
  filtered: PropTypes.arrayOf(PropTypes.object).isRequired,
  onClose: PropTypes.func.isRequired
};

export default PayeeExportDialog;
