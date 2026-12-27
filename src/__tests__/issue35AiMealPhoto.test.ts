import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
import { rescaleMealEntry } from '@/lib/nutritionEngine';
import {
  analyzeFoodPhoto,
  buildFallbackMealTitleAndExplanation,
  computeFoodNutritionFacts,
  type ParsedMealItem,
} from '@/services/aiService';
import { useAppStore } from '@/store/useAppStore';
import { NutritionScreen } from '@/components/nutrition/NutritionScreen';
import { FoodLoggerSheet } from '@/components/nutrition/FoodLoggerSheet';
import { MealEditModal } from '@/components/nutrition/MealEditModal';
import {
  clampMealThumbnail,
  isMealThumbnailWithinBudget,
  mapPhotoItemsToMealEntries,
  MAX_MEAL_THUMBNAIL_BYTES,
  scaleParsedMealItems,
} from '@/utils/dataIntegrity';

const makeItem = (id: string, name: string, grams: number, kcalPer100 = 150): ParsedMealItem => ({
  grams,
  food: {
    id,
    name,
    source: 'ai_estimate',
    servingSizeG: grams,
    servingLabel: `${grams}g`,
    caloriesPer100g: kcalPer100,
    proteinPer100g: 15,
    carbsPer100g: 12,
    fatPer100g: 5,
    micronutrientsPer100g: {
      dietary_fiber: 2,
      ala_omega3: 0.2,
    },
    dietaryTags: ['lacto_vegetarian'],
    containsMeatFishOrEggs: false,
  },
});

const SAMPLE_SCORE = {
  score: 84,
  grade: 'Excellent Fit' as const,
  why: 'Strong protein density with balanced carbs for your plan.',
  highlights: ['High protein', 'Good fiber'],
  watchouts: [],
};

describe('Issue #35 AI Meal Photo redesign & state fixes', () => {
  beforeEach(() => {
    const snap = build14DaySampleWorkspace();
    loadSampleWorkspace(snap);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('builds cohesive fallback mealTitle and explanation for meal_photo and nutrition_label', () => {
    const one = [makeItem('i1', 'Greek Yogurt (Plain, 0%)', 170, 59)];
    const oneCopy = buildFallbackMealTitleAndExplanation(
      one,
      'nutrition_label',
      computeFoodNutritionFacts(one)
    );
    expect(oneCopy.mealTitle).toBe('Greek Yogurt');
    expect(oneCopy.explanation).toContain('170g');
    expect(oneCopy.explanation).toContain('Read nutrition values');

    const three = [
      makeItem('i1', 'Low-Fat Paneer', 140, 180),
      makeItem('i2', 'Basmati Rice, cooked', 180, 130),
      makeItem('i3', 'Steamed Broccoli', 120, 35),
    ];
    const threeCopy = buildFallbackMealTitleAndExplanation(
      three,
      'meal_photo',
      computeFoodNutritionFacts(three)
    );
    expect(threeCopy.mealTitle).toBe('Low-Fat Paneer, Basmati Rice & Steamed Broccoli');
    expect(threeCopy.explanation).toContain('Estimated 3 items');
    expect(threeCopy.explanation).toContain('440g');

    const emptyCopy = buildFallbackMealTitleAndExplanation(
      [],
      'meal_photo',
      computeFoodNutritionFacts([])
    );
    expect(emptyCopy.mealTitle).toBe('Scanned Meal');
  });

  it('returns mealTitle, explanation, and low confidence in offline analyzeFoodPhoto fallback', async () => {
    const result = await analyzeFoodPhoto(null, 'meal_photo', true, {
      existingCompressed: {
        dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
        base64Data: '/9j/4AAQSkZJRg==',
        width: 512,
        height: 384,
      },
    });
    expect(result.usedGemini).toBe(false);
    expect(result.mealTitle.length).toBeGreaterThan(3);
    expect(result.explanation.length).toBeGreaterThan(15);
    expect(result.aiConfidence).toBe('low');
    expect(result.items.length).toBeGreaterThan(0);
  });

  it('parses mealTitle, explanation, and confidence from mocked Gemini response (with fallback when omitted)', async () => {
    vi.resetModules();
    vi.doMock('@/lib/signedInUser', () => ({
      signedInUser: () => ({ getIdToken: async () => 'test-token' }),
    }));

    const mockFetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      mealTitle: 'Paneer & Basmati Power Bowl',
                      explanation: 'Detected grilled low-fat paneer over steamed basmati rice with broccoli.',
                      confidence: 'high',
                      items: [
                        {
                          name: 'Low-Fat Paneer',
                          grams: 150,
                          caloriesPer100g: 185,
                          proteinPer100g: 22,
                          carbsPer100g: 4,
                          fatPer100g: 9,
                          omega3GPer100g: 0.1,
                        },
                      ],
                      foodScore: SAMPLE_SCORE,
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', mockFetch);

    const freshAi = await import('@/services/aiService');
    const parsed = await freshAi.analyzeFoodPhoto(null, 'meal_photo', true, {
      existingCompressed: {
        dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
        base64Data: '/9j/4AAQSkZJRg==',
        width: 800,
        height: 600,
      },
    });
    expect(parsed.usedGemini).toBe(true);
    expect(JSON.parse(mockFetch.mock.calls[0][1].body).channel).toBe('nutrition');
    expect(parsed.mealTitle).toBe('Paneer & Basmati Power Bowl');
    expect(parsed.explanation).toBe(
      'Detected grilled low-fat paneer over steamed basmati rice with broccoli.'
    );
    expect(parsed.aiConfidence).toBe('high');
    expect(parsed.items[0].food.micronutrientsPer100g.ala_omega3).toBe(0.1);
  });

  it('enforces meal thumbnail budget and rejects oversized or invalid URLs', () => {
    const validThumb = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    expect(isMealThumbnailWithinBudget(validThumb)).toBe(true);
    expect(clampMealThumbnail(validThumb)).toBe(validThumb);

    expect(isMealThumbnailWithinBudget('https://example.com/photo.jpg')).toBe(false);
    expect(clampMealThumbnail('data:image/jpeg;base64,' + 'A'.repeat(MAX_MEAL_THUMBNAIL_BYTES))).toBeUndefined();
  });

  it('scales parsed meal items without mutating per-100g densities', () => {
    const base = [makeItem('i1', 'Paneer', 100, 200)];
    const half = scaleParsedMealItems(base, 0.5);
    const double = scaleParsedMealItems(base, 2);

    expect(half[0].grams).toBe(50);
    expect(half[0].food.caloriesPer100g).toBe(200);
    expect(double[0].grams).toBe(200);
    expect(double[0].food.caloriesPer100g).toBe(200);
    expect(computeFoodNutritionFacts(double).calories).toBe(400);
    // Original unchanged
    expect(base[0].grams).toBe(100);
  });

  it('maps AI photo items to MealEntry preserving metadata and attaching thumbnail only once', () => {
    const thumb = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const items = [makeItem('p1', 'Paneer', 100, 180), makeItem('p2', 'Rice', 150, 130)];
    const entries = mapPhotoItemsToMealEntries({
      items,
      mealSlot: 'lunch',
      loggedHour: 13,
      mealGroupTitle: 'Paneer Rice Bowl',
      aiExplanation: 'Visual estimate of grilled paneer with basmati rice.',
      foodScore: SAMPLE_SCORE,
      photoThumbnailUrl: thumb,
      aiConfidence: 'medium',
      portionMultiplier: 1.5,
    });

    expect(entries).toHaveLength(2);
    expect(entries[0].grams).toBe(150);
    expect(entries[0].mealGroupTitle).toBe('Paneer Rice Bowl');
    expect(entries[0].aiExplanation).toBe('Visual estimate of grilled paneer with basmati rice.');
    expect(entries[0].foodScore).toEqual(SAMPLE_SCORE);
    expect(entries[0].photoThumbnailUrl).toBe(thumb);
    expect(entries[0].aiConfidence).toBe('medium');

    // Second item shares metadata but omits duplicated thumbnail payload
    expect(entries[1].grams).toBe(225);
    expect(entries[1].mealGroupTitle).toBe('Paneer Rice Bowl');
    expect(entries[1].photoThumbnailUrl).toBeUndefined();

    // Rescaling in MealEditModal preserves AI photo metadata
    const edited = rescaleMealEntry(entries[0], {
      grams: 200,
      mealSlot: 'dinner',
      loggedHour: 19,
    });
    expect(edited.mealGroupTitle).toBe('Paneer Rice Bowl');
    expect(edited.aiExplanation).toBe('Visual estimate of grilled paneer with basmati rice.');
    expect(edited.foodScore).toEqual(SAMPLE_SCORE);
    expect(edited.photoThumbnailUrl).toBe(thumb);
  });

  it('renders cohesive AI Photo Meal card in NutritionScreen and the photo details in MealEditModal', () => {
    const selectedDate = useAppStore.getState().selectedDate;
    const thumb = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const entries = mapPhotoItemsToMealEntries({
      items: [makeItem('p1', 'Paneer Tikka', 120, 190), makeItem('p2', 'Basmati Rice', 150, 130)],
      mealSlot: 'dinner',
      loggedHour: 19,
      mealGroupTitle: 'Paneer & Basmati Power Bowl',
      aiExplanation: 'Estimated portions from dinner photo.',
      foodScore: SAMPLE_SCORE,
      photoThumbnailUrl: thumb,
    });
    entries.forEach((e) => useAppStore.getState().addMealEntry(selectedDate, e));

    const nutritionHtml = renderToStaticMarkup(React.createElement(NutritionScreen, {}));
    expect(nutritionHtml).toContain('Paneer &amp; Basmati Power Bowl');
    expect(nutritionHtml).toContain('Estimated portions from dinner photo.');
    expect(nutritionHtml).toContain('food score 84');
    expect(nutritionHtml).toContain('Edit Paneer Tikka');
    expect(nutritionHtml).toContain('Edit Basmati Rice');

    const editWithAiHtml = renderToStaticMarkup(
      React.createElement(MealEditModal, {
        meal: entries[0],
        onSave: () => {},
        onDelete: () => {},
        onClose: () => {},
      })
    );
    expect(editWithAiHtml).toContain('What the photo showed');
    expect(editWithAiHtml).toContain('84 of 100');

    const editPlainHtml = renderToStaticMarkup(
      React.createElement(MealEditModal, {
        meal: {
          ...entries[1],
          mealGroupTitle: undefined,
          aiExplanation: undefined,
          foodScore: undefined,
          photoThumbnailUrl: undefined,
        },
        onSave: () => {},
        onDelete: () => {},
        onClose: () => {},
      })
    );
    expect(editPlainHtml).not.toContain('What the photo showed');
  });

  it('keeps Photo tab accessibility, mode init, and code invariants intact', () => {
    const labelSheetHtml = renderToStaticMarkup(
      React.createElement(FoodLoggerSheet, {
        open: true,
        initialTab: 'ai_photo',
        initialPhotoMode: 'nutrition_label',
        onClose: () => {},
      })
    );
    expect(labelSheetHtml).toMatch(/aria-pressed="true"[^>]*>A label</);
    expect(labelSheetHtml).toMatch(/aria-pressed="false"[^>]*>A meal</);
    expect(labelSheetHtml).toContain('sr-only');
    expect(labelSheetHtml).not.toContain('🥣');

    const appSrc = readFileSync(resolve('src/App.tsx'), 'utf8');
    const aiServiceSrc = readFileSync(resolve('src/services/aiService.ts'), 'utf8');
    const sheetSrc = readFileSync(resolve('src/components/nutrition/FoodLoggerSheet.tsx'), 'utf8');

    expect(appSrc).toContain("openLogger(loggerTab, action === 'label_scan' ? 'nutrition_label' : 'meal_photo')");
    expect(aiServiceSrc).not.toContain('// White fill');
    expect(sheetSrc).toContain('object-contain');
    expect(sheetSrc).not.toContain('Log ${photoItems.length} Photo');
  });
});
