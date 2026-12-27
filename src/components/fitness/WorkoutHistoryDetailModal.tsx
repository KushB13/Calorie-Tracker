import React, { useState } from 'react';
import { WorkoutSummary } from '@/components/fitness/WorkoutSummary';
import { Crest } from '@/components/strata/Ground';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { formatShortDate } from '@/utils/date';
import { displayWeightValue, weightUnitLabel } from '@/utils/units';
import type { UnitSystem, WorkoutSession } from '@/types';

export interface WorkoutHistoryDetailModalProps {
  workout: WorkoutSession | null;
  unitSystem: UnitSystem;
  onDelete: (workoutId: string) => void;
  onClose: () => void;
}

const SET_TYPE_LABEL: Record<string, string> = {
  working: 'Set',
  warmup: 'Warm',
  drop: 'Drop',
  superset: 'Super',
  myoreps: 'Myo',
  partial: 'Part',
};

export const WorkoutHistoryDetailModal: React.FC<WorkoutHistoryDetailModalProps> = ({
  workout,
  unitSystem,
  onDelete,
  onClose,
}) => {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const unitLbl = weightUnitLabel(unitSystem);
  const isConfirming = Boolean(workout && confirmingId === workout.id);

  const handleClose = () => {
    setConfirmingId(null);
    onClose();
  };

  return (
    <BottomSheetModal
      open={Boolean(workout)}
      onClose={handleClose}
      title={workout ? workout.splitDayName : 'Workout'}
      subtitle={workout ? formatShortDate(workout.date) : undefined}
    >
      {workout && (
        <div className="space-y-6">
          <div className="-mx-5 pb-3">
            <WorkoutSummary workout={workout} unitSystem={unitSystem} />
          </div>

          {workout.notes && (
            <p className="text-[0.9375rem] text-ink-soft leading-[1.45]">{workout.notes}</p>
          )}

          {/* Every exercise is a violet layer, its sets sit in the ground under it */}
          <div className="-mx-5">
            {workout.exercises.map((ex, i) => (
              <section key={ex.id} aria-label={ex.name} className="pb-7">
                <div className={`relative mt-4 px-5 pt-1 pb-3 text-on-ink ${i % 2 ? 'bg-strength-alt' : 'bg-strength'}`}>
                  <Crest tone={i % 2 ? 'strength-alt' : 'strength'} seed={i * 1.7 + 0.6} height={14} />
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-[1.0625rem] font-bold leading-snug">{ex.name}</h3>
                    <span className="text-[0.875rem] font-semibold nums shrink-0">
                      {ex.sets.filter((s) => s.completed).length} of {ex.sets.length} sets
                    </span>
                  </div>
                </div>
                {ex.notes && <p className="px-5 pt-3 text-[0.9375rem] text-ink-soft">{ex.notes}</p>}
                <ol className="px-5 pt-1 divide-y divide-ink/10">
                  {ex.sets.map((s) => (
                    <li
                      key={s.id}
                      className={`min-h-11 flex items-center gap-3 text-[1rem] nums ${
                        s.completed ? 'text-ink' : 'text-ink-faint'
                      }`}
                    >
                      <span className="w-14 shrink-0 whitespace-nowrap text-[0.875rem] text-ink-dim">
                        {SET_TYPE_LABEL[s.setType] ?? 'Set'} {s.setNumber}
                      </span>
                      <span className="flex-1 font-bold">
                        {displayWeightValue(s.weightKg, unitSystem, 1)} {unitLbl} × {s.reps}
                      </span>
                      <span className="text-[0.875rem] text-ink-dim">
                        {typeof s.rir === 'number' ? `${s.rir} reps left` : ''}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>

          {isConfirming ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmingId(null)}
                className="mf-press mf-chip flex-1 min-h-12"
              >
                Keep it
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(workout.id);
                  handleClose();
                }}
                className="mf-press mf-btn-white flex-1 min-h-12"
              >
                Yes, delete
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingId(workout.id)}
              className="mf-press mf-chip w-full min-h-12"
            >
              Delete workout
            </button>
          )}
        </div>
      )}
    </BottomSheetModal>
  );
};
