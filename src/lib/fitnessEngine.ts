import type {
  CardioEntry,
  EquipmentId,
  ExerciseDefinition,
  LoggedExercise,
  MuscleGroup,
  PRBadge,
  SetType,
  UnitSystem,
  WorkoutSession,
  WorkoutSet,
  SplitDayPlan,
} from '@/types';
import { EXERCISE_BY_ID, EXERCISE_LIBRARY, getSwapAlternatives } from '@/data/exercises';
import { isTimed } from '@/lib/trainingPlan';
import { getLocalDateWindow } from '@/utils/date';
import { displayWeightValue, kgToLbs, lbsToKg } from '@/utils/units';

/**
 * Epley Estimated 1RM formula: weight * (1 + reps / 30).
 */
export function calculateEpleyE1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

/**
 * Computes total working volume (kg) and hard working sets count for a session.
 */
export function computeWorkoutMetrics(exercises: LoggedExercise[]): {
  totalVolumeKg: number;
  hardSetsCount: number;
} {
  let totalVolumeKg = 0;
  let hardSetsCount = 0;
  for (const ex of exercises) {
    for (const s of ex.sets) {
      if (!s.completed) continue;
      if (s.setType !== 'warmup') {
        totalVolumeKg += s.weightKg * s.reps;
        hardSetsCount += 1;
      }
    }
  }
  return {
    totalVolumeKg: Math.round(totalVolumeKg),
    hardSetsCount,
  };
}

/** How heavy a set was: the best single it points to. Holds and carries count seconds, so there it is the weight. */
export function bestLift(exerciseId: string, set: Pick<WorkoutSet, 'weightKg' | 'reps'>): number {
  if (isTimed(exerciseId)) return set.reps > 0 ? set.weightKg : 0;
  return calculateEpleyE1RM(set.weightKg, set.reps);
}

/**
 * Detects live PRs (e1RM PR, Volume PR, Rep PR) comparing a session against prior workout history.
 */
export function detectSessionPRs(
  session: WorkoutSession,
  historicalWorkouts: WorkoutSession[],
  unitSystem: UnitSystem = 'imperial'
): PRBadge[] {
  const prs: PRBadge[] = [];
  const past = historicalWorkouts.filter((w) => w.id !== session.id);

  for (const ex of session.exercises) {
    const workingSets = ex.sets.filter((s) => s.completed && s.setType !== 'warmup' && s.reps > 0);
    if (workingSets.length === 0) continue;

    let prevBestE1RM = 0;
    let prevBestSetVolume = 0;
    let prevBestRepsAtWeight = 0;

    for (const w of past) {
      for (const pEx of w.exercises) {
        if (pEx.exerciseId !== ex.exerciseId) continue;
        for (const ps of pEx.sets) {
          if (!ps.completed || ps.setType === 'warmup') continue;
          const e1 = bestLift(ex.exerciseId, ps);
          if (e1 > prevBestE1RM) prevBestE1RM = e1;
          const vol = ps.weightKg * ps.reps;
          if (vol > prevBestSetVolume) prevBestSetVolume = vol;
        }
      }
    }

    const bestCurE1RM = Math.max(...workingSets.map((s) => bestLift(ex.exerciseId, s)));
    const bestCurVol = Math.max(...workingSets.map((s) => s.weightKg * s.reps));

    if (prevBestE1RM > 0 && bestCurE1RM > prevBestE1RM) {
      const displayVal =
        unitSystem === 'imperial'
          ? `${Math.round(kgToLbs(bestCurE1RM))} lb`
          : `${Math.round(bestCurE1RM)} kg`;
      prs.push({
        exerciseId: ex.exerciseId,
        exerciseName: ex.name,
        type: 'e1rm',
        value: bestCurE1RM,
        previousValue: prevBestE1RM,
        label: `${isTimed(ex.exerciseId) ? 'Heaviest' : 'Best single'} ${displayVal}`,
      });
    } else if (!isTimed(ex.exerciseId) && prevBestSetVolume > 0 && bestCurVol > prevBestSetVolume) {
      const displayVal =
        unitSystem === 'imperial'
          ? `${Math.round(kgToLbs(bestCurVol))} lb`
          : `${Math.round(bestCurVol)} kg`;
      prs.push({
        exerciseId: ex.exerciseId,
        exerciseName: ex.name,
        type: 'volume',
        value: bestCurVol,
        previousValue: prevBestSetVolume,
        label: `Best set total ${displayVal}`,
      });
    } else {
      // Check Rep PR at matched or heavier weight
      for (const s of workingSets) {
        let maxPrevReps = 0;
        for (const w of past) {
          for (const pEx of w.exercises) {
            if (pEx.exerciseId !== ex.exerciseId) continue;
            for (const ps of pEx.sets) {
              if (ps.completed && ps.setType !== 'warmup' && ps.weightKg >= s.weightKg * 0.99) {
                if (ps.reps > maxPrevReps) maxPrevReps = ps.reps;
              }
            }
          }
        }
        if (maxPrevReps > 0 && s.reps > maxPrevReps && s.reps > prevBestRepsAtWeight) {
          prevBestRepsAtWeight = s.reps;
          prs.push({
            exerciseId: ex.exerciseId,
            exerciseName: ex.name,
            type: 'rep',
            value: s.reps,
            previousValue: maxPrevReps,
            label: isTimed(ex.exerciseId) ? `Longest hold ${s.reps} seconds` : `Most reps at this weight ${s.reps}`,
          });
          break;
        }
      }
    }
  }

  return prs;
}

/**
 * Generates smart warm-up ramp sets (50% x 8, 70% x 5, 85% x 2) leading into a target working weight.
 */
export function generateSmartWarmupSets(workingWeightKg: number): WorkoutSet[] {
  const roundTo2_5 = (kg: number) => Math.max(0, Math.round(kg / 2.5) * 2.5);
  if (workingWeightKg <= 20) {
    return [
      {
        id: `wu_1_${Date.now()}`,
        setNumber: 1,
        weightKg: roundTo2_5(workingWeightKg * 0.6),
        reps: 10,
        setType: 'warmup',
        completed: false,
      },
    ];
  }
  return [
    {
      id: `wu_1_${Date.now()}`,
      setNumber: 1,
      weightKg: roundTo2_5(workingWeightKg * 0.5),
      reps: 8,
      setType: 'warmup',
      completed: false,
    },
    {
      id: `wu_2_${Date.now()}`,
      setNumber: 2,
      weightKg: roundTo2_5(workingWeightKg * 0.72),
      reps: 5,
      setType: 'warmup',
      completed: false,
    },
    {
      id: `wu_3_${Date.now()}`,
      setNumber: 3,
      weightKg: roundTo2_5(workingWeightKg * 0.85),
      reps: 2,
      setType: 'warmup',
      completed: false,
    },
  ];
}

/**
 * Merges newly generated warm-up ramp sets while preserving any already-completed warm-up sets.
 */
export function mergeSmartWarmupSets(existingSets: WorkoutSet[]): WorkoutSet[] {
  const workingSet =
    existingSets.find((s) => s.setType === 'working' && s.weightKg > 0) ||
    existingSets.find((s) => s.setType !== 'warmup' && s.weightKg > 0);
  if (!workingSet || workingSet.weightKg <= 0) {
    return existingSets;
  }
  const completedWarmups = existingSets.filter((s) => s.setType === 'warmup' && s.completed);
  const nonWarmups = existingSets.filter((s) => s.setType !== 'warmup');
  const generated = generateSmartWarmupSets(workingSet.weightKg);
  const nextWarmups = completedWarmups.length > 0 ? completedWarmups : generated;
  return [...nextWarmups, ...nonWarmups].map((s, idx) => ({ ...s, setNumber: idx + 1 }));
}

export interface DeloadPlanState {
  splitName: string;
  splitDays: {
    id: string;
    dayOfWeek?: number;
    name: string;
    focus: string;
    targetExerciseIds: string[];
    estimatedMinutes: number;
  }[];
}

export function isPlanInDeload(plan: Pick<DeloadPlanState, 'splitName'>): boolean {
  return /\bdeload\b/i.test(plan.splitName);
}

/**
 * Applies an idempotent 1-week deload transformation to a split plan without repeatedly
 * stripping exercises if already in deload mode.
 */
export function applyDeloadToPlan<T extends DeloadPlanState>(plan: T): T {
  if (isPlanInDeload(plan)) return plan;
  return {
    ...plan,
    splitName: `${plan.splitName} (Deload Week)`,
    splitDays: plan.splitDays.map((day) => ({
      ...day,
      focus: day.focus.includes('Deload') ? day.focus : `${day.focus} • Deload (3–4 RIR)`,
      targetExerciseIds: day.targetExerciseIds.slice(0, Math.max(3, day.targetExerciseIds.length - 1)),
      estimatedMinutes: Math.max(30, Math.round(day.estimatedMinutes * 0.75)),
    })),
  };
}

/**
 * Barbell Plate Calculator (returns plates per side for Imperial 45 lb bar or Metric 20 kg bar).
 */
export interface PlateBreakdown {
  barWeight: number;
  targetWeight: number;
  achievableWeight: number;
  unit: 'lb' | 'kg';
  platesPerSide: { plate: number; count: number }[];
}

export function calculateBarbellPlates(
  targetWeightDisplay: number,
  unitSystem: UnitSystem
): PlateBreakdown {
  const barWeight = unitSystem === 'imperial' ? 45 : 20;
  const standardPlates =
    unitSystem === 'imperial' ? [45, 35, 25, 10, 5, 2.5] : [25, 20, 15, 10, 5, 2.5, 1.25];
  const unit = unitSystem === 'imperial' ? 'lb' : 'kg';

  if (targetWeightDisplay <= barWeight) {
    return {
      barWeight,
      targetWeight: targetWeightDisplay,
      achievableWeight: barWeight,
      unit,
      platesPerSide: [],
    };
  }

  let remainingPerSide = (targetWeightDisplay - barWeight) / 2;
  const platesPerSide: { plate: number; count: number }[] = [];

  for (const plate of standardPlates) {
    const count = Math.floor(remainingPerSide / plate + 1e-6);
    if (count > 0) {
      platesPerSide.push({ plate, count });
      remainingPerSide -= count * plate;
    }
  }

  const loadedPerSide = platesPerSide.reduce((sum, p) => sum + p.plate * p.count, 0);
  return {
    barWeight,
    targetWeight: targetWeightDisplay,
    achievableWeight: Math.round((barWeight + loadedPerSide * 2) * 100) / 100,
    unit,
    platesPerSide,
  };
}

/**
 * Weekly Muscle Group Volume Landmarks (MEV / MAV / MRV hard sets per week).
 */
export interface MuscleVolumeLandmark {
  muscle: MuscleGroup;
  label: string;
  mev: number;
  mav: number;
  mrv: number;
  completedSets: number;
  zone: 'below_mev' | 'mev_to_mav' | 'mav_to_mrv' | 'above_mrv';
}

export const VOLUME_LANDMARKS_CONFIG: Record<
  MuscleGroup,
  { label: string; mev: number; mav: number; mrv: number }
> = {
  chest: { label: 'Chest', mev: 8, mav: 14, mrv: 20 },
  back: { label: 'Back', mev: 10, mav: 16, mrv: 22 },
  quads: { label: 'Quads', mev: 8, mav: 14, mrv: 20 },
  hamstrings: { label: 'Hamstrings', mev: 6, mav: 12, mrv: 18 },
  glutes: { label: 'Glutes', mev: 6, mav: 12, mrv: 18 },
  shoulders: { label: 'Shoulders', mev: 8, mav: 16, mrv: 22 },
  biceps: { label: 'Biceps', mev: 6, mav: 12, mrv: 18 },
  triceps: { label: 'Triceps', mev: 6, mav: 12, mrv: 16 },
  calves: { label: 'Calves', mev: 6, mav: 12, mrv: 16 },
  core: { label: 'Core', mev: 4, mav: 10, mrv: 16 },
  forearms: { label: 'Forearms', mev: 4, mav: 8, mrv: 14 },
};

export function computeWeeklyMuscleVolume(
  workouts: Record<string, WorkoutSession>,
  endDateKey: string
): MuscleVolumeLandmark[] {
  const windowDates = new Set(getLocalDateWindow(endDateKey, 7));
  const counts: Record<MuscleGroup, number> = {
    chest: 0,
    back: 0,
    quads: 0,
    hamstrings: 0,
    glutes: 0,
    shoulders: 0,
    biceps: 0,
    triceps: 0,
    calves: 0,
    core: 0,
    forearms: 0,
  };

  for (const w of Object.values(workouts)) {
    if (!windowDates.has(w.date)) continue;
    for (const ex of w.exercises) {
      const hardSets = ex.sets.filter((s) => s.completed && s.setType !== 'warmup').length;
      if (hardSets === 0) continue;
      counts[ex.primaryMuscle] = (counts[ex.primaryMuscle] || 0) + hardSets;
      for (const sec of ex.secondaryMuscles || []) {
        counts[sec] = (counts[sec] || 0) + hardSets * 0.5;
      }
    }
  }

  return (Object.keys(VOLUME_LANDMARKS_CONFIG) as MuscleGroup[]).map((muscle) => {
    const cfg = VOLUME_LANDMARKS_CONFIG[muscle];
    const completedSets = Math.round(counts[muscle] * 10) / 10;
    let zone: MuscleVolumeLandmark['zone'] = 'mev_to_mav';
    if (completedSets < cfg.mev) zone = 'below_mev';
    else if (completedSets <= cfg.mav) zone = 'mev_to_mav';
    else if (completedSets <= cfg.mrv) zone = 'mav_to_mrv';
    else zone = 'above_mrv';

    return {
      muscle,
      ...cfg,
      completedSets,
      zone,
    };
  });
}

// ----------------------------------------------------------------------------
// Target Muscles strip (docs/design.md)
// ----------------------------------------------------------------------------

export interface TargetMuscleSummary {
  muscle: MuscleGroup;
  label: string;
  /** Distinct exercises with completed hard sets that hit this muscle (primary or secondary). */
  exerciseCount: number;
  /** Weekly hard sets, counting secondary muscles at half a set (same as volume landmarks). */
  weeklySets: number;
}

/**
 * Muscles trained in the 7 days ending at `endDateKey`, most sets first. Muscles with no
 * completed hard sets are left out.
 */
export function computeTargetMuscles(
  workouts: Record<string, WorkoutSession>,
  endDateKey: string
): TargetMuscleSummary[] {
  const windowDates = new Set(getLocalDateWindow(endDateKey, 7));
  const exercisesByMuscle = new Map<MuscleGroup, Set<string>>();

  for (const w of Object.values(workouts)) {
    if (!windowDates.has(w.date)) continue;
    for (const ex of w.exercises) {
      const hasHardSet = ex.sets.some((s) => s.completed && s.setType !== 'warmup');
      if (!hasHardSet) continue;
      for (const muscle of [ex.primaryMuscle, ...(ex.secondaryMuscles || [])]) {
        const set = exercisesByMuscle.get(muscle) || new Set<string>();
        set.add(ex.exerciseId);
        exercisesByMuscle.set(muscle, set);
      }
    }
  }

  return computeWeeklyMuscleVolume(workouts, endDateKey)
    .filter((v) => v.completedSets > 0)
    .map((v) => ({
      muscle: v.muscle,
      label: v.label,
      exerciseCount: exercisesByMuscle.get(v.muscle)?.size ?? 0,
      weeklySets: v.completedSets,
    }))
    .sort((a, b) => b.weeklySets - a.weeklySets || a.label.localeCompare(b.label));
}

// ----------------------------------------------------------------------------
// Multi-week RIR progression cards (docs/design.md)
// ----------------------------------------------------------------------------

/** Planned RIR taper across a 3-week block: moderate → hard → near failure. */
export const RIR_BLOCK_TAPER = [3, 2, 1] as const;

/** Working sets per exercise, matching what a launched session starts with. */
export const PLANNED_SETS_PER_EXERCISE = 3;

export interface RirWeekPlan {
  week: number;
  rir: number;
  sets: { setNumber: number; repRange: [number, number] }[];
}

export function buildRirBlock(
  exercise: Pick<ExerciseDefinition, 'defaultRepRange'>,
  weeks: number = RIR_BLOCK_TAPER.length,
  setsPerWeek: number = PLANNED_SETS_PER_EXERCISE
): RirWeekPlan[] {
  return Array.from({ length: Math.max(0, weeks) }, (_, i) => ({
    week: i + 1,
    rir: RIR_BLOCK_TAPER[Math.min(i, RIR_BLOCK_TAPER.length - 1)],
    sets: Array.from({ length: Math.max(0, setsPerWeek) }, (_, s) => ({
      setNumber: s + 1,
      repRange: exercise.defaultRepRange,
    })),
  }));
}

/** Badge colours from `src/styles/tokens.css`: 0–1 RIR red, 2 amber, 3+ yellow with dark ink. */
export function rirBadgeColors(rir: number): { background: string; ink: string } {
  if (rir <= 1) return { background: 'var(--color-rir-1)', ink: 'var(--color-on-ink)' };
  if (rir === 2) return { background: 'var(--color-rir-2)', ink: 'var(--color-on-ink)' };
  return { background: 'var(--color-rir-3)', ink: 'var(--color-on-ink)' };
}

/**
 * MET-based Cardio Expenditure Calculator:
 *   kcal = MET * 3.5 * weightKg / 200 * durationMinutes
 */
export const CARDIO_MODALITIES: Record<
  CardioEntry['modality'],
  { label: string; metLow: number; metModerate: number; metVigorous: number }
> = {
  incline_walk: { label: 'Incline Treadmill Walk', metLow: 4.5, metModerate: 6.2, metVigorous: 7.8 },
  indoor_cycling: { label: 'Indoor Cycling / Spin', metLow: 5.5, metModerate: 7.5, metVigorous: 10.5 },
  running: { label: 'Outdoor / Treadmill Run', metLow: 7.0, metModerate: 9.8, metVigorous: 12.2 },
  rowing: { label: 'Ergometer Rowing', metLow: 5.8, metModerate: 8.5, metVigorous: 11.5 },
  elliptical: { label: 'Elliptical Trainer', metLow: 4.8, metModerate: 6.5, metVigorous: 8.4 },
  pickup_sports: { label: 'Pickup Basketball / Sports', metLow: 5.5, metModerate: 8.0, metVigorous: 10.0 },
  hiit: { label: 'HIIT Conditioning', metLow: 7.0, metModerate: 9.5, metVigorous: 12.0 },
  yoga_mobility: { label: 'Yoga & Active Mobility', metLow: 2.5, metModerate: 3.5, metVigorous: 4.5 },
};

export function estimateCardioCalories(params: {
  modality: CardioEntry['modality'];
  intensity: CardioEntry['intensity'];
  durationMinutes: number;
  weightKg: number;
}): { metValue: number; estimatedCaloriesBurned: number } {
  const cfg = CARDIO_MODALITIES[params.modality];
  const metValue =
    params.intensity === 'low'
      ? cfg.metLow
      : params.intensity === 'vigorous'
        ? cfg.metVigorous
        : cfg.metModerate;
  const kcal = Math.round(((metValue * 3.5 * params.weightKg) / 200) * params.durationMinutes);
  return { metValue, estimatedCaloriesBurned: Math.max(1, kcal) };
}

/**
 * Progressive Overload Suggestion Engine for the Workout Coach Bot:
 * - If all working sets hit top of target rep range at >= 2 RIR -> recommend +2.5–5 lbs (+1.25–2.5 kg)
 * - Otherwise -> recommend +1–2 reps at current load
 */
export interface OverloadSuggestion {
  exerciseId: string;
  exerciseName: string;
  action: 'increase_load' | 'increase_reps' | 'hold_technique';
  recommendedWeightKg: number;
  recommendedReps: number;
  rationale: string;
}

export function computeProgressiveOverload(
  exercise: LoggedExercise,
  unitSystem: UnitSystem = 'imperial'
): OverloadSuggestion {
  const working = exercise.sets.filter((s) => s.completed && s.setType !== 'warmup');
  const [minRep, maxRep] = exercise.targetRepRange;

  if (working.length === 0) {
    return {
      exerciseId: exercise.exerciseId,
      exerciseName: exercise.name,
      action: 'hold_technique',
      recommendedWeightKg: exercise.sets[0]?.weightKg || 20,
      recommendedReps: minRep,
      rationale: 'Log at least one completed working set to calibrate next-session progression.',
    };
  }

  const avgWeightKg = working.reduce((s, x) => s + x.weightKg, 0) / working.length;
  const minLoggedReps = Math.min(...working.map((s) => s.reps));
  const avgRir =
    working.reduce((s, x) => s + (typeof x.rir === 'number' ? x.rir : 2), 0) / working.length;

  const isHitTopRangeWithReserve = minLoggedReps >= maxRep && avgRir >= 2;
  if (isHitTopRangeWithReserve) {
    const stepLbs = avgWeightKg >= 60 ? 5 : 2.5;
    const incrementKg = unitSystem === 'imperial' ? lbsToKg(stepLbs) : avgWeightKg >= 60 ? 2.5 : 1.25;
    const nextWeightKg = Math.round((avgWeightKg + incrementKg) * 4) / 4;
    const dispStep = unitSystem === 'imperial' ? `+${stepLbs} lb` : `+${avgWeightKg >= 60 ? 2.5 : 1.25} kg`;
    return {
      exerciseId: exercise.exerciseId,
      exerciseName: exercise.name,
      action: 'increase_load',
      recommendedWeightKg: nextWeightKg,
      recommendedReps: minRep,
      rationale: `You cleared ${maxRep} reps across working sets with ~${avgRir.toFixed(1)} RIR in reserve. Progress load by ${dispStep} and reset reps to ${minRep}.`,
    };
  }

  if (avgRir < 1) {
    return {
      exerciseId: exercise.exerciseId,
      exerciseName: exercise.name,
      action: 'hold_technique',
      recommendedWeightKg: Math.round(avgWeightKg * 4) / 4,
      recommendedReps: minLoggedReps,
      rationale: `Working sets were near failure (${avgRir.toFixed(1)} RIR). Hold current load next session to consolidate form and recovery.`,
    };
  }

  const nextReps = Math.min(maxRep, minLoggedReps + 1);
  return {
    exerciseId: exercise.exerciseId,
    exerciseName: exercise.name,
    action: 'increase_reps',
    recommendedWeightKg: Math.round(avgWeightKg * 4) / 4,
    recommendedReps: nextReps,
    rationale: `Build rep density at current weight: aim for +1–2 reps (target ${nextReps} reps at ~2 RIR) before increasing load.`,
  };
}

/**
 * Deterministic rule-based Workout Coach Bot responder (used standalone or as offline fallback for Gemini).
 */
export function buildRuleBasedCoachReply(params: {
  prompt: string;
  activeWorkout: WorkoutSession | null;
  gymEquipment: EquipmentId[];
  weeklyVolume: MuscleVolumeLandmark[];
  unitSystem: UnitSystem;
  customExercises?: ExerciseDefinition[];
}): {
  content: string;
  suggestedSwap?: { fromExerciseId: string; toExercise: ExerciseDefinition };
} {
  const { prompt, activeWorkout, gymEquipment, weeklyVolume, unitSystem, customExercises = [] } = params;
  const q = prompt.toLowerCase();
  const allEx = [...EXERCISE_LIBRARY, ...customExercises];

  // 1. Exercise swap / joint discomfort / missing equipment
  if (q.includes('swap') || q.includes('hurt') || q.includes('pain') || q.includes('shoulder') || q.includes('knee') || q.includes('taken') || q.includes('equipment')) {
    const targetEx =
      activeWorkout?.exercises.find((e) => q.includes(e.name.toLowerCase().split(' ')[0])) ||
      activeWorkout?.exercises[0];
    if (targetEx) {
      const alts = getSwapAlternatives(targetEx.exerciseId, allEx, gymEquipment, 3);
      if (alts.length > 0) {
        return {
          content: `Smart swap options for **${targetEx.name}** matched to your active Gym Profile:\n${alts
            .map((a, i) => `${i + 1}. **${a.name}** (${a.defaultRepRange[0]}–${a.defaultRepRange[1]} reps) — ${a.cues || 'Joint-friendly pattern match'}`)
            .join('\n')}\n\nTap below to swap directly into your active session.`,
          suggestedSwap: { fromExerciseId: targetEx.exerciseId, toExercise: alts[0] },
        };
      }
    }
    return {
      content:
        'Open any exercise card and tap **Swap** for instant equipment-filtered alternatives that match the same primary muscle and movement pattern.',
    };
  }

  // 2. Progressive overload / next session targets
  if (q.includes('overload') || q.includes('weight') || q.includes('progress') || q.includes('next')) {
    if (activeWorkout && activeWorkout.exercises.length > 0) {
      const lines = activeWorkout.exercises.slice(0, 4).map((ex) => {
        const sug = computeProgressiveOverload(ex, unitSystem);
        const wDisp =
          unitSystem === 'imperial'
            ? `${Math.round(kgToLbs(sug.recommendedWeightKg))} lb`
            : `${sug.recommendedWeightKg} kg`;
        return `• **${ex.name}**: ${wDisp} × ${sug.recommendedReps} — ${sug.rationale}`;
      });
      return {
        content: `Progressive overload plan from your current session:\n${lines.join('\n')}`,
      };
    }
    return {
      content:
        'Start or log a workout and I will compute exercise-by-exercise load (+2.5–5 lb) and rep (+1–2 rep) progressions whenever you clear the top of your rep range at ≥ 2 RIR.',
    };
  }

  // 3. Volume / recovery / MEV-MAV-MRV
  if (q.includes('volume') || q.includes('recover') || q.includes('fatigue') || q.includes('sets') || q.includes('mev') || q.includes('mrv')) {
    const lowMuscles = weeklyVolume.filter((m) => m.zone === 'below_mev').slice(0, 3);
    const highMuscles = weeklyVolume.filter((m) => m.zone === 'above_mrv' || m.zone === 'mav_to_mrv').slice(0, 3);
    const parts: string[] = ['**7-Day Volume & Recovery Telemetry:**'];
    if (lowMuscles.length > 0) {
      parts.push(
        `• Opportunity to add 2–4 hard sets: ${lowMuscles.map((m) => `${m.label} (${m.completedSets}/${m.mev} MEV)`).join(', ')}.`
      );
    }
    if (highMuscles.length > 0) {
      parts.push(
        `• High stimulus / monitor recovery: ${highMuscles.map((m) => `${m.label} (${m.completedSets}/${m.mrv} MRV)`).join(', ')}.`
      );
    }
    if (lowMuscles.length === 0 && highMuscles.length === 0) {
      parts.push('All primary muscle groups are tracking cleanly inside your MEV–MAV hypertrophy sweet spot.');
    }
    return { content: parts.join('\n') };
  }

  // 4. General / routine guidance
  return {
    content:
      'I can help you **progress loads** (+2.5–5 lb at ≥2 RIR), **swap exercises** for missing gym gear or joint comfort, **plan warm-up ramps**, or audit your **weekly MEV/MAV/MRV volume**. Try asking: *"Suggest progressive overload for today"* or *"Swap my first exercise for dumbbells"*.',
  };
}

// ----------------------------------------------------------------------------
// Active Workout Logger Parity helpers (Issue #24)
// ----------------------------------------------------------------------------

export function formatElapsedSessionTime(startedAt: number, nowMs: number): string {
  const totalSeconds = Math.max(0, Math.floor((nowMs - startedAt) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export function getPreviousExerciseSets(
  exerciseId: string,
  historicalWorkouts: WorkoutSession[],
  currentSessionId?: string
): WorkoutSet[] {
  const sorted = [...historicalWorkouts]
    .filter((w) => w.id !== currentSessionId)
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        (b.completedAt ?? b.updatedAt ?? 0) - (a.completedAt ?? a.updatedAt ?? 0)
    );

  for (const w of sorted) {
    const match = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (!match) continue;
    const working = match.sets.filter((s) => s.completed && s.setType !== 'warmup');
    if (working.length > 0) return working;
    const anyDone = match.sets.filter((s) => s.completed);
    if (anyDone.length > 0) return anyDone;
  }
  return [];
}

export function formatPreviousSetLabel(
  set: WorkoutSet | undefined,
  unitSystem: UnitSystem
): string {
  if (!set) return '—';
  return `${displayWeightValue(set.weightKg, unitSystem, 1)}×${set.reps}`;
}

export function cycleRirValue(current?: number): number {
  const val = typeof current === 'number' && Number.isFinite(current) ? Math.round(current) : 2;
  switch (val) {
    case 3:
      return 2;
    case 2:
      return 1;
    case 1:
      return 0;
    case 0:
      return 4;
    default:
      return 3;
  }
}

export function getTechniqueMeta(
  setType: SetType,
  supersetGroup?: string
): { badge: string; label: string; tip: string } | null {
  switch (setType) {
    case 'superset': {
      const grp = supersetGroup ? `-${supersetGroup}` : '';
      return {
        badge: `SS${grp}`,
        label: supersetGroup ? `Superset ${supersetGroup}` : 'Superset',
        tip: 'Pair with the next exercise in this group before taking a full rest.',
      };
    }
    case 'myoreps':
      return {
        badge: 'MYO',
        label: 'Myoreps',
        tip: 'Take the activation set near failure, rest 15–20s, then hit 3–5 mini-set reps.',
      };
    case 'partial':
      return {
        badge: 'P',
        label: 'Partials',
        tip: 'After full ROM failure, extend the set with controlled lengthened-range partials.',
      };
    default:
      return null;
  }
}

export function syncModalStepsState(
  prevKey: string,
  nextKey: string,
  currentSteps: number,
  storedSteps: number
): { key: string; steps: number } {
  if (prevKey !== nextKey) {
    return { key: nextKey, steps: storedSteps };
  }
  return { key: prevKey, steps: currentSteps };
}

export function resolveExerciseById(
  id: string,
  customExercises?: Record<string, ExerciseDefinition>
): ExerciseDefinition | undefined {
  return customExercises?.[id] ?? EXERCISE_BY_ID[id];
}

/** The session for this weekday, or else the next one coming up. */
export function pickPlannedDay(days: SplitDayPlan[], weekday: number): SplitDayPlan | undefined {
  const wait = (d: SplitDayPlan) => (typeof d.dayOfWeek === 'number' ? (d.dayOfWeek - weekday + 7) % 7 : 7);
  return [...days].sort((a, b) => wait(a) - wait(b))[0];
}

export function resolveSplitExercises(
  exerciseIds: string[] | undefined,
  customExercises?: Record<string, ExerciseDefinition>
): ExerciseDefinition[] {
  return (exerciseIds || [])
    .map((id) => resolveExerciseById(id, customExercises))
    .filter((e): e is ExerciseDefinition => Boolean(e));
}
