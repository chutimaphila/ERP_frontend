import { INSPECTION_CHECKLIST_ITEMS } from './inspectionChecklist';

export const CORRECTION_TABS = [
  { value: 'overdue', label: 'เลยกำหนด' },
  { value: 'waiting', label: 'รอแก้ไข' },
  { value: 'fixed', label: 'แก้ไขแล้ว' }
];

export const itemLabel = (itemNo) => {
  const item = INSPECTION_CHECKLIST_ITEMS.find((candidate) => candidate.id === itemNo);
  return item ? item.label : `ข้อ ${itemNo}`;
};

/**
 * State of a first inspection that needed correction, from its search row (findings=1):
 * fixed when the latest correction passed; otherwise waiting, or overdue once the latest
 * appointment is before today. attempt: the visit that is due next (1 before any correction).
 */
export function correctionState(entry, today) {
  const latest = entry.latestCorrection || entry;
  const count = entry.correctionCount || 0;
  if (latest.status === 'PASSED') {
    return {
      state: 'fixed', attempt: count, dueDate: null, fixedOn: latest.inspectionDate
    };
  }
  const dueDate = latest.reinspectionDate || null;
  return {
    state: dueDate && dueDate < today ? 'overdue' : 'waiting', attempt: count + 1, dueDate, fixedOn: null
  };
}

export const correctionStateLabel = ({ state, attempt }) => (
  state === 'fixed' ? 'แก้ไขแล้ว' : `รอแก้ไขครั้งที่ ${attempt}`
);

/** What the re-check covers: the latest entry's failed items, then its Additions. */
export function correctionTargets(latest) {
  const items = (latest.items || []).filter((item) => item.result === 'FAIL').map((item) => ({
    key: `item-${item.itemNo}`,
    itemNo: item.itemNo,
    title: `${item.itemNo}. ${itemLabel(item.itemNo)}`,
    problemType: item.problemType || '',
    description: item.description || ''
  }));
  const additions = (latest.additions || []).map((addition) => ({
    key: `addition-${addition.id}`,
    additionId: addition.id,
    title: `Addition: ${addition.name}`,
    name: addition.name,
    problemType: '',
    description: addition.description || ''
  }));
  return items.concat(additions);
}

/**
 * The correction entry for inspections/create: all 32 items (items not re-checked are copied from
 * the latest entry, without its notes), Additions still failing, and notes of passed Additions in
 * remarks (an Addition that passes has no row left to hold it). answers: key -> {result, note}.
 */
export function buildCorrectionBody({
  first, latest, answers, reinspectionDate, today
}) {
  const targets = correctionTargets(latest);
  const answerOf = (key) => answers[key] || {};
  const items = (latest.items || []).map((item) => {
    const target = targets.find((candidate) => candidate.itemNo === item.itemNo);
    if (!target) return { itemNo: item.itemNo, result: 'PASS' };
    const { result, note = '' } = answerOf(target.key);
    return result === 'FAIL'
      ? {
        itemNo: item.itemNo,
        result: 'FAIL',
        problemType: target.problemType || null,
        description: note.trim() || target.description || 'แก้ไขยังไม่ผ่าน'
      }
      : { itemNo: item.itemNo, result: 'PASS', description: note.trim() || null };
  });
  const additionTargets = targets.filter((target) => target.additionId);
  const failing = additionTargets.filter((target) => answerOf(target.key).result === 'FAIL');
  const passedNotes = additionTargets
    .filter((target) => answerOf(target.key).result === 'PASS')
    .map((target) => `Addition ${target.name}: แก้ไขแล้ว${answerOf(target.key).note && answerOf(target.key).note.trim() ? ` (${answerOf(target.key).note.trim()})` : ''}`);
  const stillFailing = items.some((item) => item.result === 'FAIL') || failing.length > 0;
  return {
    roundId: first.roundId,
    vehicleId: first.vehicleId,
    parentId: first.id,
    formType: latest.formType,
    mileage: latest.mileage === undefined ? null : latest.mileage,
    inspectionDate: today,
    items,
    additions: failing.map((target) => ({
      id: null,
      name: target.name,
      description: (answerOf(target.key).note || '').trim() || target.description
    })),
    remarks: passedNotes.length ? passedNotes.join('\n') : null,
    reinspectionDate: stillFailing ? reinspectionDate : null
  };
}

/**
 * The re-checks of one finding, up to the one that passed it. corrections: history records
 * (toHistoryRecord), oldest first; resultOf(correction) -> {result, note, attachments}.
 */
function fixAttempts(corrections, resultOf) {
  const attempts = corrections.map((correction) => ({
    id: correction.inspectionId,
    attempt: correction.correctionIds.indexOf(correction.inspectionId) + 1,
    date: correction.inspectionDate,
    inspector: correction.inspectorName,
    ...resultOf(correction)
  }));
  const passed = attempts.findIndex((attempt) => attempt.result === 'PASS');
  return passed < 0 ? attempts : attempts.slice(0, passed + 1);
}

export const itemFixAttempts = (corrections, itemNo) => fixAttempts(corrections, (correction) => {
  const item = correction.checklistResults.find((other) => other.itemId === itemNo) || {};
  return { result: item.result, note: item.description || '', attachments: item.attachments || [] };
});

/** Additions match by name; a passed one is only a line in the remarks (buildCorrectionBody). */
export const additionFixAttempts = (corrections, name) => fixAttempts(corrections, (correction) => {
  const failing = correction.additions.find((other) => other.name === name);
  if (failing) return { result: 'FAIL', note: failing.description || '', attachments: failing.attachments };
  const [, line = ''] = correction.remarks.split(`Addition ${name}: แก้ไขแล้ว`);
  return {
    result: 'PASS',
    note: line.split('\nAddition ')[0].trim().replace(/^\(([\s\S]*)\)$/, '$1'),
    attachments: correction.fixedAdditionImages.filter((image) => image.additionName === name)
  };
});

/**
 * Photos to upload after the correction is saved: items by itemNo, failing Additions by the new
 * id the server returned (additionIds follow buildCorrectionBody's additions order). A passed
 * Addition has no row on the correction, so its photos go to the first inspection's Addition of
 * that name (or the latest entry's, when it was added later).
 */
export function correctionUploads({
  first, targets, answers, photos, additionIds
}) {
  const failingAdditions = targets.filter((target) => target.additionId
    && (answers[target.key] || {}).result === 'FAIL');
  const place = (target) => {
    if (target.itemNo) return { itemNo: target.itemNo };
    const failingIndex = failingAdditions.indexOf(target);
    if (failingIndex >= 0) return { additionId: additionIds[failingIndex] };
    const original = (first.additions || []).find((addition) => addition.name === target.name);
    return { additionId: original ? original.id : target.additionId };
  };
  const uploads = [];
  targets.forEach((target) => (photos[target.key] || []).forEach((photo) => (
    uploads.push({ ...place(target), blob: photo.blob }))));
  return uploads;
}

/** Every target answered, and a new appointment when something still fails (Thai messages). */
export function correctionProblems(latest, answers, reinspectionDate, today) {
  const targets = correctionTargets(latest);
  const problems = [];
  const unanswered = targets.filter((target) => !(answers[target.key] || {}).result);
  if (unanswered.length) problems.push(`ยังไม่ได้เลือกผลตรวจ ${unanswered.length} รายการ`);
  const failing = targets.some((target) => answers[target.key] && answers[target.key].result === 'FAIL');
  if (failing && !reinspectionDate) problems.push('ยังไม่ผ่านบางรายการ กรุณากำหนดวันนัดตรวจครั้งถัดไป');
  if (failing && reinspectionDate && reinspectionDate < today) problems.push('วันนัดตรวจครั้งถัดไปต้องไม่ก่อนวันนี้');
  return problems;
}

/** The Excel columns of the correction export (ReportColumnDialog shape). */
export const CORRECTION_EXPORT_COLUMNS = [
  ['plate', 'ทะเบียน', 'ข้อมูลรถ'], ['vehicleCode', 'เบอร์รถ', 'ข้อมูลรถ'], ['formType', 'ประเภทรถ', 'ข้อมูลรถ'],
  ['factory', 'บริษัทที่วิ่งงาน', 'ข้อมูลรถ'], ['round', 'รอบการตรวจ', 'ข้อมูลรถ'],
  ['item', 'รายการ', 'รายการแก้ไข'], ['problem', 'ปัญหาที่พบ', 'รายการแก้ไข'], ['inspectedOn', 'วันที่ตรวจพบ', 'รายการแก้ไข'],
  ['inspector', 'ผู้ตรวจ', 'รายการแก้ไข'], ['status', 'สถานะ', 'การแก้ไข'], ['dueDate', 'วันนัดตรวจ', 'การแก้ไข'],
  ['fixedOn', 'วันที่แก้ไขแล้ว', 'การแก้ไข'], ['reinspector', 'ผู้ตรวจซ้ำ', 'การแก้ไข'], ['attempts', 'จำนวนครั้งที่ตรวจซ้ำ', 'การแก้ไข']
].map(([key, label, group]) => ({
  key, label, group, defaultChecked: true
}));

/**
 * One row per failed item / Addition of each first inspection in firstEntries. A finding is
 * fixed by the first correction (from allEntries, same round, findings=1) that no longer
 * lists it; Additions match by name. formatDate turns YYYY-MM-DD into the sheet's date text.
 */
export function correctionExportRows(firstEntries, allEntries, { today, roundTitle, formatDate }) {
  const rows = [];
  firstEntries.forEach((first) => {
    const corrections = allEntries
      .filter((entry) => entry.parentId === first.id)
      .sort((a, b) => (a.createdAt === b.createdAt
        ? a.id - b.id
        : String(a.createdAt).localeCompare(String(b.createdAt))));
    const overall = correctionState(first, today);
    const findings = (first.failedItems || []).map((item) => ({
      title: `${item.itemNo}. ${itemLabel(item.itemNo)}`,
      problem: [item.problemType, item.description].filter(Boolean).join(': '),
      stillListed: (entry) => (entry.failedItems || [])
        .some((failed) => failed.itemNo === item.itemNo)
    })).concat((first.additions || []).map((addition) => ({
      title: `Addition: ${addition.name}`,
      problem: addition.description,
      stillListed: (entry) => (entry.additions || []).some((other) => other.name === addition.name)
    })));
    findings.forEach((finding) => {
      const fixedBy = corrections.find((entry) => !finding.stillListed(entry));
      const pendingState = overall.state === 'fixed' ? 'waiting' : overall.state;
      rows.push({
        plate: first.registrationPlate,
        vehicleCode: first.vehicleCode || '',
        formType: first.formType,
        factory: first.customerShortName || first.customerFactory || first.customerCode || '',
        round: roundTitle,
        item: finding.title,
        problem: finding.problem || '',
        inspectedOn: formatDate(first.inspectionDate),
        inspector: first.recordedBy || '',
        status: fixedBy ? 'แก้ไขแล้ว' : CORRECTION_TABS.find((tab) => tab.value === pendingState).label,
        dueDate: fixedBy || !overall.dueDate ? '' : formatDate(overall.dueDate),
        fixedOn: fixedBy ? formatDate(fixedBy.inspectionDate) : '',
        reinspector: fixedBy ? fixedBy.recordedBy || '' : '',
        attempts: corrections.length
      });
    });
  });
  return rows;
}
