import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';

// Payment requests / ใบเบิกเงิน (ERP_backend/docs/payment-request-api.md).
const client = createSafetyApiClient({ withCredentials: true });
const CSRF_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

function readData(response) {
  const envelope = response && response.data;
  if (!envelope || envelope.status !== 'success') {
    throw new Error('Payment request service returned an invalid response.');
  }
  return envelope.data;
}

// Keeps the backend error code (CONFLICT, INCOMPLETE, ...) for paymentRequestErrorMessage.
function toServiceError(error) {
  const response = error && error.response;
  if (!response) return error;
  const body = response.data;
  const serviceError = new Error((body && body.message) || 'Payment request failed.');
  serviceError.code = (body && body.data && body.data.code) || 'UNAVAILABLE';
  return serviceError;
}

async function get(path, params) {
  try {
    return readData(await client.get(path, { params }));
  } catch (error) {
    throw toServiceError(error);
  }
}

async function post(path, body, csrfToken, headers = { 'Content-Type': 'application/json' }) {
  if (typeof csrfToken !== 'string' || !CSRF_TOKEN_PATTERN.test(csrfToken)) {
    const error = new Error('A verified account session is required for this action.');
    error.code = 'AUTHENTICATION_REQUIRED';
    throw error;
  }
  try {
    return readData(await client.post(path, body, {
      withCredentials: true,
      headers: { ...headers, [AUTH_CSRF_HEADER]: csrfToken }
    }));
  } catch (error) {
    throw toServiceError(error);
  }
}

/** -> { viewer: { name, position, department }, requests } */
export const listPaymentRequests = () => get('/api/payment-requests');

export const getPaymentRequest = (id) => get('/api/payment-request', { id });

/** Account users the Managing Director can assign: [{ userId, name, position }] */
export const listAccountants = () => get('/api/payment-request/accountants');

/** No id = a new draft. -> { id } */
export const savePaymentRequest = (body, csrfToken) => post('/api/payment-request/save', body, csrfToken);

/**
 * action: submit | return | approve (accountantId) | start | complete (paidAmount)
 * -> the updated request
 */
export const actOnPaymentRequest = (body, csrfToken) => post('/api/payment-request/action', body, csrfToken);

/** -> { id, name, mimeType, size } */
export function uploadPaymentRequestFile(requestId, file, csrfToken) {
  const form = new FormData();
  form.append('requestId', String(requestId));
  form.append('file', file, file.name);
  // no Content-Type: the browser adds the multipart boundary
  return post('/api/payment-request/files/upload', form, csrfToken, {});
}

/** -> Blob */
export async function fetchPaymentRequestFile(id) {
  const response = await client.get('/api/payment-request/file', { params: { id }, responseType: 'blob' });
  return response.data;
}

/** year: Gregorian -> its spending and the year before's, budgets, waiting requests */
export const getPaymentDashboard = (year) => get('/api/payment-dashboard', { year });

/** body: { year, budgets: [{ department, yearly, monthly: [12] }] }; blank = not set */
export const savePaymentBudgets = (body, csrfToken) => post('/api/payment-dashboard/budgets', body, csrfToken);

const ERROR_MESSAGES = {
  INVALID_REQUEST: 'ข้อมูลบางช่องไม่ถูกต้อง ตรวจสอบอีกครั้ง',
  INCOMPLETE: 'กรอกข้อมูลให้ครบ และแนบไฟล์อย่างน้อย 1 ไฟล์',
  NOT_ALLOWED: 'บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้',
  NOT_FOUND: 'ไม่พบใบเบิกเงินนี้ หรือบัญชีนี้ไม่มีสิทธิ์ดู',
  CONFLICT: 'สถานะของใบเบิกเงินนี้เปลี่ยนไปแล้ว โหลดหน้าใหม่แล้วลองอีกครั้ง',
  INVALID_CSRF: 'เซสชันหมดอายุ กรุณาโหลดหน้าใหม่',
  PERMISSION_DENIED: 'บัญชีนี้ไม่มีสิทธิ์ใช้งานใบเบิกเงิน',
  AUTHENTICATION_REQUIRED: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่'
};

export const paymentRequestErrorMessage = (error) => (
  (error && ERROR_MESSAGES[error.code]) || 'ระบบใบเบิกเงินไม่พร้อมใช้งาน กรุณาลองใหม่'
);
