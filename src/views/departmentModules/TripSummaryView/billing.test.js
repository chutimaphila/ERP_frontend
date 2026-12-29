/* global describe, expect, it */
import {
  bangkokMoment, billingSheet, billingSummary, busState, cycleLabel, filterDrivers,
  otherFactoriesNote, stateText, tripRound
} from './billing';

const cycle = {
  start: '2026-11-26', end: '2026-12-25', until: '2026-12-28', state: 'open', editable: true
};
const person = (state, more = {}) => ({
  name: `Driver ${state}`,
  employeeCode: `C-${state}`,
  busNos: ['UV01'],
  received: 2,
  counted: 2,
  unconfirmed: 0,
  state,
  confirmed: null,
  appCount: null,
  confirmsAt: null,
  trips: [],
  ...more
});
const confirmed = person('confirmed', { confirmed: { count: 2, at: '2026-12-25T17:30:00Z' }, appCount: 2 });
const changed = person('changed', {
  confirmed: { count: 46, at: '2026-12-25T10:00:00Z' }, appCount: 48, busNos: ['UV02']
});
const billing = (drivers, more = {}) => ({
  cycle, drivers, extra: { received: 0, counted: 0 }, ...more
});

describe('billing helpers', () => {
  it('writes days in Thai and times in Bangkok', () => {
    expect(cycleLabel(cycle)).toBe('26 พ.ย. 2026 – 25 ธ.ค. 2026');
    // 17:30 UTC is already the next day in Bangkok
    expect(bangkokMoment('2026-12-25T17:30:00Z')).toEqual({ date: '26 ธ.ค. 2026', time: '00:30' });
    expect(bangkokMoment(null)).toBeNull();
    expect(tripRound({
      date: '2026-12-26', shiftDate: '2026-12-25', roundTime: '05:00', direction: 'out'
    })).toBe('ออก 05:00 (เช้าวันถัดไป)');
  });

  it('counts people: a driver of another factory and rounds without a driver are not asked', () => {
    const page = billing([
      confirmed, changed, person('waiting', { unconfirmed: 1 }), person('not_in_app'),
      person('other_factory', { confirmsAt: 'AFT' }), person('no_driver', { employeeCode: null })
    ]);
    expect(billingSummary(page)).toEqual({
      people: 4, confirmed: 1, follow: 3, received: 12, counted: 12, unconfirmed: 1, asked: true
    });
    expect(filterDrivers(page, 'follow').map((driver) => driver.state)).toEqual(['changed', 'waiting', 'not_in_app']);
    expect(filterDrivers(page, 'confirmed')).toEqual([confirmed]);
    expect(filterDrivers(page, 'all').length).toBe(6);
  });

  it('still follows a confirmed driver whose rounds are missing', () => {
    const page = billing([{ ...confirmed, unconfirmed: 1 }]);
    expect(billingSummary(page)).toMatchObject({ confirmed: 1, follow: 1 });
  });

  it('asks nobody while the cycle runs or before the button existed', () => {
    const running = billing([person('running', { trips: [{ status: 'pending' }] }), person('running', { trips: [{ status: 'missed' }] })], { cycle: { ...cycle, state: 'running' } });
    expect(billingSummary(running)).toMatchObject({ asked: false, follow: 1 });
    expect(billingSummary(billing([person('none')], { cycle: { ...cycle, state: 'closed' } })).asked).toBe(false);
  });

  it('words each state', () => {
    expect(stateText(confirmed, cycle)).toMatchObject({
      label: '✓ ยืนยันแล้ว 2 เที่ยว', note: '26 ธ.ค. 2026 · 00:30 น.', short: '✓ 26 ธ.ค.'
    });
    expect(stateText(changed, cycle).note).toBe('ยืนยันไว้ 46 · ตอนนี้ 48 · รอกดใหม่');
    expect(stateText(changed, { ...cycle, state: 'closed' }).note).toBe('ยืนยันไว้ 46 · ตอนนี้ 48');
    expect(stateText(person('waiting'), cycle).note).toBe('กดได้ถึง 28 ธ.ค. 2026');
    expect(stateText(person('other_factory', { confirmsAt: 'AFT' }), cycle).note).toBe('ตอนนี้ผูกรถโรง AFT');
    expect(stateText(person('something new'), cycle).label).toBe('-');
    expect(otherFactoriesNote(confirmed)).toBeNull();
    expect(otherFactoriesNote({ ...confirmed, counted: 1 })).toBe('รวมเที่ยวของโรงอื่นด้วย');
  });

  it('shows the driver furthest behind of a vehicle', () => {
    const page = billing([confirmed, person('waiting')]);
    expect(busState(page, 'UV01')).toMatchObject({ short: 'รอคนขับกด' });
    expect(busState(page, 'UV01').title).toBe('Driver confirmed: ✓ ยืนยันแล้ว 2 เที่ยว\nDriver waiting: รอคนขับกด');
    expect(busState(page, 'UV99')).toBeNull();
  });

  it('exports every driver and the totals', () => {
    const sheet = billingSheet(billing([confirmed, changed]), 'UNIVANCE', null);
    expect(sheet.fileName).toBe('ยืนยันรอบบิล-UNIVANCE-2026-11-26-2026-12-25');
    expect(sheet.facts).toEqual(['คนขับยืนยันแล้ว 1 / 2 คน']);
    expect(sheet.rows[1].map((cell) => cell.text)).toEqual(['Driver changed', 'C-changed', 'UV02', '2', '2', '0', '⚠ จำนวนเปลี่ยน']);
    expect(sheet.rows[2].map((cell) => cell.text)).toEqual(['รวม', '', '', '4', '4', '0', '1 / 2 คน']);
    expect(sheet.rows.every((row) => row.length === sheet.head.length)).toBe(true);
  });
});
