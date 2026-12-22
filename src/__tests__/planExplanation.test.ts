import { describe, expect, it } from 'vitest';
import { generateWeeklyCheckIn } from '@/lib/adaptiveEngine';
import { buildUserDocumentFromOnboarding, getVisibleOnboardingNodes, setOnboardingAnswer } from '@/lib/onboardingEngine';
import { explainPlan, foodAnswersFromDoc, rebuildNumbers, withNumbersFrom } from '@/lib/planExplanation';
import type { PrimaryGoal, UserDocument, WeeklyCheckIn } from '@/types';

const make = (answers: object = {}) =>
  buildUserDocumentFromOnboarding('u', 'Sam', '', { birthDate: '1996-01-01', dietaryPattern: 'omnivore', ...answers });
const explain = (doc: UserDocument, checkIns: Record<string, WeeklyCheckIn> = {}, burnNow = doc.currentTDEE) =>
  explainPlan(doc, checkIns, burnNow);
const num = (value: string) => Number(value.replace('−', '-').replace(/[^\d-]/g, ''));
const row = (rows: { title: string; detail: string; value: string }[], title: string) => rows.find((r) => r.title === title)!;
const change = (doc: UserDocument, id: string, value: unknown) => {
  const answers = foodAnswersFromDoc(doc);
  return rebuildNumbers(doc, setOnboardingAnswer(answers, id, value, new Set(Object.keys(answers))));
};

describe('where the numbers come from', () => {
  it.each([
    {},
    { primaryGoal: 'fat_loss', weighedMoreHistory: 'yes', weightTrend30d: 'losing', dailyStepBracket: '<4k' },
    { primaryGoal: 'muscle_gain', liftingExperience: 'advanced', bodyFatEstimate: '18' },
    { primaryGoal: 'athletic', birthDate: `${new Date().getFullYear() - 15}-01-01`, sex: 'female' },
    { exerciseFrequency: '0', weeklyCardioMinutes: 0, liftingExperience: 'none' },
  ])('the parts add up to the burn on every screen: %j', (answers) => {
    const doc = { ...make(answers), currentTDEE: make(answers).currentTDEE + 80 };
    const burnNow = doc.currentTDEE - 37;
    const { burn } = explain(doc, {}, burnNow);
    expect(burn.reduce((sum, r) => sum + num(r.value), 0)).toBe(burnNow);
    expect(burn.every((r) => r.detail)).toBe(true);
  });

  it('explains older plans too, but only when the sums still match', () => {
    const doc = make();
    const older = { ...doc, activePlan: { ...doc.activePlan, startingPoint: undefined } };
    expect(explain(older)).toEqual(explain(doc));
    const other = { ...older, activePlan: { ...older.activePlan, initialTDEE: 1999 } };
    expect(explain(other).burn).toEqual([]);
    expect(row(explain(other).food, 'Calories').detail).toBe('Your target now');
  });

  it('does not promise a pace the biggest allowed cut cannot reach', () => {
    const doc = make({ primaryGoal: 'fat_loss', fatLossRatePct: 1, currentWeightKg: 135, heightCm: 188, sex: 'male' });
    expect(doc.activePlan.initialTDEE - doc.macroTargets.calories).toBe(1000);
    const { detail } = row(explain(doc).food, 'Calories');
    expect(detail).toMatch(/^1,000 less than you burn/);
    expect(detail).not.toContain('%');
  });

  it('stops giving the setup reason once a number has moved', () => {
    const doc = make({ primaryGoal: 'fat_loss', fatLossRatePct: 0.5 });
    expect(row(explain(doc).food, 'Calories').detail).toContain('0.5% of your weight a week');
    const moved = { ...doc, macroTargets: { ...doc.macroTargets, calories: doc.macroTargets.calories + 90 } };
    expect(row(explain(moved).food, 'Calories').detail).toContain('Changed since setup');
    const checkIn = { date: '2026-12-15', status: 'accepted', newMacroTargets: moved.macroTargets } as WeeklyCheckIn;
    expect(row(explain(moved, { a: checkIn }).food, 'Calories').detail).toMatch(/^From your check-in on/);
    expect(row(explain(moved, { a: { ...checkIn, status: 'held' } }).food, 'Calories').detail).toContain('Changed since setup');
  });

  it('says when the burn has moved but the target has not caught up', () => {
    const doc = make();
    expect(row(explain(doc, {}, doc.currentTDEE - 10).food, 'Calories').detail).toMatch(/^Just under what you burn/);
    expect(row(explain(doc, {}, doc.currentTDEE - 103).food, 'Calories').detail).toContain('Your burn has moved since');
  });

  it('says so when the goal changed but the calories did not', () => {
    const doc = make({ primaryGoal: 'maintenance' });
    const moved = { ...doc, activePlan: { ...doc.activePlan, goal: 'fat_loss' as PrimaryGoal } };
    expect(explain(doc).goalMoved).toBe(false);
    expect(explain(moved).goalMoved).toBe(true);
    expect(row(explain(moved).food, 'Calories').detail).toContain('the goal you had before');
  });
});

describe('changing a food answer', () => {
  const base = make();
  // Someone who has moved on since setup: a check-in and a change by hand
  const doc: UserDocument = {
    ...base,
    currentTDEE: base.currentTDEE + 120,
    macroTargets: { ...base.macroTargets, calories: base.macroTargets.calories + 100, carbsG: base.macroTargets.carbsG + 25 },
  };

  it('does nothing until an answer changes', () => {
    expect(rebuildNumbers(doc, foodAnswersFromDoc(doc))).toBe(doc);
  });

  it('moves the burn and calories by what the answer is worth, and keeps what was learned', () => {
    const next = change(doc, 'exerciseFrequency', '0');
    const worth = make({ exerciseFrequency: '0' }).currentTDEE - base.currentTDEE;
    expect(worth).toBeLessThan(0);
    expect(next.currentTDEE).toBe(doc.currentTDEE + worth);
    expect(next.macroTargets.calories).toBe(doc.macroTargets.calories + worth);
    expect(next.activePlan.splitDays).toBe(doc.activePlan.splitDays);
    const { burn } = explain(next);
    expect(burn.reduce((sum, r) => sum + num(r.value), 0)).toBe(next.currentTDEE);
  });

  it('changes protein, fat and carbs without changing calories', () => {
    const next = change(doc, 'carbFatRatio', 'higher_fat').macroTargets;
    expect(next.calories).toBe(doc.macroTargets.calories);
    expect(next.fatG).toBeGreaterThan(doc.macroTargets.fatG);
    expect(next.carbsG).toBeLessThan(doc.macroTargets.carbsG);
    expect(Math.abs(next.proteinG * 4 + next.carbsG * 4 + next.fatG * 9 - next.calories)).toBeLessThanOrEqual(4);
  });

  it('leaves the targets alone for answers about habits', () => {
    const next = change(doc, 'weighInFrequency', 'weekly');
    expect(next.macroTargets).toEqual(doc.macroTargets);
    expect(row(explain(next).day, 'Weigh-ins').value).toBe('1 a week');
    const water = change({ ...doc, profile: { ...doc.profile, waterTargetMl: 1000 } }, 'hydrationBaseline', '4000');
    expect(water.profile.waterTargetMl).toBeUndefined();
  });

  it('turns training-day calories on and off, and can be undone', () => {
    const even = change(doc, 'calorieCycling', 'even');
    expect(even.activePlan.calorieCyclingEnabled).toBe(false);
    expect(even.macroTargets.trainingDayCalories).toBe(even.macroTargets.calories);
    expect(withNumbersFrom(even, doc)).toEqual(doc);
  });

  it('raises and lowers the minimum with its answer', () => {
    const more = change(doc, 'calorieFloorPreference', 'conservative');
    expect(more.macroTargets.safetyFloorKcal).toBe(doc.macroTargets.safetyFloorKcal! + 200);
    expect(change(more, 'calorieFloorPreference', 'standard').macroTargets.safetyFloorKcal).toBe(doc.macroTargets.safetyFloorKcal);
  });
});

describe('promises the page makes', () => {
  it('keeps the minimum from setup at every check-in', () => {
    const teen = make({ primaryGoal: 'fat_loss', birthDate: `${new Date().getFullYear() - 15}-01-01`, calorieFloorPreference: 'conservative' });
    const floor = teen.macroTargets.safetyFloorKcal!;
    const low = { ...teen, macroTargets: { ...teen.macroTargets, calories: floor - 60 } };
    const { newMacroTargets } = generateWeeklyCheckIn({ userDoc: low, dailyLogs: {}, biometrics: {}, dateKey: '2026-12-22' });
    expect(newMacroTargets.calories).toBe(floor);
    expect(newMacroTargets.safetyFloorKcal).toBe(floor);
  });

  it('only asks about protein when the answer is used', () => {
    const asks = (primaryGoal: string) => getVisibleOnboardingNodes({ primaryGoal }).some((n) => n.id === 'proteinPreference');
    expect(asks('fat_loss')).toBe(false);
    expect(asks('muscle_gain')).toBe(true);
  });
});
