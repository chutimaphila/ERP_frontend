import { thaiDate } from '../TripManagementView/tripRows';

/** baht per litre outside this is probably a typing mistake (a warning only) */
const PRICE_RANGE = [20, 60];
const EXPIRES_SOON_DAYS = 30;

export const money = (value, digits = 2) => value.toLocaleString('en-US', {
  minimumFractionDigits: digits, maximumFractionDigits: digits
});

/** km since the vehicle's fill before · null = the first one, or the odometer did not go up */
export const distanceOf = (row) => (
  row.previousOdometer !== null && row.odometer > row.previousOdometer
    ? row.odometer - row.previousOdometer : null
);
export const priceOf = (row) => (row.liters > 0 ? row.amount / row.liters : null);
export const isPriceOdd = (row) => {
  const price = priceOf(row);
  return price !== null && (price < PRICE_RANGE[0] || price > PRICE_RANGE[1]);
};
export const kmPerLiterOf = (row) => {
  const distance = distanceOf(row);
  return distance !== null && row.liters > 0 ? distance / row.liters : null;
};

/** "2026-12-24 15:29" → ["24 ธ.ค. 2569", "15:29"] */
export const dayAndTime = (value) => (value
  ? [thaiDate(value.slice(0, 10)), value.slice(11, 16)] : ['-', '']);

export function filterRecords(records, { company, search }) {
  const words = search.trim().toLowerCase();
  return records.filter((row) => (!company || row.company === company)
    && [
      row.plate, row.busNo, row.driverName, row.employeeCode, row.billNo,
      row.card && row.card.name
    ]
      .filter(Boolean).join(' ').toLowerCase()
      .includes(words));
}

export function summaryOf(records) {
  const sum = (rows, value) => rows.reduce((total, row) => total + value(row), 0);
  const driven = records.filter((row) => distanceOf(row) !== null);
  const distance = sum(driven, distanceOf);
  const driveLiters = sum(driven, (row) => row.liters);
  return {
    count: records.length,
    liters: sum(records, (row) => row.liters),
    amount: sum(records, (row) => row.amount),
    distance,
    kmPerLiter: driveLiters > 0 ? distance / driveLiters : null
  };
}

export const factoriesOf = (records) => (
  Array.from(new Set(records.map((row) => row.company).filter(Boolean))).sort()
);

/** "1234 5678 9012 3456" → "•••• 3456" (the whole number is in the edit dialog) */
export const maskedNumber = (value) => `•••• ${value.replace(/\D/g, '').slice(-4)}`;

/** null = still fine */
export function expiryNote(expiresOn, today) {
  if (!expiresOn) return null;
  const days = Math.round((Date.parse(expiresOn) - Date.parse(today)) / 86400000);
  if (days < 0) return { text: 'หมดอายุแล้ว', expired: true };
  return days <= EXPIRES_SOON_DAYS ? { text: `เหลือ ${days} วัน`, expired: false } : null;
}

export const FIELD_LABELS = {
  filledAt: 'วันเวลาที่เติม',
  odometer: 'เลขไมล์',
  liters: 'ลิตร',
  amount: 'บาท',
  billNo: 'เลขที่ใบเสร็จ',
  card: 'บัตร'
};

/** One value of the change log as the page shows it */
export function changeText(field, value) {
  if (field === 'filledAt') return `${dayAndTime(String(value)).join(' ')} น.`;
  if (typeof value !== 'number') return String(value);
  return money(value, field === 'odometer' ? 0 : 2);
}

/** The whole log on one line, for Excel */
const logText = (row) => row.edits.map((edit) => `${edit.at} ${edit.changes
  .map(({ field, from, to }) => `${FIELD_LABELS[field]} ${changeText(field, from)} → ${changeText(field, to)}`)
  .join(', ')}`).join(' | ');

const HEAD = ['วันที่เติม', 'เวลา', 'วันที่บันทึก', 'โรงงาน', 'เบอร์รถ', 'ทะเบียน', 'รหัสพนักงาน', 'คนขับ',
  'เลขไมล์', 'ระยะทาง (กม.)', 'ลิตร', 'บาท', 'บาท/ลิตร', 'กม./ลิตร', 'เลขที่ใบเสร็จ', 'บัตร', 'ออฟฟิศแก้โดย',
  'คนขับแก้ (ครั้ง)', 'log การแก้ไขของคนขับ'];
const round = (value) => (value === null ? null : Math.round(value * 100) / 100);

/** Rows for Excel: numbers stay numbers, so the office can add them up. */
export const excelRows = (records) => [HEAD].concat(records.map((row) => [
  row.filledAt.slice(0, 10), row.filledAt.slice(11, 16), row.savedAt, row.company, row.busNo,
  row.plate, row.employeeCode, row.driverName, row.odometer, distanceOf(row), row.liters,
  row.amount, round(priceOf(row)), round(kmPerLiterOf(row)), row.billNo, row.card && row.card.name,
  row.billedBy, row.edits.length, logText(row)
]));
