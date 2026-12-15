import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';

// "จัดการสิทธิ์ผู้ใช้งาน OP": which factories each Operation user may see.
const client = createSafetyApiClient({ withCredentials: true });
const CSRF_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

const text = (value) => (typeof value === 'string' && value !== '' ? value : null);

function readData(response) {
  const envelope = response && response.data;
  if (!envelope || envelope.status !== 'success' || !envelope.data
    || !Array.isArray(envelope.data.users) || !Array.isArray(envelope.data.customers)) {
    throw new Error('OP access service returned an invalid response.');
  }
  return envelope.data;
}

export async function fetchOpAccess() {
  const data = readData(await client.get('/api/op-access/users'));
  return {
    users: data.users.map((user) => ({
      id: Number(user.id),
      email: text(user.email),
      posit: text(user.posit),
      fullname: text(user.fullname),
      customerIds: (user.customer_ids || []).map(Number)
    })),
    customers: data.customers.map((row) => ({
      id: Number(row.id),
      shortName: text(row.short_name),
      fullName: text(row.full_name),
      province: text(row.province)
    }))
  };
}

/** Replace the user's factory access with exactly customerIds. */
export async function saveOpAccess({ userId, customerIds }, csrfToken) {
  if (typeof csrfToken !== 'string' || !CSRF_TOKEN_PATTERN.test(csrfToken)) {
    throw new Error('A verified account session is required for this action.');
  }
  await client.put('/api/op-access/user', { user_id: userId, customer_ids: customerIds }, {
    withCredentials: true,
    headers: { 'Content-Type': 'application/json', [AUTH_CSRF_HEADER]: csrfToken }
  });
}
