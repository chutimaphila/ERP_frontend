/**
 * The table on screen of "สรุปเที่ยววิ่ง" as a plain sheet for the PDF / Excel export
 * (2026-12-16; the user: export only the table being looked at). Same rows, columns and totals as
 * the screen; 0 shows as "-".
 */

import { NIGHT_SHIFT } from '../TripManagementView/dayGrid';
import { NIGHT_ROUND_NOTE } from './summaryTables';

const count = (value) => (value ? String(value) : '-');
const totalCell = (value) => ({ text: String(value || 0), total: true });
const dayHead = (day) => ({ text: String(day.day).padStart(2, '0'), sub: day.weekday });
const busHead = (bus) => {
  const [first, ...others] = bus.drivers;
  const driver = first ? `${first.name || first.employeeCode || ''}${others.length ? ` +${others.length}` : ''}` : '';
  // an extra vehicle: also the bus number or plate OP typed
  return { text: bus.busNo, sub: [bus.extraBusNo, driver].filter(Boolean).join(' · ') };
};

/**
 * level: 'factory' | 'vehicle' | 'round'
 * table: the matching table of summaryTables (factoryTable / vehicleTable / roundTable)
 * billingRow: the factory table's last row "คนขับยืนยันรอบบิล" (2026-12-24): ready-made cells,
 * or null
 */
export default function summarySheet({
  level, table, company, title, periodText, facts, logoUrl, fileName, billingRow
}) {
  let head;
  let rows;
  if (level === 'factory') {
    head = [
      { text: 'สาย' },
      ...table.buses.map(busHead),
      { text: 'รวมเที่ยว' }
    ];
    rows = table.routes.map((route) => [
      { text: route, first: true },
      ...table.buses.map((bus) => ({ text: count(table.cell(route, bus.busNo)) })),
      totalCell(table.rowTotal(route))
    ]);
    rows.push([
      { text: 'รวม', first: true, total: true },
      ...table.buses.map((bus) => totalCell(table.columnTotal(bus.busNo))),
      totalCell(table.total)
    ]);
    if (billingRow) rows.push(billingRow);
  } else {
    const rowKeys = level === 'vehicle'
      ? table.routes.map((route) => ({ key: route, label: route }))
      : table.rounds.map((round) => ({
        key: round.key, label: round.label, night: round.nextMorning
      }));
    head = [
      { text: level === 'vehicle' ? 'รายการ' : 'รอบเวลา' },
      ...table.days.map(dayHead),
      { text: level === 'vehicle' ? 'รวมวิ่ง' : 'รวม' }
    ];
    rows = rowKeys.map((row) => [
      row.night ? {
        text: row.label,
        first: true,
        note: NIGHT_ROUND_NOTE,
        background: NIGHT_SHIFT.background,
        color: NIGHT_SHIFT.color
      } : { text: row.label, first: true },
      ...table.days.map((day) => ({ text: count(table.cell(row.key, day.date)) })),
      totalCell(table.rowTotal(row.key))
    ]);
    rows.push([
      { text: 'รวม', first: true, total: true },
      ...table.days.map((day) => totalCell(table.dayTotal(day.date))),
      totalCell(table.total)
    ]);
  }
  return {
    fileName,
    company,
    logoUrl,
    title,
    dateText: periodText,
    facts: facts || [],
    legend: [],
    head,
    rows
  };
}
