/** What a finished workout has to say for itself. Pure, so every line can be tested. */
import { bestLift } from '@/lib/fitnessEngine';
import { isTimed } from '@/lib/trainingPlan';
import type { LoggedExercise, PRBadge, UnitSystem, WorkoutSession } from '@/types';
import { kgToLbs } from '@/utils/units';

export interface RecordWords {
  name: string;
  now: string;
  before: string;
}

/** A record in plain words, with the new and the old best. */
export function recordWords(pr: PRBadge, unitSystem: UnitSystem): RecordWords {
  if (pr.type === 'rep') {
    return isTimed(pr.exerciseId)
      ? { name: 'Longest hold', now: `${pr.value} seconds`, before: `${pr.previousValue}` }
      : { name: 'Most reps at this weight', now: `${pr.value}`, before: `${pr.previousValue}` };
  }
  const unit = unitSystem === 'imperial' ? 'lb' : 'kg';
  const amount = (kg: number, digits: number) =>
    (unitSystem === 'imperial' ? kgToLbs(kg) : kg).toLocaleString('en-US', {
      maximumFractionDigits: digits,
    });
  // Whole numbers, unless a small step would then look like no step at all
  const digits = amount(pr.value, 0) === amount(pr.previousValue, 0) ? 1 : 0;
  return {
    name:
      pr.type === 'volume' ? 'Best set total' : isTimed(pr.exerciseId) ? 'Heaviest' : 'Best single',
    now: `${amount(pr.value, digits)} ${unit}`,
    before: amount(pr.previousValue, digits),
  };
}

/** The set that made the record, so the vein runs through the right layer. */
export function recordSetId(exercise: LoggedExercise, pr: PRBadge | undefined): string | undefined {
  if (!pr) return undefined;
  const reached = exercise.sets.find((s) => {
    if (!s.completed || s.setType === 'warmup') return false;
    if (pr.type === 'rep') return s.reps === pr.value;
    const value = pr.type === 'e1rm' ? bestLift(exercise.exerciseId, s) : s.weightKg * s.reps;
    return Math.abs(value - pr.value) < 0.001;
  });
  return reached?.id;
}

export interface WorkoutSummaryData {
  layers: { id: string; name: string; sets: number; record: boolean }[];
  sets: number;
  minutes: number;
  volumeKg: number;
  records: PRBadge[];
  /** Weight lifted beyond the last workout of the same name. Only ever more: less is not a result. */
  moreKg: number | null;
}

const doneSets = (w: WorkoutSession) =>
  w.exercises.reduce((sum, ex) => sum + ex.sets.filter((s) => s.completed).length, 0);

export function summarizeWorkout(
  workout: WorkoutSession,
  workouts: Record<string, WorkoutSession>
): WorkoutSummaryData {
  const records = workout.prsHit ?? [];
  const layers = workout.exercises
    .map((ex) => ({
      id: ex.id,
      name: ex.name,
      sets: ex.sets.filter((s) => s.completed).length,
      record: records.some((pr) => pr.exerciseId === ex.exerciseId),
    }))
    .filter((layer) => layer.sets > 0);
  const last = Object.values(workouts)
    .filter(
      (w) =>
        w.id !== workout.id &&
        w.splitDayName === workout.splitDayName &&
        w.startedAt < workout.startedAt &&
        doneSets(w) > 0
    )
    .sort((a, b) => b.startedAt - a.startedAt)[0];
  const more = last ? workout.totalVolumeKg - last.totalVolumeKg : 0;
  return {
    layers,
    sets: doneSets(workout),
    minutes: workout.durationMinutes,
    volumeKg: workout.totalVolumeKg,
    records,
    // Less than a kilo is rounding, and a first time with weights has nothing to compare
    moreKg: last && last.totalVolumeKg > 0 && more >= 1 ? more : null,
  };
}
