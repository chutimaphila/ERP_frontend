import { thaiDateTime } from '../TripManagementView/tripRows';
import { thaiLongDate } from '../TripManagementView/dayGrid';

const RED = { color: '#B91C1C', background: '#FEE2E2' };
const ORANGE = { color: '#9A3412', background: '#FFEDD5' };
const YELLOW = { color: '#854D0E', background: '#FEF9C3' };
const GREEN = { color: '#166534', background: '#DCFCE7' };
const GREY = { color: '#475569', background: '#F1F5F9' };

/** In table order. count = the field of the API's summary, tile = the text over that number. */
export const STATUSES = [
  {
    id: 'not_arranged', label: 'ยังไม่จัด', tile: 'ยังไม่จัด', count: 'notArranged', tone: RED
  },
  {
    id: 'partial', label: 'จัดบางส่วน', tile: 'จัดบางส่วน', count: 'partial', tone: ORANGE
  },
  {
    id: 'waiting_confirm', label: 'จัดแล้ว รอ OP กดยืนยัน', tile: 'รอ OP ยืนยัน', count: 'waitingConfirm', tone: YELLOW
  },
  {
    id: 'arranged', label: 'จัดครบ', tile: 'จัดครบ', count: 'arranged', tone: GREEN
  },
  {
    id: 'no_work', label: 'ไม่มีคนจอง', tile: 'ไม่มีคนจอง', count: 'noWork', tone: GREY
  },
  {
    id: 'unknown', label: 'อ่านข้อมูลไม่ได้', tile: 'อ่านไม่ได้', count: 'unknown', tone: GREY
  },
  // last: the page folds these away under the table
  {
    id: 'not_started', label: 'ยังไม่มีข้อมูลในระบบจองรถ', tile: 'ยังไม่มีข้อมูล', count: 'notStarted', tone: GREY
  }
];

const UNKNOWN = STATUSES.find(({ id }) => id === 'unknown');
/** A status this page does not know yet reads as "อ่านข้อมูลไม่ได้". */
export const statusOf = (row) => STATUSES.find(({ id }) => id === row.status) || UNKNOWN;

/** Package D has no bookings (people null): its waiting count is always 0 and means nothing. */
const hasBookings = (row) => row.people !== null;

/** The coloured label of a factory or one of its rounds. */
export function statusChip(row) {
  const { id, label, tone } = statusOf(row);
  if (id !== 'partial') return { text: label, tone };
  // everyone still without a vehicle was on a round that has left: nothing to do any more
  const over = row.passed === true || (hasBookings(row) && row.waitingAhead === 0);
  return {
    text: hasBookings(row) ? `${label} เหลือ ${row.waiting} คน` : label,
    tone: over ? GREY : tone
  };
}

export const roundLabel = ({ time, direction }) => `${time} ${direction === 'out' ? 'กลับบ้าน' : 'เข้างาน'}`;
export const nextRoundText = (next) => (next ? `${roundLabel(next)} (${next.waiting} คน)` : '–');
export const countText = (value) => (Number.isInteger(value) ? value.toLocaleString('en-US') : '–');
export const waitingText = (row) => (hasBookings(row) ? countText(row.waiting) : '–');
/** "28 ธ.ค. 19:06"; * = copied from the old system, may lag behind (note under the table). */
export const arrangedAtText = (iso, copied) => (iso ? `${thaiDateTime(iso)}${copied ? ' *' : ''}` : '–');

/** Status order; the ones still to arrange by their next round, soonest first; then by name. */
export function sortFactories(factories) {
  const nextTime = (row) => (['not_arranged', 'partial'].includes(row.status) && row.nextWaitingRound
    ? row.nextWaitingRound.time : '99:99');
  return factories.slice().sort((a, b) => (
    STATUSES.indexOf(statusOf(a)) - STATUSES.indexOf(statusOf(b))
    || nextTime(a).localeCompare(nextTime(b))
    || a.name.localeCompare(b.name)
  ));
}

export function filterFactories(factories, { search, status }) {
  const text = search.trim().toLowerCase();
  return factories.filter((row) => (
    (!status || statusOf(row).id === status)
    && (!text || row.name.toLowerCase().includes(text) || row.factory.toLowerCase().includes(text))
  ));
}

export const HEAD = ['โรงงาน', 'สถานะ', 'รถ (คัน)', 'คนยังไม่มีรถ', 'รอบถัดไปที่ต้องจัด', 'จัดล่าสุด'];
export const COPIED_NOTE = '* เวลาจากระบบเดิม อาจช้ากว่าจริงราว 5 นาที (จัดล่วงหน้าตั้งแต่ 2 วัน อาจช้าราว 30 นาที)';

/** The table with every round, for the Excel export (src/utils/tripSheetExport). */
export function arrangeSheet(data, rows) {
  const line = (first, row, copied) => {
    const chip = statusChip(row);
    return [
      { text: first, first: true },
      { text: chip.text, ...chip.tone },
      { text: countText(row.vans) },
      { text: waitingText(row) },
      { text: nextRoundText(row.nextWaitingRound) },
      { text: arrangedAtText(row.lastArrangedAt, copied) }
    ];
  };
  return {
    fileName: `สถานะจัดรถ-${data.date}`,
    company: 'K-PATT',
    title: 'สถานะจัดรถ',
    dateText: thaiLongDate(data.date),
    facts: [
      `จัดครบ ${data.summary.arranged} / ${data.summary.factories} โรง · ต้องจัด ${data.summary.mustArrange} โรง · ข้อมูล ณ ${arrangedAtText(data.asOf)}`,
      ...(rows.some((row) => row.timesCopied) ? [COPIED_NOTE] : [])
    ],
    head: HEAD.map((text) => ({ text })),
    rows: rows.flatMap((row) => [
      line(row.name, row, row.timesCopied),
      ...row.rounds.map((round) => line(`   ${roundLabel(round)}`, round, row.timesCopied))
    ])
  };
}
