import { describe, expect, it } from 'vitest';
import { executeOmniCoachCommand } from '@/lib/omniCoachEngine';
import { build14DaySampleWorkspace } from './fixtures/sampleWorkspace';

describe('omniCoachEngine', () => {
  const baseUserDoc = build14DaySampleWorkspace().userDoc!;

  it('updates calories and protein targets live while respecting safety floors', () => {
    const res = executeOmniCoachCommand('Set calories to 2350 and protein to 180g', baseUserDoc);
    expect(res.nextUserDoc).toBeDefined();
    expect(res.nextUserDoc!.macroTargets.proteinG).toBe(180);
    expect(res.changes.length).toBeGreaterThanOrEqual(2);

    // Safety floor enforcement
    const lowRes = executeOmniCoachCommand('Set calories to 800', baseUserDoc);
    expect(lowRes.nextUserDoc!.macroTargets.calories).toBeGreaterThanOrEqual(1500);
  });

  it('switches training split, check-in day, goal weight, and pins micronutrients', () => {
    const res = executeOmniCoachCommand(
      'Switch split to Push Pull Legs 5 days a week, change check-in day to Sunday, set goal weight to 168 lb, and pin Vitamin D and Magnesium',
      baseUserDoc
    );
    expect(res.nextUserDoc).toBeDefined();
    expect(res.nextUserDoc!.activePlan.splitName.toLowerCase()).toContain('push');
    expect(res.nextUserDoc!.profile.weeklyLiftingDays).toBe(5);
    expect(res.nextUserDoc!.activePlan.checkInDay).toBe('Sunday');
    expect(res.nextUserDoc!.priorityMicronutrients).toContain('vitamin_d');
    expect(res.nextUserDoc!.priorityMicronutrients).toContain('magnesium');
  });

  it('supports instant logging of weight, steps, water, and quick-add calories', () => {
    const res = executeOmniCoachCommand(
      'Log weight 172.5 lb, log 9500 steps, log 500ml water, quick add 320 kcal 28p 35c 8f',
      baseUserDoc
    );
    expect(res.logActions?.weighInKg).toBeGreaterThan(75);
    expect(res.logActions?.steps).toBe(9500);
    expect(res.logActions?.waterDeltaMl).toBe(500);
    expect(res.logActions?.quickAdd?.calories).toBe(320);
  });

  it('references live Food Log, 84 Micronutrients, Weight Trend/TDEE, and Workouts in chat', () => {
    const snap = build14DaySampleWorkspace();
    const dates = Object.keys(snap.dailyLogs).sort();
    const latestDate = dates[dates.length - 1];
    const ctx = {
      selectedDate: latestDate,
      dailyLogs: snap.dailyLogs,
      biometrics: snap.biometrics,
      workouts: snap.workouts,
      activeWorkout: null,
      checkIns: snap.checkIns,
      customFoods: snap.customFoods,
      customRecipes: snap.customRecipes,
      customExercises: snap.customExercises,
    };

    const foodRes = executeOmniCoachCommand('What did I eat today?', snap.userDoc!, ctx);
    expect(foodRes.reply).toContain('Food Log');
    expect(foodRes.references?.length).toBeGreaterThanOrEqual(4);

    const microRes = executeOmniCoachCommand('What micronutrients am I low on?', snap.userDoc!, ctx);
    expect(microRes.reply).toContain('84-micronutrient');
    expect(microRes.references?.[0].label).toBe('84 Micros');

    const trendRes = executeOmniCoachCommand('How is my weight trend and TDEE?', snap.userDoc!, ctx);
    expect(trendRes.reply).toContain('EMA Trend Weight');
    expect(trendRes.reply).toContain('Adaptive TDEE');

    const fitRes = executeOmniCoachCommand('Which muscles need more sets?', snap.userDoc!, ctx);
    expect(fitRes.reply).toContain('Weekly Volume');
    expect(fitRes.references?.[0].label).toBe('Hard Sets');

    const summaryRes = executeOmniCoachCommand('How am I doing today?', snap.userDoc!, ctx);
    expect(summaryRes.reply).toContain('Full Live Snapshot');
    expect(summaryRes.references?.length).toBe(4);
  });
});
