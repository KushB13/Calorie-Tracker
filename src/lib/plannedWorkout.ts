import { getPreviousExerciseSets, PLANNED_SETS_PER_EXERCISE } from '@/lib/fitnessEngine';
import { trainingProfileFromDoc } from '@/lib/onboardingEngine';
import { suggestStartWeightKg } from '@/lib/trainingPlan';
import type { ExerciseDefinition, ExerciseTarget, LoggedExercise, SplitDayPlan, UserDocument, WorkoutSession } from '@/types';

/** What to aim for on one exercise. Swapped and added ones take the usual sets and reps. */
export function targetForExercise(ex: ExerciseDefinition, day?: Pick<SplitDayPlan, 'targets'>): ExerciseTarget {
  return day?.targets?.[ex.id] ?? { sets: PLANNED_SETS_PER_EXERCISE, reps: ex.defaultRepRange, rir: 2 };
}

/**
 * An exercise ready to log: sets, reps and effort from the plan, and the weight they used last time.
 * With no history it starts from a careful guess for their size and experience.
 */
export function buildPlannedExercise(
  ex: ExerciseDefinition,
  day: Pick<SplitDayPlan, 'targets'> | undefined,
  userDoc: UserDocument,
  workouts: Record<string, WorkoutSession>
): LoggedExercise {
  const target = targetForExercise(ex, day);
  const last = getPreviousExerciseSets(ex.id, Object.values(workouts));
  // Drop sets are lighter on purpose, so they say nothing about where a normal set should start
  const normal = last.filter((s) => s.setType !== 'drop');
  const previous = normal.length > 0 ? normal : last;
  const training = trainingProfileFromDoc(userDoc);
  const firstTimeKg =
    previous.length > 0
      ? 0
      : suggestStartWeightKg(ex, {
          bodyWeightKg: userDoc.profile.currentWeightKg,
          sex: userDoc.profile.sex,
          age: userDoc.profile.age,
          experience: training.experience,
          dumbbells: training.dumbbells,
          unitSystem: userDoc.profile.unitSystem,
        });
  const stamp = Date.now();
  const unique = () => Math.random().toString(36).slice(2, 7);
  return {
    id: `lex_${stamp}_${unique()}`,
    exerciseId: ex.id,
    name: ex.name,
    primaryMuscle: ex.primaryMuscle,
    secondaryMuscles: ex.secondaryMuscles,
    targetRepRange: target.reps,
    restSeconds: ex.defaultRestSeconds,
    sets: Array.from({ length: target.sets }, (_, i) => ({
      id: `set_${stamp}_${i + 1}_${unique()}`,
      setNumber: i + 1,
      // Set for set, so someone who builds up in weight builds up again
      weightKg: previous.length > 0 ? previous[Math.min(i, previous.length - 1)].weightKg : firstTimeKg,
      reps: target.reps[0],
      rir: target.rir,
      setType: 'working' as const,
      completed: false,
    })),
  };
}
