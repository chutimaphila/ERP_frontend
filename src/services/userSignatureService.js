import createSafetyApiClient from 'src/utils/safetyApiClient';
import { AUTH_CSRF_HEADER } from 'src/config';

const client = createSafetyApiClient({ withCredentials: true });
const SIGNATURE_ENDPOINT = '/api/user/signature';
const CSRF_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const SIGNATURE_DATA_URI_PATTERN = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/;

function readEnvelope(response) {
  const envelope = response && response.data;
  if (!envelope || envelope.status !== 'success' || !envelope.data
    || typeof envelope.data !== 'object') {
    throw new Error('Signature service returned an invalid response.');
  }
  return envelope.data;
}

function readCsrfToken(csrfToken) {
  if (typeof csrfToken !== 'string' || !CSRF_TOKEN_PATTERN.test(csrfToken)) {
    throw new Error('A verified account session is required for this signature action.');
  }
  return csrfToken;
}

export async function getUserSignature() {
  const response = await client.get(SIGNATURE_ENDPOINT, { withCredentials: true });
  const data = readEnvelope(response);
  if (typeof data.has_signature !== 'boolean'
    || typeof data.signature_name !== 'string'
    || !(data.signature_image === null || typeof data.signature_image === 'string')
    || !(data.mime_type === null || typeof data.mime_type === 'string')
    || !(data.updated_at === null || typeof data.updated_at === 'string')) {
    throw new Error('Signature service returned an invalid response.');
  }

  if (data.has_signature) {
    const match = data.signature_image && data.signature_image.match(SIGNATURE_DATA_URI_PATTERN);
    const expectedMimeType = match && (match[1] === 'png' ? 'image/png' : 'image/jpeg');
    if (!match || data.mime_type !== expectedMimeType) {
      throw new Error('Signature service returned an invalid image.');
    }
  } else if (data.signature_image !== null || data.mime_type !== null) {
    throw new Error('Signature service returned an invalid empty-signature response.');
  }

  return {
    hasSignature: data.has_signature,
    signatureName: data.signature_name,
    signatureImage: data.signature_image,
    mimeType: data.mime_type,
    updatedAt: data.updated_at
  };
}

export async function saveUserSignature(payload, csrfToken) {
  const token = readCsrfToken(csrfToken);
  const requestBody = {
    signature_name: payload && payload.signature_name,
    signature_image: payload && payload.signature_image
  };
  if (typeof requestBody.signature_name !== 'string'
    || typeof requestBody.signature_image !== 'string') {
    throw new Error('A signature name and image are required.');
  }
  const response = await client.put(SIGNATURE_ENDPOINT, requestBody, {
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
      [AUTH_CSRF_HEADER]: token
    }
  });
  const data = readEnvelope(response);
  if (data.saved !== true) throw new Error('Signature service did not confirm the save.');
  return { saved: true };
}

export async function deleteUserSignature(csrfToken) {
  const token = readCsrfToken(csrfToken);
  const response = await client.delete(SIGNATURE_ENDPOINT, {
    withCredentials: true,
    headers: { [AUTH_CSRF_HEADER]: token }
  });
  const data = readEnvelope(response);
  if (data.deleted !== true) throw new Error('Signature service did not confirm the deletion.');
  return { deleted: true };
}
