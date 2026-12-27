import { initializeApp } from 'firebase/app';
import {
  disableNetwork,
  doc,
  getDocFromCache,
  initializeFirestore,
  memoryLocalCache,
  type Firestore,
} from 'firebase/firestore';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  loadFirestore,
  syncCheckIn,
  syncCustomExercise,
  syncCustomFood,
  syncCustomRecipe,
  syncWorkout,
} from '@/services/firestoreSync';
import { useAppStore } from '@/store/useAppStore';
import type {
  BiometricEntry,
  CustomRecipe,
  ExerciseDefinition,
  FoodItem,
  MealEntry,
  WeeklyCheckIn,
  WorkoutSession,
} from '@/types';

// The real Firestore SDK, kept offline on a made-up project, so these tests see what a save really
// leaves behind. A mocked `setDoc` can't show that.
const firebase = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('@/lib/firestoreDb', () => ({ getDb: () => firebase.db }));

const UID = 'u';
const DAY = '2026-12-25';
let db: Firestore;

/** Offline, a save only finishes on the server, so nothing here waits for one. */
async function saved(collection: string, id: string) {
  return (await getDocFromCache(doc(db, 'users', UID, collection, id))).data();
}

beforeAll(async () => {
  const app = initializeApp({ projectId: 'demo-offline-test', apiKey: 'none' }, 'clearedFieldsSync');
  db = initializeFirestore(app, { localCache: memoryLocalCache() });
  await disableNetwork(db);
  firebase.db = db;
  await loadFirestore();
});

describe('a cleared value stays cleared in Firestore (LL-049)', () => {
  const meal = (id: string, micronutrients: Record<string, number>) =>
    ({ id, name: id, calories: 100, proteinG: 1, carbsG: 1, fatG: 1, micronutrients }) as unknown as MealEntry;

  beforeEach(() => {
    useAppStore.setState({ authMode: 'firebase', authUid: UID, dailyLogs: {}, biometrics: {} });
  });

  it('removes the calorie estimate for a day', async () => {
    const store = useAppStore.getState();
    store.addMealEntry(DAY, meal('oats', { iron: 2 }));
    store.setDayQuickEstimate(DAY, 1800);
    expect(await saved('dailyLogs', DAY)).toMatchObject({ dayQuickEstimateKcal: 1800 });

    store.setDayQuickEstimate(DAY, undefined);
    const log = await saved('dailyLogs', DAY);
    expect(log).not.toHaveProperty('dayQuickEstimateKcal');
    expect(log).toMatchObject({ meals: [{ id: 'oats' }], dailyTotals: { calories: 100 } });
  });

  it('removes the cycle phase for a day', async () => {
    const store = useAppStore.getState();
    store.setCyclePhaseTag(DAY, 'luteal');
    store.setCyclePhaseTag(DAY, undefined);
    expect(await saved('dailyLogs', DAY)).not.toHaveProperty('cyclePhaseTag');
  });

  it('removes nutrients that only a deleted food had', async () => {
    const store = useAppStore.getState();
    store.addMealEntry(DAY, meal('oats', { iron: 2 }));
    store.addMealEntry(DAY, meal('orange', { vitamin_c: 50 }));
    store.removeMealEntry(DAY, 'orange');
    expect((await saved('dailyLogs', DAY))?.dailyMicronutrients).toEqual({ iron: 2 });
  });

  const weighIn: BiometricEntry = {
    date: DAY,
    scaleWeightKg: 80,
    bodyFatPct: 20,
    measurements: { waistCm: 85, armCm: 35 },
    progressPhotoRef: 'photo',
    notes: 'After breakfast',
    updatedAt: 1,
  };

  it('removes body fat, notes and a measurement from a weigh-in', async () => {
    const { saveBiometricEntry } = useAppStore.getState();
    saveBiometricEntry(weighIn);
    saveBiometricEntry({ ...weighIn, bodyFatPct: undefined, notes: undefined, measurements: { armCm: 35 } });
    const entry = await saved('biometrics', DAY);
    expect(entry).not.toHaveProperty('bodyFatPct');
    expect(entry).not.toHaveProperty('notes');
    expect(entry).toMatchObject({ scaleWeightKg: 80, progressPhotoRef: 'photo' });
    expect(entry?.measurements).toEqual({ armCm: 35 });
  });

  it.each([
    [{}, weighIn.measurements],
    [{ waistCm: 84 }, { waistCm: 84, armCm: 35 }],
  ])('keeps what was saved when a weigh-in with %o comes before the day has loaded', async (tape, expected) => {
    const { saveBiometricEntry } = useAppStore.getState();
    saveBiometricEntry(weighIn);
    useAppStore.setState({ biometrics: {} });
    saveBiometricEntry({ date: DAY, scaleWeightKg: 79, bodyFatPct: undefined, notes: undefined, measurements: tape, updatedAt: 2 });
    expect(await saved('biometrics', DAY)).toMatchObject({
      scaleWeightKg: 79,
      bodyFatPct: 20,
      progressPhotoRef: 'photo',
      notes: 'After breakfast',
    });
    expect((await saved('biometrics', DAY))?.measurements).toEqual(expected);
  });

  it('removes cleared details from foods, recipes, exercises, workouts and check-ins', async () => {
    const food = { id: 'f', name: 'Bar', brand: 'Acme', barcode: '123' } as FoodItem;
    void syncCustomFood(UID, food);
    void syncCustomFood(UID, { ...food, brand: undefined, barcode: undefined });
    expect(await saved('customFoods', 'f')).toEqual({ id: 'f', name: 'Bar' });

    const recipe = { id: 'r', micronutrientsPerServing: { iron: 1, zinc: 1 } } as unknown as CustomRecipe;
    void syncCustomRecipe(UID, recipe);
    void syncCustomRecipe(UID, { ...recipe, micronutrientsPerServing: { iron: 1 } });
    expect(await saved('customRecipes', 'r')).toEqual({ id: 'r', micronutrientsPerServing: { iron: 1 } });

    const exercise = { id: 'e', cues: 'Slow' } as ExerciseDefinition;
    void syncCustomExercise(UID, exercise);
    void syncCustomExercise(UID, { ...exercise, cues: undefined });
    expect(await saved('customExercises', 'e')).toEqual({ id: 'e' });

    const workout = { id: 'w', notes: 'Felt good' } as WorkoutSession;
    void syncWorkout(UID, workout);
    void syncWorkout(UID, { ...workout, notes: undefined });
    expect(await saved('workouts', 'w')).toEqual({ id: 'w' });

    const checkIn = { date: DAY, newMacroTargets: { calories: 2000, restDayCalories: 1800 } } as WeeklyCheckIn;
    void syncCheckIn(UID, checkIn);
    void syncCheckIn(UID, { ...checkIn, newMacroTargets: { calories: 2000 } as WeeklyCheckIn['newMacroTargets'] });
    expect(await saved('checkIns', DAY)).toEqual({ date: DAY, newMacroTargets: { calories: 2000 } });
  });
});
