import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { searchInspections } from 'src/services/vehicleInspectionRecordService';
import { downloadWorkbook, workbookBlob } from 'src/utils/xlsxExport';
import { buildCorrectionSheets } from '../correctionSheet';
import ExportScopeDialog from '../ExportScopeDialog';
import {
  HISTORY_EXPORT_COLUMNS, companyOptions, exportTable, historyExportRows, inCompany
} from '../historyUtils';
import { formatThaiInspectionDate } from '../vehicleInspectionDateUtils';

/**
 * Exports a round's first inspections, of one company or all the user sees: kind 'excel' downloads
 * every history column, 'pdf' hands the F-MA-008 sheets to onOpenPdf. rounds: newest first.
 */
function HistoryExportDialog({
  kind, rounds, onClose, onOpenPdf
}) {
  const [roundId, setRoundId] = useState(rounds[0].id);
  const [entries, setEntries] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const companies = useMemo(() => entries && companyOptions(entries), [entries]);
  const round = rounds.find((item) => item.id === roundId);

  useEffect(() => {
    let active = true;
    setEntries(null);
    setError('');
    searchInspections({ roundId, firstOnly: true, findings: true })
      .then((rows) => { if (active) setEntries(rows); })
      .catch(() => { if (active) setError('โหลดผลตรวจของรอบนี้ไม่สำเร็จ กรุณาลองใหม่'); });
    return () => { active = false; };
  }, [roundId]);

  const confirm = async ({ code, vehicleGroup }) => {
    const chosen = entries.filter((entry) => inCompany(entry, code));
    const company = code ? `_${companies.find((item) => item.code === code).shortName}` : '';
    const suffix = `${round.year}_ครั้งที่${round.roundNumber}${company}`;
    if (kind === 'pdf') {
      onOpenPdf({
        data: buildCorrectionSheets(chosen, round, vehicleGroup), fileName: `F-MA-008_${suffix}.pdf`
      });
      return;
    }
    setBusy(true);
    setError('');
    try {
      const rows = historyExportRows(chosen, {
        roundTitle: round.title, formatDate: formatThaiInspectionDate
      });
      downloadWorkbook(
        await workbookBlob(exportTable(HISTORY_EXPORT_COLUMNS, rows), 'ประวัติการตรวจเช็ค'),
        `ประวัติการตรวจเช็ค_${suffix}.xlsx`
      );
      onClose();
    } catch (exportError) {
      setBusy(false);
      setError('สร้างไฟล์ไม่สำเร็จ กรุณาลองใหม่');
    }
  };

  return (
    <ExportScopeDialog
      title={kind === 'pdf' ? 'ส่งออก PDF F-MA-008' : 'ส่งออก Excel ประวัติการตรวจเช็ค'}
      description="รวมรถทุกคันที่ตรวจในรอบที่เลือก ทั้งผ่านและไม่ผ่าน"
      rounds={rounds}
      roundId={roundId}
      onRoundChange={setRoundId}
      companies={companies}
      withHeading={kind === 'pdf'}
      confirmLabel={kind === 'pdf' ? 'เปิดเอกสาร' : 'ดาวน์โหลดไฟล์ Excel'}
      busy={busy}
      error={error}
      onClose={onClose}
      onConfirm={confirm}
    />
  );
}

HistoryExportDialog.propTypes = {
  kind: PropTypes.oneOf(['excel', 'pdf']).isRequired,
  rounds: PropTypes.arrayOf(PropTypes.object).isRequired,
  onClose: PropTypes.func.isRequired,
  onOpenPdf: PropTypes.func.isRequired
};

export default HistoryExportDialog;
