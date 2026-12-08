import { describe, expect, it } from 'vitest';
import {
  computeFoodNutritionFacts,
  computeFoodPlanScore,
  GEMINI_MODEL,
  GEMINI_MODEL_FALLBACKS,
  sanitizeGeminiPayload,
} from '@/services/aiService';

describe('Gemini API payload sanitization & model fallback hardening', () => {
  it('excludes deprecated/404 model IDs from GEMINI_MODEL_FALLBACKS', () => {
    const deprecated = [
      'gemini-1.5-flash',
      'gemini-2.0-flash',
      'gemini-2.0-flash-lite',
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-3.5-flash',
    ];
    for (const bad of deprecated) {
      expect(GEMINI_MODEL_FALLBACKS).not.toContain(bad);
      expect(GEMINI_MODEL).not.toBe(bad);
    }
    expect(GEMINI_MODEL_FALLBACKS[0]).toBe(GEMINI_MODEL);
    expect(GEMINI_MODEL_FALLBACKS).toContain('gemini-3.5-flash-lite');
    expect(GEMINI_MODEL_FALLBACKS).toContain('gemini-3.1-flash-lite');
    expect(GEMINI_MODEL_FALLBACKS).toContain('gemini-3.6-flash');
  });

  it('strips leading model turns and merges consecutive same-role turns to prevent HTTP 400', () => {
    const raw = {
      contents: [
        { role: 'model', parts: [{ text: 'Welcome! I am Workout Coach.' }] },
        { role: 'user', parts: [{ text: 'First question' }] },
        { role: 'user', parts: [{ text: 'Follow-up before reply' }] },
        { role: 'model', parts: [{ text: 'Answer' }] },
        { role: 'model', parts: [{ text: '   ' }] },
        { role: 'user', parts: [{ text: 'Next turn' }] },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        maxOutputTokens: 400,
      },
    };

    const sanitized = sanitizeGeminiPayload(raw);
    const contents = sanitized.contents as { role: string; parts: { text?: string }[] }[];
    expect(contents[0].role).toBe('user');
    expect(contents.map((c) => c.role)).toEqual(['user', 'model', 'user']);
    expect(contents[0].parts).toHaveLength(2);
    expect((sanitized.generationConfig as { maxOutputTokens: number }).maxOutputTokens).toBe(2048);
  });

  it('normalizes legacy snake_case inline_data into camelCase inlineData and strips responseMimeType on retry', () => {
    const raw = {
      contents: [
        {
          role: 'user',
          parts: [
            { text: 'Analyze this meal' },
            { inline_data: { mime_type: 'image/jpeg', data: 'abc123base64' } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        maxOutputTokens: 1500,
      },
    };

    const sanitized = sanitizeGeminiPayload(raw, { stripResponseMimeType: true });
    const parts = (sanitized.contents as { parts: Record<string, unknown>[] }[])[0].parts;
    expect(parts[1]).toEqual({
      inlineData: { mimeType: 'image/jpeg', data: 'abc123base64' },
    });
    expect((sanitized.generationConfig as Record<string, unknown>).responseMimeType).toBeUndefined();
  });

  it('produces finite nutrition facts and food scores with zero NaN values', () => {
    const facts = computeFoodNutritionFacts([
      {
        grams: 150,
        food: {
          id: 'test_1',
          name: 'Paneer Bowl',
          source: 'ai_estimate',
          servingSizeG: 150,
          servingLabel: '150g',
          caloriesPer100g: 180,
          proteinPer100g: 18,
          carbsPer100g: 6,
          fatPer100g: 9,
          micronutrientsPer100g: { dietary_fiber: 2, calcium: 320 },
          dietaryTags: ['lacto_vegetarian'],
          containsMeatFishOrEggs: false,
        },
      },
    ]);
    const score = computeFoodPlanScore(facts, {
      goal: 'fat_loss',
      remainingCalories: 700,
      remainingProteinG: 50,
      remainingCarbsG: 60,
      remainingFatG: 20,
      strictNoMeatFishEggs: true,
    });
    expect(Number.isFinite(facts.calories)).toBe(true);
    expect(facts.calories).toBe(270);
    expect(score.score).toBeGreaterThanOrEqual(15);
    expect(score.score).toBeLessThanOrEqual(99);
    expect(Array.isArray(score.highlights)).toBe(true);
    expect(Array.isArray(score.watchouts)).toBe(true);
  });
});
