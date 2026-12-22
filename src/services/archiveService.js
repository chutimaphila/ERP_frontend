import { AUTH_CSRF_HEADER } from 'src/config';
import createSafetyApiClient from 'src/utils/safetyApiClient';

// Resigned employees (employee_mt_resign) and deleted vehicles (vehicles_data_bk).
// Backend: ERP_backend/objects/ArchiveEndpoint.php.
const client = createSafetyApiClient({ headers: { 'Content-Type': 'application/json' } });

function rows(response) {
  if (response.data?.status !== 'success' || !Array.isArray(response.data.data)) {
    throw new Error('โหลดข้อมูลประวัติไม่สำเร็จ');
  }
  return response.data.data;
}

export async function fetchArchive(kind) {
  if (!['employees', 'vehicles'].includes(kind)) throw new Error('Unknown archive');
  return rows(await client.get(`/api/archive/${kind}`, { withCredentials: true }));
}

/** Moves one archived row back to the active list. `locator`: CODE (employees) or ID (vehicles). */
export async function restoreArchived(kind, locator, csrfToken) {
  if (!/^[a-f0-9]{64}$/i.test(csrfToken || '')) throw new Error('ไม่สามารถยืนยันสิทธิ์การบันทึกได้');
  const payload = kind === 'vehicles' ? { id: Number(locator) } : { code: String(locator).trim() };
  const route = `/api/archive/${kind === 'vehicles' ? 'vehicle' : 'employee'}-restore`;
  const response = await client.post(route, payload, {
    withCredentials: true,
    headers: { [AUTH_CSRF_HEADER]: csrfToken }
  });
  if (response.data?.status !== 'success') throw new Error('กู้คืนข้อมูลไม่สำเร็จ');
}
