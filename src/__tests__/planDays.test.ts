import { beforeEach, describe, expect, it } from 'vitest';
import { build14DaySampleWorkspace } from './fixtures/sampleWorkspace';
import { EXERCISE_BY_ID, gearWords } from '@/data/exercises';
import { MORE_EXERCISES } from '@/data/moreExercises';
import { addToPlanDay, offerUndoInWorkout, withExercise, withoutExercise } from '@/lib/planDays';
import { buildPlannedExercise } from '@/lib/plannedWorkout';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import type { WorkoutSession } from '@/types';

const zottman = MORE_EXERCISES.find((ex) => ex.name === 'Zottman Curl')!;
const store = useAppStore.getState;
const day = (i = 0) => store().userDoc!.activePlan.splitDays[i];
const undo = () => useToastStore.getState().toast!.action!.run();

beforeEach(() => {
  useAppStore.setState({
    userDoc: build14DaySampleWorkspace().userDoc,
    customExercises: {},
    activeWorkout: null,
    authMode: 'signed_out' as never,
    authUid: null,
  });
  useToastStore.setState({ toast: null });
});

describe('adding an exercise to a day (#107)', () => {
  it('adds it at the end with sets, reps and time, and taking it out puts the day back', () => {
    const before = day();
    const after = withExercise(before, zottman);
    expect(after.targetExerciseIds).toEqual([...before.targetExerciseIds, zottman.id]);
    expect(after.targets?.[zottman.id].reps).toEqual(zottman.defaultRepRange);
    expect(after.estimatedMinutes).toBeGreaterThan(before.estimatedMinutes);
    expect(withExercise(after, zottman)).toBe(after);
    expect(withoutExercise(after, zottman)).toEqual({ ...before, targets: before.targets ?? {} });
    expect(withoutExercise(before, zottman)).toBe(before);
  });

  it('keeps a copy so its name shows without the big list, and changes no other day', () => {
    const [, ...others] = store().userDoc!.activePlan.splitDays;
    addToPlanDay(zottman, day());
    expect(day().targetExerciseIds).toContain(zottman.id);
    expect(store().customExercises[zottman.id].name).toBe('Zottman Curl');
    expect(store().userDoc!.activePlan.splitDays.slice(1)).toEqual(others);
  });

  it('undo takes out only that one, even after another was added', () => {
    const before = day().targetExerciseIds;
    addToPlanDay(zottman, day());
    const undoFirst = useToastStore.getState().toast!.action!.run;
    const other = MORE_EXERCISES.find((ex) => ex.name === 'Seal Row')!;
    addToPlanDay(other, day());
    undoFirst();
    expect(day().targetExerciseIds).toEqual([...before, other.id]);
  });

  it('says nothing when the exercise is already there', () => {
    addToPlanDay(EXERCISE_BY_ID[day().targetExerciseIds[0]], day());
    expect(useToastStore.getState().toast).toBeNull();
  });
});

describe('undo in a workout (#107)', () => {
  const build = (id: string) => buildPlannedExercise(EXERCISE_BY_ID[id], undefined, store().userDoc!, {});
  const session = (exercises: WorkoutSession['exercises'], id = 'w1') =>
    ({ id, date: '2026-12-27', startedAt: 1, exercises }) as unknown as WorkoutSession;

  it('takes out what was added', () => {
    const [bench, row] = [build('barbell_bench_press'), build('barbell_bent_row')];
    useAppStore.setState({ activeWorkout: session([bench, row]) });
    offerUndoInWorkout(row);
    undo();
    expect(store().activeWorkout!.exercises.map((e) => e.id)).toEqual([bench.id]);
  });

  it('swaps back and keeps the sets logged since', () => {
    const bench = build('barbell_bench_press');
    const row = { ...bench, exerciseId: 'barbell_bent_row', name: 'Row', sets: bench.sets.map((s) => ({ ...s, completed: true })) };
    useAppStore.setState({ activeWorkout: session([row]) });
    offerUndoInWorkout(row, bench);
    undo();
    const [now] = store().activeWorkout!.exercises;
    expect(now.exerciseId).toBe('barbell_bench_press');
    expect(now.sets.every((s) => s.completed)).toBe(true);
  });

  it('leaves another workout alone', () => {
    const bench = build('barbell_bench_press');
    useAppStore.setState({ activeWorkout: session([bench]) });
    offerUndoInWorkout(bench);
    useAppStore.setState({ activeWorkout: session([bench], 'w2') });
    undo();
    expect(store().activeWorkout!.exercises).toHaveLength(1);
  });
});

it('says what an exercise takes in words (#107)', () => {
  expect(gearWords(MORE_EXERCISES.find((ex) => ex.name === 'Seal Row')!)).toBe('dumbbells and a bench');
  expect(gearWords(MORE_EXERCISES.find((ex) => ex.name === 'Sled Push')!)).toBe('a sled');
  for (const ex of [...MORE_EXERCISES, ...Object.values(EXERCISE_BY_ID)]) expect(gearWords(ex), ex.name).toBeTruthy();
});
