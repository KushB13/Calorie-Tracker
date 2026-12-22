import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  deleteDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseServices } from '@/lib/firebase';
import type {
  BiometricEntry,
  CustomRecipe,
  DailyLog,
  ExerciseDefinition,
  FoodItem,
  SyncStatus,
  UserDocument,
  WeeklyCheckIn,
  WorkoutSession,
} from '@/types';

const DEMO_STORAGE_KEY = 'obsidian_demo_v1';

export interface PersistedWorkspaceSnapshot {
  userDoc: UserDocument | null;
  dailyLogs: Record<string, DailyLog>;
  biometrics: Record<string, BiometricEntry>;
  workouts: Record<string, WorkoutSession>;
  checkIns: Record<string, WeeklyCheckIn>;
  customFoods: Record<string, FoodItem>;
  customRecipes: Record<string, CustomRecipe>;
  customExercises: Record<string, ExerciseDefinition>;
}

/**
 * Tracks client-originated mutation IDs to prevent circular onSnapshot write/hydrate loops.
 */
const pendingMutationIds = new Set<string>();

export function createMutationId(): string {
  const id = `mut_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  pendingMutationIds.add(id);
  // Bounded memory cleanup
  if (pendingMutationIds.size > 300) {
    const first = pendingMutationIds.values().next().value;
    if (first) pendingMutationIds.delete(first);
  }
  return id;
}

export function isLocalMutationEcho(mutationId?: string): boolean {
  if (!mutationId) return false;
  return pendingMutationIds.has(mutationId);
}

// ----------------------------------------------------------------------------
// ISOLATED DEMO SANDBOX STORAGE (obsidian_demo_v1)
// ----------------------------------------------------------------------------

export function loadDemoSnapshot(): PersistedWorkspaceSnapshot | null {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedWorkspaceSnapshot;
  } catch {
    return null;
  }
}

export function getEstimatedDemoStorageBytes(): number {
  try {
    return localStorage.getItem(DEMO_STORAGE_KEY)?.length ?? 0;
  } catch {
    return 0;
  }
}

export function saveDemoSnapshot(snapshot: PersistedWorkspaceSnapshot): boolean {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    // Storage quota exceeded — report false so callers can notify the user
    return false;
  }
}

export function clearDemoSnapshot(): void {
  try {
    localStorage.removeItem(DEMO_STORAGE_KEY);
  } catch {
    // ignore
  }
}

// ----------------------------------------------------------------------------
// FIRESTORE OFFLINE-FIRST CRUD & ANTI-LOOP SNAPSHOT LISTENERS
// ----------------------------------------------------------------------------

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

export async function syncUserDocument(uid: string, userDoc: UserDocument): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  const data = stripUndefined(userDoc);
  // Replaces each part whole. `merge: true` would bring back answers and plan details that were taken out.
  await setDoc(doc(db, 'users', uid), data, { mergeFields: Object.keys(data) });
}

export async function syncDailyLog(uid: string, log: DailyLog): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  await setDoc(doc(db, 'users', uid, 'dailyLogs', log.date), stripUndefined(log), { merge: true });
}

export async function syncBiometric(uid: string, entry: BiometricEntry): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  await setDoc(doc(db, 'users', uid, 'biometrics', entry.date), stripUndefined(entry), {
    merge: true,
  });
}

export async function syncWorkout(uid: string, workout: WorkoutSession): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  await setDoc(doc(db, 'users', uid, 'workouts', workout.id), stripUndefined(workout), {
    merge: true,
  });
}

export async function deleteRemoteWorkout(uid: string, workoutId: string): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  await deleteDoc(doc(db, 'users', uid, 'workouts', workoutId));
}

export async function syncCheckIn(uid: string, checkIn: WeeklyCheckIn): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  await setDoc(doc(db, 'users', uid, 'checkIns', checkIn.date), stripUndefined(checkIn), {
    merge: true,
  });
}

export async function syncCustomFood(uid: string, food: FoodItem): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  await setDoc(doc(db, 'users', uid, 'customFoods', food.id), stripUndefined(food), {
    merge: true,
  });
}

export async function deleteRemoteCustomFood(uid: string, foodId: string): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  await deleteDoc(doc(db, 'users', uid, 'customFoods', foodId));
}

export async function syncCustomRecipe(uid: string, recipe: CustomRecipe): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  await setDoc(doc(db, 'users', uid, 'customRecipes', recipe.id), stripUndefined(recipe), {
    merge: true,
  });
}

export async function deleteRemoteCustomRecipe(uid: string, recipeId: string): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  await deleteDoc(doc(db, 'users', uid, 'customRecipes', recipeId));
}

export async function syncCustomExercise(uid: string, exercise: ExerciseDefinition): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  await setDoc(doc(db, 'users', uid, 'customExercises', exercise.id), stripUndefined(exercise), {
    merge: true,
  });
}

export async function deleteRemoteCustomExercise(uid: string, exerciseId: string): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  await deleteDoc(doc(db, 'users', uid, 'customExercises', exerciseId));
}

export interface SnapshotHydrationHandlers {
  onUserDoc: (userDoc: UserDocument | null) => void;
  onDailyLogs: (logs: Record<string, DailyLog>) => void;
  onBiometrics: (biometrics: Record<string, BiometricEntry>) => void;
  onWorkouts: (workouts: Record<string, WorkoutSession>) => void;
  onCheckIns: (checkIns: Record<string, WeeklyCheckIn>) => void;
  onCustomFoods: (foods: Record<string, FoodItem>) => void;
  onCustomRecipes: (recipes: Record<string, CustomRecipe>) => void;
  onCustomExercises: (exercises: Record<string, ExerciseDefinition>) => void;
  onSyncStatus: (status: SyncStatus) => void;
  onInitialReady: () => void;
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
  const { db } = getFirebaseServices();
  if (!db) {
    handlers.onSyncStatus('demo_local');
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
