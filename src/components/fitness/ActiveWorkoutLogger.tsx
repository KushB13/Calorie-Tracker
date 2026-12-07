import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Award,
  Bot,
  Calculator,
  Check,
  Flame,
  Plus,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import { PlateCalculatorModal } from '@/components/fitness/PlateCalculatorModal';
import {
  computeProgressiveOverload,
  computeWorkoutMetrics,
  detectSessionPRs,
  generateSmartWarmupSets,
} from '@/lib/fitnessEngine';
import {
  displayWeightValue,
  formatVolume,
  parseWeightInputToKg,
  weightUnitLabel,
} from '@/utils/units';
import type { LoggedExercise, SetType, WorkoutSession, WorkoutSet } from '@/types';

export interface ActiveWorkoutLoggerProps {
  session: WorkoutSession;
  onOpenExercisePicker: (swapExerciseId?: string) => void;
  onOpenCoachBot: () => void;
}

const SET_TYPES: { id: SetType; short: string; color: string }[] = [
  { id: 'working', short: 'W', color: '#A882F6' },
  { id: 'warmup', short: 'WU', color: '#9E9E9E' },
  { id: 'drop', short: 'D', color: '#F8D053' },
  { id: 'superset', short: 'SS', color: '#5B9DF9' },
  { id: 'myoreps', short: 'MYO', color: '#50B87F' },
  { id: 'partial', short: 'P', color: '#F5805B' },
];

export const ActiveWorkoutLogger: React.FC<ActiveWorkoutLoggerProps> = ({
  session,
  onOpenExercisePicker,
  onOpenCoachBot,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const workouts = useAppStore((s) => s.workouts);
  const updateActiveWorkout = useAppStore((s) => s.updateActiveWorkout);
  const finishActiveWorkout = useAppStore((s) => s.finishActiveWorkout);
  const discardActiveWorkout = useAppStore((s) => s.discardActiveWorkout);
  const startRestTimer = useAppStore((s) => s.startRestTimer);

  const [plateCalcWeight, setPlateCalcWeight] = useState<number | null>(null);
  const unitSystem = userDoc.profile.unitSystem;
  const unitLbl = weightUnitLabel(unitSystem);

  const historicalWorkouts = useMemo(() => Object.values(workouts), [workouts]);

  const livePrs = useMemo(
    () => detectSessionPRs(session, historicalWorkouts, unitSystem),
    [session, historicalWorkouts, unitSystem]
  );

  // Lookup Previous Best string per exerciseId
  const getPreviousBest = (exerciseId: string): string => {
    let bestStr = '—';
    let bestVol = 0;
    for (const w of historicalWorkouts) {
      for (const ex of w.exercises) {
        if (ex.exerciseId !== exerciseId) continue;
        for (const s of ex.sets) {
          if (!s.completed || s.setType === 'warmup') continue;
          const vol = s.weightKg * s.reps;
          if (vol > bestVol) {
            bestVol = vol;
            bestStr = `${displayWeightValue(s.weightKg, unitSystem, 1)}${unitLbl}×${s.reps}`;
          }
        }
      }
    }
    return bestStr;
  };

  const commitExerciseMutation = (
    updater: (exercises: LoggedExercise[]) => LoggedExercise[]
  ) => {
    updateActiveWorkout((cur) => {
      const nextExercises = updater(cur.exercises);
      const { totalVolumeKg, hardSetsCount } = computeWorkoutMetrics(nextExercises);
      const draft: WorkoutSession = {
        ...cur,
        exercises: nextExercises,
        totalVolumeKg,
        hardSetsCount,
      };
      draft.prsHit = detectSessionPRs(draft, historicalWorkouts, unitSystem);
      return draft;
    });
  };

  const updateSet = (
    exId: string,
    setId: string,
    patch: Partial<WorkoutSet>,
    triggerRestSec?: number
  ) => {
    commitExerciseMutation((exs) =>
      exs.map((ex) => {
        if (ex.id !== exId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
        };
      })
    );
    if (triggerRestSec && triggerRestSec > 0) {
      startRestTimer(triggerRestSec);
    }
  };

  const addSet = (exId: string) => {
    commitExerciseMutation((exs) =>
      exs.map((ex) => {
        if (ex.id !== exId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        const nextSet: WorkoutSet = {
          id: `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          setNumber: ex.sets.length + 1,
          weightKg: last?.weightKg ?? 40,
          reps: last?.reps ?? ex.targetRepRange[0],
          rir: last?.rir ?? 2,
          setType: 'working',
          completed: false,
        };
        return { ...ex, sets: [...ex.sets, nextSet] };
      })
    );
  };

  const addSmartWarmups = (exId: string) => {
    commitExerciseMutation((exs) =>
      exs.map((ex) => {
        if (ex.id !== exId) return ex;
        const firstWorking = ex.sets.find((s) => s.setType === 'working') || ex.sets[0];
        const warmups = generateSmartWarmupSets(firstWorking?.weightKg || 60);
        const merged = [...warmups, ...ex.sets.filter((s) => s.setType !== 'warmup')].map(
          (s, idx) => ({ ...s, setNumber: idx + 1 })
        );
        return { ...ex, sets: merged };
      })
    );
  };

  const cycleSetType = (current: SetType): SetType => {
    const order: SetType[] = ['working', 'warmup', 'drop', 'superset', 'myoreps', 'partial'];
    return order[(order.indexOf(current) + 1) % order.length];
  };

  const removeExercise = (exId: string) => {
    commitExerciseMutation((exs) => exs.filter((e) => e.id !== exId));
  };

  return (
    <div className="space-y-4">
      {/* Live Session Header Banner */}
      <TelemetryCard
        className="border-[#A882F6]/45"
        microLabel="ACTIVE WORKOUT SESSION"
        title={session.splitDayName}
        rightSlot={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenCoachBot}
              className="h-9 px-2.5 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#3C3C3C] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5 text-[#A882F6]" />
              <span>Coach</span>
            </button>
            <button
              type="button"
              onClick={() => finishActiveWorkout()}
              className="h-9 px-3.5 mf-btn-white text-[12px] cursor-pointer"
            >
              Finish
            </button>
            <button
              type="button"
              onClick={discardActiveWorkout}
              aria-label="Discard session"
              className="h-9 w-9 rounded-full bg-[#242424] hover:bg-[#2B2B2B] flex items-center justify-center text-[#9E9E9E] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-4 text-[12px] font-mono-telemetry">
          <div>
            <span className="text-[#7A7A7A]">VOLUME </span>
            <span className="text-white font-semibold">
              {formatVolume(session.totalVolumeKg, unitSystem)}
            </span>
          </div>
          <div>
            <span className="text-[#7A7A7A]">HARD SETS </span>
            <span className="text-[#A882F6] font-semibold">{session.hardSetsCount}</span>
          </div>
          {livePrs.length > 0 && (
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F8D053]/15 border border-[#F8D053]/35 text-[#F8D053]">
              <Award className="w-3.5 h-3.5" />
              <span>{livePrs.length} Live PR!</span>
            </div>
          )}
        </div>
      </TelemetryCard>

      {/* Exercise Cards */}
      {session.exercises.map((ex) => {
        const prevBest = getPreviousBest(ex.exerciseId);
        const exPr = livePrs.find((p) => p.exerciseId === ex.exerciseId);
        const overload = computeProgressiveOverload(ex, unitSystem);

        return (
          <TelemetryCard key={ex.id} padding="sm">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-[15px] font-semibold text-white">{ex.name}</h4>
                  {exPr && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F8D053]/15 border border-[#F8D053]/40 text-[#F8D053] text-[10px] font-mono-telemetry">
                      <Award className="w-3 h-3" />
                      {exPr.label}
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-mono-telemetry text-[#9E9E9E] mt-0.5">
                  Target {ex.targetRepRange[0]}–{ex.targetRepRange[1]} reps • Prev Best: {prevBest}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => addSmartWarmups(ex.id)}
                  title="Generate smart warm-up ramp"
                  className="px-2 py-1 rounded-lg bg-[#242424] hover:bg-[#2B2B2B] border border-[#333333] text-[11px] text-[#F8D053] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Flame className="w-3 h-3" />
                  Warm-Up
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPlateCalcWeight(
                      displayWeightValue(ex.sets[ex.sets.length - 1]?.weightKg || 60, unitSystem, 1)
                    )
                  }
                  title="Barbell plate calculator"
                  className="p-1.5 rounded-lg bg-[#242424] hover:bg-[#2B2B2B] border border-[#333333] text-[#5B9DF9] cursor-pointer"
                >
                  <Calculator className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenExercisePicker(ex.exerciseId)}
                  title="Swap exercise"
                  className="px-2 py-1 rounded-lg bg-[#242424] hover:bg-[#2B2B2B] border border-[#333333] text-[11px] text-[#A882F6] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowRightLeft className="w-3 h-3" />
                  Swap
                </button>
                <button
                  type="button"
                  onClick={() => removeExercise(ex.id)}
                  aria-label="Remove exercise"
                  className="p-1.5 rounded-lg bg-[#242424] hover:bg-[#2B2B2B] text-[#7A7A7A] hover:text-white cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Set Table Header */}
            <div className="grid grid-cols-[42px_minmax(0,1fr)_minmax(0,1fr)_50px_36px] gap-1.5 px-1 pb-1.5 text-[10px] font-mono-telemetry uppercase text-[#7A7A7A]">
              <span>TAG</span>
              <span className="truncate">WT ({unitLbl.toUpperCase()})</span>
              <span>REPS</span>
              <span className="text-center">RIR</span>
              <span className="text-center">OK</span>
            </div>

            <div className="space-y-1.5">
              {ex.sets.map((s) => {
                const tagMeta = SET_TYPES.find((t) => t.id === s.setType) || SET_TYPES[0];
                const dispWeight = displayWeightValue(s.weightKg, unitSystem, 1);

                return (
                  <div
                    key={s.id}
                    className={`grid grid-cols-[42px_minmax(0,1fr)_minmax(0,1fr)_50px_36px] gap-1.5 items-center p-1 rounded-xl border transition-colors ${
                      s.completed
                        ? 'bg-[#50B87F]/12 border-[#50B87F]/35'
                        : 'bg-[#242424] border-[#303030]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => updateSet(ex.id, s.id, { setType: cycleSetType(s.setType) })}
                      title="Tap to cycle set tag (Working / Warmup / Drop / Superset / Myoreps / Partial)"
                      className="h-8 w-full min-w-0 rounded-lg bg-[#1A1A1A] border border-[#303030] font-mono-telemetry text-[10px] font-bold cursor-pointer"
                      style={{ color: tagMeta.color }}
                    >
                      {tagMeta.short}
                    </button>

                    <input
                      type="number"
                      inputMode="decimal"
                      step={unitSystem === 'imperial' ? 2.5 : 1.25}
                      value={dispWeight}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v)) {
                          updateSet(ex.id, s.id, {
                            weightKg: Math.round(parseWeightInputToKg(v, unitSystem) * 100) / 100,
                          });
                        }
                      }}
                      className="h-8 w-full min-w-0 px-1.5 rounded-lg bg-[#1A1A1A] border border-[#303030] font-mono-telemetry text-[13px] text-center text-white"
                    />

                    <input
                      type="number"
                      inputMode="numeric"
                      value={s.reps}
                      onChange={(e) => {
                        const v = parseInt(e.target.value, 10);
                        updateSet(ex.id, s.id, { reps: Number.isNaN(v) ? 0 : Math.max(0, v) });
                      }}
                      className="h-8 w-full min-w-0 px-1.5 rounded-lg bg-[#1A1A1A] border border-[#303030] font-mono-telemetry text-[13px] text-center text-white"
                    />

                    <input
                      type="number"
                      inputMode="decimal"
                      step={0.5}
                      min={0}
                      max={5}
                      value={s.rir ?? 2}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        updateSet(ex.id, s.id, { rir: Number.isNaN(v) ? 2 : v });
                      }}
                      className="h-8 w-full min-w-0 px-1 rounded-lg bg-[#1A1A1A] border border-[#303030] font-mono-telemetry text-[12px] text-center text-[#B3B3B3]"
                    />

                    <button
                      type="button"
                      onClick={() => {
                        const nextDone = !s.completed;
                        updateSet(
                          ex.id,
                          s.id,
                          { completed: nextDone, completedAt: nextDone ? Date.now() : undefined },
                          nextDone && s.setType !== 'warmup' ? ex.restSeconds : undefined
                        );
                      }}
                      aria-label={`Complete set ${s.setNumber}`}
                      className={`h-8 w-8 mx-auto rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                        s.completed
                          ? 'bg-[#50B87F] text-[#121212]'
                          : 'bg-[#1A1A1A] border border-[#383838] text-[#7A7A7A] hover:text-white'
                      }`}
                    >
                      <Check className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Footer: Add Set + Rest Timer + Coach Overload Hint */}
            <div className="mt-3 pt-2.5 border-t border-[#2E2E2E] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => addSet(ex.id)}
                  className="px-2.5 py-1 rounded-lg bg-[#242424] hover:bg-[#2B2B2B] text-[12px] text-[#5B9DF9] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Set
                </button>
                <button
                  type="button"
                  onClick={() => startRestTimer(ex.restSeconds)}
                  className="px-2.5 py-1 rounded-lg bg-[#242424] hover:bg-[#2B2B2B] text-[11px] font-mono-telemetry text-[#9E9E9E] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Timer className="w-3 h-3 text-[#A882F6]" /> {ex.restSeconds}s Rest
                </button>
              </div>
              {overload.action === 'increase_load' && (
                <span className="text-[11px] text-[#50B87F] font-mono-telemetry">
                  Coach: Ready to add load next session
                </span>
              )}
            </div>
          </TelemetryCard>
        );
      })}

      {/* Add Exercise CTA */}
      <button
        type="button"
        onClick={() => onOpenExercisePicker()}
        className="w-full h-11 rounded-2xl bg-[#242424] hover:bg-[#2B2B2B] border border-dashed border-[#3E3E3E] text-white text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors"
      >
        <Plus className="w-4 h-4 text-[#A882F6]" />
        <span>Add Exercise from Library (126+)</span>
      </button>

      <PlateCalculatorModal
        open={plateCalcWeight !== null}
        onClose={() => setPlateCalcWeight(null)}
        initialWeightDisplay={plateCalcWeight ?? 135}
        unitSystem={unitSystem}
      />
    </div>
  );
};
