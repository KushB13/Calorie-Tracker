import { computeWorkoutMetrics } from '@/lib/fitnessEngine';
import { targetForExercise } from '@/lib/plannedWorkout';
import { keepExercise } from '@/lib/moreExercises';
import { minutesFor } from '@/lib/trainingPlan';
import { offerUndo } from '@/lib/undo';
import { useAppStore } from '@/store/useAppStore';
import type { ExerciseDefinition, LoggedExercise, SplitDayPlan } from '@/types';

/** The day with one more exercise at the end, and the time it takes. */
export function withExercise(day: SplitDayPlan, ex: ExerciseDefinition): SplitDayPlan {
  if (day.targetExerciseIds.includes(ex.id)) return day;
  const target = targetForExercise(ex);
  return {
    ...day,
    targetExerciseIds: [...day.targetExerciseIds, ex.id],
    targets: { ...day.targets, [ex.id]: target },
    estimatedMinutes: day.estimatedMinutes + Math.round(minutesFor(ex, target)),
  };
}

/** The day without it. Everything else on the day stays as it is. */
export function withoutExercise(day: SplitDayPlan, ex: ExerciseDefinition): SplitDayPlan {
  if (!day.targetExerciseIds.includes(ex.id)) return day;
  const { [ex.id]: target = targetForExercise(ex), ...targets } = day.targets ?? {};
  return {
    ...day,
    targetExerciseIds: day.targetExerciseIds.filter((id) => id !== ex.id),
    targets,
    estimatedMinutes: Math.max(5, day.estimatedMinutes - Math.round(minutesFor(ex, target))),
  };
}

function changeDay(dayId: string, change: (day: SplitDayPlan) => SplitDayPlan): boolean {
  const { userDoc, saveUserDocument } = useAppStore.getState();
  const day = userDoc?.activePlan.splitDays.find((d) => d.id === dayId);
  if (!userDoc || !day) return false;
  const next = change(day);
  if (next === day) return false;
  saveUserDocument({
    ...userDoc,
    activePlan: {
      ...userDoc.activePlan,
      splitDays: userDoc.activePlan.splitDays.map((d) => (d.id === dayId ? next : d)),
    },
  });
  return true;
}

/** Puts an exercise at the end of a day in their plan, with a way back. */
export function addToPlanDay(ex: ExerciseDefinition, day: SplitDayPlan): void {
  keepExercise(ex);
  if (!changeDay(day.id, (d) => withExercise(d, ex))) return;
  offerUndo(`Added to ${day.name}`, () => void changeDay(day.id, (d) => withoutExercise(d, ex)));
}

/** Offers a way back after an exercise joined the workout, or took the place of `before`. */
export function offerUndoInWorkout(added: LoggedExercise, before?: LoggedExercise): void {
  const { activeWorkout, updateActiveWorkout } = useAppStore.getState();
  const workoutId = activeWorkout?.id;
  offerUndo(before ? `Swapped for ${added.name}` : `${added.name} added`, () => {
    if (!workoutId || useAppStore.getState().activeWorkout?.id !== workoutId) return;
    updateActiveWorkout((cur) => {
      const exercises = before
        ? // The sets stay: anything logged since the swap is kept
          cur.exercises.map((e) => (e.id === added.id ? { ...before, sets: e.sets } : e))
        : cur.exercises.filter((e) => e.id !== added.id);
      return { ...cur, exercises, ...computeWorkoutMetrics(exercises) };
    });
  });
}
