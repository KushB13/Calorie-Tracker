import { describe, expect, it } from 'vitest';
import { MICRONUTRIENTS, NUTRIENT_CATEGORY_META } from '@/data/micronutrients';
import { STARTER_FOODS, violatesLactoVegetarianConstraint } from '@/data/starterFoods';
import { computeMicronutrientReport, getPersonalizedDri } from '@/lib/micronutrientEngine';
import { build14DaySampleWorkspace } from './fixtures/sampleWorkspace';
import type { NutrientCategory, NutrientUnit } from '@/types';

describe('micronutrientEngine & lacto-vegetarian dataset invariants', () => {
  it('contains EXACTLY 84 micronutrients across all 5 categories (14 + 16 + 19 + 23 + 12 = 84)', () => {
    expect(MICRONUTRIENTS).toHaveLength(84);

    const expectedCounts: Record<NutrientCategory, number> = {
      vitamins: 14,
      minerals: 16,
      amino_acids: 19,
      fatty_acids: 23,
      carbs_bioactives: 12,
    };

    for (const [cat, expected] of Object.entries(expectedCounts) as [NutrientCategory, number][]) {
      const actual = MICRONUTRIENTS.filter((m) => m.category === cat).length;
      expect(actual).toBe(expected);
      expect(NUTRIENT_CATEGORY_META[cat].expectedCount).toBe(expected);
    }

    // Unique keys (zero duplicates)
    const keys = MICRONUTRIENTS.map((m) => m.key);
    expect(new Set(keys).size).toBe(84);

    // Consistent unit enum
    const validUnits = new Set<NutrientUnit>(['mcg', 'mg', 'g', 'kcal']);
    for (const m of MICRONUTRIENTS) {
      expect(validUnits.has(m.unit)).toBe(true);
    }
  });

  it('enforces lacto-vegetarian constraint (dairy allowed, zero meat/fish/eggs) across starterFoods & 14-day sample', () => {
    expect(STARTER_FOODS.length).toBeGreaterThanOrEqual(60);

    for (const food of STARTER_FOODS) {
      expect(food.containsMeatFishOrEggs).toBe(false);
      expect(violatesLactoVegetarianConstraint(food.name)).toBe(false);
    }

    // Verify dairy foods are present (lacto-vegetarian)
    expect(STARTER_FOODS.some((f) => f.dietaryTags.includes('dairy'))).toBe(true);

    // Verify sample meals contain zero meat, fish, or eggs
    const sample = build14DaySampleWorkspace();
    for (const log of Object.values(sample.dailyLogs)) {
      for (const meal of log.meals) {
        expect(violatesLactoVegetarianConstraint(meal.name)).toBe(false);
      }
    }
  });

  it('computes personalized DRI scaling, 7-day averages, and top food contributors', () => {
    const ironDef = MICRONUTRIENTS.find((m) => m.key === 'iron')!;
    expect(getPersonalizedDri(ironDef, { sex: 'female', age: 25, currentWeightKg: 60 })).toBe(18);
    expect(getPersonalizedDri(ironDef, { sex: 'female', age: 55, currentWeightKg: 60 })).toBe(8);
    expect(getPersonalizedDri(ironDef, { sex: 'male', age: 25, currentWeightKg: 80 })).toBe(8);

    const sample = build14DaySampleWorkspace('u', 'Sample', 'd@test.com', '2026-03-14');
    const dailyReport = computeMicronutrientReport({
      dailyLogs: sample.dailyLogs,
      dateKey: '2026-03-13',
      mode: 'daily',
      profile: sample.userDoc!.profile,
    });
    expect(dailyReport.trackedCount).toBe(84);
    expect(dailyReport.categories).toHaveLength(5);
    expect(dailyReport.overallCoveragePct).toBeGreaterThan(50);

    const vitCat = dailyReport.categories.find((c) => c.category === 'vitamins')!;
    const b12Row = vitCat.rows.find((r) => r.definition.key === 'vitamin_b12')!;
    expect(b12Row.intake).toBeGreaterThan(0);
    expect(b12Row.topContributors.length).toBeGreaterThan(0);

    const avgReport = computeMicronutrientReport({
      dailyLogs: sample.dailyLogs,
      dateKey: '2026-03-14',
      mode: '7day_avg',
      profile: sample.userDoc!.profile,
    });
    expect(avgReport.daysIncluded).toBe(7);
  });
});
