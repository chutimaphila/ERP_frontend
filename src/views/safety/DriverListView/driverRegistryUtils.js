export function buildCustomerOptions(drivers = []) {
  const byCode = new Map();
  drivers.forEach((driver) => {
    const code = driver.M_CUSTOMER;
    if (!code || code === '-') return;
    if (!byCode.has(code)) {
      const fullName = driver.CUSTOMER_FULL_NAME || '';
      const shortName = driver.CUSTOMER_SHORT_NAME || '';
      byCode.set(code, {
        code,
        fullName,
        shortName,
        label: shortName || fullName || code
      });
    }
  });

  const options = Array.from(byCode.values()).sort((left, right) => {
    if (left.code === 'CL033') return 1;
    if (right.code === 'CL033') return -1;
    return left.label.localeCompare(right.label, undefined, { sensitivity: 'base' });
  });
  const labelCounts = options.reduce((counts, customer) => ({
    ...counts,
    [customer.label]: (counts[customer.label] || 0) + 1
  }), {});

  return options.map((customer) => ({
    ...customer,
    displayLabel: labelCounts[customer.label] > 1
      ? `${customer.label} (${customer.code})`
      : customer.label
  }));
}

export function filterCustomerOptions(customers = [], query = '') {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  if (!normalizedQuery) return customers;
  return customers.filter((customer) => [
    customer.fullName,
    customer.shortName,
    customer.code
  ].some((value) => String(value || '').toLowerCase().includes(normalizedQuery)));
}

export function matchesDriverKeyword(driver, query) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  if (!normalizedQuery) return true;
  const vehicleTerms = (Array.isArray(driver.vehicles) ? driver.vehicles : [])
    .reduce((terms, vehicle) => terms.concat([
      vehicle.VH_CODE,
      vehicle.VH_REGIS_PLATE,
      vehicle.VH_REGIS_PROVINCE
    ]), []);
  const searchableText = [
    driver.EMPLOYEE_CODE,
    driver.FULL_NAME,
    driver.DRIVER_LC_NO,
    driver.CUSTOMER_FULL_NAME,
    driver.CUSTOMER_SHORT_NAME,
    driver.M_CUSTOMER,
    ...vehicleTerms
  ].filter(Boolean).join(' ').toLowerCase();
  return searchableText.includes(normalizedQuery);
}

export function isCompleteDriverDataset(result, drivers) {
  const rawTotal = result && result.pagination && result.pagination.total;
  if (rawTotal == null || rawTotal === '') return false;
  const total = Number(rawTotal);
  return Number.isFinite(total) && total >= 0 && total <= drivers.length;
}
