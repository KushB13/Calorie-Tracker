import { describe, expect, it, vi } from 'vitest';
import {
  computeFoodNutritionFacts,
  computeFoodPlanScore,
  GEMINI_MODEL,
  GEMINI_MODEL_FALLBACKS,
  parseBuddyResponseText,
  sanitizeGeminiPayload,
} from '@/services/aiService';
import type { BuddyLiveSnapshot } from '@/lib/buddyEngine';

const sampleSnapshot: BuddyLiveSnapshot = {
  displayName: 'Kush B',
  calories: 1500,
  calorieTarget: 2300,
  proteinG: 110,
  proteinTarget: 170,
  carbsG: 160,
  carbsTarget: 230,
  fatG: 50,
  fatTarget: 70,
  remainingKcal: 800,
  remainingProteinG: 60,
  weeklyHardSets: 36,
  microCoveragePct: 74,
  lowestMicros: ['Vit D', 'Magnesium'],
  waterMl: 1200,
  steps: 7000,
  trendLabel: '170.0 lb',
  estimatedTDEE: 2550,
};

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

describe('Pixel Buddy Coach AI routing, parsing, dedupe, and 400 fallback', () => {
  it('parses structured JSON, truncated JSON, empty-reply actions, and plain-English replies cleanly', () => {
    const validWithActions = parseBuddyResponseText(
      JSON.stringify({
        reply: 'Updated your protein target to 180g!',
        actions: [{ type: 'set_protein', value: 180 }],
        destination: null,
        visualCard: null,
      })
    );
    expect(validWithActions).toEqual({
      reply: 'Updated your protein target to 180g!',
      actions: [{ type: 'set_protein', value: 180 }],
      destination: undefined,
      visualCard: undefined,
    });

    const withVisual = parseBuddyResponseText(
      JSON.stringify({
        reply: 'Here is how your macros look so far today.',
        actions: [],
        destination: null,
        visualCard: 'macros',
      })
    );
    expect(withVisual?.visualCard).toBe('macros');

    const truncated = parseBuddyResponseText(
      '{"reply":"I switched you to Upper/Lower!","actions":[{"type":"set_split","split":"upper_lower","days":4}],"destination":"fitness","visualCard":'
    );
    expect(truncated?.reply).toBe('I switched you to Upper/Lower!');
    expect(truncated?.actions).toEqual([{ type: 'set_split', split: 'upper_lower', days: 4 }]);
    expect(truncated?.destination).toBe('fitness');

    const emptyReplyWithAction = parseBuddyResponseText(
      JSON.stringify({
        reply: '',
        actions: [{ type: 'log_water_ml', value: 500 }],
      })
    );
    expect(emptyReplyWithAction?.reply).toBe("Done! I've updated your plan.");
    expect(emptyReplyWithAction?.actions).toHaveLength(1);

    const plainEnglish = parseBuddyResponseText(
      'Progressive overload means gradually increasing weight, reps, or total sets over time.'
    );
    expect(plainEnglish).toEqual({
      reply: 'Progressive overload means gradually increasing weight, reps, or total sets over time.',
      actions: [],
    });
  });

  it('routes askObsidianBuddy exclusively to VITE_GEMINI_CHAT_API_KEY and never VITE_GEMINI_INTELLIGENCE_API_KEY', async () => {
    const origFetch = globalThis.fetch;
    const seenUrls: string[] = [];

    try {
      vi.stubEnv('VITE_GEMINI_CHAT_API_KEY', 'TEST_COACH_CHAT_KEY_12345');
      vi.stubEnv('VITE_GEMINI_INTELLIGENCE_API_KEY', 'TEST_INTELLIGENCE_KEY_99999');
      vi.stubEnv('VITE_GEMINI_API_KEY', '');
      vi.resetModules();

      globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
        seenUrls.push(String(input));
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        reply: 'Hey! I updated your calories to 2250 kcal.',
                        actions: [{ type: 'set_calories', value: 2250 }],
                        destination: null,
                        visualCard: null,
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as unknown as typeof fetch;

      const freshAi = await import('@/services/aiService');
      const res = await freshAi.askObsidianBuddy({
        prompt: 'Set my calories to 2250',
        buddyName: 'Byte',
        buddyKind: 'Robot',
        buddyTagline: 'Precise, calm, loves clean telemetry.',
        telemetrySummary: 'Goal: fat_loss',
        liveSnapshot: sampleSnapshot,
      });

      expect(res.usedGemini).toBe(true);
      expect(res.reply).toBe('Hey! I updated your calories to 2250 kcal.');
      expect(res.actions).toEqual([{ type: 'set_calories', value: 2250 }]);
      expect(res.visualCard).toBeUndefined();
      expect(seenUrls.length).toBe(1);
      expect(seenUrls[0]).toContain('TEST_COACH_CHAT_KEY_12345');
      expect(seenUrls[0]).not.toContain('TEST_INTELLIGENCE_KEY_99999');
    } finally {
      globalThis.fetch = origFetch;
      vi.unstubAllEnvs();
    }
  });

  it('handles concurrent distinct buddy prompts without dedupe collisions and folds systemInstruction on HTTP 400', async () => {
    const origFetch = globalThis.fetch;
    const bodies: Record<string, unknown>[] = [];
    let callCount = 0;

    try {
      vi.stubEnv('VITE_GEMINI_CHAT_API_KEY', 'TEST_COACH_CHAT_KEY_ABCDE');
      vi.stubEnv('VITE_GEMINI_INTELLIGENCE_API_KEY', 'TEST_INTELLIGENCE_KEY_ZZZZZ');
      vi.resetModules();

      globalThis.fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        callCount++;
        const parsedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
        bodies.push(parsedBody);

        const contents = (parsedBody.contents || []) as { parts?: { text?: string }[] }[];
        const lastText = contents[contents.length - 1]?.parts?.[0]?.text || '';

        // Simulate HTTP 400 whenever top-level systemInstruction is present on the first prompt
        if (parsedBody.systemInstruction && (callCount === 1 || lastText.includes('First prompt'))) {
          return new Response(
            JSON.stringify({ error: { message: 'systemInstruction not supported' } }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          );
        }

        const reply = lastText.includes('First prompt')
          ? 'Reply one in English'
          : 'Reply two in English';

        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        reply,
                        actions: [],
                        destination: null,
                        visualCard: null,
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as unknown as typeof fetch;

      const freshAi = await import('@/services/aiService');
      const [r1, r2] = await Promise.all([
        freshAi.askObsidianBuddy({
          prompt: 'First prompt: explain progressive overload',
          buddyName: 'Byte',
          buddyKind: 'Robot',
          buddyTagline: 'Calm',
          telemetrySummary: 'Goal: maintain',
          liveSnapshot: sampleSnapshot,
        }),
        freshAi.askObsidianBuddy({
          prompt: 'Second prompt: high protein snack ideas',
          buddyName: 'Byte',
          buddyKind: 'Robot',
          buddyTagline: 'Calm',
          telemetrySummary: 'Goal: maintain',
          liveSnapshot: sampleSnapshot,
        }),
      ]);

      expect(r1.usedGemini).toBe(true);
      expect(r2.usedGemini).toBe(true);
      expect(r1.reply).not.toBe(r2.reply);
      expect(r1.reply).toBe('Reply one in English');
      expect(r2.reply).toBe('Reply two in English');

      // Verify HTTP 400 folded systemInstruction cleanly into contents on retry
      const foldedBody = bodies.find((b) => !b.systemInstruction);
      expect(foldedBody).toBeDefined();
      const firstUserText = (
        (foldedBody!.contents as { parts: { text: string }[] }[])[0].parts[0].text
      );
      expect(firstUserText).toContain('FULL LIVE READ/WRITE ACCESS');
    } finally {
      globalThis.fetch = origFetch;
      vi.unstubAllEnvs();
    }
  });
});
