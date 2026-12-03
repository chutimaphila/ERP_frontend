const mockRounds = [];

export function getBuddhistYear(date = new Date()) {
  return date.getFullYear() + 543;
}

export function createRoundTitle(year, roundNumber) {
  return `รอบการตรวจที่ ${roundNumber} ประจำปี ${year}`;
}

function ensureInitialRounds() {
  if (mockRounds.length) return;
  const currentYear = getBuddhistYear();
  [1, 2].forEach((roundNumber) => {
    mockRounds.push({
      id: `preview-${currentYear}-${roundNumber}`,
      year: currentYear,
      roundNumber,
      title: createRoundTitle(currentYear, roundNumber),
      remarks: '',
      status: 'open'
    });
  });
}

export async function listInspectionRounds(year) {
  ensureInitialRounds();
  return mockRounds
    .filter((round) => year === undefined || round.year === year)
    .map((round) => ({ ...round }))
    .sort((first, second) => first.year - second.year || first.roundNumber - second.roundNumber);
}

export async function createInspectionRound({ year, roundNumber, remarks = '' }) {
  ensureInitialRounds();
  if (!Number.isInteger(year) || ![1, 2, 3].includes(roundNumber)) {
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
    title: createRoundTitle(year, roundNumber),
    remarks: typeof remarks === 'string' ? remarks.trim() : '',
    status: 'open'
  };
  mockRounds.push(round);
  return { ...round };
}

export function resetMockInspectionRoundsForTests() {
  mockRounds.length = 0;
}
