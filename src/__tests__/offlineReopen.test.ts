import { deleteApp, initializeApp } from 'firebase/app';
import { disableNetwork, doc, getDocFromCache, initializeFirestore, memoryLocalCache, setDoc, type Firestore } from 'firebase/firestore';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadFirestore, subscribeToUserWorkspace, type SnapshotHydrationHandlers } from '@/services/firestoreSync';
import { useAppStore } from '@/store/useAppStore';
import type { BiometricEntry, CustomRecipe, ExerciseDefinition, FoodItem, MealEntry, WeeklyCheckIn, WorkoutSession } from '@/types';

// The real Firestore SDK, offline, as in clearedFieldsSync.test.ts
const firebase = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('@/lib/firestoreDb', () => ({ getDb: () => firebase.db }));

const DAY = '2026-12-25';
let uid = '';
let count = 0;
let db: Firestore;
let stop = () => {};
const store = () => useAppStore.getState();
const meal = (id: string) =>
  ({ id, name: id, calories: 100, proteinG: 1, carbsG: 1, fatG: 1, micronutrients: {} }) as unknown as MealEntry;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const mealsOf = () => store().dailyLogs[DAY]?.meals.map((m) => m.id);

const EMPTY = { dailyLogs: {}, biometrics: {}, workouts: {}, checkIns: {}, customFoods: {}, customRecipes: {}, customExercises: {}, habits: {} };

/** What AuthGate does when someone signs in */
function open() {
  const s = store();
  const handlers: SnapshotHydrationHandlers = {
    onUserDoc: () => {},
    onDailyLogs: s.hydrateDailyLogs,
    onBiometrics: s.hydrateBiometrics,
    onWorkouts: s.hydrateWorkouts,
    onCheckIns: s.hydrateCheckIns,
    onCustomFoods: s.hydrateCustomFoods,
    onCustomRecipes: s.hydrateCustomRecipes,
    onCustomExercises: s.hydrateCustomExercises,
    onHabits: s.hydrateHabits,
    onSyncStatus: () => {},
    onInitialReady: () => {},
    onLoadFailed: () => {},
  };
  stop = subscribeToUserWorkspace(uid, handlers);
}

beforeEach(async () => {
  count += 1;
  uid = `u${count}`;
  const app = initializeApp({ projectId: 'demo-offline-test', apiKey: 'none' }, `offlineReopen${count}`);
  db = initializeFirestore(app, { localCache: memoryLocalCache() });
  await disableNetwork(db);
  firebase.db = db;
  await loadFirestore();
  useAppStore.setState({ authMode: 'firebase', authUid: uid, ...EMPTY });
  return () => void deleteApp(app);
});
afterEach(() => stop());

describe('opening offline with changes still to send (LL-054)', () => {
  it('shows everything that was saved', async () => {
    const id = { id: 'x' };
    store().addMealEntry(DAY, meal('oats'));
    // As the last visit left them: saved on this device, not sent yet
    const left: Record<string, object> = {
      biometrics: { date: 'x', scaleWeightKg: 80 } as BiometricEntry,
      workouts: { ...id, date: DAY } as WorkoutSession,
      checkIns: { date: 'x' } as WeeklyCheckIn,
      customFoods: id as FoodItem,
      customRecipes: id as CustomRecipe,
      customExercises: id as ExerciseDefinition,
      habits: id,
    };
    for (const [name, record] of Object.entries(left)) void setDoc(doc(db, 'users', uid, name, 'x'), record);

    useAppStore.setState(EMPTY); // Closed and opened again
    open();
    await vi.waitFor(() => expect(mealsOf()).toEqual(['oats']));
    await vi.waitFor(() => {
      const s = store() as unknown as Record<string, object>;
      for (const name of Object.keys(left)) expect(Object.keys(s[name]), name).toEqual(['x']);
    });
  });

  it('adds the next food to the day instead of replacing it', async () => {
    store().addMealEntry(DAY, meal('oats'));
    useAppStore.setState(EMPTY);
    open();
    await wait(100);
    store().addMealEntry(DAY, meal('eggs'));
    expect(mealsOf()).toEqual(['oats', 'eggs']);
    const saved = (await getDocFromCache(doc(db, 'users', uid, 'dailyLogs', DAY))).data();
    expect(saved?.meals.map((m: MealEntry) => m.id)).toEqual(['oats', 'eggs']);
  });
});
