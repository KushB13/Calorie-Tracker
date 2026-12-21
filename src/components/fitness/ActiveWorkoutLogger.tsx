import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Award,
  Calculator,
  Check,
  Flame,
  Info,
  Layers,
  Plus,
  Target,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { ClearableNumberInput } from '@/components/ui/ClearableNumberInput';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import { PlateCalculatorModal } from '@/components/fitness/PlateCalculatorModal';
import {
  computeProgressiveOverload,
  computeWorkoutMetrics,
  cycleRirValue,
  detectSessionPRs,
  formatElapsedSessionTime,
  formatPreviousSetLabel,
  getPreviousExerciseSets,
  getTechniqueMeta,
  mergeSmartWarmupSets,
  resolveExerciseById,
  rirBadgeColors,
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
}

const SET_TYPES: { id: SetType; short: string; color: string }[] = [
  { id: 'working', short: 'W', color: '#A882F6' },
  { id: 'warmup', short: 'WU', color: '#9E9E9E' },
  { id: 'drop', short: 'D', color: '#F8D053' },
  { id: 'superset', short: 'SS', color: '#5B9DF9' },
  { id: 'myoreps', short: 'MYO', color: '#50B87F' },
  { id: 'partial', short: 'P', color: '#F5805B' },
];

type GroupPreset = {
  id: string;
  label: string;
  setType: SetType;
  supersetGroup?: string;
};

const GROUP_PRESETS: GroupPreset[] = [
  { id: 'standard', label: 'Standard', setType: 'working' },
  { id: 'ss_a', label: 'Superset A', setType: 'superset', supersetGroup: 'A' },
  { id: 'ss_b', label: 'Superset B', setType: 'superset', supersetGroup: 'B' },
  { id: 'myoreps', label: 'Myoreps', setType: 'myoreps' },
  { id: 'partial', label: 'Partials', setType: 'partial' },
];

function getExerciseMonogram(name: string): string {
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0] || 'EX').slice(0, 2).toUpperCase();
}

export const ActiveWorkoutLogger: React.FC<ActiveWorkoutLoggerProps> = ({
  session,
  onOpenExercisePicker,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const workouts = useAppStore((s) => s.workouts);
  const customExercises = useAppStore((s) => s.customExercises);
  const updateActiveWorkout = useAppStore((s) => s.updateActiveWorkout);
  const finishActiveWorkout = useAppStore((s) => s.finishActiveWorkout);
  const discardActiveWorkout = useAppStore((s) => s.discardActiveWorkout);
  const startRestTimer = useAppStore((s) => s.startRestTimer);

  const [plateCalcWeight, setPlateCalcWeight] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [focusedExerciseId, setFocusedExerciseId] = useState<string | null>(
    session.exercises[0]?.id ?? null
  );
  const [openInfoId, setOpenInfoId] = useState<string | null>(null);
  const [openTargetsId, setOpenTargetsId] = useState<string | null>(null);
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmRemoveExId, setConfirmRemoveExId] = useState<string | null>(null);

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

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
      if (w.id === session.id) continue;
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
    let completedSuperset = false;
    commitExerciseMutation((exs) =>
      exs.map((ex) => {
        if (ex.id !== exId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => {
            if (s.id !== setId) return s;
            const next = { ...s, ...patch };
            if (next.setType === 'superset') completedSuperset = true;
            return next;
          }),
        };
      })
    );
    if (triggerRestSec && triggerRestSec > 0 && !completedSuperset) {
      startRestTimer(triggerRestSec);
    }
  };

  const updateExerciseNotes = (exId: string, notes: string) => {
    commitExerciseMutation((exs) =>
      exs.map((ex) => (ex.id === exId ? { ...ex, notes } : ex))
    );
  };

  const applyGroupPreset = (exId: string, preset: GroupPreset) => {
    commitExerciseMutation((exs) =>
      exs.map((ex) => {
        if (ex.id !== exId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) =>
            s.setType === 'warmup'
              ? s
              : {
                  ...s,
                  setType: preset.setType,
                  supersetGroup: preset.supersetGroup,
                }
          ),
        };
      })
    );
  };

  const applyOverloadTarget = (exId: string, weightKg: number, reps: number) => {
    commitExerciseMutation((exs) =>
      exs.map((ex) => {
        if (ex.id !== exId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) =>
            !s.completed && s.setType !== 'warmup' ? { ...s, weightKg, reps } : s
          ),
        };
      })
    );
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
          setType: last?.setType === 'warmup' ? 'working' : (last?.setType ?? 'working'),
          supersetGroup: last?.supersetGroup,
          completed: false,
        };
        return { ...ex, sets: [...ex.sets, nextSet] };
      })
    );
  };

  const addSmartWarmups = (exId: string) => {
    commitExerciseMutation((exs) =>
      exs.map((ex) => (ex.id === exId ? { ...ex, sets: mergeSmartWarmupSets(ex.sets) } : ex))
    );
  };

  const cycleSetType = (current: SetType): SetType => {
    const order: SetType[] = ['working', 'warmup', 'drop', 'superset', 'myoreps', 'partial'];
    return order[(order.indexOf(current) + 1) % order.length];
  };

  const removeExercise = (exId: string) => {
    commitExerciseMutation((exs) => exs.filter((e) => e.id !== exId));
    if (focusedExerciseId === exId) setFocusedExerciseId(null);
    setConfirmRemoveExId(null);
  };

  const handleSelectThumbnail = (exId: string) => {
    setFocusedExerciseId(exId);
    cardRefs.current[exId]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const elapsedLabel = formatElapsedSessionTime(session.startedAt, nowMs);

  return (
    <div className="space-y-4">
      {/* Sticky 48px Live Session Top Bar (docs/design.md §8) */}
      <div className="sticky top-0 z-20 -mx-4 px-4 py-1.5 min-h-[48px] bg-[var(--bg-canvas)]/95 backdrop-blur-md border-b border-[var(--border-hairline)]">
        <div className="flex items-center justify-between gap-2 min-h-[36px]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-label="Session elapsed time"
              className="inline-flex items-center gap-1.5 font-mono-telemetry text-[15px] text-white font-semibold shrink-0"
            >
              <Timer className="w-3.5 h-3.5 text-[#50B87F]" aria-hidden="true" />
              <span>{elapsedLabel}</span>
            </span>
            <span className="text-[13px] font-semibold text-[#B0B0B0] truncate">
              {session.splitDayName}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {confirmDiscard ? (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="min-h-[36px] px-3 rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[12.5px] font-semibold text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={discardActiveWorkout}
                  className="min-h-[36px] px-3 rounded-full bg-white hover:opacity-90 text-[#121212] text-[12.5px] font-semibold cursor-pointer"
                >
                  Discard
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => finishActiveWorkout()}
                  className="min-h-[36px] px-3.5 mf-btn-white text-[13px] cursor-pointer"
                >
                  Finish
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(true)}
                  aria-label="Discard session"
                  className="h-9 w-9 rounded-full bg-[#2B2B2B] hover:bg-[#343434] flex items-center justify-center text-[#B0B0B0] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[12.5px] tabular-telemetry pt-1.5">
          <div>
            <span className="text-[#B0B0B0]">Volume </span>
            <span className="text-white font-semibold">
              {formatVolume(session.totalVolumeKg, unitSystem)}
            </span>
          </div>
          <div>
            <span className="text-[#B0B0B0]">Hard Sets </span>
            <span className="text-white font-semibold">{session.hardSetsCount}</span>
          </div>
          {livePrs.length > 0 && (
            <div className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-full bg-[#F8D053]/15 border border-[#F8D053]/35 text-[#F8D053] text-[12px] font-semibold">
              <Award className="w-3.5 h-3.5" />
              <span>{livePrs.length} Live PR!</span>
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Exercise 68x68px Monogram Thumbnail Carousel (docs/design.md §8) */}
      <div
        role="region"
        aria-label="Workout exercises carousel"
        className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1"
      >
        {session.exercises.map((ex, idx) => {
          const doneCount = ex.sets.filter((s) => s.completed).length;
          const isFocused = (focusedExerciseId ?? session.exercises[0]?.id) === ex.id;
          const isAllDone = doneCount === ex.sets.length && ex.sets.length > 0;
          return (
            <button
              key={ex.id}
              type="button"
              onClick={() => handleSelectThumbnail(ex.id)}
              aria-label={`${idx + 1}. ${ex.name} (${doneCount}/${ex.sets.length} sets)`}
              title={ex.name}
              className={`relative shrink-0 w-[68px] h-[68px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                isFocused
                  ? 'bg-[#2B2B2B] border-x border-t border-[#444444] border-b-[2.5px] border-b-white'
                  : 'bg-[#222222] border border-[#2A2A2A] hover:border-[#444444]'
              }`}
            >
              <span className="text-[16px] font-bold tracking-tight text-white">
                {getExerciseMonogram(ex.name)}
              </span>
              <span
                className={`text-[12px] tabular-telemetry font-semibold leading-none ${
                  isAllDone ? 'text-[#50B87F]' : 'text-[#B0B0B0]'
                }`}
              >
                {doneCount}/{ex.sets.length}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onOpenExercisePicker()}
          aria-label="Add exercise to workout"
          className="shrink-0 w-[68px] h-[68px] rounded-xl border border-dashed border-[#444444] bg-[var(--bg-canvas)] hover:bg-[#222222] text-white flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4 text-[#5B9DF9]" />
          <span className="text-[12px] font-semibold">Add</span>
        </button>
      </div>

      {/* Exercise Cards */}
      {session.exercises.map((ex) => {
        const exDef = resolveExerciseById(ex.exerciseId, customExercises);
        const prevBest = getPreviousBest(ex.exerciseId);
        const prevSets = getPreviousExerciseSets(ex.exerciseId, historicalWorkouts, session.id);
        const exPr = livePrs.find((p) => p.exerciseId === ex.exerciseId);
        const overload = computeProgressiveOverload(ex, unitSystem);
        const firstSpecial = ex.sets.find(
          (s) => s.setType === 'superset' || s.setType === 'myoreps' || s.setType === 'partial'
        );
        const techniqueMeta = firstSpecial
          ? getTechniqueMeta(firstSpecial.setType, firstSpecial.supersetGroup)
          : null;
        const isInfoOpen = openInfoId === ex.id;
        const isTargetsOpen = openTargetsId === ex.id;
        const isGroupOpen = openGroupId === ex.id;
        const isFocused = focusedExerciseId === ex.id;
        const plateTargetSet =
          ex.sets.find((s) => !s.completed && s.setType !== 'warmup') ||
          ex.sets.find((s) => s.setType !== 'warmup') ||
          ex.sets[ex.sets.length - 1];

        return (
          <div
            key={ex.id}
            ref={(el) => {
              cardRefs.current[ex.id] = el;
            }}
          >
            <TelemetryCard padding="sm" className={isFocused ? 'border-[#555555]' : ''}>
              <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-[18px] font-bold tracking-[-0.01em] text-white">
                      {ex.name}
                    </h4>
                    {techniqueMeta && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#5B9DF9]/15 border border-[#5B9DF9]/35 text-[#5B9DF9] text-[12px] font-semibold">
                        {techniqueMeta.badge}
                      </span>
                    )}
                    {exPr && (
                      <span className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-full bg-[#F8D053]/15 border border-[#F8D053]/40 text-[#F8D053] text-[12px] font-semibold tabular-telemetry">
                        <Award className="w-3.5 h-3.5" />
                        {exPr.label}
                      </span>
                    )}
                  </div>
                  <div className="text-[13px] tabular-telemetry text-[#B0B0B0] mt-0.5">
                    Target {ex.targetRepRange[0]}–{ex.targetRepRange[1]} reps • Prev Best: {prevBest}
                  </div>
                </div>

                {/* Action Controls */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setOpenInfoId(isInfoOpen ? null : ex.id)}
                    aria-pressed={isInfoOpen}
                    className={`px-3 min-h-[36px] rounded-full border text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      isInfoOpen
                        ? 'bg-white text-[#121212] border-white'
                        : 'bg-[#2B2B2B] hover:bg-[#343434] border-[#343434] text-white'
                    }`}
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>Info</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenTargetsId(isTargetsOpen ? null : ex.id)}
                    aria-pressed={isTargetsOpen}
                    className={`px-3 min-h-[36px] rounded-full border text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      isTargetsOpen
                        ? 'bg-white text-[#121212] border-white'
                        : 'bg-[#2B2B2B] hover:bg-[#343434] border-[#343434] text-white'
                    }`}
                  >
                    <Target className="w-3.5 h-3.5" />
                    <span>Targets</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenGroupId(isGroupOpen ? null : ex.id)}
                    aria-pressed={isGroupOpen}
                    className={`px-3 min-h-[36px] rounded-full border text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      isGroupOpen
                        ? 'bg-white text-[#121212] border-white'
                        : 'bg-[#2B2B2B] hover:bg-[#343434] border-[#343434] text-white'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Group</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addSmartWarmups(ex.id)}
                    title="Generate smart warm-up ramp"
                    className="px-3 min-h-[36px] rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-[13px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>Warm-Up</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPlateCalcWeight(
                        displayWeightValue(plateTargetSet?.weightKg || 60, unitSystem, 1)
                      )
                    }
                    title="Barbell plate calculator"
                    aria-label="Barbell plate calculator"
                    className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-white cursor-pointer"
                  >
                    <Calculator className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenExercisePicker(ex.exerciseId)}
                    title="Swap exercise"
                    className="px-3 min-h-[36px] rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-[13px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>Swap</span>
                  </button>
                  {confirmRemoveExId === ex.id ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveExId(null)}
                        className="min-h-[36px] px-2.5 rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[12px] font-semibold text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => removeExercise(ex.id)}
                        className="min-h-[36px] px-2.5 rounded-full bg-white hover:opacity-90 text-[12.5px] font-semibold text-[#121212] cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveExId(ex.id)}
                      aria-label="Remove exercise"
                      className="w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-[#8E8E8E] hover:text-white cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Info Panel */}
              {isInfoOpen && (
                <div className="mb-3 p-3 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] space-y-1.5 text-[12.5px]">
                  <div className="text-white font-semibold capitalize">
                    Primary: {ex.primaryMuscle}
                    {ex.secondaryMuscles.length > 0
                      ? ` • Secondary: ${ex.secondaryMuscles.join(', ')}`
                      : ''}
                  </div>
                  <div className="text-[#B0B0B0] capitalize">
                    Pattern: {exDef?.movementPattern || '—'} • Equipment:{' '}
                    {(exDef?.equipment || ['bodyweight']).map((e) => e.replace(/_/g, ' ')).join(', ')}
                  </div>
                  {exDef?.cues && <div className="text-[#DCDCDC]">Cues: {exDef.cues}</div>}
                </div>
              )}

              {/* Targets & Overload Panel */}
              {isTargetsOpen && (
                <div className="mb-3 p-3 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="text-white font-semibold tabular-telemetry">
                      Target: {ex.targetRepRange[0]}–{ex.targetRepRange[1]} reps • Rest {ex.restSeconds}s • Best {prevBest}
                    </div>
                    <div className="text-[#B0B0B0]">{overload.rationale}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      applyOverloadTarget(ex.id, overload.recommendedWeightKg, overload.recommendedReps)
                    }
                    className="min-h-[36px] px-3.5 rounded-full bg-white text-[#121212] text-[13px] font-semibold shrink-0 cursor-pointer"
                  >
                    Apply Target
                  </button>
                </div>
              )}

              {/* Guided Technique / Grouping Selector */}
              {isGroupOpen && (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {GROUP_PRESETS.map((preset) => {
                    const active =
                      preset.id === 'standard'
                        ? !firstSpecial
                        : firstSpecial?.setType === preset.setType &&
                          (preset.supersetGroup
                            ? firstSpecial.supersetGroup === preset.supersetGroup
                            : true);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyGroupPreset(ex.id, preset)}
                        className={`px-3 py-1.5 min-h-[36px] rounded-full border text-[12.5px] font-semibold cursor-pointer ${
                          active
                            ? 'bg-white border-white text-[#121212]'
                            : 'bg-[#1B1B1B] border-[#343434] text-[#DCDCDC] hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Guided Technique Banner */}
              {techniqueMeta && (
                <div className="mb-3 px-3 py-2 rounded-xl bg-[#163360]/80 border border-[#5B9DF9]/30 text-[12px] text-white">
                  <strong>{techniqueMeta.label}:</strong> {techniqueMeta.tip}
                </div>
              )}

              {/* Exercise Notes Input */}
              <input
                type="text"
                aria-label={`Notes for ${ex.name}`}
                placeholder="Add exercise note (seat height, grip, cues)..."
                value={ex.notes || ''}
                onChange={(e) => updateExerciseNotes(ex.id, e.target.value)}
                className="w-full h-9 mb-3 px-3 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] focus:border-[#444444] text-[12.5px] text-white placeholder:text-[#8E8E8E]"
              />

              {/* Set Table Header (5 columns: Set | Previous | Lbs/Kg | Reps | ✓) */}
              <div className="grid grid-cols-[38px_66px_minmax(0,1fr)_minmax(0,1fr)_36px] gap-1.5 px-1 pb-1.5 text-[12px] font-medium text-[#B0B0B0]">
                <span className="text-center">Set</span>
                <span className="text-center">Prev</span>
                <span className="text-center truncate">
                  {unitLbl.charAt(0).toUpperCase() + unitLbl.slice(1)}
                </span>
                <span className="text-center">Reps</span>
                <span className="text-center">&#10003;</span>
              </div>

              <div className="space-y-1.5">
                {ex.sets.map((s, idx) => {
                  const tagMeta = SET_TYPES.find((t) => t.id === s.setType) || SET_TYPES[0];
                  const dispWeight = displayWeightValue(s.weightKg, unitSystem, 1);
                  const prevSet = prevSets[idx];
                  const prevLabel = formatPreviousSetLabel(prevSet, unitSystem);
                  const rirVal = typeof s.rir === 'number' ? s.rir : 2;
                  const rirColors = rirBadgeColors(rirVal);

                  return (
                    <div
                      key={s.id}
                      className={`grid grid-cols-[38px_66px_minmax(0,1fr)_minmax(0,1fr)_36px] gap-1.5 items-center p-1 rounded-xl border transition-[opacity,background-color,border-color] duration-[220ms] ${
                        s.completed
                          ? 'opacity-[0.48] bg-transparent border-transparent'
                          : 'bg-[#222222] border-[#2A2A2A]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => updateSet(ex.id, s.id, { setType: cycleSetType(s.setType) })}
                        title="Tap to cycle set tag (Working / Warmup / Drop / Superset / Myoreps / Partial)"
                        className="h-[42px] w-full min-w-0 rounded-[10px] bg-[#2B2B2B] tabular-telemetry text-[12.5px] font-bold cursor-pointer"
                        style={{ color: tagMeta.color }}
                      >
                        {tagMeta.short}
                      </button>

                      <button
                        type="button"
                        disabled={!prevSet}
                        aria-label={`Copy previous set ${s.setNumber}`}
                        onClick={() => {
                          if (!prevSet) return;
                          updateSet(ex.id, s.id, {
                            weightKg: prevSet.weightKg,
                            reps: prevSet.reps,
                            rir: typeof prevSet.rir === 'number' ? prevSet.rir : s.rir,
                          });
                        }}
                        className="h-[42px] w-full min-w-0 px-1 rounded-[10px] bg-[#1B1B1B] border border-[#2A2A2A] hover:border-[#444444] disabled:opacity-50 tabular-telemetry text-[12px] text-[#DCDCDC] truncate cursor-pointer disabled:cursor-default"
                      >
                        {prevLabel}
                      </button>

                      <ClearableNumberInput
                        inputMode="decimal"
                        min={0}
                        emptyFallback={0}
                        step={unitSystem === 'imperial' ? 2.5 : 1.25}
                        aria-label={`${ex.name} set ${s.setNumber} weight (${unitLbl})`}
                        value={dispWeight}
                        onValueChange={(v) => {
                          updateSet(ex.id, s.id, {
                            weightKg: Math.round(parseWeightInputToKg(v, unitSystem) * 100) / 100,
                          });
                        }}
                        className="h-[42px] w-full min-w-0 px-1.5 rounded-[10px] bg-[#2B2B2B] border border-transparent focus:border-[#444444] tabular-telemetry text-[15px] font-bold text-center text-white"
                      />

                      <div className="relative">
                        <ClearableNumberInput
                          inputMode="numeric"
                          integer
                          min={0}
                          emptyFallback={0}
                          aria-label={`${ex.name} set ${s.setNumber} reps`}
                          value={s.reps}
                          onValueChange={(v) => {
                            updateSet(ex.id, s.id, { reps: Math.max(0, v) });
                          }}
                          className="h-[42px] w-full min-w-0 pl-1.5 pr-7 rounded-[10px] bg-[#2B2B2B] border border-transparent focus:border-[#444444] tabular-telemetry text-[15px] font-bold text-center text-white"
                        />
                        <button
                          type="button"
                          onClick={() => updateSet(ex.id, s.id, { rir: cycleRirValue(s.rir) })}
                          aria-label={`Set ${s.setNumber} RIR ${rirVal}`}
                          title="Tap to cycle RIR"
                          className="absolute -top-2 -right-2 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
                        >
                          <span
                            className="w-[22px] h-[22px] rounded-full flex items-center justify-center text-[12px] font-bold tabular-telemetry shadow-sm mf-rir-pop"
                            style={{ backgroundColor: rirColors.background, color: rirColors.ink }}
                          >
                            {rirVal}
                          </span>
                        </button>
                      </div>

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
                        className="h-9 w-9 mx-auto flex items-center justify-center cursor-pointer"
                      >
                        <span
                          className={`w-[26px] h-[26px] rounded-[7px] flex items-center justify-center transition-[background-color,border-color,transform] duration-[180ms] ${
                            s.completed
                              ? 'bg-white text-[#121212] border-2 border-white'
                              : 'bg-transparent border-2 border-[#8E8E8E] text-transparent'
                          }`}
                          style={{ transitionTimingFunction: 'var(--ease-spring-subtle)' }}
                        >
                          <Check className="w-4 h-4 stroke-[3]" />
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Footer: Add Set + Rest Timer + Coach Overload Hint */}
              <div className="mt-3 pt-2.5 border-t border-[#2A2A2A] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => addSet(ex.id)}
                    className="px-3.5 min-h-[40px] rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[13px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Set
                  </button>
                  <button
                    type="button"
                    onClick={() => startRestTimer(ex.restSeconds)}
                    className="px-3.5 min-h-[40px] rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[13px] font-semibold font-mono-telemetry text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Timer className="w-4 h-4" /> {ex.restSeconds}s Rest
                  </button>
                </div>
                {overload.action === 'increase_load' && (
                  <span className="text-[13px] font-medium text-[#50B87F]">
                    Coach: Ready to add load next session
                  </span>
                )}
              </div>
            </TelemetryCard>
          </div>
        );
      })}

      {/* Add Exercise CTA */}
      <button
        type="button"
        onClick={() => onOpenExercisePicker()}
        className="w-full h-12 rounded-2xl bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-white text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
      >
        <Plus className="w-4 h-4" />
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
