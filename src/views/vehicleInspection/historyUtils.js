import { findingsText } from './correctionSheet';

export const OUTCOMES = [
  { value: 'passed', label: 'ผ่าน' },
  { value: 'pending', label: 'ไม่ผ่าน (รอแก้ไข)' },
  { value: 'fixed', label: 'แก้ไขแล้ว' }
];

/** First inspection row (findings=1): passed, fixed (latest correction passed) or pending. */
export function entryOutcome(entry) {
  if (entry.status === 'PASSED') return 'passed';
  return entry.latestCorrection && entry.latestCorrection.status === 'PASSED' ? 'fixed' : 'pending';
}

export function summarize(entries) {
  const count = (outcome) => entries.filter((entry) => entryOutcome(entry) === outcome).length;
  return {
    total: entries.length, passed: count('passed'), pending: count('pending'), fixed: count('fixed')
  };
}

const firstsOf = (entries) => entries.filter((entry) => entry.parentId === null);

/**
 * Factory cards: the booking customer list (CODE, SHORT_NAME, FULL_NAME, already scoped for
 * Operation) plus any factory code seen in the latest round, each with that round's summary.
 */
/** Route code of the "อื่นๆ" card: entries whose vehicle has no factory yet (never a real code). */
export const OTHER_FACTORY_CODE = '-';
export const OTHER_FACTORY_NOTE = 'รถตกหล่นจากระบบ: รถคันนี้ยังไม่มีบริษัทที่วิ่งงานประจำในระบบ '
  + 'เมื่อ Admin เพิ่มข้อมูลบริษัทที่วิ่งงานของรถคันนี้ รถคันนี้จะย้ายไปอยู่ในประวัติของบริษัทดังกล่าวอัตโนมัติ';

/** Search filter of one card: the "อื่นๆ" card asks for entries without a factory. */
export const factoryFilter = (code) => (
  code === OTHER_FACTORY_CODE ? { noCustomer: true } : { customerCode: code }
);

export function factoryCards(customers, latestEntries) {
  const firsts = firstsOf(latestEntries);
  const cards = new Map();
  customers.forEach((row) => {
    if (row.CODE) cards.set(row.CODE, { code: row.CODE, shortName: row.SHORT_NAME || row.CODE, fullName: row.FULL_NAME || '' });
  });
  firsts.forEach((entry) => {
    if (entry.customerCode && !cards.has(entry.customerCode)) {
      cards.set(entry.customerCode, {
        code: entry.customerCode,
        shortName: entry.customerShortName || entry.customerCode,
        fullName: entry.customerFactory || ''
      });
    }
  });
  return [...cards.values()]
    .map((card) => ({
      ...card, summary: summarize(firsts.filter((entry) => entry.customerCode === card.code))
    }))
    .sort((a, b) => a.shortName.localeCompare(b.shortName, 'th'))
    .concat({
      code: OTHER_FACTORY_CODE,
      shortName: 'อื่นๆ',
      fullName: OTHER_FACTORY_NOTE,
      summary: summarize(firsts.filter((entry) => !entry.customerCode))
    });
}

/** Rounds (newest first) in which the factory has first inspections, with their summary. */
export function roundCards(rounds, factoryEntries) {
  const firsts = firstsOf(factoryEntries);
  return rounds
    .map((round) => ({
      round, summary: summarize(firsts.filter((entry) => entry.roundId === round.id))
    }))
    .filter((card) => card.summary.total > 0)
    .reverse();
}

/** Short and full name of the company a vehicle runs for; the code only when no name exists. */
export function companyLabel(shortName, fullName, code) {
  const names = [...new Set([shortName, fullName].filter(Boolean))];
  return names.join(' · ') || code || 'ไม่ระบุบริษัท';
}

/** The Excel columns of the history export (ReportColumnDialog shape). */
export const HISTORY_EXPORT_COLUMNS = [
  ['plate', 'ทะเบียน', 'ข้อมูลรถ'], ['vehicleCode', 'เบอร์รถ', 'ข้อมูลรถ'],
  ['formType', 'ประเภทรถ', 'ข้อมูลรถ'], ['company', 'บริษัทที่วิ่งงาน', 'ข้อมูลรถ'],
  ['round', 'รอบการตรวจ', 'ผลการตรวจ'], ['inspectedOn', 'วันที่ตรวจ', 'ผลการตรวจ'],
  ['inspector', 'ผู้ตรวจ', 'ผลการตรวจ'], ['result', 'ผลตรวจ', 'ผลการตรวจ'],
  ['findings', 'รายการที่ต้องแก้ไข', 'การแก้ไข'], ['dueDate', 'วันนัดตรวจใหม่', 'การแก้ไข'],
  ['fixedOn', 'วันที่แก้ไขแล้ว', 'การแก้ไข']
].map(([key, label, group]) => ({
  key, label, group, defaultChecked: true
}));

/** One row per first inspection (findings=1); formatDate turns YYYY-MM-DD into display text. */
export function historyExportRows(entries, { roundTitle, formatDate }) {
  return entries.map((entry) => {
    const result = entryOutcome(entry);
    const fixedBy = result === 'fixed' ? entry.latestCorrection : null;
    return {
      plate: entry.registrationPlate,
      vehicleCode: entry.vehicleCode || '',
      formType: entry.formType,
      company: companyLabel(entry.customerShortName, entry.customerFactory, entry.customerCode),
      round: roundTitle,
      inspectedOn: formatDate(entry.inspectionDate),
      inspector: entry.recordedBy || '',
      result: OUTCOMES.find((item) => item.value === result).label,
      findings: result === 'passed' ? '' : findingsText(entry),
      dueDate: result === 'pending' && entry.reinspectionDate ? formatDate(entry.reinspectionDate) : '',
      fixedOn: fixedBy ? formatDate(fixedBy.inspectionDate) : ''
    };
  });
}
