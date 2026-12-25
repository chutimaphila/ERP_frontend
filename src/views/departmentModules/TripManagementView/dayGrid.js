/**
 * The day's grid of "จัดการเที่ยววิ่ง" (2026-12-16): like the trip summary sheet, but one day.
 * Rows = round times (in/out + time), columns = vehicles, a cell = that vehicle's round with
 * its state. Pure helpers (no React, no API), so the rules are easy to test.
 */

import { extraLabel } from 'src/utils/extraVehicle';

/** A cell's state, in the order of the legend. */
export const CELL_STATES = ['scanned', 'op', 'waiting', 'unlocked', 'missed', 'cut'];

export const STATE_LABELS = {
  scanned: 'สแกนแล้ว (เวลาที่สแกน)',
  op: 'OP ยืนยันแทน',
  waiting: 'รอสแกน',
  unlocked: 'ปลดล็อกแล้ว รอสแกน',
  missed: 'หมดเวลา ไม่ได้สแกน',
  cut: 'ตัดเที่ยว',
  removed: 'ถอดออกจากแผน'
};

/**
 * Cell colours: green = done, red = to chase, yellow = waiting after an unlock, grey = not counted.
 */
export const STATE_COLORS = {
  scanned: { background: '#BBF7D0', color: '#14532D' },
  op: { background: '#99F6E4', color: '#134E4A' },
  waiting: { background: '#FFFFFF', color: '#64748B' },
  unlocked: { background: '#FDE68A', color: '#78350F' },
  missed: { background: '#FECACA', color: '#7F1D1D' },
  cut: { background: '#E5E7EB', color: '#6B7280' },
  removed: { background: '#F8FAFC', color: '#94A3B8' }
};

/**
 * The next morning's out round of a shift day (2026-12-18): a yellow row with an orange line on
 * top and a note, so OP sees at a glance that it is the night shift counted on this day.
 */
export const NIGHT_SHIFT = {
  background: '#FEF3C7',
  color: '#78350F',
  border: '#F59E0B',
  note: '🌙 กะดึก · นับเป็นของวันนี้'
};

const WEEKDAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const SHORT_MONTHS = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
];

/** "2026-12-17" → "17 ธ.ค." (an early out round of the next morning, on a shift day). */
export function thaiShortDate(date) {
  const match = DATE_PATTERN.exec(date || '');
  return match ? `${Number(match[3])} ${SHORT_MONTHS[Number(match[2]) - 1]}` : '';
}

/** "2026-12-15" → "วันอังคาร ที่ 15 ธันวาคม 2569" (the paper sheet's date box). */
export function thaiLongDate(date) {
  const match = DATE_PATTERN.exec(date || '');
  if (!match) return '-';
  const at = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return `วัน${WEEKDAYS[at.getUTCDay()]} ที่ ${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]} ${at.getUTCFullYear() + 543}`;
}

/** The day before / after a Y-m-d date. */
export function shiftDate(date, days) {
  const match = DATE_PATTERN.exec(date || '');
  if (!match) return date;
  const at = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  return at.toISOString().slice(0, 10);
}

export function cellState(trip) {
  if (trip.removedFromPlan) return 'removed';
  if (trip.status === 'confirmed') return trip.opConfirm ? 'op' : 'scanned';
  if (trip.status === 'pending') return 'waiting';
  return CELL_STATES.includes(trip.status) ? trip.status : 'waiting';
}

/** Counted in the totals: everything still in the plan except a cut round. */
const counts = (state) => state !== 'cut' && state !== 'removed';
const done = (state) => state === 'scanned' || state === 'op';

/** The cell's main line (with the scan time on a scanned round). */
export function cellText(trip) {
  const state = cellState(trip);
  if (state === 'scanned') return trip.confirmedAtThai ? `✓ ${trip.confirmedAtThai}` : '✓ สแกนแล้ว';
  return {
    op: '✓ OP ยืนยันแทน',
    waiting: 'รอสแกน',
    unlocked: '🔓 รอสแกน',
    missed: '✕ ไม่ได้สแกน',
    cut: '✂ ตัดเที่ยว',
    removed: 'ถอดออกจากแผน'
  }[state];
}

/** The reason under the main line (OP confirm / cut / unlock), if any. */
export function cellNote(trip) {
  const action = trip.cut || trip.opConfirm || (trip.status === 'unlocked' ? trip.unlock : null);
  return action && action.reason ? action.reason : null;
}

const minutes = (time) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time || '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : 24 * 60;
};

const byBusNo = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' });

export const roundKeyOf = (trip) => `${trip.direction === 'out' ? 'out' : 'in'}|${trip.roundTime || ''}`;

/**
 * The grid of one day. day = the day shown: on a shift day (2026-12-18) the next morning's out
 * rounds before 12:00 come with their own (later) date; they go last, labelled with that date.
 * rounds: [{ key, label }] by time, "เข้า" before "ออก" at the same time
 * buses:  [{ busNo, driver, extra, extraNo }] in natural order, the extra vehicles last by number;
 *         driver = who scanned / held the vehicle in its latest round
 * cell(roundKey, busNo) → the round's trip, or null
 *         (a removed round only when nothing else is there)
 * rowTotal / busTotal / total → { done, of } (done = scanned or OP-confirmed; of = rounds not cut)
 */
export function dayGrid(trips, day = null) {
  const list = Array.isArray(trips) ? trips.filter((trip) => trip && trip.busNo) : [];
  const roundMap = new Map();
  const busMap = new Map();
  const cells = new Map();
  const nextDay = (trip) => Boolean(day && trip.date && trip.date > day);
  // minutes since the start of the day shown (the next morning = after midnight)
  const at = (trip) => minutes(trip.roundTime) + (nextDay(trip) ? 24 * 60 : 0);
  list.forEach((trip) => {
    const later = nextDay(trip);
    const key = `${later ? `${trip.date}|` : ''}${roundKeyOf(trip)}`;
    if (!roundMap.has(key)) {
      roundMap.set(key, {
        key,
        direction: trip.direction === 'out' ? 'out' : 'in',
        roundTime: trip.roundTime || '',
        at: at(trip),
        nextMorning: later,
        label: `${trip.direction === 'out' ? 'ออก' : 'เข้า'} ${trip.roundTime || '-'}`
          + `${later ? ` (${thaiShortDate(trip.date)})` : ''}`
      });
    }
    const person = trip.confirmedBy || trip.driver || null;
    const bus = busMap.get(trip.busNo) || {
      busNo: trip.busNo, driver: null, at: -1, extra: false, extraNo: null
    };
    if (trip.extraVehicle) {
      bus.extra = true;
      bus.extraNo = bus.extraNo || trip.extraNo || null;
    }
    if (person && !trip.removedFromPlan && at(trip) >= bus.at) {
      bus.driver = person;
      bus.at = at(trip);
    }
    busMap.set(trip.busNo, bus);
    const cellKey = `${key}#${trip.busNo}`;
    const current = cells.get(cellKey);
    if (!current || (current.removedFromPlan && !trip.removedFromPlan)) cells.set(cellKey, trip);
  });

  const rounds = Array.from(roundMap.values()).sort((a, b) => (
    a.at - b.at || Number(a.direction === 'out') - Number(b.direction === 'out')
  )).map(({ at: _at, ...round }) => round);
  const buses = Array.from(busMap.values())
    .sort((a, b) => Number(a.extra) - Number(b.extra)
      || (a.extraNo || Infinity) - (b.extraNo || Infinity) || byBusNo(a.busNo, b.busNo))
    .map(({ at: _at, ...bus }) => bus);
  const cell = (roundKey, busNo) => cells.get(`${roundKey}#${busNo}`) || null;

  const tally = (pairs) => pairs.reduce((sum, trip) => {
    if (!trip) return sum;
    const state = cellState(trip);
    return {
      done: sum.done + (done(state) ? 1 : 0),
      of: sum.of + (counts(state) ? 1 : 0)
    };
  }, { done: 0, of: 0 });

  return {
    rounds,
    buses,
    cell,
    rowTotal: (roundKey) => tally(buses.map((bus) => cell(roundKey, bus.busNo))),
    busTotal: (busNo) => tally(rounds.map((round) => cell(round.key, busNo))),
    total: tally(Array.from(cells.values()))
  };
}

/** A column's title: the bus number, or "รถเสริม 2" for an extra vehicle (2026-12-25). */
export const busLabel = (bus) => (bus.extra ? extraLabel(bus.extraNo) : bus.busNo);

/** Under the title of an extra vehicle: the bus number or plate OP typed. */
export const typedBusNo = (bus) => (bus.extra ? bus.busNo : null);

/** "Driver A" (or the code) for a column header. */
export const personShort = (person) => (person ? person.name || person.employeeCode || '' : '');

/**
 * The grid as a plain sheet for the PDF / Excel export (src/utils/tripSheetExport):
 * the same rows, columns, colours and totals as the screen.
 */
export function daySheet(grid, {
  company, date, logoUrl, by = 'date'
}) {
  const ratio = ({ done: d, of }) => `${d}/${of}`;
  return {
    fileName: `เที่ยววิ่ง-${company}-${date}`,
    company,
    logoUrl,
    title: 'เอกสารการรับ - ส่งพนักงานสำหรับพนักงานขับรถ',
    dateText: by === 'shift' ? `${thaiLongDate(date)} (นับตามวันกะ)` : thaiLongDate(date),
    legend: CELL_STATES.map((state) => ({ text: STATE_LABELS[state], ...STATE_COLORS[state] })),
    head: [
      { text: 'รอบเวลา' },
      ...grid.buses.map((bus) => ({
        text: busLabel(bus),
        sub: [typedBusNo(bus), personShort(bus.driver)].filter(Boolean).join(' · ')
      })),
      { text: 'ยืนยันแล้ว' }
    ],
    rows: [
      ...grid.rounds.map((round) => [
        round.nextMorning ? {
          text: round.label,
          first: true,
          note: NIGHT_SHIFT.note,
          background: NIGHT_SHIFT.background,
          color: NIGHT_SHIFT.color
        } : { text: round.label, first: true },
        ...grid.buses.map((bus) => {
          const trip = grid.cell(round.key, bus.busNo);
          if (!trip) return { text: '-' };
          const state = cellState(trip);
          return {
            sub: trip.route || '',
            text: `${cellText(trip)}${(trip.flags || []).length ? ' ⚠' : ''}`,
            note: cellNote(trip) || '',
            ...STATE_COLORS[state]
          };
        }),
        { text: ratio(grid.rowTotal(round.key)), total: true }
      ]),
      [
        { text: 'ยืนยันแล้ว', first: true, total: true },
        ...grid.buses.map((bus) => ({ text: ratio(grid.busTotal(bus.busNo)), total: true })),
        { text: ratio(grid.total), total: true }
      ]
    ]
  };
}
