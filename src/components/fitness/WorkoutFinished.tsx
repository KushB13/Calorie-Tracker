import React, { useEffect, useRef, useState } from 'react';
import { Ground } from '@/components/strata/Ground';
import { WorkoutSummary } from '@/components/fitness/WorkoutSummary';
import { scrollToTop } from '@/components/layout/useScreenScroll';
import { getNextSlot, logMealLabel } from '@/lib/nextLayerEngine';
import { useAppStore } from '@/store/useAppStore';
import { formatShortDate, toLocalDateKey } from '@/utils/date';
import type { WorkoutSession } from '@/types';

/** What comes after Finish. The workout is already saved, so leaving here loses nothing. */
export const WorkoutFinished: React.FC<{
  workout: WorkoutSession;
  onLogFood: () => void;
  onDone: () => void;
}> = ({ workout, onLogFood, onDone }) => {
  const unitSystem = useAppStore((s) => s.userDoc!.profile.unitSystem);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const meals = useAppStore((s) => s.dailyLogs[s.selectedDate]?.meals);
  // Coach can finish a workout from its own sheet. The layers wait until that is closed.
  const covered = useAppStore((s) => s.openModalCount > 0);
  const [play, setPlay] = useState(() => !useAppStore.getState().finishedWorkout?.played);
  const waiting = play && covered;
  const heading = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    if (waiting || useAppStore.getState().finishedWorkout?.played !== false) return;
    scrollToTop();
    heading.current?.focus({ preventScroll: true });
    useAppStore.getState().markFinishedPlayed();
  }, [waiting]);

  return (
    // Any tap shows the end at once, and still does what it was meant to
    <section aria-label="Workout summary" className="flex-1 flex flex-col" onPointerDown={() => !waiting && setPlay(false)}>
      <div className="px-5 pt-3">
        <h2
          ref={heading}
          tabIndex={-1}
          className="mf-hero text-[clamp(44px,2.75rem,14.6667*var(--frame-vw))] max-[359px]:text-[clamp(36px,2.25rem,12*var(--frame-vw))] !leading-[1] break-words focus:outline-none"
        >
          {workout.splitDayName}
        </h2>
        <p className="mt-3 text-[1rem] text-ink-dim">
          {workout.date === toLocalDateKey() ? 'Done today' : `Done on ${formatShortDate(workout.date)}`}
        </p>
      </div>
      <div className="pt-2 pb-9">
        {!waiting && <WorkoutSummary workout={workout} unitSystem={unitSystem} play={play} />}
      </div>
      <Ground tone="surface-1" seed={3} last label="Next step">
        <button type="button" onClick={onLogFood} className="w-full min-h-[52px] mf-btn-white text-[1.0625rem] cursor-pointer">
          {selectedDate === toLocalDateKey()
            ? logMealLabel(getNextSlot(meals ?? [], new Date().getHours()))
            : 'Log food'}
        </button>
        <button type="button" onClick={onDone} className="mf-press mf-chip mt-3 w-full min-h-12">
          Done
        </button>
      </Ground>
    </section>
  );
};
