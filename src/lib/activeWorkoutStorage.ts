import type { WorkoutSession } from '@/types';

/**
 * Keeps the workout in progress on this device, so a reload can't lose it (LL-047).
 * Each account has its own key: someone else signing in here never sees it.
 */
export interface SavedActiveWorkout {
  workout: WorkoutSession;
  /** The exercise that was on screen. */
  exerciseId: string | null;
  /** A rest that is still running. */
  rest: { endsAt: number; total: number } | null;
}

const keyFor = (uid: string) => `obsidian_active_workout_v1:${uid}`;

function isWorkout(value: unknown): value is WorkoutSession {
  const w = value as Partial<WorkoutSession> | null | undefined;
  return (
    typeof w?.id === 'string' &&
    typeof w.startedAt === 'number' &&
    Array.isArray(w.exercises) &&
    w.exercises.every((e) => typeof e?.id === 'string' && Array.isArray(e.sets))
  );
}

/** Saves the workout, or clears the saved copy when there is none. */
export function saveActiveWorkout(uid: string, saved: SavedActiveWorkout | null): void {
  try {
    if (saved) globalThis.localStorage?.setItem(keyFor(uid), JSON.stringify(saved));
    else globalThis.localStorage?.removeItem(keyFor(uid));
  } catch {
    // Storage is full or blocked. The workout still works, it just can't survive a reload.
  }
}

export function loadActiveWorkout(uid: string): SavedActiveWorkout | null {
  try {
    const raw = globalThis.localStorage?.getItem(keyFor(uid));
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<SavedActiveWorkout> | null;
    if (!isWorkout(saved?.workout)) return null;
    const rest = saved.rest;
    return {
      workout: saved.workout,
      exerciseId: typeof saved.exerciseId === 'string' ? saved.exerciseId : null,
      rest: typeof rest?.endsAt === 'number' && typeof rest.total === 'number' ? rest : null,
    };
  } catch {
    return null;
  }
}

const FORGOTTEN_AFTER_MS = 3 * 60 * 60 * 1000;

/**
 * When a workout really ended. One left open for hours ended with its last set, not when
 * somebody came back and tapped Finish. With no sets done there is nothing to go by, so it ends now.
 */
export function workoutEndTime(workout: WorkoutSession, now: number): number {
  let last = 0;
  for (const set of workout.exercises.flatMap((e) => e.sets)) {
    if (!set.completed) continue;
    if (!set.completedAt) return now;
    last = Math.max(last, set.completedAt);
  }
  return last > 0 && now - last > FORGOTTEN_AFTER_MS ? last : now;
}
