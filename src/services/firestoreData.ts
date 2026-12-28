import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  FieldPath,
  increment,
  type Firestore,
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

/** How many of this device's saves are still on their way, for each of a person's collections */
const sending = new Map<string, number>();
/** What to do once the last one has arrived */
const whenSent = new Map<string, () => void>();

/** Every save and delete in a collection goes through here, so `listen` knows when to wait. */
async function send(uid: string, name: string, write: Promise<void>): Promise<void> {
  const key = `${uid}/${name}`;
  sending.set(key, (sending.get(key) ?? 0) + 1);
  try {
    await write;
  } finally {
    const left = sending.get(key)! - 1;
    if (left > 0) sending.set(key, left);
    else {
      sending.delete(key);
      whenSent.get(key)?.();
    }
  }
}

/**
 * Keeps one collection up to date. The first answer always counts, also with changes still to send:
 * offline it is the only one, and without it a day looks empty and the next food replaces it (LL-054).
 * After that, answers wait while this device is saving. The screen already shows those changes, and
 * the answer to one save could undo the next. The newest one is used once everything has been sent.
 */
function listen<T>(
  db: Firestore,
  uid: string,
  name: string,
  give: (records: Record<string, T>) => void
): Unsubscribe {
  const key = `${uid}/${name}`;
  let first = true;
  let newest: Record<string, T> | null = null;
  const use = () => {
    if (!newest || (!first && sending.has(key))) return;
    first = false;
    const records = newest;
    newest = null;
    give(records);
  };
  whenSent.set(key, use);
  const stop = onSnapshot(collection(db, 'users', uid, name), (snap) => {
    newest = {};
    snap.forEach((d) => {
      newest![d.id] = d.data() as T;
    });
    use();
  });
  return () => {
    stop();
    if (whenSent.get(key) === use) whenSent.delete(key);
  };
}

/**
 * Saves a record so that what was taken out also leaves the server (LL-049). Each part is replaced
 * whole, and a key set to `undefined` is removed. A key that isn't there at all is left alone.
 */
async function saveRecord([uid, name, id]: [string, string, string], record: object): Promise<void> {
  const db = getDb();
  if (!db) return;
  const data = withRemovals(record);
  await send(uid, name, setDoc(doc(db, 'users', uid, name, id), data, { mergeFields: Object.keys(data) }));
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
  await send(
    uid,
    'biometrics',
    setDoc(
      doc(db, 'users', uid, 'biometrics', entry.date),
      { ...data, measurements: tape },
      { mergeFields: [...Object.keys(data), ...Object.keys(tape).map((key) => `measurements.${key}`)] }
    )
  );
}

export async function syncWorkout(uid: string, workout: WorkoutSession): Promise<void> {
  await saveRecord([uid, 'workouts', workout.id], workout);
}

export async function deleteRemoteWorkout(uid: string, workoutId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await send(uid, 'workouts', deleteDoc(doc(db, 'users', uid, 'workouts', workoutId)));
}

export async function syncCheckIn(uid: string, checkIn: WeeklyCheckIn): Promise<void> {
  await saveRecord([uid, 'checkIns', checkIn.date], checkIn);
}

export async function deleteRemoteCheckIn(uid: string, dateKey: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await send(uid, 'checkIns', deleteDoc(doc(db, 'users', uid, 'checkIns', dateKey)));
}

export async function syncCustomFood(uid: string, food: FoodItem): Promise<void> {
  await saveRecord([uid, 'customFoods', food.id], food);
}

export async function deleteRemoteCustomFood(uid: string, foodId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await send(uid, 'customFoods', deleteDoc(doc(db, 'users', uid, 'customFoods', foodId)));
}

export async function syncCustomRecipe(uid: string, recipe: CustomRecipe): Promise<void> {
  await saveRecord([uid, 'customRecipes', recipe.id], recipe);
}

export async function deleteRemoteCustomRecipe(uid: string, recipeId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await send(uid, 'customRecipes', deleteDoc(doc(db, 'users', uid, 'customRecipes', recipeId)));
}

export async function syncCustomExercise(uid: string, exercise: ExerciseDefinition): Promise<void> {
  await saveRecord([uid, 'customExercises', exercise.id], exercise);
}

export async function deleteRemoteCustomExercise(uid: string, exerciseId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await send(uid, 'customExercises', deleteDoc(doc(db, 'users', uid, 'customExercises', exerciseId)));
}

export async function createRemoteHabit(uid: string, habit: Habit): Promise<void> {
  const db = getDb();
  if (!db) return;
  await send(uid, 'habits', setDoc(doc(db, 'users', uid, 'habits', habit.id), stripUndefined(habit)));
}

/** Changes a habit that exists. If another device has deleted it, it stays deleted. */
async function changeHabit(uid: string, change: Promise<void>): Promise<void> {
  try {
    await send(uid, 'habits', change);
  } catch (err) {
    if ((err as { code?: string }).code !== 'not-found') throw err;
  }
}

/** Saves what a habit is, never its days or notes, so what another device did to those stays. */
export async function updateRemoteHabit(uid: string, habit: Habit): Promise<void> {
  const db = getDb();
  if (!db) return;
  const { done: _done, notes: _notes, ...rest } = habit;
  await changeHabit(uid, updateDoc(doc(db, 'users', uid, 'habits', habit.id), withRemovals(rest)));
}

const habitDay = (dateKey: string) => new FieldPath('done', dateKey);

/** Saves one day by itself, so two devices can tick different days without undoing each other. */
export async function syncHabitAmount(uid: string, habitId: string, dateKey: string, amount: number): Promise<void> {
  const db = getDb();
  if (!db) return;
  const ref = doc(db, 'users', uid, 'habits', habitId);
  await changeHabit(uid, updateDoc(ref, habitDay(dateKey), amount > 0 ? amount : deleteField()));
}

export async function syncHabitNote(uid: string, habitId: string, dateKey: string, note: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  const ref = doc(db, 'users', uid, 'habits', habitId);
  await changeHabit(uid, updateDoc(ref, new FieldPath('notes', dateKey), note || deleteField()));
}

/** Adds to a day. The server does the sum, so a glass logged on each of two devices makes two. */
export async function addHabitAmount(uid: string, habitId: string, dateKey: string, step: number): Promise<void> {
  const db = getDb();
  if (!db) return;
  await changeHabit(uid, updateDoc(doc(db, 'users', uid, 'habits', habitId), habitDay(dateKey), increment(step)));
}

export async function deleteRemoteHabit(uid: string, habitId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await send(uid, 'habits', deleteDoc(doc(db, 'users', uid, 'habits', habitId)));
}

/**
 * Subscribes to users/{uid} and all subcollections:
 * - The user document skips the echo of our own writes (hasPendingWrites + clientMutationId); the rest go through `listen`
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

  // 2. Everything else, one collection each
  unsubscribers.push(
    listen(db, uid, 'dailyLogs', handlers.onDailyLogs),
    listen(db, uid, 'biometrics', handlers.onBiometrics),
    listen(db, uid, 'workouts', handlers.onWorkouts),
    listen(db, uid, 'checkIns', handlers.onCheckIns),
    listen(db, uid, 'customFoods', handlers.onCustomFoods),
    listen(db, uid, 'customRecipes', handlers.onCustomRecipes),
    listen(db, uid, 'customExercises', handlers.onCustomExercises),
    listen<Habit>(db, uid, 'habits', (habits) =>
      handlers.onHabits(
        Object.fromEntries(Object.entries(habits).map(([id, habit]) => [id, { ...habit, done: habit.done ?? {} }]))
      )
    )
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
