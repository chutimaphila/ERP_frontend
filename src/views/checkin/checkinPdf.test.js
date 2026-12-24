/* eslint-env jest */
import { checkinDocument, checkinPdfFileName, drawCheckin } from './checkinPdf';

// a canvas stand-in that records the text and images drawn on each page
function fakeCanvasFactory() {
  const pages = [];
  const createCanvas = () => {
    const page = { texts: [], images: [] };
    pages.push(page);
    const ctx = new Proxy({
      measureText: (text) => ({ width: String(text).length * 6 }),
      fillText: (text) => page.texts.push(text),
      drawImage: (image) => page.images.push(image)
    }, { get: (target, key) => (key in target ? target[key] : () => {}) });
    return { getContext: () => ctx };
  };
  return { pages, createCanvas };
}

const person = (id, checkedInAt = null) => ({
  id,
  employeeCode: `E${id}`,
  fullName: `Synthetic Person ${id}`,
  position: 'Driver',
  customerCode: 'CL075',
  factoryName: 'ALPHA',
  checkedInAt
});
const data = (rows) => ({
  session: {
    title: 'Safety briefing', sessionDate: '2026-12-18', audience: 'staff', createdByName: 'Synthetic Creator'
  },
  rows,
  filterText: 'ทั้งหมด',
  exportedAt: '23/12/2569 10:26:05'
});
const logo = { width: 300, height: 125 };
const signature = { width: 200, height: 80 };

it('repeats the table header on every page and signs once under the table', () => {
  const rows = Array.from({ length: 70 }, (_, index) => person(index + 1, index % 2 ? '2026-12-18 08:05:12' : null));
  const { pages, createCanvas } = fakeCanvasFactory();
  drawCheckin(data(rows), createCanvas, logo, { preparer: signature }, { preparer: { name: 'Synthetic Signer', position: 'HR' } });

  expect(pages.length).toBeGreaterThan(1);
  pages.forEach((page, index) => {
    expect(page.texts).toContain('ใบตอบรับการเข้าร่วมกิจกรรม');
    expect(page.texts).toContain(`หน้า ${index + 1}/${pages.length}`);
    expect(page.texts.some((text) => text.includes('ส่งออกเมื่อ 23/12/2569 10:26:05'))).toBe(true);
    expect(page.images).toContain(logo);
    expect(page.texts.includes('ผู้จัดทำเอกสาร')).toBe(index === pages.length - 1);
  });
  const all = pages.flatMap((page) => page.texts);
  expect(all).toContain('Synthetic Person 70');
  expect(all).toContain('ยังไม่เช็ค');
  expect(all).toContain('( Synthetic Signer (HR) )');
  expect(all).toContain('Office');
  expect(all.some((text) => text.startsWith('หมายเหตุ: เจ้าหน้าที่เช็ค'))).toBe(false);
  expect(pages[pages.length - 1].images).toContain(signature);
});

it('adds the staff-check note and leaves the checked count out of a filtered list', () => {
  const rows = [person(1, '2026-12-18 08:05:12')]
    .map((row) => ({
      ...row, checkMethod: 'manual', checkRemark: 'ลืมบัตร', isDriver: true
    }));
  const { pages, createCanvas } = fakeCanvasFactory();
  drawCheckin({ ...data(rows), filterText: 'เช็คแล้ว', showCheckedCount: false }, createCanvas, null);
  const all = pages.flatMap((page) => page.texts);
  expect(all).toContain('เช็คแล้ว · 1 คน');
  expect(all.join('')).toContain('เจ้าหน้าที่เช็ค (ลืมบัตร)');
  expect(all).toContain('ALPHA');
  expect(all.some((text) => text.startsWith('หมายเหตุ: เจ้าหน้าที่เช็ค คือ'))).toBe(true);
});

it('lets only the round creator sign and names the file after the round', () => {
  expect(checkinDocument({ createdByMe: true, createdByName: 'Synthetic Creator' }).slots[0])
    .toEqual(expect.objectContaining({ allowed: true, defaultName: 'Synthetic Creator' }));
  expect(checkinDocument({ createdByMe: false }).slots[0].allowed).toBe(false);
  expect(checkinPdfFileName({ title: 'a/b: c', sessionDate: '2026-12-18' }))
    .toBe('ใบตอบรับเข้าร่วมกิจกรรม_a b c_2026-12-18.pdf');
});
