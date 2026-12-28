/**
 * Pure helpers for "ยืนยันรอบบิล" (no React, no API). The counting is KPN DRIVER's; these only
 * group and word it.
 */
import { roundLabel } from './summaryTables';

const THAI_MONTHS = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
];

const TONES = {
  green: { color: '#166534', background: '#dcfce7' },
  red: { color: '#991b1b', background: '#fee2e2' },
  orange: { color: '#9a3412', background: '#ffedd5' },
  grey: { color: '#475569', background: '#f1f5f9' }
};

/** "2026-12-25" → "25 ธ.ค. 69" */
export function shortDate(date) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
  if (!match) return '-';
  return `${Number(match[3])} ${THAI_MONTHS[Number(match[2]) - 1]} ${String(Number(match[1]) + 543).slice(-2)}`;
}

export const cycleLabel = (cycle) => `${shortDate(cycle.start)} – ${shortDate(cycle.end)}`;

/** "2026-12-26T02:12:00Z" → { date: "26 ธ.ค. 69", time: "09:12" } in Bangkok, or null. */
export function bangkokMoment(iso) {
  const at = new Date(iso || '');
  if (Number.isNaN(at.getTime())) return null;
  const local = new Date(at.getTime() + 7 * 3600000).toISOString(); // Bangkok has no DST
  return { date: shortDate(local.slice(0, 10)), time: local.slice(11, 16) };
}

/** Whether this row is a person who confirms the cycle at this factory. */
export const confirmsHere = (driver) => driver.state !== 'no_driver' && driver.state !== 'other_factory';

const NOT_CONFIRMED = ['waiting', 'changed', 'missed', 'not_in_app'];

/**
 * OP still has something to follow up: rounds not confirmed, or (cycle ended) the driver has not
 * pressed.
 */
export function toFollow(driver, cycle) {
  if (cycle.state === 'running') return driver.trips.some((trip) => trip.status === 'missed');
  return driver.unconfirmed > 0 || NOT_CONFIRMED.includes(driver.state);
}

/** Counts of the header, the tab's badge and the total row. */
export function billingSummary(billing) {
  const people = billing.drivers.filter(confirmsHere);
  const sum = (key) => billing.drivers.reduce((total, driver) => total + driver[key], 0);
  return {
    people: people.length,
    confirmed: people.filter((driver) => driver.state === 'confirmed').length,
    follow: billing.drivers.filter((driver) => toFollow(driver, billing.cycle)).length,
    received: sum('received'),
    counted: sum('counted'),
    unconfirmed: sum('unconfirmed'),
    // before the drivers' button existed nobody could confirm: no "0 / 5"
    asked: billing.cycle.state !== 'running' && !people.some((driver) => driver.state === 'none')
  };
}

export function filterDrivers(billing, filter) {
  if (filter === 'follow') return billing.drivers.filter((driver) => toFollow(driver, billing.cycle));
  if (filter === 'confirmed') return billing.drivers.filter((driver) => driver.state === 'confirmed');
  return billing.drivers;
}

export const driverName = (driver) => driver.name || driver.employeeCode || 'ไม่ทราบคนขับ';

/**
 * The driver's own confirmation: { label, note, short, color, background }.
 * short = for the factory table's last row.
 */
export function stateText(driver, cycle) {
  const text = (tone, label, note, short) => ({
    ...TONES[tone], label, note, short: short || label
  });
  switch (driver.state) {
    case 'confirmed': {
      const at = bangkokMoment(driver.confirmed && driver.confirmed.at);
      return text(
        'green',
        `✓ ยืนยันแล้ว ${driver.confirmed ? driver.confirmed.count : 0} เที่ยว`,
        at ? `${at.date} · ${at.time} น.` : null,
        at ? `✓ ${at.date.replace(/ \d+$/, '')}` : '✓'
      );
    }
    case 'changed':
      return text(
        'red',
        '⚠ จำนวนเปลี่ยน',
        `ยืนยันไว้ ${driver.confirmed ? driver.confirmed.count : 0} · ตอนนี้ ${driver.appCount === null ? driver.counted : driver.appCount}`
          + `${cycle.state === 'open' ? ' · รอกดใหม่' : ''}`
      );
    case 'waiting':
      return text('orange', 'รอคนขับกด', `กดได้ถึง ${shortDate(cycle.until)}`);
    case 'running':
      return text('grey', 'ยังไม่ถึงวันกด', `เริ่มกดได้ ${shortDate(cycle.end)}`);
    case 'missed':
      return text('red', 'ไม่ได้ยืนยัน', `หมดเวลา ${shortDate(cycle.until)}`);
    case 'not_in_app':
      return text('grey', 'ยังไม่เคยเข้าแอป', 'คนขับประจำตาม ERP', 'ยังไม่เข้าแอป');
    case 'other_factory':
      return text('grey', 'ยืนยันที่โรงอื่น', driver.confirmsAt ? `ตอนนี้ผูกรถโรง ${driver.confirmsAt}` : null);
    case 'no_driver':
      return text('grey', 'ไม่มีคนขับ', 'นับให้รถเท่านั้น');
    default:
      return text('grey', '-', 'รอบบิลก่อนเริ่มใช้ปุ่มยืนยัน');
  }
}

/** The driver's number covers other factories too: said only when it differs from this one's. */
export function otherFactoriesNote(driver) {
  return driver.state === 'confirmed' && driver.confirmed && driver.confirmed.count !== driver.counted
    ? 'รวมเที่ยวของโรงอื่นด้วย' : null;
}

const WORST_FIRST = ['changed', 'missed', 'waiting', 'not_in_app', 'running', 'other_factory', 'no_driver', 'none', 'confirmed'];

/**
 * The factory table's last row, one vehicle: its drivers' state (several drivers: the one furthest
 * behind).
 */
export function busState(billing, busNo) {
  const drivers = billing.drivers.filter((driver) => (
    driver.busNos.includes(busNo) && driver.received + driver.counted > 0
  ));
  if (drivers.length === 0) return null;
  const worst = drivers.slice()
    .sort((a, b) => WORST_FIRST.indexOf(a.state) - WORST_FIRST.indexOf(b.state))[0];
  return {
    ...stateText(worst, billing.cycle),
    title: drivers.map((driver) => `${driverName(driver)}: ${stateText(driver, billing.cycle).label}`).join('\n')
  };
}

export const isUnconfirmed = (trip) => ['missed', 'pending', 'unlocked'].includes(trip.status);

export const tripStatusText = (trip) => {
  if (trip.status === 'confirmed') return trip.by === 'op' ? 'OP ยืนยันแทน' : 'สแกนแล้ว';
  return {
    missed: 'ไม่ได้สแกน', pending: 'รอสแกน', unlocked: 'ปลดล็อกแล้ว · รอสแกน', cut: 'ตัดเที่ยว · ไม่นับ'
  }[trip.status];
};

export const tripStatusTone = (trip) => ({
  confirmed: TONES.green,
  missed: TONES.red,
  pending: TONES.grey,
  unlocked: TONES.orange,
  cut: TONES.grey
}[trip.status]);

/** "เข้า 08:00"; a night shift's way home also says which morning. */
export const tripRound = (trip) => (
  roundLabel(trip.direction, trip.roundTime, trip.date > trip.shiftDate)
);

export const billingTripKey = (trip) => `${trip.date}|${trip.busNo}|${trip.roundTime}|${trip.direction}`;

/** The table on screen (all people) for Excel. */
export function billingSheet(billing, company, logoUrl) {
  const summary = billingSummary(billing);
  const total = (value) => ({ text: String(value), total: true });
  return {
    fileName: `ยืนยันรอบบิล-${company}-${billing.cycle.start}-${billing.cycle.end}`,
    company,
    logoUrl,
    title: 'ยืนยันรอบบิล',
    dateText: `รอบบิล ${cycleLabel(billing.cycle)}`,
    facts: summary.asked ? [`คนขับยืนยันแล้ว ${summary.confirmed} / ${summary.people} คน`] : [],
    legend: [],
    head: ['คนขับ', 'รหัส', 'รถ', 'เที่ยวที่ได้รับ', 'สแกนยืนยันเที่ยววิ่งแล้ว', 'ยังไม่ยืนยันเที่ยว', 'คนขับกดยืนยันรอบบิล'].map((text) => ({ text })),
    rows: billing.drivers.map((driver) => {
      const state = stateText(driver, billing.cycle);
      return [
        { text: driverName(driver), first: true },
        { text: driver.employeeCode || '-' },
        { text: driver.busNos.join(', ') || '-' },
        { text: String(driver.received) },
        { text: String(driver.counted) },
        { text: String(driver.unconfirmed) },
        {
          text: state.label, note: state.note, color: state.color, background: state.background
        }
      ];
    }).concat([[
      { text: 'รวม', first: true, total: true }, total(''), total(''),
      total(summary.received), total(summary.counted), total(summary.unconfirmed),
      total(summary.asked ? `${summary.confirmed} / ${summary.people} คน` : '-')
    ]])
  };
}
