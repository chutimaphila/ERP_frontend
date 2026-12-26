import { getInspection } from 'src/services/vehicleInspectionRecordService';

/**
 * Adds fixedOn (YYYY-MM-DD) to each failed item and Addition of entry that a later correction no
 * longer lists; Additions match by name. corrections: GET /inspection answers, oldest first.
 */
export function markFixes(entry, corrections) {
  const fixedOn = (stillFails) => {
    const fixedBy = corrections.find((correction) => !stillFails(correction));
    return fixedBy ? fixedBy.inspectionDate : null;
  };
  return {
    ...entry,
    items: (entry.items || []).map((item) => (item.result !== 'FAIL' ? item : {
      ...item,
      fixedOn: fixedOn((correction) => (correction.items || [])
        .some((other) => other.itemNo === item.itemNo && other.result === 'FAIL'))
    })),
    additions: (entry.additions || []).map((addition) => ({
      ...addition,
      fixedOn: fixedOn((correction) => (correction.additions || [])
        .some((other) => other.name === addition.name))
    }))
  };
}

/** GET /inspection answers of the corrections made after entry, oldest first. */
export function loadLaterCorrections(entry) {
  const ids = entry.correctionIds || [];
  return Promise.all(ids.slice(ids.indexOf(entry.id) + 1).map((id) => getInspection(id)));
}

/** The entry with its fix dates, for the F-MA-003. */
export async function loadF003Entry(entry) {
  return markFixes(entry, await loadLaterCorrections(entry));
}

/**
 * A driver's daily check (GET /daily-check) in the F-MA-003 layout. The daily form has its own
 * numbered list, not the 32 items of the paper form, so the rows are the ones the driver answered.
 */
export function dailyCheckEntry(check, company) {
  return {
    formCode: ['F-MA-003', check.formVersion].filter(Boolean).join(' · '),
    registrationPlate: [check.plate, check.busNo && `(${check.busNo})`].filter(Boolean).join(' '),
    customerShortName: company,
    driverName: check.driver.name,
    drivingLicenseType: check.licenseType,
    inspectionDate: check.date,
    mileage: check.odometer,
    formType: (check.vehicleType || '').toUpperCase(),
    status: check.passed ? 'PASSED' : 'FAILED',
    recordedBy: check.driver.name,
    rows: check.items.map((item) => ({
      no: item.no, label: item.name, result: item.passed ? 'PASS' : 'FAIL', note: item.note
    })),
    additions: check.addition ? [{ name: check.addition }] : []
  };
}
