import { beforeEach, describe, expect, it, vi } from 'vitest';

const disk = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => void disk.set(k, v),
  removeItem: (k: string) => void disk.delete(k),
});
vi.mock('@/services/firestoreSync', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/firestoreSync')>()),
  syncWorkout: vi.fn(async () => {}),
}));

import { workoutEndTime } from '@/lib/activeWorkoutStorage';
import { useAppStore } from '@/store/useAppStore';
import type { WorkoutSession } from '@/types';

const MIN = 60_000;
const HOUR = 60 * MIN;

function workout(startedAt = Date.now()): WorkoutSession {
  return {
    id: 'w1',
    date: '2026-12-25',
    gymProfileId: 'g',
    splitDayName: 'Push',
    startedAt,
    durationMinutes: 0,
    exercises: ['a', 'b'].map((id) => ({
      id,
      exerciseId: id,
      name: id,
      primaryMuscle: 'chest' as const,
      secondaryMuscles: [],
      targetRepRange: [6, 10] as [number, number],
      restSeconds: 90,
      sets: [{ id: `${id}1`, setNumber: 1, weightKg: 50, reps: 8, rir: 2, setType: 'working' as const, completed: false }],
    })),
    totalVolumeKg: 0,
    hardSetsCount: 0,
    prsHit: [],
    updatedAt: startedAt,
  };
}

const store = () => useAppStore.getState();
const signIn = (uid: string) => store().setAuthSession({ authMode: 'firebase', uid });
/** Memory is empty after a reload. What is on the device stays. */
const reload = () =>
  useAppStore.setState({ authMode: 'initializing', authUid: null, activeWorkout: null, activeExerciseId: null, activeTab: 'hub' });
const tickFirstSet = (completedAt = Date.now()) =>
  store().updateActiveWorkout((w) => ({
    ...w,
    exercises: w.exercises.map((e, i) =>
      i ? e : { ...e, notes: 'Slow down', sets: [{ ...e.sets[0], completed: true, completedAt }] }
    ),
  }));

describe('A workout in progress is kept on the device (#76)', () => {
  beforeEach(() => {
    reload();
    disk.clear();
    useAppStore.setState({ workouts: {} });
    signIn('ann');
  });

  it('comes back after a reload with its sets, notes, start time and exercise', () => {
    store().startWorkoutSession(workout(1000));
    store().setActiveExercise('b');
    tickFirstSet();
    const before = store().activeWorkout;
    reload();
    expect(store().activeWorkout).toBeNull();
    signIn('ann');
    expect(store().activeWorkout).toEqual(before);
    expect(store().activeWorkout!.startedAt).toBe(1000);
    expect(store().activeExerciseId).toBe('b');
    expect(store().activeTab).toBe('fitness');
  });

  it('is cleared by finishing and by discarding', () => {
    for (const end of [() => void store().finishActiveWorkout(), () => store().discardActiveWorkout()]) {
      store().startWorkoutSession(workout());
      expect(disk.size).toBe(1);
      end();
      expect(disk.size).toBe(0);
      reload();
      signIn('ann');
      expect(store().activeWorkout).toBeNull();
      expect(store().activeTab).toBe('hub');
    }
  });

  it('is never shown to another account, and waits for its owner', () => {
    store().startWorkoutSession(workout());
    signIn('bob');
    expect(store().activeWorkout).toBeNull();
    store().startWorkoutSession({ ...workout(), id: 'w2' });
    store().resetWorkspaceOnSignOut();
    expect(store().activeWorkout).toBeNull();
    signIn('ann');
    expect(store().activeWorkout?.id).toBe('w1');
    signIn('bob');
    expect(store().activeWorkout?.id).toBe('w2');
  });

  it('keeps the workout when the same account is set again', () => {
    store().startWorkoutSession(workout());
    store().setAuthSession({ authMode: 'firebase', uid: 'ann', displayName: 'Ann' });
    expect(store().activeWorkout?.id).toBe('w1');
  });

  it('ignores a damaged copy and keeps working when storage is full', () => {
    disk.set('obsidian_active_workout_v1:cat', '{"workout":{"id":"x"}}');
    signIn('cat');
    expect(store().activeWorkout).toBeNull();
    disk.set('obsidian_active_workout_v1:dan', 'not json');
    signIn('dan');
    expect(store().activeWorkout).toBeNull();
    const full = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    store().startWorkoutSession(workout());
    expect(store().activeWorkout?.id).toBe('w1');
    full.mockRestore();
  });

  it('ends a forgotten workout with its last set', () => {
    const start = Date.now() - 20 * HOUR;
    store().startWorkoutSession(workout(start));
    tickFirstSet(start + 40 * MIN);
    expect(store().finishActiveWorkout()!.durationMinutes).toBe(40);
  });

  it('counts a normal workout up to now', () => {
    const w = workout(0);
    expect(workoutEndTime(w, HOUR)).toBe(HOUR);
    // No sets done: however long it was open, it ends when it is finished
    expect(workoutEndTime(w, 5 * HOUR)).toBe(5 * HOUR);
    // A set with no time on it gives nothing to go by
    w.exercises[0].sets[0].completed = true;
    expect(workoutEndTime(w, 5 * HOUR)).toBe(5 * HOUR);
  });
});
