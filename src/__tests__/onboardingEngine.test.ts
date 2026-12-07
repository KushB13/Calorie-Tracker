import { describe, expect, it } from 'vitest';
import {
  ALL_ONBOARDING_NODES,
  buildUserDocumentFromOnboarding,
  calculateBMR,
  getVisibleOnboardingNodes,
  pruneHiddenAnswers,
  SAFETY_CALORIE_FLOOR_FEMALE,
  SAFETY_CALORIE_FLOOR_MALE,
} from '@/lib/onboardingEngine';

describe('onboardingEngine — Dynamic Branching DAG & Guardrails', () => {
  it('defines 30+ branching question nodes', () => {
    expect(ALL_ONBOARDING_NODES.length).toBeGreaterThanOrEqual(30);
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
    expect(fatLossIds).not.toContain('maintenanceStyle');

    const gainIds = getVisibleOnboardingNodes({ primaryGoal: 'muscle_gain' }).map((n) => n.id);
    expect(gainIds).toContain('goalWeightKg');
    expect(gainIds).toContain('leanGainRatePct');
    expect(gainIds).not.toContain('fatLossRatePct');

    const maintIds = getVisibleOnboardingNodes({ primaryGoal: 'maintenance' }).map((n) => n.id);
    expect(maintIds).toContain('maintenanceStyle');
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
    // User initially filled out Fat Loss + Strength Training + Female cycle tracking
    const initialState = {
      sex: 'male', // changed back from female -> male
      cycleTrackingEnabled: true, // should be pruned
      primaryGoal: 'maintenance', // changed back from fat_loss -> maintenance
      goalWeightKg: 70, // should be pruned
      fatLossRatePct: 0.8, // should be pruned
      dietBreakCadenceWeeks: '6', // should be pruned
      trainingMode: 'none', // changed back from strength_hypertrophy -> none
      weeklyLiftingDays: 4, // should be pruned
      preferredSplit: 'upper_lower', // should be pruned
      equipmentList: ['commercial_gym'], // should be pruned
      typicalRir: '2', // should be pruned
      calorieCycling: true, // should be pruned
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
    // Still-visible answers remain intact
    expect(pruned.dailyStepBracket).toBe('7k-10k');
    expect(pruned.primaryGoal).toBe('maintenance');

    // Also verifies expanded NEAT node appears when trainingMode === 'none'
    const visibleIds = getVisibleOnboardingNodes(pruned).map((n) => n.id);
    expect(visibleIds).toContain('neatGranularFocus');
    expect(visibleIds).not.toContain('preferredSplit');
  });

  it('enforces calorie-deficit safety floors and low-BF fat-loss rate caps', () => {
    // Small female requesting aggressive 1.0% BW/wk fat loss at low activity
    const femaleDoc = buildUserDocumentFromOnboarding('u1', 'Maya', 'maya@test.com', {
      sex: 'female',
      age: 28,
      heightCm: 158,
      currentWeightKg: 52,
      bodyFatEstimate: '18', // <= 20% low-BF threshold for female
      primaryGoal: 'fat_loss',
      fatLossRatePct: 1.0,
      trainingMode: 'none',
      dailyStepBracket: '<4k',
      weeklyCardioMinutes: 0,
    });

    expect(femaleDoc.activePlan.weeklyRatePctBW).toBeLessThanOrEqual(0.5);
    expect(femaleDoc.macroTargets.calories).toBeGreaterThanOrEqual(SAFETY_CALORIE_FLOOR_FEMALE);
    expect(femaleDoc.activePlan.safetyNote).toBeTruthy();

    // Small male requesting aggressive deficit
    const maleDoc = buildUserDocumentFromOnboarding('u2', 'Dev', 'dev@test.com', {
      sex: 'male',
      age: 35,
      heightCm: 165,
      currentWeightKg: 60,
      bodyFatEstimate: '11', // <= 12% low-BF threshold for male
      primaryGoal: 'fat_loss',
      fatLossRatePct: 1.0,
      trainingMode: 'none',
      dailyStepBracket: '<4k',
      weeklyCardioMinutes: 0,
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
});
