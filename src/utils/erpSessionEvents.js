const listeners = new Set();

export function subscribeToDriverAuthorizationFailure(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function publishDriverAuthorizationFailure(status) {
  if (status !== 401 && status !== 403) return;
  listeners.forEach((listener) => listener(status));
}
