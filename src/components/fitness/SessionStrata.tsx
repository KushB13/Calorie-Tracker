import React from 'react';
import { Crest } from '@/components/strata/Ground';
import { PLANNED_SETS_PER_EXERCISE } from '@/lib/fitnessEngine';
import type { ExerciseDefinition } from '@/types';

/** A planned session drawn like a day of food: one violet layer per exercise, in the order you do them. */
export const SessionStrata: React.FC<{ exercises: ExerciseDefinition[] }> = ({ exercises }) => (
  <ol aria-label="Exercises" className="mt-9">
    {exercises.map((ex, i) => {
      const alt = i % 2 === 1;
      return (
        <li
          key={ex.id}
          data-testid="session-exercise"
          className={`relative min-h-[52px] last:pb-4 flex items-center text-on-ink ${alt ? 'bg-strength-alt' : 'bg-strength'}`}
        >
          <Crest tone={alt ? 'strength-alt' : 'strength'} seed={i * 1.7} height={14} />
          <div
            className="mf-card-enter flex-1 min-w-0 px-5 flex items-center justify-between gap-3 text-[16px]"
            style={{ '--stagger': `${i * 40}ms` } as React.CSSProperties}
          >
            <span className="font-bold truncate">{ex.name}</span>
            <span className="shrink-0 font-semibold nums">
              {PLANNED_SETS_PER_EXERCISE} × {ex.defaultRepRange[0]} to {ex.defaultRepRange[1]}
            </span>
          </div>
        </li>
      );
    })}
  </ol>
);
