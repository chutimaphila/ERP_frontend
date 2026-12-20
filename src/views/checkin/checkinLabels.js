import { formatThaiInspectionShortDate } from 'src/views/vehicleInspection/vehicleInspectionDateUtils';

export const AUDIENCE_LABELS = {
  staff: 'พนักงานบริษัท',
  driver: 'พนักงานขับรถ (พขร.)',
  all: 'พนักงานบริษัท + พขร.'
};

/** "พขร. · CL075, CL037" or "พขร. · ทุกโรงงาน" */
export function describeAudience(session) {
  const label = AUDIENCE_LABELS[session.audience] || session.audience;
  if (session.audience === 'staff') return label;
  const codes = Array.isArray(session.customerCodes) ? session.customerCodes : [];
  return `${label} · ${codes.length ? codes.join(', ') : 'ทุกโรงงาน'}`;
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
