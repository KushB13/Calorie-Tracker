import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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

import { build14DaySampleWorkspace, loadSampleWorkspace } from './fixtures/sampleWorkspace';
import { parseLocalDateKey } from '@/utils/date';
import { useAppStore } from '@/store/useAppStore';
import { useCoachStore } from '@/store/useCoachStore';
import { analyzeFoodPhoto } from '@/services/aiService';
import { createMealEntryFromFood } from '@/services/foodService';
import { HubScreen } from '@/components/hub/HubScreen';
import { NutritionScreen } from '@/components/nutrition/NutritionScreen';
import { FoodLoggerSheet } from '@/components/nutrition/FoodLoggerSheet';
import { FitnessScreen } from '@/components/fitness/FitnessScreen';
import { StrategyScreen } from '@/components/strategy/StrategyScreen';
import { AnalyticsScreen } from '@/components/analytics/AnalyticsScreen';
import { ProfileLabScreen } from '@/components/profile/ProfileLabScreen';
import { CoachPanel } from '@/components/coach/CoachSheet';

describe('Full App Screen Smoke & AI Photo Meal Logging Verification', () => {
  beforeEach(() => {
    const snap = build14DaySampleWorkspace();
    loadSampleWorkspace(snap);
    useCoachStore.setState({ open: false, messages: [] });
  });

  it('renders every primary screen cleanly without throwing', () => {
    const noop = () => {};
    const screens = [
      ['HubScreen', React.createElement(HubScreen, { onQuickAction: noop, onOpenAnalytics: noop, onOpenProfile: noop })],
      ['NutritionScreen', React.createElement(NutritionScreen, {})],
      ['FoodLoggerSheet (closed)', React.createElement(FoodLoggerSheet, { open: false, initialTab: 'ai_photo', onClose: noop })],
      ['FoodLoggerSheet (open ai_photo)', React.createElement(FoodLoggerSheet, { open: true, initialTab: 'ai_photo', onClose: noop })],
      ['FoodLoggerSheet (open search)', React.createElement(FoodLoggerSheet, { open: true, initialTab: 'search', onClose: noop })],
      ['FitnessScreen', React.createElement(FitnessScreen, {})],
      ['StrategyScreen', React.createElement(StrategyScreen, { onOpenProfile: noop, onOpenAnalytics: noop })],
      ['AnalyticsScreen', React.createElement(AnalyticsScreen, { onBack: noop })],
      ['ProfileLabScreen', React.createElement(ProfileLabScreen, { onBack: noop, onRerunOnboarding: noop, onOpenWeighIn: noop })],
      ['Coach', React.createElement(CoachPanel, { open: true, onNavigate: noop })],
    ] as const;

    for (const [name, element] of screens) {
      const html = renderToStaticMarkup(element);
      if (name !== 'FoodLoggerSheet (closed)') {
        expect(html.length, `${name} rendered empty`).toBeGreaterThan(100);
        expect(html, `${name} should not contain Cloud Synced badge`).not.toContain('Cloud Synced');
        expect(html, `${name} should not contain Private Cloud Sync badge`).not.toContain('Private Cloud Sync');
        expect(html, `${name} should not contain Live Partner badge`).not.toContain('Live Partner');
        expect(html, `${name} should not contain Offline Mode badge`).not.toContain('Offline Mode');
      } else {
        expect(html).toBe('');
      }
      expect(html, `${name} should not contain the removed pet`).not.toMatch(
        /buddy|roam|\b(Byte|Mochi|Sprout|Nova|Pip)\b/i
      );
      if (['HubScreen', 'NutritionScreen', 'FitnessScreen', 'StrategyScreen'].includes(name)) {
        expect(html.match(/aria-label="Coach"/g), `${name} needs one Coach button`).toHaveLength(1);
      }
      if (name === 'Coach') {
        expect(html).toContain('role="dialog"');
        expect(html).toMatch(/calories (left|above target)/);
        expect(html).toContain('What should I eat next?');
      }
    }
  });

  it('shows Coach messages, changes and undone changes without any technical detail', () => {
    const change = { label: 'Protein', before: '150g', after: '165g' };
    const undoSnapshot = { dateKey: '2026-12-22', userDoc: useAppStore.getState().userDoc! } as never;
    useCoachStore.setState({
      messages: [
        { id: 'u', role: 'user', text: 'Set protein to 165g', timestamp: 1 },
        {
          id: 'c',
          role: 'coach',
          text: 'Done.',
          changes: [change],
          undoSnapshot,
          apiError: 'Coach AI key is not configured (missing VITE_GEMINI_CHAT_API_KEY).',
          retryPrompt: 'Set protein to 165g',
          timestamp: 2,
        },
      ],
    });
    const render = () =>
      renderToStaticMarkup(React.createElement(CoachPanel, { open: true, onNavigate: () => {} }));

    const applied = render();
    expect(applied).toContain('Set protein to 165g');
    expect(applied).toContain('was 150g');
    expect(applied).toContain('>Undo</button>');
    expect(applied).not.toMatch(/VITE_|GEMINI|API key|AI key|HTTP \d|not configured/i);

    useCoachStore.setState((s) => ({
      messages: s.messages.map((m) => (m.id === 'c' ? { ...m, undone: true } : m)),
    }));
    const undone = render();
    expect(undone).toContain('Change undone');
    expect(undone).not.toContain('>Undo</button>');
  });

  it('analyzes a meal photo payload and commits scanned items cleanly into dailyLogs with zero NaN', async () => {
    const selectedDate = useAppStore.getState().selectedDate;
    const beforeMealsCount = useAppStore.getState().dailyLogs[selectedDate]?.meals.length || 0;

    const result = await analyzeFoodPhoto(null, 'meal_photo', true, {
      existingCompressed: {
        dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
        base64Data: '/9j/4AAQSkZJRg==',
        width: 512,
        height: 512,
      },
      planContext: {
        goal: 'fat_loss',
        remainingCalories: 900,
        remainingProteinG: 60,
        remainingCarbsG: 90,
        remainingFatG: 30,
        strictNoMeatFishEggs: true,
        allergies: [],
      },
    });

    expect(result.items.length).toBeGreaterThan(0);
    expect(Number.isFinite(result.nutritionFacts.calories)).toBe(true);
    expect(Number.isFinite(result.foodScore.score)).toBe(true);
    expect(result.foodScore.why.length).toBeGreaterThan(10);

    for (const item of result.items) {
      useAppStore.getState().addMealEntry(
        selectedDate,
        createMealEntryFromFood({
          food: item.food,
          grams: item.grams,
          mealSlot: 'lunch',
          loggedHour: 13,
        })
      );
    }

    const afterLog = useAppStore.getState().dailyLogs[selectedDate];
    expect(afterLog.meals.length).toBe(beforeMealsCount + result.items.length);
    expect(Number.isFinite(afterLog.dailyTotals.calories)).toBe(true);
    expect(afterLog.dailyTotals.calories).toBeGreaterThan(0);

    // Re-render NutritionScreen & HubScreen after logging photo meal to confirm zero post-log crash
    const nutritionHtml = renderToStaticMarkup(React.createElement(NutritionScreen, {}));
    const hubHtml = renderToStaticMarkup(
      React.createElement(HubScreen, {
        onQuickAction: () => {},
        onOpenAnalytics: () => {},
        onOpenProfile: () => {},
      })
    );
    expect(nutritionHtml).toContain('>Food</h1>');
    const weekday = parseLocalDateKey(selectedDate).toLocaleDateString('en-US', { weekday: 'long' });
    expect(hubHtml).toContain(`>${weekday}</h1>`);
  });
});
