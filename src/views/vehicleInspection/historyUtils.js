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
    .sort((a, b) => a.shortName.localeCompare(b.shortName, 'th'));
}

/** Rounds (newest first) in which the factory has first inspections, with their summary. */
export function roundCards(rounds, factoryEntries) {
  const firsts = firstsOf(factoryEntries);
  return rounds
    .map((round) => ({
      round, summary: summarize(firsts.filter((entry) => entry.roundId === round.id))
    }))
    .filter((card) => card.summary.total > 0)
    .sort((a, b) => b.round.id - a.round.id);
}

/** Short and full name of the company a vehicle runs for; the code only when no name exists. */
export function companyLabel(shortName, fullName, code) {
  const names = [...new Set([shortName, fullName].filter(Boolean))];
  return names.join(' · ') || code || 'ไม่ระบุบริษัท';
}
