import { getStepGoal, setStepGoal } from '@/lib/stepGoal';
import { useAppStore } from '@/store/useAppStore';
import { computeEmaWeightSeries, reconcileSafeMacroTargets, setCalorieCycling } from '@/lib/adaptiveEngine';
import {
  CARDIO_MODALITIES,
  computeWorkoutMetrics,
  detectSessionPRs,
  estimateCardioCalories,
} from '@/lib/fitnessEngine';
import { isHabitAction, noHabitOutcome, runHabitAction, type HabitOutcome } from '@/lib/coachHabits';
import { buildPlannedExercise } from '@/lib/plannedWorkout';
import { buildSplitDays } from '@/lib/onboardingEngine';
import { createMealEntryFromFood } from '@/services/foodService';
import { EXERCISE_BY_ID, EXERCISE_LIBRARY } from '@/data/exercises';
import { MICRONUTRIENTS } from '@/data/micronutrients';
import { STARTER_FOODS, violatesLactoVegetarianConstraint } from '@/data/starterFoods';
import type { CoachStructuredAction } from '@/services/aiService';
import type { BuddyDestination } from '@/lib/buddyEngine';
import type { OmniChangeDiff } from '@/lib/omniCoachEngine';
import { formatWeight, lbsToKg, parseWeightInputToKg } from '@/utils/units';
import { addDaysToLocalKey, toLocalDateKey } from '@/utils/date';
import type {
  BiometricEntry,
  CardioEntry,
  DailyLog,
  EquipmentId,
  ExerciseDefinition,
  FoodItem,
  LoggedExercise,
  MuscleGroup,
  SetType,
  SplitDayPlan,
  UserDocument,
  WorkoutSession,
  WorkoutSet,
} from '@/types';

export interface CoachUndoSnapshot {
  dateKey: string;
  userDoc: UserDocument;
  dailyLog?: DailyLog;
  biometric?: BiometricEntry;
  activeWorkout: WorkoutSession | null;
  workouts: Record<string, WorkoutSession>;
  customFoods?: Record<string, FoodItem>;
  customRecipes?: Record<string, import('@/types').CustomRecipe>;
  customExercises?: Record<string, ExerciseDefinition>;
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function normalizeStr(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function findExerciseByNameOrId(
  query: string,
  customExercises: Record<string, ExerciseDefinition>
): ExerciseDefinition | null {
  const raw = query.trim();
  if (!raw) return null;
  if (customExercises[raw]) return customExercises[raw];
  if (EXERCISE_BY_ID[raw]) return EXERCISE_BY_ID[raw];

  const saved = Object.values(customExercises);
  // Ones from the big list come last, or "bench press" could find a rare version they once tried
  const all = [
    ...saved.filter((e) => !e.fromBigList),
    ...EXERCISE_LIBRARY,
    ...saved.filter((e) => e.fromBigList),
  ];
  const q = normalizeStr(raw);
  const exact = all.find((e) => normalizeStr(e.name) === q || normalizeStr(e.id) === q);
  if (exact) return exact;

  const includes = all.find((e) => normalizeStr(e.name).includes(q) || q.includes(normalizeStr(e.name)));
  if (includes) return includes;

  const tokens = q.split(' ').filter((t) => t.length > 2);
  if (tokens.length === 0) return null;
  let best: ExerciseDefinition | null = null;
  let bestScore = 0;
  for (const ex of all) {
    const hay = normalizeStr(`${ex.name} ${ex.primaryMuscle}`);
    let score = 0;
    for (const t of tokens) {
      if (hay.includes(t)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = ex;
    }
  }
  return bestScore > 0 ? best : null;
}

function findFoodByName(
  query: string,
  customFoods: Record<string, FoodItem>,
  strictNoMeatFishEggs: boolean
): FoodItem | null {
  const q = normalizeStr(query);
  if (!q) return null;
  const all = [...Object.values(customFoods), ...STARTER_FOODS].filter(
    (f) => !strictNoMeatFishEggs || (!f.containsMeatFishOrEggs && !violatesLactoVegetarianConstraint(f.name))
  );
  const exact = all.find((f) => normalizeStr(f.name) === q || normalizeStr(f.id) === q);
  if (exact) return exact;
  const partial = all.find((f) => normalizeStr(f.name).includes(q) || q.includes(normalizeStr(f.name)));
  if (partial) return partial;

  const tokens = q.split(' ').filter((t) => t.length > 2);
  let best: FoodItem | null = null;
  let bestScore = 0;
  for (const f of all) {
    const hay = normalizeStr(f.name);
    let score = 0;
    for (const t of tokens) {
      if (hay.includes(t)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = f;
    }
  }
  return bestScore > 0 ? best : null;
}

function resolveMicronutrientKeys(names: string[]): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = [];
  for (const raw of names) {
    const q = normalizeStr(raw);
    if (!q) continue;
    const match = MICRONUTRIENTS.find(
      (m) =>
        normalizeStr(m.key) === q ||
        normalizeStr(m.name) === q ||
        normalizeStr(m.shortName) === q ||
        normalizeStr(m.name).includes(q) ||
        normalizeStr(m.shortName).includes(q)
    );
    if (match && !out.some((x) => x.key === match.key)) {
      out.push({ key: match.key, label: match.shortName || match.name });
    }
  }
  return out;
}

function findSplitDayIndex(splitDays: SplitDayPlan[], match: string): number {
  const q = normalizeStr(match);
  if (!q) return 0;

  // Check "#1", "day 2", "1"
  const numMatch = q.match(/(?:day\s*)?(\d+)/);
  if (numMatch) {
    const idx = parseInt(numMatch[1], 10) - 1;
    if (idx >= 0 && idx < splitDays.length) return idx;
  }

  // Check weekday names ("monday", "mon", etc.)
  const weekdayIdx = WEEKDAY_NAMES.findIndex(
    (d) => q.includes(d.toLowerCase()) || q.includes(d.slice(0, 3).toLowerCase())
  );
  if (weekdayIdx >= 0) {
    const byDay = splitDays.findIndex((d) => d.dayOfWeek === weekdayIdx);
    if (byDay >= 0) return byDay;
  }

  // Check split day name or focus
  const exact = splitDays.findIndex((d) => normalizeStr(d.name) === q);
  if (exact >= 0) return exact;
  const partial = splitDays.findIndex(
    (d) => normalizeStr(d.name).includes(q) || normalizeStr(d.focus).includes(q) || q.includes(normalizeStr(d.name))
  );
  return partial >= 0 ? partial : 0;
}

function normalizeSetType(raw?: string): SetType {
  if (raw === 'warmup' || raw === 'working' || raw === 'drop' || raw === 'superset' || raw === 'myoreps' || raw === 'partial') {
    return raw;
  }
  if (raw === 'dropset') return 'drop';
  if (raw === 'myo') return 'myoreps';
  return 'working';
}

function normalizeMuscleGroup(raw?: string): MuscleGroup {
  if (raw === 'abs') return 'core';
  const valid: MuscleGroup[] = [
    'chest', 'back', 'quads', 'hamstrings', 'glutes', 'shoulders',
    'biceps', 'triceps', 'calves', 'core', 'forearms',
  ];
  return valid.includes(raw as MuscleGroup) ? (raw as MuscleGroup) : 'chest';
}

function normalizeCardioModality(raw?: string): CardioEntry['modality'] {
  if (raw && raw in CARDIO_MODALITIES) return raw as CardioEntry['modality'];
  if (raw === 'run') return 'running';
  if (raw === 'cycle') return 'indoor_cycling';
  if (raw === 'sports') return 'pickup_sports';
  return 'incline_walk';
}

function normalizeCardioIntensity(raw?: string): CardioEntry['intensity'] {
  if (raw === 'low' || raw === 'moderate' || raw === 'vigorous') return raw;
  if (raw === 'easy') return 'low';
  return 'moderate';
}

function buildLoggedExercise(
  ex: ExerciseDefinition,
  setsCount = 3,
  targetReps = 10
): LoggedExercise {
  const sets: WorkoutSet[] = Array.from({ length: Math.max(1, Math.min(10, setsCount)) }, (_, i) => ({
    id: `set_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
    setNumber: i + 1,
    weightKg: 0,
    reps: targetReps,
    rir: 2,
    setType: 'working',
    completed: false,
  }));
  return {
    id: `lex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    exerciseId: ex.id,
    name: ex.name,
    primaryMuscle: ex.primaryMuscle,
    secondaryMuscles: ex.secondaryMuscles,
    targetRepRange: [Math.max(4, targetReps - 2), Math.min(30, targetReps + 2)],
    restSeconds: ex.defaultRestSeconds || 90,
    sets,
  };
}

function getOrCreateExercise(
  name: string,
  customExercises: Record<string, ExerciseDefinition>,
  saveCustomExercise: (ex: ExerciseDefinition) => void,
  fallbackMuscle: MuscleGroup = 'chest'
): ExerciseDefinition {
  const existing = findExerciseByNameOrId(name, customExercises);
  if (existing) return existing;
  const created: ExerciseDefinition = {
    id: `custom_ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    primaryMuscle: fallbackMuscle,
    secondaryMuscles: [],
    equipment: ['bodyweight', 'dumbbells'],
    movementPattern: 'push',
    isCompound: false,
    defaultRepRange: [8, 12],
    defaultRestSeconds: 90,
    isCustom: true,
  };
  saveCustomExercise(created);
  return created;
}

/**
 * Executes an array of CoachStructuredActions directly against useAppStore,
 * enforcing all safety floors & dietary guardrails and returning a full undo snapshot + diffs.
 */
export function executeCoachActions(
  actions: CoachStructuredAction[],
  options?: { deferNavigation?: boolean }
): {
  diffs: OmniChangeDiff[];
  snapshot: CoachUndoSnapshot | null;
  mutated: boolean;
  suggestedDestination?: BuddyDestination;
  /** Habits have their own way back, so undoing one never touches the rest of the day */
  habits: HabitOutcome;
} {
  const habits = noHabitOutcome();
  const store = useAppStore.getState();
  if (!store.userDoc || actions.length === 0) {
    return { diffs: [], snapshot: null, mutated: false, habits };
  }

  const initialDateKey = store.selectedDate;
  const snapshot: CoachUndoSnapshot = {
    dateKey: initialDateKey,
    userDoc: clone(store.userDoc),
    dailyLog: store.dailyLogs[initialDateKey] ? clone(store.dailyLogs[initialDateKey]) : undefined,
    biometric: store.biometrics[initialDateKey] ? clone(store.biometrics[initialDateKey]) : undefined,
    activeWorkout: store.activeWorkout ? clone(store.activeWorkout) : null,
    workouts: clone(store.workouts),
  };

  let workingDoc = clone(store.userDoc);
  let docMutated = false;
  let anyMutated = false;
  let suggestedDestination: BuddyDestination | undefined;
  const diffs: OmniChangeDiff[] = [];

  const flushDocIfNeeded = () => {
    if (docMutated) {
      workingDoc.updatedAt = Date.now();
      useAppStore.getState().saveUserDocument(workingDoc);
      docMutated = false;
    }
  };

  for (const act of actions) {
    const liveStore = useAppStore.getState();
    const dateKey = liveStore.selectedDate;
    const unitSystem = workingDoc.profile.unitSystem;
    if (isHabitAction(act)) {
      runHabitAction(act, habits);
      continue;
    }

    switch (act.type) {
      // =====================================================================
      // CALORIES & MACROS
      // =====================================================================
      case 'set_calories':
      case 'delta_calories':
      case 'set_protein':
      case 'set_carbs':
      case 'set_fat':
      case 'set_macros': {
        const patch: Partial<Pick<UserDocument['macroTargets'], 'calories' | 'proteinG' | 'carbsG' | 'fatG'>> = {};
        if (act.type === 'set_calories') patch.calories = act.value;
        if (act.type === 'delta_calories') patch.calories = workingDoc.macroTargets.calories + act.value;
        if (act.type === 'set_protein') patch.proteinG = act.value;
        if (act.type === 'set_carbs') patch.carbsG = act.value;
        if (act.type === 'set_fat') patch.fatG = act.value;
        if (act.type === 'set_macros') {
          if (typeof act.calories === 'number') patch.calories = act.calories;
          if (typeof act.proteinG === 'number') patch.proteinG = act.proteinG;
          if (typeof act.carbsG === 'number') patch.carbsG = act.carbsG;
          if (typeof act.fatG === 'number') patch.fatG = act.fatG;
        }
        const before = clone(workingDoc.macroTargets);
        const { macroTargets } = reconcileSafeMacroTargets(workingDoc, patch);
        workingDoc = { ...workingDoc, macroTargets };
        if (macroTargets.calories !== before.calories) {
          diffs.push({ label: 'Daily Calories', before: `${before.calories} kcal`, after: `${macroTargets.calories} kcal` });
        }
        if (macroTargets.proteinG !== before.proteinG) {
          diffs.push({ label: 'Protein Target', before: `${before.proteinG}g`, after: `${macroTargets.proteinG}g` });
        }
        if (macroTargets.carbsG !== before.carbsG) {
          diffs.push({ label: 'Carbs Target', before: `${before.carbsG}g`, after: `${macroTargets.carbsG}g` });
        }
        if (macroTargets.fatG !== before.fatG) {
          diffs.push({ label: 'Fat Target', before: `${before.fatG}g`, after: `${macroTargets.fatG}g` });
        }
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'toggle_calorie_cycling': {
        const prev = workingDoc.activePlan.calorieCyclingEnabled ? 'Shifted' : 'Even';
        setCalorieCycling(
          workingDoc,
          act.enabled
            ? {
                trainingDeltaKcal: Math.max(50, Math.min(500, Math.round(act.trainingDeltaKcal ?? 150))),
                restDeltaKcal: -Math.abs(Math.max(50, Math.min(500, Math.round(act.restDeltaKcal ?? 150)))),
              }
            : null
        );
        diffs.push({
          label: 'Calorie Cycling',
          before: prev,
          after: act.enabled
            ? `Shifted (+${workingDoc.activePlan.trainingDayDeltaKcal}/${workingDoc.activePlan.restDayDeltaKcal})`
            : 'Even',
        });
        docMutated = true;
        anyMutated = true;
        break;
      }

      // =====================================================================
      // FOOD LOG, MEALS, QUICK-ADD, CUSTOM FOODS & HYDRATION
      // =====================================================================
      case 'log_meal': {
        const strict = workingDoc.profile.strictNoMeatFishEggs;
        if (strict && violatesLactoVegetarianConstraint(act.foodName)) {
          diffs.push({
            label: 'Diet Guardrail',
            before: act.foodName,
            after: 'Blocked (lacto-vegetarian)',
          });
          break;
        }
        const matched = findFoodByName(act.foodName, liveStore.customFoods, strict);
        const hour = new Date().getHours();
        const slot =
          act.mealSlot || (hour < 11 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 20 ? 'dinner' : 'snack');

        if (matched) {
          const grams = Math.max(5, Math.min(2000, Math.round(act.grams || matched.servingSizeG || 100)));
          const entry = createMealEntryFromFood({
            food: matched,
            grams,
            mealSlot: slot,
            loggedHour: hour,
          });
          liveStore.addMealEntry(dateKey, entry);
          diffs.push({
            label: 'Logged Meal',
            before: slot,
            after: `${matched.name} (${grams}g • ${entry.calories} kcal)`,
          });
          anyMutated = true;
        } else {
          const grams = Math.max(10, Math.min(2000, Math.round(act.grams || 150)));
          const inferredKcal = Math.round(
            (act.proteinG || 0) * 4 + (act.carbsG || 0) * 4 + (act.fatG || 0) * 9
          );
          const kcal = Math.max(10, Math.round(act.calories ?? (inferredKcal || 250)));
          const p = Math.max(0, Math.round(act.proteinG ?? Math.round((kcal * 0.25) / 4)));
          const c = Math.max(0, Math.round(act.carbsG ?? Math.round((kcal * 0.45) / 4)));
          const f = Math.max(0, Math.round(act.fatG ?? Math.round((kcal * 0.3) / 9)));
          const factor = 100 / grams;
          const adHocFood: FoodItem = {
            id: `ai_food_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            name: act.foodName.trim(),
            source: 'ai_estimate',
            servingSizeG: grams,
            servingLabel: `${grams}g`,
            caloriesPer100g: Math.round(kcal * factor),
            proteinPer100g: Math.round(p * factor * 10) / 10,
            carbsPer100g: Math.round(c * factor * 10) / 10,
            fatPer100g: Math.round(f * factor * 10) / 10,
            micronutrientsPer100g: {},
            dietaryTags: strict ? ['lacto_vegetarian'] : [],
          };
          const entry = createMealEntryFromFood({
            food: adHocFood,
            grams,
            mealSlot: slot,
            loggedHour: hour,
          });
          liveStore.addMealEntry(dateKey, entry);
          diffs.push({
            label: 'Logged Meal',
            before: slot,
            after: `${adHocFood.name} (${grams}g • ${entry.calories} kcal)`,
          });
          anyMutated = true;
        }
        break;
      }

      case 'edit_meal_grams': {
        const log = liveStore.dailyLogs[dateKey];
        if (!log || log.meals.length === 0) break;
        const q = normalizeStr(act.foodName);
        const meal =
          log.meals.find((m) => normalizeStr(m.name).includes(q) || q.includes(normalizeStr(m.name))) ||
          (q.includes('last') ? log.meals[log.meals.length - 1] : undefined);
        if (!meal) break;
        const newGrams = Math.max(5, Math.min(2500, Math.round(act.grams)));
        const ratio = newGrams / Math.max(1, meal.grams);
        const scaledMicros: Record<string, number> = {};
        for (const [k, v] of Object.entries(meal.micronutrients || {})) {
          scaledMicros[k] = Math.round(v * ratio * 1000) / 1000;
        }
        liveStore.removeMealEntry(dateKey, meal.id);
        liveStore.addMealEntry(dateKey, {
          ...meal,
          grams: newGrams,
          calories: Math.round(meal.calories * ratio),
          proteinG: Math.round(meal.proteinG * ratio * 10) / 10,
          carbsG: Math.round(meal.carbsG * ratio * 10) / 10,
          fatG: Math.round(meal.fatG * ratio * 10) / 10,
          micronutrients: scaledMicros,
        });
        diffs.push({
          label: `Edited ${meal.name}`,
          before: `${meal.grams}g (${meal.calories} kcal)`,
          after: `${newGrams}g (${Math.round(meal.calories * ratio)} kcal)`,
        });
        anyMutated = true;
        break;
      }

      case 'remove_meal': {
        const log = liveStore.dailyLogs[dateKey];
        if (!log || log.meals.length === 0) break;
        const q = normalizeStr(act.foodName);
        const meal =
          log.meals.find((m) => m.id === act.foodName || normalizeStr(m.name).includes(q) || q.includes(normalizeStr(m.name))) ||
          (q.includes('last') ? log.meals[log.meals.length - 1] : undefined);
        if (!meal) break;
        liveStore.removeMealEntry(dateKey, meal.id);
        diffs.push({ label: 'Removed Meal', before: `${meal.name} (${meal.calories} kcal)`, after: 'Deleted' });
        anyMutated = true;
        break;
      }

      case 'clear_meals': {
        const log = liveStore.dailyLogs[dateKey];
        if (!log) break;
        const targets = act.mealSlot
          ? log.meals.filter((m) => m.mealSlot === act.mealSlot)
          : log.meals;
        targets.forEach((m) => liveStore.removeMealEntry(dateKey, m.id));
        if (!act.mealSlot) {
          log.quickAdds.forEach((q) => liveStore.removeQuickAddEntry(dateKey, q.id));
        }
        if (targets.length > 0 || (!act.mealSlot && log.quickAdds.length > 0)) {
          diffs.push({
            label: act.mealSlot ? `Cleared ${act.mealSlot}` : 'Cleared Food Log',
            before: `${targets.length} item(s)`,
            after: '0 items',
          });
          anyMutated = true;
        }
        break;
      }

      case 'copy_meals': {
        const from =
          !act.fromDate || act.fromDate.toLowerCase() === 'yesterday'
            ? addDaysToLocalKey(dateKey, -1)
            : act.fromDate;
        const srcLog = liveStore.dailyLogs[from];
        if (!srcLog || srcLog.meals.length === 0) break;
        liveStore.copyOrMoveMeals(
          from,
          dateKey,
          srcLog.meals.map((m) => m.id),
          act.mode || 'copy'
        );
        diffs.push({
          label: act.mode === 'move' ? 'Moved Meals' : 'Copied Meals',
          before: `${from} (${srcLog.meals.length} items)`,
          after: dateKey,
        });
        anyMutated = true;
        break;
      }

      case 'quick_add': {
        const kcal = Math.max(10, Math.min(8000, Math.round(act.calories)));
        const p = Math.max(0, Math.round(act.proteinG || 0));
        const c = Math.max(0, Math.round(act.carbsG || 0));
        const f = Math.max(0, Math.round(act.fatG || 0));
        liveStore.addQuickAddEntry(dateKey, {
          id: `qa_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          label: act.label.trim() || 'Quick Add',
          timestamp: Date.now(),
          loggedHour: new Date().getHours(),
          calories: kcal,
          proteinG: p,
          carbsG: c,
          fatG: f,
        });
        diffs.push({
          label: 'Quick-Add Logged',
          before: act.label,
          after: `${kcal} kcal (${p}P/${c}C/${f}F)`,
        });
        anyMutated = true;
        break;
      }

      case 'remove_quick_add': {
        const log = liveStore.dailyLogs[dateKey];
        if (!log || log.quickAdds.length === 0) break;
        const q = normalizeStr(act.label);
        const match =
          log.quickAdds.find((x) => normalizeStr(x.label).includes(q)) ||
          log.quickAdds[log.quickAdds.length - 1];
        if (!match) break;
        liveStore.removeQuickAddEntry(dateKey, match.id);
        diffs.push({ label: 'Removed Quick-Add', before: match.label, after: 'Deleted' });
        anyMutated = true;
        break;
      }

      case 'set_day_estimate': {
        const prev = liveStore.dailyLogs[dateKey]?.dayQuickEstimateKcal;
        const nextVal = typeof act.kcal === 'number' && act.kcal > 0 ? Math.round(act.kcal) : undefined;
        liveStore.setDayQuickEstimate(dateKey, nextVal);
        diffs.push({
          label: 'Day Estimate',
          before: prev ? `${prev} kcal` : 'Auto-summed',
          after: nextVal ? `${nextVal} kcal` : 'Cleared',
        });
        anyMutated = true;
        break;
      }

      case 'create_custom_food': {
        const servingG = Math.max(5, Math.round(act.servingSizeG || 100));
        const newFood: FoodItem = {
          id: `custom_food_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          name: act.name.trim(),
          source: 'custom',
          servingSizeG: servingG,
          servingLabel: act.servingLabel || `${servingG}g`,
          caloriesPer100g: Math.max(0, Math.round(act.caloriesPer100g)),
          proteinPer100g: Math.max(0, Math.round(act.proteinPer100g * 10) / 10),
          carbsPer100g: Math.max(0, Math.round(act.carbsPer100g * 10) / 10),
          fatPer100g: Math.max(0, Math.round(act.fatPer100g * 10) / 10),
          micronutrientsPer100g: {},
          dietaryTags: workingDoc.profile.strictNoMeatFishEggs ? ['lacto_vegetarian'] : [],
        };
        liveStore.saveCustomFood(newFood);
        if (typeof act.alsoLogGrams === 'number' && act.alsoLogGrams > 0) {
          const hour = new Date().getHours();
          liveStore.addMealEntry(
            dateKey,
            createMealEntryFromFood({
              food: newFood,
              grams: Math.round(act.alsoLogGrams),
              mealSlot: hour < 11 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 20 ? 'dinner' : 'snack',
              loggedHour: hour,
            })
          );
        }
        diffs.push({
          label: 'Custom Food Saved',
          before: 'New',
          after: `${newFood.name} (${newFood.caloriesPer100g} kcal/100g)`,
        });
        anyMutated = true;
        break;
      }

      case 'log_water_ml': {
        const delta = Math.max(-4000, Math.min(5000, Math.round(act.value)));
        liveStore.updateWaterMl(dateKey, delta);
        diffs.push({
          label: 'Hydration',
          before: `${liveStore.dailyLogs[dateKey]?.waterMl || 0} ml`,
          after: `${delta >= 0 ? '+' : ''}${delta} ml`,
        });
        anyMutated = true;
        break;
      }

      case 'set_water_ml': {
        const cur = liveStore.dailyLogs[dateKey]?.waterMl || 0;
        const target = Math.max(0, Math.min(10000, Math.round(act.value)));
        liveStore.updateWaterMl(dateKey, target - cur);
        diffs.push({ label: 'Hydration', before: `${cur} ml`, after: `${target} ml` });
        anyMutated = true;
        break;
      }

      // =====================================================================
      // 84 MICRONUTRIENTS & DIET GUARDRAILS
      // =====================================================================
      case 'pin_micronutrients':
      case 'unpin_micronutrients':
      case 'set_pinned_micronutrients': {
        const resolved = resolveMicronutrientKeys(act.names || []);
        if (resolved.length === 0) break;
        const prevCount = workingDoc.priorityMicronutrients.length;
        if (act.type === 'set_pinned_micronutrients') {
          workingDoc.priorityMicronutrients = resolved.map((r) => r.key).slice(0, 12);
        } else if (act.type === 'pin_micronutrients') {
          const merged = Array.from(new Set([...workingDoc.priorityMicronutrients, ...resolved.map((r) => r.key)]));
          workingDoc.priorityMicronutrients = merged.slice(0, 12);
        } else {
          const removeSet = new Set(resolved.map((r) => r.key));
          workingDoc.priorityMicronutrients = workingDoc.priorityMicronutrients.filter((k) => !removeSet.has(k));
        }
        diffs.push({
          label: 'Pinned Micronutrients',
          before: `${prevCount} pinned`,
          after: resolved.map((r) => r.label).join(', '),
        });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'set_dietary_pattern': {
        const prev = workingDoc.profile.dietaryPattern;
        workingDoc.profile.dietaryPattern = act.value;
        if (act.value === 'vegetarian_dairy' || act.value === 'vegan') {
          workingDoc.profile.strictNoMeatFishEggs = true;
        }
        diffs.push({ label: 'Dietary Pattern', before: prev, after: act.value });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'set_strict_no_meat_fish_eggs': {
        const prev = workingDoc.profile.strictNoMeatFishEggs ? 'Enabled' : 'Disabled';
        workingDoc.profile.strictNoMeatFishEggs = act.enabled;
        diffs.push({
          label: 'Strict No Meat/Fish/Eggs',
          before: prev,
          after: act.enabled ? 'Enabled' : 'Disabled',
        });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'add_allergy': {
        const val = act.value.trim();
        if (!val) break;
        if (!workingDoc.profile.allergies.some((a) => a.toLowerCase() === val.toLowerCase())) {
          workingDoc.profile.allergies = [...workingDoc.profile.allergies, val];
          diffs.push({ label: 'Allergies', before: `${workingDoc.profile.allergies.length - 1}`, after: `+ ${val}` });
          docMutated = true;
          anyMutated = true;
        }
        break;
      }

      case 'remove_allergy': {
        const val = act.value.trim().toLowerCase();
        const nextList = workingDoc.profile.allergies.filter((a) => !a.toLowerCase().includes(val));
        if (nextList.length !== workingDoc.profile.allergies.length) {
          workingDoc.profile.allergies = nextList;
          diffs.push({ label: 'Allergies', before: act.value, after: 'Removed' });
          docMutated = true;
          anyMutated = true;
        }
        break;
      }

      // =====================================================================
      // WORKOUTS, SPLITS, EXERCISES, SETS, GYM PROFILES & CARDIO
      // =====================================================================
      case 'set_split': {
        const prevName = workingDoc.activePlan.splitName;
        const built = buildSplitDays(act.split, Math.max(2, Math.min(6, Math.round(act.days || 4))), workingDoc);
        workingDoc.profile.weeklyLiftingDays = built.splitDays.length;
        workingDoc.activePlan.splitName = built.splitName;
        workingDoc.activePlan.splitDays = built.splitDays;
        workingDoc.activePlan.trainingReasons = built.reasons;
        diffs.push({ label: 'Training Split', before: prevName, after: built.splitName });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'set_custom_split': {
        if (!Array.isArray(act.days) || act.days.length === 0) break;
        const prevName = workingDoc.activePlan.splitName;
        const defaultWeekdays = [1, 2, 4, 5, 6, 3];
        const splitDays: SplitDayPlan[] = act.days.slice(0, 7).map((d, idx) => {
          const exIds = (d.exercises || [])
            .map((name) =>
              getOrCreateExercise(name, liveStore.customExercises, liveStore.saveCustomExercise).id
            )
            .filter(Boolean);
          return {
            id: `split_day_${Date.now()}_${idx}`,
            name: d.name.trim() || `Day ${idx + 1}`,
            focus: d.focus?.trim() || 'Hypertrophy & Strength',
            dayOfWeek:
              typeof d.dayOfWeek === 'number' && d.dayOfWeek >= 0 && d.dayOfWeek <= 6
                ? d.dayOfWeek
                : defaultWeekdays[idx % defaultWeekdays.length],
            targetExerciseIds: exIds.length > 0 ? exIds : ['barbell_bench_press', 'barbell_row'],
            estimatedMinutes: Math.max(20, Math.min(120, Math.round(d.estimatedMinutes || 55))),
          };
        });
        workingDoc.profile.weeklyLiftingDays = splitDays.length;
        workingDoc.activePlan.splitName = act.splitName.trim() || 'Custom AI Split';
        workingDoc.activePlan.splitDays = splitDays;
        delete workingDoc.activePlan.trainingReasons;
        diffs.push({
          label: 'Custom Split',
          before: prevName,
          after: `${workingDoc.activePlan.splitName} (${splitDays.length} days)`,
        });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'edit_split_day': {
        if (workingDoc.activePlan.splitDays.length === 0) break;
        const idx = findSplitDayIndex(workingDoc.activePlan.splitDays, act.dayMatch);
        const target = workingDoc.activePlan.splitDays[idx];
        const prevLabel = target.name;
        if (act.newName) target.name = act.newName.trim();
        if (act.focus) target.focus = act.focus.trim();
        if (typeof act.dayOfWeek === 'number' && act.dayOfWeek >= 0 && act.dayOfWeek <= 6) {
          target.dayOfWeek = act.dayOfWeek;
        }
        if (typeof act.estimatedMinutes === 'number') {
          target.estimatedMinutes = Math.max(20, Math.min(120, Math.round(act.estimatedMinutes)));
        }
        if (Array.isArray(act.exercises) && act.exercises.length > 0) {
          target.targetExerciseIds = act.exercises.map(
            (name) => getOrCreateExercise(name, liveStore.customExercises, liveStore.saveCustomExercise).id
          );
        }
        diffs.push({
          label: `Updated Split Day`,
          before: prevLabel,
          after: `${target.name} (${target.targetExerciseIds.length} exercises)`,
        });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'add_exercise_to_split_day': {
        if (workingDoc.activePlan.splitDays.length === 0) break;
        const idx = findSplitDayIndex(workingDoc.activePlan.splitDays, act.dayMatch);
        const day = workingDoc.activePlan.splitDays[idx];
        const ex = getOrCreateExercise(act.exerciseName, liveStore.customExercises, liveStore.saveCustomExercise);
        if (!day.targetExerciseIds.includes(ex.id)) {
          day.targetExerciseIds = [...day.targetExerciseIds, ex.id];
          diffs.push({ label: `Added to ${day.name}`, before: `${day.targetExerciseIds.length - 1} exercises`, after: ex.name });
          docMutated = true;
          anyMutated = true;
        }
        break;
      }

      case 'remove_exercise_from_split_day': {
        if (workingDoc.activePlan.splitDays.length === 0) break;
        const idx = findSplitDayIndex(workingDoc.activePlan.splitDays, act.dayMatch);
        const day = workingDoc.activePlan.splitDays[idx];
        const matchEx = findExerciseByNameOrId(act.exerciseName, liveStore.customExercises);
        const q = normalizeStr(act.exerciseName);
        const nextIds = day.targetExerciseIds.filter((id) => {
          if (matchEx && id === matchEx.id) return false;
          const def = liveStore.customExercises[id] || EXERCISE_BY_ID[id];
          return !def || !normalizeStr(def.name).includes(q);
        });
        if (nextIds.length !== day.targetExerciseIds.length) {
          day.targetExerciseIds = nextIds;
          diffs.push({ label: `Removed from ${day.name}`, before: matchEx?.name || act.exerciseName, after: 'Removed' });
          docMutated = true;
          anyMutated = true;
        }
        break;
      }

      case 'swap_exercise_in_split_day': {
        if (workingDoc.activePlan.splitDays.length === 0) break;
        const idx = findSplitDayIndex(workingDoc.activePlan.splitDays, act.dayMatch);
        const day = workingDoc.activePlan.splitDays[idx];
        const fromEx = findExerciseByNameOrId(act.fromExercise, liveStore.customExercises);
        const toEx = getOrCreateExercise(act.toExercise, liveStore.customExercises, liveStore.saveCustomExercise);
        const q = normalizeStr(act.fromExercise);
        let replaced = false;
        day.targetExerciseIds = day.targetExerciseIds.map((id) => {
          const def = liveStore.customExercises[id] || EXERCISE_BY_ID[id];
          if ((fromEx && id === fromEx.id) || (def && normalizeStr(def.name).includes(q))) {
            replaced = true;
            return toEx.id;
          }
          return id;
        });
        if (!replaced) day.targetExerciseIds.push(toEx.id);
        diffs.push({ label: `Swapped in ${day.name}`, before: fromEx?.name || act.fromExercise, after: toEx.name });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'apply_deload_week': {
        const prev = workingDoc.activePlan.splitName;
        workingDoc.activePlan.splitName = prev.includes('Deload') ? prev : `${prev} (Deload Week)`;
        workingDoc.activePlan.splitDays = workingDoc.activePlan.splitDays.map((day) => ({
          ...day,
          focus: day.focus.includes('Deload') ? day.focus : `${day.focus} • Deload (3–4 RIR)`,
          targetExerciseIds: day.targetExerciseIds.slice(0, Math.max(3, day.targetExerciseIds.length - 1)),
          estimatedMinutes: Math.max(30, Math.round(day.estimatedMinutes * 0.75)),
        }));
        diffs.push({ label: 'Deload Week', before: prev, after: workingDoc.activePlan.splitName });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'start_workout': {
        flushDocIfNeeded();
        let title = act.title?.trim() || 'Custom Workout';
        let plannedDay: SplitDayPlan | undefined;
        let exerciseDefs: ExerciseDefinition[] = [];

        if (Array.isArray(act.exercises) && act.exercises.length > 0) {
          exerciseDefs = act.exercises.map((name) =>
            getOrCreateExercise(name, liveStore.customExercises, liveStore.saveCustomExercise)
          );
        } else if (workingDoc.activePlan.splitDays.length > 0) {
          const idx = act.splitDayMatch
            ? findSplitDayIndex(workingDoc.activePlan.splitDays, act.splitDayMatch)
            : 0;
          const day = workingDoc.activePlan.splitDays[idx];
          title = act.title?.trim() || day.name;
          plannedDay = day;
          exerciseDefs = day.targetExerciseIds
            .map((id) => liveStore.customExercises[id] || EXERCISE_BY_ID[id])
            .filter(Boolean);
        }

        const session: WorkoutSession = {
          id: `wo_${Date.now()}`,
          date: dateKey,
          splitDayName: title,
          gymProfileId: workingDoc.activeGymProfileId,
          startedAt: Date.now(),
          durationMinutes: 0,
          exercises: exerciseDefs.map((ex) => buildPlannedExercise(ex, plannedDay, workingDoc, liveStore.workouts)),
          totalVolumeKg: 0,
          hardSetsCount: 0,
          prsHit: [],
          updatedAt: Date.now(),
        };
        liveStore.startWorkoutSession(session);
        diffs.push({
          label: 'Started Workout',
          before: 'Idle',
          after: `${session.splitDayName} (${session.exercises.length} exercises)`,
        });
        anyMutated = true;
        break;
      }

      case 'add_exercise_to_workout': {
        const ex = getOrCreateExercise(act.exerciseName, liveStore.customExercises, liveStore.saveCustomExercise);
        const logged = buildLoggedExercise(ex, act.sets || 3, act.targetReps || ex.defaultRepRange[1] || 10);
        if (!liveStore.activeWorkout) {
          liveStore.startWorkoutSession({
            id: `wo_${Date.now()}`,
            date: dateKey,
            splitDayName: 'Custom Session',
            gymProfileId: workingDoc.activeGymProfileId,
            startedAt: Date.now(),
            durationMinutes: 0,
            exercises: [logged],
            totalVolumeKg: 0,
            hardSetsCount: 0,
            prsHit: [],
            updatedAt: Date.now(),
          });
        } else {
          liveStore.updateActiveWorkout((cur) => ({
            ...cur,
            exercises: [...cur.exercises, logged],
          }));
        }
        diffs.push({
          label: 'Added Exercise',
          before: 'Active Workout',
          after: `${ex.name} (${logged.sets.length} sets)`,
        });
        anyMutated = true;
        break;
      }

      case 'remove_exercise_from_workout': {
        if (!liveStore.activeWorkout) break;
        const q = normalizeStr(act.exerciseName);
        const beforeLen = liveStore.activeWorkout.exercises.length;
        const target = liveStore.activeWorkout.exercises.find(
          (e) => normalizeStr(e.name).includes(q) || q.includes(normalizeStr(e.name))
        );
        if (!target) break;
        liveStore.updateActiveWorkout((cur) => ({
          ...cur,
          exercises: cur.exercises.filter((e) => e.exerciseId !== target.exerciseId),
        }));
        if (beforeLen > 0) {
          diffs.push({ label: 'Removed Exercise', before: target.name, after: 'Removed' });
          anyMutated = true;
        }
        break;
      }

      case 'swap_exercise_in_workout': {
        if (!liveStore.activeWorkout) break;
        const q = normalizeStr(act.fromExercise);
        const target =
          liveStore.activeWorkout.exercises.find(
            (e) => normalizeStr(e.name).includes(q) || q.includes(normalizeStr(e.name))
          ) || liveStore.activeWorkout.exercises[0];
        if (!target) break;
        const toEx = getOrCreateExercise(
          act.toExercise,
          liveStore.customExercises,
          liveStore.saveCustomExercise,
          target.primaryMuscle
        );
        liveStore.updateActiveWorkout((cur) => ({
          ...cur,
          exercises: cur.exercises.map((e) =>
            e.exerciseId === target.exerciseId
              ? {
                  ...e,
                  exerciseId: toEx.id,
                  name: toEx.name,
                  primaryMuscle: toEx.primaryMuscle,
                  secondaryMuscles: toEx.secondaryMuscles,
                }
              : e
          ),
        }));
        diffs.push({ label: 'Swapped Exercise', before: target.name, after: toEx.name });
        anyMutated = true;
        break;
      }

      case 'log_workout_set': {
        let active = useAppStore.getState().activeWorkout;
        const matchedEx = getOrCreateExercise(
          act.exerciseName,
          liveStore.customExercises,
          liveStore.saveCustomExercise
        );
        const weightKg =
          typeof act.weight === 'number'
            ? (act.unit || (unitSystem === 'imperial' ? 'lb' : 'kg')) === 'lb'
              ? lbsToKg(act.weight)
              : act.weight
            : 0;
        const reps = Math.max(1, Math.min(100, Math.round(act.reps || 8)));
        const rir = typeof act.rir === 'number' ? Math.max(0, Math.min(6, Math.round(act.rir))) : 2;
        const setType = normalizeSetType(act.setType);
        const completed = act.completed !== false;

        if (!active) {
          const logged = buildLoggedExercise(matchedEx, 1, reps);
          logged.sets[0] = { ...logged.sets[0], weightKg, reps, rir, setType, completed };
          liveStore.startWorkoutSession({
            id: `wo_${Date.now()}`,
            date: dateKey,
            splitDayName: 'Live Workout',
            gymProfileId: workingDoc.activeGymProfileId,
            startedAt: Date.now(),
            durationMinutes: 0,
            exercises: [logged],
            totalVolumeKg: 0,
            hardSetsCount: 0,
            prsHit: [],
            updatedAt: Date.now(),
          });
          active = useAppStore.getState().activeWorkout;
        } else {
          const q = normalizeStr(act.exerciseName);
          liveStore.updateActiveWorkout((cur) => {
            const exists = cur.exercises.some(
              (e) => e.exerciseId === matchedEx.id || normalizeStr(e.name).includes(q)
            );
            const nextExercises = exists
              ? cur.exercises.map((e) => {
                  if (e.exerciseId !== matchedEx.id && !normalizeStr(e.name).includes(q)) return e;
                  const sets = [...e.sets];
                  const idx =
                    typeof act.setNumber === 'number' && act.setNumber >= 1
                      ? act.setNumber - 1
                      : sets.findIndex((s) => !s.completed);
                  if (idx >= 0 && idx < sets.length) {
                    sets[idx] = {
                      ...sets[idx],
                      weightKg: typeof act.weight === 'number' ? weightKg : sets[idx].weightKg,
                      reps,
                      rir,
                      setType,
                      completed,
                    };
                  } else {
                    sets.push({
                      id: `set_${Date.now()}_${sets.length}`,
                      setNumber: sets.length + 1,
                      weightKg,
                      reps,
                      rir,
                      setType,
                      completed,
                    });
                  }
                  return { ...e, sets };
                })
              : [
                  ...cur.exercises,
                  {
                    ...buildLoggedExercise(matchedEx, 1, reps),
                    sets: [
                      {
                        id: `set_${Date.now()}_0`,
                        setNumber: 1,
                        weightKg,
                        reps,
                        rir,
                        setType,
                        completed,
                      },
                    ],
                  },
                ];
            const metrics = computeWorkoutMetrics(nextExercises);
            return { ...cur, exercises: nextExercises, ...metrics };
          });
        }
        diffs.push({
          label: `Logged Set • ${matchedEx.name}`,
          before: act.setNumber ? `Set ${act.setNumber}` : 'Next set',
          after: `${formatWeight(weightKg, unitSystem)} × ${reps}`,
        });
        anyMutated = true;
        break;
      }

      case 'update_workout_sets': {
        const active = useAppStore.getState().activeWorkout;
        if (!active) break;
        const q = normalizeStr(act.exerciseName);
        const isAll = !q || q === 'all' || q === 'every';
        const weightKg =
          typeof act.weight === 'number'
            ? (act.unit || (unitSystem === 'imperial' ? 'lb' : 'kg')) === 'lb'
              ? lbsToKg(act.weight)
              : act.weight
            : undefined;
        liveStore.updateActiveWorkout((cur) => {
          const nextExercises = cur.exercises.map((e) => {
            if (!isAll && !normalizeStr(e.name).includes(q) && !q.includes(normalizeStr(e.name))) {
              return e;
            }
            let sets = [...e.sets];
            if (typeof act.setsCount === 'number' && act.setsCount >= 1) {
              const targetCount = Math.min(12, Math.round(act.setsCount));
              while (sets.length < targetCount) {
                const template = sets[sets.length - 1];
                sets.push({
                  id: `set_${Date.now()}_${sets.length}`,
                  setNumber: sets.length + 1,
                  weightKg: template?.weightKg || 0,
                  reps: template?.reps || 10,
                  rir: template?.rir ?? 2,
                  setType: 'working',
                  completed: false,
                });
              }
              if (sets.length > targetCount) sets = sets.slice(0, targetCount);
            }
            sets = sets.map((s) => {
              let nextW = s.weightKg;
              if (typeof weightKg === 'number') nextW = weightKg;
              else if (typeof act.weightDeltaPct === 'number') {
                nextW = Math.max(0, Math.round(s.weightKg * (1 + act.weightDeltaPct / 100) * 2) / 2);
              }
              return {
                ...s,
                weightKg: nextW,
                reps: typeof act.reps === 'number' ? Math.max(1, Math.round(act.reps)) : s.reps,
                rir: typeof act.rir === 'number' ? Math.max(0, Math.min(6, Math.round(act.rir))) : s.rir,
                completed: typeof act.markCompleted === 'boolean' ? act.markCompleted : s.completed,
              };
            });
            return { ...e, sets };
          });
          const metrics = computeWorkoutMetrics(nextExercises);
          return { ...cur, exercises: nextExercises, ...metrics };
        });
        diffs.push({
          label: 'Updated Workout Sets',
          before: isAll ? 'All exercises' : act.exerciseName,
          after: [
            act.setsCount ? `${act.setsCount} sets` : '',
            typeof act.weight === 'number' ? `${act.weight}${act.unit || (unitSystem === 'imperial' ? 'lb' : 'kg')}` : '',
            typeof act.weightDeltaPct === 'number' ? `${act.weightDeltaPct > 0 ? '+' : ''}${act.weightDeltaPct}% load` : '',
            typeof act.reps === 'number' ? `${act.reps} reps` : '',
          ]
            .filter(Boolean)
            .join(' • ') || 'Updated',
        });
        anyMutated = true;
        break;
      }

      case 'finish_workout': {
        const active = useAppStore.getState().activeWorkout;
        if (!active) break;
        const metrics = computeWorkoutMetrics(active.exercises);
        const prs = detectSessionPRs(
          { ...active, ...metrics },
          Object.values(liveStore.workouts),
          unitSystem
        );
        liveStore.updateActiveWorkout((cur) => ({
          ...cur,
          ...metrics,
          prsHit: prs,
          completedAt: Date.now(),
        }));
        const finished = liveStore.finishActiveWorkout();
        if (finished) {
          diffs.push({
            label: 'Workout Completed',
            before: finished.splitDayName,
            after: `${metrics.hardSetsCount} hard sets${prs.length > 0 ? ` • ${prs.length} PR(s)` : ''}`,
          });
          anyMutated = true;
        }
        break;
      }

      case 'discard_workout': {
        if (!liveStore.activeWorkout) break;
        const name = liveStore.activeWorkout.splitDayName;
        liveStore.discardActiveWorkout();
        diffs.push({ label: 'Discarded Workout', before: name, after: 'Cleared' });
        anyMutated = true;
        break;
      }

      case 'delete_workout': {
        const all = Object.values(liveStore.workouts).sort((a, b) => b.date.localeCompare(a.date));
        if (all.length === 0) break;
        const q = normalizeStr(act.workoutMatch);
        const target =
          all.find(
            (w) =>
              w.id === act.workoutMatch ||
              w.date === act.workoutMatch ||
              normalizeStr(w.splitDayName).includes(q)
          ) || (q.includes('last') || q.includes('latest') ? all[0] : undefined);
        if (!target) break;
        liveStore.deleteWorkout(target.id);
        diffs.push({ label: 'Deleted Workout', before: `${target.splitDayName} (${target.date})`, after: 'Deleted' });
        anyMutated = true;
        break;
      }

      case 'create_custom_exercise': {
        const ex: ExerciseDefinition = {
          id: `custom_ex_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          name: act.name.trim(),
          primaryMuscle: normalizeMuscleGroup(act.primaryMuscle),
          secondaryMuscles: [],
          equipment: act.equipment && act.equipment.length > 0 ? act.equipment : ['dumbbells', 'bodyweight'],
          movementPattern: 'push',
          isCompound: false,
          defaultRepRange: [8, 12],
          defaultRestSeconds: 90,
          isCustom: true,
        };
        liveStore.saveCustomExercise(ex);
        diffs.push({ label: 'Custom Exercise', before: 'New', after: `${ex.name} (${ex.primaryMuscle})` });
        anyMutated = true;
        break;
      }

      case 'start_rest_timer': {
        const secs = Math.max(15, Math.min(600, Math.round(act.seconds || 90)));
        liveStore.startRestTimer(secs);
        diffs.push({ label: 'Rest Timer', before: 'Off', after: `${secs}s started` });
        anyMutated = true;
        break;
      }

      case 'switch_gym_profile': {
        const q = normalizeStr(act.name);
        const match = workingDoc.gymProfiles.find(
          (g) => normalizeStr(g.name).includes(q) || q.includes(normalizeStr(g.name))
        );
        if (match) {
          const prev = workingDoc.gymProfiles.find((g) => g.id === workingDoc.activeGymProfileId)?.name || 'Default';
          workingDoc.activeGymProfileId = match.id;
          diffs.push({ label: 'Active Gym', before: prev, after: match.name });
          docMutated = true;
          anyMutated = true;
        }
        break;
      }

      case 'create_gym_profile': {
        const newProfile = {
          id: `gym_${Date.now()}`,
          name: act.name.trim() || 'Custom Gym',
          description: 'Created via AI Coach',
          equipment: (act.equipment && act.equipment.length > 0
            ? act.equipment
            : ['bodyweight', 'dumbbells']) as EquipmentId[],
        };
        workingDoc.gymProfiles = [...workingDoc.gymProfiles, newProfile];
        if (act.setActive !== false) {
          workingDoc.activeGymProfileId = newProfile.id;
        }
        diffs.push({ label: 'Gym Profile', before: 'New', after: newProfile.name });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'update_gym_equipment': {
        const gym = act.gymName
          ? workingDoc.gymProfiles.find((g) => normalizeStr(g.name).includes(normalizeStr(act.gymName!)))
          : workingDoc.gymProfiles.find((g) => g.id === workingDoc.activeGymProfileId) || workingDoc.gymProfiles[0];
        if (!gym) break;
        const set = new Set<EquipmentId>(gym.equipment);
        (act.add || []).forEach((e) => set.add(e));
        (act.remove || []).forEach((e) => set.delete(e));
        gym.equipment = Array.from(set);
        diffs.push({
          label: `${gym.name} Equipment`,
          before: 'Updated',
          after: `${gym.equipment.length} items`,
        });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'log_cardio': {
        const modality = normalizeCardioModality(act.modality);
        const durationMinutes = Math.max(5, Math.min(300, Math.round(act.durationMinutes || 30)));
        const intensity = normalizeCardioIntensity(act.intensity);
        const preview = estimateCardioCalories({
          modality,
          intensity,
          durationMinutes,
          weightKg: workingDoc.profile.currentWeightKg,
        });
        liveStore.addCardioSession(dateKey, {
          id: `cardio_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          modality,
          label: CARDIO_MODALITIES[modality].label,
          durationMinutes,
          intensity,
          metValue: preview.metValue,
          estimatedCaloriesBurned: preview.estimatedCaloriesBurned,
          timestamp: Date.now(),
        });
        diffs.push({
          label: 'Logged Cardio',
          before: CARDIO_MODALITIES[modality].label,
          after: `${durationMinutes} min (~${preview.estimatedCaloriesBurned} kcal)`,
        });
        anyMutated = true;
        break;
      }

      case 'remove_cardio': {
        const log = liveStore.dailyLogs[dateKey];
        if (!log || log.cardioSessions.length === 0) break;
        const q = act.label ? normalizeStr(act.label) : '';
        const match =
          (q && log.cardioSessions.find((c) => normalizeStr(c.label).includes(q))) ||
          log.cardioSessions[log.cardioSessions.length - 1];
        if (!match) break;
        liveStore.removeCardioSession(dateKey, match.id);
        diffs.push({ label: 'Removed Cardio', before: `${match.label} (${match.durationMinutes}m)`, after: 'Deleted' });
        anyMutated = true;
        break;
      }

      // =====================================================================
      // GOALS, STRATEGY, PROFILE, BIOMETRICS, SHORTCUTS & NAVIGATION
      // =====================================================================
      case 'set_goal': {
        const prev = workingDoc.activePlan.goal;
        workingDoc.activePlan.goal = act.value;
        diffs.push({ label: 'Primary Goal', before: prev, after: act.value });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'set_program_mode': {
        const prev = workingDoc.programMode;
        workingDoc.programMode = act.value;
        diffs.push({ label: 'Program Mode', before: prev, after: act.value });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'set_weekly_rate_pct': {
        const prev = workingDoc.activePlan.weeklyRatePctBW;
        const next = Math.max(-1.5, Math.min(1.5, Math.round(act.value * 100) / 100));
        workingDoc.activePlan.weeklyRatePctBW = next;
        diffs.push({ label: 'Weekly Pace', before: `${prev}%/wk`, after: `${next}%/wk` });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'set_goal_weight_lb':
      case 'set_goal_weight_kg': {
        const prevKg = workingDoc.profile.goalWeightKg || workingDoc.profile.currentWeightKg;
        const nextKg =
          act.type === 'set_goal_weight_lb'
            ? parseWeightInputToKg(act.value, 'imperial')
            : parseWeightInputToKg(act.value, 'metric');
        workingDoc.profile.goalWeightKg = nextKg;
        diffs.push({
          label: 'Goal Weight',
          before: formatWeight(prevKg, unitSystem),
          after: formatWeight(nextKg, unitSystem),
        });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'set_steps_goal': {
        const prevSteps = getStepGoal(workingDoc.expenditureModifiers);
        const nextSteps = Math.max(2000, Math.min(35000, Math.round(act.value)));
        setStepGoal(workingDoc.expenditureModifiers, nextSteps);
        diffs.push({ label: 'Daily Step Goal', before: prevSteps.toLocaleString(), after: nextSteps.toLocaleString() });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'set_checkin_day': {
        const prevDay = workingDoc.activePlan.checkInDay;
        workingDoc.activePlan.checkInDay = act.day;
        diffs.push({ label: 'Check-In Day', before: prevDay, after: act.day });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'set_unit_system': {
        const prevUnit = workingDoc.profile.unitSystem;
        workingDoc.profile.unitSystem = act.value;
        diffs.push({ label: 'Units', before: prevUnit, after: act.value });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'update_profile': {
        const changes: string[] = [];
        if (act.displayName && act.displayName.trim()) {
          workingDoc.profile.displayName = act.displayName.trim();
          changes.push(`Name → ${workingDoc.profile.displayName}`);
        }
        if (typeof act.age === 'number' && act.age >= 5 && act.age <= 110) {
          workingDoc.profile.age = Math.round(act.age);
          changes.push(`Age → ${workingDoc.profile.age}`);
        }
        if (act.sex === 'male' || act.sex === 'female') {
          workingDoc.profile.sex = act.sex;
          changes.push(`Sex → ${act.sex}`);
        }
        if (typeof act.heightCm === 'number' && act.heightCm >= 100 && act.heightCm <= 250) {
          workingDoc.profile.heightCm = Math.round(act.heightCm);
          changes.push(`Height → ${workingDoc.profile.heightCm}cm`);
        } else if (typeof act.heightInches === 'number' && act.heightInches >= 40 && act.heightInches <= 96) {
          workingDoc.profile.heightCm = Math.round(act.heightInches * 2.54);
          changes.push(`Height → ${workingDoc.profile.heightCm}cm`);
        }
        if (typeof act.bodyFatPct === 'number' && act.bodyFatPct >= 3 && act.bodyFatPct <= 60) {
          workingDoc.profile.bodyFatPct = Math.round(act.bodyFatPct * 10) / 10;
          changes.push(`Body Fat → ${workingDoc.profile.bodyFatPct}%`);
        }
        if (typeof act.weeklyLiftingDays === 'number') {
          workingDoc.profile.weeklyLiftingDays = Math.max(0, Math.min(7, Math.round(act.weeklyLiftingDays)));
          changes.push(`Lifting Days → ${workingDoc.profile.weeklyLiftingDays}/wk`);
        }
        if (act.trainingMode) {
          workingDoc.profile.trainingMode = act.trainingMode;
          changes.push(`Training Mode → ${act.trainingMode}`);
        }
        if (act.dailyStepBracket) {
          workingDoc.profile.dailyStepBracket = act.dailyStepBracket;
          changes.push(`Step Bracket → ${act.dailyStepBracket}`);
        }
        if (changes.length > 0) {
          diffs.push({ label: 'Profile Updated', before: 'Previous', after: changes.join(', ') });
          docMutated = true;
          anyMutated = true;
        }
        break;
      }

      case 'log_steps': {
        const nextSteps = Math.max(0, Math.min(80000, Math.round(act.value)));
        liveStore.updateSteps(dateKey, nextSteps);
        diffs.push({ label: 'Logged Steps', before: dateKey, after: nextSteps.toLocaleString() });
        anyMutated = true;
        break;
      }

      case 'log_weight_lb':
      case 'log_weight_kg': {
        const kg =
          act.type === 'log_weight_lb'
            ? parseWeightInputToKg(act.value, 'imperial')
            : parseWeightInputToKg(act.value, 'metric');
        const existing = liveStore.biometrics[dateKey];
        const nextMeasurements = { ...(existing?.measurements || {}) };
        if (typeof act.waistCm === 'number') nextMeasurements.waistCm = act.waistCm;
        if (typeof act.chestCm === 'number') nextMeasurements.chestCm = act.chestCm;
        if (typeof act.armsCm === 'number') nextMeasurements.armsCm = act.armsCm;
        if (typeof act.thighsCm === 'number') nextMeasurements.thighsCm = act.thighsCm;
        const draft: BiometricEntry = {
          ...existing,
          date: dateKey,
          scaleWeightKg: kg,
          ...(typeof act.bodyFatPct === 'number' ? { bodyFatPct: act.bodyFatPct } : {}),
          measurements: nextMeasurements,
          updatedAt: Date.now(),
        };
        const series = computeEmaWeightSeries(
          { ...liveStore.biometrics, [dateKey]: draft },
          dateKey,
          30
        );
        const todayEma = series.find((p) => p.date === dateKey)?.emaTrendWeightKg;
        liveStore.saveBiometricEntry({ ...draft, emaTrendWeightKg: todayEma ?? kg });
        workingDoc.profile.currentWeightKg = kg;
        docMutated = true;
        diffs.push({
          label: 'Logged Weigh-In',
          before: dateKey,
          after: `${formatWeight(kg, unitSystem)}${typeof act.bodyFatPct === 'number' ? ` • ${act.bodyFatPct}% BF` : ''}`,
        });
        anyMutated = true;
        break;
      }

      case 'toggle_cycle_tracking': {
        workingDoc.cycleTrackingEnabled = act.enabled;
        diffs.push({
          label: 'Cycle Tracking',
          before: act.enabled ? 'Off' : 'On',
          after: act.enabled ? 'On' : 'Off',
        });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'set_cycle_phase': {
        liveStore.setCyclePhaseTag(dateKey, act.phase || undefined);
        diffs.push({ label: 'Cycle Phase', before: dateKey, after: act.phase || 'Cleared' });
        anyMutated = true;
        break;
      }

      case 'update_shortcuts': {
        workingDoc.shortcutsConfig = {
          ...workingDoc.shortcutsConfig,
          ...(typeof act.showBarcode === 'boolean' ? { showBarcode: act.showBarcode } : {}),
          ...(typeof act.showAiPhoto === 'boolean' ? { showAiPhoto: act.showAiPhoto } : {}),
          ...(typeof act.showAiText === 'boolean' ? { showAiText: act.showAiText } : {}),
          ...(typeof act.showQuickAdd === 'boolean' ? { showQuickAdd: act.showQuickAdd } : {}),
          ...(typeof act.showWorkout === 'boolean' ? { showWorkout: act.showWorkout } : {}),
          ...(typeof act.showCardio === 'boolean' ? { showCardio: act.showCardio } : {}),
          ...(typeof act.showWeight === 'boolean' ? { showWeight: act.showWeight } : {}),
        };
        diffs.push({ label: 'Quick-Add Shortcuts', before: 'Previous', after: 'Updated' });
        docMutated = true;
        anyMutated = true;
        break;
      }

      case 'set_selected_date': {
        const lower = act.date.trim().toLowerCase();
        const nextDate =
          lower === 'today'
            ? toLocalDateKey()
            : lower === 'yesterday'
              ? addDaysToLocalKey(toLocalDateKey(), -1)
              : /^\d{4}-\d{2}-\d{2}$/.test(act.date.trim())
                ? act.date.trim()
                : dateKey;
        liveStore.setSelectedDate(nextDate);
        diffs.push({ label: 'Selected Date', before: dateKey, after: nextDate });
        anyMutated = true;
        break;
      }

      case 'navigate_tab': {
        const tabToDestination: Record<
          'hub' | 'nutrition' | 'fitness' | 'analytics' | 'profile',
          BuddyDestination
        > = {
          hub: 'dashboard',
          nutrition: 'food_log',
          fitness: 'fitness',
          analytics: 'strategy',
          profile: 'profile',
        };
        const mappedDest = tabToDestination[act.tab];
        if (options?.deferNavigation) {
          if (mappedDest) suggestedDestination = mappedDest;
        } else {
          liveStore.setActiveTab(act.tab);
          diffs.push({ label: 'Opened Tab', before: liveStore.activeTab, after: act.tab });
          anyMutated = true;
        }
        break;
      }
    }
  }

  flushDocIfNeeded();

  return {
    diffs,
    snapshot: anyMutated ? snapshot : null,
    mutated: anyMutated,
    suggestedDestination,
    habits,
  };
}

/**
 * Restores the entire workspace (userDoc, dailyLog, biometric, workouts, activeWorkout)
 * to its exact state before a Coach action turn.
 */
export function restoreCoachUndoSnapshot(snapshot: CoachUndoSnapshot): void {
  useAppStore.setState((state) => {
    const nextDailyLogs = { ...state.dailyLogs };
    if (snapshot.dailyLog) {
      nextDailyLogs[snapshot.dateKey] = snapshot.dailyLog;
    } else {
      delete nextDailyLogs[snapshot.dateKey];
    }

    const nextBiometrics = { ...state.biometrics };
    if (snapshot.biometric) {
      nextBiometrics[snapshot.dateKey] = snapshot.biometric;
    } else {
      delete nextBiometrics[snapshot.dateKey];
    }

    return {
      dailyLogs: nextDailyLogs,
      biometrics: nextBiometrics,
      workouts: snapshot.workouts,
      activeWorkout: snapshot.activeWorkout,
      ...(snapshot.customFoods ? { customFoods: snapshot.customFoods } : {}),
      ...(snapshot.customRecipes ? { customRecipes: snapshot.customRecipes } : {}),
      ...(snapshot.customExercises ? { customExercises: snapshot.customExercises } : {}),
    };
  });

  useAppStore.getState().saveUserDocument(snapshot.userDoc);
}
