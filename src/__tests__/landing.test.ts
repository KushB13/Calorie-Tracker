import { describe, expect, it } from 'vitest';
import { landingMs, landingSteps, type DayFood } from '@/lib/landing';
import { countAt } from '@/lib/motion';
import type { MealEntry, QuickAddEntry } from '@/types';

const food = (id: string, mealSlot: MealEntry['mealSlot'] = 'lunch', calories = 200) =>
  ({ id, mealSlot, calories, proteinG: 10, carbsG: 20, fatG: 8, loggedHour: 12 }) as MealEntry;
const day = (meals: MealEntry[], quickAdds: QuickAddEntry[] = []): DayFood => ({ meals, quickAdds });
const ids = (step: { log: DayFood }) => step.log.meals.map((m) => m.id);

describe('food landing in the day', () => {
  it('pours one food in one step, and knows whether its meal is new', () => {
    const before = day([food('a')]);
    const [joins, ...rest] = landingSteps(before, day([food('a'), food('b')]));
    expect(rest).toEqual([]);
    expect(joins.pours).toMatchObject([{ ids: ['b'], mealKey: 'lunch', newMeal: false, solidify: false }]);
    expect(landingSteps(before, day([food('a'), food('b', 'dinner')]))[0].pours[0].newMeal).toBe(true);
    expect(landingSteps(undefined, day([food('a')]))[0].pours).toHaveLength(1);
  });

  it('pours several foods one after another and ends on the real day', () => {
    const to = day([food('a'), food('b'), food('c'), food('d')]);
    const steps = landingSteps(day([food('a')]), to);
    expect(steps.map(ids)).toEqual([['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c', 'd']]);
    expect(steps.at(-1)!.log).toBe(to);
  });

  it('stays under a second however many foods arrive', () => {
    for (const n of [1, 2, 5, 12, 40]) {
      const all = Array.from({ length: n }, (_, i) => food(`f${i}`));
      const steps = landingSteps(day([]), day(all));
      expect(steps.flatMap((s) => s.pours.flatMap((p) => p.ids))).toEqual(all.map((f) => f.id));
      expect(landingMs(steps.length)).toBeLessThan(1000);
    }
  });

  it("turns Coach's idea solid in one go", () => {
    const steps = landingSteps(day([food('a')]), day([food('a'), food('b', 'dinner'), food('c', 'dinner')]), new Set(['b', 'c']));
    expect(steps).toHaveLength(1);
    expect(steps[0].pours).toMatchObject([{ ids: ['b', 'c'], solidify: true, newMeal: true }]);
  });

  it('pours nothing for an edit, a delete, or a one-number day', () => {
    const before = day([food('a'), food('b')]);
    for (const to of [day([food('a', 'lunch', 900), food('b')]), day([food('a')])]) {
      expect(landingSteps(before, to)).toEqual([{ log: to, pours: [] }]);
    }
    const estimate = { ...day([food('a'), food('b'), food('c')]), dayQuickEstimateKcal: 1800 };
    expect(landingSteps(before, estimate)).toEqual([{ log: estimate, pours: [] }]);
  });

  it('counts through the target without bouncing off zero', () => {
    const seen = Array.from({ length: 15 }, (_, i) => countAt(200, -300, i * 50));
    expect([...seen].sort((a, b) => b - a)).toEqual(seen);
    expect(seen.at(-1)).toBe(-300);
  });
});
