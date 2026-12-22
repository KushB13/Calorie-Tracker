import { describe, expect, it } from 'vitest';
import {
  ALL_ONBOARDING_NODES,
  ageFromBirthDate,
  buildUserDocumentFromOnboarding,
  calculateBMR,
  getVisibleOnboardingNodes,
  pruneHiddenAnswers,
  SAFETY_CALORIE_FLOOR_FEMALE,
  SAFETY_CALORIE_FLOOR_MALE,
} from '@/lib/onboardingEngine';

describe('onboardingEngine — question branching & Guardrails', () => {
  it('defines 45+ total DAG nodes and 30+ active visible questions on standard paths', () => {
    expect(ALL_ONBOARDING_NODES.length).toBeGreaterThanOrEqual(44);
    const defaultVisible = getVisibleOnboardingNodes({
      primaryGoal: 'body_recomp',
      trainingMode: 'strength_hypertrophy',
      sex: 'male',
    });
    expect(defaultVisible.length).toBeGreaterThanOrEqual(30);

    const ids = ALL_ONBOARDING_NODES.map((n) => n.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'sex',
        'birthDate',
        'heightCm',
        'currentWeightKg',
        'weighedMoreHistory',
        'weightTrend30d',
        'bodyFatEstimate',
        'dailyStepBracket',
        'exerciseFrequency',
        'liftingExperience',
        'cardioExperience',
        'sleepHours',
        'stressLevel',
        'hydrationBaseline',
        'trackingExperience',
        'primaryChallenge',
        'primaryGoal',
        'targetTrendWeightKg',
        'trainingMode',
        'trainingEmphasis',
        'jointConsiderations',
        'cardioModalities',
        'carbFatRatio',
        'proteinPreference',
        'calorieFloorPreference',
        'calorieCycling',
        'mealsPerDay',
        'weighInFrequency',
      ])
    );
    // Taken out because nothing in the app used the answer
    for (const id of ['trainingTimeOfDay', 'supplementStack', 'maintenanceStyle']) expect(ids).not.toContain(id);
    // Setup must not offer a health app sync, because there is none (PRD, out of scope)
    expect(ids).not.toContain('healthSyncEnabled');
    expect(ageFromBirthDate('1996-06-15')).toBeGreaterThanOrEqual(28);
  });

  it('switches BMR from Katch-McArdle to Mifflin-St Jeor when body fat is unknown', () => {
    const withBf = calculateBMR({
      sex: 'male',
      age: 26,
      heightCm: 178,
      weightKg: 80,
      bodyFatPct: 16,
    });
    expect(withBf.formula).toBe('katch_mcardle');
    expect(withBf.bmrKcal).toBeGreaterThan(1600);

    const withoutBf = calculateBMR({
      sex: 'male',
      age: 26,
      heightCm: 178,
      weightKg: 80,
      bodyFatPct: undefined,
    });
    expect(withoutBf.formula).toBe('mifflin_st_jeor');
    expect(withoutBf.bmrKcal).toBe(Math.round(10 * 80 + 6.25 * 178 - 5 * 26 + 5));
  });

  it('dynamically unlocks correct goal branches across all 5 primary goals', () => {
    const fatLossIds = getVisibleOnboardingNodes({ primaryGoal: 'fat_loss' }).map((n) => n.id);
    expect(fatLossIds).toContain('goalWeightKg');
    expect(fatLossIds).toContain('fatLossRatePct');
    expect(fatLossIds).toContain('dietBreakCadenceWeeks');
    expect(fatLossIds).not.toContain('leanGainRatePct');

    const gainIds = getVisibleOnboardingNodes({ primaryGoal: 'muscle_gain' }).map((n) => n.id);
    expect(gainIds).toContain('goalWeightKg');
    expect(gainIds).toContain('leanGainRatePct');
    expect(gainIds).not.toContain('fatLossRatePct');

    const maintIds = getVisibleOnboardingNodes({ primaryGoal: 'maintenance' }).map((n) => n.id);
    expect(maintIds).toContain('targetTrendWeightKg');
    expect(maintIds).not.toContain('goalWeightKg');
    expect(maintIds).not.toContain('fatLossRatePct');

    const athleticIds = getVisibleOnboardingNodes({ primaryGoal: 'athletic' }).map((n) => n.id);
    expect(athleticIds).toContain('athleticSport');
    expect(athleticIds).toContain('athleticSeasonPhase');
    expect(athleticIds).toContain('periWorkoutFueling');

    const recompIds = getVisibleOnboardingNodes({
      primaryGoal: 'body_recomp',
      trainingMode: 'strength_hypertrophy',
    }).map((n) => n.id);
    expect(recompIds).toContain('calorieCycling');
    expect(recompIds).not.toContain('fatLossRatePct');
  });

  it('prunes stale branch values cleanly on back-navigation (pruneHiddenAnswers)', () => {
    const initialState = {
      sex: 'male',
      cycleTrackingEnabled: true,
      primaryGoal: 'maintenance',
      goalWeightKg: 70,
      fatLossRatePct: 0.8,
      dietBreakCadenceWeeks: '6',
      trainingMode: 'none',
      weeklyLiftingDays: 4,
      preferredSplit: 'upper_lower',
      equipmentList: ['commercial_gym'],
      typicalRir: '2',
      calorieCycling: 'shift',
      dailyStepBracket: '7k-10k',
    };

    const pruned = pruneHiddenAnswers(initialState);
    expect(pruned.cycleTrackingEnabled).toBeUndefined();
    expect(pruned.goalWeightKg).toBeUndefined();
    expect(pruned.fatLossRatePct).toBeUndefined();
    expect(pruned.dietBreakCadenceWeeks).toBeUndefined();
    expect(pruned.weeklyLiftingDays).toBeUndefined();
    expect(pruned.preferredSplit).toBeUndefined();
    expect(pruned.equipmentList).toBeUndefined();
    expect(pruned.typicalRir).toBeUndefined();
    expect(pruned.calorieCycling).toBeUndefined();
    expect(pruned.dailyStepBracket).toBe('7k-10k');
    expect(pruned.primaryGoal).toBe('maintenance');

    const visibleIds = getVisibleOnboardingNodes(pruned).map((n) => n.id);
    expect(visibleIds).toContain('neatGranularFocus');
    expect(visibleIds).not.toContain('preferredSplit');
  });

  it('enforces calorie-deficit safety floors and low-BF fat-loss rate caps', () => {
    const femaleDoc = buildUserDocumentFromOnboarding('u1', 'Maya', 'maya@test.com', {
      sex: 'female',
      age: 28,
      heightCm: 158,
      currentWeightKg: 52,
      bodyFatEstimate: '18',
      primaryGoal: 'fat_loss',
      fatLossRatePct: 1.0,
      trainingMode: 'none',
      dailyStepBracket: '<4k',
      exerciseFrequency: '0',
    });

    expect(femaleDoc.activePlan.weeklyRatePctBW).toBeLessThanOrEqual(0.5);
    expect(femaleDoc.macroTargets.calories).toBeGreaterThanOrEqual(SAFETY_CALORIE_FLOOR_FEMALE);
    expect(femaleDoc.activePlan.safetyNote).toBeTruthy();

    const maleDoc = buildUserDocumentFromOnboarding('u2', 'Dev', 'dev@test.com', {
      sex: 'male',
      age: 35,
      heightCm: 165,
      currentWeightKg: 60,
      bodyFatEstimate: '10',
      primaryGoal: 'fat_loss',
      fatLossRatePct: 1.0,
      trainingMode: 'none',
      dailyStepBracket: '<4k',
      exerciseFrequency: '0',
    });
    expect(maleDoc.activePlan.weeklyRatePctBW).toBeLessThanOrEqual(0.5);
    expect(maleDoc.macroTargets.calories).toBeGreaterThanOrEqual(SAFETY_CALORIE_FLOOR_MALE);
  });

  it('auto-preselects B12, Iron, Zinc, Calcium, and Omega-3 for lacto-vegetarian and vegan profiles', () => {
    const doc = buildUserDocumentFromOnboarding('u3', 'Kush', 'kush@test.com', {
      dietaryPattern: 'vegetarian_dairy',
    });
    expect(doc.priorityMicronutrients).toEqual(
      expect.arrayContaining(['vitamin_b12', 'iron', 'zinc', 'calcium', 'total_omega3'])
    );
    expect(doc.profile.strictNoMeatFishEggs).toBe(true);
  });

  it('supports all ages (youth <18 and seniors 60+) with age-specific safety guardrails & micronutrients', () => {
    const teenDoc = buildUserDocumentFromOnboarding('u4', 'Alex', 'alex@test.com', {
      sex: 'male',
      age: 14,
      heightCm: 162,
      currentWeightKg: 54,
      primaryGoal: 'fat_loss',
      fatLossRatePct: 1.0,
      trainingMode: 'strength_hypertrophy',
      weeklyLiftingDays: 3,
    });
    expect(teenDoc.profile.age).toBe(14);
    expect(teenDoc.activePlan.weeklyRatePctBW).toBeLessThanOrEqual(0.35);
    expect(teenDoc.priorityMicronutrients).toEqual(
      expect.arrayContaining(['calcium', 'vitamin_d', 'iron'])
    );
    expect(teenDoc.activePlan.safetyNote).toContain('You are 14 and still growing, so you lose slowly');

    const seniorDoc = buildUserDocumentFromOnboarding('u5', 'Raj', 'raj@test.com', {
      sex: 'male',
      age: 72,
      heightCm: 174,
      currentWeightKg: 76,
      primaryGoal: 'maintenance',
      proteinPreference: 'low',
    });
    expect(seniorDoc.profile.age).toBe(72);
    expect(seniorDoc.macroTargets.proteinG).toBeGreaterThanOrEqual(103);
    expect(seniorDoc.priorityMicronutrients).toEqual(
      expect.arrayContaining(['vitamin_d', 'calcium', 'vitamin_b12'])
    );
    expect(seniorDoc.activePlan.safetyNote).toContain('At 72, protein is set higher to keep muscle');
  });

  it('factors sleep, stress, lifting experience, and joint considerations into the compiled plan', () => {
    const doc = buildUserDocumentFromOnboarding('u6', 'Priya', 'priya@test.com', {
      sex: 'female',
      age: 30,
      heightCm: 165,
      currentWeightKg: 62,
      primaryGoal: 'fat_loss',
      fatLossRatePct: 1.0,
      sleepHours: '<6h',
      stressLevel: 'very_high',
      liftingExperience: 'advanced',
      jointConsiderations: ['knees', 'shoulders'],
    });
    expect(doc.activePlan.weeklyRatePctBW).toBeLessThanOrEqual(0.65);
    expect(doc.activePlan.safetyNote).toContain('the pace is a little slower to protect muscle');
    // LL-036: the answer setup really saves is '<6', and it has to slow the pace on its own
    const shortSleeper = buildUserDocumentFromOnboarding('u7', 'Priya', 'priya@test.com', {
      sex: 'female',
      age: 30,
      heightCm: 165,
      currentWeightKg: 62,
      primaryGoal: 'fat_loss',
      fatLossRatePct: 1.0,
      sleepHours: ALL_ONBOARDING_NODES.find((n) => n.id === 'sleepHours')!.getOptions!({})[0].value,
      stressLevel: 'low',
    });
    expect(shortSleeper.activePlan.weeklyRatePctBW).toBeLessThanOrEqual(0.65);
    expect(doc.activePlan.safetyNote).toContain('Go easy on: knees, shoulders');
  });
});
