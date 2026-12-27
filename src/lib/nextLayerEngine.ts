/**
 * Coach's dotted layer on Today: a meal this person has logged before that fits what is left of
 * the day (docs/design.md). It only ever repeats their own food, so it needs no AI, works
 * offline, and food that clashes with a saved allergy is left out (`allergens.ts`). When nothing
 * fits, there is no suggestion.
 */
import type { CustomRecipe, DailyLog, MealEntry } from '@/types';
import { clashesWithAllergies } from '@/lib/allergens';
import { MEAL_LABELS } from '@/lib/strataEngine';
import { diffLocalDateKeys, parseLocalDateKey } from '@/utils/date';

type MainSlot = 'breakfast' | 'lunch' | 'dinner';
export type NextSlot = MainSlot | 'snack';

export interface NextLayer {
  slot: NextSlot;
  title: string;
  items: MealEntry[];
  calories: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  /** The day this meal was last eaten */
  fromDate: string;
}

const LOOKBACK_DAYS = 28;
const MIN_KCAL = 90;
/** Share of what's left that the next meal should take, leaving room for the ones after it */
const SHARE: Record<NextSlot, number> = { breakfast: 0.3, lunch: 0.45, dinner: 0.85, snack: 0.5 };

/** Fewer meals means bigger ones, and the other way round */
const MEAL_SIZE: Record<string, number> = { '2-3': 1.25, '4-5': 0.75 };

/** The meal most likely to be logged next, or a snack once the main meals are in. */
export function getNextSlot(meals: readonly Pick<MealEntry, 'mealSlot'>[], hour: number): NextSlot {
  const logged = new Set(meals.map((m) => m.mealSlot));
  const byTime: MainSlot = hour < 11 ? 'breakfast' : hour < 16 ? 'lunch' : 'dinner';
  const order: MainSlot[] = ['breakfast', 'lunch', 'dinner'];
  return order.slice(order.indexOf(byTime)).find((slot) => !logged.has(slot)) ?? 'snack';
}

/** "Chickpeas / Garbanzo Beans (Cooked)" reads as "Chickpeas". */
export function shortFoodName(name: string): string {
  return name.replace(/\s*\([^)]*\)/g, '').split(/\s*[/,]\s*/)[0].trim() || name;
}

function titleOf(items: MealEntry[]): string {
  const group = items[0].mealGroupTitle?.trim();
  if (group && items.every((i) => i.mealGroupTitle?.trim() === group)) return group;
  const names = [...items]
    .sort((a, b) => b.calories - a.calories)
    .slice(0, 2)
    .map((i) => shortFoodName(i.name));
  if (names.length === 1 || names[0] === names[1]) return names[0];
  return `${names[0]} and ${names[1]}`;
}

/** Recipes are checked by their ingredients. One that was deleted can't be, so it is left out. */
function isSafeFor(
  item: MealEntry,
  allergies: string[],
  recipes: Record<string, Pick<CustomRecipe, 'ingredients'>>
): boolean {
  if (allergies.length === 0) return true;
  const recipe = recipes[item.foodId];
  if (!recipe && item.foodId.startsWith('recipe_')) return false;
  const names = [item.name, item.mealGroupTitle ?? '', ...(recipe?.ingredients ?? []).map((i) => i.name)];
  return !clashesWithAllergies(names, allergies);
}

export function suggestNextLayer(params: {
  dailyLogs: Record<string, DailyLog>;
  dateKey: string;
  hour: number;
  remaining: { calories: number; proteinG: number };
  allergies?: string[];
  customRecipes?: Record<string, Pick<CustomRecipe, 'ingredients'>>;
  /** Setup answers: how many meals they eat, and what is hardest about eating well */
  mealsPerDay?: unknown;
  challenge?: unknown;
}): NextLayer | null {
  const { dailyLogs, dateKey, hour, remaining, customRecipes = {}, challenge } = params;
  const allergies = (params.allergies ?? []).filter((a) => a.trim());
  const today = dailyLogs[dateKey];
  if (typeof today?.dayQuickEstimateKcal === 'number' || remaining.calories < MIN_KCAL) return null;

  const slot = getNextSlot(today?.meals ?? [], hour);
  let share = SHARE[slot] * (MEAL_SIZE[String(params.mealsPerDay)] ?? 1);
  // Room for a social dinner: lighter meals earlier in the day, Friday to Sunday
  const isWeekend = [0, 5, 6].includes(parseLocalDateKey(dateKey).getDay());
  if (challenge === 'weekends' && isWeekend && slot !== 'dinner') share *= 0.7;
  if (challenge === 'eating_enough') share *= 1.25;
  const wanted = remaining.calories * Math.min(1, share);
  const eatenToday = new Set((today?.meals ?? []).map((m) => m.foodId));

  let best: { score: number; meal: NextLayer } | null = null;
  for (const [date, log] of Object.entries(dailyLogs)) {
    const age = diffLocalDateKeys(date, dateKey);
    if (age < 1 || age > LOOKBACK_DAYS) continue;

    const groups = new Map<string, MealEntry[]>();
    for (const meal of log.meals) {
      if (slot !== 'snack' && meal.mealSlot !== slot) continue;
      groups.set(meal.mealSlot, [...(groups.get(meal.mealSlot) ?? []), meal]);
    }
    for (const items of groups.values()) {
      if (!items.every((i) => isSafeFor(i, allergies, customRecipes))) continue;
      const calories = Math.round(items.reduce((s, i) => s + i.calories, 0));
      if (calories < MIN_KCAL || calories > remaining.calories) continue;
      const proteinG = Math.round(items.reduce((s, i) => s + i.proteinG, 0));

      const distance = Math.abs(calories - wanted) / wanted;
      const protein =
        remaining.proteinG > 0 ? Math.min(1, proteinG / Math.max(1, remaining.proteinG)) : 0;
      const repeats = items.filter((i) => eatenToday.has(i.foodId)).length / items.length;
      let suits = protein * (challenge === 'protein' ? 1 : 0.5);
      // Few foods are quick to log. Protein and fibre keep hunger away for longer.
      if (challenge === 'busy') suits += 0.5 / items.length;
      if (challenge === 'snacking') {
        const fibreG = items.reduce((s, i) => s + (i.micronutrients?.dietary_fiber ?? 0), 0);
        suits += Math.min(1, (proteinG / 30 + fibreG / 10) / 2) * 0.6;
      }
      const score = distance - suits + repeats * 0.6 + age * 0.004;
      if (best && score >= best.score) continue;
      best = {
        score,
        meal: {
          slot,
          title: titleOf(items),
          items,
          calories,
          proteinG,
          fatG: Math.round(items.reduce((s, i) => s + i.fatG, 0)),
          carbsG: Math.round(items.reduce((s, i) => s + i.carbsG, 0)),
          fromDate: date,
        },
      };
    }
  }
  return best?.meal ?? null;
}

/** Fresh copies of a suggested meal, ready to log now. */
export function copyLayerItems(layer: NextLayer, now: Date = new Date()): MealEntry[] {
  return layer.items.map((item, i) => ({
    ...item,
    id: `meal_${now.getTime()}_${i}_${Math.random().toString(36).slice(2, 7)}`,
    mealSlot: layer.slot,
    loggedHour: now.getHours(),
    timestamp: now.getTime(),
  }));
}

export function nextSlotLabel(slot: NextSlot): string {
  return MEAL_LABELS[slot].toLowerCase();
}

/** What the main button says when food is the next step. */
export function logMealLabel(slot: NextSlot): string {
  return `Log ${slot === 'snack' ? 'a snack' : nextSlotLabel(slot)}`;
}
