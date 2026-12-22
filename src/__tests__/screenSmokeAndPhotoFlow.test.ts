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

import { build14DayDemoSnapshot } from '@/lib/demoSeeder';
import { useAppStore } from '@/store/useAppStore';
import { useBuddyStore } from '@/store/useBuddyStore';
import { analyzeFoodPhoto } from '@/services/aiService';
import { createMealEntryFromFood } from '@/services/foodService';
import { HubScreen } from '@/components/hub/HubScreen';
import { NutritionScreen } from '@/components/nutrition/NutritionScreen';
import { FoodLoggerSheet } from '@/components/nutrition/FoodLoggerSheet';
import { FitnessScreen } from '@/components/fitness/FitnessScreen';
import { StrategyScreen } from '@/components/strategy/StrategyScreen';
import { AnalyticsScreen } from '@/components/analytics/AnalyticsScreen';
import { ProfileLabScreen } from '@/components/profile/ProfileLabScreen';
import { BuddyRoamer } from '@/components/buddy/BuddyRoamer';
import { BuddyChatScreen } from '@/components/buddy/BuddyChatScreen';
import { BuddyPickerGrid } from '@/components/buddy/BuddyPickerGrid';
import { BUDDY_ORDER } from '@/components/buddy/buddySprites';

describe('Full App Screen Smoke & AI Photo Meal Logging Verification', () => {
  beforeEach(() => {
    const snap = build14DayDemoSnapshot();
    useAppStore.getState().hydrateFullDemoWorkspace(snap);
    useBuddyStore.setState({ species: 'byte', roamEnabled: true, announcement: null });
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
      ['BuddyRoamer', React.createElement(BuddyRoamer, { aboveSearchBar: true, onOpenBuddyChat: noop })],
      ['BuddyChatScreen', React.createElement(BuddyChatScreen, { onBack: noop, onNavigateDestination: noop })],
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
      if (name === 'BuddyChatScreen') {
        expect(html).toContain('Calories');
        expect(html).toContain('Protein');
        expect(html).toContain('Carbs');
      }
    }
  });

  it('renders all 5 pixel buddy avatars in both full and compact picker modes', () => {
    for (const species of BUDDY_ORDER) {
      const fullHtml = renderToStaticMarkup(
        React.createElement(BuddyPickerGrid, { selected: species, onSelect: () => {} })
      );
      const compactHtml = renderToStaticMarkup(
        React.createElement(BuddyPickerGrid, { selected: species, onSelect: () => {}, compact: true })
      );
      expect(fullHtml).toContain('Byte');
      expect(fullHtml).toContain('Mochi');
      expect(fullHtml).toContain('Sprout');
      expect(fullHtml).toContain('Nova');
      expect(fullHtml).toContain('Pip');
      expect(compactHtml).toContain('viewBox="0 0 16 16"');
    }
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
    expect(nutritionHtml).toContain('>Food Log</h1>');
    expect(hubHtml).toContain('>Dashboard</h1>');
  });
});
