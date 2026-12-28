import { useEffect, useState } from 'react';
import { clockKey } from '@/utils/date';

/** The time of day as `HH:MM`. Moves on every minute, and at once when the app is opened again. */
export function useClock(): string {
  const [now, setNow] = useState(() => clockKey());
  useEffect(() => {
    let timer = 0;
    const look = () => {
      setNow(clockKey());
      window.clearTimeout(timer);
      timer = window.setTimeout(look, 60_000 - (Date.now() % 60_000) + 50);
    };
    look();
    // Timers stop while a phone sleeps
    document.addEventListener('visibilitychange', look);
    window.addEventListener('focus', look);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('focus', look);
    };
  }, []);
  return now;
}
