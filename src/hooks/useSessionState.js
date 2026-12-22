import { useEffect, useState } from 'react';

/**
 * useState that survives remounts within this browser tab (sessionStorage), so a list keeps its
 * search and filters after an add or edit dialog. A stored value of another type is ignored.
 */
export default function useSessionState(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const stored = JSON.parse(window.sessionStorage.getItem(key));
      if (stored === null || typeof stored !== typeof initial) return initial;
      // Filter objects pick up keys added to `initial` later;
      // a null initial (no choice yet) takes the stored object.
      return initial !== null && typeof initial === 'object' ? { ...initial, ...stored } : stored;
    } catch (error) {
      return initial;
    }
  });
  useEffect(() => {
    try {
      window.sessionStorage.setItem(key, JSON.stringify(value));
    } catch (error) { /* storage full or blocked: the list still works, it just forgets */ }
  }, [key, value]);
  return [value, setValue];
}
