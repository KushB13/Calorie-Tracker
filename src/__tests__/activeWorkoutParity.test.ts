import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('zustand', async (importOriginal) => {
  const actual = await importOriginal<typeof import('zustand')>();
  return {
    ...actual,
    create: ((initializer?: unknown) => {
      const hook = (actual.create as (init?: unknown) => unknown)(initializer) as {
        (selector?: (s: unknown) => unknown): unknown;
        getState: () => unknown;
      };
      if (typeof initializer !== 'function') {
        return (init: unknown) => {
          const inner = (hook as (i: unknown) => typeof hook)(init);
          const wrapped = ((selector?: (s: unknown) => unknown) =>
            selector ? selector(inner.getState()) : inner.getState()) as typeof inner;
          return Object.assign(wrapped, inner);
        };
      }
      const wrapped = ((selector?: (s: unknown) => unknown) =>
        selector ? selector(hook.getState()) : hook.getState()) as typeof hook;
      return Object.assign(wrapped, hook);
    }) as typeof actual.create,
  };
});

import { ActiveWorkoutLogger } from '@/components/fitness/ActiveWorkoutLogger';
import { CardioLoggerModal } from '@/components/fitness/CardioLoggerModal';
import { ExerciseLibraryModal } from '@/components/fitness/ExerciseLibraryModal';
import { WorkoutHistoryDetailModal } from '@/components/fitness/WorkoutHistoryDetailModal';
import { build14DaySampleWorkspace, loadSampleWorkspace } from './fixtures/sampleWorkspace';
import {
  cycleRirValue,
  formatElapsedSessionTime,
  formatPreviousSetLabel,
  getPreviousExerciseSets,
  getTechniqueMeta,
  syncModalStepsState,
} from '@/lib/fitnessEngine';
import { useAppStore } from '@/store/useAppStore';
import type { ExerciseDefinition, WorkoutSession } from '@/types';

describe('Active Workout Logger Parity (#24)', () => {
  beforeEach(() => {
    const snap = build14DaySampleWorkspace();
    loadSampleWorkspace(snap);
  });

  it('formats elapsed session duration including hours and clamps negative diffs', () => {
    expect(formatElapsedSessionTime(1000, 500)).toBe('00:00');
    expect(formatElapsedSessionTime(0, 65_000)).toBe('01:05');
    expect(formatElapsedSessionTime(0, 3_661_000)).toBe('1:01:01');
  });

  it('looks up most recent previous sets and formats labels cleanly', () => {
    const older: WorkoutSession = {
      id: 'w_old',
      date: '2026-12-01',
      gymProfileId: 'g1',
      splitDayName: 'Push A',
      startedAt: 1000,
      durationMinutes: 45,
      totalVolumeKg: 1000,
      hardSetsCount: 1,
      prsHit: [],
      updatedAt: 1000,
      exercises: [
        {
          id: 'e1',
          exerciseId: 'barbell_bench_press',
          name: 'Barbell Bench Press',
          primaryMuscle: 'chest',
          secondaryMuscles: ['triceps'],
          targetRepRange: [6, 10],
          restSeconds: 120,
          sets: [
            { id: 's1', setNumber: 1, weightKg: 60, reps: 8, rir: 2, setType: 'working', completed: true },
          ],
        },
      ],
    };
    const newer: WorkoutSession = {
      ...older,
      id: 'w_new',
      date: '2026-12-08',
      updatedAt: 2000,
      exercises: [
        {
          ...older.exercises[0],
          sets: [
            { id: 'wu', setNumber: 1, weightKg: 40, reps: 8, setType: 'warmup', completed: true },
            { id: 's2', setNumber: 2, weightKg: 70, reps: 6, rir: 1, setType: 'working', completed: true },
          ],
        },
      ],
    };

    const prevSets = getPreviousExerciseSets('barbell_bench_press', [older, newer], 'w_live');
    expect(prevSets).toHaveLength(1);
    expect(prevSets[0].weightKg).toBe(70);
    expect(formatPreviousSetLabel(prevSets[0], 'metric')).toBe('70×6');
    expect(formatPreviousSetLabel(undefined, 'metric')).toBe('—');
  });

  it('cycles RIR values, resolves technique metadata, and syncs CardioLoggerModal steps state', () => {
    expect(cycleRirValue(3)).toBe(2);
    expect(cycleRirValue(2)).toBe(1);
    expect(cycleRirValue(1)).toBe(0);
    expect(cycleRirValue(0)).toBe(4);
    expect(cycleRirValue(4)).toBe(3);

    expect(getTechniqueMeta('superset', 'A')?.badge).toBe('SS-A');
    expect(getTechniqueMeta('myoreps')?.badge).toBe('MYO');
    expect(getTechniqueMeta('partial')?.badge).toBe('P');
    expect(getTechniqueMeta('working')).toBeNull();

    expect(syncModalStepsState('true:2026-12-18:8000', 'true:2026-12-19:11200', 8000, 11200)).toEqual({
      key: 'true:2026-12-19:11200',
      steps: 11200,
    });
    expect(syncModalStepsState('true:2026-12-19:11200', 'true:2026-12-19:11200', 9500, 11200)).toEqual({
      key: 'true:2026-12-19:11200',
      steps: 9500,
    });
  });

  it('supports deleteCustomExercise in store', () => {
    const ex: ExerciseDefinition = {
      id: 'custom_ex_test',
      name: 'Cable Y-Raise',
      primaryMuscle: 'shoulders',
      secondaryMuscles: [],
      movementPattern: 'pull',
      equipment: ['cables_machines'],
      isCompound: false,
      defaultRepRange: [12, 16],
      defaultRestSeconds: 60,
      isCustom: true,
    };
    useAppStore.getState().saveCustomExercise(ex);
    expect(useAppStore.getState().customExercises[ex.id]).toBeDefined();
    useAppStore.getState().deleteCustomExercise(ex.id);
    expect(useAppStore.getState().customExercises[ex.id]).toBeUndefined();
  });

  it('renders ActiveWorkoutLogger, WorkoutHistoryDetailModal, CardioLoggerModal, and ExerciseLibraryModal cleanly', () => {
    const s = useAppStore.getState();
    const sampleWorkout = Object.values(s.workouts)[0];
    const loggerHtml = renderToStaticMarkup(
      React.createElement(ActiveWorkoutLogger, {
        session: sampleWorkout,
        onOpenExercisePicker: () => {},
      })
    );
    expect(loggerHtml).toContain('Session elapsed time');
    expect(loggerHtml).toContain('Workout exercises carousel');
    expect(loggerHtml).toContain('Info');
    expect(loggerHtml).toContain('Targets');
    expect(loggerHtml).toContain('Group');

    const detailHtml = renderToStaticMarkup(
      React.createElement(WorkoutHistoryDetailModal, {
        workout: sampleWorkout,
        unitSystem: 'imperial',
        onDelete: () => {},
        onClose: () => {},
      })
    );
    expect(detailHtml).toContain('Delete workout');

    const cardioHtml = renderToStaticMarkup(
      React.createElement(CardioLoggerModal, { open: true, onClose: () => {} })
    );
    expect(cardioHtml).toContain('aria-label="Add cardio"');

    const libHtml = renderToStaticMarkup(
      React.createElement(ExerciseLibraryModal, {
        open: true,
        onClose: () => {},
        gymEquipment: ['dumbbells', 'cables_machines', 'bodyweight'],
        onSelectExercise: () => {},
      })
    );
    expect(libHtml).toContain('aria-label="Search exercises"');
  });
});
