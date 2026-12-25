import { beforeEach, describe, expect, it } from 'vitest';
import {
  aggregateTelemetrySeries,
  buildNutritionStackedBars,
  getAnalyticsWindowDays,
} from '@/lib/analyticsEngine';
import {
  applyDeloadToPlan,
  isPlanInDeload,
  mergeSmartWarmupSets,
} from '@/lib/fitnessEngine';
import { resolveSavedWaterGoalMl } from '@/lib/hydrationEngine';
import {
  inferServingUnitFromMeal,
  shiftEditingIndexAfterDelete,
} from '@/lib/nutritionEngine';
import { parseClearableNumberDraft } from '@/components/ui/ClearableNumberInput';
import { useCoachStore } from '@/store/useCoachStore';
import { useAppStore } from '@/store/useAppStore';
import { restoreCoachUndoSnapshot } from '@/lib/coachActionExecutor';
import { build14DaySampleWorkspace } from './fixtures/sampleWorkspace';
import type { DailyLog, WorkoutSet } from '@/types';

describe('Issue #37 edge-case bug fixes', () => {
  beforeEach(() => {
    useCoachStore.getState().clearMessages();
  });

  it('does not double-count quickAdds when dayQuickEstimateKcal is set', () => {
    const log: DailyLog = {
      date: '2026-12-21',
      meals: [
        {
          id: 'm1',
          foodId: 'f1',
          name: 'Oats',
          source: 'starter',
          servings: 1,
          servingLabel: '100g',
          grams: 100,
          mealSlot: 'breakfast',
          loggedHour: 8,
          timestamp: 1,
          calories: 400,
          proteinG: 20, // 80 kcal
          carbsG: 60, // 240 kcal
          fatG: 8.888, // ~80 kcal -> 400 meal kcal
          micronutrients: {},
        },
      ],
      quickAdds: [
        {
          id: 'q1',
          label: 'Snack',
          timestamp: 2,
          loggedHour: 15,
          calories: 300,
          proteinG: 10,
          carbsG: 30,
          fatG: 15,
        },
      ],
      dayQuickEstimateKcal: 1000,
      waterMl: 0,
      steps: 0,
      cardioSessions: [],
      dailyTotals: { calories: 1000, proteinG: 30, carbsG: 90, fatG: 24, fiberG: 0 },
      dailyMicronutrients: {},
      updatedAt: 3,
    };

    const [bar] = buildNutritionStackedBars({ '2026-12-21': log }, ['2026-12-21'], 'daily');
    expect(bar.carbsKcal + bar.fatKcal + bar.proteinKcal + bar.quickAddKcal).toBe(1000);
    expect(bar.quickAddKcal).toBe(600); // 300 quickAdd + 300 extra estimate (NOT 900)
  });

  it('maps analytics range windows consistently across all sub-screens', () => {
    expect(getAnalyticsWindowDays('1w')).toBe(7);
    expect(getAnalyticsWindowDays('1m')).toBe(30);
    expect(getAnalyticsWindowDays('3m')).toBe(90);
    expect(getAnalyticsWindowDays('6m')).toBe(180);
    expect(getAnalyticsWindowDays('1y')).toBe(365);
    expect(getAnalyticsWindowDays('all')).toBe(365);

    const agg = aggregateTelemetrySeries(
      [
        { date: '2026-12-14', label: 'Dec 14', primary: 2400, isHolding: true },
        { date: '2026-12-15', label: 'Dec 15', primary: 2400, isHolding: true },
      ],
      'weekly'
    );
    expect(agg[0].isHolding).toBe(true);
  });

  it('applies deload idempotently without repeatedly stripping exercises', () => {
    const plan = {
      splitName: 'Upper / Lower',
      splitDays: [
        {
          id: 'd1',
          dayOfWeek: 1,
          name: 'Upper A',
          focus: 'Push/Pull',
          targetExerciseIds: ['ex1', 'ex2', 'ex3', 'ex4', 'ex5'],
          estimatedMinutes: 60,
        },
      ],
    };

    expect(isPlanInDeload(plan)).toBe(false);
    const once = applyDeloadToPlan(plan);
    expect(isPlanInDeload(once)).toBe(true);
    expect(once.splitDays[0].targetExerciseIds).toHaveLength(4);
    expect(once.splitDays[0].estimatedMinutes).toBe(45);

    const twice = applyDeloadToPlan(once);
    expect(twice).toBe(once);
    expect(twice.splitDays[0].targetExerciseIds).toHaveLength(4);
  });

  it('preserves completed warmups and skips generation when working weight is 0', () => {
    const zeroSets: WorkoutSet[] = [
      { id: 'w1', setNumber: 1, weightKg: 0, reps: 10, setType: 'working', completed: false },
    ];
    expect(mergeSmartWarmupSets(zeroSets)).toEqual(zeroSets);

    const withDoneWarmup: WorkoutSet[] = [
      { id: 'wu_done', setNumber: 1, weightKg: 40, reps: 8, setType: 'warmup', completed: true },
      { id: 'w1', setNumber: 2, weightKg: 80, reps: 8, setType: 'working', completed: false },
    ];
    const merged = mergeSmartWarmupSets(withDoneWarmup);
    expect(merged[0].id).toBe('wu_done');
    expect(merged[0].completed).toBe(true);
    expect(merged).toHaveLength(2);
  });

  it('parses clearable numeric input drafts cleanly on blur', () => {
    expect(parseClearableNumberDraft('', { min: 1, emptyFallback: 100, integer: true })).toBe(100);
    expect(parseClearableNumberDraft('  ', { min: 0, emptyFallback: 0 })).toBe(0);
    expect(parseClearableNumberDraft('12.5', { min: 0, max: 20 })).toBe(12.5);
    expect(parseClearableNumberDraft('999', { min: 1, max: 500, integer: true })).toBe(500);
    expect(parseClearableNumberDraft('-5', { min: 0 })).toBe(0);
  });

  it('infers logged serving unit and shifts inline editing index safely on delete', () => {
    expect(inferServingUnitFromMeal('1.5 cups (360g)', 240, 360)).toBe('cup');
    expect(inferServingUnitFromMeal('2 oz (57g)', 100, 57)).toBe('oz');
    expect(inferServingUnitFromMeal('1 tbsp (15g)', 15, 15)).toBe('tbsp');
    expect(inferServingUnitFromMeal('150g', 100, 150)).toBe('g');
    expect(inferServingUnitFromMeal('1 serving (100g)', 100, 100)).toBe('serving');

    expect(shiftEditingIndexAfterDelete(2, 0)).toBe(1);
    expect(shiftEditingIndexAfterDelete(1, 1)).toBeNull();
    expect(shiftEditingIndexAfterDelete(0, 2)).toBe(0);
    expect(shiftEditingIndexAfterDelete(null, 1)).toBeNull();
  });

  it('avoids Imperial water goal round-trip drift when saving unchanged display value', () => {
    expect(resolveSavedWaterGoalMl(85, 2500, 85, 'imperial')).toBe(2500);
    expect(resolveSavedWaterGoalMl(100, 2500, 85, 'imperial')).toBe(2957);
    expect(resolveSavedWaterGoalMl(3000, 2500, 2500, 'metric')).toBe(3000);
  });

  it('persists Coach chat messages across store reads and restores custom libraries on undo', () => {
    useCoachStore.getState().setMessages([
      { id: 'm1', role: 'user', text: 'Hi', timestamp: 1 },
      { id: 'm2', role: 'coach', text: 'Hey!', timestamp: 2 },
    ]);
    expect(useCoachStore.getState().messages).toHaveLength(2);

    const sample = build14DaySampleWorkspace();
    useAppStore.setState({
      authMode: 'firebase',
      authUid: null,
      userDoc: sample.userDoc,
      dailyLogs: sample.dailyLogs,
      biometrics: sample.biometrics,
      workouts: sample.workouts,
      activeWorkout: null,
      customFoods: {
        f_orig: {
          id: 'f_orig',
          name: 'Orig',
          source: 'custom',
          servingSizeG: 100,
          servingLabel: '100g',
          caloriesPer100g: 100,
          proteinPer100g: 10,
          carbsPer100g: 10,
          fatPer100g: 2,
          micronutrientsPer100g: {},
          dietaryTags: [],
          containsMeatFishOrEggs: false,
        },
      },
      customRecipes: {},
      customExercises: {},
    });

    const snapshot = {
      dateKey: '2026-12-21',
      userDoc: JSON.parse(JSON.stringify(sample.userDoc)),
      activeWorkout: null,
      workouts: {},
      customFoods: JSON.parse(JSON.stringify(useAppStore.getState().customFoods)),
      customRecipes: {},
      customExercises: {},
    };

    useAppStore.setState({ customFoods: {} });
    restoreCoachUndoSnapshot(snapshot);
    expect(Object.keys(useAppStore.getState().customFoods)).toEqual(['f_orig']);
  });
});
