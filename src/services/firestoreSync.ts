import type {
  BiometricEntry,
  CustomRecipe,
  DailyLog,
  ExerciseDefinition,
  FoodItem,
  Habit,
  SyncStatus,
  UserDocument,
  WeeklyCheckIn,
  WorkoutSession,
} from '@/types';

export { createMutationId } from '@/services/mutationIds';

/**
 * The way to the database. Firestore is big, so it loads on its own (firestoreData.ts) while the
 * first screen is already drawn. The app itself only shows once this has loaded and answered, so
 * nothing can be logged before there is somewhere to save it.
 */
type FirestoreData = typeof import('@/services/firestoreData');

let data: FirestoreData | null = null;
let loading: Promise<FirestoreData> | null = null;

export function loadFirestore(): Promise<FirestoreData> {
  loading ??= import('@/services/firestoreData').then(
    (loaded) => (data = loaded),
    (err) => {
      loading = null; // So the next try really tries again
      throw err;
    }
  );
  return loading;
}

type Save = { [K in keyof FirestoreData]: FirestoreData[K] extends (...args: never[]) => Promise<void> ? K : never }[keyof FirestoreData];

/** Saves straight away once loaded. Before that, saves wait and keep their order. */
const save =
  <K extends Save>(name: K) =>
  async (...args: Parameters<FirestoreData[K]>): Promise<void> => {
    const run = (data ?? (await loadFirestore()))[name] as (...a: Parameters<FirestoreData[K]>) => Promise<void>;
    await run(...args);
  };

export const syncUserDocument = save('syncUserDocument');
export const syncDailyLog = save('syncDailyLog');
export const syncBiometric = save('syncBiometric');
export const syncWorkout = save('syncWorkout');
export const deleteRemoteWorkout = save('deleteRemoteWorkout');
export const syncCheckIn = save('syncCheckIn');
export const deleteRemoteCheckIn = save('deleteRemoteCheckIn');
export const syncCustomFood = save('syncCustomFood');
export const deleteRemoteCustomFood = save('deleteRemoteCustomFood');
export const syncCustomRecipe = save('syncCustomRecipe');
export const deleteRemoteCustomRecipe = save('deleteRemoteCustomRecipe');
export const syncCustomExercise = save('syncCustomExercise');
export const deleteRemoteCustomExercise = save('deleteRemoteCustomExercise');
export const createRemoteHabit = save('createRemoteHabit');
export const updateRemoteHabit = save('updateRemoteHabit');
export const syncHabitAmount = save('syncHabitAmount');
export const syncHabitNote = save('syncHabitNote');
export const addHabitAmount = save('addHabitAmount');
export const deleteRemoteHabit = save('deleteRemoteHabit');

export interface SnapshotHydrationHandlers {
  onUserDoc: (userDoc: UserDocument | null) => void;
  onDailyLogs: (logs: Record<string, DailyLog>) => void;
  onBiometrics: (biometrics: Record<string, BiometricEntry>) => void;
  onWorkouts: (workouts: Record<string, WorkoutSession>) => void;
  onCheckIns: (checkIns: Record<string, WeeklyCheckIn>) => void;
  onCustomFoods: (foods: Record<string, FoodItem>) => void;
  onCustomRecipes: (recipes: Record<string, CustomRecipe>) => void;
  onCustomExercises: (exercises: Record<string, ExerciseDefinition>) => void;
  onHabits: (habits: Record<string, Habit>) => void;
  onSyncStatus: (status: SyncStatus) => void;
  onInitialReady: () => void;
  /** The database code itself did not load, for example with no connection. */
  onLoadFailed: () => void;
}

/** Loads everything the person has saved, and keeps it up to date until the returned function is called. */
export function subscribeToUserWorkspace(uid: string, handlers: SnapshotHydrationHandlers): () => void {
  let stop: (() => void) | null = null;
  let left = false;
  loadFirestore().then(
    (loaded) => {
      if (!left) stop = loaded.subscribeToUserWorkspace(uid, handlers);
    },
    () => {
      if (!left) handlers.onLoadFailed();
    }
  );
  return () => {
    left = true;
    stop?.();
  };
}
