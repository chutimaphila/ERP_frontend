export function groupInspectionHistory(records = []) {
  const years = new Map();

  records.forEach((record) => {
    if (!record || record.cycleId === undefined || record.cycleId === null || record.cycleId === ''
      || record.factoryId === undefined || record.factoryId === null || record.factoryId === ''
      || !Number.isInteger(record.year) || !Number.isInteger(record.roundNumber)) return;

    const yearKey = String(record.year);
    if (!years.has(yearKey)) years.set(yearKey, { year: record.year, cycles: new Map() });
    const yearGroup = years.get(yearKey);
    const cycleKey = String(record.cycleId);
    if (!yearGroup.cycles.has(cycleKey)) {
      yearGroup.cycles.set(cycleKey, {
        id: record.cycleId,
        year: record.year,
        roundNumber: record.roundNumber,
        month: record.month,
        monthName: record.monthName || '',
        inspectionDate: record.inspectionDate || '',
        title: record.cycleTitle || '',
        factories: new Map()
      });
    }

    const cycle = yearGroup.cycles.get(cycleKey);
    const factoryKey = String(record.factoryId);
    if (!cycle.factories.has(factoryKey)) {
      cycle.factories.set(factoryKey, {
        id: record.factoryId,
        name: record.factoryName || '',
        records: [],
        summary: null
      });
    }

    const factory = cycle.factories.get(factoryKey);
    factory.records.push(record);
    if (record.factorySummary && record.factorySummary.complete === true) {
      factory.summary = {
        vehicleCount: record.factorySummary.vehicleCount,
        passedCount: record.factorySummary.passedCount,
        failedCount: record.factorySummary.failedCount
      };
    }
  });

  return Array.from(years.values())
    .sort((first, second) => second.year - first.year)
    .map((yearGroup) => ({
      year: yearGroup.year,
      cycles: Array.from(yearGroup.cycles.values())
        .sort((first, second) => first.roundNumber - second.roundNumber)
        .map((cycle) => ({
          ...cycle,
          factories: Array.from(cycle.factories.values())
            .sort((first, second) => first.name.localeCompare(second.name, 'th'))
        }))
    }));
}

export function getHistoryFilterOptions(records = []) {
  const years = new Set();
  const rounds = new Set();
  const factories = new Map();

  records.forEach((record) => {
    if (Number.isInteger(record.year)) years.add(record.year);
    if (record.cycleId !== undefined && record.cycleId !== null && record.cycleId !== ''
      && Number.isInteger(record.roundNumber)) {
      rounds.add(`${record.cycleId}:${record.roundNumber}`);
    }
    if (record.factoryId !== undefined && record.factoryId !== null && record.factoryId !== '') {
      factories.set(String(record.factoryId), {
        id: record.factoryId,
        name: record.factoryName || ''
      });
    }
  });

  return {
    years: Array.from(years).sort((first, second) => second - first),
    rounds: Array.from(rounds).sort(),
    factories: Array.from(factories.values()).sort((first, second) => (
      first.name.localeCompare(second.name, 'th')
    ))
  };
}
