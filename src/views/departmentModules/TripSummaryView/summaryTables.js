/**
 * Pure helpers for "สรุปเที่ยววิ่ง" (no React, no API), so the counting rules are easy to test.
 *
 * Three tables, each opening the next (like the paper trip sheets):
 *   1. factoryTable: route × vehicle, the period's trips of each vehicle on each route
 *   2. vehicleTable: one vehicle, route × day
 *   3. roundTable:   one vehicle + one route, round (in/out + time) × day;
 *                    a cell keeps its rounds for the detail
 *
 * Counting rule (decided 2026-12-15): a round counts as run when its status is "confirmed"
 * (scanned by the driver, or confirmed by OP for the driver). A round OP cut never counts.
 * Same rule as the drivers' billing count in the KPN DRIVER app, so the numbers match what
 * drivers see.
 */

export const NO_ROUTE = 'ไม่ระบุสาย';
const KEY_SEPARATOR = '\u0000';
const WEEKDAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const THAI_MONTHS = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
];
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_PATTERN = /^(\d{4})-(\d{2})$/;

export const isCounted = (trip) => trip.status === 'confirmed';

/**
 * Who the trip counts for: who scanned it, else the driver of the round
 * (OP confirmed it, or the ERP's regular driver).
 */
export const driverOf = (trip) => trip.confirmedBy || trip.driver || null;

export const routeOf = (trip) => trip.route || NO_ROUTE;

/**
 * Counted on a shift day but run the next morning (2026-12-18): an out round before 12:00,
 * whose calendar day is after the day it counts on.
 */
export const isNextMorning = (trip) => Boolean(
  trip.calendarDate && trip.date && trip.calendarDate > trip.date
);

// the note under such a round's label (screen and exports)
export const NIGHT_ROUND_NOTE = '🌙 กะดึก · นับในวันของคอลัมน์';

export const roundKey = (trip) => `${isNextMorning(trip) ? 'next|' : ''}${trip.direction}|${trip.roundTime}`;

export const roundLabel = (direction, roundTime, nextMorning = false) => (
  `${direction === 'out' ? 'ออก' : 'เข้า'} ${roundTime}${nextMorning ? ' (เช้าวันถัดไป)' : ''}`
);

const cellKey = (a, b) => `${a}${KEY_SEPARATOR}${b}`;

const byBusNo = (a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });

const byThai = (a, b) => (a === NO_ROUTE) - (b === NO_ROUTE) || a.localeCompare(b, 'th');

function utcDate(date) {
  const match = DATE_PATTERN.exec(date || '');
  if (!match) return null;
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

const ymd = (at) => at.toISOString().slice(0, 10);

/** "2026-12" → the calendar month { from: "2026-12-01", to: "2026-12-31" }; null when invalid. */
export function monthPeriod(month) {
  const match = MONTH_PATTERN.exec(month || '');
  if (!match || Number(match[2]) < 1 || Number(match[2]) > 12) return null;
  const year = Number(match[1]);
  const index = Number(match[2]) - 1;
  return {
    from: ymd(new Date(Date.UTC(year, index, 1))),
    to: ymd(new Date(Date.UTC(year, index + 1, 0)))
  };
}

/** Each day from..to (at most 62): { date, day, weekday }. */
export function daysOf(from, to) {
  const start = utcDate(from);
  const end = utcDate(to);
  if (!start || !end || start > end) return [];
  const days = [];
  for (let at = start; at <= end && days.length < 62; at = new Date(at.getTime() + 86400000)) {
    days.push({ date: ymd(at), day: at.getUTCDate(), weekday: WEEKDAYS[at.getUTCDay()] });
  }
  return days;
}

/** "2026-08-21", "2026-09-20" → "21 ส.ค. 2569 – 20 ก.ย. 2569" (Buddhist year, like the paper). */
export function periodLabel(from, to) {
  const label = (date) => {
    const at = utcDate(date);
    if (!at) return '-';
    return `${at.getUTCDate()} ${THAI_MONTHS[at.getUTCMonth()]} ${at.getUTCFullYear() + 543}`;
  };
  return `${label(from)} – ${label(to)}`;
}

/** The people a set of trips counts for, most trips first: [{ name, employeeCode, trips }]. */
export function driversOf(trips) {
  const people = new Map();
  trips.filter(isCounted).forEach((trip) => {
    const person = driverOf(trip);
    if (!person) return;
    const key = person.employeeCode || person.name;
    const before = people.get(key);
    people.set(key, {
      name: person.name,
      employeeCode: person.employeeCode,
      trips: (before ? before.trips : 0) + 1
    });
  });
  return Array.from(people.values()).sort((a, b) => b.trips - a.trips
    || String(a.employeeCode || a.name).localeCompare(String(b.employeeCode || b.name)));
}

/** A counter: add(key) and get(key) (0 when never added). */
function counter() {
  const counts = new Map();
  return {
    add: (key) => counts.set(key, (counts.get(key) || 0) + 1),
    get: (key) => counts.get(key) || 0
  };
}

/**
 * Level 1, the factory sheet: every route of the period (rows) × every vehicle (columns).
 * Vehicles = the factory's list (a vehicle with no trip still gets a column)
 * + any bus seen in the rounds + each extra vehicle (รถเสริม 1, รถเสริม 2, …) after the last bus,
 *   with the bus number or plate OP typed as extraBusNo.
 * Routes = every route planned in the period, so a route nobody ran still shows as a row.
 */
export function factoryTable(trips, vehicles) {
  const listed = Array.isArray(vehicles) ? vehicles : [];
  const busNos = listed.map((vehicle) => vehicle.busNo);
  const extras = new Map(); // "รถเสริม 1" → what OP typed for it
  trips.forEach((trip) => {
    if (trip.extraBusNo) {
      extras.set(trip.busNo, (extras.get(trip.busNo) || new Set()).add(trip.extraBusNo));
    } else if (!busNos.includes(trip.busNo)) {
      busNos.push(trip.busNo);
    }
  });
  const ordered = busNos.slice(0, listed.length)
    .concat(busNos.slice(listed.length).sort(byBusNo))
    .concat(Array.from(extras.keys()).sort(byBusNo));

  const routes = Array.from(new Set(trips.map(routeOf))).sort(byThai);
  const cells = counter();
  const rowTotals = counter();
  const columnTotals = counter();
  const counted = trips.filter(isCounted);
  counted.forEach((trip) => {
    cells.add(cellKey(routeOf(trip), trip.busNo));
    rowTotals.add(routeOf(trip));
    columnTotals.add(trip.busNo);
  });

  const buses = ordered.map((busNo) => {
    const vehicle = listed.find((item) => item.busNo === busNo) || null;
    return {
      busNo,
      extraBusNo: extras.has(busNo) ? Array.from(extras.get(busNo)).join(', ') : null,
      plate: vehicle ? vehicle.plate : null,
      plateProvince: vehicle ? vehicle.plateProvince : null,
      drivers: driversOf(trips.filter((trip) => trip.busNo === busNo))
    };
  });

  return {
    routes,
    buses,
    cell: (route, busNo) => cells.get(cellKey(route, busNo)),
    rowTotal: (route) => rowTotals.get(route),
    columnTotal: (busNo) => columnTotals.get(busNo),
    total: counted.length
  };
}

/** Level 2, one vehicle's sheet: route (rows; the factory's routes) × day of the period. */
export function vehicleTable(trips, busNo, days, routes) {
  const mine = trips.filter((trip) => trip.busNo === busNo);
  const rows = Array.isArray(routes) && routes.length
    ? routes.slice()
    : Array.from(new Set(mine.map(routeOf))).sort(byThai);
  mine.forEach((trip) => {
    if (!rows.includes(routeOf(trip))) rows.push(routeOf(trip));
  });
  const cells = counter();
  const rowTotals = counter();
  const dayTotals = counter();
  const counted = mine.filter(isCounted);
  counted.forEach((trip) => {
    cells.add(cellKey(routeOf(trip), trip.date));
    rowTotals.add(routeOf(trip));
    dayTotals.add(trip.date);
  });

  return {
    busNo,
    days,
    routes: rows,
    drivers: driversOf(mine),
    cell: (route, date) => cells.get(cellKey(route, date)),
    rowTotal: (route) => rowTotals.get(route),
    dayTotal: (date) => dayTotals.get(date),
    total: counted.length
  };
}

/**
 * Level 3, one vehicle + one route: round (in/out + time, rows) × day.
 * Each cell keeps all its rounds (any status), so the page can show what happened to a round
 * that does not count (missed, cut, ...).
 */
export function roundTable(trips, busNo, route, days) {
  const mine = trips.filter((trip) => trip.busNo === busNo && routeOf(trip) === route);
  const rounds = [];
  mine.forEach((trip) => {
    if (!rounds.some((round) => round.key === roundKey(trip))) {
      rounds.push({
        key: roundKey(trip),
        direction: trip.direction,
        roundTime: trip.roundTime,
        nextMorning: isNextMorning(trip)
      });
    }
  });
  // the next morning's rounds of a shift day go last
  rounds.sort((a, b) => a.nextMorning - b.nextMorning
    || a.roundTime.localeCompare(b.roundTime)
    || (a.direction === 'out') - (b.direction === 'out'));

  const cells = new Map();
  mine.forEach((trip) => {
    const key = cellKey(roundKey(trip), trip.date);
    cells.set(key, (cells.get(key) || []).concat([trip]));
  });
  const tripsOf = (key, date) => cells.get(cellKey(key, date)) || [];
  const rowTotals = counter();
  const dayTotals = counter();
  const counted = mine.filter(isCounted);
  counted.forEach((trip) => {
    rowTotals.add(roundKey(trip));
    dayTotals.add(trip.date);
  });

  return {
    busNo,
    route,
    days,
    rounds: rounds.map((round) => ({
      ...round,
      label: roundLabel(round.direction, round.roundTime, round.nextMorning)
    })),
    trips: tripsOf,
    cell: (key, date) => tripsOf(key, date).filter(isCounted).length,
    rowTotal: (key) => rowTotals.get(key),
    dayTotal: (date) => dayTotals.get(date),
    total: counted.length
  };
}

export const STATUS_TEXT = {
  confirmed: 'วิ่งแล้ว',
  missed: 'ไม่ได้สแกน',
  pending: 'รอสแกน',
  unlocked: 'ปลดล็อกแล้ว · รอคนขับสแกน',
  cut: 'OP ตัดเที่ยว · ไม่นับ'
};

const personText = (person) => (person
  ? [person.name, person.employeeCode && `(${person.employeeCode})`].filter(Boolean).join(' ')
  : null);

const reasonText = (action) => (action && action.reason ? `เหตุผล: ${action.reason}` : null);

/** One line for a round in the cell detail, e.g. "สแกน 07:20 · Driver A (KPN001)". */
export function tripDetail(trip) {
  let parts;
  if (trip.status === 'cut') {
    parts = ['OP ตัดเที่ยว', trip.cut && trip.cut.by, reasonText(trip.cut)];
  } else if (trip.status === 'confirmed' && trip.opConfirm) {
    parts = [
      'OP ยืนยันแทน',
      trip.opConfirm.by,
      reasonText(trip.opConfirm),
      personText(trip.driver) && `นับให้ ${personText(trip.driver)}`
    ];
  } else if (trip.status === 'confirmed') {
    parts = [
      trip.confirmedAtThai ? `สแกน ${trip.confirmedAtThai}` : 'สแกนแล้ว',
      personText(trip.confirmedBy)
    ];
  } else {
    parts = [
      STATUS_TEXT[trip.status] || trip.status,
      personText(trip.driver) && `คนขับ ${personText(trip.driver)}`
    ];
  }
  return parts.filter(Boolean).join(' · ');
}
