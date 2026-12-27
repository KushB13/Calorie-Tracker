import React, { useEffect, useMemo, useRef, useState } from 'react';
import { scrollToTop } from '@/components/layout/useScreenScroll';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { ClearableNumberInput } from '@/components/ui/ClearableNumberInput';
import { GoldVein } from '@/components/strata/GoldVein';
import { Crest, Ground } from '@/components/strata/Ground';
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
import { buzz } from '@/lib/feel';
import { recordSetId, recordWords } from '@/lib/workoutSummary';
import { offerUndoDelete, putBack } from '@/lib/undo';
import { OpenFrom } from '@/components/ui/OpenFrom';
import { useFoldingList } from '@/components/ui/useFoldingList';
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

const SET_TYPES: Record<SetType, { short: string; name: string }> = {
  working: { short: '', name: 'working set' },
  warmup: { short: 'Warm', name: 'warm-up' },
  drop: { short: 'Drop', name: 'drop set' },
  superset: { short: 'Super', name: 'superset' },
  myoreps: { short: 'Myo', name: 'myo-reps' },
  partial: { short: 'Part', name: 'partial reps' },
};

type GroupPreset = {
  id: string;
  label: string;
  setType: SetType;
  supersetGroup?: string;
};

const GROUP_PRESETS: GroupPreset[] = [
  { id: 'standard', label: 'Straight sets', setType: 'working' },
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
  const setActiveExercise = useAppStore((s) => s.setActiveExercise);

  const [plateCalcWeight, setPlateCalcWeight] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [focusedExerciseId, setFocusedExerciseId] = useState<string | null>(
    () => {
      const last = useAppStore.getState().activeExerciseId;
      const back = session.exercises.find((e) => e.id === last);
      const next = session.exercises.find((e) => e.sets.some((s) => !s.completed));
      return (back ?? next ?? session.exercises[0])?.id ?? null;
    }
  );
  // An exercise that was added or put back comes into view straight away
  const [seenIds, setSeenIds] = useState(() => session.exercises.map((e) => e.id));
  if (seenIds.join() !== session.exercises.map((e) => e.id).join()) {
    const added = session.exercises.filter((e) => !seenIds.includes(e.id)).pop();
    if (added) setFocusedExerciseId(added.id);
    setSeenIds(session.exercises.map((e) => e.id));
  }
  const tappedTile = useRef<DOMRect | null>(null);
  const [openInfoId, setOpenInfoId] = useState<string | null>(null);
  const [openTargetsId, setOpenTargetsId] = useState<string | null>(null);
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  // The first record of a workout runs its vein in once. The rest are simply there.
  const [drawnVein, setDrawnVein] = useState<string | null>(null);
  const hadRecord = useRef(session.prsHit.length > 0);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmEmptyFinish, setConfirmEmptyFinish] = useState(false);
  const [confirmRemoveExId, setConfirmRemoveExId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setActiveExercise(focusedExerciseId);
  }, [focusedExerciseId, setActiveExercise]);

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

  const tapDone = (ex: LoggedExercise, s: WorkoutSet) => {
    const done = !s.completed;
    updateSet(
      ex.id,
      s.id,
      { completed: done, completedAt: done ? Date.now() : undefined },
      done && s.setType !== 'warmup' ? ex.restSeconds : undefined
    );
    if (!done) return;
    const now = useAppStore.getState().activeWorkout;
    const nowEx = now?.exercises.find((e) => e.id === ex.id);
    const record = now?.prsHit.find((pr) => pr.exerciseId === ex.exerciseId);
    const first = !hadRecord.current && nowEx !== undefined && recordSetId(nowEx, record) === s.id;
    if (first) {
      hadRecord.current = true;
      setDrawnVein(s.id);
    }
    buzz(first ? 'strong' : 'light');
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

  /** Undo only touches the workout it came from. */
  const undoInWorkout = (text: string, updater: (exs: LoggedExercise[]) => LoggedExercise[]) =>
    offerUndoDelete(text, () => {
      if (useAppStore.getState().activeWorkout?.id === session.id) commitExerciseMutation(updater);
    });

  const removeLastSet = (from: LoggedExercise) => {
    const last = from.sets[from.sets.length - 1];
    const change = (sets: (now: WorkoutSet[]) => WorkoutSet[]) => (exs: LoggedExercise[]) =>
      exs.map((e) => (e.id === from.id ? { ...e, sets: sets(e.sets) } : e));
    commitExerciseMutation(change((now) => now.filter((s) => s.id !== last.id)));
    undoInWorkout(
      `Set ${last.setNumber} removed`,
      change((now) => putBack(from.sets, now, new Set([last.id])))
    );
  };

  const removeExercise = (exId: string) => {
    const before = session.exercises;
    commitExerciseMutation((exs) => exs.filter((e) => e.id !== exId));
    undoInWorkout('Exercise removed', (now) => putBack(before, now, new Set([exId])));
    if (focusedExerciseId === exId) setFocusedExerciseId(null);
    setConfirmRemoveExId(null);
  };

  const elapsedLabel = formatElapsedSessionTime(session.startedAt, nowMs);
  const allSets = session.exercises.flatMap((e) => e.sets);
  const doneSets = allSets.filter((s) => s.completed).length;
  const handleFinish = () => {
    if (doneSets === 0) setConfirmEmptyFinish(true);
    else finishActiveWorkout();
  };
  const focusIndex = Math.max(0, session.exercises.findIndex((e) => e.id === focusedExerciseId));
  const ex = session.exercises[focusIndex];
  const nextExercise = session.exercises[focusIndex + 1];
  const foldingSets = useFoldingList(ex?.sets, ex?.id);

  const togglePanel = (panel: 'info' | 'targets' | 'group') => {
    if (!ex) return;
    setOpenInfoId(panel === 'info' && openInfoId !== ex.id ? ex.id : null);
    setOpenTargetsId(panel === 'targets' && openTargetsId !== ex.id ? ex.id : null);
    setOpenGroupId(panel === 'group' && openGroupId !== ex.id ? ex.id : null);
  };

  const exerciseView = () => {
    if (!ex) {
      return (
        <div className="px-5 pt-8 pb-10">
          <div className="mf-hero text-[clamp(36px,2.25rem,12*var(--frame-vw))] !leading-[1]">Empty workout</div>
          <p className="mt-3 text-[1rem] text-ink-dim">Add the first exercise to start logging sets.</p>
        </div>
      );
    }
    const exDef = resolveExerciseById(ex.exerciseId, customExercises);
    const prevBest = getPreviousBest(ex.exerciseId);
    const prevSets = getPreviousExerciseSets(ex.exerciseId, historicalWorkouts, session.id);
    const exPr = livePrs.find((p) => p.exerciseId === ex.exerciseId);
    const record = exPr && recordWords(exPr, unitSystem);
    const veinId = recordSetId(ex, exPr);
    const overload = computeProgressiveOverload(ex, unitSystem);
    const firstSpecial = ex.sets.find(
      (s) => s.setType === 'superset' || s.setType === 'myoreps' || s.setType === 'partial'
    );
    const techniqueMeta = firstSpecial
      ? getTechniqueMeta(firstSpecial.setType, firstSpecial.supersetGroup)
      : null;
    const plateTargetSet =
      ex.sets.find((s) => !s.completed && s.setType !== 'warmup') ||
      ex.sets.find((s) => s.setType !== 'warmup') ||
      ex.sets[ex.sets.length - 1];
    const setGrid =
      'grid grid-cols-[42px_64px_minmax(0,1fr)_minmax(0,1fr)_44px] max-[359px]:grid-cols-[38px_52px_minmax(0,1fr)_minmax(0,1fr)_40px] big:grid-cols-6 gap-2 px-5 items-center';

    return (
      <OpenFrom key={ex.id} origin={tappedTile}>
        <div className="px-5 pt-5">
          <h2 className="mf-hero text-[clamp(34px,2.125rem,11.3333*var(--frame-vw))] max-[359px]:text-[clamp(28px,1.75rem,10.7692*var(--frame-vw))] !leading-[1.02] break-words">{ex.name}</h2>
          {/* A record takes over this line, so the sets below don't move under a finger */}
          <p role="status" className="mt-2.5 text-[1rem] text-ink-dim nums">
            {record ? (
              <span key={record.now} className="block mf-settle-in">
                {record.name} <span className="font-bold text-pr">{record.now}</span>, was {record.before}
              </span>
            ) : (
              <>
                Aim for {ex.targetRepRange[0]} to {ex.targetRepRange[1]} reps
                {prevBest !== '—' ? `, best ${prevBest}` : ''}
              </>
            )}
          </p>
        </div>

        {/* Tools for this exercise, in one line */}
        <div className="mt-4 px-5 flex gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => togglePanel('targets')}
            aria-pressed={openTargetsId === ex.id}
            className="mf-press mf-chip px-3.5"
          >
            Targets
          </button>
          <button type="button" onClick={() => addSmartWarmups(ex.id)} className="mf-press mf-chip px-3.5">
            Warm-up
          </button>
          <button
            type="button"
            onClick={() =>
              setPlateCalcWeight(displayWeightValue(plateTargetSet?.weightKg || 60, unitSystem, 1))
            }
            aria-label="Plate calculator"
            className="mf-press mf-chip px-3.5"
          >
            Plates
          </button>
          <button
            type="button"
            onClick={() => togglePanel('group')}
            aria-pressed={openGroupId === ex.id}
            className="mf-press mf-chip px-3.5"
          >
            Group
          </button>
          <button
            type="button"
            onClick={() => togglePanel('info')}
            aria-pressed={openInfoId === ex.id}
            className="mf-press mf-chip px-3.5"
          >
            Info
          </button>
          <button
            type="button"
            onClick={() => onOpenExercisePicker(ex.exerciseId)}
            className="mf-press mf-chip px-3.5"
          >
            Swap
          </button>
          <button
            type="button"
            onClick={() => setConfirmRemoveExId(ex.id)}
            aria-label="Remove exercise"
            className="mf-press mf-chip mf-chip-icon"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {confirmRemoveExId === ex.id && (
          <div className="mt-4 px-5 flex items-center gap-2 mf-settle-in">
            <span className="flex-1 text-[0.9375rem] text-ink-soft">Remove this exercise and its sets?</span>
            <button type="button" onClick={() => setConfirmRemoveExId(null)} className="mf-press mf-chip px-3.5">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => removeExercise(ex.id)}
              className="mf-press mf-btn-white !rounded-full min-h-10 px-4 text-[0.875rem] cursor-pointer"
            >
              Remove
            </button>
          </div>
        )}

        {openInfoId === ex.id && (
          <div className="mt-4 px-5 space-y-1.5 text-[0.9375rem] leading-snug mf-settle-in">
            <p className="text-ink">
              Works your {ex.primaryMuscle}
              {ex.secondaryMuscles.length > 0 ? `, with help from ${ex.secondaryMuscles.join(' and ')}` : ''}.
            </p>
            {exDef?.cues && <p className="text-ink-soft">{exDef.cues}</p>}
            <p className="text-ink-dim">
              Uses {(exDef?.equipment || ['bodyweight']).map((e) => e.replace(/_/g, ' ')).join(', ')}
            </p>
          </div>
        )}

        {openTargetsId === ex.id && (
          <div className="mt-4 px-5 flex items-center gap-3 mf-settle-in">
            <p className="flex-1 min-w-0 text-[0.9375rem] text-ink-soft leading-snug">{overload.rationale}</p>
            <button
              type="button"
              onClick={() => applyOverloadTarget(ex.id, overload.recommendedWeightKg, overload.recommendedReps)}
              className="mf-press mf-chip"
            >
              Use it
            </button>
          </div>
        )}

        {openGroupId === ex.id && (
          <div className="mt-4 px-5 flex flex-wrap gap-2 mf-settle-in">
            {GROUP_PRESETS.map((preset) => {
              const active =
                preset.id === 'standard'
                  ? !firstSpecial
                  : firstSpecial?.setType === preset.setType &&
                    (preset.supersetGroup ? firstSpecial.supersetGroup === preset.supersetGroup : true);
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyGroupPreset(ex.id, preset)}
                  className="mf-press mf-chip px-3.5"
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        )}

        {techniqueMeta && (
          <p className="mt-4 px-5 text-[0.9375rem] text-ink-soft leading-snug">
            <strong className="text-ink">{techniqueMeta.label}:</strong> {techniqueMeta.tip}
          </p>
        )}

        {/* Sets: a finished one turns to solid rock */}
        <div className={`${setGrid} mt-7 pb-2 text-[0.8125rem] font-medium text-ink-dim text-center`}>
          <span className="big:col-span-2">Set</span>
          <span className="big:col-span-2">Last</span>
          <span className="big:col-span-3">{unitLbl}</span>
          <span className="big:col-span-3">Reps</span>
          <span className="sr-only">Done</span>
        </div>
        <ol className="overflow-hidden">
          {foldingSets.shown.map((s, idx) => {
            const tag = SET_TYPES[s.setType] ?? SET_TYPES.working;
            const prevSet = prevSets[idx];
            const rirVal = typeof s.rir === 'number' ? s.rir : 2;
            const rirColors = rirBadgeColors(rirVal);
            // Words turn dark when the rock reaches them, not before
            const turn = 'transition-[color] duration-0 delay-[140ms] motion-reduce:delay-0';
            const box = `${turn} ${s.completed ? 'bg-on-ink/12 text-on-ink' : 'bg-ink/10 text-ink'}`;
            const tone = idx % 2 ? 'strength-alt' : 'strength';
            return (
              <li
                key={s.id}
                data-done={s.completed}
                inert={foldingSets.isClosing(s.id)}
                className={foldingSets.fold(s.id)}
              >
                <div
                  className={`${setGrid} relative py-2`}
                >
                {/* The rock rises from the bottom of the row, and sinks again if the set is taken back */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -top-2.5 overflow-hidden">
                  <div
                    data-rock
                    className={`mf-settle absolute inset-x-0 top-2.5 bottom-0 ${idx % 2 ? 'bg-strength-alt' : 'bg-strength'}`}
                    style={{
                      transform: s.completed ? 'none' : 'translateY(calc(100% + 10px))',
                      transitionDuration: 'var(--dur-sheet)',
                    }}
                  >
                    {idx > 0 && <Crest tone={tone} seed={idx * 1.9} height={10} />}
                    {veinId === s.id && (
                      <div className="absolute inset-0" onAnimationEnd={() => setDrawnVein(null)}>
                        <GoldVein seed={idx * 1.9} draw={drawnVein === s.id} delayMs={240} />
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateSet(ex.id, s.id, { setType: cycleSetType(s.setType) })}
                  aria-label={`Set ${s.setNumber}, ${tag.name}. Tap to change the type`}
                  className={`relative big:col-span-2 min-h-11 w-full min-w-0 rounded-[12px] nums font-bold cursor-pointer ${box} ${
                    tag.short ? 'text-[0.75rem]' : 'text-[1rem]'
                  }`}
                >
                  {tag.short || s.setNumber}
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
                  className={`relative big:col-span-2 min-h-11 w-full min-w-0 nums text-[0.8125rem] truncate cursor-pointer disabled:cursor-default ${turn} ${
                    s.completed ? 'text-on-ink' : 'text-ink-dim'
                  }`}
                >
                  {formatPreviousSetLabel(prevSet, unitSystem)}
                </button>

                <ClearableNumberInput
                  inputMode="decimal"
                  min={0}
                  emptyFallback={0}
                  step={unitSystem === 'imperial' ? 2.5 : 1.25}
                  aria-label={`${ex.name} set ${s.setNumber} weight (${unitLbl})`}
                  value={displayWeightValue(s.weightKg, unitSystem, 1)}
                  onValueChange={(v) => {
                    updateSet(ex.id, s.id, {
                      weightKg: Math.round(parseWeightInputToKg(v, unitSystem) * 100) / 100,
                    });
                  }}
                  className={`relative big:order-1 big:col-span-3 h-[max(44px,2.75rem)] w-full min-w-0 px-1 rounded-[12px] nums text-[1.0625rem] max-[359px]:text-[0.9375rem] font-bold text-center ${box}`}
                />

                <div className="relative big:order-1 big:col-span-3">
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
                    className={`h-[max(44px,2.75rem)] w-full min-w-0 pl-1.5 pr-[1.5rem] rounded-[12px] nums text-[1.0625rem] max-[359px]:text-[0.9375rem] font-bold text-center ${box}`}
                  />
                  <button
                    type="button"
                    onClick={() => updateSet(ex.id, s.id, { rir: cycleRirValue(s.rir) })}
                    aria-label={`Set ${s.setNumber} RIR ${rirVal}`}
                    title="Reps you had left. Tap to change."
                    className="absolute top-1 -right-1 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer big:w-[2.25rem] big:h-[2.25rem]"
                  >
                    <span
                      key={rirVal}
                      className="w-[1.375rem] h-[1.375rem] rounded-full flex items-center justify-center text-[0.75rem] font-bold nums mf-settle-in [--drop:4px]"
                      style={{ backgroundColor: rirColors.background, color: rirColors.ink }}
                    >
                      {rirVal}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => tapDone(ex, s)}
                  aria-pressed={s.completed}
                  aria-label={`Complete set ${s.setNumber}`}
                  className="relative big:col-span-2 h-11 w-full flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-[background-color,border-color] duration-[180ms] ${
                      s.completed ? 'bg-on-ink text-strength' : 'border-2 border-edge-bright text-transparent'
                    }`}
                  >
                    <Check className="w-[18px] h-[18px] stroke-[3]" aria-hidden="true" />
                  </span>
                </button>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="px-5 pt-3 text-[0.8125rem] text-ink-dim leading-snug">
          The coloured number is how many reps you had left. Tap it to change.
        </p>

        <div className="px-5 pt-4 pb-9">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => addSet(ex.id)} className="mf-press mf-chip">
              Add set
            </button>
            {ex.sets.length > 1 && (
              <button type="button" onClick={() => removeLastSet(ex)} className="mf-press mf-chip">
                Remove last set
              </button>
            )}
            <button type="button" onClick={() => startRestTimer(ex.restSeconds)} className="mf-press mf-chip nums">
              Rest {ex.restSeconds}s
            </button>
          </div>
          {overload.action === 'increase_load' && (
            <p className="mt-4 text-[0.9375rem] text-ink-soft">You're ready to go heavier next time.</p>
          )}
          <input
            type="text"
            aria-label={`Notes for ${ex.name}`}
            placeholder="Note: seat height, grip, how it felt"
            value={ex.notes || ''}
            onChange={(e) => updateExerciseNotes(ex.id, e.target.value)}
            className="mf-field mt-4 w-full"
          />
        </div>
      </OpenFrom>
    );
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Always in view: time, progress and Finish */}
      <div className="sticky top-0 z-20 px-5 py-2.5 bg-canvas flex big:flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <span
            aria-label="Session elapsed time"
            className="block nums-fixed text-[clamp(26px,1.625rem,10*var(--frame-vw))] leading-none font-extrabold tracking-[-0.02em] text-ink"
          >
            {elapsedLabel}
          </span>
          <span className="block mt-1.5 text-[0.875rem] text-ink-dim nums truncate">
            {confirmDiscard
              ? 'Throw this workout away?'
              : `${doneSets} of ${allSets.length} sets, ${formatVolume(session.totalVolumeKg, unitSystem)}`}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {confirmDiscard ? (
            <>
              <button type="button" onClick={() => setConfirmDiscard(false)} className="mf-press mf-chip px-3.5">
                Cancel
              </button>
              <button
                type="button"
                onClick={discardActiveWorkout}
                className="mf-press mf-btn-white !rounded-full min-h-10 px-4 text-[0.875rem] cursor-pointer"
              >
                Discard
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                aria-label="Discard session"
                className="mf-press mf-chip mf-chip-icon"
              >
                <X className="w-4 h-4" />
              </button>
              <button type="button" onClick={handleFinish} className="mf-press mf-chip">
                Finish
              </button>
            </>
          )}
        </div>
      </div>

      {/* Every exercise fills from the bottom as its sets are done */}
      <div
        role="region"
        aria-label="Workout exercises carousel"
        className="flex gap-2 overflow-x-auto no-scrollbar px-5 pt-2 pb-1"
      >
        {session.exercises.map((item, idx) => {
          const doneCount = item.sets.filter((s) => s.completed).length;
          const isFocused = item.id === ex?.id;
          // One step for each set. The rock starts 8px above the tile, so a full one has no gap.
          const sink = doneCount > 0 ? Math.round(68 * (1 - doneCount / item.sets.length)) : 76;
          const words = (
            <>
              <span className="text-[clamp(17px,1.0625rem,24px)] font-extrabold">{getExerciseMonogram(item.name)}</span>
              <span className="text-[clamp(12px,0.75rem,18px)] nums font-bold leading-none">
                {doneCount}/{item.sets.length}
              </span>
            </>
          );
          return (
            <button
              key={item.id}
              type="button"
              onClick={(e) => {
                if (!isFocused) tappedTile.current = e.currentTarget.getBoundingClientRect();
                setFocusedExerciseId(item.id);
              }}
              aria-current={isFocused}
              aria-label={`${idx + 1}. ${item.name} (${doneCount}/${item.sets.length} sets)`}
              title={item.name}
              className={`relative shrink-0 w-[68px] h-[68px] rounded-[16px] overflow-hidden flex flex-col items-center justify-center gap-0.5 bg-ink/10 text-ink cursor-pointer ${
                isFocused ? 'outline-2 -outline-offset-2 outline-ink' : ''
              }`}
            >
              {words}
              {/* The same words again in dark, cut off where the rock ends. They stay put as it rises */}
              <span
                aria-hidden="true"
                className="mf-settle absolute inset-x-0 -top-2 h-[76px] bg-strength text-on-ink [clip-path:path('M0_5q17_-6_34_0t34_0V76H0Z')]"
                style={{ transform: `translateY(${sink}px)` }}
              >
                <span
                  className="mf-settle absolute inset-x-0 top-2 h-[68px] flex flex-col items-center justify-center gap-0.5"
                  style={{ transform: `translateY(${-sink}px)` }}
                >
                  {words}
                </span>
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onOpenExercisePicker()}
          aria-label="Add exercise to workout"
          className="mf-press shrink-0 w-[68px] h-[68px] rounded-[16px] bg-ink/10 text-ink flex items-center justify-center cursor-pointer"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {exerciseView()}

      <Ground tone="surface-1" seed={3} last label="Next step">
        {nextExercise ? (
          <button
            type="button"
            onClick={() => {
              setFocusedExerciseId(nextExercise.id);
              scrollToTop();
            }}
            className="w-full min-h-[52px] px-4 mf-btn-white text-[1.0625rem] cursor-pointer truncate"
          >
            Next: {nextExercise.name}
          </button>
        ) : session.exercises.length > 0 ? (
          <button
            type="button"
            onClick={handleFinish}
            className="w-full min-h-[52px] mf-btn-white text-[1.0625rem] cursor-pointer"
          >
            Finish workout
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => onOpenExercisePicker()}
          className="mf-press mf-chip mt-3 w-full min-h-12"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add an exercise
        </button>
      </Ground>

      <BottomSheetModal
        open={confirmEmptyFinish}
        onClose={() => setConfirmEmptyFinish(false)}
        title="No sets done yet"
      >
        <p className="text-[1rem] text-ink-soft leading-[1.45]">
          Tap the circle beside a set when you finish it. You can also save this workout empty, or discard it.
        </p>
        <button
          type="button"
          onClick={() => setConfirmEmptyFinish(false)}
          className="mf-press mt-6 w-full min-h-[52px] mf-btn-white text-[1.0625rem] cursor-pointer"
        >
          Keep going
        </button>
        <div className="mt-3 grid grid-cols-2 big:grid-cols-1 gap-2">
          <button type="button" onClick={discardActiveWorkout} className="mf-press mf-chip min-h-12">
            Discard workout
          </button>
          <button type="button" onClick={() => finishActiveWorkout()} className="mf-press mf-chip min-h-12">
            Save it empty
          </button>
        </div>
      </BottomSheetModal>

      <PlateCalculatorModal
        open={plateCalcWeight !== null}
        onClose={() => setPlateCalcWeight(null)}
        initialWeightDisplay={plateCalcWeight ?? 135}
        unitSystem={unitSystem}
      />
    </div>
  );
};
