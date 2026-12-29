import createSafetyApiClient from 'src/utils/safetyApiClient';
import { tripErrorCode } from 'src/services/tripService';

/**
 * "สถานะจัดรถ" (OPERATION CONTROL): the Backend asks the booking system with its own
 * server-side token and checks the answer; the browser never sees that token.
 */
const client = createSafetyApiClient({ withCredentials: true });

const ERROR_MESSAGES = {
  PERMISSION_DENIED: 'บัญชีนี้ไม่มีสิทธิ์ดูสถานะจัดรถ',
  BOOKING_STATUS_NOT_READY: 'ดึงข้อมูลไม่ได้ เพราะยังไม่ได้เชื่อมต่อกับระบบจองรถ กรุณาแจ้งผู้ดูแลระบบ',
  BOOKING_STATUS_BUSY: 'ดึงข้อมูลไม่ได้ เพราะเรียกถี่เกินไป กรุณารอ 1 นาทีแล้วลองใหม่'
};

export const arrangeStatusErrorMessage = (error) => (
  ERROR_MESSAGES[tripErrorCode(error)] || 'ดึงข้อมูลไม่ได้ ระบบจองรถอาจมีปัญหา กรุณาลองใหม่อีกครั้ง'
);

/** Every factory's status of one day; no date = today. */
export async function fetchArrangeStatus(date) {
  const response = await client.get('/api/trip/arrange-status', { params: date ? { date } : {} });
  const envelope = response && response.data;
  const data = envelope && envelope.status === 'success' ? envelope.data : null;
  if (!data || !data.summary || !Array.isArray(data.factories)) {
    throw new Error('Arrange status returned an invalid response.');
  }
  return data;
}
