import { create } from 'zustand';
import type {
  BiometricEntry,
  CardioEntry,
  CoachMessage,
  CustomRecipe,
  DailyLog,
  DailyTotals,
  ExerciseDefinition,
  FoodItem,
  Habit,
  GymProfile,
  MealEntry,
  MicronutrientMap,
  NavTab,
  ProgramMode,
  QuickAddEntry,
  ShortcutsConfig,
  SyncStatus,
  UnitSystem,
  UserDocument,
  WeeklyCheckIn,
  WorkoutSession,
} from '@/types';
import { toLocalDateKey } from '@/utils/date';
import { moveListItem } from '@/lib/dashboardConfig';
import { activeHabits, amountAfterChange, amountOn, keepPast, tidyAmount, withArchived } from '@/lib/ownHabits';
import { loadActiveWorkout, saveActiveWorkout, workoutEndTime } from '@/lib/activeWorkoutStorage';
import {
  createMutationId,
  deleteRemoteCheckIn,
  deleteRemoteCustomExercise,
  deleteRemoteCustomFood,
  deleteRemoteCustomRecipe,
  deleteRemoteWorkout,
  syncBiometric,
  syncCheckIn,
  addHabitAmount,
  createRemoteHabit,
  deleteRemoteHabit,
  syncCustomExercise,
  syncHabitAmount,
  syncHabitNote,
  updateRemoteHabit,
  syncCustomFood,
  syncCustomRecipe,
  syncDailyLog,
  syncUserDocument,
  syncWorkout,
} from '@/services/firestoreSync';

export type AuthMode = 'initializing' | 'unauthenticated' | 'firebase';

export function computeDailyTotalsAndMicros(
  meals: MealEntry[],
  quickAdds: QuickAddEntry[],
  dayQuickEstimateKcal?: number
): { dailyTotals: DailyTotals; dailyMicronutrients: MicronutrientMap } {
  const micros: MicronutrientMap = {};
  let calories = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;

  for (const m of meals) {
    calories += m.calories;
    proteinG += m.proteinG;
    carbsG += m.carbsG;
    fatG += m.fatG;
    for (const [k, v] of Object.entries(m.micronutrients || {})) {
      if (Number.isFinite(v) && v > 0) {
        micros[k] = (micros[k] || 0) + v;
      }
    }
  }

  for (const qa of quickAdds) {
    calories += qa.calories;
    proteinG += qa.proteinG;
    carbsG += qa.carbsG;
    fatG += qa.fatG;
  }

  if (typeof dayQuickEstimateKcal === 'number' && dayQuickEstimateKcal > 0) {
    calories = dayQuickEstimateKcal;
  }

  return {
    dailyTotals: {
      calories: Math.round(calories),
      proteinG: Math.round(proteinG * 10) / 10,
      carbsG: Math.round(carbsG * 10) / 10,
      fatG: Math.round(fatG * 10) / 10,
      fiberG: Math.round((micros.dietary_fiber || 0) * 10) / 10,
    },
    dailyMicronutrients: micros,
  };
}

export function createEmptyDailyLog(date: string): DailyLog {
  return {
    date,
    meals: [],
    quickAdds: [],
    waterMl: 0,
    steps: 0,
    cardioSessions: [],
    dailyTotals: { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 },
    dailyMicronutrients: {},
    updatedAt: Date.now(),
  };
}

export interface AppState {
  // Auth & Navigation
  authMode: AuthMode;
  authUid: string | null;
  authEmail: string;
  authDisplayName: string;
  syncStatus: SyncStatus;
  activeTab: NavTab;
  selectedDate: string;
  quickDockOpen: boolean;
  quickDockInitialAction: string | null;
  openModalCount: number;

  // Domain Data
  userDoc: UserDocument | null;
  dailyLogs: Record<string, DailyLog>;
  biometrics: Record<string, BiometricEntry>;
  workouts: Record<string, WorkoutSession>;
  checkIns: Record<string, WeeklyCheckIn>;
  customFoods: Record<string, FoodItem>;
  customRecipes: Record<string, CustomRecipe>;
  customExercises: Record<string, ExerciseDefinition>;
  habits: Record<string, Habit>;

  // Live Active Workout & Coach Bot State
  activeWorkout: WorkoutSession | null;
  /** The workout whose summary is on Train. Gone after a reload: it is in Past workouts then. */
  finishedWorkout: { id: string; played: boolean } | null;
  /** The exercise on screen in the workout, so it opens there again. */
  activeExerciseId: string | null;
  restTimerSeconds: number;
  restTimerTarget: number;
  restTimerRunning: boolean;
  restTimerEndsAt: number | null;
  /** When the last rest ran out, while that is still on screen. */
  restTimerOverAt: number | null;
  coachMessages: CoachMessage[];

  // UI Helpers
  setActiveTab: (tab: NavTab) => void;
  setSelectedDate: (dateKey: string) => void;
  openQuickDock: (initialAction?: string | null) => void;
  closeQuickDock: () => void;
  registerOpenModal: () => void;
  unregisterOpenModal: () => void;

  // Auth / Hydration (Read-only from snapshots — NEVER triggers Firestore write loops)
  setAuthSession: (params: {
    authMode: AuthMode;
    uid: string | null;
    email?: string;
    displayName?: string;
    syncStatus?: SyncStatus;
  }) => void;
  setSyncStatus: (status: SyncStatus) => void;
  hydrateUserDoc: (userDoc: UserDocument | null) => void;
  hydrateDailyLogs: (dailyLogs: Record<string, DailyLog>) => void;
  hydrateBiometrics: (biometrics: Record<string, BiometricEntry>) => void;
  hydrateWorkouts: (workouts: Record<string, WorkoutSession>) => void;
  hydrateCheckIns: (checkIns: Record<string, WeeklyCheckIn>) => void;
  hydrateCustomFoods: (customFoods: Record<string, FoodItem>) => void;
  hydrateCustomRecipes: (customRecipes: Record<string, CustomRecipe>) => void;
  hydrateCustomExercises: (customExercises: Record<string, ExerciseDefinition>) => void;
  hydrateHabits: (habits: Record<string, Habit>) => void;
  resetWorkspaceOnSignOut: () => void;

  // User-Initiated Local-First Mutations (Optimistic + Sync)
  saveUserDocument: (userDoc: UserDocument) => void;
  updateProgramMode: (mode: ProgramMode) => void;
  updateUnitSystem: (unitSystem: UnitSystem) => void;
  updateShortcutsConfig: (shortcuts: ShortcutsConfig) => void;
  toggleCycleTracking: (enabled: boolean) => void;
  setActiveGymProfile: (profileId: string) => void;
  upsertGymProfile: (profile: GymProfile) => void;
  addMealEntry: (dateKey: string, meal: MealEntry) => void;
  updateMealEntry: (dateKey: string, mealId: string, updated: MealEntry) => void;
  removeMealEntry: (dateKey: string, mealId: string) => void;
  /** Changes a day's lists in one go, with its totals. */
  editDailyLog: (dateKey: string, change: (log: DailyLog) => Partial<DailyLog>) => void;
  toggleFavoriteFood: (foodId: string) => void;
  copyOrMoveMeals: (
    fromDate: string,
    toDate: string,
    mealIds: string[],
    mode: 'copy' | 'move'
  ) => void;
  addQuickAddEntry: (dateKey: string, entry: QuickAddEntry) => void;
  removeQuickAddEntry: (dateKey: string, entryId: string) => void;
  setDayQuickEstimate: (dateKey: string, kcal: number | undefined) => void;
  updateWaterMl: (dateKey: string, deltaMl: number) => void;
  updateSteps: (dateKey: string, steps: number) => void;
  addCardioSession: (dateKey: string, cardio: CardioEntry) => void;
  removeCardioSession: (dateKey: string, cardioId: string) => void;
  setCyclePhaseTag: (
    dateKey: string,
    tag?: 'menstrual' | 'follicular' | 'ovulatory' | 'luteal'
  ) => void;
  saveBiometricEntry: (entry: BiometricEntry) => void;
  saveCheckIn: (checkIn: WeeklyCheckIn, applyTargets?: boolean) => void;
  /** Puts back the check-in saved for that day, if any, and the targets from before. */
  undoCheckIn: (
    dateKey: string,
    before: { checkIn?: WeeklyCheckIn; targets?: Pick<UserDocument, 'currentTDEE' | 'macroTargets'> }
  ) => void;
  saveCustomFood: (food: FoodItem) => void;
  deleteCustomFood: (foodId: string) => void;
  saveCustomRecipe: (recipe: CustomRecipe) => void;
  deleteCustomRecipe: (recipeId: string) => void;
  saveCustomExercise: (exercise: ExerciseDefinition) => void;
  deleteCustomExercise: (exerciseId: string) => void;
  /** Makes a habit, or changes what one is. The days and notes of one that exists are left alone. */
  saveHabit: (habit: Habit) => void;
  /** Fills or clears one day. Days in the future can't be filled. */
  setHabitAmount: (habitId: string, dateKey: string, amount: number) => void;
  /** One tap on a habit with a goal. Taps on two devices add up. */
  addToHabitDay: (habitId: string, dateKey: string, step: number) => void;
  /** Writes the note for one day. An empty one takes it away. */
  setHabitNote: (habitId: string, dateKey: string, text: string) => void;
  /** Moves a habit one place up or down in their own order. */
  moveHabit: (habitId: string, by: -1 | 1) => void;
  /** Puts a habit away with all its history, or brings it back. */
  archiveHabit: (habitId: string, archived: boolean) => void;
  deleteHabit: (habitId: string) => void;

  // Workout Session Actions
  startWorkoutSession: (session: WorkoutSession) => void;
  updateActiveWorkout: (updater: (session: WorkoutSession) => WorkoutSession) => void;
  setActiveExercise: (exerciseId: string | null) => void;
  finishActiveWorkout: () => WorkoutSession | null;
  discardActiveWorkout: () => void;
  /** The summary has built up once, and never does again. */
  markFinishedPlayed: () => void;
  closeFinishedWorkout: () => void;
  saveCompletedWorkout: (workout: WorkoutSession) => void;
  deleteWorkout: (workoutId: string) => void;
  startRestTimer: (seconds: number) => void;
  tickRestTimer: () => void;
  /** Adds or takes away seconds while it runs. Taking away the rest of it skips it. */
  adjustRestTimer: (seconds: number) => void;
  stopRestTimer: () => void;
  appendCoachMessage: (msg: CoachMessage) => void;
  clearCoachMessages: () => void;
}

const REST_OFF = {
  restTimerRunning: false,
  restTimerSeconds: 0,
  restTimerEndsAt: null,
  restTimerOverAt: null,
};

/** Time left is always read from the clock: a paused page misses ticks (LL-048). */
function restUntil(endsAt: number, total: number) {
  const seconds = Math.ceil((endsAt - Date.now()) / 1000);
  return {
    restTimerRunning: true,
    restTimerSeconds: seconds,
    restTimerTarget: Math.max(total, seconds),
    restTimerEndsAt: endsAt,
    restTimerOverAt: null,
  };
}

export const useAppStore = create<AppState>((set, get) => ({
  authMode: 'initializing',
  authUid: null,
  authEmail: '',
  authDisplayName: 'Athlete',
  syncStatus: 'offline_cached',
  activeTab: 'hub',
  selectedDate: toLocalDateKey(),
  quickDockOpen: false,
  quickDockInitialAction: null,
  openModalCount: 0,

  userDoc: null,
  dailyLogs: {},
  biometrics: {},
  workouts: {},
  checkIns: {},
  customFoods: {},
  customRecipes: {},
  customExercises: {},
  habits: {},

  activeWorkout: null,
  finishedWorkout: null,
  activeExerciseId: null,
  ...REST_OFF,
  restTimerTarget: 90,
  coachMessages: [
    {
      id: 'welcome-coach',
      role: 'coach',
      content:
        'Ready when you are. Ask me to adapt today’s split, calculate progressive overload targets, swap an exercise for available equipment or joint comfort, or explain your weekly muscle volume.',
      timestamp: Date.now(),
    },
  ],

  setActiveTab: (tab) => set({ activeTab: tab }),
  setSelectedDate: (dateKey) => set({ selectedDate: dateKey }),
  openQuickDock: (initialAction = null) =>
    set({ quickDockOpen: true, quickDockInitialAction: initialAction }),
  closeQuickDock: () => set({ quickDockOpen: false, quickDockInitialAction: null }),
  registerOpenModal: () => set((s) => ({ openModalCount: s.openModalCount + 1 })),
  unregisterOpenModal: () => set((s) => ({ openModalCount: Math.max(0, s.openModalCount - 1) })),

  setAuthSession: ({ authMode, uid, email, displayName, syncStatus }) =>
    set((s) => {
      const session = {
        authMode,
        authUid: uid,
        authEmail: email ?? s.authEmail,
        authDisplayName: displayName ?? s.authDisplayName,
        syncStatus: syncStatus ?? s.syncStatus,
      };
      if (uid === s.authUid) return session;
      // Another account, or the app just opened: bring back this account's workout, and only this one's
      const saved = uid ? loadActiveWorkout(uid) : null;
      return {
        ...session,
        activeWorkout: saved?.workout ?? null,
        activeExerciseId: saved?.exerciseId ?? null,
        ...REST_OFF,
        ...(saved?.rest && saved.rest.endsAt > Date.now()
          ? restUntil(saved.rest.endsAt, saved.rest.total)
          : {}),
        ...(saved ? { activeTab: 'fitness' as const } : {}),
      };
    }),

  setSyncStatus: (syncStatus) => set({ syncStatus }),

  // Read-only hydration paths (called by Firestore onSnapshot — never write back)
  hydrateUserDoc: (userDoc) => set({ userDoc }),
  hydrateDailyLogs: (dailyLogs) => set({ dailyLogs }),
  hydrateBiometrics: (biometrics) => set({ biometrics }),
  hydrateWorkouts: (workouts) => set({ workouts }),
  hydrateCheckIns: (checkIns) => set({ checkIns }),
  hydrateCustomFoods: (customFoods) => set({ customFoods }),
  hydrateCustomRecipes: (customRecipes) => set({ customRecipes }),
  hydrateCustomExercises: (customExercises) => set({ customExercises }),
  hydrateHabits: (habits) => set({ habits }),

  resetWorkspaceOnSignOut: () =>
    set({
      authMode: 'unauthenticated',
      authUid: null,
      authEmail: '',
      authDisplayName: 'Athlete',
      syncStatus: 'offline_cached',
      userDoc: null,
      dailyLogs: {},
      biometrics: {},
      workouts: {},
      checkIns: {},
      customFoods: {},
      customRecipes: {},
      customExercises: {},
      habits: {},
      activeWorkout: null,
      finishedWorkout: null,
      activeExerciseId: null,
      ...REST_OFF,
      openModalCount: 0,
      activeTab: 'hub',
    }),

  // User-Initiated Mutations (Optimistic Local Update + Async Sync)
  saveUserDocument: (userDoc) => {
    const stamped: UserDocument = {
      ...userDoc,
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set({ userDoc: stamped });
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncUserDocument(state.authUid, stamped);
    }
  },

  updateProgramMode: (mode) => {
    const current = get().userDoc;
    if (!current) return;
    get().saveUserDocument({ ...current, programMode: mode });
  },

  updateUnitSystem: (unitSystem) => {
    const current = get().userDoc;
    if (!current) return;
    get().saveUserDocument({
      ...current,
      profile: { ...current.profile, unitSystem },
    });
  },

  updateShortcutsConfig: (shortcutsConfig) => {
    const current = get().userDoc;
    if (!current) return;
    get().saveUserDocument({ ...current, shortcutsConfig });
  },

  toggleCycleTracking: (cycleTrackingEnabled) => {
    const current = get().userDoc;
    if (!current) return;
    get().saveUserDocument({ ...current, cycleTrackingEnabled });
  },

  setActiveGymProfile: (activeGymProfileId) => {
    const current = get().userDoc;
    if (!current) return;
    get().saveUserDocument({ ...current, activeGymProfileId });
  },

  upsertGymProfile: (profile) => {
    const current = get().userDoc;
    if (!current) return;
    const exists = current.gymProfiles.some((g) => g.id === profile.id);
    const gymProfiles = exists
      ? current.gymProfiles.map((g) => (g.id === profile.id ? profile : g))
      : [...current.gymProfiles, profile];
    get().saveUserDocument({ ...current, gymProfiles });
  },

  addMealEntry: (dateKey, meal) => {
    const existing = get().dailyLogs[dateKey] || createEmptyDailyLog(dateKey);
    const meals = [...existing.meals, meal];
    const { dailyTotals, dailyMicronutrients } = computeDailyTotalsAndMicros(
      meals,
      existing.quickAdds,
      existing.dayQuickEstimateKcal
    );
    const nextLog: DailyLog = {
      ...existing,
      meals,
      dailyTotals,
      dailyMicronutrients,
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ dailyLogs: { ...s.dailyLogs, [dateKey]: nextLog } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncDailyLog(state.authUid, nextLog);
    }
  },

  updateMealEntry: (dateKey, mealId, updated) => {
    const existing = get().dailyLogs[dateKey];
    if (!existing) return;
    const meals = existing.meals.map((m) => (m.id === mealId ? updated : m));
    const { dailyTotals, dailyMicronutrients } = computeDailyTotalsAndMicros(
      meals,
      existing.quickAdds,
      existing.dayQuickEstimateKcal
    );
    const nextLog: DailyLog = {
      ...existing,
      meals,
      dailyTotals,
      dailyMicronutrients,
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ dailyLogs: { ...s.dailyLogs, [dateKey]: nextLog } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncDailyLog(state.authUid, nextLog);
    }
  },

  removeMealEntry: (dateKey, mealId) => {
    const existing = get().dailyLogs[dateKey];
    if (!existing) return;
    const meals = existing.meals.filter((m) => m.id !== mealId);
    const { dailyTotals, dailyMicronutrients } = computeDailyTotalsAndMicros(
      meals,
      existing.quickAdds,
      existing.dayQuickEstimateKcal
    );
    const nextLog: DailyLog = {
      ...existing,
      meals,
      dailyTotals,
      dailyMicronutrients,
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ dailyLogs: { ...s.dailyLogs, [dateKey]: nextLog } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncDailyLog(state.authUid, nextLog);
    }
  },

  editDailyLog: (dateKey, change) => {
    const existing = get().dailyLogs[dateKey] || createEmptyDailyLog(dateKey);
    const changed = { ...existing, ...change(existing) };
    const nextLog: DailyLog = {
      ...changed,
      ...computeDailyTotalsAndMicros(
        changed.meals,
        changed.quickAdds,
        changed.dayQuickEstimateKcal
      ),
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ dailyLogs: { ...s.dailyLogs, [dateKey]: nextLog } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncDailyLog(state.authUid, nextLog);
    }
  },

  toggleFavoriteFood: (foodId) => {
    const current = get().userDoc;
    if (!current || !foodId) return;
    const existing = current.favoriteFoodIds || [];
    const favoriteFoodIds = existing.includes(foodId)
      ? existing.filter((id) => id !== foodId)
      : [foodId, ...existing];
    get().saveUserDocument({ ...current, favoriteFoodIds });
  },

  copyOrMoveMeals: (fromDate, toDate, mealIds, mode) => {
    if (mealIds.length === 0) return;
    const idSet = new Set(mealIds);
    const sourceLog = get().dailyLogs[fromDate];
    if (!sourceLog) return;
    const selectedMeals = sourceLog.meals.filter((m) => idSet.has(m.id));
    if (selectedMeals.length === 0) return;

    const targetLog = get().dailyLogs[toDate] || createEmptyDailyLog(toDate);
    const clonedMeals: MealEntry[] = selectedMeals.map((m) => ({
      ...m,
      id: `meal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
    }));

    const nextTargetMeals = [...targetLog.meals, ...clonedMeals];
    const targetCalc = computeDailyTotalsAndMicros(
      nextTargetMeals,
      targetLog.quickAdds,
      targetLog.dayQuickEstimateKcal
    );
    const updatedTarget: DailyLog = {
      ...targetLog,
      meals: nextTargetMeals,
      dailyTotals: targetCalc.dailyTotals,
      dailyMicronutrients: targetCalc.dailyMicronutrients,
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };

    const nextLogs = { ...get().dailyLogs, [toDate]: updatedTarget };
    let updatedSource: DailyLog | null = null;
    if (mode === 'move' && fromDate !== toDate) {
      const remaining = sourceLog.meals.filter((m) => !idSet.has(m.id));
      const srcCalc = computeDailyTotalsAndMicros(
        remaining,
        sourceLog.quickAdds,
        sourceLog.dayQuickEstimateKcal
      );
      updatedSource = {
        ...sourceLog,
        meals: remaining,
        dailyTotals: srcCalc.dailyTotals,
        dailyMicronutrients: srcCalc.dailyMicronutrients,
        updatedAt: Date.now(),
        clientMutationId: createMutationId(),
      };
      nextLogs[fromDate] = updatedSource;
    }

    set({ dailyLogs: nextLogs });
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncDailyLog(state.authUid, updatedTarget);
      if (updatedSource) void syncDailyLog(state.authUid, updatedSource);
    }
  },

  addQuickAddEntry: (dateKey, entry) => {
    const existing = get().dailyLogs[dateKey] || createEmptyDailyLog(dateKey);
    const quickAdds = [...existing.quickAdds, entry];
    const { dailyTotals, dailyMicronutrients } = computeDailyTotalsAndMicros(
      existing.meals,
      quickAdds,
      existing.dayQuickEstimateKcal
    );
    const nextLog: DailyLog = {
      ...existing,
      quickAdds,
      dailyTotals,
      dailyMicronutrients,
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ dailyLogs: { ...s.dailyLogs, [dateKey]: nextLog } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncDailyLog(state.authUid, nextLog);
    }
  },

  removeQuickAddEntry: (dateKey, entryId) => {
    const existing = get().dailyLogs[dateKey];
    if (!existing) return;
    const quickAdds = existing.quickAdds.filter((q) => q.id !== entryId);
    const { dailyTotals, dailyMicronutrients } = computeDailyTotalsAndMicros(
      existing.meals,
      quickAdds,
      existing.dayQuickEstimateKcal
    );
    const nextLog: DailyLog = {
      ...existing,
      quickAdds,
      dailyTotals,
      dailyMicronutrients,
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ dailyLogs: { ...s.dailyLogs, [dateKey]: nextLog } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncDailyLog(state.authUid, nextLog);
    }
  },

  setDayQuickEstimate: (dateKey, kcal) => {
    const existing = get().dailyLogs[dateKey] || createEmptyDailyLog(dateKey);
    const { dailyTotals, dailyMicronutrients } = computeDailyTotalsAndMicros(
      existing.meals,
      existing.quickAdds,
      kcal
    );
    const nextLog: DailyLog = {
      ...existing,
      dayQuickEstimateKcal: kcal,
      dailyTotals,
      dailyMicronutrients,
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ dailyLogs: { ...s.dailyLogs, [dateKey]: nextLog } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncDailyLog(state.authUid, nextLog);
    }
  },

  updateWaterMl: (dateKey, deltaMl) => {
    const existing = get().dailyLogs[dateKey] || createEmptyDailyLog(dateKey);
    const nextLog: DailyLog = {
      ...existing,
      waterMl: Math.max(0, existing.waterMl + deltaMl),
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ dailyLogs: { ...s.dailyLogs, [dateKey]: nextLog } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncDailyLog(state.authUid, nextLog);
    }
  },

  updateSteps: (dateKey, steps) => {
    const existing = get().dailyLogs[dateKey] || createEmptyDailyLog(dateKey);
    const nextLog: DailyLog = {
      ...existing,
      steps: Math.max(0, Math.round(steps)),
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ dailyLogs: { ...s.dailyLogs, [dateKey]: nextLog } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncDailyLog(state.authUid, nextLog);
    }
  },

  addCardioSession: (dateKey, cardio) => {
    const existing = get().dailyLogs[dateKey] || createEmptyDailyLog(dateKey);
    const nextLog: DailyLog = {
      ...existing,
      cardioSessions: [...existing.cardioSessions, cardio],
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ dailyLogs: { ...s.dailyLogs, [dateKey]: nextLog } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncDailyLog(state.authUid, nextLog);
    }
  },

  removeCardioSession: (dateKey, cardioId) => {
    const existing = get().dailyLogs[dateKey];
    if (!existing) return;
    const nextLog: DailyLog = {
      ...existing,
      cardioSessions: existing.cardioSessions.filter((c) => c.id !== cardioId),
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ dailyLogs: { ...s.dailyLogs, [dateKey]: nextLog } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncDailyLog(state.authUid, nextLog);
    }
  },

  setCyclePhaseTag: (dateKey, cyclePhaseTag) => {
    const existing = get().dailyLogs[dateKey] || createEmptyDailyLog(dateKey);
    const nextLog: DailyLog = {
      ...existing,
      cyclePhaseTag,
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ dailyLogs: { ...s.dailyLogs, [dateKey]: nextLog } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncDailyLog(state.authUid, nextLog);
    }
  },

  saveBiometricEntry: (entry) => {
    const stamped: BiometricEntry = {
      ...entry,
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    const before = get().biometrics[entry.date];
    set((s) => ({ biometrics: { ...s.biometrics, [entry.date]: stamped } }));
    const state = get();
    if (stamped.scaleWeightKg && state.userDoc) {
      get().saveUserDocument({
        ...state.userDoc,
        profile: { ...state.userDoc.profile, currentWeightKg: stamped.scaleWeightKg },
      });
    } else {
    }
    if (state.authMode === 'firebase' && state.authUid) {
      void syncBiometric(state.authUid, stamped, before);
    }
  },

  saveCheckIn: (checkIn, applyTargets = false) => {
    const stamped: WeeklyCheckIn = {
      ...checkIn,
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ checkIns: { ...s.checkIns, [checkIn.date]: stamped } }));
    const state = get();
    if (applyTargets && state.userDoc) {
      get().saveUserDocument({
        ...state.userDoc,
        currentTDEE: stamped.newTDEE,
        macroTargets: stamped.newMacroTargets,
      });
    } else {
    }
    if (state.authMode === 'firebase' && state.authUid) {
      void syncCheckIn(state.authUid, stamped);
    }
  },

  undoCheckIn: (dateKey, before) => {
    if (before.checkIn) {
      get().saveCheckIn(before.checkIn);
    } else {
      set((s) => {
        const next = { ...s.checkIns };
        delete next[dateKey];
        return { checkIns: next };
      });
      const { authMode, authUid } = get();
      if (authMode === 'firebase' && authUid) void deleteRemoteCheckIn(authUid, dateKey);
    }
    const { userDoc } = get();
    if (userDoc && before.targets) get().saveUserDocument({ ...userDoc, ...before.targets });
  },

  saveCustomFood: (food) => {
    set((s) => ({ customFoods: { ...s.customFoods, [food.id]: food } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncCustomFood(state.authUid, food);
    }
  },

  deleteCustomFood: (foodId) => {
    set((s) => {
      const next = { ...s.customFoods };
      delete next[foodId];
      return { customFoods: next };
    });
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void deleteRemoteCustomFood(state.authUid, foodId);
    }
  },

  saveCustomRecipe: (recipe) => {
    set((s) => ({ customRecipes: { ...s.customRecipes, [recipe.id]: recipe } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncCustomRecipe(state.authUid, recipe);
    }
  },

  deleteCustomRecipe: (recipeId) => {
    set((s) => {
      const next = { ...s.customRecipes };
      delete next[recipeId];
      return { customRecipes: next };
    });
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void deleteRemoteCustomRecipe(state.authUid, recipeId);
    }
  },

  saveCustomExercise: (exercise) => {
    set((s) => ({ customExercises: { ...s.customExercises, [exercise.id]: exercise } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncCustomExercise(state.authUid, exercise);
    }
  },

  deleteCustomExercise: (exerciseId) => {
    set((s) => {
      const next = { ...s.customExercises };
      delete next[exerciseId];
      return { customExercises: next };
    });
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void deleteRemoteCustomExercise(state.authUid, exerciseId);
    }
  },

  saveHabit: (habit) => {
    const { habits, authMode, authUid } = get();
    const existing = habits[habit.id];
    const today = toLocalDateKey();
    const next = existing ? keepPast(existing, { ...habit, done: existing.done, notes: existing.notes }, today) : habit;
    set({ habits: { ...habits, [habit.id]: next } });
    if (authMode === 'firebase' && authUid) {
      void (existing ? updateRemoteHabit : createRemoteHabit)(authUid, next);
    }
    if (existing) get().setHabitAmount(habit.id, today, amountAfterChange(existing, next, today));
  },

  setHabitAmount: (habitId, dateKey, amount) => {
    const { habits, authMode, authUid } = get();
    const habit = habits[habitId];
    if (!habit || dateKey > toLocalDateKey() || amountOn(habit, dateKey) === amount) return;
    const days = { ...habit.done };
    if (amount > 0) days[dateKey] = amount;
    else delete days[dateKey];
    set({ habits: { ...habits, [habitId]: { ...habit, done: days } } });
    if (authMode === 'firebase' && authUid) void syncHabitAmount(authUid, habitId, dateKey, amount);
  },

  addToHabitDay: (habitId, dateKey, step) => {
    const { habits, authMode, authUid } = get();
    const habit = habits[habitId];
    if (!habit || dateKey > toLocalDateKey()) return;
    const done = { ...habit.done, [dateKey]: tidyAmount(amountOn(habit, dateKey) + step) };
    set({ habits: { ...habits, [habitId]: { ...habit, done } } });
    if (authMode === 'firebase' && authUid) void addHabitAmount(authUid, habitId, dateKey, step);
  },

  setHabitNote: (habitId, dateKey, text) => {
    const { habits, authMode, authUid } = get();
    const habit = habits[habitId];
    const note = text.trim();
    if (!habit || dateKey > toLocalDateKey() || (habit.notes?.[dateKey] ?? '') === note) return;
    const notes = { ...habit.notes };
    if (note) notes[dateKey] = note;
    else delete notes[dateKey];
    set({ habits: { ...habits, [habitId]: { ...habit, notes } } });
    if (authMode === 'firebase' && authUid) void syncHabitNote(authUid, habitId, dateKey, note);
  },

  moveHabit: (habitId, by) => {
    const { habits, saveHabit } = get();
    const before = activeHabits(habits);
    const after = moveListItem(before, before.findIndex((h) => h.id === habitId), by);
    if (after === before) return;
    after.forEach((habit, order) => {
      if (habit.order !== order) saveHabit({ ...habit, order });
    });
  },

  archiveHabit: (habitId, archived) => {
    const { habits, saveHabit } = get();
    const habit = habits[habitId];
    if (!habit) return;
    const next = withArchived(habit, archived, toLocalDateKey());
    // One that comes back goes last. The others may have moved since.
    const last = activeHabits(habits).at(-1);
    saveHabit(archived || !last ? next : { ...next, order: Math.max(next.order, last.order + 1) });
  },

  deleteHabit: (habitId) => {
    const { habits, authMode, authUid } = get();
    const { [habitId]: _gone, ...rest } = habits;
    set({ habits: rest });
    if (authMode === 'firebase' && authUid) void deleteRemoteHabit(authUid, habitId);
  },

  startWorkoutSession: (session) =>
    set({ activeWorkout: session, finishedWorkout: null, activeExerciseId: null }),

  updateActiveWorkout: (updater) =>
    set((s) => ({
      activeWorkout: s.activeWorkout ? updater(s.activeWorkout) : null,
    })),

  setActiveExercise: (exerciseId) => set({ activeExerciseId: exerciseId }),

  finishActiveWorkout: () => {
    const active = get().activeWorkout;
    if (!active) return null;
    const now = Date.now();
    const completedAt = workoutEndTime(active, now);
    const durationMinutes = Math.max(
      1,
      Math.round((completedAt - active.startedAt) / 60_000)
    );
    const finished: WorkoutSession = {
      ...active,
      completedAt,
      durationMinutes,
      updatedAt: now,
      clientMutationId: createMutationId(),
    };
    const didSets = finished.exercises.some((e) => e.sets.some((set) => set.completed));
    set((s) => ({
      activeWorkout: null,
      finishedWorkout: didSets ? { id: finished.id, played: false } : null,
      activeExerciseId: null,
      ...REST_OFF,
      workouts: { ...s.workouts, [finished.id]: finished },
    }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncWorkout(state.authUid, finished);
    }
    return finished;
  },

  discardActiveWorkout: () =>
    set({ activeWorkout: null, finishedWorkout: null, activeExerciseId: null, ...REST_OFF }),

  markFinishedPlayed: () =>
    set((s) => (s.finishedWorkout ? { finishedWorkout: { ...s.finishedWorkout, played: true } } : {})),

  closeFinishedWorkout: () => set({ finishedWorkout: null }),

  saveCompletedWorkout: (workout) => {
    const stamped: WorkoutSession = {
      ...workout,
      updatedAt: Date.now(),
      clientMutationId: createMutationId(),
    };
    set((s) => ({ workouts: { ...s.workouts, [stamped.id]: stamped } }));
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void syncWorkout(state.authUid, stamped);
    }
  },

  deleteWorkout: (workoutId) => {
    set((s) => {
      const next = { ...s.workouts };
      delete next[workoutId];
      return { workouts: next };
    });
    const state = get();
    if (state.authMode === 'firebase' && state.authUid) {
      void deleteRemoteWorkout(state.authUid, workoutId);
    }
  },

  startRestTimer: (seconds) =>
    set(restUntil(Date.now() + seconds * 1000, seconds)),

  tickRestTimer: () =>
    set((s) => {
      if (!s.restTimerRunning || s.restTimerEndsAt === null) return s;
      const seconds = Math.ceil((s.restTimerEndsAt - Date.now()) / 1000);
      if (seconds <= 0) return { ...REST_OFF, restTimerOverAt: s.restTimerEndsAt };
      return seconds === s.restTimerSeconds ? s : { restTimerSeconds: seconds };
    }),

  adjustRestTimer: (seconds) =>
    set((s) => {
      if (!s.restTimerRunning || s.restTimerEndsAt === null) return s;
      const endsAt = s.restTimerEndsAt + seconds * 1000;
      return endsAt <= Date.now() ? REST_OFF : restUntil(endsAt, s.restTimerTarget);
    }),

  stopRestTimer: () => set(REST_OFF),

  appendCoachMessage: (msg) =>
    set((s) => ({ coachMessages: [...s.coachMessages, msg] })),

  clearCoachMessages: () =>
    set({
      coachMessages: [
        {
          id: 'reset-coach',
          role: 'coach',
          content: 'Coach context cleared. Ask about progressive overload, swaps, or volume anytime.',
          timestamp: Date.now(),
        },
      ],
    }),
}));

// Every change to the workout is saved here, whoever made it: a tap, Coach or an Undo (LL-047).
useAppStore.subscribe((state, prev) => {
  if (!state.authUid || state.authUid !== prev.authUid) return;
  if (
    state.activeWorkout === prev.activeWorkout &&
    state.activeExerciseId === prev.activeExerciseId &&
    state.restTimerEndsAt === prev.restTimerEndsAt
  ) {
    return;
  }
  saveActiveWorkout(
    state.authUid,
    state.activeWorkout
      ? {
          workout: state.activeWorkout,
          exerciseId: state.activeExerciseId,
          rest: state.restTimerEndsAt
            ? { endsAt: state.restTimerEndsAt, total: state.restTimerTarget }
            : null,
        }
      : null
  );
});
