import type {
  CustomRecipe,
  FoodItem,
  MealEntry,
  MicronutrientMap,
} from '@/types';
import {
  STARTER_FOODS,
  violatesLactoVegetarianConstraint,
} from '@/data/starterFoods';
import { USDA_ID_TO_NUTRIENT_KEY } from '@/data/micronutrients';

const USDA_API_KEY = (import.meta.env.VITE_USDA_API_KEY as string | undefined) || 'DEMO_KEY';

interface UsdaFoodRaw {
  fdcId: number;
  description: string;
  brandOwner?: string;
  brandName?: string;
  dataType?: string;
  gtinUpc?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  foodNutrients?: {
    nutrientId?: number;
    nutrientNumber?: string;
    value?: number;
  }[];
}

function mapUsdaFoodToFoodItem(raw: UsdaFoodRaw): FoodItem {
  const nutrients = raw.foodNutrients || [];
  const getVal = (ids: number[]) => {
    for (const n of nutrients) {
      if (n.nutrientId && ids.includes(n.nutrientId) && typeof n.value === 'number') {
        return n.value;
      }
    }
    return 0;
  };

  const caloriesPer100g = Math.round(getVal([1008, 2047, 2048]));
  const proteinPer100g = Math.round(getVal([1003]) * 10) / 10;
  const carbsPer100g = Math.round(getVal([1005]) * 10) / 10;
  const fatPer100g = Math.round(getVal([1004]) * 10) / 10;

  const micros: MicronutrientMap = {};
  for (const n of nutrients) {
    if (!n.nutrientId || typeof n.value !== 'number' || n.value <= 0) continue;
    const mappedKey = USDA_ID_TO_NUTRIENT_KEY[n.nutrientId];
    if (mappedKey) {
      micros[mappedKey] = Math.round(n.value * 1000) / 1000;
    }
  }
  // Compute derived net carbs & total omega-3 if lab fractions exist
  if (carbsPer100g > 0) {
    micros.net_carbs = Math.max(0, Math.round((carbsPer100g - (micros.dietary_fiber || 0)) * 10) / 10);
  }
  const omega3Sum =
    (micros.ala_omega3 || 0) + (micros.epa_omega3 || 0) + (micros.dpa_omega3 || 0) + (micros.dha_omega3 || 0);
  if (omega3Sum > 0) {
    micros.total_omega3 = Math.round(omega3Sum * 1000) / 1000;
  }

  const dt = (raw.dataType || '').toLowerCase();
  const source: FoodItem['source'] = dt.includes('foundation')
    ? 'usda_foundation'
    : dt.includes('sr legacy')
      ? 'usda_sr_legacy'
      : 'usda_branded';

  const servingSizeG = raw.servingSize && raw.servingSize > 0 ? Math.round(raw.servingSize) : 100;
  const hasRestricted = violatesLactoVegetarianConstraint(raw.description);

  return {
    id: `usda_${raw.fdcId}`,
    name: raw.description,
    brand: raw.brandName || raw.brandOwner,
    source,
    barcode: raw.gtinUpc,
    servingSizeG,
    servingLabel: `${servingSizeG}${raw.servingSizeUnit || 'g'}`,
    caloriesPer100g,
    proteinPer100g,
    carbsPer100g,
    fatPer100g,
    micronutrientsPer100g: micros,
    dietaryTags: hasRestricted ? [] : ['lacto_vegetarian'],
    containsMeatFishOrEggs: hasRestricted,
  };
}

/**
 * Converts a saved CustomRecipe into a searchable FoodItem normalized per 100g.
 */
export function recipeToFoodItem(recipe: CustomRecipe): FoodItem {
  const servings = Math.max(1, recipe.servings || 1);
  const servingSizeG = Math.max(1, Math.round((recipe.totalGrams || 100) / servings));
  const per100Factor = 100 / servingSizeG;
  const round1 = (v: number) => Math.round(Math.max(0, v) * per100Factor * 10) / 10;

  const micros: MicronutrientMap = {};
  for (const [k, v] of Object.entries(recipe.micronutrientsPerServing || {})) {
    if (Number.isFinite(v) && v > 0) {
      micros[k] = Math.round(v * per100Factor * 1000) / 1000;
    }
  }

  const hasRestricted =
    violatesLactoVegetarianConstraint(recipe.name) ||
    recipe.ingredients.some((i) => violatesLactoVegetarianConstraint(i.name));

  return {
    id: recipe.id,
    name: recipe.name,
    brand: 'Saved Recipe',
    source: 'recipe',
    category: 'Recipe',
    servingSizeG,
    servingLabel: `1 serving (${servingSizeG}g)`,
    caloriesPer100g: Math.round(Math.max(0, recipe.caloriesPerServing) * per100Factor),
    proteinPer100g: round1(recipe.proteinPerServing),
    carbsPer100g: round1(recipe.carbsPerServing),
    fatPer100g: round1(recipe.fatPerServing),
    micronutrientsPer100g: micros,
    dietaryTags: hasRestricted ? [] : ['lacto_vegetarian'],
    containsMeatFishOrEggs: hasRestricted,
  };
}

/**
 * Searches local 66 lacto-vegetarian whole foods + custom foods + custom recipes,
 * and optionally queries USDA FoodData Central prioritizing Foundation & SR Legacy first, then Branded.
 */
export async function searchFoods(params: {
  query: string;
  customFoods?: Record<string, FoodItem>;
  customRecipes?: Record<string, CustomRecipe>;
  includeRemoteUsda?: boolean;
  strictNoMeatFishEggs?: boolean;
}): Promise<{ local: FoodItem[]; remote: FoodItem[]; remoteError?: string }> {
  const {
    query,
    customFoods = {},
    customRecipes = {},
    includeRemoteUsda = true,
    strictNoMeatFishEggs = true,
  } = params;
  const q = query.trim().toLowerCase();

  const recipeItems = Object.values(customRecipes).map(recipeToFoodItem);
  const pool = [...Object.values(customFoods), ...recipeItems, ...STARTER_FOODS];
  const local = pool
    .filter((f) => {
      if (strictNoMeatFishEggs && (f.containsMeatFishOrEggs || violatesLactoVegetarianConstraint(f.name))) {
        return false;
      }
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        (f.category || '').toLowerCase().includes(q) ||
        (f.brand || '').toLowerCase().includes(q)
      );
    })
    .slice(0, 40);

  if (!includeRemoteUsda || q.length < 2) {
    return { local, remote: [] };
  }

  try {
    const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
    url.searchParams.set('api_key', USDA_API_KEY);
    url.searchParams.set('query', query.trim());
    url.searchParams.set('pageSize', '20');
    url.searchParams.set('dataType', 'Foundation,SR Legacy,Branded');

    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(5500) });
    if (!res.ok) {
      return { local, remote: [], remoteError: `USDA API returned ${res.status}` };
    }
    const json = (await res.json()) as { foods?: UsdaFoodRaw[] };
    const mapped = (json.foods || [])
      .map(mapUsdaFoodToFoodItem)
      .filter((f) => !(strictNoMeatFishEggs && f.containsMeatFishOrEggs));

    // Prioritize Foundation -> SR Legacy -> Branded for complete 84-micronutrient lab data
    const priorityRank: Record<FoodItem['source'], number> = {
      usda_foundation: 0,
      usda_sr_legacy: 1,
      starter: 2,
      custom: 3,
      recipe: 4,
      usda_branded: 5,
      open_food_facts: 6,
      ai_estimate: 7,
    };
    mapped.sort((a, b) => priorityRank[a.source] - priorityRank[b.source]);

    return { local, remote: mapped.slice(0, 15) };
  } catch {
    return {
      local,
      remote: [],
      remoteError: 'Offline or USDA rate limit reached — showing local whole-food catalog.',
    };
  }
}

/**
 * Looks up a barcode via local custom foods, built-in demo UPCs, and Open Food Facts API.
 */
const BUILTIN_DEMO_BARCODES: Record<string, string> = {
  '0894700010045': 'starter_greek_yogurt_0',
  '0030000010204': 'starter_rolled_oats',
  '0025484000107': 'starter_tofu_extra_firm',
  '0811620020145': 'starter_fairlife_milk',
  '0748927056587': 'starter_whey_isolate',
};

export async function lookupBarcode(
  barcode: string,
  customFoods: Record<string, FoodItem> = {},
  strictNoMeatFishEggs = true
): Promise<{ food: FoodItem | null; notice?: string }> {
  const clean = barcode.trim();
  if (!clean) return { food: null, notice: 'Enter a valid UPC/EAN barcode.' };

  // 1. Check custom foods
  const customMatch = Object.values(customFoods).find((f) => f.barcode === clean);
  if (customMatch) return { food: customMatch };

  // 2. Check demo barcodes mapped to rich 84-micronutrient starter foods
  const starterId = BUILTIN_DEMO_BARCODES[clean];
  if (starterId) {
    const found = STARTER_FOODS.find((f) => f.id === starterId);
    if (found) return { food: { ...found, barcode: clean } };
  }

  // 3. Query Open Food Facts
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}.json`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return { food: null, notice: 'Barcode not found in Open Food Facts.' };
    const data = (await res.json()) as {
      status?: number;
      product?: {
        product_name?: string;
        brands?: string;
        serving_quantity?: number;
        nutriments?: Record<string, number>;
      };
    };
    if (data.status !== 1 || !data.product?.product_name) {
      return { food: null, notice: `No product found for barcode ${clean}. You can save it as a Custom Food.` };
    }

    const name = data.product.product_name;
    const isRestricted = violatesLactoVegetarianConstraint(name);
    if (strictNoMeatFishEggs && isRestricted) {
      return {
        food: null,
        notice: `"${name}" was filtered by your lacto-vegetarian guardrail (no meat, fish, or eggs).`,
      };
    }

    const n = data.product.nutriments || {};
    const kcal = Math.round(n['energy-kcal_100g'] || (n['energy_100g'] ? n['energy_100g'] / 4.184 : 0));
    const protein = Math.round((n.proteins_100g || 0) * 10) / 10;
    const carbs = Math.round((n.carbohydrates_100g || 0) * 10) / 10;
    const fat = Math.round((n.fat_100g || 0) * 10) / 10;
    const fiber = Math.round((n.fiber_100g || 0) * 10) / 10;
    const servingSizeG = Math.round(data.product.serving_quantity || 100);

    const food: FoodItem = {
      id: `off_${clean}`,
      name,
      brand: data.product.brands,
      source: 'open_food_facts',
      barcode: clean,
      servingSizeG,
      servingLabel: `${servingSizeG}g`,
      caloriesPer100g: kcal,
      proteinPer100g: protein,
      carbsPer100g: carbs,
      fatPer100g: fat,
      micronutrientsPer100g: {
        dietary_fiber: fiber,
        total_sugars: n.sugars_100g || 0,
        saturated_fat: n['saturated-fat_100g'] || 0,
        sodium: (n.sodium_100g || 0) * 1000,
        calcium: (n.calcium_100g || 0) * 1000,
        iron: (n.iron_100g || 0) * 1000,
        potassium: (n.potassium_100g || 0) * 1000,
      },
      dietaryTags: ['lacto_vegetarian'],
      containsMeatFishOrEggs: false,
    };
    return { food };
  } catch {
    return {
      food: null,
      notice: 'Offline — barcode lookup could not reach Open Food Facts. Try a demo UPC or create a Custom Food.',
    };
  }
}

/**
 * Scales a FoodItem by `grams` into a MealEntry preserving all 84 micronutrient values.
 */
export function createMealEntryFromFood(params: {
  food: FoodItem;
  grams: number;
  mealSlot: MealEntry['mealSlot'];
  loggedHour: number;
  recipeId?: string;
  servingLabel?: string;
  mealGroupTitle?: string;
  aiExplanation?: string;
  foodScore?: MealEntry['foodScore'];
  photoThumbnailUrl?: string;
  aiConfidence?: MealEntry['aiConfidence'];
}): MealEntry {
  const {
    food,
    grams,
    mealSlot,
    loggedHour,
    recipeId,
    servingLabel,
    mealGroupTitle,
    aiExplanation,
    foodScore,
    photoThumbnailUrl,
    aiConfidence,
  } = params;
  const safeGrams = Math.max(1, Math.round(grams));
  const factor = safeGrams / 100;
  const micros: MicronutrientMap = {};
  for (const [k, v] of Object.entries(food.micronutrientsPer100g || {})) {
    if (Number.isFinite(v) && v > 0) {
      micros[k] = Math.round(v * factor * 1000) / 1000;
    }
  }

  const entry: MealEntry = {
    id: `meal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    foodId: food.id,
    name: food.name,
    brand: food.brand,
    mealSlot,
    loggedHour,
    timestamp: Date.now(),
    servings: Math.round((safeGrams / Math.max(1, food.servingSizeG)) * 100) / 100,
    grams: safeGrams,
    servingLabel: servingLabel || `${safeGrams}g`,
    calories: Math.round(food.caloriesPer100g * factor),
    proteinG: Math.round(food.proteinPer100g * factor * 10) / 10,
    carbsG: Math.round(food.carbsPer100g * factor * 10) / 10,
    fatG: Math.round(food.fatPer100g * factor * 10) / 10,
    micronutrients: micros,
    recipeId,
    source: food.source,
  };

  if (mealGroupTitle) entry.mealGroupTitle = mealGroupTitle;
  if (aiExplanation) entry.aiExplanation = aiExplanation;
  if (foodScore) entry.foodScore = foodScore;
  if (photoThumbnailUrl) entry.photoThumbnailUrl = photoThumbnailUrl;
  if (aiConfidence) entry.aiConfidence = aiConfidence;

  return entry;
}

/**
 * Explodes a CustomRecipe into individual MealEntry items scaled by `servingsCount`.
 */
export function explodeRecipeToMealEntries(
  recipe: CustomRecipe,
  servingsCount: number,
  mealSlot: MealEntry['mealSlot'],
  loggedHour: number
): MealEntry[] {
  const ratio = Math.max(0.25, servingsCount) / Math.max(1, recipe.servings);
  return recipe.ingredients.map((ing, idx) => {
    const micros: MicronutrientMap = {};
    for (const [k, v] of Object.entries(ing.micronutrients || {})) {
      micros[k] = Math.round(v * ratio * 1000) / 1000;
    }
    const grams = Math.max(1, Math.round(ing.grams * ratio));
    return {
      id: `meal_exp_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      foodId: ing.foodId,
      name: `${ing.name} (${recipe.name})`,
      mealSlot,
      loggedHour,
      timestamp: Date.now(),
      servings: Math.round(servingsCount * 100) / 100,
      grams,
      servingLabel: `${grams}g`,
      calories: Math.round(ing.calories * ratio),
      proteinG: Math.round(ing.proteinG * ratio * 10) / 10,
      carbsG: Math.round(ing.carbsG * ratio * 10) / 10,
      fatG: Math.round(ing.fatG * ratio * 10) / 10,
      micronutrients: micros,
      recipeId: recipe.id,
      source: 'recipe',
    };
  });
}
