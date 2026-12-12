import React, { useMemo, useState } from 'react';
import { EXERCISE_BY_ID } from '@/data/exercises';
import { VOLUME_LANDMARKS_CONFIG, buildRirBlock, rirBadgeColors } from '@/lib/fitnessEngine';
import type { ExerciseDefinition, SplitDayPlan } from '@/types';

/**
 * Exercise list with horizontally scrollable multi-week RIR progression cards
 * (docs/design.md §8 FITNESS). One tab per split day; RIR follows the planned 3 → 2 → 1 taper.
 */
export const TrainingBlockCard: React.FC<{ splitDays: SplitDayPlan[] }> = ({ splitDays }) => {
  const [activeDayId, setActiveDayId] = useState(splitDays[0]?.id);
  const activeDay = splitDays.find((d) => d.id === activeDayId) || splitDays[0];

  const exercises = useMemo(
    () =>
      (activeDay?.targetExerciseIds || [])
        .map((id) => EXERCISE_BY_ID[id])
        .filter((e): e is ExerciseDefinition => Boolean(e)),
    [activeDay]
  );

  if (!activeDay) return null;

  return (
    <section aria-label="Training Block" className="space-y-3">
      <h2 className="px-0.5 text-[18px] font-bold tracking-[-0.015em] text-white">Training Block</h2>

      {splitDays.length > 1 && (
        <div role="tablist" aria-label="Split days" className="flex gap-4 overflow-x-auto -mx-4 px-4 border-b border-[var(--border-hairline)]">
          {splitDays.map((day) => {
            const active = day.id === activeDay.id;
            return (
              <button
                key={day.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveDayId(day.id)}
                className={`shrink-0 h-[42px] text-[14px] font-semibold whitespace-nowrap border-b-2 -mb-px cursor-pointer transition-colors ${
                  active ? 'text-white border-white' : 'text-[#7A7A7A] border-transparent hover:text-[#B0B0B0]'
                }`}
              >
                {day.name}
              </button>
            );
          })}
        </div>
      )}

      {exercises.length === 0 ? (
        <p className="px-0.5 text-[14px] text-[#B0B0B0]">No exercises planned for this day.</p>
      ) : (
        <ul className="space-y-4">
          {exercises.map((exDef) => {
            const muscles = [exDef.primaryMuscle, ...exDef.secondaryMuscles].slice(0, 3);
            return (
              <li key={exDef.id} data-testid="training-block-exercise" className="space-y-2.5">
                <div>
                  <div className="text-[15.5px] font-bold text-white">{exDef.name}</div>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {muscles.map((m) => (
                      <span
                        key={m}
                        className="h-7 px-2.5 rounded-full bg-[var(--bg-surface-2)] text-[12px] font-medium text-[#DCDCDC] inline-flex items-center"
                      >
                        {VOLUME_LANDMARKS_CONFIG[m].label}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2.5 overflow-x-auto -mx-4 px-4 scroll-px-4 pb-1 snap-x">
                  {buildRirBlock(exDef).map((week) => {
                    const badge = rirBadgeColors(week.rir);
                    return (
                      <div
                        key={week.week}
                        data-testid="rir-week-card"
                        className="snap-start shrink-0 w-[168px] p-3 rounded-2xl bg-[var(--bg-surface-1)] border border-[var(--border-hairline)] space-y-2"
                      >
                        <div className="text-[13px] font-semibold text-white">Week {week.week}</div>
                        {week.sets.map((set) => (
                          <div key={set.setNumber} className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-full bg-[var(--bg-surface-2)] text-[12px] font-bold text-white tabular-telemetry flex items-center justify-center">
                              {set.setNumber}
                            </span>
                            <span className="flex-1 text-[13.5px] text-[#DCDCDC] tabular-telemetry">
                              {set.repRange[0]}–{set.repRange[1]} reps
                            </span>
                            <span
                              aria-label={`${week.rir} RIR`}
                              className="w-[22px] h-[22px] rounded-full text-[12px] font-bold tabular-telemetry flex items-center justify-center"
                              style={{ backgroundColor: badge.background, color: badge.ink }}
                            >
                              {week.rir}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
