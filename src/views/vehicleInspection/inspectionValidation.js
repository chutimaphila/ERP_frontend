import { INSPECTION_CHECKLIST_GROUPS, INSPECTION_CHECKLIST_ITEMS } from './inspectionChecklist';


const inspectionFormTypes = ['BUS', 'VAN', 'MINIBUS'];
const resultValues = ['PASS', 'FAIL'];

export function isMeaningfulText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function getChecklistProgress(results = {}) {
  const counts = INSPECTION_CHECKLIST_ITEMS.reduce((summary, item) => {
    const result = results[item.id] && results[item.id].result;
    if (result === 'PASS') return { ...summary, passed: summary.passed + 1 };
    if (result === 'FAIL') return { ...summary, failed: summary.failed + 1 };
    return { ...summary, unanswered: summary.unanswered + 1 };
  }, {
    total: INSPECTION_CHECKLIST_ITEMS.length, answered: 0, passed: 0, failed: 0, unanswered: 0
  });
  return { ...counts, answered: counts.passed + counts.failed };
}

export function getChecklistGroupProgress(group, results = {}) {
  const answered = group.items.filter((item) => {
    const answer = results[item.id];
    return answer && resultValues.includes(answer.result);
  }).length;
  const hasIncompleteFailure = group.items.some((item) => {
    const answer = results[item.id];
    return answer && answer.result === 'FAIL'
      && (!isMeaningfulText(answer.problemType) || !isMeaningfulText(answer.description));
  });
  return {
    total: group.items.length,
    answered,
    complete: answered === group.items.length && !hasIncompleteFailure
  };
}

export function isValidAddition(addition) {
  return Boolean(addition)
    && isMeaningfulText(addition.name)
    && isMeaningfulText(addition.description);
}

export function requiresReinspection(results = {}, additions = []) {
  return INSPECTION_CHECKLIST_ITEMS.some((item) => (
    results[item.id] && results[item.id].result === 'FAIL'
  )) || additions.some(isValidAddition);
}

export function validateChecklistProgress({
  results = {}, additions = [], processingCount = 0
} = {}) {
  const incompleteItemIds = [];
  INSPECTION_CHECKLIST_ITEMS.forEach((item) => {
    const answer = results[item.id];
    if (!answer || !resultValues.includes(answer.result)) {
      incompleteItemIds.push(item.id);
    } else if (answer.result === 'FAIL'
      && (!isMeaningfulText(answer.problemType) || !isMeaningfulText(answer.description))) {
      incompleteItemIds.push(item.id);
    }
  });
  const incompleteAdditionIds = additions.filter((addition) => !isValidAddition(addition))
    .map((addition) => addition.id);
  const imageProcessingPending = processingCount > 0;
  return {
    valid: incompleteItemIds.length === 0 && incompleteAdditionIds.length === 0
      && !imageProcessingPending,
    incompleteItemIds,
    incompleteAdditionIds,
    imageProcessingPending
  };
}

export function isValidDateOnly(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return date.getUTCFullYear() === Number(match[1])
    && date.getUTCMonth() === Number(match[2]) - 1
    && date.getUTCDate() === Number(match[3]);
}

export function validateReinspectionDate(date, startDate) {
  if (!isValidDateOnly(date)) return 'กรุณาระบุวันที่ตรวจซ้ำให้ถูกต้อง';
  if (!isValidDateOnly(startDate)) return 'ไม่พบวันที่เริ่มตรวจที่ถูกต้อง';
  if (date < startDate) return 'วันที่ตรวจซ้ำต้องไม่ก่อนวันที่เริ่มตรวจ';
  return '';
}

export function validateFinalSubmission(data = {}) {
  const errors = [];
  if (!data.round || !data.round.id) errors.push('กรุณาเลือก รอบการตรวจ');
  if (!data.vehicle || !isMeaningfulText(data.vehicle.vehicleId)
    || !isMeaningfulText(data.vehicle.registrationPlate)) errors.push('กรุณาเลือกยานพาหนะ');
  if (typeof data.mileage !== 'string' || !/^\d+$/.test(data.mileage)
    || !Number.isSafeInteger(Number(data.mileage))) errors.push('กรุณาระบุเลขไมล์เป็นจำนวนเต็ม');
  if (!inspectionFormTypes.includes(data.inspectionFormType)) errors.push('กรุณาเลือกประเภทแบบตรวจ');
  if (!isValidDateOnly(data.startDate)) errors.push('ไม่พบวันที่เริ่มตรวจที่ถูกต้อง');

  const resultKeys = Object.keys(data.results || {});
  const expectedKeys = INSPECTION_CHECKLIST_ITEMS.map((item) => String(item.id));
  if (resultKeys.length !== expectedKeys.length
    || expectedKeys.some((id) => !Object.prototype.hasOwnProperty.call(data.results || {}, id))) {
    errors.push('รายการตรวจต้องมีครบ 32 ข้อและไม่มีรายการซ้ำ');
  }

  INSPECTION_CHECKLIST_ITEMS.forEach((item) => {
    const answer = data.results && data.results[item.id];
    if (!answer || !resultValues.includes(answer.result)) {
      errors.push(`กรุณาระบุผลตรวจข้อ ${item.id}`);
      return;
    }
    if (answer.result === 'FAIL'
      && (!isMeaningfulText(answer.problemType) || !isMeaningfulText(answer.description))) {
      errors.push(`กรุณาระบุประเภทและรายละเอียดปัญหาของข้อ ${item.id}`);
    }
  });

  const additions = Array.isArray(data.additions) ? data.additions : [];
  additions.forEach((addition, index) => {
    if (!isValidAddition(addition)) errors.push(`กรุณากรอกรายการและรายละเอียด Addition ข้อ ${index + 1}`);
  });

  const processingCount = Number(data.processingCount) || 0;
  if (processingCount > 0) errors.push('กรุณารอให้ระบบประมวลผลรูปภาพเสร็จก่อน');
  if (requiresReinspection(data.results, additions)) {
    const reinspectionError = validateReinspectionDate(data.reinspectionDate, data.startDate);
    if (reinspectionError) errors.push(reinspectionError);
  }
  return { valid: errors.length === 0, errors };
}

export function calculateInspectionStatus(data = {}) {
  if (data.isDraft) return 'DRAFT';
  const validation = validateFinalSubmission(data);
  if (!validation.valid) return null;
  return requiresReinspection(data.results, data.additions) ? 'PENDING_CORRECTION' : 'PASSED';
}

export function getChecklistGroupByItemId(itemId) {
  return INSPECTION_CHECKLIST_GROUPS.find((group) => (
    group.items.some((item) => item.id === itemId)
  ));
}

/** Plain-language list of what still blocks the summary step, for the warning box. */
export function describeChecklistGaps(validation, results = {}) {
  const unanswered = [];
  const missingDetail = [];
  validation.incompleteItemIds.forEach((id) => {
    (results[id] && results[id].result === 'FAIL' ? missingDetail : unanswered).push(id);
  });
  const gaps = [];
  if (unanswered.length) {
    gaps.push(`ยังไม่ได้เลือกผลตรวจ ${unanswered.length} ข้อ: ข้อ ${unanswered.join(', ')}`);
  }
  if (missingDetail.length) {
    gaps.push(`ข้อที่ไม่ผ่านยังไม่ได้เลือกประเภทปัญหาหรือกรอกรายละเอียด: ข้อ ${missingDetail.join(', ')}`);
  }
  if (validation.incompleteAdditionIds.length) {
    gaps.push(`Addition ยังกรอกชื่อหรือรายละเอียดไม่ครบ ${validation.incompleteAdditionIds.length} รายการ`);
  }
  if (validation.imageProcessingPending) gaps.push('รูปภาพยังประมวลผลไม่เสร็จ กรุณารอสักครู่');
  return gaps;
}
