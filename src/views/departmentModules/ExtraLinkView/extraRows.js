/**
 * Pure helpers for "ลิงก์รถเสริม" (no React, no API), so the texts are easy to test.
 */

/** Link state → its pill colours ("none" = no link yet). */
export const LINK_STATE_COLORS = {
  none: { background: '#F1F5F9', color: '#64748B' },
  active: { background: '#DBEAFE', color: '#1E40AF' },
  locked: { background: '#FEE2E2', color: '#991B1B' },
  revoked: { background: '#E5E7EB', color: '#6B7280' },
  expired: { background: '#E5E7EB', color: '#6B7280' }
};

const ERROR_TEXTS = {
  EXTRA_NOT_FOUND: 'ไม่พบรอบของรถคันนี้ในวันนั้น (หรือไม่พบลิงก์)',
  EXTRA_TOO_OLD: 'สร้างลิงก์ย้อนหลังได้ไม่เกินเมื่อวาน',
  EXTRA_LINK_REVOKED: 'ลิงก์นี้ถูกยกเลิกแล้ว (หรือมีลิงก์ใหม่แทน)',
  EXTRA_SLIP_NOT_FOUND: 'ไม่พบใบส่งบัญชี หรือคันนี้ไม่ใช่รถเสริมของวันนั้นแล้ว',
  EXTRA_SLIP_NO_TRIPS: 'ยังไม่มีเที่ยวที่ยืนยัน ทำใบไม่ได้',
  EXTRA_FILE_NOT_FOUND: 'ไม่พบไฟล์หรือคนขับนี้แล้ว ลองโหลดใหม่',
  EXTRA_FILE_TOO_MANY: 'แนบได้ไม่เกิน 5 ไฟล์ต่อใบ',
  EXTRA_FILE_INVALID: 'แนบได้เฉพาะรูปหรือ PDF',
  EXTRA_FILE_TOO_BIG: 'ไฟล์ใหญ่เกิน 5 MB',
  PERMISSION_DENIED: 'บัญชีนี้ไม่มีสิทธิ์สำหรับบริษัทนี้',
  INVALID_REQUEST: 'ข้อมูลไม่ถูกต้อง ลองใหม่อีกครั้ง',
  TRIP_DAY_ALREADY_SENT: 'วันนี้ส่งยอดให้บัญชีแล้ว สร้างลิงก์เพิ่มไม่ได้',
  TRIP_SERVICE_UNAVAILABLE: 'ระบบ KPN DRIVER ไม่ตอบ ลองใหม่อีกครั้ง',
  TRIP_ACCESS_UNAVAILABLE: 'ยังใช้งานเมนูนี้ไม่ได้ในระบบนี้'
};

export function errorText(code, fallback = 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง') {
  return (code && ERROR_TEXTS[code]) || fallback;
}

const thaiTime = (iso) => {
  const at = new Date(iso || '');
  return Number.isNaN(at.getTime()) ? '' : at.toLocaleTimeString('en-GB', {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Bangkok'
  });
};

const thaiDay = (iso) => {
  const at = new Date(iso || '');
  return Number.isNaN(at.getTime()) ? '' : at.toLocaleDateString('th-TH', {
    day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok'
  });
};

/**
 * The link column's text: "ยังไม่เข้า · ใช้ได้ถึง 24 ธ.ค." / "คนขับเข้าแล้ว 06:40" /
 * "ล็อก (รหัสผิด 5 ครั้ง)" …
 */
export function linkStateText(link) {
  if (!link) return 'ยังไม่สร้าง';
  if (link.state === 'locked') return 'ล็อก (รหัสผิด 5 ครั้ง)';
  if (link.state === 'revoked') return 'ยกเลิกแล้ว';
  if (link.state === 'expired') return 'หมดอายุแล้ว';
  if (link.lastLoginAt) return `คนขับเข้าแล้ว ${thaiTime(link.lastLoginAt)}`;
  return `ยังไม่เข้า · ใช้ได้ถึง ${thaiDay(link.validUntil)}`;
}

/** "เข้า 07:10 · ออก 17:00" (in the order of the plan). */
export function roundsText(rounds) {
  if (!Array.isArray(rounds) || rounds.length === 0) return '-';
  return rounds.map((round) => `${round.direction === 'out' ? 'ออก' : 'เข้า'} ${round.roundTime || '-'}`).join(' · ');
}

/** The routes of the day, each once. */
export function routesText(rounds) {
  const routes = Array.isArray(rounds) ? rounds.map((round) => round.route).filter(Boolean) : [];
  return routes.length ? Array.from(new Set(routes)).join(', ') : '-';
}
