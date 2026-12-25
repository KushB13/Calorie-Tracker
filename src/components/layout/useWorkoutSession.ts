import { useEffect, useMemo, useState } from 'react';
import { playRestOver, readySound, releaseSound } from '@/lib/restAlert';
import { useAppStore } from '@/store/useAppStore';

const OVER_SHOWN_MS = 4000;
/** Later than this and the person is already back in the app, so only show it. */
const STILL_NEWS_MS = 3000;

/** Runs the rest timer and gives its end one clear beat. */
export function useRestTimer() {
  const running = useAppStore((s) => s.restTimerRunning);
  const seconds = useAppStore((s) => s.restTimerSeconds);
  const total = useAppStore((s) => s.restTimerTarget);
  const endsAt = useAppStore((s) => s.restTimerEndsAt);
  const overAt = useAppStore((s) => s.restTimerOverAt);
  const tick = useAppStore((s) => s.tickRestTimer);
  const stop = useAppStore((s) => s.stopRestTimer);
  const [returns, setReturns] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(tick, 200);
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      tick();
      setReturns((n) => n + 1);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [running, tick]);

  useEffect(() => {
    if (overAt === null) return;
    if (Date.now() - overAt < STILL_NEWS_MS) playRestOver();
    const id = window.setTimeout(stop, OVER_SHOWN_MS);
    return () => window.clearTimeout(id);
  }, [overAt, stop]);

  // The bar is one unbroken animation. It starts part-way in, and again when the time changes or
  // the app comes back, because a sleeping phone can pause it.
  const drain = useMemo(
    () => ({
      key: `${endsAt}-${total}-${returns}`,
      animationDuration: `${total}s`,
      animationDelay: `${(endsAt ?? 0) - Date.now() - total * 1000}ms`,
    }),
    [endsAt, total, returns]
  );

  return { running, seconds, total, over: overAt !== null, drain };
}

/** Keeps the screen on during a workout, and the sound ready for any rest. Both are let go after. */
export function useWorkoutSession() {
  const active = useAppStore((s) => s.activeWorkout !== null);
  // Coach can start a rest with no workout open
  const needsSound = useAppStore(
    (s) => s.activeWorkout !== null || s.restTimerRunning || s.restTimerOverAt !== null
  );

  useEffect(() => {
    if (!needsSound) return;
    readySound();
    document.addEventListener('click', readySound, true);
    return () => {
      document.removeEventListener('click', readySound, true);
      releaseSound();
    };
  }, [needsSound]);

  useEffect(() => {
    if (!active) return;
    let ended = false;
    let lock: WakeLockSentinel | null = null;
    // The browser lets go whenever the app is hidden, so ask again on return
    const keepAwake = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock?.request('screen');
        if (ended) void next?.release();
        else lock = next ?? null;
      } catch {
        // Not allowed, for example to save battery
      }
    };
    void keepAwake();
    document.addEventListener('visibilitychange', keepAwake);
    return () => {
      ended = true;
      void lock?.release();
      document.removeEventListener('visibilitychange', keepAwake);
    };
  }, [active]);
}
