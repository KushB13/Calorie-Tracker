/**
 * How a changed day arrives on screen (docs/design.md section 8): foods that were added come in one
 * after another, and everything else changes with the first of them.
 */
import type { DailyLog } from '@/types';
import { MOTION_MS } from '@/lib/motion';

export type DayFood = Pick<DailyLog, 'meals' | 'quickAdds' | 'dayQuickEstimateKcal'>;
type Item = { calories: number; proteinG: number; carbsG: number; fatG: number };

/** Foods on their way into the day, drawn as one slab */
export interface Pour {
  key: string;
  ids: string[];
  /** Matches `MealStratum.key` */
  mealKey: string;
  items: Item[];
  /** The meal wasn't there before, so the slab is all there is to see of it until it lands */
  newMeal: boolean;
  /** Coach's idea turns solid where it was. Anything else pours in from above. */
  solidify: boolean;
}

export interface LandingStep {
  log: DayFood;
  pours: Pour[];
}

/** More foods than this come in together, so a big meal takes no longer than a small one */
const MAX_STEPS = 5;
/** All foods have started within this time, so the whole movement stays under a second */
const SPREAD_MS = 200;
/** By now a slab is as good as still, and the meal's own layers take over */
export const MERGE_AFTER_MS = 460;

export const stepGapMs = (steps: number) => (steps > 1 ? Math.min(110, SPREAD_MS / (steps - 1)) : 0);

/** Everything fits in this time after the first food starts */
export const landingMs = (steps: number) => stepGapMs(steps) * (steps - 1) + MOTION_MS.data;

const entries = (log: DayFood | undefined) => [
  ...(log?.meals ?? []).map((m) => ({ id: m.id, mealKey: m.mealSlot as string, item: m as Item })),
  ...(log?.quickAdds ?? []).map((q) => ({ id: q.id, mealKey: 'quick_add', item: q as Item })),
];

const isEstimate = (log: DayFood | undefined) => typeof log?.dayQuickEstimateKcal === 'number';

export function landingSteps(
  from: DayFood | undefined,
  to: DayFood,
  solidIds: ReadonlySet<string> = new Set()
): LandingStep[] {
  // One number for the whole day hides the foods, so there is nothing to pour
  if (isEstimate(from) || isEstimate(to)) return [{ log: to, pours: [] }];
  const had = entries(from);
  const hadIds = new Set(had.map((e) => e.id));
  const added = entries(to).filter((e) => !hadIds.has(e.id));
  if (added.length === 0) return [{ log: to, pours: [] }];

  const solid = added.filter((e) => solidIds.has(e.id));
  const poured = added.filter((e) => !solidIds.has(e.id));
  const size = Math.ceil(poured.length / MAX_STEPS);
  const groups = solid.length ? [solid] : [];
  for (let i = 0; i < poured.length; i += size) groups.push(poured.slice(i, i + size));

  const oldMeals = new Set(had.map((e) => e.mealKey));
  const waiting = new Set(added.map((e) => e.id));
  return groups.map((group, step) => {
    group.forEach((e) => waiting.delete(e.id));
    const pours = [...new Set(group.map((e) => e.mealKey))].map((mealKey) => {
      const foods = group.filter((e) => e.mealKey === mealKey);
      return {
        key: foods[0].id,
        ids: foods.map((e) => e.id),
        mealKey,
        items: foods.map((e) => e.item),
        newMeal: !oldMeals.has(mealKey),
        solidify: solid.length > 0 && step === 0,
      };
    });
    const log =
      step === groups.length - 1
        ? to
        : {
            meals: to.meals.filter((m) => !waiting.has(m.id)),
            quickAdds: to.quickAdds.filter((q) => !waiting.has(q.id)),
          };
    return { log, pours };
  });
}
