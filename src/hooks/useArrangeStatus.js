import { useCallback, useEffect, useState } from 'react';
import { arrangeStatusErrorMessage, fetchArrangeStatus } from 'src/services/arrangeStatusService';

const REFRESH_MS = 5 * 60 * 1000;

/**
 * The arrange status of a day (no date = today), loaded again every 5 minutes while shown.
 * A failed refresh keeps the last answer of the same day next to the error.
 */
export default function useArrangeStatus(enabled, date = '') {
  const [round, setRound] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const reload = useCallback(() => setRound((value) => value + 1), []);

  useEffect(() => {
    if (!enabled) return undefined;
    const timer = setInterval(reload, REFRESH_MS);
    return () => clearInterval(timer);
  }, [enabled, reload]);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    fetchArrangeStatus(date)
      .then((data) => { if (active) setResult({ date, data }); })
      .catch((err) => { if (active) setError(arrangeStatusErrorMessage(err)); })
      .then(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [enabled, date, round]);

  return {
    data: result && result.date === date ? result.data : null, loading, error, reload
  };
}
