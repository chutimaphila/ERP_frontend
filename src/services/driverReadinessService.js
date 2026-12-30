import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';

/**
 * "เช็คความพร้อมคนขับ" (OPERATION CONTROL, 2026-12-30): KPN DRIVER's OP readiness board shown in
 * the ERP. The Backend asks KPN DRIVER for a 12-hour pass for the signed-in Operation user, with
 * only the factories assigned to them, and answers the board's address with the pass inside.
 */
const client = createSafetyApiClient({ withCredentials: true });
const CSRF_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

const names = (value) => (Array.isArray(value) ? value.filter((name) => typeof name === 'string') : []);

export async function fetchReadinessBoard(csrfToken) {
  if (typeof csrfToken !== 'string' || !CSRF_TOKEN_PATTERN.test(csrfToken)) {
    throw new Error('A verified account session is required for this action.');
  }
  const response = await client.post('/api/trip/driver-readiness-pass', {}, {
    withCredentials: true,
    headers: { 'Content-Type': 'application/json', [AUTH_CSRF_HEADER]: csrfToken }
  });
  const envelope = response && response.data;
  const data = envelope && envelope.status === 'success' ? envelope.data : null;
  if (!data || typeof data.url !== 'string' || !/^https:\/\/[^#]+\/opcheck#pass=./.test(data.url)) {
    throw new Error('Driver readiness returned an invalid answer.');
  }
  return {
    url: data.url,
    expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : null,
    factories: names(data.factories),
    unknown: names(data.unknown)
  };
}

/** The Backend error code of a failed call, or null. */
export function readinessErrorCode(error) {
  const code = error && error.response && error.response.data
    && error.response.data.data && error.response.data.data.code;
  return typeof code === 'string' ? code : null;
}
