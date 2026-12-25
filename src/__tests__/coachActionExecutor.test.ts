import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '@/store/useAppStore';
import { buildUserDocumentFromOnboarding } from '@/lib/onboardingEngine';
import {
  executeCoachActions,
  restoreCoachUndoSnapshot,
} from '@/lib/coachActionExecutor';

function seedFreshStore() {
  const userDoc = buildUserDocumentFromOnboarding('test_u1', 'Kush', 'kush@test.com', {
    sex: 'male',
    age: 22,
    heightCm: 178,
    currentWeightKg: 76,
    goalType: 'maintain',
    strictNoMeatFishEggs: true,
    weeklyLiftingDays: 4,
  });
  useAppStore.setState({
    authMode: 'firebase',
    authUid: 'test_u1',
    selectedDate: '2026-12-07',
    userDoc,
    dailyLogs: {},
    biometrics: {},
    workouts: {},
    activeWorkout: null,
    customFoods: {},
    customRecipes: {},
    customExercises: {},
  });
}

describe('Universal CoachActionExecutor — Full Read/Write Control & 1-Tap Undo', () => {
  beforeEach(() => {
    seedFreshStore();
  });

  it('logs meals, edits meal grams, blocks meat under lacto-veg guardrail, and updates macros & micronutrients', () => {
    const res = executeCoachActions([
      { type: 'set_macros', calories: 2350, proteinG: 180 },
      { type: 'log_meal', foodName: 'Greek Yogurt', grams: 200, mealSlot: 'breakfast' },
      { type: 'log_meal', foodName: 'Chicken Breast', grams: 150, mealSlot: 'lunch' },
      { type: 'pin_micronutrients', names: ['Vitamin D', 'Magnesium', 'Vitamin B12'] },
      { type: 'log_water_ml', value: 750 },
      { type: 'log_steps', value: 9200 },
    ]);

    expect(res.mutated).toBe(true);
    expect(res.snapshot).not.toBeNull();

    const state = useAppStore.getState();
    expect(state.userDoc?.macroTargets.calories).toBe(2350);
    expect(state.userDoc?.macroTargets.proteinG).toBe(180);
    // Chicken was blocked by strict lacto-vegetarian guardrail; only Greek Yogurt was logged
    const todayLog = state.dailyLogs['2026-12-07'];
    expect(todayLog.meals.length).toBe(1);
    expect(todayLog.meals[0].grams).toBe(200);
    expect(todayLog.waterMl).toBe(750);
    expect(todayLog.steps).toBe(9200);
    expect(state.userDoc?.priorityMicronutrients).toContain('vitamin_d');
    expect(state.userDoc?.priorityMicronutrients).toContain('magnesium');
    expect(state.userDoc?.priorityMicronutrients).toContain('vitamin_b12');

    // Edit portion size of logged meal
    const prevKcal = todayLog.meals[0].calories;
    executeCoachActions([{ type: 'edit_meal_grams', foodName: 'Greek Yogurt', grams: 300 }]);
    const updatedLog = useAppStore.getState().dailyLogs['2026-12-07'];
    expect(updatedLog.meals[0].grams).toBe(300);
    expect(updatedLog.meals[0].calories).toBeGreaterThan(prevKcal);

    // 1-tap Undo restores the full workspace cleanly
    restoreCoachUndoSnapshot(res.snapshot!);
    const reverted = useAppStore.getState();
    expect(reverted.dailyLogs['2026-12-07']).toBeUndefined();
    expect(reverted.userDoc?.macroTargets.calories).not.toBe(2350);
  });

  it("keeps the day's photo, notes and body fat when Coach logs a weight (LL-049)", () => {
    const day = '2026-12-07';
    const before = { date: day, measurements: { waistCm: 85 }, progressPhotoRef: 'photo', notes: 'n', bodyFatPct: 20 };
    useAppStore.setState({ biometrics: { [day]: { ...before, updatedAt: 1 } } });
    executeCoachActions([{ type: 'log_weight_kg', value: 80 }]);
    expect(useAppStore.getState().biometrics[day]).toMatchObject({ ...before, scaleWeightKg: 80 });
  });

  it('starts workouts, swaps/adds exercises, logs & bulk-updates sets, finishes workout, and edits split days', () => {
    const startRes = executeCoachActions([
      { type: 'add_exercise_to_split_day', dayMatch: '#1', exerciseName: 'Lateral Raise' },
      { type: 'start_workout', splitDayMatch: '#1' },
      { type: 'add_exercise_to_workout', exerciseName: 'Face Pull', sets: 3, targetReps: 15 },
      { type: 'log_workout_set', exerciseName: 'Face Pull', setNumber: 1, weight: 40, unit: 'lb', reps: 15, completed: true },
      { type: 'update_workout_sets', exerciseName: 'Face Pull', weightDeltaPct: -10 },
      { type: 'start_rest_timer', seconds: 90 },
      { type: 'log_cardio', modality: 'incline_walk', durationMinutes: 25, intensity: 'moderate' },
    ]);

    expect(startRes.mutated).toBe(true);
    let state = useAppStore.getState();
    expect(state.activeWorkout).not.toBeNull();
    expect(state.activeWorkout!.exercises.some((e) => e.name.toLowerCase().includes('face pull'))).toBe(true);
    expect(state.restTimerRunning).toBe(true);
    expect(state.restTimerSeconds).toBe(90);
    expect(state.dailyLogs['2026-12-07'].cardioSessions.length).toBe(1);

    // Finish workout -> moves into workouts history
    executeCoachActions([{ type: 'finish_workout' }]);
    state = useAppStore.getState();
    expect(state.activeWorkout).toBeNull();
    expect(Object.keys(state.workouts).length).toBe(1);

    // Undo restores pre-workout state
    restoreCoachUndoSnapshot(startRes.snapshot!);
    const reverted = useAppStore.getState();
    expect(reverted.activeWorkout).toBeNull();
    expect(Object.keys(reverted.workouts).length).toBe(0);
  });

  it('edits profile fields, gym profiles, custom splits, goals, and shortcuts in one multi-step turn', () => {
    const res = executeCoachActions([
      { type: 'set_goal', value: 'fat_loss' },
      { type: 'set_program_mode', value: 'collaborative' },
      { type: 'set_goal_weight_lb', value: 165 },
      { type: 'update_profile', displayName: 'Kush B', age: 23 },
      { type: 'create_gym_profile', name: 'Hotel Gym', equipment: ['dumbbells', 'bodyweight'], setActive: true },
      {
        type: 'set_custom_split',
        splitName: 'Hotel 3-Day DB',
        days: [
          { name: 'Full Body A', dayOfWeek: 1, exercises: ['Dumbbell Bench Press', 'Goblet Squat'] },
          { name: 'Full Body B', dayOfWeek: 3, exercises: ['Dumbbell Row', 'Romanian Deadlift'] },
          { name: 'Full Body C', dayOfWeek: 5, exercises: ['Overhead Press', 'Lunges'] },
        ],
      },
      { type: 'update_shortcuts', showCardio: true, showBarcode: false },
    ]);

    expect(res.diffs.length).toBeGreaterThanOrEqual(6);
    const doc = useAppStore.getState().userDoc!;
    expect(doc.activePlan.goal).toBe('fat_loss');
    expect(doc.programMode).toBe('collaborative');
    expect(doc.profile.displayName).toBe('Kush B');
    expect(doc.profile.age).toBe(23);
    expect(doc.activePlan.splitName).toBe('Hotel 3-Day DB');
    expect(doc.activePlan.splitDays.length).toBe(3);
    expect(doc.gymProfiles.some((g) => g.name === 'Hotel Gym')).toBe(true);
    expect(doc.shortcutsConfig.showBarcode).toBe(false);
  });

  it('defers navigation when deferNavigation is true and reverts userDoc + dailyLogs on Undo', () => {
    useAppStore.getState().setActiveTab('hub');

    const res = executeCoachActions(
      [
        { type: 'set_protein', value: 195 },
        { type: 'log_water_ml', value: 600 },
        { type: 'navigate_tab', tab: 'analytics' },
      ],
      { deferNavigation: true }
    );

    expect(res.suggestedDestination).toBe('strategy');
    expect(useAppStore.getState().activeTab).toBe('hub');
    expect(res.mutated).toBe(true);
    expect(res.snapshot).not.toBeNull();
    expect(useAppStore.getState().userDoc?.macroTargets.proteinG).toBe(195);
    expect(useAppStore.getState().dailyLogs['2026-12-07']?.waterMl).toBe(600);

    restoreCoachUndoSnapshot(res.snapshot!);
    const reverted = useAppStore.getState();
    expect(reverted.userDoc?.macroTargets.proteinG).not.toBe(195);
    expect(reverted.dailyLogs['2026-12-07']).toBeUndefined();
  });
});
