import type { FoodItem, MealEntry, RecipeIngredient } from '@/types';
import {
  STARTER_FOODS,
  STARTER_FOOD_BY_ID,
  violatesLactoVegetarianConstraint,
} from '@/data/starterFoods';
import { createMealEntryFromFood } from '@/services/foodService';

const GEMINI_API_KEY = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();

export const GEMINI_MODEL =
  (import.meta.env.VITE_GEMINI_MODEL as string | undefined)?.trim() || 'gemini-3.5-flash-lite';

export const isGeminiConfigured = Boolean(GEMINI_API_KEY && GEMINI_API_KEY.length > 10);

const GEMINI_MODEL_FALLBACKS = Array.from(
  new Set([GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'])
);

type GeminiHost = 'studio' | 'vertex';
let cachedWorkingHost: GeminiHost | null = null;
let cachedWorkingModel: string | null = null;

function buildGeminiUrl(host: GeminiHost, model: string, apiKey: string): string {
  const key = encodeURIComponent(apiKey);
  if (host === 'vertex') {
    return `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent?key=${key}`;
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
}

async function callGeminiGenerateContent(
  payload: Record<string, unknown>,
  timeoutMs = 12000
): Promise<string | null> {
  if (!isGeminiConfigured || !GEMINI_API_KEY) return null;

  const hosts: GeminiHost[] = cachedWorkingHost
    ? [cachedWorkingHost, cachedWorkingHost === 'studio' ? 'vertex' : 'studio']
    : ['studio', 'vertex'];

  const models = cachedWorkingModel
    ? [cachedWorkingModel, ...GEMINI_MODEL_FALLBACKS.filter((m) => m !== cachedWorkingModel)]
    : GEMINI_MODEL_FALLBACKS;

  for (const host of hosts) {
    let authRejected = false;
    for (const model of models) {
      try {
        const res = await fetch(buildGeminiUrl(host, model, GEMINI_API_KEY), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          const json = (await res.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          const text = json.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || '')
            .join('')
            .trim();
          if (text) {
            cachedWorkingHost = host;
            cachedWorkingModel = model;
            return text;
          }
        } else if (res.status === 401 || res.status === 403) {
          authRejected = true;
          break;
        }
      } catch {
        // Try next fallback model/host cleanly
      }
    }
    if (!authRejected && cachedWorkingHost === host) break;
  }
  return null;
}

/**
 * Compresses any uploaded meal photo or nutrition label image client-side
 * to a max-1024px JPEG data URL for fast, bandwidth-friendly multimodal inference.
 */
export async function compressImageToJpeg1024(file: File): Promise<{
  base64Data: string;
  dataUrl: string;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const maxDim = 1024;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height / width) * maxDim);
            width = maxDim;
          } else {
            width = Math.round((width / height) * maxDim);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        const base64Data = dataUrl.split(',')[1] || '';
        resolve({ base64Data, dataUrl, width, height });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Deterministic local natural-language meal parser enforcing lacto-vegetarian guardrails
 * (dairy allowed; zero meat, fish, or eggs — automatically substitutes tofu/paneer if requested
 * under strict lacto-veg mode, with transparent user notice).
 */
export interface ParsedMealItem {
  food: FoodItem;
  grams: number;
  note?: string;
}

const KEYWORD_TO_STARTER: { pattern: RegExp; foodId: string; defaultGrams: number }[] = [
  { pattern: /\b(greek yogurt|yogurt)\b/i, foodId: 'starter_greek_yogurt_0', defaultGrams: 170 },
  { pattern: /\b(low[- ]?fat paneer|skim paneer)\b/i, foodId: 'starter_lowfat_paneer', defaultGrams: 120 },
  { pattern: /\b(paneer)\b/i, foodId: 'starter_paneer', defaultGrams: 100 },
  { pattern: /\b(cottage cheese)\b/i, foodId: 'starter_cottage_cheese_2', defaultGrams: 150 },
  { pattern: /\b(skyr)\b/i, foodId: 'starter_skyr', defaultGrams: 170 },
  { pattern: /\b(fairlife|ultra[- ]?filtered milk)\b/i, foodId: 'starter_fairlife_milk', defaultGrams: 240 },
  { pattern: /\b(soy milk)\b/i, foodId: 'starter_soy_milk', defaultGrams: 240 },
  { pattern: /\b(milk)\b/i, foodId: 'starter_milk_2pct', defaultGrams: 240 },
  { pattern: /\b(whey|protein shake|protein scoop)\b/i, foodId: 'starter_whey_isolate', defaultGrams: 32 },
  { pattern: /\b(casein)\b/i, foodId: 'starter_casein_protein', defaultGrams: 34 },
  { pattern: /\b(tofu)\b/i, foodId: 'starter_tofu_extra_firm', defaultGrams: 140 },
  { pattern: /\b(tempeh)\b/i, foodId: 'starter_tempeh', defaultGrams: 100 },
  { pattern: /\b(edamame)\b/i, foodId: 'starter_edamame', defaultGrams: 155 },
  { pattern: /\b(seitan)\b/i, foodId: 'starter_seitan', defaultGrams: 100 },
  { pattern: /\b(dal|lentil|lentils|masoor)\b/i, foodId: 'starter_red_lentils', defaultGrams: 200 },
  { pattern: /\b(moong)\b/i, foodId: 'starter_moong_dal', defaultGrams: 200 },
  { pattern: /\b(chickpea pasta)\b/i, foodId: 'starter_chickpea_pasta', defaultGrams: 160 },
  { pattern: /\b(chickpea|chana|garbanzo)\b/i, foodId: 'starter_chickpeas', defaultGrams: 164 },
  { pattern: /\b(black bean|beans)\b/i, foodId: 'starter_black_beans', defaultGrams: 172 },
  { pattern: /\b(rajma|kidney bean)\b/i, foodId: 'starter_kidney_beans', defaultGrams: 177 },
  { pattern: /\b(hummus)\b/i, foodId: 'starter_hummus', defaultGrams: 60 },
  { pattern: /\b(oat|oats|oatmeal)\b/i, foodId: 'starter_rolled_oats', defaultGrams: 80 },
  { pattern: /\b(quinoa)\b/i, foodId: 'starter_quinoa', defaultGrams: 185 },
  { pattern: /\b(brown rice)\b/i, foodId: 'starter_brown_rice', defaultGrams: 195 },
  { pattern: /\b(rice|basmati)\b/i, foodId: 'starter_basmati_rice', defaultGrams: 180 },
  { pattern: /\b(roti|chapati)\b/i, foodId: 'starter_whole_wheat_roti', defaultGrams: 60 },
  { pattern: /\b(sourdough|bread|toast)\b/i, foodId: 'starter_sourdough_bread', defaultGrams: 50 },
  { pattern: /\b(sweet potato)\b/i, foodId: 'starter_sweet_potato', defaultGrams: 180 },
  { pattern: /\b(potato)\b/i, foodId: 'starter_russet_potato', defaultGrams: 173 },
  { pattern: /\b(banana)\b/i, foodId: 'starter_banana', defaultGrams: 118 },
  { pattern: /\b(blueberr|berries)\b/i, foodId: 'starter_blueberries', defaultGrams: 140 },
  { pattern: /\b(strawberr)\b/i, foodId: 'starter_strawberries', defaultGrams: 150 },
  { pattern: /\b(apple)\b/i, foodId: 'starter_apple', defaultGrams: 182 },
  { pattern: /\b(avocado)\b/i, foodId: 'starter_avocado', defaultGrams: 100 },
  { pattern: /\b(spinach|palak)\b/i, foodId: 'starter_spinach', defaultGrams: 60 },
  { pattern: /\b(broccoli)\b/i, foodId: 'starter_broccoli', defaultGrams: 150 },
  { pattern: /\b(kale)\b/i, foodId: 'starter_kale', defaultGrams: 67 },
  { pattern: /\b(almond)\b/i, foodId: 'starter_almonds', defaultGrams: 28 },
  { pattern: /\b(walnut)\b/i, foodId: 'starter_walnuts', defaultGrams: 28 },
  { pattern: /\b(chia)\b/i, foodId: 'starter_chia_seeds', defaultGrams: 20 },
  { pattern: /\b(flax)\b/i, foodId: 'starter_ground_flaxseed', defaultGrams: 14 },
  { pattern: /\b(peanut butter|pb)\b/i, foodId: 'starter_peanut_butter', defaultGrams: 32 },
  { pattern: /\b(olive oil)\b/i, foodId: 'starter_olive_oil', defaultGrams: 14 },
  { pattern: /\b(ghee)\b/i, foodId: 'starter_ghee', defaultGrams: 14 },
  { pattern: /\b(mozzarella|cheese)\b/i, foodId: 'starter_mozzarella_part_skim', defaultGrams: 40 },
  { pattern: /\b(coffee|espresso)\b/i, foodId: 'starter_espresso', defaultGrams: 240 },
  { pattern: /\b(nutritional yeast)\b/i, foodId: 'starter_nutritional_yeast', defaultGrams: 15 },
];

function parseQuantityGrams(segment: string, defaultGrams: number): number {
  const gMatch = segment.match(/(\d+(?:\.\d+)?)\s*(?:g|grams?)\b/i);
  if (gMatch) return Math.max(5, Math.round(parseFloat(gMatch[1])));

  const ozMatch = segment.match(/(\d+(?:\.\d+)?)\s*(?:oz|ounces?)\b/i);
  if (ozMatch) return Math.max(5, Math.round(parseFloat(ozMatch[1]) * 28.35));

  const cupMatch = segment.match(/(\d+(?:\.\d+)?)\s*(?:cups?)\b/i);
  if (cupMatch) return Math.max(10, Math.round(parseFloat(cupMatch[1]) * defaultGrams));

  const countMatch = segment.match(/\b(\d+(?:\.\d+)?)\s*(?:scoops?|slices?|rotis?|tbsp|bananas?|apples?)\b/i);
  if (countMatch) return Math.max(10, Math.round(parseFloat(countMatch[1]) * defaultGrams));

  const leadingNum = segment.trim().match(/^(\d+(?:\.\d+)?)\b/);
  if (leadingNum) {
    const n = parseFloat(leadingNum[1]);
    if (n > 0 && n <= 6) return Math.round(n * defaultGrams);
  }
  return defaultGrams;
}

export async function parseNaturalLanguageMeal(
  text: string,
  strictNoMeatFishEggs = true
): Promise<{ items: ParsedMealItem[]; guardrailNotice?: string; usedGemini: boolean }> {
  const guardrailHit = strictNoMeatFishEggs && violatesLactoVegetarianConstraint(text);

  // Live Gemini API call when configured
  if (isGeminiConfigured) {
    try {
      const systemNote = strictNoMeatFishEggs
        ? 'Strictly enforce a lacto-vegetarian diet: dairy is allowed, NEVER output meat, poultry, fish/seafood, or eggs. If mentioned, substitute with paneer, tofu, or Greek yogurt and explain in note.'
        : 'Parse accurately.';
      const rawText = await callGeminiGenerateContent(
        {
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `${systemNote}\nParse this meal into JSON array [{"name": string, "grams": number, "caloriesPer100g": number, "proteinPer100g": number, "carbsPer100g": number, "fatPer100g": number}]. Return ONLY valid JSON.\nMeal: "${text}"`,
                },
              ],
            },
          ],
        },
        10000
      );
      if (rawText) {
        const cleaned = rawText.replace(/```json|```/g, '').trim();
        const arr = JSON.parse(cleaned) as {
          name: string;
          grams: number;
          caloriesPer100g: number;
          proteinPer100g: number;
          carbsPer100g: number;
          fatPer100g: number;
        }[];
        if (Array.isArray(arr) && arr.length > 0) {
          const items: ParsedMealItem[] = arr
            .filter((x) => !(strictNoMeatFishEggs && violatesLactoVegetarianConstraint(x.name)))
            .map((x, idx) => ({
              grams: Math.max(10, Math.round(x.grams || 100)),
              food: {
                id: `ai_nlp_${Date.now()}_${idx}`,
                name: x.name,
                source: 'ai_estimate',
                servingSizeG: Math.round(x.grams || 100),
                servingLabel: `${Math.round(x.grams || 100)}g`,
                caloriesPer100g: Math.round(x.caloriesPer100g || 150),
                proteinPer100g: Math.round((x.proteinPer100g || 8) * 10) / 10,
                carbsPer100g: Math.round((x.carbsPer100g || 15) * 10) / 10,
                fatPer100g: Math.round((x.fatPer100g || 5) * 10) / 10,
                micronutrientsPer100g: {},
                dietaryTags: ['lacto_vegetarian'],
                containsMeatFishOrEggs: false,
              },
            }));
          if (items.length > 0) {
            return {
              items,
              guardrailNotice: guardrailHit
                ? 'Lacto-vegetarian guardrail applied (no meat, fish, or eggs; dairy allowed).'
                : undefined,
              usedGemini: true,
            };
          }
        }
      }
    } catch {
      // Fall through cleanly to deterministic local parser
    }
  }

  // Deterministic Local Fallback Parser (rich 84-micronutrient starter foods!)
  const segments = text
    .split(/,|\band\b|\bwith\b|\n|\+/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const items: ParsedMealItem[] = [];
  const usedIds = new Set<string>();

  for (const seg of segments) {
    if (strictNoMeatFishEggs && violatesLactoVegetarianConstraint(seg)) {
      // Suggest clean lacto-vegetarian protein swap (paneer or extra-firm tofu)
      const swapFood = STARTER_FOOD_BY_ID.starter_lowfat_paneer;
      if (!usedIds.has(swapFood.id)) {
        usedIds.add(swapFood.id);
        items.push({
          food: swapFood,
          grams: parseQuantityGrams(seg, 120),
          note: 'Substituted per lacto-vegetarian guardrail (no meat, fish, or eggs)',
        });
      }
      continue;
    }

    for (const rule of KEYWORD_TO_STARTER) {
      if (rule.pattern.test(seg)) {
        const food = STARTER_FOOD_BY_ID[rule.foodId];
        if (food && !usedIds.has(food.id)) {
          usedIds.add(food.id);
          items.push({
            food,
            grams: parseQuantityGrams(seg, rule.defaultGrams),
          });
        }
        break;
      }
    }
  }

  // If no exact keyword matched, return a sensible balanced lacto-veg bowl estimate
  if (items.length === 0 && text.trim().length > 0) {
    items.push({
      food: STARTER_FOOD_BY_ID.starter_greek_yogurt_0,
      grams: 170,
      note: 'Local fallback match — adjust grams or pick an exact food',
    });
    items.push({
      food: STARTER_FOOD_BY_ID.starter_rolled_oats,
      grams: 60,
    });
  }

  return {
    items,
    guardrailNotice: guardrailHit
      ? 'Lacto-vegetarian guardrail active: meat, fish, and egg items were substituted with dairy/plant protein.'
      : undefined,
    usedGemini: false,
  };
}

/**
 * Analyzes a meal photo or nutrition label (1024px JPEG compressed client-side)
 * via Gemini multimodal API or deterministic local lacto-vegetarian fallback.
 */
export async function analyzeFoodPhoto(
  file: File,
  mode: 'meal_photo' | 'nutrition_label',
  strictNoMeatFishEggs = true
): Promise<{
  previewUrl: string;
  items: ParsedMealItem[];
  summary: string;
  usedGemini: boolean;
}> {
  const compressed = await compressImageToJpeg1024(file);

  if (isGeminiConfigured) {
    try {
      const prompt =
        mode === 'nutrition_label'
          ? 'Read this Nutrition Facts label and return ONLY JSON array [{"name": string, "grams": number, "caloriesPer100g": number, "proteinPer100g": number, "carbsPer100g": number, "fatPer100g": number}].'
          : `${
              strictNoMeatFishEggs
                ? 'Assume lacto-vegetarian ingredients only (dairy allowed; no meat, fish, or eggs).'
                : ''
            } Estimate the meal components in this photo and return ONLY JSON array [{"name": string, "grams": number, "caloriesPer100g": number, "proteinPer100g": number, "carbsPer100g": number, "fatPer100g": number}].`;

      const rawText = await callGeminiGenerateContent(
        {
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt },
                { inline_data: { mime_type: 'image/jpeg', data: compressed.base64Data } },
              ],
            },
          ],
        },
        14000
      );

      if (rawText) {
        const raw = rawText.replace(/```json|```/g, '').trim();
        const arr = JSON.parse(raw) as {
          name: string;
          grams: number;
          caloriesPer100g: number;
          proteinPer100g: number;
          carbsPer100g: number;
          fatPer100g: number;
        }[];
        if (Array.isArray(arr) && arr.length > 0) {
          const items: ParsedMealItem[] = arr
            .filter((x) => !(strictNoMeatFishEggs && violatesLactoVegetarianConstraint(x.name)))
            .map((x, idx) => ({
              grams: Math.max(10, Math.round(x.grams || 100)),
              food: {
                id: `ai_img_${Date.now()}_${idx}`,
                name: x.name,
                source: 'ai_estimate',
                servingSizeG: Math.round(x.grams || 100),
                servingLabel: `${Math.round(x.grams || 100)}g`,
                caloriesPer100g: Math.round(x.caloriesPer100g || 140),
                proteinPer100g: Math.round((x.proteinPer100g || 8) * 10) / 10,
                carbsPer100g: Math.round((x.carbsPer100g || 16) * 10) / 10,
                fatPer100g: Math.round((x.fatPer100g || 5) * 10) / 10,
                micronutrientsPer100g: {},
                dietaryTags: ['lacto_vegetarian'],
                containsMeatFishOrEggs: false,
              },
            }));
          if (items.length > 0) {
            return {
              previewUrl: compressed.dataUrl,
              items,
              summary: `Gemini Vision analyzed ${compressed.width}×${compressed.height}px JPEG (${items.length} item${items.length > 1 ? 's' : ''}).`,
              usedGemini: true,
            };
          }
        }
      }
    } catch {
      // Fallback cleanly
    }
  }

  // Deterministic Local Fallback (compressed 1024px JPEG confirmed)
  const fallbackItems: ParsedMealItem[] =
    mode === 'nutrition_label'
      ? [{ food: STARTER_FOOD_BY_ID.starter_greek_yogurt_0, grams: 170 }]
      : [
          { food: STARTER_FOOD_BY_ID.starter_lowfat_paneer, grams: 140 },
          { food: STARTER_FOOD_BY_ID.starter_basmati_rice, grams: 180 },
          { food: STARTER_FOOD_BY_ID.starter_broccoli, grams: 120 },
        ];

  return {
    previewUrl: compressed.dataUrl,
    items: fallbackItems,
    summary: `Compressed to ${compressed.width}×${compressed.height}px JPEG • Local lacto-vegetarian estimator active (add VITE_GEMINI_API_KEY for live Vision OCR).`,
    usedGemini: false,
  };
}

/**
 * Parses freeform recipe text into structured RecipeIngredient rows enforcing lacto-vegetarian rules.
 */
export async function parseRecipeIngredients(
  text: string,
  strictNoMeatFishEggs = true
): Promise<{ ingredients: RecipeIngredient[]; guardrailNotice?: string }> {
  const { items, guardrailNotice } = await parseNaturalLanguageMeal(text, strictNoMeatFishEggs);
  const ingredients: RecipeIngredient[] = items.map((it) => {
    const entry: MealEntry = createMealEntryFromFood({
      food: it.food,
      grams: it.grams,
      mealSlot: 'lunch',
      loggedHour: 12,
    });
    return {
      foodId: it.food.id,
      name: it.food.name,
      grams: it.grams,
      calories: entry.calories,
      proteinG: entry.proteinG,
      carbsG: entry.carbsG,
      fatG: entry.fatG,
      micronutrients: entry.micronutrients,
    };
  });
  return { ingredients, guardrailNotice };
}

export interface CoachHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

/**
 * Live Gemini Flash-Lite coaching assistant (falls back seamlessly to deterministic engine when offline).
 * Supports multi-turn conversation history and full live app telemetry context.
 */
export async function askGeminiWorkoutCoach(
  prompt: string,
  contextSummary: string,
  history: CoachHistoryTurn[] = []
): Promise<string | null> {
  if (!isGeminiConfigured) return null;

  const systemInstruction = [
    'You are Obsidian Coach, an adherence-neutral nutrition, expenditure, 84-micronutrient, and strength/hypertrophy coach inside Obsidian Macro OS.',
    'Style rules: be concise, smart, practical, and warm. Never shame or guilt the user about calories, missed days, or weight fluctuations. Write clean plain text for a mobile chat bubble — avoid markdown bold asterisks (**), markdown headings (#), or code fences.',
    'Respect dietary guardrails strictly: if the user context shows lacto-vegetarian / no meat, fish, or eggs, NEVER suggest meat, poultry, fish, seafood, or eggs (dairy and plant proteins like paneer, Greek yogurt, skyr, whey, tofu, lentils, and tempeh are great).',
    'Ground every answer in the user’s live app telemetry below when relevant.',
    `LIVE APP TELEMETRY:\n${contextSummary}`,
  ].join('\n\n');

  const recentTurns = history
    .slice(-8)
    .filter((t) => t.text.trim().length > 0)
    .map((t) => ({
      role: t.role,
      parts: [{ text: t.text }],
    }));

  const rawReply = await callGeminiGenerateContent(
    {
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        ...recentTurns,
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        maxOutputTokens: 420,
      },
    },
    12000
  );

  if (!rawReply) return null;
  // Strip any accidental markdown bold markers so mobile chat bubbles stay spotless
  return rawReply.replace(/\*\*/g, '').trim();
}

export { STARTER_FOODS };
