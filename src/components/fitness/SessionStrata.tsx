import React from 'react';
import { Crest } from '@/components/strata/Ground';
import { targetForExercise } from '@/lib/plannedWorkout';
import { isTimed } from '@/lib/trainingPlan';
import type { ExerciseDefinition, SplitDayPlan } from '@/types';

/** A planned session drawn like a day of food: one violet layer per exercise, in the order you do them. */
export const SessionStrata: React.FC<{
  exercises: ExerciseDefinition[];
  day?: SplitDayPlan;
}> = ({ exercises, day }) => (
  <ol aria-label="Exercises" className="mt-9">
    {exercises.map((ex, i) => {
      const alt = i % 2 === 1;
      const { sets, reps } = targetForExercise(ex, day);
      return (
        <li
          key={ex.id}
          data-testid="session-exercise"
          className={`relative min-h-[52px] last:pb-4 flex items-center text-on-ink ${alt ? 'bg-strength-alt' : 'bg-strength'}`}
        >
          <Crest tone={alt ? 'strength-alt' : 'strength'} seed={i * 1.7} height={14} />
          <div
            className="mf-settle-in flex-1 min-w-0 px-5 big:pt-4 big:pb-2 big:flex-wrap flex items-center justify-between gap-3 text-[1rem]"
            style={{ '--stagger': `${i * 40}ms` } as React.CSSProperties}
          >
            <span className="font-bold truncate">{ex.name}</span>
            <span className="shrink-0 font-semibold nums">
              {sets} × {reps[0]} to {reps[1]}
              {isTimed(ex.id) ? ' sec' : ''}
            </span>
          </div>
        </li>
      );
    })}
  </ol>
);
