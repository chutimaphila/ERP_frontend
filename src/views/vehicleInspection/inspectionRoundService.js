import {
  getCurrentBuddhistYear,
  getCurrentBangkokMonth,
  THAI_MONTH_NAMES
} from './vehicleInspectionDateUtils';

const mockRounds = [];

export function getBuddhistYear(date = new Date()) {
  return getCurrentBuddhistYear(date);
}

export function getInspectionMonth(date = new Date()) {
  return getCurrentBangkokMonth(date);
}

export function createRoundTitle(year, roundNumber, month = getInspectionMonth()) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return '';
  return `รอบการตรวจรถครั้งที่ ${roundNumber} เดือน${THAI_MONTH_NAMES[month - 1]} ${year}`;
}

function ensureInitialRounds() {
  if (mockRounds.length) return;
  const year = getBuddhistYear();
  const month = getInspectionMonth();
  [1, 2].forEach((roundNumber) => {
    mockRounds.push({
      id: `preview-${year}-${roundNumber}`,
      year,
      roundNumber,
      month,
      title: createRoundTitle(year, roundNumber, month),
      remarks: '',
      status: roundNumber === 1 ? 'open' : 'closed'
    });
  });
  mockRounds.push({
    id: `preview-${year - 1}-4`,
    year: year - 1,
    roundNumber: 4,
    month,
    title: createRoundTitle(year - 1, 4, month),
    remarks: '',
    status: 'pending_correction'
  });
}

export async function listInspectionRounds(year) {
  ensureInitialRounds();
  return mockRounds
    .filter((round) => year === undefined || year === null || round.year === year)
    .map((round) => ({ ...round }))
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

export async function createInspectionRound({
  year,
  roundNumber,
  month = getInspectionMonth(),
  remarks = ''
}) {
  ensureInitialRounds();
  if (!Number.isInteger(year) || year < 1 || ![1, 2, 3, 4].includes(roundNumber)
    || !Number.isInteger(month) || month < 1 || month > 12) {
    const error = new Error('Invalid mock inspection round.');
    error.code = 'INVALID_ROUND';
    throw error;
  }
  if (mockRounds.some((round) => round.year === year && round.roundNumber === roundNumber)) {
    const error = new Error('This mock inspection round already exists.');
    error.code = 'DUPLICATE_ROUND';
    throw error;
  }

  const round = {
    id: `preview-${year}-${roundNumber}`,
    year,
    roundNumber,
    month,
    title: createRoundTitle(year, roundNumber, month),
    remarks: typeof remarks === 'string' ? remarks.trim() : '',
    status: 'open'
  };
  mockRounds.push(round);
  return { ...round };
}

export function resetMockInspectionRoundsForTests() {
  mockRounds.length = 0;
}
