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

/**
 * -> { viewer: { name, position, department, duties, canReport, approves }, requests }
 * todo = waits for this user; approves = has the page อนุมัติรายการเบิก
 */
export const listPaymentRequests = () => get('/api/payment-requests');

export const getPaymentRequest = (id) => get('/api/payment-request', { id });

/** Account users the Managing Director can assign: [{ userId, name, position }] */
export const listAccountants = () => get('/api/payment-request/accountants');

/**
 * What was paid in period (YYYY-MM-DD or YYYY-MM); needs viewer.canReport.
 * -> { period, total, totalWithheld,
 *   rows: [{ requestNo, pvNo, title, ownerName, department, payMethod, withheld, amount,
 *     paidAt }],
 *   signers: [{ part: accountant | approver, isSelf, name, position, requests,
 *     signature: { image, width, height } | null }] }
 */
export const getPaymentReport = (period) => get('/api/payment-request/report', { period });

/** No id = a new draft. -> { id } */
export const savePaymentRequest = (body, csrfToken) => post('/api/payment-request/save', body, csrfToken);

/**
 * action: submit (signature = data URI, signatureName) | head_approve | review | return (note)
 *   | approve (accountantId) | assign (accountantId) | complete (paidAmount, whtRate, pvNo)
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

/**
 * Account department duties, for the Managing Director.
 * -> [{ userId, name, position, inDepartment, duties, openRequests }]
 */
export const listAccountStaff = async () => (await get('/api/account-access/users')).users;

/** duties: the full set of review | pay | spending; it replaces the user's old one */
export const saveAccountDuties = (body, csrfToken) => post('/api/account-access/user', body, csrfToken);

/**
 * Who approves each department's requests.
 * -> { canEdit, directors, departments: [{ department, heads, standInUserId,
 *      directorUserId, changedBy, changedAt }] }; a person = { userId, name, position }
 */
export const listApprovers = () => get('/api/account-access/approvers');

/** body: { department, standInUserId, directorUserId }; null = nobody chosen,
 * standInUserId 0 = skip the head step */
export const saveApprover = (body, csrfToken) => post('/api/account-access/approver', body, csrfToken);

/**
 * Portal accounts. -> { roles, positions,
 *   users: [{ userId, name, email, role, position, isSelf, openRequests, changedBy, changedAt }],
 *   deleted: [{ logId, name, email, role, position, deletedBy, deletedAt }] }
 */
export const listUserAccounts = () => get('/api/account-access/accounts');
/** Role Preview: [{ role, position, permissions }], what people really hold in Production. */
export const listMenuPreviews = async () => (await get('/api/account-access/previews')).previews;

/**
 * body: { action: update, userId, role, position } | { action: delete, userId }
 *   | { action: restore, logId }
 */
export const changeUserAccount = (body, csrfToken) => post('/api/account-access/account', body, csrfToken);

/** Every vehicle with its owner and payee account (null = not entered yet). */
export const listPayees = async () => (await get('/api/vehicle/bank-accounts')).vehicles;

export const getPayeeHistory = async (vehicleId) => (
  (await get('/api/vehicle/bank-account/history', { vehicleId })).history
);

/**
 * body: { vehicleId, bankName, accountName, accountNumber, branchCode,
 *   seen: { ownerName, updatedAt } }
 */
export const savePayee = (body, csrfToken) => post('/api/vehicle/bank-account/save', body, csrfToken);

export const deletePayee = (vehicleId, csrfToken) => post('/api/vehicle/bank-account/delete', { vehicleId }, csrfToken);

/**
 * ID card copies and bank book pages of a vehicle's payee, newest first.
 * -> [{ id, kind: id_card | bank_book, name, mimeType, size, ownerName, uploadedByName,
 *   createdAt }]
 */
export const listPayeeDocuments = async (vehicleId) => (
  (await get('/api/vehicle/bank-account/documents', { vehicleId })).documents
);

export function uploadPayeeDocument({ vehicleId, kind, file }, csrfToken) {
  const form = new FormData();
  form.append('vehicleId', String(vehicleId));
  form.append('kind', kind);
  form.append('file', file, file.name);
  return post('/api/vehicle/bank-account/documents/upload', form, csrfToken, {});
}

/** -> Blob */
export async function fetchPayeeDocument(id) {
  const response = await client.get('/api/vehicle/bank-account/document', { params: { id }, responseType: 'blob' });
  return response.data;
}

const ERROR_MESSAGES = {
  INVALID_REQUEST: 'ข้อมูลบางช่องไม่ถูกต้อง ตรวจสอบอีกครั้ง',
  INCOMPLETE: 'กรอกข้อมูลให้ครบ แนบไฟล์อย่างน้อย 1 ไฟล์ และเซ็นชื่อก่อนส่งคำขอ',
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

/** own: this page's words for some of the codes */
const pageErrorMessage = (error, own) => (
  (error && ({ ...ERROR_MESSAGES, ...own })[error.code]) || 'ระบบไม่พร้อมใช้งาน กรุณาลองใหม่'
);

export const payeeErrorMessage = (error) => pageErrorMessage(error, {
  CONFLICT: 'เจ้าของรถหรือบัญชีนี้เพิ่งถูกแก้ไข กดซิงค์ข้อมูลล่าสุดแล้วตรวจอีกครั้ง',
  NOT_FOUND: 'ไม่พบรถคันนี้หรือบัญชีนี้แล้ว โหลดหน้าใหม่แล้วลองอีกครั้ง',
  PERMISSION_DENIED: 'บัญชีนี้ไม่มีสิทธิ์จัดการข้อมูลผู้รับเงิน'
});

export const approverErrorMessage = (error) => pageErrorMessage(error, {
  INVALID_REQUEST: 'คนที่เลือกย้ายแผนกหรือออกไปแล้ว โหลดหน้าใหม่แล้วเลือกอีกครั้ง',
  PERMISSION_DENIED: 'บัญชีนี้ไม่มีสิทธิ์จัดการสิทธิ์พนักงาน'
});

export const userAccountErrorMessage = (error) => pageErrorMessage(error, {
  CONFLICT: 'ทำรายการไม่ได้ คนนี้อาจถือใบเบิกที่ยังไม่จ่าย เป็น General Manager คนสุดท้าย หรือมีบัญชีอีเมลนี้อยู่แล้ว โหลดหน้าใหม่แล้วตรวจอีกครั้ง',
  NOT_FOUND: 'ไม่พบบัญชีนี้แล้ว โหลดหน้าใหม่แล้วลองอีกครั้ง',
  PERMISSION_DENIED: 'บัญชีนี้ไม่มีสิทธิ์จัดการสิทธิ์พนักงาน'
});

export const accountStaffErrorMessage = (error) => pageErrorMessage(error, {
  CONFLICT: 'ยังมีใบเบิกที่ไม่ได้จ่าย ให้ General Manager เปลี่ยนผู้รับผิดชอบในใบก่อนถอดสิทธิ์ผู้เตรียมจ่าย',
  PERMISSION_DENIED: 'บัญชีนี้ไม่มีสิทธิ์จัดการสิทธิ์พนักงาน'
});
