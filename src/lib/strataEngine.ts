/**
 * Turns a day's food into the layers drawn on screen (docs/design.md).
 *
 * Thickness is calories and colour is macro. Meals stack in the order they were eaten, and inside
 * a meal carbs sit at the bottom, then fat, then protein.
 */
import type { DailyLog } from '@/types';

export type StrataChannel = 'calories' | 'protein' | 'fat' | 'carbs';

export interface StrataLayer {
  key: string;
  channel: StrataChannel;
  /** Calories in this layer */
  kcal: number;
  /** Calories stacked up to the top of this layer */
  topKcal: number;
}

/** One meal: a group of layers that move and are labelled together. */
export interface MealStratum {
  key: string;
  label: string;
  kcal: number;
  /** Calories stacked below and up to the top of this meal */
  baseKcal: number;
  topKcal: number;
  layers: StrataLayer[];
}

type DayFood = Pick<DailyLog, 'meals' | 'quickAdds' | 'dayQuickEstimateKcal'>;
type Item = { calories: number; proteinG: number; carbsG: number; fatG: number };

export const MEAL_LABELS: Record<string, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
  peri_workout: 'Workout fuel',
  quick_add: 'Quick add',
  estimate: 'Day estimate',
};

const positive = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/**
 * Calories per macro for a group of foods, bottom layer first. Labels rarely add up exactly, so
 * macros split the logged calories by their share.
 */
export function splitIntoChannels(items: readonly Item[]): { channel: StrataChannel; kcal: number }[] {
  const sum = { calories: 0, protein: 0, fat: 0, carbs: 0 };
  for (const item of items) {
    sum.calories += positive(item.calories);
    sum.protein += positive(item.proteinG) * 4;
    sum.fat += positive(item.fatG) * 9;
    sum.carbs += positive(item.carbsG) * 4;
  }
  if (sum.calories === 0) return [];
  const macroKcal = sum.protein + sum.fat + sum.carbs;
  if (macroKcal === 0) return [{ channel: 'calories', kcal: sum.calories }];
  return (['carbs', 'fat', 'protein'] as const)
    .map((channel) => ({ channel, kcal: (sum[channel] / macroKcal) * sum.calories }))
    .filter((layer) => layer.kcal > 0);
}

export function buildMealStrata(log: DayFood | undefined): MealStratum[] {
  if (!log) return [];
  const strata: MealStratum[] = [];
  let topKcal = 0;
  const push = (key: string, channels: { channel: StrataChannel; kcal: number }[]) => {
    if (channels.length === 0) return;
    const baseKcal = topKcal;
    const layers = channels.map(({ channel, kcal }) => {
      topKcal += kcal;
      return { key: `${key}-${channel}`, channel, kcal, topKcal };
    });
    strata.push({
      key,
      label: MEAL_LABELS[key] ?? key,
      kcal: topKcal - baseKcal,
      baseKcal,
      topKcal,
      layers,
    });
  };

  // A whole-day estimate replaces the entries, as it does in the day's totals.
  if (log.dayQuickEstimateKcal !== undefined && log.dayQuickEstimateKcal !== null) {
    const kcal = positive(log.dayQuickEstimateKcal);
    if (kcal > 0) push('estimate', [{ channel: 'calories', kcal }]);
    return strata;
  }

  const groups = new Map<string, { hour: number; items: Item[] }>();
  const add = (key: string, hour: number, item: Item) => {
    const group = groups.get(key) ?? { hour, items: [] };
    group.hour = Math.min(group.hour, hour);
    group.items.push(item);
    groups.set(key, group);
  };
  for (const meal of log.meals ?? []) add(meal.mealSlot, meal.loggedHour, meal);
  for (const quick of log.quickAdds ?? []) add('quick_add', quick.loggedHour, quick);

  for (const [key, { items }] of [...groups].sort((a, b) => a[1].hour - b[1].hour)) {
    push(key, splitIntoChannels(items));
  }
  return strata;
}

export function buildStrataLayers(log: DayFood | undefined): StrataLayer[] {
  return buildMealStrata(log).flatMap((meal) => meal.layers);
}
