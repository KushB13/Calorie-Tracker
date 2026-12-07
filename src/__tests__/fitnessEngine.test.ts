import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GYM_PROFILES,
  EXERCISE_LIBRARY,
  getSwapAlternatives,
  isExerciseAvailableInGym,
} from '@/data/exercises';
import {
  calculateBarbellPlates,
  calculateEpleyE1RM,
  computeProgressiveOverload,
  computeWeeklyMuscleVolume,
  detectSessionPRs,
  estimateCardioCalories,
} from '@/lib/fitnessEngine';
import type { LoggedExercise, WorkoutSession } from '@/types';

describe('fitnessEngine — Library, e1RM, PRs, Plates, Volume & Progressive Overload', () => {
  it('provides 120+ exercises with equipment filtering and smart swaps', () => {
    expect(EXERCISE_LIBRARY.length).toBeGreaterThanOrEqual(120);

    const travelGym = DEFAULT_GYM_PROFILES.find((g) => g.id === 'travel_bodyweight')!;
    const bench = EXERCISE_LIBRARY.find((e) => e.id === 'barbell_bench_press')!;
    const pushup = EXERCISE_LIBRARY.find((e) => e.id === 'pushup')!;

    expect(isExerciseAvailableInGym(bench, travelGym.equipment)).toBe(false);
    expect(isExerciseAvailableInGym(pushup, travelGym.equipment)).toBe(true);

    const travelSwaps = getSwapAlternatives('barbell_bench_press', EXERCISE_LIBRARY, travelGym.equipment);
    expect(travelSwaps.length).toBeGreaterThan(0);
    expect(travelSwaps.every((s) => s.primaryMuscle === 'chest')).toBe(true);
  });

  it('computes Epley e1RM and detects e1RM Personal Records cleanly', () => {
    expect(calculateEpleyE1RM(100, 1)).toBe(100);
    expect(calculateEpleyE1RM(100, 10)).toBe(133.3);

    const prevWorkout: WorkoutSession = {
      id: 'w1',
      date: '2026-03-01',
      gymProfileId: 'commercial_gym',
      splitDayName: 'Upper A',
      startedAt: 1,
      durationMinutes: 50,
      totalVolumeKg: 2400,
      hardSetsCount: 3,
      prsHit: [],
      updatedAt: 1,
      exercises: [
        {
          id: 'ex1',
          exerciseId: 'barbell_bench_press',
          name: 'Barbell Bench Press',
          primaryMuscle: 'chest',
          secondaryMuscles: ['triceps', 'shoulders'],
          targetRepRange: [5, 8],
          restSeconds: 150,
          sets: [
            { id: 's1', setNumber: 1, weightKg: 80, reps: 8, rir: 2, setType: 'working', completed: true },
          ],
        },
      ],
    };

    const newWorkout: WorkoutSession = {
      ...prevWorkout,
      id: 'w2',
      date: '2026-03-08',
      exercises: [
        {
          ...prevWorkout.exercises[0],
          sets: [
            { id: 's2', setNumber: 1, weightKg: 85, reps: 8, rir: 2, setType: 'working', completed: true },
          ],
        },
      ],
    };

    const prs = detectSessionPRs(newWorkout, [prevWorkout], 'imperial');
    expect(prs).toHaveLength(1);
    expect(prs[0].type).toBe('e1rm');
    expect(prs[0].value).toBeGreaterThan(prs[0].previousValue);
  });

  it('calculates imperial and metric barbell plates accurately', () => {
    const imp = calculateBarbellPlates(225, 'imperial');
    expect(imp.barWeight).toBe(45);
    expect(imp.achievableWeight).toBe(225);
    expect(imp.platesPerSide).toEqual([{ plate: 45, count: 2 }]);

    const met = calculateBarbellPlates(100, 'metric');
    expect(met.barWeight).toBe(20);
    expect(met.achievableWeight).toBe(100);
    expect(met.platesPerSide).toEqual([
      { plate: 25, count: 1 },
      { plate: 15, count: 1 },
    ]);
  });

  it('triggers load increase progressive overload when top rep range is cleared at >= 2 RIR', () => {
    const exercise: LoggedExercise = {
      id: 'ex_prog',
      exerciseId: 'barbell_bench_press',
      name: 'Barbell Bench Press',
      primaryMuscle: 'chest',
      secondaryMuscles: ['triceps'],
      targetRepRange: [5, 8],
      restSeconds: 150,
      sets: [
        { id: 's1', setNumber: 1, weightKg: 80, reps: 8, rir: 2, setType: 'working', completed: true },
        { id: 's2', setNumber: 2, weightKg: 80, reps: 8, rir: 2.5, setType: 'working', completed: true },
      ],
    };

    const sug = computeProgressiveOverload(exercise, 'imperial');
    expect(sug.action).toBe('increase_load');
    expect(sug.recommendedWeightKg).toBeGreaterThan(80);
    expect(sug.recommendedReps).toBe(5);
  });

  it('counts weekly muscle group volume against MEV/MAV/MRV and computes MET cardio burn', () => {
    const workout: WorkoutSession = {
      id: 'w_vol',
      date: '2026-03-14',
      gymProfileId: 'commercial_gym',
      splitDayName: 'Upper A',
      startedAt: 1,
      durationMinutes: 45,
      totalVolumeKg: 3000,
      hardSetsCount: 6,
      prsHit: [],
      updatedAt: 1,
      exercises: [
        {
          id: 'e1',
          exerciseId: 'barbell_bench_press',
          name: 'Barbell Bench Press',
          primaryMuscle: 'chest',
          secondaryMuscles: ['triceps'],
          targetRepRange: [6, 8],
          restSeconds: 120,
          sets: [
            { id: 'w0', setNumber: 1, weightKg: 40, reps: 10, setType: 'warmup', completed: true },
            { id: 'w1', setNumber: 2, weightKg: 80, reps: 8, setType: 'working', completed: true },
            { id: 'w2', setNumber: 3, weightKg: 80, reps: 8, setType: 'working', completed: true },
            { id: 'w3', setNumber: 4, weightKg: 80, reps: 8, setType: 'working', completed: true },
          ],
        },
      ],
    };

    const volume = computeWeeklyMuscleVolume({ w_vol: workout }, '2026-03-14');
    const chest = volume.find((v) => v.muscle === 'chest')!;
    const triceps = volume.find((v) => v.muscle === 'triceps')!;
    // Warmup set ignored: 3 primary sets for chest, 1.5 fractional sets for triceps
    expect(chest.completedSets).toBe(3);
    expect(triceps.completedSets).toBe(1.5);

    const cardio = estimateCardioCalories({
      modality: 'incline_walk',
      intensity: 'moderate',
      durationMinutes: 30,
      weightKg: 78,
    });
    expect(cardio.metValue).toBeGreaterThan(5);
    expect(cardio.estimatedCaloriesBurned).toBeGreaterThan(150);
  });
});
