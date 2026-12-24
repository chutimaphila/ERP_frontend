import { formatThaiInspectionShortDate } from 'src/views/vehicleInspection/vehicleInspectionDateUtils';

export const AUDIENCE_LABELS = {
  staff: 'พนักงานบริษัท',
  driver: 'พนักงานขับรถ (พขร.)',
  all: 'พนักงานบริษัท + พขร.'
};

/** Driver EMPLOYEE_TYPE choices: own drivers and subcontract drivers. */
export const DRIVER_TYPE_OPTIONS = [
  { value: 'KPN', label: 'KPN', hint: 'พขร. บริษัท' },
  { value: 'SUB', label: 'SUB', hint: 'พขร. รถร่วม' }
];

/** The ERP's factory code for drivers without a regular factory. */
export const NO_FACTORY_CODE = '-';
export const NO_FACTORY_LABEL = 'ไม่มีบริษัทประจำ';

export const factoryLabel = (code) => (code === NO_FACTORY_CODE ? NO_FACTORY_LABEL : code);

export const METHOD_LABELS = { rfid: 'RFID', manual: 'เจ้าหน้าที่เช็ค' };
/** "เจ้าหน้าที่เช็ค (ลืมบัตร)": the method, then the manual tick's remark when there is one. */
export const methodLabel = (row) => {
  const label = METHOD_LABELS[row.checkMethod] || row.checkMethod || '';
  return label && row.checkRemark ? `${label} (${row.checkRemark})` : label;
};
export const MANUAL_METHOD_NOTE = 'เจ้าหน้าที่เช็ค คือเจ้าหน้าที่ทำการเช็คชื่อให้พนักงานด้วยตนเอง';

/** "ALPHA · Alpha Co., Ltd.": short name (or code) and full name of a factory. */
export function factoryDisplayName(code, shortName, fullName) {
  return [shortName || code, fullName].filter(Boolean).join(' · ');
}

/** Company staff belong to "Office"; drivers to their factory, or to no regular factory. */
export function affiliationOf(row) {
  if (!row.isDriver) return 'Office';
  return row.customerCode
    ? factoryDisplayName(row.customerCode, row.factoryName, row.factoryFullName)
    : NO_FACTORY_LABEL;
}

/** "พขร. KPN · CL075, ไม่มีบริษัทประจำ", "พขร. · ทุกบริษัท" or "พนักงานบริษัท + พขร. · ทุกคน" */
export function describeAudience(session) {
  const label = AUDIENCE_LABELS[session.audience] || session.audience;
  if (session.audience === 'staff') return label;
  const codes = Array.isArray(session.customerCodes) ? session.customerCodes.map(factoryLabel) : [];
  if (session.audience === 'all' && !codes.length) return `${label} · ทุกคน`;
  const types = Array.isArray(session.driverTypes) && session.driverTypes.length
    ? ` ${session.driverTypes.join('/')}` : '';
  return `${label}${types} · ${codes.length ? codes.join(', ') : 'ทุกบริษัท'}`;
}

/** Backend datetimes are Bangkok local "YYYY-MM-DD HH:MM:SS"; show HH:MM:SS, no timezone math. */
export function timeOf(value) {
  return typeof value === 'string' && value.length >= 19 ? value.slice(11, 19) : '-';
}

/** Full check-in timestamp, e.g. "18 ธ.ค. 2026 08:05:12". */
export function stampOf(value) {
  return typeof value === 'string' && value.length >= 19
    ? `${formatThaiInspectionShortDate(value.slice(0, 10))} ${value.slice(11, 19)}`
    : '-';
}
