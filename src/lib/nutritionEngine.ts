import type {
  CustomRecipe,
  DailyLog,
  FoodItem,
  MealEntry,
  MicronutrientMap,
} from '@/types';
import {
  STARTER_FOOD_BY_ID,
  violatesLactoVegetarianConstraint,
} from '@/data/starterFoods';
import { recipeToFoodItem } from '@/services/foodService';

export type ServingUnitId = 'g' | 'serving' | 'oz' | 'cup' | 'tbsp';

export interface ServingUnitOption {
  id: ServingUnitId;
  label: string;
  shortLabel: string;
  gramsPerUnit: number;
  step: number;
  decimals: number;
}

export function getServingUnitsForFood(
  food: Pick<FoodItem, 'servingSizeG' | 'servingLabel'>
): ServingUnitOption[] {
  const safeServingG = Math.max(1, Math.round(food.servingSizeG || 100));
  return [
    { id: 'g', label: 'Grams (g)', shortLabel: 'g', gramsPerUnit: 1, step: 10, decimals: 0 },
    {
      id: 'serving',
      label: `Serving (${safeServingG}g)`,
      shortLabel: 'serving',
      gramsPerUnit: safeServingG,
      step: 0.5,
      decimals: 1,
    },
    { id: 'oz', label: 'Ounces (oz)', shortLabel: 'oz', gramsPerUnit: 28.3495, step: 0.5, decimals: 1 },
    { id: 'cup', label: 'Cup (~240g)', shortLabel: 'cup', gramsPerUnit: 240, step: 0.25, decimals: 2 },
    { id: 'tbsp', label: 'Tablespoon (15g)', shortLabel: 'tbsp', gramsPerUnit: 15, step: 0.5, decimals: 1 },
  ];
}

function getGramsPerUnit(unit: ServingUnitId, servingSizeG: number): { gramsPerUnit: number; decimals: number } {
  const safeServing = Math.max(1, servingSizeG || 100);
  switch (unit) {
    case 'g':
      return { gramsPerUnit: 1, decimals: 0 };
    case 'serving':
      return { gramsPerUnit: safeServing, decimals: 1 };
    case 'oz':
      return { gramsPerUnit: 28.3495, decimals: 1 };
    case 'cup':
      return { gramsPerUnit: 240, decimals: 2 };
    case 'tbsp':
      return { gramsPerUnit: 15, decimals: 1 };
  }
}

export function servingQuantityToGrams(
  quantity: number,
  unit: ServingUnitId,
  servingSizeG: number
): number {
  const { gramsPerUnit } = getGramsPerUnit(unit, servingSizeG);
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
  return Math.max(1, Math.round(safeQty * gramsPerUnit));
}

export function gramsToServingQuantity(
  grams: number,
  unit: ServingUnitId,
  servingSizeG: number
): number {
  const { gramsPerUnit, decimals } = getGramsPerUnit(unit, servingSizeG);
  const safeGrams = Math.max(1, Number.isFinite(grams) ? grams : 1);
  const factor = Math.pow(10, decimals);
  const val = Math.round((safeGrams / gramsPerUnit) * factor) / factor;
  return Math.max(decimals === 0 ? 1 : 0.1, val);
}

export function formatServingLabel(
  quantity: number,
  unit: ServingUnitId,
  grams: number,
  defaultServingLabel?: string
): string {
  const safeGrams = Math.max(1, Math.round(grams));
  if (unit === 'g') return `${safeGrams}g`;
  const roundedQty = Math.round(quantity * 100) / 100;
  if (unit === 'serving' && roundedQty === 1 && defaultServingLabel) {
    return defaultServingLabel.includes(`${safeGrams}g`)
      ? defaultServingLabel
      : `${defaultServingLabel} (${safeGrams}g)`;
  }
  const unitName = unit === 'cup' && roundedQty !== 1 ? 'cups' : unit === 'serving' && roundedQty !== 1 ? 'servings' : unit;
  return `${roundedQty} ${unitName} (${safeGrams}g)`;
}

/**
 * Infers the most likely serving unit from a logged meal's servingLabel so MealEditModal
 * reopens on the unit the user originally logged instead of always resetting to 'g'.
 */
export function inferServingUnitFromMeal(
  servingLabel: string | undefined,
  servingSizeG: number,
  grams: number
): ServingUnitId {
  const raw = (servingLabel || '').toLowerCase().trim();
  if (!raw) return 'g';
  if (/^\d+(?:\.\d+)?\s*g\b/.test(raw)) return 'g';
  if (/\bcups?\b/.test(raw)) return 'cup';
  if (/\btbsps?\b|\btablespoons?\b/.test(raw)) return 'tbsp';
  if (/\boz\b|\bounces?\b/.test(raw)) return 'oz';
  if (/\bservings?\b/.test(raw)) return 'serving';
  const safeServing = Math.max(1, Math.round(servingSizeG || 0));
  if (safeServing > 0 && Math.abs(Math.round(grams) - safeServing) <= 1 && !raw.endsWith('g')) {
    return 'serving';
  }
  return 'g';
}

/**
 * Keeps inline editing index aligned with the same item (or clears it) when an item is deleted.
 */
export function shiftEditingIndexAfterDelete(
  editingIdx: number | null,
  deletedIdx: number
): number | null {
  if (editingIdx === null) return null;
  if (editingIdx === deletedIdx) return null;
  return editingIdx > deletedIdx ? editingIdx - 1 : editingIdx;
}

/**
 * Rescales a MealEntry for in-place editing (serving size, meal slot, or logged hour).
 * Uses `sourceFood` per-100g nutrition when available to prevent rounding drift; otherwise scales proportionally.
 */
export function rescaleMealEntry(
  meal: MealEntry,
  patch: {
    grams: number;
    servingLabel?: string;
    mealSlot: MealEntry['mealSlot'];
    loggedHour: number;
    sourceFood?: FoodItem;
  }
): MealEntry {
  const safeGrams = Math.max(1, Math.round(patch.grams));
  const safeHour = Math.max(0, Math.min(23, Math.round(patch.loggedHour)));
  const micros: MicronutrientMap = {};

  if (patch.sourceFood) {
    const factor = safeGrams / 100;
    for (const [k, v] of Object.entries(patch.sourceFood.micronutrientsPer100g || {})) {
      if (Number.isFinite(v) && v > 0) {
        micros[k] = Math.round(v * factor * 1000) / 1000;
      }
    }
    return {
      ...meal,
      grams: safeGrams,
      servings: Math.round((safeGrams / Math.max(1, patch.sourceFood.servingSizeG)) * 100) / 100,
      servingLabel: patch.servingLabel || `${safeGrams}g`,
      mealSlot: patch.mealSlot,
      loggedHour: safeHour,
      calories: Math.round(patch.sourceFood.caloriesPer100g * factor),
      proteinG: Math.round(patch.sourceFood.proteinPer100g * factor * 10) / 10,
      carbsG: Math.round(patch.sourceFood.carbsPer100g * factor * 10) / 10,
      fatG: Math.round(patch.sourceFood.fatPer100g * factor * 10) / 10,
      micronutrients: micros,
    };
  }

  const ratio = safeGrams / Math.max(1, meal.grams);
  for (const [k, v] of Object.entries(meal.micronutrients || {})) {
    if (Number.isFinite(v) && v > 0) {
      micros[k] = Math.round(v * ratio * 1000) / 1000;
    }
  }
  const perServingGrams = meal.servings > 0 ? meal.grams / meal.servings : meal.grams;

  return {
    ...meal,
    grams: safeGrams,
    servings: Math.round((safeGrams / Math.max(1, perServingGrams)) * 100) / 100,
    servingLabel: patch.servingLabel || `${safeGrams}g`,
    mealSlot: patch.mealSlot,
    loggedHour: safeHour,
    calories: Math.round(meal.calories * ratio),
    proteinG: Math.round(meal.proteinG * ratio * 10) / 10,
    carbsG: Math.round(meal.carbsG * ratio * 10) / 10,
    fatG: Math.round(meal.fatG * ratio * 10) / 10,
    micronutrients: micros,
  };
}

function mealEntryToFallbackFoodItem(meal: MealEntry): FoodItem {
  const safeGrams = Math.max(1, meal.grams || 100);
  const per100 = 100 / safeGrams;
  const micros: MicronutrientMap = {};
  for (const [k, v] of Object.entries(meal.micronutrients || {})) {
    if (Number.isFinite(v) && v > 0) {
      micros[k] = Math.round(v * per100 * 1000) / 1000;
    }
  }
  const hasRestricted = violatesLactoVegetarianConstraint(meal.name);
  return {
    id: meal.foodId,
    name: meal.name,
    brand: meal.brand,
    source: meal.source,
    servingSizeG: safeGrams,
    servingLabel: meal.servingLabel || `${safeGrams}g`,
    caloriesPer100g: Math.round(Math.max(0, meal.calories) * per100),
    proteinPer100g: Math.round(Math.max(0, meal.proteinG) * per100 * 10) / 10,
    carbsPer100g: Math.round(Math.max(0, meal.carbsG) * per100 * 10) / 10,
    fatPer100g: Math.round(Math.max(0, meal.fatG) * per100 * 10) / 10,
    micronutrientsPer100g: micros,
    dietaryTags: hasRestricted ? [] : ['lacto_vegetarian'],
    containsMeatFishOrEggs: hasRestricted,
  };
}

export interface RecentFoodSummary {
  food: FoodItem;
  count: number;
  lastTimestamp: number;
}

export function computeRecentAndFavoriteFoods(params: {
  dailyLogs: Record<string, DailyLog>;
  customFoods: Record<string, FoodItem>;
  customRecipes: Record<string, CustomRecipe>;
  favoriteFoodIds?: string[];
  strictNoMeatFishEggs?: boolean;
  maxItems?: number;
}): { favorites: FoodItem[]; recents: RecentFoodSummary[] } {
  const {
    dailyLogs,
    customFoods,
    customRecipes,
    favoriteFoodIds = [],
    strictNoMeatFishEggs = true,
    maxItems = 12,
  } = params;

  const isAllowed = (food: FoodItem) =>
    !(strictNoMeatFishEggs && (food.containsMeatFishOrEggs || violatesLactoVegetarianConstraint(food.name)));

  const stats = new Map<string, { count: number; lastTimestamp: number; sampleMeal: MealEntry }>();
  for (const log of Object.values(dailyLogs)) {
    for (const meal of log.meals || []) {
      const key = meal.foodId;
      if (!key) continue;
      const prev = stats.get(key);
      if (!prev) {
        stats.set(key, { count: 1, lastTimestamp: meal.timestamp || 0, sampleMeal: meal });
      } else {
        prev.count += 1;
        if ((meal.timestamp || 0) >= prev.lastTimestamp) {
          prev.lastTimestamp = meal.timestamp || 0;
          prev.sampleMeal = meal;
        }
      }
    }
  }

  const resolveFoodById = (foodId: string): FoodItem | null => {
    if (customFoods[foodId]) return customFoods[foodId];
    if (STARTER_FOOD_BY_ID[foodId]) return STARTER_FOOD_BY_ID[foodId];
    if (customRecipes[foodId]) return recipeToFoodItem(customRecipes[foodId]);
    const logged = stats.get(foodId);
    if (logged) return mealEntryToFallbackFoodItem(logged.sampleMeal);
    return null;
  };

  const seenFavs = new Set<string>();
  const favorites: FoodItem[] = [];
  for (const id of favoriteFoodIds) {
    if (seenFavs.has(id)) continue;
    seenFavs.add(id);
    const resolved = resolveFoodById(id);
    if (resolved && isAllowed(resolved)) {
      favorites.push(resolved);
    }
  }

  const recents: RecentFoodSummary[] = [];
  for (const [foodId, entry] of stats.entries()) {
    const resolved = resolveFoodById(foodId);
    if (!resolved || !isAllowed(resolved)) continue;
    recents.push({
      food: resolved,
      count: entry.count,
      lastTimestamp: entry.lastTimestamp,
    });
  }
  recents.sort((a, b) => b.count - a.count || b.lastTimestamp - a.lastTimestamp);

  return {
    favorites: favorites.slice(0, maxItems),
    recents: recents.slice(0, maxItems),
  };
}

/** The meal someone is most likely logging at this hour. Late at night counts as a snack. */
export function mealSlotForHour(hour: number): MealEntry['mealSlot'] {
  if (hour < 4) return 'snack';
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  return hour < 21 ? 'dinner' : 'snack';
}
