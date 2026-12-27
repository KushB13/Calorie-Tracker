import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { computeWorkoutMetrics, detectSessionPRs } from '@/lib/fitnessEngine';
import { recordSetId, recordWords, summarizeWorkout } from '@/lib/workoutSummary';
import { useAppStore } from '@/store/useAppStore';
import type { LoggedExercise, WorkoutSession, WorkoutSet } from '@/types';

type Lift = [weightKg: number, reps: number, type?: WorkoutSet['setType'], completed?: boolean];

const exercise = (exerciseId: string, lifts: Lift[]): LoggedExercise => ({
  id: `log_${exerciseId}`,
  exerciseId,
  name: exerciseId,
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  targetRepRange: [5, 8],
  restSeconds: 120,
  sets: lifts.map(([weightKg, reps, setType = 'working', completed = true], i) => ({
    id: `${exerciseId}_${i}`,
    setNumber: i + 1,
    weightKg,
    reps,
    setType,
    completed,
  })),
});

const workout = (id: string, startedAt: number, exercises: LoggedExercise[], name = 'Upper'): WorkoutSession => ({
  id,
  date: '2026-12-20',
  gymProfileId: 'gym',
  splitDayName: name,
  startedAt,
  durationMinutes: 40,
  exercises,
  prsHit: [],
  updatedAt: startedAt,
  ...computeWorkoutMetrics(exercises),
});

const all = (...list: WorkoutSession[]) => Object.fromEntries(list.map((w) => [w.id, w]));

describe('records in plain words', () => {
  const before = workout('a', 1, [exercise('barbell_bench_press', [[100, 5]])]);
  const recordOf = (lifts: Lift[], id = 'barbell_bench_press', past = before) => {
    const ex = exercise(id, lifts);
    const [pr] = detectSessionPRs(workout('b', 2, [ex]), [past], 'metric');
    return { ex, pr };
  };

  it('says what is new and what it was', () => {
    const { pr } = recordOf([[110, 5]]);
    expect(recordWords(pr, 'metric')).toEqual({ name: 'Best single', now: '128 kg', before: '117' });
    expect(recordWords(pr, 'imperial')).toEqual({ name: 'Best single', now: '283 lb', before: '257' });
    expect(recordWords(recordOf([[80, 7]]).pr, 'metric')).toEqual({ name: 'Best set total', now: '560 kg', before: '500' });
    for (const lifts of [[[110, 5]], [[80, 7]]] as Lift[][]) {
      expect(recordOf(lifts).pr.label).not.toMatch(/e1RM|PR\b/);
    }
  });

  it('never shows the same number twice for a small step', () => {
    const { pr } = recordOf([[100.2, 5]]);
    const words = recordWords(pr, 'metric');
    expect(words.now).not.toBe(`${words.before} kg`);
  });

  it('counts a hold in seconds and a carry by its weight', () => {
    const held = workout('a', 1, [exercise('weighted_plank', [[10, 40]])]);
    expect(recordWords(recordOf([[10, 55]], 'weighted_plank', held).pr, 'metric')).toEqual({
      name: 'Longest hold',
      now: '55 seconds',
      before: '40',
    });
    const heavier = recordOf([[15, 30]], 'weighted_plank', held);
    expect(recordWords(heavier.pr, 'metric')).toEqual({ name: 'Heaviest', now: '15 kg', before: '10' });
    expect(recordSetId(heavier.ex, heavier.pr)).toBe('weighted_plank_0');
  });

  it('ignores a hold of no seconds, however heavy', () => {
    const empty = workout('a', 1, [exercise('weighted_plank', [[10, 40], [50, 0]])]);
    expect(recordWords(recordOf([[15, 30]], 'weighted_plank', empty).pr, 'metric').name).toBe('Heaviest');
  });

  it('points at the set that did it, never at a warm-up', () => {
    const { ex, pr } = recordOf([[110, 5, 'warmup'], [100, 5], [110, 5]]);
    expect(recordSetId(ex, pr)).toBe('barbell_bench_press_2');
    expect(recordSetId(ex, undefined)).toBeUndefined();
  });
});

describe('the summary of a workout', () => {
  const last = workout('last', 10, [exercise('bench', [[100, 5], [100, 5]])]);

  it('is as thick as the sets done, and leaves out what was not started', () => {
    const now = workout('now', 20, [
      exercise('bench', [[100, 5], [100, 5, 'working', false]]),
      exercise('row', [[60, 8, 'working', false]]),
    ]);
    const s = summarizeWorkout(now, all(last, now));
    expect(s.layers.map((l) => [l.name, l.sets])).toEqual([['bench', 1]]);
    expect(s.sets).toBe(1);
  });

  it('says how much more than last time, and never says less', () => {
    const more = workout('now', 20, [exercise('bench', [[120, 5], [120, 5]])]);
    const less = workout('now', 20, [exercise('bench', [[50, 5]])]);
    expect(summarizeWorkout(more, all(last, more)).moreKg).toBe(200);
    expect(summarizeWorkout(less, all(last, less)).moreKg).toBeNull();
    expect(summarizeWorkout(more, all(more)).moreKg).toBeNull();
  });

  it('compares with the workout of the same name before it, even when opened later', () => {
    const now = workout('now', 20, [exercise('bench', [[120, 5], [120, 5]])]);
    const other = workout('legs', 15, [exercise('squat', [[10, 5]])], 'Lower');
    const later = workout('later', 30, [exercise('bench', [[200, 5]])]);
    expect(summarizeWorkout(now, all(last, other, now, later)).moreKg).toBe(200);
  });
});

describe('what comes after Finish', () => {
  const store = () => useAppStore.getState();
  beforeEach(() => store().resetWorkspaceOnSignOut());
  afterEach(() => store().resetWorkspaceOnSignOut());

  it('opens the summary once, and any new workout closes it', () => {
    store().startWorkoutSession(workout('w1', Date.now(), [exercise('bench', [[100, 5]])]));
    store().finishActiveWorkout();
    expect(store().finishedWorkout).toEqual({ id: 'w1', played: false });
    store().markFinishedPlayed();
    expect(store().finishedWorkout).toEqual({ id: 'w1', played: true });
    store().startWorkoutSession(workout('w2', Date.now(), []));
    expect(store().finishedWorkout).toBeNull();
  });

  it('has nothing to show for a workout with no sets done', () => {
    store().startWorkoutSession(workout('w1', Date.now(), [exercise('bench', [[100, 5, 'working', false]])]));
    store().finishActiveWorkout();
    expect(store().finishedWorkout).toBeNull();
    expect(store().workouts.w1).toBeDefined();
  });
});
