/**
 * An extra vehicle (รถเสริม, 2026-12-22): driven by an outside driver with no employee code, who
 * confirms its rounds from a link + code OP makes on "ลิงก์รถเสริม". Each one has its own column on
 * the trip pages, after the last bus: "รถเสริม 1", "รถเสริม 2", … (2026-12-25; KPN DRIVER gives the
 * number, the same on every page), with the bus number or plate OP typed beneath it.
 */
const EXTRA_BUS_LABEL = 'รถเสริม';

/** 1, 2, 3, … or null: an older KPN DRIVER, or a round taken out of the plan. */
export const extraNoOf = (value) => (Number.isInteger(value) && value > 0 ? value : null);

/** "รถเสริม 2" ("รถเสริม" without a number). */
export const extraLabel = (extraNo) => (extraNo ? `${EXTRA_BUS_LABEL} ${extraNo}` : EXTRA_BUS_LABEL);

/** A vehicle in a sentence: "รถเสริม 2 (ฮธ5759)" for an extra vehicle, else its bus number. */
export const vehicleName = ({ busNo, extraVehicle, extraNo }) => (
  extraVehicle ? `${extraLabel(extraNo)} (${busNo})` : busNo
);

const text = (value) => (typeof value === 'string' && value !== '' ? value : null);

/** The link OP made for the vehicle's day: { id, driverName, plate }, or null. Never the code. */
export function extraLinkOf(value) {
  if (!value || typeof value !== 'object' || !Number.isInteger(value.id)) return null;
  return { id: value.id, driverName: text(value.driverName), plate: text(value.plate) };
}
