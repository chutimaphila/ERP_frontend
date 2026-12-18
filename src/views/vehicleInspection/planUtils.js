import { THAI_MONTH_NAMES } from './vehicleInspectionDateUtils';

export const VEHICLE_GROUP_LABELS = { subcontract: 'รถร่วม', company: 'รถบริษัท' };

export const PLAN_LOCATIONS = ['K-PATT', 'Office ลานจอดวัดโขดระยอง'];

export const defaultPlanTitle = (vehicleGroup) => `กำหนดการตรวจ${VEHICLE_GROUP_LABELS[vehicleGroup] || ''}`;

/** "ครั้งที่ 4 เดือนธันวาคม 2026" (Gregorian year across the ERP). */
export function planRoundLabel({ roundNumber, month, year }) {
  const monthName = THAI_MONTH_NAMES[month - 1] || '';
  return `ครั้งที่ ${roundNumber} เดือน${monthName} ${year}`;
}

export const toCustomerOption = (row) => ({
  code: row.CODE, shortName: row.SHORT_NAME, fullName: row.FULL_NAME
});

export const factoryName = (factory) => factory.shortName || factory.fullName || factory.code || 'ไม่ระบุโรงงาน';

/** Day list order: today and later first (soonest on top), then past days (latest on top). */
export function sortAppointmentsForDayList(appointments, today) {
  const upcoming = appointments.filter((item) => item.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const past = appointments.filter((item) => item.date < today)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  return [...upcoming, ...past];
}
