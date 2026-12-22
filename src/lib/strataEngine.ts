/**
 * Turns a day's food into the layers drawn on screen (docs/design.md §1, §4).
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

type DayFood = Pick<DailyLog, 'meals' | 'quickAdds' | 'dayQuickEstimateKcal'>;
type Item = { calories: number; proteinG: number; carbsG: number; fatG: number };

const positive = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function buildStrataLayers(log: DayFood | undefined): StrataLayer[] {
  if (!log) return [];
  const layers: StrataLayer[] = [];
  let topKcal = 0;
  const push = (key: string, channel: StrataChannel, kcal: number) => {
    if (kcal <= 0) return;
    topKcal += kcal;
    layers.push({ key, channel, kcal, topKcal });
  };

  // A whole-day estimate replaces the entries, as it does in the day's totals.
  if (log.dayQuickEstimateKcal !== undefined && log.dayQuickEstimateKcal !== null) {
    push('estimate', 'calories', positive(log.dayQuickEstimateKcal));
    return layers;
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
    const sum = { calories: 0, protein: 0, fat: 0, carbs: 0 };
    for (const item of items) {
      sum.calories += positive(item.calories);
      sum.protein += positive(item.proteinG) * 4;
      sum.fat += positive(item.fatG) * 9;
      sum.carbs += positive(item.carbsG) * 4;
    }
    const macroKcal = sum.protein + sum.fat + sum.carbs;
    if (macroKcal === 0) {
      push(`${key}-calories`, 'calories', sum.calories);
      continue;
    }
    // Labels rarely add up exactly, so macros split the logged calories by their share.
    for (const channel of ['carbs', 'fat', 'protein'] as const) {
      push(`${key}-${channel}`, channel, (sum[channel] / macroKcal) * sum.calories);
    }
  }
  return layers;
}
