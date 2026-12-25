import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
// zustand reads its initial state when rendering to static markup, so point it at the live state.
vi.mock('zustand', async (importOriginal) => {
  const actual = await importOriginal<typeof import('zustand')>();
  return {
    ...actual,
    create: ((initializer?: unknown) => {
      const hook = (actual.create as (init?: unknown) => unknown)(initializer) as {
        (selector?: (s: unknown) => unknown): unknown;
        getState: () => unknown;
      };
      if (typeof initializer !== 'function') {
        return (init: unknown) => {
          const inner = (hook as (i: unknown) => typeof hook)(init);
          const wrapped = ((selector?: (s: unknown) => unknown) =>
            selector ? selector(inner.getState()) : inner.getState()) as typeof inner;
          return Object.assign(wrapped, inner);
        };
      }
      const wrapped = ((selector?: (s: unknown) => unknown) =>
        selector ? selector(hook.getState()) : hook.getState()) as typeof hook;
      return Object.assign(wrapped, hook);
    }) as typeof actual.create,
  };
});

import { HubScreen } from '@/components/hub/HubScreen';
import { AnalyticsScreen } from '@/components/analytics/AnalyticsScreen';
import { SetupProgress } from '@/components/onboarding/SetupLayers';
import { FOOD_BANDS, buildDayStream, buildLiftStream } from '@/components/strata/dayStream';
import { targetDay } from '@/components/strata/WeekPlan';
import { computeAdaptiveTDEE } from '@/lib/adaptiveEngine';
import { DEFAULT_DASHBOARD_CONFIG } from '@/lib/dashboardConfig';
import { build14DaySampleWorkspace, loadSampleWorkspace } from './fixtures/sampleWorkspace';
import { pickPlannedDay } from '@/lib/fitnessEngine';
import { copyLayerItems, getNextSlot, shortFoodName, suggestNextLayer } from '@/lib/nextLayerEngine';
import { ALL_ONBOARDING_NODES } from '@/lib/onboardingEngine';
import { mealSlotForHour } from '@/lib/nutritionEngine';
import { buildMealStrata, splitIntoChannels } from '@/lib/strataEngine';
import { STRATA_WIDTH, between, crestPoints, filledBelow, smoothLine } from '@/lib/strataShapes';
import { useAppStore } from '@/store/useAppStore';
import type { DailyLog, MealEntry, SplitDayPlan, WorkoutSession } from '@/types';

const meal = (over: Partial<MealEntry> = {}): MealEntry => ({
  id: 'm',
  foodId: 'oats',
  name: 'Oats',
  mealSlot: 'breakfast',
  loggedHour: 8,
  timestamp: 1,
  grams: 100,
  calories: 400,
  proteinG: 20,
  carbsG: 60,
  fatG: 9,
  micros: {},
  ...over,
} as MealEntry);

const log = (over: Partial<DailyLog> = {}): DailyLog => {
  const meals = over.meals ?? [];
  const sum = (k: 'calories' | 'proteinG' | 'carbsG' | 'fatG') => meals.reduce((s, m) => s + m[k], 0);
  return {
    date: '2026-12-21',
    meals,
    quickAdds: [],
    dailyTotals: { calories: sum('calories'), proteinG: sum('proteinG'), carbsG: sum('carbsG'), fatG: sum('fatG') },
    ...over,
  } as DailyLog;
};

describe('layer shapes', () => {
  it('draws the same crest for the same seed, edge to edge, and a different one for another seed', () => {
    const a = crestPoints(1.4);
    expect(crestPoints(1.4)).toEqual(a);
    expect(crestPoints(2.4)).not.toEqual(a);
    expect(a[0][0]).toBe(0);
    expect(a.at(-1)![0]).toBe(STRATA_WIDTH);
    expect(Math.max(...a.map(([, y]) => Math.abs(y)))).toBeLessThanOrEqual(7.4);
    expect(crestPoints(1.4, 2)[3][1]).toBeCloseTo(a[3][1] * 2);
  });

  it('closes every filled shape and survives having nothing to draw', () => {
    const top = crestPoints(1);
    const bottom = crestPoints(2).map(([x, y]) => [x, y + 40] as const);
    for (const d of [filledBelow(top, 60), between(top, bottom)]) {
      expect(d).toMatch(/^M.* Z$/);
      expect(d).not.toMatch(/NaN|undefined/);
    }
    expect(filledBelow(top, 60)).toContain(`L${STRATA_WIDTH} 60 L0 60`);
    expect([smoothLine([]), filledBelow([], 9), between([], top)]).toEqual(['', '', '']);
  });
});

describe('food as layers', () => {
  it('stacks meals in the order they were eaten, whatever order they were logged in', () => {
    const strata = buildMealStrata(
      log({
        meals: [
          meal({ id: 'd', mealSlot: 'dinner', loggedHour: 19, calories: 700 }),
          meal({ id: 'b' }),
          meal({ id: 'b2', loggedHour: 9, calories: 100 }),
        ],
      })
    );
    expect(strata.map((s) => [s.label, Math.round(s.baseKcal), Math.round(s.topKcal)])).toEqual([
      ['Breakfast', 0, 500],
      ['Dinner', 500, 1200],
    ]);
    expect(strata[0].layers.map((l) => l.channel)).toEqual(['carbs', 'fat', 'protein']);
    expect(strata[1].layers.at(-1)!.topKcal).toBeCloseTo(1200);
  });

  it('shares the logged calories out by macro', () => {
    const layers = splitIntoChannels([{ calories: 200, proteinG: 25, carbsG: 25, fatG: 0 }]);
    expect(layers).toEqual([
      { channel: 'carbs', kcal: 100 },
      { channel: 'protein', kcal: 100 },
    ]);
    expect(splitIntoChannels([{ calories: 150, proteinG: 0, carbsG: 0, fatG: 0 }])).toEqual([
      { channel: 'calories', kcal: 150 },
    ]);
    expect(splitIntoChannels([])).toEqual([]);
  });

  it('turns days into a stream, with empty days, estimates and what is read out', () => {
    const days = buildDayStream(
      ['2026-12-20', '2026-12-21', '2026-12-22'],
      {
        '2026-12-21': log({ meals: [meal()] }),
        '2026-12-22': log({ meals: [meal()], dayQuickEstimateKcal: 1800 }),
      },
      () => 2000
    );
    const at = (id: string) => FOOD_BANDS.findIndex((b) => b.id === id);
    expect(days.map((d) => Math.round(d.values.reduce((s, v) => s + v, 0)))).toEqual([0, 400, 1800]);
    expect(days[1].values[at('calories')]).toBe(0);
    expect(days[2].values[at('calories')]).toBe(1800);
    expect(days[1].description).toBe('Monday, December 21, 400 calories');
    expect(days[2].description).toBe('Tuesday, December 22, 1,800 calories');
    expect(days.every((d) => d.target === 2000)).toBe(true);
  });

  it('adds up training by day and names the days without any', () => {
    const w = (id: string, date: string, totalVolumeKg: number) =>
      ({ id, date, totalVolumeKg }) as WorkoutSession;
    const days = buildLiftStream(
      ['2026-12-21', '2026-12-22'],
      { a: w('a', '2026-12-21', 1000), b: w('b', '2026-12-21', 500) },
      'metric'
    );
    expect(days.map((d) => d.values)).toEqual([[1500], [0]]);
    expect(days[0].description).toContain('lifted');
    expect(days[1].description).toBe('Tuesday, December 22, no training');
  });

  it('writes a day of targets as grams in calorie-thick layers', () => {
    const day = targetDay('Monday', 'M', 'Monday', { calories: 2400, proteinG: 180, fatG: 75, carbsG: 251 });
    expect(day.values).toEqual([1004, 675, 720]);
    expect(day.texts).toEqual(['251g', '75g', '180g']);
    expect(day.top).toBe('2,400');
    expect(day.description).toBe('Monday: 2400 calories, 180g protein, 75g fat, 251g carbs');
  });
});

describe('what Coach suggests next', () => {
  const dateKey = '2026-12-22';
  const history = {
    '2026-12-21': log({
      meals: [
        meal({ id: 'l', foodId: 'dal', name: 'Dal (Cooked)', mealSlot: 'lunch', calories: 600, proteinG: 35 }),
        meal({ id: 'n', foodId: 'nuts', name: 'Peanut Butter', mealSlot: 'dinner', calories: 700, proteinG: 25 }),
      ],
    }),
  };
  const ask = (over: Partial<Parameters<typeof suggestNextLayer>[0]> = {}) =>
    suggestNextLayer({
      dailyLogs: history,
      dateKey,
      hour: 13,
      remaining: { calories: 1400, proteinG: 90 },
      ...over,
    });

  it('offers the next meal from food the person has eaten before', () => {
    expect(ask()).toMatchObject({ slot: 'lunch', title: 'Dal', calories: 600, proteinG: 35, fromDate: '2026-12-21' });
    expect(ask({ hour: 19 })).toMatchObject({ slot: 'dinner', title: 'Peanut Butter' });
  });

  it('stays quiet when nothing fits, an allergy matches, the day is an estimate, or it is too old', () => {
    expect(ask({ remaining: { calories: 300, proteinG: 90 } })).toBeNull();
    expect(ask({ remaining: { calories: 40, proteinG: 0 } })).toBeNull();
    expect(ask({ hour: 19, allergies: ['Peanuts'] })).toBeNull();
    expect(ask({ dailyLogs: { ...history, [dateKey]: log({ dayQuickEstimateKcal: 1800 }) } })).toBeNull();
    expect(ask({ dailyLogs: { '2026-11-01': history['2026-12-21'] } })).toBeNull();
  });

  it('never offers food that clashes with a saved allergy (LL-038)', () => {
    const offer = (name: string, allergies: string[], over: Partial<MealEntry> = {}, recipes = {}) =>
      ask({
        dailyLogs: { '2026-12-21': log({ meals: [meal({ name, mealSlot: 'lunch', ...over })] }) },
        allergies,
        customRecipes: recipes,
      })?.title ?? null;

    // Every choice in setup, saved the way setup saves it
    const clashes: Record<string, string[]> = {
      peanuts: ['Natural Creamy Peanut Butter', 'Chicken Satay', 'Mixed nuts'],
      tree_nuts: ['Raw Almonds', 'English Walnuts', 'Raw Brazil Nuts', 'Basil Pesto'],
      gluten: ['Whole-Wheat Chapati / Roti', 'Seitan (Vital Wheat Gluten Protein)', 'Margherita Pizza', 'Rolled Oats (Dry)'],
      soy: ['Extra-Firm Tofu (Calcium-Set)', 'Shelled Edamame (Steamed)', 'Unsweetened Soy Milk'],
      lactose: ['Greek Yogurt (2% Lowfat, Plain)', 'Paneer (Fresh Indian Cottage Cheese)', 'Whey Protein Isolate', 'Latte'],
    };
    const inSetup = ALL_ONBOARDING_NODES.find((q) => q.id === 'allergies')!
      .getOptions!({} as never)
      .map((o) => o.value)
      .filter((v) => v !== 'none');
    expect(Object.keys(clashes).sort()).toEqual([...inSetup].sort());
    for (const [allergy, foods] of Object.entries(clashes)) {
      for (const food of foods) expect(offer(food, [allergy]), `${allergy}: ${food}`).toBeNull();
    }

    // Typed in Profile
    for (const [allergy, food] of [
      ['Tree nuts', 'Raw Almonds'], ['Nuts', 'Natural Creamy Peanut Butter'], ['Dairy', 'Cheddar'],
      ['Eggs', 'Veggie Omelette'], ['Shellfish', 'Garlic Prawns'], ['berries', 'Wild Blueberries'],
      ['sesame', 'Classic Chickpea Tahini Hummus'], ['Kiwi', 'Green Kiwifruit'],
    ]) expect(offer(food, [allergy]), `${allergy}: ${food}`).toBeNull();

    // Safe food is still offered
    expect(offer('Red Lentils (Cooked)', inSetup)).toBe('Red Lentils');
    expect(offer('Natural Peanut Butter', ['lactose'])).toBe('Natural Peanut Butter');
    expect(offer('Almond Milk', ['lactose'])).toBe('Almond Milk');
    expect(offer('Coconut Rice', ['tree_nuts', 'peanuts'])).toBe('Coconut Rice');
    expect(offer('Raw Almonds', [])).toBe('Raw Almonds');

    // Recipes are checked by what is in them, and not offered once that can't be known
    const bake = { recipe_1: { id: 'recipe_1', name: 'Sunday Bake', ingredients: [{ name: 'Raw Almonds' }] } };
    expect(offer('Sunday Bake', ['tree_nuts'], { foodId: 'recipe_1' }, bake)).toBeNull();
    expect(offer('Sunday Bake', ['tree_nuts'], { foodId: 'recipe_1' })).toBeNull();
    expect(offer('Sunday Bake', ['soy'], { foodId: 'recipe_1' }, bake)).toBe('Sunday Bake');
    expect(offer('Sunday Bake', ['tree_nuts'], { mealGroupTitle: 'Walnut loaf' })).toBeNull();
  });

  it('adds fresh copies to the current hour, never the old entries', () => {
    const layer = ask()!;
    const now = new Date(2026, 11, 22, 13, 5);
    const [copy] = copyLayerItems(layer, now);
    expect(copy).toMatchObject({ foodId: 'dal', mealSlot: 'lunch', loggedHour: 13, timestamp: now.getTime() });
    expect(copy.id).not.toBe('l');
  });

  it('picks the next slot and short names', () => {
    expect(getNextSlot([], 8)).toBe('breakfast');
    expect(getNextSlot([{ mealSlot: 'lunch' }], 13)).toBe('dinner');
    expect(getNextSlot([{ mealSlot: 'dinner' }], 20)).toBe('snack');
    expect(shortFoodName('Chickpeas / Garbanzo Beans (Cooked)')).toBe('Chickpeas');
    expect([3, 4, 10, 11, 14, 15, 20, 21].map(mealSlotForHour)).toEqual([
      'snack', 'breakfast', 'breakfast', 'lunch', 'lunch', 'dinner', 'dinner', 'snack',
    ]);
  });
});

describe('the planned session (LL-033)', () => {
  const day = (id: string, dayOfWeek?: number) => ({ id, dayOfWeek }) as SplitDayPlan;
  const week = [day('mon', 1), day('tue', 2), day('thu', 4), day('fri', 5)];

  it("is today's, or the next one coming up, wrapping over the weekend", () => {
    expect(pickPlannedDay(week, 2)?.id).toBe('tue');
    expect(pickPlannedDay(week, 3)?.id).toBe('thu');
    expect(pickPlannedDay(week, 6)?.id).toBe('mon');
    expect(pickPlannedDay(week, 0)?.id).toBe('mon');
  });

  it('falls back to the first session, or none', () => {
    expect(pickPlannedDay([day('a'), day('b')], 3)?.id).toBe('a');
    expect(pickPlannedDay([], 3)).toBeUndefined();
  });
});

describe('screens', () => {
  const boot = () => {
    const snap = build14DaySampleWorkspace();
    loadSampleWorkspace(snap);
    return snap;
  };
  afterEach(() => boot());
  const hub = () =>
    renderToStaticMarkup(
      React.createElement(HubScreen, { onQuickAction: () => {}, onOpenAnalytics: () => {}, onOpenProfile: () => {} })
    );

  it('puts the sections of Today in the order chosen in Customize', () => {
    const { userDoc } = boot();
    const order = (html: string) =>
      ['Food this week', 'Training this week', 'Vitamins and minerals']
        .map((t) => [t, html.indexOf(`>${t}</h2>`)] as const)
        .filter(([, at]) => at >= 0)
        .sort((a, b) => a[1] - b[1])
        .map(([t]) => t);
    const before = order(hub());
    expect(before.length).toBeGreaterThan(1);
    useAppStore.getState().saveUserDocument({
      ...userDoc!,
      dashboardConfig: {
        ...DEFAULT_DASHBOARD_CONFIG,
        primaryFocus: [...DEFAULT_DASHBOARD_CONFIG.primaryFocus].reverse(),
      },
    });
    expect(order(hub())).toEqual([...before].reverse());
  });

  it('shows the same daily burn on Today and in Trends (LL-035)', () => {
    boot();
    const s = useAppStore.getState();
    const { estimatedTDEE } = computeAdaptiveTDEE({
      userDoc: s.userDoc!,
      dailyLogs: s.dailyLogs,
      biometrics: s.biometrics,
      endDateKey: s.selectedDate,
      lookbackDays: 14,
    });
    const shown = estimatedTDEE.toLocaleString('en-US');
    expect(hub()).toContain(shown);
    expect(
      renderToStaticMarkup(React.createElement(AnalyticsScreen, { initialView: 'expenditure', onBack: () => {} }))
    ).toContain(shown);
  });

  it('grows setup by one layer per part and hides the parts not started', () => {
    const at = (done: { basics: number; goal: number; program: number }) =>
      [...renderToStaticMarkup(React.createElement(SetupProgress, { done })).matchAll(/translateY\((-?[\d.]+)px\)/g)].map(
        (m) => Number(m[1])
      );
    // Drawn top to bottom: program, goal, basics
    const [program, goal, basics] = at({ basics: 1, goal: 0.5, program: 0 });
    expect(goal).toBeLessThan(basics);
    expect(program).toBeGreaterThan(basics);
    const done = at({ basics: 1, goal: 1, program: 1 });
    expect(done).toEqual([...done].sort((a, b) => a - b));
  });
});
