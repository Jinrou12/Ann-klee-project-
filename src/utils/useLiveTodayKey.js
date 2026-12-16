import { useState, useEffect } from 'react';
import { getLocalIsoDateKey } from './khmerCalendar';

/**
 * React hook returning today's local calendar key ('YYYY-MM-DD').
 * Automatically refreshes when the clock crosses midnight or when the tab regains focus,
 * so live Khmer Lunar + Solar auto-dates always stay synced to the exact current day.
 */
export function useLiveTodayKey() {
  const [todayKey, setTodayKey] = useState(() => getLocalIsoDateKey(new Date()));

  useEffect(() => {
    const sync = () => {
      const next = getLocalIsoDateKey(new Date());
      setTodayKey((prev) => (prev === next ? prev : next));
    };
    const timer = setInterval(sync, 60000);
    const onVis = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        sync();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVis);
    }
    return () => {
      clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVis);
      }
    };
  }, []);

  return todayKey;
}
