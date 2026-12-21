import React, { useState } from 'react';
import { Award, Calendar, Clock, Dumbbell, Trash2 } from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { rirBadgeColors } from '@/lib/fitnessEngine';
import { formatShortDate } from '@/utils/date';
import { displayWeightValue, formatVolume, weightUnitLabel } from '@/utils/units';
import type { UnitSystem, WorkoutSession } from '@/types';

export interface WorkoutHistoryDetailModalProps {
  workout: WorkoutSession | null;
  unitSystem: UnitSystem;
  onDelete: (workoutId: string) => void;
  onClose: () => void;
}

const SET_TYPE_LABEL: Record<string, string> = {
  working: 'W',
  warmup: 'WU',
  drop: 'D',
  superset: 'SS',
  myoreps: 'MYO',
  partial: 'P',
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
      title={workout ? workout.splitDayName : 'Workout Detail'}
      subtitle={workout ? `${formatShortDate(workout.date)} • ${workout.durationMinutes} min` : undefined}
    >
      {workout && (
        <div className="space-y-4">
          {/* Session Telemetry Summary */}
          <div className="grid grid-cols-3 gap-2 tabular-telemetry text-center">
            <div className="p-2.5 rounded-xl bg-[#222222] border border-[#2A2A2A]">
              <div className="text-[12px] text-[#B0B0B0] inline-flex items-center gap-1">
                <Dumbbell className="w-3 h-3" aria-hidden="true" />
                <span>Volume</span>
              </div>
              <div className="text-[14px] font-bold text-white mt-0.5">
                {formatVolume(workout.totalVolumeKg, unitSystem)}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#222222] border border-[#2A2A2A]">
              <div className="text-[12px] text-[#B0B0B0] inline-flex items-center gap-1">
                <Calendar className="w-3 h-3" aria-hidden="true" />
                <span>Hard Sets</span>
              </div>
              <div className="text-[14px] font-bold text-[#A882F6] mt-0.5">
                {workout.hardSetsCount}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#222222] border border-[#2A2A2A]">
              <div className="text-[12px] text-[#B0B0B0] inline-flex items-center gap-1">
                <Clock className="w-3 h-3" aria-hidden="true" />
                <span>Duration</span>
              </div>
              <div className="text-[14px] font-bold text-white mt-0.5">
                {workout.durationMinutes}m
              </div>
            </div>
          </div>

          {/* PR Badges */}
          {workout.prsHit.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {workout.prsHit.map((pr, idx) => (
                <span
                  key={`${pr.exerciseId}_${idx}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F8D053]/15 border border-[#F8D053]/35 text-[#F8D053] text-[12px] font-semibold tabular-telemetry"
                >
                  <Award className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {pr.exerciseName}: {pr.label}
                  </span>
                </span>
              ))}
            </div>
          )}

          {/* Session Notes */}
          {workout.notes && (
            <div className="p-3 rounded-xl bg-[#222222] border border-[#2A2A2A] text-[13px] text-[#DCDCDC]">
              {workout.notes}
            </div>
          )}

          {/* Exercise Breakdown */}
          <div className="space-y-3">
            {workout.exercises.map((ex) => (
              <div
                key={ex.id}
                className="p-3.5 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[15px] font-semibold text-white">{ex.name}</div>
                    <div className="text-[12px] text-[#B0B0B0] capitalize">
                      {ex.primaryMuscle} • Target {ex.targetRepRange[0]}–{ex.targetRepRange[1]} reps
                    </div>
                  </div>
                  <span className="text-[12px] tabular-telemetry text-[#B0B0B0]">
                    {ex.sets.filter((s) => s.completed).length}/{ex.sets.length} done
                  </span>
                </div>

                {ex.notes && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-[#181818] border border-[#2A2A2A] text-[12px] text-[#DCDCDC]">
                    Note: {ex.notes}
                  </div>
                )}

                <div className="space-y-1.5">
                  {ex.sets.map((s) => {
                    const rirVal = typeof s.rir === 'number' ? s.rir : 2;
                    const badge = rirBadgeColors(rirVal);
                    return (
                      <div
                        key={s.id}
                        className={`px-2.5 py-1.5 rounded-lg bg-[#181818] border border-[#2A2A2A] flex items-center justify-between gap-2 text-[13px] tabular-telemetry ${
                          s.completed ? 'text-white' : 'text-[#8E8E8E]'
                        }`}
                      >
                        <span className="font-semibold text-[#B0B0B0] w-14 shrink-0 whitespace-nowrap">
                          {SET_TYPE_LABEL[s.setType] || 'W'} {s.setNumber}
                        </span>
                        <span className="flex-1 font-semibold">
                          {displayWeightValue(s.weightKg, unitSystem, 1)} {unitLbl} × {s.reps}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full text-[12px] font-bold"
                          style={{ backgroundColor: badge.background, color: badge.ink }}
                        >
                          {rirVal} RIR
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Delete Workout with Two-Step Confirmation */}
          <div className="pt-2 border-t border-[#2A2A2A]">
            {isConfirming ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmingId(null)}
                  className="flex-1 min-h-[40px] px-4 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-[13px] font-semibold text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(workout.id);
                    handleClose();
                  }}
                  className="flex-1 min-h-[40px] px-4 rounded-full bg-white hover:opacity-90 text-[13px] font-semibold text-[#121212] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Confirm Delete</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingId(workout.id)}
                className="w-full min-h-[40px] px-4 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-[13px] font-semibold text-[#DCDCDC] hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Workout</span>
              </button>
            )}
          </div>
        </div>
      )}
    </BottomSheetModal>
  );
};
