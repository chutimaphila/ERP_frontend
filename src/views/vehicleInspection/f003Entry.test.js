/* eslint-env jest */
import { getInspection } from 'src/services/vehicleInspectionRecordService';
import { dailyCheckEntry, loadF003Entry } from './f003Entry';
import { drawF003 } from './inspectionPdf';

jest.mock('src/services/vehicleInspectionRecordService', () => ({ getInspection: jest.fn() }));

const draw = (entry) => {
  const texts = [];
  const context = new Proxy({
    measureText: (value) => ({ width: String(value).length * 5 }),
    fillText: (value) => texts.push(value)
  }, { get: (target, key) => (key in target ? target[key] : () => {}) });
  const pages = drawF003(entry, () => ({ getContext: () => context }));
  return { pages, texts, text: texts.join('') };
};
const fail = (itemNo) => ({ itemNo, result: 'FAIL', description: `fault ${itemNo}` });
const pass = (itemNo) => ({ itemNo, result: 'PASS' });
const first = {
  id: 10,
  correctionIds: [11, 12],
  registrationPlate: 'T-1',
  formType: 'VAN',
  inspectionDate: '2026-12-01',
  status: 'PENDING_CORRECTION',
  items: [fail(3), fail(5), fail(7), pass(8)],
  additions: [{ name: 'Mirror', description: 'cracked' }]
};
const corrections = {
  11: { inspectionDate: '2026-12-10', items: [pass(3), fail(5), fail(7)], additions: [{ name: 'Mirror' }] },
  12: { inspectionDate: '2026-12-15', items: [pass(3), pass(5), fail(7)], additions: [] }
};

it('prints when each failed item was fixed, from the first correction that passed it', async () => {
  getInspection.mockImplementation((id) => Promise.resolve(corrections[id]));
  const entry = await loadF003Entry(first);
  expect(entry.items.map((item) => item.fixedOn)).toEqual(['2026-12-10', '2026-12-15', null, undefined]);
  expect(entry.additions[0].fixedOn).toBe('2026-12-15');
  const { text } = draw(entry);
  expect(text).toContain('fault 3 (แก้ไขแล้วเมื่อวันที่ 10 ธันวาคม 2026)');
  expect(text.match(/แก้ไขแล้วเมื่อวันที่/g)).toHaveLength(3);
});

it('reads only the corrections made after a correction entry', async () => {
  getInspection.mockClear();
  await loadF003Entry({ ...first, id: 11 });
  expect(getInspection.mock.calls).toEqual([[12]]);
});

it('prints a daily check with its own 35 items on one page', () => {
  const items = Array.from({ length: 35 }, (_, index) => ({
    no: index + 1, name: `Daily item ${index + 1}`, passed: index !== 2, note: index === 2 ? 'Noisy' : null
  }));
  const { pages, texts, text } = draw(dailyCheckEntry({
    plate: 'T-1', busNo: 'S01', date: '2026-12-01', driver: { name: 'Driver A' }, vehicleType: 'van', formVersion: 'Daily check 35', odometer: 100, licenseType: 'B2', passed: false, items, addition: 'Extra'
  }, 'ALPHA'));
  expect(pages).toHaveLength(1);
  ['Daily item 35', 'Noisy', 'Extra', 'F-MA-003 · Daily check 35', 'T-1 (S01)', 'ALPHA'].forEach((part) => expect(text).toContain(part));
  expect(text).not.toContain('Rev.05');
  // 34 passed, 1 failed, the Van box and the "not passed" box
  expect(texts.filter((value) => value === '✓')).toHaveLength(37);
});
