import { thaiShortDate } from '../TripManagementView/dayGrid';
import {
  NO_ROUTE, daysOf, driversOf, periodLabel
} from '../TripSummaryView/summaryTables';

/** The three columns of one day, as in the accountants' Excel form. */
export const COLUMNS = ['วางบิล', 'พขร.', 'ผลลัพธ์'];
export const MAX_DAYS = 31;

export const MORE = { background: '#FECACA', color: '#7F1D1D' };
export const LESS = { background: '#FDE68A', color: '#78350F' };
/** Red = planned but not driven, yellow = driven but not in the plan. */
export const toneOf = (diff) => {
  if (diff === 0) return null;
  return diff > 0 ? MORE : LESS;
};

/** "2026-12-28" → "28-12-26" */
export const dayText = (day) => `${day.slice(8)}-${day.slice(5, 7)}-${day.slice(2, 4)}`;

/** Why the period cannot be shown; '' = fine. */
export function periodError(from, to, today) {
  if (!from || !to) return 'กรุณาเลือกวันที่';
  if (from > to) return 'วันที่เริ่มต้องไม่เกินวันที่สิ้นสุด';
  if (to > today) return 'เลือกได้ถึงวันนี้ เพราะวันหลังจากนี้ยังไม่มีการสแกน';
  // 86400000 ms = one day; both dates are read as UTC
  if ((Date.parse(to) - Date.parse(from)) / 86400000 >= MAX_DAYS) return `เลือกได้ไม่เกิน ${MAX_DAYS} วัน`;
  return '';
}

/** "2026-12-28" → "28/12/2026" */
export const slashDay = (day) => day.split('-').reverse().join('/');

const cellOf = (planned, ran) => ({ planned, ran, diff: planned - ran });
const sum = (cells) => cellOf(
  cells.reduce((total, cell) => total + cell.planned, 0),
  cells.reduce((total, cell) => total + cell.ran, 0)
);
/**
 * Rows = routes, cells = one per day, then the total; `total` = the bottom row.
 * missing / extra add up the days apart: one round short and one too many must not read as equal.
 */
export function compareTable(data) {
  const calendar = daysOf(data.from, data.to);
  const days = calendar.map(({ date }) => date);
  const rows = data.routes.map(({ route, days: counts }) => {
    const cells = days.map((day) => (
      counts[day] ? cellOf(counts[day].planned, counts[day].ran) : cellOf(0, 0)
    ));
    return {
      route,
      name: route || NO_ROUTE,
      cells: cells.concat(sum(cells)),
      missing: cells.reduce((count, { diff }) => count + Math.max(diff, 0), 0),
      extra: cells.reduce((count, { diff }) => count + Math.max(-diff, 0), 0)
    };
  }).sort((a, b) => (
    // no route last; "สาย 2" before "สาย 10"
    Number(a.route === null) - Number(b.route === null) || a.name.localeCompare(b.name, 'th', { numeric: true })
  ));
  const total = days.concat('total').map((day, index) => sum(rows.map((row) => row.cells[index])));
  return {
    days,
    dayLabels: calendar.map(({ date, weekday }) => `${weekday} ${thaiShortDate(date)}`),
    rows,
    total,
    missing: rows.reduce((count, row) => count + row.missing, 0),
    extra: rows.reduce((count, row) => count + row.extra, 0),
    mismatched: rows.filter((row) => row.missing + row.extra > 0).length
  };
}

export const NO_BUS = 'ไม่ระบุเบอร์รถ';

/** One route split by vehicle; cells as in compareTable, so the vehicles add up to the route. */
export function vehicleRows(data, days, route) {
  const buses = new Map();
  // a vehicle of another factory comes as its plate: shown and grouped by its bus number
  const nameOf = (busNo) => {
    const known = data.vehicles.find((item) => item.busNo === busNo);
    return (known && known.code) || busNo;
  };
  data.rounds.filter((round) => round.route === route).forEach((round) => {
    const busNo = round.trip ? nameOf(round.trip.busNo) : NO_BUS;
    buses.set(busNo, (buses.get(busNo) || []).concat(round));
  });
  return Array.from(buses, ([busNo, rounds]) => {
    const trips = rounds.map(({ trip }) => trip).filter(Boolean);
    const cells = days.map((day) => {
      const mine = rounds.filter((round) => round.day === day);
      return cellOf(
        mine.filter(({ planned }) => planned).length,
        mine.filter(({ ran }) => ran).length
      );
    });
    const vehicle = data.vehicles.find((item) => (item.code || item.busNo) === busNo);
    const drivers = driversOf(trips);
    // no round has a driver yet: the one the vehicle belongs to
    if (drivers.length === 0 && vehicle && vehicle.driver) drivers.push(vehicle.driver);
    const extras = Array.from(new Set(trips.map(({ extraBusNo }) => extraBusNo).filter(Boolean)));
    return {
      busNo,
      plate: extras.join(', ') || (vehicle && vehicle.plate) || '',
      drivers: drivers.map(({ name, employeeCode }) => name || employeeCode),
      rounds,
      cells: cells.concat(sum(cells))
    };
  }).sort((a, b) => (
    Number(a.busNo === NO_BUS) - Number(b.busNo === NO_BUS)
    || Number(a.busNo.startsWith('รถเสริม')) - Number(b.busNo.startsWith('รถเสริม'))
    || a.busNo.localeCompare(b.busNo, 'en', { numeric: true })
  ));
}

/** A round that ran without being in the plan was in it once: KPN DRIVER marks it as taken out. */
export const REMOVED = 'เที่ยววิ่งถูกถอดออกจากแผนแล้ว';
export const removedNote = (rounds) => {
  const count = rounds.filter(({ planned }) => !planned).length;
  return count > 0 ? `${REMOVED} ${count} เที่ยว` : '';
};

export const waitingNote = (waiting) => (
  `ยังมี ${waiting} รอบที่รอสแกน ผลลัพธ์ยังเปลี่ยนได้`
);

/** The table on screen as an Excel sheet in the accountants' form. */
export function compareSheet(data, table) {
  const numbers = (cells, total) => cells.flatMap(({ planned, ran, diff }) => [
    { value: planned, total }, { value: ran, total }, { value: diff, total, ...toneOf(diff) }
  ]);
  return {
    fileName: `เทียบจำนวนเที่ยว-${data.company}-${data.from}_${data.to}`,
    company: data.company,
    title: 'สรุปจำนวนเที่ยวเพื่อส่งยอดวางบิล',
    dateText: periodLabel(data.from, data.to),
    facts: [
      data.by === 'date' ? 'นับตามวันที่ตามเวลา' : 'นับตามวันกะ',
      data.waiting > 0 && waitingNote(data.waiting)
    ].filter(Boolean),
    groups: [{ text: '', span: 2 }]
      .concat(table.days.map((day) => ({ text: dayText(day), span: 3 })), { text: 'รวม', span: 3 }),
    head: [{ text: 'No.', width: 6 }, { text: 'สายรถ', width: 30 }]
      .concat(table.total.flatMap(() => COLUMNS.map((text) => ({ text, width: 9 })))),
    rows: table.rows.map((row, index) => (
      [{ value: index + 1 }, { text: row.name, first: true }].concat(numbers(row.cells, false))
    )).concat([[{ text: '', total: true }, { text: 'รวม', first: true, total: true }].concat(numbers(table.total, true))])
  };
}
