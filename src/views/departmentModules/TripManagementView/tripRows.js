/**
 * Pure helpers for "จัดการเที่ยววิ่ง" (no React, no API), so the rules are easy to test.
 */

import { formatThaiInspectionShortDate } from 'src/views/vehicleInspection/vehicleInspectionDateUtils';

export const STATUS_LABELS = {
  confirmed: 'ยืนยันแล้ว',
  missed: 'ไม่ได้สแกน',
  pending: 'รอสแกน',
  unlocked: 'ปลดล็อกแล้ว · รอคนขับสแกน',
  cut: 'ตัดเที่ยว · ไม่นับ'
};

export const STATUS_COLORS = {
  confirmed: { color: '#15803d', background: '#ecfdf5' },
  missed: { color: '#b91c1c', background: '#fef2f2' },
  pending: { color: '#475569', background: '#f1f5f9' },
  unlocked: { color: '#5b21b6', background: '#ede9fe' },
  cut: { color: '#92400e', background: '#fef3c7' }
};

/** Scan warnings (warn only: the trip still counts; OP checks it) */
export function flagLabel(flag, trip) {
  if (flag === 'away') {
    const meters = trip && trip.location ? trip.location.distanceM : null;
    return meters === null ? 'สแกนห่างจากรถเกิน 300 ม.' : `สแกนห่างจากรถ ${meters.toLocaleString('th-TH')} ม.`;
  }
  if (flag === 'no_phone_location') {
    return 'ไม่มีตำแหน่งมือถือตอนสแกน';
  }
  if (flag === 'shared_code') {
    return 'รหัสนี้ใช้บน LINE หลายเครื่องใน 7 วัน';
  }
  return '';
}

const ERROR_MESSAGES = {
  TRIP_NOT_FOUND: 'ไม่พบรอบนี้ในแผน',
  TRIP_TOO_OLD: 'ปลดล็อกได้ย้อนหลังไม่เกิน 7 วัน',
  TRIP_ALREADY_CONFIRMED: 'คนขับยืนยันรอบนี้แล้ว',
  TRIP_STILL_OPEN: 'รอบนี้ยังอยู่ในเวลาสแกน คนขับสแกนเองได้',
  TRIP_REMOVED_FROM_PLAN: 'รอบนี้ถูกถอดออกจากแผนแล้ว',
  TRIP_NO_DRIVER: 'ไม่พบคนขับที่ถือรถคันนี้ในเวลารอบ',
  TRIP_NOT_YET: 'ยังไม่ถึงเวลาของรอบนี้ (ยืนยันแทนได้ตั้งแต่เวลาออก)',
  TRIP_CUT: 'รอบนี้ถูกตัดเที่ยวแล้ว',
  TRIP_OUTSIDE_BILLING_CYCLE: 'วันนี้อยู่ในรอบบิลที่ปิดไปแล้ว แก้ไขไม่ได้',
  TRIP_DAY_ALREADY_SENT: 'วันนี้ส่งยอดให้บัญชีแล้ว แก้ไขไม่ได้',
  // OP confirming for the driver signs (2026-12-30)
  SIGNATURE_REQUIRED: 'ต้องเซ็นชื่อก่อนยืนยันแทนคนขับ',
  SIGNATURE_INVALID: 'อ่านลายเซ็นไม่ได้ ลองเซ็นใหม่อีกครั้ง',
  PERMISSION_DENIED: 'บัญชีนี้ไม่มีสิทธิ์ใช้งานเมนูนี้',
  AUTHENTICATION_REQUIRED: 'กรุณาเข้าสู่ระบบใหม่',
  TRIP_ACCESS_UNAVAILABLE: 'เมนูนี้ยังไม่เปิดใช้งาน',
  TRIP_SERVICE_UNAVAILABLE: 'เชื่อมต่อระบบ KPN DRIVER ไม่ได้ ลองใหม่อีกครั้ง',
  INVALID_REQUEST: 'ข้อมูลที่ส่งไม่ถูกต้อง'
};

export function errorMessage(code, fallback = 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง') {
  return (code && ERROR_MESSAGES[code]) || fallback;
}

export const directionLabel = (direction) => (direction === 'out' ? 'ขาออก' : 'ขาเข้า');

/** "2026-12-10T02:00:00Z" → "10 ธ.ค. 09:00" (Bangkok). */
export function thaiDateTime(iso) {
  if (typeof iso !== 'string' || iso === '') return '-';
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return '-';
  const day = at.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
  const time = at.toLocaleTimeString('en-GB', {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Bangkok'
  });
  return `${day} ${time}`;
}

/** "2026-12-10" → "10 ธ.ค. 2026". */
export function thaiDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return '-';
  return formatThaiInspectionShortDate(date);
}

/** Today in Bangkok as Y-m-d (the page's default date). */
export function bangkokToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Bangkok'
  }).formatToParts(now);
  const part = (type) => parts.find((p) => p.type === type).value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** Count per status for the summary line. */
export function summarize(trips) {
  const counts = {
    total: 0, confirmed: 0, missed: 0, pending: 0, unlocked: 0, cut: 0
  };
  (Array.isArray(trips) ? trips : []).forEach((trip) => {
    if (trip.removedFromPlan) return;
    counts.total += 1;
    if (counts[trip.status] !== undefined) counts[trip.status] += 1;
  });
  return counts;
}

/** Rounds in time order, then bus number; rounds removed from the plan last. */
export function sortTrips(trips) {
  const minutes = (time) => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(time || '');
    return match ? Number(match[1]) * 60 + Number(match[2]) : 24 * 60;
  };
  return (Array.isArray(trips) ? trips.slice() : []).sort((a, b) => (
    Number(a.removedFromPlan) - Number(b.removedFromPlan)
    || minutes(a.roundTime) - minutes(b.roundTime)
    || Number(a.direction === 'out') - Number(b.direction === 'out')
    || String(a.busNo).localeCompare(String(b.busNo), undefined, { numeric: true })
  ));
}

export function filterTrips(trips, status) {
  if (!status || status === 'ALL') return trips;
  return trips.filter((trip) => !trip.removedFromPlan && trip.status === status);
}

/** Stable key of a round (the same bus can run in and out at the same time). */
export const tripKey = (trip) => `${trip.date}|${trip.busNo}|${trip.roundTime}|${trip.direction}`;
