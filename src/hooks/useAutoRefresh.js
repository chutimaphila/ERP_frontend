import { useEffect, useRef } from 'react';

const REFRESH_MS = 5 * 60 * 1000;
const RETURN_MS = 60 * 1000; // coming back to the browser tab
const CHECK_MS = 30 * 1000;
// An open Material-UI dialog, menu or dropdown. A closed one that stays mounted is invisible;
// its aria-hidden cannot be trusted, closing another dialog may take it away.
const layerOpen = () => Array.from(document.querySelectorAll('body > [role="presentation"]'))
  .some((layer) => layer.style.visibility !== 'hidden');

/**
 * Calls `refresh` every 5 minutes, and on return to the browser tab, while `enabled`. Waits
 * while a dialog or menu is open. Pass enabled = false while loading or with unsaved edits.
 */
export default function useAutoRefresh(refresh, enabled = true) {
  const latest = useRef(refresh);
  useEffect(() => { latest.current = refresh; });

  useEffect(() => {
    if (!enabled) return undefined;
    let last = Date.now();
    const run = (age) => {
      if (document.hidden || Date.now() - last < age || layerOpen()) return;
      last = Date.now();
      latest.current();
    };
    const timer = setInterval(() => run(REFRESH_MS), CHECK_MS);
    const onReturn = () => run(RETURN_MS);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, [enabled]);
}
