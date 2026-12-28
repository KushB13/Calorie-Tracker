import { useEffect, useState } from 'react';
import { toLocalDateKey } from '@/utils/date';

/** Today's date, which moves on by itself at midnight and when the app is opened again. */
export function useTodayKey(): string {
  const [today, setToday] = useState(() => toLocalDateKey());
  useEffect(() => {
    let timer = 0;
    const look = () => {
      setToday(toLocalDateKey());
      window.clearTimeout(timer);
      const midnight = new Date();
      midnight.setHours(24, 0, 1, 0);
      timer = window.setTimeout(look, midnight.getTime() - Date.now());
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
  return today;
}
