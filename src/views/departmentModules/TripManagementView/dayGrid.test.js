/* global describe, expect, it */
import {
  busLabel, cellNote, cellState, cellText, dayGrid, daySheet, shiftDate, thaiLongDate, typedBusNo
} from './dayGrid';

const trip = (busNo, roundTime, direction, status, more = {}) => ({
  date: '2026-12-15',
  busNo,
  roundTime,
  direction,
  status,
  route: `สาย ${busNo}`,
  removedFromPlan: false,
  driver: null,
  confirmedBy: null,
  flags: [],
  ...more
});

describe('dayGrid', () => {
  it('writes the date like the paper sheet', () => {
    expect(thaiLongDate('2026-12-15')).toBe('วันอังคาร ที่ 15 ธันวาคม 2569');
    expect(thaiLongDate('2027-01-01')).toBe('วันศุกร์ ที่ 1 มกราคม 2570');
    expect(thaiLongDate('nope')).toBe('-');
  });

  it('moves a day back and forth across months', () => {
    expect(shiftDate('2026-12-01', -1)).toBe('2026-11-30');
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('gives each round its state, text and note', () => {
    expect(cellState(trip('A1', '06:30', 'in', 'confirmed'))).toBe('scanned');
    expect(cellText(trip('A1', '06:30', 'in', 'confirmed', { confirmedAtThai: '05:12' }))).toBe('✓ 05:12');
    const op = trip('A1', '06:30', 'in', 'confirmed', { opConfirm: { reason: 'มือถือพัง' } });
    expect(cellState(op)).toBe('op');
    expect(cellNote(op)).toBe('มือถือพัง');
    expect(cellState(trip('A1', '06:30', 'in', 'pending'))).toBe('waiting');
    expect(cellState(trip('A1', '06:30', 'in', 'unlocked'))).toBe('unlocked');
    expect(cellState(trip('A1', '06:30', 'in', 'missed'))).toBe('missed');
    expect(cellState(trip('A1', '06:30', 'in', 'cut'))).toBe('cut');
    expect(cellState(trip('A1', '06:30', 'in', 'missed', { removedFromPlan: true }))).toBe('removed');
  });

  it('lays rounds × vehicles with totals that skip cut and removed rounds', () => {
    const grid = dayGrid([
      trip('A10', '17:00', 'out', 'missed', { driver: { name: 'Later' } }),
      trip('A2', '06:30', 'in', 'confirmed', { confirmedBy: { name: 'Scanner' }, driver: { name: 'Holder' } }),
      trip('A10', '06:30', 'in', 'confirmed', { opConfirm: { reason: 'x' }, driver: { name: 'First' } }),
      trip('A2', '17:00', 'out', 'cut'),
      trip('A2', '06:30', 'out', 'pending'),
      trip('A10', '08:00', 'in', 'missed', { removedFromPlan: true })
    ]);
    expect(grid.rounds.map((round) => round.label)).toEqual(['เข้า 06:30', 'ออก 06:30', 'เข้า 08:00', 'ออก 17:00']);
    expect(grid.buses.map((bus) => bus.busNo)).toEqual(['A2', 'A10']);
    expect(grid.buses[0].driver).toEqual({ name: 'Scanner' });
    expect(grid.buses[1].driver).toEqual({ name: 'Later' }); // the latest round's driver
    expect(grid.cell('in|06:30', 'A2').status).toBe('confirmed');
    expect(grid.cell('in|06:30', 'A99')).toBeNull();
    expect(grid.rowTotal('in|06:30')).toEqual({ done: 2, of: 2 });
    expect(grid.rowTotal('out|17:00')).toEqual({ done: 0, of: 1 });
    expect(grid.busTotal('A2')).toEqual({ done: 1, of: 2 });
    expect(grid.total).toEqual({ done: 2, of: 4 });
  });

  it('puts the next morning\'s out rounds of a shift day last, with their date (2026-12-18)', () => {
    const trips = [
      trip('A1', '05:00', 'out', 'confirmed', { date: '2026-12-16', shiftDate: '2026-12-15', driver: { name: 'Night' } }),
      trip('A1', '20:00', 'in', 'confirmed', { shiftDate: '2026-12-15' }),
      trip('A1', '06:30', 'in', 'confirmed', { shiftDate: '2026-12-15', driver: { name: 'Day' } })
    ];
    const grid = dayGrid(trips, '2026-12-15');
    expect(grid.rounds.map((round) => round.label)).toEqual(['เข้า 06:30', 'เข้า 20:00', 'ออก 05:00 (16 ธ.ค.)']);
    expect(grid.cell('2026-12-16|out|05:00', 'A1').date).toBe('2026-12-16');
    expect(grid.buses[0].driver).toEqual({ name: 'Night' }); // the night shift's round is the latest
    expect(grid.total).toEqual({ done: 3, of: 3 });
    // without the day shown (or on a calendar day) nothing moves
    expect(dayGrid(trips).rounds[0].label).toBe('ออก 05:00');
    const sheet = daySheet(grid, {
      company: 'AFT', date: '2026-12-15', logoUrl: null, by: 'shift'
    });
    expect(sheet.dateText).toBe('วันอังคาร ที่ 15 ธันวาคม 2569 (นับตามวันกะ)');
    expect(sheet.rows[2][0].text).toBe('ออก 05:00 (16 ธ.ค.)');
    expect(sheet.rows[2][0]).toMatchObject({ note: '🌙 กะดึก · นับเป็นของวันนี้', background: '#FEF3C7' });
    expect(sheet.rows[0][0].background).toBeUndefined();
    expect(grid.rounds.map((round) => round.nextMorning)).toEqual([false, false, true]);
  });

  it('keeps a round still in the plan over a removed one in the same cell', () => {
    const grid = dayGrid([
      trip('A1', '06:30', 'in', 'missed', { removedFromPlan: true }),
      trip('A1', '06:30', 'in', 'confirmed')
    ]);
    expect(grid.cell('in|06:30', 'A1').status).toBe('confirmed');
  });

  it('turns the grid into an export sheet with the same colours and totals', () => {
    const grid = dayGrid([
      trip('A1', '06:30', 'in', 'confirmed', { confirmedAtThai: '05:12', flags: ['away'] }),
      trip('A2', '06:30', 'in', 'missed')
    ]);
    const sheet = daySheet(grid, { company: 'AFT', date: '2026-12-15', logoUrl: '/x.png' });
    expect(sheet.fileName).toBe('เที่ยววิ่ง-AFT-2026-12-15');
    expect(sheet.dateText).toBe('วันอังคาร ที่ 15 ธันวาคม 2569');
    expect(sheet.head.map((cell) => cell.text)).toEqual(['รอบเวลา', 'A1', 'A2', 'ยืนยันแล้ว']);
    expect(sheet.rows[0][1]).toMatchObject({ sub: 'สาย A1', text: '✓ 05:12 ⚠', background: '#BBF7D0' });
    expect(sheet.rows[0][2]).toMatchObject({ text: '✕ ไม่ได้สแกน', background: '#FECACA' });
    expect(sheet.rows[0][3]).toMatchObject({ text: '1/2', total: true });
    expect(sheet.rows[1].map((cell) => cell.text)).toEqual(['ยืนยันแล้ว', '1/1', '0/1', '1/2']);
    expect(sheet.legend).toHaveLength(6);
  });
});

describe('extra vehicles (2026-12-22)', () => {
  const extra = (busNo, extraNo, more = {}) => trip(busNo, '08:00', 'in', 'confirmed', {
    extraVehicle: true, extraNo, confirmedBy: null, driver: null, ...more
  });

  it('gives each extra vehicle its own column after the last bus, by number (2026-12-25)', () => {
    const grid = dayGrid([
      extra('27', 10),
      extra('ฮธ5759', 2, { confirmedBy: { name: 'สมชาย', employeeCode: null } }),
      extra('S12', 1),
      trip('S30', '08:00', 'in', 'confirmed'),
      trip('S01', '08:00', 'in', 'confirmed')
    ]);
    expect(grid.buses.map(busLabel)).toEqual(['S01', 'S30', 'รถเสริม 1', 'รถเสริม 2', 'รถเสริม 10']);
    expect(grid.buses.map(typedBusNo)).toEqual([null, null, 'S12', 'ฮธ5759', '27']);
    expect(grid.buses[3].driver).toEqual({ name: 'สมชาย', employeeCode: null });
    const sheet = daySheet(grid, { company: 'SOLSTICE', date: '2026-12-15', logoUrl: null });
    expect(sheet.head.slice(3)).toEqual([
      { text: 'รถเสริม 1', sub: 'S12' },
      { text: 'รถเสริม 2', sub: 'ฮธ5759 · สมชาย' },
      { text: 'รถเสริม 10', sub: '27' },
      { text: 'ยืนยันแล้ว' }
    ]);
  });

  it('keeps the plain name without a number (an older KPN DRIVER, a round out of the plan)', () => {
    const grid = dayGrid([extra('S12', null), extra('X99', 1), extra('FC02', undefined)]);
    expect(grid.buses.map(busLabel)).toEqual(['รถเสริม 1', 'รถเสริม', 'รถเสริม']);
    expect(grid.buses.map(typedBusNo)).toEqual(['X99', 'FC02', 'S12']);
  });
});
