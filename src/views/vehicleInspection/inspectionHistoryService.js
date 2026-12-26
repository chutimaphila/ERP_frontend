import { getInspection, listInspections } from 'src/services/vehicleInspectionRecordService';
import { createEmptyChecklistResults } from './inspectionChecklist';
import { listInspectionRounds } from './inspectionRoundService';
import { THAI_MONTH_NAMES } from './vehicleInspectionDateUtils';

const NO_FACTORY = 'NO_FACTORY';

/** A saved image as an ImageAttachments entry (no blob: the thumbnail fetches it). */
export function toSavedAttachment(image) {
  return {
    id: `saved-image-${image.id}`, serverId: image.id, fileName: `รูป ${image.id}.jpg`, size: image.size
  };
}

const imagesOf = (entry, key, value) => (entry.images || [])
  .filter((image) => image[key] === value).map(toSavedAttachment);

export const ownsAddition = (entry, additionId) => (entry.additions || [])
  .some((addition) => addition.id === additionId);

/** One API entry (GET inspections / inspection) in the record shape the history views use. */
export function toHistoryRecord(round, entry) {
  return {
    inspectionId: entry.id,
    parentId: entry.parentId,
    isCorrection: entry.isCorrection,
    cycleId: round.id,
    cycleTitle: round.title,
    year: round.year,
    roundNumber: round.roundNumber,
    month: round.month,
    monthName: THAI_MONTH_NAMES[round.month - 1] || '',
    roundStatus: round.roundStatus,
    factoryId: entry.customerCode || NO_FACTORY,
    customerFactory: entry.customerFactory || '',
    factoryName: entry.customerShortName || entry.customerFactory || 'ไม่ระบุบริษัท',
    vehicleId: entry.vehicleId,
    registrationPlate: entry.registrationPlate,
    vehicleType: entry.formType,
    formType: entry.formType,
    // current vehicle data, sent with one entry (GET inspection) only
    vehicleCode: entry.vehicleCode || '',
    province: entry.province || '',
    driverName: entry.driverName || '',
    drivingLicenseType: entry.drivingLicenseType || '',
    // history views treat anything but PASSED as needing correction
    result: entry.status === 'PASSED' ? 'PASSED' : 'FAILED',
    status: entry.status,
    inspectionDate: entry.inspectionDate,
    reinspectionDate: entry.reinspectionDate || '',
    inspectorName: entry.recordedBy,
    updatedAt: entry.updatedAt,
    updatedBy: entry.updatedBy,
    mileage: entry.mileage === undefined ? null : entry.mileage,
    remarks: entry.remarks || '',
    checklistResults: (entry.items || []).map((item) => ({
      itemId: item.itemNo,
      result: item.result,
      problemType: item.problemType || '',
      description: [item.problemType, item.description].filter(Boolean).join(': '),
      attachments: imagesOf(entry, 'itemNo', item.itemNo)
    })),
    additions: (entry.additions || []).map((addition) => ({
      ...addition, attachments: imagesOf(entry, 'additionId', addition.id)
    })),
    // evidence photos of Additions that passed on this correction: they belong to an earlier entry
    fixedAdditionImages: (entry.images || [])
      .filter((image) => image.additionId !== null && !ownsAddition(entry, image.additionId))
      .map((image) => ({ ...toSavedAttachment(image), additionName: image.additionName })),
    correctionIds: entry.correctionIds || []
  };
}

/**
 * Every entry of every round the user can see.
 * shortcut: one request per round (rounds are few, 4 a year);
 * add a bulk endpoint if history grows slow.
 */
export async function loadInspectionHistory() {
  const rounds = await listInspectionRounds();
  const perRound = await Promise.all(rounds.map(async (round) => (
    (await listInspections(round.id)).map((entry) => toHistoryRecord(round, entry))
  )));
  // no .flat(): browserslist still lists IE 11
  return perRound.reduce((all, records) => all.concat(records), []);
}

/** One entry with its 32 results, plus its round. */
export async function loadInspectionDetail(inspectionId) {
  const [entry, rounds] = await Promise.all([getInspection(inspectionId), listInspectionRounds()]);
  const round = rounds.find((item) => item.id === entry.roundId);
  if (!round) {
    const error = new Error('Round not found.');
    error.code = 'NOT_FOUND';
    throw error;
  }
  return { round, entry, record: toHistoryRecord(round, entry) };
}

/** The vehicle as recorded on the entry (the master record may have changed since). */
export function toWorkflowVehicle(entry) {
  return {
    vehicleId: String(entry.vehicleId),
    registrationPlate: entry.registrationPlate,
    vehicleType: entry.formType,
    driverName: null,
    customerFactory: entry.customerFactory || null,
    customerShortName: entry.customerShortName || null,
    drivingLicenseType: null
  };
}

/** API entry to the workflow's draft shape, so the existing form can edit it. */
export function toWorkflowDraft(entry) {
  const results = createEmptyChecklistResults();
  (entry.items || []).forEach((item) => {
    results[item.itemNo] = {
      ...results[item.itemNo],
      result: item.result,
      problemType: item.problemType || '',
      description: item.description || '',
      attachments: imagesOf(entry, 'itemNo', item.itemNo)
    };
  });
  return {
    id: '',
    vehicle: toWorkflowVehicle(entry),
    mileage: entry.mileage === null || entry.mileage === undefined ? '' : String(entry.mileage),
    inspectionFormType: entry.formType,
    startDate: entry.inspectionDate,
    results,
    additions: (entry.additions || []).map((addition) => ({
      id: `saved-addition-${addition.id}`,
      serverId: addition.id,
      name: addition.name,
      description: addition.description,
      attachments: imagesOf(entry, 'additionId', addition.id)
    })),
    reinspectionDate: entry.reinspectionDate || '',
    remarks: entry.remarks || '',
    currentStep: 2
  };
}
