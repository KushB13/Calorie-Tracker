import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { getTargetMacrosForDate, setCalorieCycling } from '@/lib/adaptiveEngine';
import { executeCoachActions } from '@/lib/coachActionExecutor';
import { build14DayDemoSnapshot } from '@/lib/demoSeeder';
import { getCalorieSafetyFloor } from '@/lib/onboardingEngine';
import { buildLiveAppTelemetry, executeOmniCoachCommand } from '@/lib/omniCoachEngine';
import { buildStrataLayers } from '@/lib/strataEngine';
import { useAppStore } from '@/store/useAppStore';
import { useCoachStore } from '@/store/useCoachStore';
import { useToastStore } from '@/store/useToastStore';
import type { DailyLog, MealEntry, QuickAddEntry } from '@/types';
import { friendlyAiError } from '@/utils/aiErrors';
import { getDayOfWeekIndex } from '@/utils/date';

const SRC = path.resolve(process.cwd(), 'src');

const meal = (over: Partial<MealEntry>): MealEntry => ({
  id: 'm',
  foodId: 'f',
  name: 'Food',
  mealSlot: 'lunch',
  loggedHour: 12,
  timestamp: 1,
  servings: 1,
  grams: 100,
  servingLabel: '100g',
  calories: 0,
  proteinG: 0,
  carbsG: 0,
  fatG: 0,
  micronutrients: {},
  source: 'starter',
  ...over,
});
const day = (over: Partial<DailyLog>) => ({ meals: [], quickAdds: [], ...over });

describe('day layers', () => {
  it('stacks meals by hour, and carbs, fat then protein inside a meal', () => {
    const layers = buildStrataLayers(
      day({
        meals: [
          meal({ id: 'l', mealSlot: 'lunch', loggedHour: 13, calories: 400, proteinG: 100 }),
          meal({
            id: 'b',
            mealSlot: 'breakfast',
            loggedHour: 8,
            calories: 500,
            proteinG: 25,
            carbsG: 50,
            fatG: 20,
          }),
        ],
      })
    );
    expect(layers.map((l) => l.key)).toEqual([
      'breakfast-carbs',
      'breakfast-fat',
      'breakfast-protein',
      'lunch-protein',
    ]);
    expect(layers.at(-1)!.topKcal).toBeCloseTo(900);
  });

  it('always adds up to the logged calories, even when the macros do not', () => {
    const layers = buildStrataLayers(
      day({ meals: [meal({ calories: 300, proteinG: 10, carbsG: 10, fatG: 1 })] })
    );
    expect(layers.reduce((sum, l) => sum + l.kcal, 0)).toBeCloseTo(300);
  });

  it('shows calories without macros, lets a day estimate replace entries, and survives bad data', () => {
    const quick = {
      id: 'q',
      label: 'Snack',
      timestamp: 1,
      loggedHour: 15,
      calories: 200,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
    } satisfies QuickAddEntry;
    expect(buildStrataLayers(day({ quickAdds: [quick] }))).toEqual([
      { key: 'quick_add-calories', channel: 'calories', kcal: 200, topKcal: 200 },
    ]);
    expect(buildStrataLayers(day({ quickAdds: [quick], dayQuickEstimateKcal: 1800 }))).toEqual([
      { key: 'estimate-calories', channel: 'calories', kcal: 1800, topKcal: 1800 },
    ]);
    expect(buildStrataLayers(day({ meals: [meal({ calories: NaN, proteinG: -5 })] }))).toEqual([]);
    expect(buildStrataLayers(undefined)).toEqual([]);
  });
});

describe('AI errors shown to people', () => {
  it('never contain key names, model names or status codes', () => {
    // Every message the AI service can put on screen
    const service = fs.readFileSync(path.join(SRC, 'services/aiService.ts'), 'utf8');
    const messages = [
      ...service.matchAll(/(?:parseFailureMsg = |apiError:\s*)(['"])((?:(?!\1).)+)\1/g),
    ].map((m) => m[2]);
    expect(messages.length).toBeGreaterThan(15);
    messages.push(
      'Coach AI key failed (HTTP 503): gemini-flash-latest is overloaded.',
      'API key not valid. Please pass a valid API key.',
      'Quota exceeded for model gemini (429)',
      'Failed to fetch'
    );
    for (const message of messages) {
      const shown = friendlyAiError(message);
      expect(shown.length).toBeGreaterThan(10);
      expect(shown, message).not.toMatch(/\bkey\b|VITE_|gemini|\bmodel\b|JSON|HTTP|\b[45]\d\d\b/i);
    }
  });

  it('keeps the part that tells people what happened next', () => {
    expect(
      friendlyAiError(
        'Nutrition & Photo AI key returned incomplete JSON. Showing local estimate instead.'
      )
    ).toBe("The AI's answer couldn't be used. Showing local estimate instead.");
    expect(friendlyAiError('Add a photo first.')).toBe('Add a photo first.');
  });
});

describe('Coach reads the same day as the rest of the app', () => {
  it('uses the training-day target on a scheduled day before the workout is logged (LL-031)', () => {
    const userDoc = build14DayDemoSnapshot().userDoc!;
    const date = '2026-12-22'; // a Tuesday
    const doc = {
      ...userDoc,
      activePlan: { ...userDoc.activePlan, calorieCyclingEnabled: true },
      macroTargets: { ...userDoc.macroTargets, trainingDayCalories: 2900, restDayCalories: 2500 },
    };
    const on = (dayOfWeek: number) =>
      buildLiveAppTelemetry(
        {
          ...doc,
          activePlan: {
            ...doc.activePlan,
            splitDays: [{ ...doc.activePlan.splitDays[0], dayOfWeek }],
          },
        } as typeof doc,
        { selectedDate: date, dailyLogs: {}, biometrics: {}, workouts: {} } as never
      ).targetMacros.calories;
    const tuesday = getDayOfWeekIndex(date);
    expect(on(tuesday)).toBe(2900);
    expect(on((tuesday + 1) % 7)).toBe(2500);
  });
});

describe('Coach changes the day on screen, not just the base target (LL-032)', () => {
  const snap = build14DayDemoSnapshot();
  const plan = snap.userDoc!;
  const say = (text: string) =>
    executeOmniCoachCommand(text, plan, {
      dailyLogs: snap.dailyLogs,
      biometrics: snap.biometrics,
      workouts: snap.workouts,
    } as never).nextUserDoc!;

  it('moves training-day and rest-day targets when calories change', () => {
    const { trainingDayDeltaKcal, restDayDeltaKcal } = plan.activePlan;
    expect(plan.activePlan.calorieCyclingEnabled).toBe(true);
    const next = say('Set calories to 3100');
    expect(next.macroTargets.calories).toBe(3100);
    expect(getTargetMacrosForDate(next, true).calories).toBe(3100 + trainingDayDeltaKcal);
    expect(getTargetMacrosForDate(next, false).calories).toBe(3100 + restDayDeltaKcal);
    expect(getTargetMacrosForDate(next, true).carbsG).toBeGreaterThan(next.macroTargets.carbsG);
  });

  it('makes every day equal when cycling is turned off, and leaves targets alone otherwise', () => {
    const even = say('Turn off calorie cycling');
    expect(even.macroTargets.trainingDayCalories).toBe(plan.macroTargets.calories);
    expect(even.macroTargets.restDayCalories).toBe(plan.macroTargets.calories);
    expect(say('Set check-in day to Friday').macroTargets).toEqual(plan.macroTargets);
  });

  it('does the same when the AI switches cycling on', () => {
    useAppStore.getState().hydrateFullDemoWorkspace(snap);
    executeCoachActions([{ type: 'toggle_calorie_cycling', enabled: true, trainingDeltaKcal: 200, restDeltaKcal: 100 }]);
    const { macroTargets } = useAppStore.getState().userDoc!;
    expect(macroTargets.trainingDayCalories).toBe(macroTargets.calories + 200);
    expect(macroTargets.restDayCalories).toBe(macroTargets.calories - 100);
  });

  it('never takes a rest day below the safe minimum, even when none is saved', () => {
    const doc = structuredClone(plan);
    const floor = getCalorieSafetyFloor(doc.profile.sex, doc.activePlan.bmrKcal, doc.profile.age);
    delete doc.macroTargets.safetyFloorKcal;
    doc.macroTargets.calories = floor + 40;

    // Coach
    useAppStore.getState().hydrateFullDemoWorkspace({ ...snap, userDoc: structuredClone(doc) });
    executeCoachActions([{ type: 'toggle_calorie_cycling', enabled: true, trainingDeltaKcal: 200, restDeltaKcal: 300 }]);
    expect(useAppStore.getState().userDoc!.macroTargets.restDayCalories).toBe(floor);

    // The switch in Profile
    setCalorieCycling(doc, { trainingDeltaKcal: 150, restDeltaKcal: -150 });
    expect(doc.macroTargets.restDayCalories).toBe(floor);
    expect(doc.macroTargets.trainingDayCalories).toBe(floor + 190);
    setCalorieCycling(doc, null);
    expect(doc.activePlan).toMatchObject({ calorieCyclingEnabled: false, restDayDeltaKcal: 0 });
    expect(doc.macroTargets.restDayCalories).toBe(floor + 40);
  });
});

describe('Coach state', () => {
  beforeEach(() => {
    useAppStore.getState().hydrateFullDemoWorkspace(build14DayDemoSnapshot());
    useCoachStore.setState({ open: false, messages: [] });
  });

  it('opens and closes without touching the chat', () => {
    useCoachStore.getState().setMessages([{ id: 'a', role: 'user', text: 'Hi', timestamp: 1 }]);
    useCoachStore.getState().openCoach();
    expect(useCoachStore.getState().open).toBe(true);
    useCoachStore.getState().closeCoach();
    expect(useCoachStore.getState()).toMatchObject({ open: false });
    expect(useCoachStore.getState().messages).toHaveLength(1);
  });

  it('clears the chat when the account changes (LL-030)', () => {
    useCoachStore.getState().setMessages([{ id: 'a', role: 'user', text: 'Hi', timestamp: 1 }]);
    useCoachStore.getState().openCoach();
    useAppStore.getState().resetWorkspaceOnSignOut();
    expect(useCoachStore.getState()).toMatchObject({ open: false, messages: [] });
  });

  it('replaces a toast instead of stacking them', () => {
    useToastStore.getState().showToast('Oats logged');
    const first = useToastStore.getState().toast!.id;
    useToastStore.getState().showToast('Paneer logged');
    expect(useToastStore.getState().toast).toEqual({ id: first + 1, text: 'Paneer logged' });
    useToastStore.getState().clearToast();
    expect(useToastStore.getState().toast).toBeNull();
  });
});

describe('the pet is gone', () => {
  it('leaves no pet files, names or wording in anything people can see', () => {
    expect(fs.existsSync(path.join(SRC, 'components/buddy'))).toBe(false);
    const files = (fs.readdirSync(SRC, { recursive: true }) as string[]).filter(
      (f) => /\.(tsx?|css)$/.test(f) && !f.includes('__tests__')
    );
    for (const file of files) {
      const text = fs.readFileSync(path.join(SRC, file), 'utf8');
      expect(text, file).not.toMatch(/\b(Mochi|Sprout|Pip)\b|BuddyRoamer|PixelBuddy|mf-buddy/);
      // Text between JSX tags, and labels
      expect(text, file).not.toMatch(/>[^<>{}=;]*\bbuddy\b[^<>{}=;]*</i);
      expect(text, file).not.toMatch(/(aria-label|title|placeholder)="[^"]*buddy/i);
    }
  });
});
