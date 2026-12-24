import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';

// Vehicle Inspection rounds and results (ERP_backend/docs/vehicle-inspection-api.md).
const client = createSafetyApiClient({ withCredentials: true });
const CSRF_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

function readData(response) {
  const envelope = response && response.data;
  if (!envelope || envelope.status !== 'success') {
    throw new Error('Vehicle inspection service returned an invalid response.');
  }
  return envelope.data;
}

// Keeps the backend error code (CONFLICT, NOT_FOUND, ...) and HTTP status for the views.
function toServiceError(error) {
  const response = error && error.response;
  const body = response && response.data;
  const serviceError = new Error((body && body.message) || 'Vehicle inspection request failed.');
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

export const listRounds = () => get('/api/vehicle-inspection/rounds');

export const createRound = ({
  year, roundNumber, month, remarks
}, csrfToken) => post('/api/vehicle-inspection/rounds/create', {
  year, roundNo: roundNumber, month, remarks: remarks || null
}, csrfToken);

export const closeRound = (id, csrfToken) => post('/api/vehicle-inspection/rounds/close', { id }, csrfToken);

export const openRound = (id, csrfToken) => post('/api/vehicle-inspection/rounds/open', { id }, csrfToken);

/** {plans, inspections, images} a round delete would remove. */
export const getRoundDeletePreview = (id) => get('/api/vehicle-inspection/rounds/delete-preview', { id });

/** Hard delete: the round, both plans, appointments, inspections, corrections and image files. */
export const deleteRound = (id, csrfToken) => post('/api/vehicle-inspection/rounds/delete', { id }, csrfToken);

export const listInspections = (roundId) => get('/api/vehicle-inspection/inspections', { roundId });

export const getInspection = (id) => get('/api/vehicle-inspection/inspection', { id });

export const createInspection = (body, csrfToken) => post('/api/vehicle-inspection/inspections/create', body, csrfToken);

export const updateInspection = (body, csrfToken) => post('/api/vehicle-inspection/inspections/update', body, csrfToken);

export const deleteInspection = (id, csrfToken) => post('/api/vehicle-inspection/inspections/delete', { id }, csrfToken);

/**
 * Filtered entries: { roundId } or { dateFrom, dateTo }, optional customerCode, status,
 * firstOnly, findings
 * (failed items, additions, latest correction). Booleans are sent as '1'.
 */
export const searchInspections = ({
  firstOnly, findings, noCustomer, ...filters
}) => get('/api/vehicle-inspection/inspections', {
  ...filters,
  ...(firstOnly ? { firstOnly: '1' } : {}),
  ...(findings ? { findings: '1' } : {}),
  ...(noCustomer ? { noCustomer: '1' } : {})
});

/** Subcontract vehicle registrations; waitingForHr = accepted, not yet received by AdminHR. */
export const listRegistrations = (waitingForHr = false) => get(
  '/api/vehicle-inspection/registrations', waitingForHr ? { waitingForHr: '1' } : {}
);

export const getRegistration = (id) => get('/api/vehicle-inspection/registration', { id });

export const saveRegistration = (body, csrfToken) => post(
  `/api/vehicle-inspection/registrations/${body.id ? 'update' : 'create'}`, body, csrfToken
);

export const deleteRegistration = (id, csrfToken) => post(
  '/api/vehicle-inspection/registrations/delete', { id }, csrfToken
);

/** decision: 'accepted' | 'rejected' */
export const decideRegistration = (id, decision, csrfToken) => post(
  '/api/vehicle-inspection/registrations/decide', { id, decision }, csrfToken
);

export const receiveRegistration = (id, csrfToken) => post(
  '/api/vehicle-inspection/registrations/receive', { id }, csrfToken
);

export const listPlans = () => get('/api/vehicle-inspection/plans');

/** { year, roundNo, month, vehicleGroup: subcontract|company, title }; round reused/created. */
export const createPlan = (body, csrfToken) => post('/api/vehicle-inspection/plans/create', body, csrfToken);

export const deletePlan = (id, csrfToken) => post('/api/vehicle-inspection/plans/delete', { id }, csrfToken);

/** { customerCode: [OP full name] } for the plan form. */
export const getFactoryOperators = () => get('/api/vehicle-inspection/plan/factory-operators');

/** Plan header, appointments (with OPs), X/Y progress per factory and the "outside plan" group. */
export const getPlan = (planId) => get('/api/vehicle-inspection/plan', { planId });

export const createAppointment = (body, csrfToken) => post(
  '/api/vehicle-inspection/plan/appointments/create', body, csrfToken
);

export const updateAppointment = (body, csrfToken) => post(
  '/api/vehicle-inspection/plan/appointments/update', body, csrfToken
);

export const deleteAppointment = (id, csrfToken) => post(
  '/api/vehicle-inspection/plan/appointments/delete', { id }, csrfToken
);

/** Open-round appointments of the caller's factories, plus pendingCount for the menu badge. */
export const getNotices = () => get('/api/vehicle-inspection/notices');

/** {corrections, appointments} for the notification calendar (scoped by the server). */
export const getAgenda = () => get('/api/vehicle-inspection/agenda');

/** { enabled }: whether saving a result sends a notice to Driver Support. */
export const getDriverSupportStatus = () => get('/api/vehicle-inspection/driver-support');

/** Correction notices of the caller's factories (OP): { pendingCount, notices }. */
export const getCorrectionNotices = () => get('/api/vehicle-inspection/correction-notices');

export const acknowledgeCorrectionNotice = (id, csrfToken) => post(
  '/api/vehicle-inspection/correction-notices/acknowledge', { id }, csrfToken
);

/** Sends a notice that did not reach Driver Support again: { deliveryStatus, deliveryError }. */
export const resendCorrectionNotice = (id, csrfToken) => post(
  '/api/vehicle-inspection/correction-notices/resend', { id }, csrfToken
);

export const acknowledgeNotice = (appointmentId, csrfToken) => post(
  '/api/vehicle-inspection/notices/acknowledge', { appointmentId }, csrfToken
);

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ''));
    reader.onerror = () => reject(reader.error || new Error('Could not read the image.'));
    reader.readAsDataURL(blob);
  });
}

/** One compressed JPEG per request, for a FAIL item (itemNo) or an Addition (additionId). */
export async function uploadInspectionImage({
  inspectionId, itemNo = null, additionId = null, blob
}, csrfToken) {
  return post('/api/vehicle-inspection/images/upload', {
    inspectionId, itemNo, additionId, image: await blobToBase64(blob)
  }, csrfToken);
}

export const deleteInspectionImage = (id, csrfToken) => post(
  '/api/vehicle-inspection/images/delete', { id }, csrfToken
);

/** The image bytes, fetched with credentials (the endpoint checks the session). */
export async function fetchInspectionImage(id) {
  try {
    const response = await client.get('/api/vehicle-inspection/image', { params: { id }, responseType: 'blob' });
    return response.data;
  } catch (error) {
    throw error && error.response ? toServiceError(error) : error;
  }
}

/**
 * Workflow state (results keyed by item id, additions, startDate, ...) to the API body.
 * The server derives the status and records the logged-in user, so neither is sent.
 */
export function toInspectionBody(snapshot) {
  const results = snapshot.results || {};
  return {
    formType: snapshot.inspectionFormType,
    mileage: snapshot.mileage === '' || snapshot.mileage === undefined ? null : snapshot.mileage,
    inspectionDate: snapshot.startDate,
    items: Object.keys(results).map((id) => {
      const answer = results[id];
      const note = (answer.description || '').trim();
      // FAIL needs its note; PASS sends one only when given (pass remark or re-check note)
      return answer.result === 'FAIL' || note
        ? { itemNo: Number(id), result: answer.result, description: note }
        : { itemNo: Number(id), result: answer.result };
    }),
    additions: (snapshot.additions || []).map((addition) => ({
      id: Number.isInteger(addition.serverId) ? addition.serverId : null,
      name: addition.name,
      description: addition.description
    })),
    reinspectionDate: snapshot.reinspectionDate || null,
    remarks: snapshot.remarks || null
  };
}
