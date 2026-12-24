import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';

// Employee check-in rounds (ERP_backend/docs/checkin-api.md).
const client = createSafetyApiClient({ withCredentials: true });
const CSRF_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

function readData(response) {
  const envelope = response && response.data;
  if (!envelope || envelope.status !== 'success') {
    throw new Error('Check-in service returned an invalid response.');
  }
  return envelope.data;
}

// Keeps the backend error code (CONFLICT, NOT_CREATOR, ...) and HTTP status for the views.
function toServiceError(error) {
  const response = error && error.response;
  const body = response && response.data;
  const serviceError = new Error((body && body.message) || 'Check-in request failed.');
  serviceError.status = response ? response.status : null;
  serviceError.code = (body && body.data && body.data.code) || 'NETWORK_ERROR';
  return serviceError;
}

async function get(path, params) {
  try {
    return readData(await client.get(path, { params }));
  } catch (error) {
    throw error && error.response ? toServiceError(error) : error;
  }
}

async function post(path, body, csrfToken) {
  if (typeof csrfToken !== 'string' || !CSRF_TOKEN_PATTERN.test(csrfToken)) {
    const error = new Error('A verified account session is required for this action.');
    error.code = 'SESSION_REQUIRED';
    throw error;
  }
  try {
    return readData(await client.post(path, body, {
      withCredentials: true,
      headers: { 'Content-Type': 'application/json', [AUTH_CSRF_HEADER]: csrfToken }
    }));
  } catch (error) {
    throw error && error.response ? toServiceError(error) : error;
  }
}

export const listFactories = () => get('/api/checkin/factories');

export const listSessions = () => get('/api/checkin/sessions');

export const getSession = (id) => get('/api/checkin/session', { id });

/** { title, sessionDate, location, remarks, audience, customerCodes } -> { id, total } */
export const createSession = (body, csrfToken) => post('/api/checkin/sessions/create', body, csrfToken);

/** { id, title, location } -> { id }; the names and other fields stay as created. */
export const updateSession = (body, csrfToken) => post('/api/checkin/sessions/update', body, csrfToken);

export const setSessionOpen = (id, open, csrfToken) => post('/api/checkin/sessions/status', { id, open }, csrfToken);

export const deleteSession = (id, csrfToken) => post('/api/checkin/sessions/delete', { id }, csrfToken);

/** -> { result: checked|already|not_in_list|unknown|ambiguous, participant?, name? } */
export const scanCard = (sessionId, rfid, csrfToken) => post('/api/checkin/scan', { sessionId, rfid }, csrfToken);

/** remark: optional note on a manual tick (e.g. "ลืมบัตร"); ignored on undo. */
export const markParticipant = (participantId, checked, csrfToken, remark = null) => post(
  '/api/checkin/mark', { participantId, checked, remark }, csrfToken
);

/** Users a round can be shared with: [{ userId, name, role }]. */
export const listShareCandidates = () => get('/api/checkin/share-candidates');

/** Replaces who may scan and tick the round; resolves to the new [{ userId, name }]. */
export const shareSession = (id, userIds, csrfToken) => post('/api/checkin/sessions/share', { id, userIds }, csrfToken);

/** Maps backend codes to Thai messages for the views. */
export function checkinErrorMessage(error) {
  const messages = {
    SESSION_REQUIRED: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่',
    NOT_CREATOR: 'คุณไม่มีสิทธิ์ทำรายการนี้ในรอบนี้: เช็คชื่อได้เฉพาะผู้สร้างรอบและคนที่ได้รับแชร์ ส่วนปิด ลบ และแชร์รอบเป็นของผู้สร้างรอบ',
    NOT_FOUND: 'ไม่พบรอบเช็คชื่อนี้ (อาจถูกลบแล้ว)',
    CONFLICT: 'รอบนี้ปิดแล้ว เปิดรอบก่อนจึงจะเช็คชื่อได้',
    INVALID_CSRF: 'เซสชันหมดอายุ กรุณาโหลดหน้าใหม่',
    PERMISSION_DENIED: 'บัญชีนี้ไม่มีสิทธิ์ใช้งานเมนูเช็คชื่อ',
    AUTHENTICATION_REQUIRED: 'กรุณาเข้าสู่ระบบใหม่'
  };
  if (error && error.code === 'INVALID_REQUEST') return error.message;
  return (error && messages[error.code]) || 'ระบบเช็คชื่อไม่พร้อมใช้งาน กรุณาลองใหม่';
}
