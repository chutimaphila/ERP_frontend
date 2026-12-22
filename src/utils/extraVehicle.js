/**
 * An extra vehicle (รถเสริม, 2026-12-22): driven by an outside driver with no employee code, who
 * confirms its rounds from a link + code OP makes on "ลิงก์รถเสริม". The trip pages show its bus
 * column as "รถเสริม"; the trip summary counts every extra vehicle in one "รถเสริม" column after
 * the last bus.
 */
export const EXTRA_BUS_LABEL = 'รถเสริม';

const text = (value) => (typeof value === 'string' && value !== '' ? value : null);

/** The link OP made for the vehicle's day: { id, driverName, plate }, or null. Never the code. */
export function extraLinkOf(value) {
  if (!value || typeof value !== 'object' || !Number.isInteger(value.id)) return null;
  return { id: value.id, driverName: text(value.driverName), plate: text(value.plate) };
}
