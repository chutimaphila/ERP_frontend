export const AUTH_RETURN_PATH_KEY = 'erp.auth.return-path';

const PROTECTED_PATH_PATTERN = /^\/app(?:\/|$)/;
const MALFORMED_ESCAPE_PATTERN = /%(?![a-f\d]{2})/i;

function containsControlCharacters(value) {
  for (let index = 0; index < value.length; index += 1) {
    const characterCode = value.charCodeAt(index);
    if (characterCode <= 0x1f || characterCode === 0x7f) return true;
  }
  return false;
}

function validSuffix(value, marker) {
  if (typeof value !== 'string' || (value && value[0] !== marker)
    || containsControlCharacters(value) || MALFORMED_ESCAPE_PATTERN.test(value)) {
    return false;
  }
  try {
    const decoded = decodeURIComponent(value);
    return !decoded.includes('\\') && !containsControlCharacters(decoded)
      && !/(?:[a-z][a-z\d+.-]*:)?\/\//i.test(decoded);
  } catch (error) {
    return false;
  }
}

export function validateAuthReturnPath(value) {
  if (typeof value !== 'string' || !value || value[0] !== '/' || value.startsWith('//')
    || value.includes('\\') || containsControlCharacters(value)) {
    return null;
  }

  const suffixIndex = value.search(/[?#]/);
  const pathname = suffixIndex === -1 ? value : value.slice(0, suffixIndex);
  const suffix = suffixIndex === -1 ? '' : value.slice(suffixIndex);
  const hashIndex = suffix.indexOf('#');
  const beforeHash = hashIndex >= 0 ? suffix.slice(0, hashIndex) : suffix;
  const search = beforeHash.startsWith('?') ? beforeHash : '';
  const hash = hashIndex >= 0 ? suffix.slice(hashIndex) : '';
  const pathSegments = pathname.split('/');

  // Path segments are route names, not encoded redirect payloads.
  if (pathname.includes('%') || pathname.includes('//')
    || pathSegments.some((segment) => segment === '.' || segment === '..')
    || !PROTECTED_PATH_PATTERN.test(pathname)
    || (search && !validSuffix(search, '?')) || (hash && !validSuffix(hash, '#'))) {
    return null;
  }

  return `${pathname}${search}${hash}`;
}

export function authReturnPathFromLocation(location) {
  if (!location || typeof location !== 'object') return null;
  const pathname = typeof location.pathname === 'string' ? location.pathname : '';
  const search = typeof location.search === 'string' ? location.search : '';
  const hash = typeof location.hash === 'string' ? location.hash : '';
  return validateAuthReturnPath(`${pathname}${search}${hash}`);
}

export function storeAuthReturnPath(path, storage) {
  const validatedPath = validateAuthReturnPath(path);
  try {
    const targetStorage = storage || window.sessionStorage;
    if (validatedPath) targetStorage.setItem(AUTH_RETURN_PATH_KEY, validatedPath);
    else targetStorage.removeItem(AUTH_RETURN_PATH_KEY);
  } catch (error) {
    // Router state remains available for the current page when storage is blocked.
  }
  return validatedPath;
}

export function consumeAuthReturnPath(storage) {
  try {
    const targetStorage = storage || window.sessionStorage;
    const storedPath = targetStorage.getItem(AUTH_RETURN_PATH_KEY);
    targetStorage.removeItem(AUTH_RETURN_PATH_KEY);
    return validateAuthReturnPath(storedPath);
  } catch (error) {
    return null;
  }
}

export function clearAuthReturnPath(storage) {
  try {
    const targetStorage = storage || window.sessionStorage;
    targetStorage.removeItem(AUTH_RETURN_PATH_KEY);
  } catch (error) {
    // Storage may be unavailable in restricted browser contexts.
  }
}
