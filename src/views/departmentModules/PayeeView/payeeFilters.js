export const ALL = 'ALL';
export const MISSING = '__MISSING__';
// The page is about regular vehicles, so it opens on them and clearing returns to them.
export const DEFAULT_FILTERS = {
  query: '', company: ALL, bank: ALL, gps: ALL, owner: 'regular', status: ALL
};
export const OWNER_FILTERS = {
  company: { label: 'รถบริษัท', match: ({ companyOwned }) => companyOwned },
  // a vehicle without an owner counts as regular
  regular: { label: 'รถประจำ', match: ({ companyOwned }) => !companyOwned }
};
export const STATUS_FILTERS = {
  missing: { label: 'ยังไม่มีข้อมูล', match: ({ account }) => !account },
  changed: { label: 'เจ้าของรถเปลี่ยน', match: ({ account }) => Boolean(account && account.ownerChanged) },
  saved: { label: 'มีข้อมูลแล้ว', match: ({ account }) => Boolean(account) }
};

const digits = (value) => value.replace(/[\s-]/g, '');

export function matchesSearch(vehicle, search) {
  const query = search.trim().toLowerCase();
  if (!query) return true;
  const { account } = vehicle;
  const text = [vehicle.code, vehicle.plate, vehicle.province, vehicle.ownerName]
    .concat(account ? [account.bankName, account.accountName] : []).join(' ').toLowerCase();
  return text.includes(query)
    || Boolean(account && digits(query) && digits(account.accountNumber).includes(digits(query)));
}

export function matchesFilters(vehicle, {
  query, company, bank, gps, owner, status
}) {
  return (company === ALL || vehicle.customerCode === company)
    && (bank === ALL || Boolean(vehicle.account && vehicle.account.bankName === bank))
    && (gps === ALL || (vehicle.gps || MISSING) === gps)
    && (owner === ALL || OWNER_FILTERS[owner].match(vehicle))
    && (status === ALL || STATUS_FILTERS[status].match(vehicle))
    && matchesSearch(vehicle, query);
}

const ownerChanged = STATUS_FILTERS.changed.match;

/**
 * Vehicles whose owner changed first, then by vehicle number, S2 before S10;
 * vehicles without a number stay last either way.
 */
export function sortForReview(vehicles, descending) {
  return vehicles.slice().sort((left, right) => {
    const flagged = Number(ownerChanged(right)) - Number(ownerChanged(left));
    if (flagged) return flagged;
    if (!left.code || !right.code) return Number(!left.code) - Number(!right.code);
    const order = left.code.localeCompare(right.code, undefined, { numeric: true, sensitivity: 'base' });
    return descending ? -order : order;
  });
}
