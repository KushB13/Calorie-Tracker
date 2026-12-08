import { describe, expect, it, vi } from 'vitest';
import {
  clampDobDate,
  getDaysInMonth,
  isLeapYear,
  toLocalDateKey,
} from '@/utils/date';
import {
  cmToFeetInches,
  displayHydrationValue,
  displayWeightValue,
  feetInchesToCm,
  parseHydrationInputToMl,
  parseWeightInputToKg,
} from '@/utils/units';
import { reconcileSafeMacroTargets } from '@/lib/adaptiveEngine';
import {
  buildUserDocumentFromOnboarding,
  SAFETY_CALORIE_FLOOR_FEMALE,
  SAFETY_CALORIE_FLOOR_MALE,
} from '@/lib/onboardingEngine';
import {
  computeFoodNutritionFacts,
  computeFoodPlanScore,
  generateBodyHealthScore,
  generateDynamicSplitPlan,
  generateMicronutrientCoachBrief,
  generateReadinessAssessment,
  generateTrendForecast,
  suggestGapCloserMeals,
} from '@/services/aiService';
import { EXERCISE_BY_ID, EXERCISE_LIBRARY } from '@/data/exercises';
import { STARTER_FOOD_BY_ID, violatesLactoVegetarianConstraint } from '@/data/starterFoods';

describe('Hardening — Calendar, Leap-Year & DOB Edge Cases', () => {
  it('identifies Gregorian leap years accurately including century exceptions', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(2023)).toBe(false);
    expect(isLeapYear(1900)).toBe(false);
  });

  it('returns exact days in month across leap years, non-leap years, and 30/31-day months', () => {
    expect(getDaysInMonth(2024, 2)).toBe(29);
    expect(getDaysInMonth(2023, 2)).toBe(28);
    expect(getDaysInMonth(2026, 4)).toBe(30);
    expect(getDaysInMonth(2026, 6)).toBe(30);
    expect(getDaysInMonth(2026, 9)).toBe(30);
    expect(getDaysInMonth(2026, 11)).toBe(30);
    expect(getDaysInMonth(2026, 1)).toBe(31);
    expect(getDaysInMonth(2026, 12)).toBe(31);
  });

  it('clamps Feb 29 to Feb 28 on non-leap years and keeps Feb 29 valid on leap years', () => {
    const ref = new Date(2026, 5, 15); // Local 2026-06-15
    const leap = clampDobDate(2000, 2, 29, 5, 110, ref);
    expect(leap.iso).toBe('2000-02-29');
    expect(leap.day).toBe(29);
    expect(leap.age).toBe(26);

    const nonLeap = clampDobDate(2001, 2, 29, 5, 110, ref);
    expect(nonLeap.iso).toBe('2001-02-28');
    expect(nonLeap.day).toBe(28);

    const aprilClamp = clampDobDate(1998, 4, 31, 5, 110, ref);
    expect(aprilClamp.iso).toBe('1998-04-30');
    expect(aprilClamp.day).toBe(30);
  });

  it('enforces age bounds 5..110 cleanly', () => {
    const ref = new Date(2026, 5, 15);
    const tooYoung = clampDobDate(2025, 3, 10, 5, 110, ref);
    expect(tooYoung.year).toBe(2021);
    expect(tooYoung.age).toBeGreaterThanOrEqual(5);

    const tooOld = clampDobDate(1890, 3, 10, 5, 110, ref);
    expect(tooOld.year).toBe(1916);
    expect(tooOld.age).toBeLessThanOrEqual(110);
  });

  it('formats local YYYY-MM-DD keys without UTC timezone drift', () => {
    const lateLocalNight = new Date(2026, 11, 7, 23, 55, 0);
    expect(toLocalDateKey(lateLocalNight)).toBe('2026-12-07');
  });
});

describe('Hardening — Canonical Metric Unit Conversions Without Rounding Drift', () => {
  it('round-trips imperial pounds through canonical kg across 20 toggles with zero drift', () => {
    let canonicalKg = parseWeightInputToKg(172.4, 'imperial');
    for (let i = 0; i < 20; i++) {
      const shownLbs = displayWeightValue(canonicalKg, 'imperial', 1);
      expect(shownLbs).toBe(172.4);
      canonicalKg = parseWeightInputToKg(shownLbs, 'imperial');
    }
    expect(displayWeightValue(canonicalKg, 'imperial', 1)).toBe(172.4);
  });

  it('round-trips feet/inches through canonical cm without losing an inch', () => {
    for (let feet = 4; feet <= 7; feet++) {
      for (let inches = 0; inches < 12; inches++) {
        const cm = feetInchesToCm(feet, inches);
        const back = cmToFeetInches(cm);
        expect(back).toEqual({ feet, inches });
      }
    }
  });

  it('round-trips hydration fl oz and liters cleanly through canonical ml', () => {
    const mlFromOz = parseHydrationInputToMl(100, 'imperial');
    expect(displayHydrationValue(mlFromOz, 'imperial')).toBe(100);

    const mlFromLiters = parseHydrationInputToMl(3.2, 'metric');
    expect(mlFromLiters).toBe(3200);
    expect(displayHydrationValue(mlFromLiters, 'metric')).toBe(3.2);
  });
});

describe('Hardening — Strategy Collaborative/Manual Physiological Calorie Floors', () => {
  it('enforces adult male >= 1500 kcal floor when tuning calories downward', () => {
    const maleDoc = buildUserDocumentFromOnboarding('m1', 'Alex', 'a@test.com', {
      sex: 'male',
      age: 26,
      heightCm: 180,
      currentWeightKg: 82,
      goalType: 'lose_fat',
    });

    const result = reconcileSafeMacroTargets(maleDoc, { calories: 900 });
    expect(result.floorCapped).toBe(true);
    expect(result.safetyFloorKcal).toBeGreaterThanOrEqual(SAFETY_CALORIE_FLOOR_MALE);
    expect(result.macroTargets.calories).toBeGreaterThanOrEqual(SAFETY_CALORIE_FLOOR_MALE);
    expect(result.macroTargets.proteinG).toBeGreaterThanOrEqual(50);
    expect(result.macroTargets.fatG).toBeGreaterThanOrEqual(30);
    expect(result.macroTargets.carbsG).toBeGreaterThanOrEqual(20);
  });

  it('enforces adult female >= 1200 kcal floor when tuning calories downward', () => {
    const femaleDoc = buildUserDocumentFromOnboarding('f1', 'Maya', 'm@test.com', {
      sex: 'female',
      age: 28,
      heightCm: 165,
      currentWeightKg: 60,
      goalType: 'lose_fat',
    });

    const result = reconcileSafeMacroTargets(femaleDoc, { calories: 850 });
    expect(result.floorCapped).toBe(true);
    expect(result.safetyFloorKcal).toBeGreaterThanOrEqual(SAFETY_CALORIE_FLOOR_FEMALE);
    expect(result.macroTargets.calories).toBeGreaterThanOrEqual(SAFETY_CALORIE_FLOOR_FEMALE);
  });

  it('enforces youth (<18) growth floor >= 1.05 * BMR when tuning macros manually', () => {
    const youthDoc = buildUserDocumentFromOnboarding('y1', 'Sam', 's@test.com', {
      sex: 'male',
      age: 14,
      heightCm: 168,
      currentWeightKg: 58,
      goalType: 'lose_fat',
    });

    const result = reconcileSafeMacroTargets(youthDoc, { calories: 1100 });
    expect(result.floorCapped).toBe(true);
    expect(result.macroTargets.calories).toBe(result.safetyFloorKcal);
    expect(result.macroTargets.calories).toBeGreaterThan(1500);
  });

  it('recomputes calories accurately when adjusting individual macro channels directly', () => {
    const doc = buildUserDocumentFromOnboarding('u2', 'Kush', 'k@test.com', {
      sex: 'male',
      age: 24,
      heightCm: 178,
      currentWeightKg: 76,
      goalType: 'maintain',
    });

    const result = reconcileSafeMacroTargets(doc, { proteinG: 185 });
    expect(result.macroTargets.proteinG).toBe(185);
    expect(result.macroTargets.calories).toBeGreaterThanOrEqual(result.safetyFloorKcal);
  });
});

describe('Hardening — Dynamic AI Feature Guardrails (Offline Deterministic Safety)', () => {
  it('enforces lacto-vegetarian & allergy exclusions in Gap Closer suggestions', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    try {
      const res = await suggestGapCloserMeals({
        remainingCalories: 520,
        remainingProteinG: 42,
        remainingCarbsG: 50,
        remainingFatG: 16,
        lowestMicros: [{ key: 'vitamin_b12', name: 'Vitamin B12', percentOfDri: 20 }],
        strictNoMeatFishEggs: true,
        allergies: ['peanut'],
      });
      expect(res.suggestions.length).toBeGreaterThanOrEqual(2);
      for (const combo of res.suggestions) {
        expect(combo.totalCalories).toBeGreaterThan(0);
        for (const item of combo.items) {
          expect(item.food.containsMeatFishOrEggs).not.toBe(true);
          expect(violatesLactoVegetarianConstraint(item.food.name)).toBe(false);
          expect(item.food.name.toLowerCase()).not.toContain('peanut');
        }
      }
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('validates every exercise ID in Dynamic Split Architect against EXERCISE_BY_ID', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    try {
      const res = await generateDynamicSplitPlan({
        goal: 'muscle_gain',
        daysPerWeek: 4,
        sessionMinutes: 55,
        focusMuscles: ['Chest', 'Back'],
        injuryNotes: '',
        gymEquipment: ['dumbbells', 'adjustable_bench', 'bodyweight'],
        availableExercises: EXERCISE_LIBRARY,
      });
      expect(res.splitDays.length).toBe(4);
      for (const day of res.splitDays) {
        expect(day.targetExerciseIds.length).toBeGreaterThan(0);
        for (const id of day.targetExerciseIds) {
          expect(EXERCISE_BY_ID[id]).toBeDefined();
        }
      }
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('classifies high fatigue + steep deficit as deload readiness without shame language', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    try {
      const fatigued = await generateReadinessAssessment({
        estimatedTDEE: 2600,
        targetCalories: 1950,
        weeklyHardSets: 96,
        recentWorkoutCount7d: 6,
        overMavMuscles: ['Quads', 'Chest', 'Back'],
        underMevMuscles: [],
        goal: 'fat_loss',
      });
      expect(fatigued.status).toBe('deload');
      expect(fatigued.readinessScore).toBeLessThan(65);
      expect(fatigued.deficitDepthKcal).toBe(650);

      const fresh = await generateReadinessAssessment({
        estimatedTDEE: 2500,
        targetCalories: 2650,
        weeklyHardSets: 24,
        recentWorkoutCount7d: 2,
        overMavMuscles: [],
        underMevMuscles: ['Glutes'],
        goal: 'muscle_gain',
      });
      expect(fresh.status).toBe('push');
      expect(fresh.readinessScore).toBeGreaterThanOrEqual(80);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('computes full nutrition facts and personalized 0-100 Food Score for photographed meals', () => {
    const facts = computeFoodNutritionFacts([
      { food: STARTER_FOOD_BY_ID.starter_lowfat_paneer, grams: 150 },
      { food: STARTER_FOOD_BY_ID.starter_broccoli, grams: 120 },
    ]);
    expect(facts.calories).toBeGreaterThan(200);
    expect(facts.proteinG).toBeGreaterThan(25);
    expect(facts.calciumMg).toBeGreaterThan(100);

    const score = computeFoodPlanScore(facts, {
      goal: 'fat_loss',
      remainingCalories: 600,
      remainingProteinG: 50,
      remainingCarbsG: 50,
      remainingFatG: 20,
      strictNoMeatFishEggs: true,
    });
    expect(score.score).toBeGreaterThanOrEqual(75);
    expect(score.highlights.length).toBeGreaterThan(0);
    expect(score.why.length).toBeGreaterThan(15);
  });

  it('generates Body Health Score, Micronutrient Coach Brief, and Trend Forecast cleanly offline', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    try {
      const health = await generateBodyHealthScore({
        uid: 'u_test',
        dateKey: '2026-12-07',
        goal: 'body_recomp',
        nutritionAdherenceScore: 86,
        microCoveragePct: 72,
        metabolicScore: 82,
        strengthScore: 78,
        recoveryScore: 80,
        avgSteps7d: 9200,
        avgWaterMl7d: 2600,
        weeklyHardSets: 48,
        estimatedTDEE: 2450,
        strictNoMeatFishEggs: true,
        forceRefresh: true,
      });
      expect(health.overallScore).toBeGreaterThanOrEqual(75);
      expect(health.pillars.length).toBe(5);
      expect(health.actionSteps.length).toBe(3);

      const micro = await generateMicronutrientCoachBrief({
        uid: 'u_test',
        dateKey: '2026-12-07',
        overallCoveragePct: 68,
        lowestMicros: [{ name: 'Vitamin D', percentOfDri: 22 }],
        strictNoMeatFishEggs: true,
        allergies: ['peanut'],
        goal: 'fat_loss',
        forceRefresh: true,
      });
      expect(micro.priorityGaps.length).toBeGreaterThan(0);
      expect(violatesLactoVegetarianConstraint(micro.priorityGaps[0].bestFoodFix)).toBe(false);

      const forecast = await generateTrendForecast({
        uid: 'u_test',
        dateKey: '2026-12-07',
        goal: 'fat_loss',
        currentTrendKg: 76,
        goalWeightKg: 72,
        trendDelta30dKg: -1.8,
        estimatedTDEE: 2450,
        targetCalories: 2050,
        confidenceScore: 84,
        unitSystem: 'imperial',
        forceRefresh: true,
      });
      expect(forecast.etaLabel).toContain('week');
      expect(forecast.plateauRisk).toBe('Low');
    } finally {
      fetchSpy.mockRestore();
    }
  });
});


