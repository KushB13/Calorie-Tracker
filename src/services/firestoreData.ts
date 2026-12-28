import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  FieldPath,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDb } from '@/lib/firestoreDb';
import type { SnapshotHydrationHandlers } from '@/services/firestoreSync';
import { isLocalMutationEcho } from '@/services/mutationIds';
import type {
  BiometricEntry,
  CustomRecipe,
  DailyLog,
  ExerciseDefinition,
  FoodItem,
  Habit,
  UserDocument,
  WeeklyCheckIn,
  WorkoutSession,
} from '@/types';

// ----------------------------------------------------------------------------
// FIRESTORE OFFLINE-FIRST CRUD & ANTI-LOOP SNAPSHOT LISTENERS
// ----------------------------------------------------------------------------

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

/** A copy that is ready to save, where a key set to `undefined` is removed from the server. */
function withRemovals(obj: object): Record<string, unknown> {
  const data: Record<string, unknown> = stripUndefined({ ...obj });
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) data[key] = deleteField();
  }
  return data;
}

/**
 * Saves a record so that what was taken out also leaves the server (LL-049). Each part is replaced
 * whole, and a key set to `undefined` is removed. A key that isn't there at all is left alone.
 */
async function saveRecord(path: [string, ...string[]], record: object): Promise<void> {
  const db = getDb();
  if (!db) return;
  const data = withRemovals(record);
  await setDoc(doc(db, 'users', ...path), data, { mergeFields: Object.keys(data) });
}

export async function syncUserDocument(uid: string, userDoc: UserDocument): Promise<void> {
  const db = getDb();
  if (!db) return;
  const data = stripUndefined(userDoc);
  // Replaces each part whole. `merge: true` would bring back answers and plan details that were taken out.
  await setDoc(doc(db, 'users', uid), data, { mergeFields: Object.keys(data) });
}

export async function syncDailyLog(uid: string, log: DailyLog): Promise<void> {
  await saveRecord([uid, 'dailyLogs', log.date], log);
}

/**
 * A weigh-in can be saved before that day has loaded, so only values that `before` had are removed,
 * and measurements are saved one by one. Anything else on the server stays.
 */
export async function syncBiometric(
  uid: string,
  entry: BiometricEntry,
  before: BiometricEntry | undefined
): Promise<void> {
  const db = getDb();
  if (!db) return;
  const { measurements, ...rest } = entry;
  const cleared = Object.keys(before?.measurements ?? {}).map((key) => [key, undefined]);
  const tape = withRemovals({ ...Object.fromEntries(cleared), ...measurements });
  const data = withRemovals(
    Object.fromEntries(
      Object.entries(rest).filter(
        ([key, value]) => value !== undefined || before?.[key as keyof BiometricEntry] !== undefined
      )
    )
  );
  await setDoc(
    doc(db, 'users', uid, 'biometrics', entry.date),
    { ...data, measurements: tape },
    { mergeFields: [...Object.keys(data), ...Object.keys(tape).map((key) => `measurements.${key}`)] }
  );
}

export async function syncWorkout(uid: string, workout: WorkoutSession): Promise<void> {
  await saveRecord([uid, 'workouts', workout.id], workout);
}

export async function deleteRemoteWorkout(uid: string, workoutId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await deleteDoc(doc(db, 'users', uid, 'workouts', workoutId));
}

export async function syncCheckIn(uid: string, checkIn: WeeklyCheckIn): Promise<void> {
  await saveRecord([uid, 'checkIns', checkIn.date], checkIn);
}

export async function deleteRemoteCheckIn(uid: string, dateKey: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await deleteDoc(doc(db, 'users', uid, 'checkIns', dateKey));
}

export async function syncCustomFood(uid: string, food: FoodItem): Promise<void> {
  await saveRecord([uid, 'customFoods', food.id], food);
}

export async function deleteRemoteCustomFood(uid: string, foodId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await deleteDoc(doc(db, 'users', uid, 'customFoods', foodId));
}

export async function syncCustomRecipe(uid: string, recipe: CustomRecipe): Promise<void> {
  await saveRecord([uid, 'customRecipes', recipe.id], recipe);
}

export async function deleteRemoteCustomRecipe(uid: string, recipeId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await deleteDoc(doc(db, 'users', uid, 'customRecipes', recipeId));
}

export async function syncCustomExercise(uid: string, exercise: ExerciseDefinition): Promise<void> {
  await saveRecord([uid, 'customExercises', exercise.id], exercise);
}

export async function deleteRemoteCustomExercise(uid: string, exerciseId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await deleteDoc(doc(db, 'users', uid, 'customExercises', exerciseId));
}

export async function createRemoteHabit(uid: string, habit: Habit): Promise<void> {
  const db = getDb();
  if (!db) return;
  await setDoc(doc(db, 'users', uid, 'habits', habit.id), stripUndefined(habit));
}

/** Changes a habit that exists. If another device has deleted it, it stays deleted. */
async function changeHabit(change: Promise<void>): Promise<void> {
  try {
    await change;
  } catch (err) {
    if ((err as { code?: string }).code !== 'not-found') throw err;
  }
}

/** Saves what a habit is, never its days, so days ticked on another device stay. */
export async function updateRemoteHabit(uid: string, habit: Habit): Promise<void> {
  const db = getDb();
  if (!db) return;
  const { done: _done, ...rest } = habit;
  await changeHabit(updateDoc(doc(db, 'users', uid, 'habits', habit.id), stripUndefined(rest)));
}

/** Saves one day by itself, so two devices can tick different days without undoing each other. */
export async function syncHabitDay(uid: string, habitId: string, dateKey: string, done: boolean): Promise<void> {
  const db = getDb();
  if (!db) return;
  const ref = doc(db, 'users', uid, 'habits', habitId);
  await changeHabit(updateDoc(ref, new FieldPath('done', dateKey), done ? 1 : deleteField()));
}

export async function deleteRemoteHabit(uid: string, habitId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await deleteDoc(doc(db, 'users', uid, 'habits', habitId));
}

/**
 * Subscribes to users/{uid} and all subcollections with strict anti-loop guards:
 * - Skips snapshots originating from our own unacknowledged optimistic local writes (hasPendingWrites + clientMutationId)
 * - Hydrates Zustand through read-only callbacks that never re-trigger Firestore writes
 * - Returns a single cleanup function invoked on sign-out or account switch
 */
export function subscribeToUserWorkspace(
  uid: string,
  handlers: SnapshotHydrationHandlers
): () => void {
  const db = getDb();
  if (!db) {
    handlers.onSyncStatus('offline_cached');
    handlers.onInitialReady();
    return () => {};
  }

  let initialUserDocResolved = false;
  const unsubscribers: Unsubscribe[] = [];

  const updateStatusFromMetadata = (fromCache: boolean, hasPendingWrites: boolean) => {
    if (hasPendingWrites) {
      handlers.onSyncStatus('syncing');
    } else if (fromCache) {
      handlers.onSyncStatus('offline_cached');
    } else {
      handlers.onSyncStatus('synced');
    }
  };

  // 1. User Root Document
  unsubscribers.push(
    onSnapshot(
      doc(db, 'users', uid),
      { includeMetadataChanges: true },
      (snap) => {
        updateStatusFromMetadata(snap.metadata.fromCache, snap.metadata.hasPendingWrites);
        if (!initialUserDocResolved) {
          initialUserDocResolved = true;
          handlers.onUserDoc(snap.exists() ? (snap.data() as UserDocument) : null);
          handlers.onInitialReady();
          return;
        }
        if (snap.metadata.hasPendingWrites) return;
        const data = snap.exists() ? (snap.data() as UserDocument) : null;
        if (data && isLocalMutationEcho(data.clientMutationId)) return;
        handlers.onUserDoc(data);
      },
      () => {
        handlers.onSyncStatus('offline_cached');
        if (!initialUserDocResolved) {
          initialUserDocResolved = true;
          handlers.onInitialReady();
        }
      }
    )
  );

  // 2. Daily Logs
  unsubscribers.push(
    onSnapshot(collection(db, 'users', uid, 'dailyLogs'), (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      const map: Record<string, DailyLog> = {};
      snap.forEach((d) => {
        const log = d.data() as DailyLog;
        map[d.id] = log;
      });
      handlers.onDailyLogs(map);
    })
  );

  // 3. Biometrics
  unsubscribers.push(
    onSnapshot(collection(db, 'users', uid, 'biometrics'), (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      const map: Record<string, BiometricEntry> = {};
      snap.forEach((d) => {
        map[d.id] = d.data() as BiometricEntry;
      });
      handlers.onBiometrics(map);
    })
  );

  // 4. Workouts
  unsubscribers.push(
    onSnapshot(collection(db, 'users', uid, 'workouts'), (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      const map: Record<string, WorkoutSession> = {};
      snap.forEach((d) => {
        map[d.id] = d.data() as WorkoutSession;
      });
      handlers.onWorkouts(map);
    })
  );

  // 5. Check-Ins
  unsubscribers.push(
    onSnapshot(collection(db, 'users', uid, 'checkIns'), (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      const map: Record<string, WeeklyCheckIn> = {};
      snap.forEach((d) => {
        map[d.id] = d.data() as WeeklyCheckIn;
      });
      handlers.onCheckIns(map);
    })
  );

  // 6. Custom Foods
  unsubscribers.push(
    onSnapshot(collection(db, 'users', uid, 'customFoods'), (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      const map: Record<string, FoodItem> = {};
      snap.forEach((d) => {
        map[d.id] = d.data() as FoodItem;
      });
      handlers.onCustomFoods(map);
    })
  );

  // 7. Custom Recipes
  unsubscribers.push(
    onSnapshot(collection(db, 'users', uid, 'customRecipes'), (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      const map: Record<string, CustomRecipe> = {};
      snap.forEach((d) => {
        map[d.id] = d.data() as CustomRecipe;
      });
      handlers.onCustomRecipes(map);
    })
  );

  // 8. Custom Exercises
  unsubscribers.push(
    onSnapshot(collection(db, 'users', uid, 'customExercises'), (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      const map: Record<string, ExerciseDefinition> = {};
      snap.forEach((d) => {
        map[d.id] = d.data() as ExerciseDefinition;
      });
      handlers.onCustomExercises(map);
    })
  );

  // 9. Habits. Taken as they come, unsaved changes included: they already hold what was just tapped,
  // and skipping them would hide habits when the app opens offline with changes still to send.
  unsubscribers.push(
    onSnapshot(collection(db, 'users', uid, 'habits'), (snap) => {
      const map: Record<string, Habit> = {};
      snap.forEach((d) => {
        const habit = d.data() as Habit;
        map[d.id] = { ...habit, done: habit.done ?? {} };
      });
      handlers.onHabits(map);
    })
  );

  return () => {
    unsubscribers.forEach((unsub) => {
      try {
        unsub();
      } catch {
        // ignore cleanup errors
      }
    });
  };
}
