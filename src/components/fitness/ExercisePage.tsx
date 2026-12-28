import React from 'react';
import { Check } from 'lucide-react';
import { MuscleSilhouette } from '@/components/fitness/MuscleSilhouette';
import { Rows } from '@/components/strata/Rows';
import { gearWords, missingGearWords } from '@/data/exercises';
import { targetForExercise } from '@/lib/plannedWorkout';
import type { EquipmentId, ExerciseDefinition, SplitDayPlan } from '@/types';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function setsWords(ex: ExerciseDefinition): string {
  const { sets, reps } = targetForExercise(ex);
  const rest = ex.defaultRestSeconds;
  const wait = rest % 60 === 0 ? `${rest / 60} ${rest === 60 ? 'minute' : 'minutes'}` : `${rest} seconds`;
  return `${sets} sets of ${reps[0]} to ${reps[1]}, ${wait} of rest`;
}

const Fact: React.FC<{ name: string; children: React.ReactNode }> = ({ name, children }) => (
  <div className="py-3">
    <dt className="text-[0.875rem] text-ink-dim">{name}</dt>
    <dd className="mt-0.5 text-[1rem] font-semibold text-ink leading-snug">{children}</dd>
  </div>
);

/** One exercise: what it works, what it needs, how to do it, and where to put it. */
export const ExercisePage: React.FC<{
  exercise: ExerciseDefinition;
  gymEquipment: EquipmentId[];
  /** Words on the main button, when a workout is waiting for it */
  useLabel?: string;
  onUse?: () => void;
  /** The days in their plan. Missing while they swap an exercise. */
  days?: SplitDayPlan[];
  onAddToDay: (day: SplitDayPlan) => void;
}> = ({ exercise, gymEquipment, useLabel, onUse, days, onAddToDay }) => {
  const missing = missingGearWords(exercise, gymEquipment);
  return (
    <div className="space-y-6">
      <ul aria-label="Muscles" className="flex flex-wrap items-end gap-x-5 gap-y-3">
        {[exercise.primaryMuscle, ...exercise.secondaryMuscles].map((muscle, i) => (
          <li key={muscle} className="flex flex-col items-center">
            <MuscleSilhouette muscle={muscle} className={i === 0 ? 'w-[88px] h-[107px]' : 'w-14 h-[68px]'} />
            <span className={`mt-2 first-letter:uppercase ${i === 0 ? 'text-[1rem] font-bold text-ink' : 'text-[0.875rem] text-ink-dim'}`}>
              {muscle}
            </span>
          </li>
        ))}
      </ul>

      {exercise.cues && <p className="text-[1.0625rem] text-ink leading-[1.45]">{exercise.cues}</p>}

      <dl className="divide-y divide-ink/10">
        <Fact name="What you need">
          <span className="inline-block first-letter:uppercase">{gearWords(exercise)}</span>
          {missing && (
            <span className="block mt-0.5 text-[0.9375rem] font-normal text-ink-soft">
              You don’t have {missing} where you train now.
              {days && !exercise.isCustom && ' Your sessions there use something close instead, if there is one.'}
            </span>
          )}
        </Fact>
        <Fact name="A good start">{setsWords(exercise)}</Fact>
      </dl>

      {onUse && (
        <button type="button" onClick={onUse} className="mf-press mf-btn-white w-full min-h-[52px]">
          {useLabel}
        </button>
      )}

      {days && (
        <section aria-label="Add to a day">
          <h3 className="text-[1rem] font-semibold text-ink">Add to a day</h3>
          {days.length === 0 ? (
            <p className="mt-1 text-[0.9375rem] text-ink-dim">You have no plan yet. Change plan on Train makes one.</p>
          ) : (
            <Rows>
              {days.map((day) => {
                const there = day.targetExerciseIds.includes(exercise.id);
                const count = day.targetExerciseIds.length;
                return (
                  <div key={day.id} className="min-h-[64px] py-2.5 flex big:flex-wrap items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block text-[1rem] font-semibold text-ink leading-snug">{day.name}</span>
                      <span className="block mt-0.5 text-[0.875rem] text-ink-dim nums">
                        {typeof day.dayOfWeek === 'number' ? `${WEEKDAYS[day.dayOfWeek]}, ` : ''}
                        {count} {count === 1 ? 'exercise' : 'exercises'}
                      </span>
                    </span>
                    {there ? (
                      <span className="shrink-0 min-h-11 flex items-center gap-1.5 text-[0.9375rem] font-semibold text-ink-soft">
                        <Check className="w-4 h-4 stroke-[2.8]" aria-hidden="true" /> In this day
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAddToDay(day)}
                        aria-label={`Add to ${day.name}`}
                        className="mf-press mf-chip shrink-0"
                      >
                        Add
                      </button>
                    )}
                  </div>
                );
              })}
            </Rows>
          )}
        </section>
      )}
    </div>
  );
};
