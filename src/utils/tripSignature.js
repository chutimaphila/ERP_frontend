/**
 * Signatures on the trip pages (2026-12-30, DRV-01/02/03). KPN DRIVER keeps them; the Backend
 * passes { name, at, url }: url is a 5-minute link to KPN DRIVER itself, opened by the browser.
 */
export function signatureOf(value) {
  if (!value || typeof value !== 'object') return null;
  const { url } = value;
  if (typeof url !== 'string' || !url.startsWith('https://')) return null;
  return {
    name: typeof value.name === 'string' && value.name !== '' ? value.name : null,
    at: typeof value.at === 'string' && value.at !== '' ? value.at : null,
    url
  };
}

/**
 * OP's signature ({ image, name } from RequestSignature) → the body fields the Backend asks for.
 * Throws when there is none: OP confirming for a driver always signs.
 */
export function signatureFields(signature) {
  const image = signature && typeof signature.image === 'string' ? signature.image : '';
  const name = signature && typeof signature.name === 'string' ? signature.name.trim() : '';
  if (image === '' || name === '') {
    throw new Error('A signature is required.');
  }
  return { signature: image, signatureName: name };
}
