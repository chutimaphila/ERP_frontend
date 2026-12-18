import { closeRound, createRound, listRounds } from 'src/services/vehicleInspectionRecordService';
import {
  getCurrentBangkokMonth,
  getCurrentBangkokYear,
  THAI_MONTH_NAMES
} from './vehicleInspectionDateUtils';

// Rounds use Gregorian years across the ERP (docs/vehicle-inspection-scope.md).
export function getInspectionYear(date = new Date()) {
  return getCurrentBangkokYear(date);
}

export function getInspectionMonth(date = new Date()) {
  return getCurrentBangkokMonth(date);
}

export function createRoundTitle(year, roundNumber, month = getInspectionMonth()) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return '';
  return `รอบการตรวจรถครั้งที่ ${roundNumber} เดือน${THAI_MONTH_NAMES[month - 1]} ${year}`;
}

/**
 * Display status: open rounds are "open"; a closed round with vehicles whose latest entry
 * still needs correction is "pending_correction", otherwise "closed".
 */
export function toDisplayRound(round) {
  let status = 'closed';
  if (round.status === 'open') status = 'open';
  else if (round.pendingCorrectionVehicles > 0) status = 'pending_correction';
  return {
    ...round,
    roundStatus: round.status,
    status,
    title: createRoundTitle(round.year, round.roundNumber, round.month),
    remarks: round.remarks || ''
  };
}

export async function listInspectionRounds() {
  const rounds = await listRounds();
  return (Array.isArray(rounds) ? rounds : []).map(toDisplayRound)
    .sort((first, second) => first.year - second.year
      || first.roundNumber - second.roundNumber
      || first.month - second.month);
}

export function filterInspectionRounds(rounds, {
  year = null,
  status = 'ALL',
  roundNumber = null
} = {}) {
  return rounds.filter((round) => (year === null || round.year === year)
    && (status === 'ALL' || round.status === status)
    && (roundNumber === null || round.roundNumber === roundNumber));
}

export async function createInspectionRound(fields, csrfToken) {
  try {
    return await createRound({ ...fields, remarks: typeof fields.remarks === 'string' ? fields.remarks.trim() : '' }, csrfToken);
  } catch (error) {
    if (error.code === 'CONFLICT') error.code = 'DUPLICATE_ROUND';
    throw error;
  }
}

export const closeInspectionRound = (id, csrfToken) => closeRound(id, csrfToken);
