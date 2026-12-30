/* global describe, expect, it */
import {
  errorText, linkStateText, roundsText, routesText
} from './extraRows';
import { driverMessage, normalizeExtraVehicle, normalizeLink } from '../../../services/extraLinkService';
import { extraLinkOf } from '../../../utils/extraVehicle';

const link = {
  id: 7,
  company: 'AFT',
  date: '2026-12-22',
  busNo: 'AFT12',
  driverName: 'สมชาย ใจดี',
  plate: '1กข 1234',
  state: 'active',
  validUntil: '2026-12-23T16:59:59Z',
  lastLoginAt: null,
  createdBy: 'OP A',
  createdAt: '2026-12-22T01:00:00Z'
};

describe('ลิงก์รถเสริม', () => {
  it('keeps only the fields the page shows, never the code', () => {
    const vehicle = normalizeExtraVehicle({
      busNo: 'AFT12',
      passengerCount: 14,
      confirmed: 1,
      total: 2,
      link: { ...link, code: '123456' },
      rounds: [
        {
          roundTime: '07:10', direction: 'in', route: 'ห้วยกุ่ม', status: 'confirmed', passengerCount: 9
        },
        { roundTime: '17:00', direction: 'out', status: 'weird' },
        'x'
      ]
    });
    expect(vehicle.rounds).toHaveLength(1);
    expect(vehicle.link).toEqual({ ...link, signed: false });
    // the driver signed the end of the day through the link (2026-12-30)
    expect(normalizeLink({ ...link, signed: true }).signed).toBe(true);
    expect(normalizeLink({ ...link, signed: 'yes' }).signed).toBe(false);
    expect(vehicle.link.code).toBeUndefined();
    expect(normalizeExtraVehicle({ busNo: '' })).toBeNull();
    expect(normalizeLink({ id: '7' })).toBeNull();
    expect(normalizeLink({ id: 1, state: 'nope' }).state).toBe('expired');
  });

  it('writes the rounds, routes and link state', () => {
    const rounds = [
      { direction: 'in', roundTime: '07:10', route: 'ห้วยกุ่ม' },
      { direction: 'out', roundTime: '17:00', route: 'ห้วยกุ่ม' }
    ];
    expect(roundsText(rounds)).toBe('เข้า 07:10 · ออก 17:00');
    expect(routesText(rounds)).toBe('ห้วยกุ่ม');
    expect(roundsText([])).toBe('-');
    expect(linkStateText(null)).toBe('ยังไม่สร้าง');
    expect(linkStateText({ ...link, state: 'locked' })).toBe('ล็อก (รหัสผิด 5 ครั้ง)');
    expect(linkStateText({ ...link, lastLoginAt: '2026-12-21T23:40:00Z' })).toBe('คนขับเข้าแล้ว 06:40');
    expect(linkStateText(link)).toMatch(/^ยังไม่เข้า · ใช้ได้ถึง /);
    expect(errorText('EXTRA_TOO_OLD')).toBe('สร้างลิงก์ย้อนหลังได้ไม่เกินเมื่อวาน');
    expect(errorText('SOMETHING', 'x')).toBe('x');
  });

  it('builds the message for the driver', () => {
    const text = driverMessage({ link, code: '482', url: 'https://example.test/kpndriver/x/abc' }, '22 ธ.ค. 2026');
    expect(text.split('\n')).toEqual([
      'คุณสมชาย ใจดี งานรถเสริม AFT วันที่ 22 ธ.ค. 2026',
      'เปิดลิงก์: https://example.test/kpndriver/x/abc',
      'รหัส 3 หลัก: 482',
      'วิ่งเสร็จแต่ละรอบ กด "ยืนยันวิ่งแล้ว" ในลิงก์ทุกครั้ง'
    ]);
  });

  it('reads the link on a trip row without its code', () => {
    expect(extraLinkOf({
      id: 7, driverName: 'สมชาย', plate: '', code: '123456'
    })).toEqual({ id: 7, driverName: 'สมชาย', plate: null });
    expect(extraLinkOf(null)).toBeNull();
  });
});
