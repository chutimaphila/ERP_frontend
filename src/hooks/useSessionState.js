import { useCallback, useState } from 'react';

// Memory on purpose, not sessionStorage: a browser refresh must start with clean filters.
const kept = new Map();

/** The next person to sign in on this machine must not find these filters. */
export const forgetSessionState = () => kept.clear();

/**
 * useState that a page finds again when the user comes back to it, for searches and filters.
 * Only what was set is kept, so an untouched default (e.g. today) is worked out again.
 */
export default function useSessionState(key, initial) {
  const [value, setValue] = useState(() => {
    if (kept.has(key)) return kept.get(key);
    return typeof initial === 'function' ? initial() : initial;
  });
  const change = useCallback((next) => setValue((current) => {
    const chosen = typeof next === 'function' ? next(current) : next;
    kept.set(key, chosen);
    return chosen;
  }), [key]);
  return [value, change];
}
