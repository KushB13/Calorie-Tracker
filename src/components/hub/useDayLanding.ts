import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MERGE_AFTER_MS, landingSteps, stepGapMs, type DayFood, type Pour } from '@/lib/landing';
import { MOTION_MS } from '@/lib/motion';
import { useAppStore } from '@/store/useAppStore';
import type { DailyLog } from '@/types';
import { prefersReducedMotion } from '@/utils/a11y';

/**
 * The day as it should be shown. While a sheet covers the screen it stays as it was, and changes
 * once the sheet has slid away, so nobody misses it. Another day shows at once.
 */
export function useShownDay(dateKey: string): DailyLog | undefined {
  const live = () => useAppStore.getState().dailyLogs[dateKey];
  const [shown, setShown] = useState(() => ({ dateKey, day: live() }));
  let current = shown;
  if (shown.dateKey !== dateKey) {
    current = { dateKey, day: live() };
    setShown(current);
  }

  // Listens to the store itself, so opening a sheet doesn't redraw the screen behind it
  useLayoutEffect(() => {
    let timer = 0;
    let covered = useAppStore.getState().openModalCount > 0;
    const show = () => {
      timer = 0;
      const day = useAppStore.getState().dailyLogs[dateKey];
      setShown((s) => (s.dateKey === dateKey && s.day === day ? s : { dateKey, day }));
    };
    if (!covered) show();
    const stop = useAppStore.subscribe((state) => {
      if (state.openModalCount > 0) {
        covered = true;
        window.clearTimeout(timer);
        timer = 0;
        return;
      }
      if (covered) {
        covered = false;
        if (!prefersReducedMotion()) timer = window.setTimeout(show, MOTION_MS.sheetExit);
      }
      if (!timer) show();
    });
    return () => {
      stop();
      window.clearTimeout(timer);
    };
  }, [dateKey]);

  return current.day;
}

interface Landing {
  dateKey: string;
  log: DayFood | undefined;
  pours: Pour[];
  /** The slabs have landed and give way to the meal's own layers */
  merging: boolean;
}

/** Plays a change to the day on its rock face. A change halfway carries on from what is there. */
export function useDayLanding(
  dateKey: string,
  day: DayFood | undefined,
  solidIds: React.RefObject<ReadonlySet<string>>
): Landing {
  const [state, setState] = useState<Landing>({ dateKey, log: day, pours: [], merging: false });
  const latest = useRef(state);
  let current = state;
  if (state.dateKey !== dateKey) {
    current = { dateKey, log: day, pours: [], merging: false };
    setState(current);
  }

  useEffect(() => {
    latest.current = current;
  });

  useLayoutEffect(() => {
    const from = latest.current;
    if (from.dateKey !== dateKey || (from.log === day && from.pours.length === 0)) return;
    const set = (next: Landing) => {
      latest.current = next;
      setState(next);
    };
    if (!day || prefersReducedMotion()) {
      set({ dateKey, log: day, pours: [], merging: false });
      return;
    }
    const steps = landingSteps(from.log, day, solidIds.current);
    const still = new Set([...day.meals, ...day.quickAdds].map((x) => x.id));
    const falling = from.merging ? [] : from.pours.filter((p) => p.ids.every((id) => still.has(id)));
    const gap = stepGapMs(steps.length);
    const timers: number[] = [];
    const play = (i: number) =>
      set({
        dateKey,
        log: steps[i].log,
        pours: [...falling, ...steps.slice(0, i + 1).flatMap((s) => s.pours)],
        merging: false,
      });
    play(0);
    for (let i = 1; i < steps.length; i += 1) timers.push(window.setTimeout(() => play(i), gap * i));
    if (falling.length || steps.some((s) => s.pours.length)) {
      const landed = gap * (steps.length - 1) + MERGE_AFTER_MS;
      timers.push(
        window.setTimeout(() => set({ ...latest.current, merging: true }), landed),
        window.setTimeout(
          () => set({ ...latest.current, pours: [], merging: false }),
          landed + MOTION_MS.ui
        )
      );
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [dateKey, day, solidIds]);

  return current;
}
