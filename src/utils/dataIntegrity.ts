import { getStepGoal } from '@/lib/stepGoal';
import type { ParsedMealItem } from '@/services/aiService';
import { createMealEntryFromFood } from '@/services/foodService';
import type { MealEntry, MealFoodScore, UserDocument } from '@/types';
import { displayWeightValue } from '@/utils/units';

/** Safe base64 JPEG byte budget well under Firestore's 1 MiB document cap and localStorage limits. */
export const MAX_PROGRESS_PHOTO_BYTES = 280_000;

/** Compact thumbnail budget for logged AI meal photos so dozens of entries fit safely in Firestore & localStorage. */
export const MAX_MEAL_THUMBNAIL_BYTES = 18_000;

export interface ParsedMealItemPatch {
  name?: string;
  grams?: number;
  kcal?: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
}

/**
 * Applies an inline edit to an AI-parsed meal item.
 * - Changing `grams` alone preserves per-100g density so kcal, macros, and micronutrients scale proportionally.
 * - Editing an explicit macro/kcal field updates only that nutrient's per-100g density using the current grams.
 */
export function applyParsedMealItemPatch(
  item: ParsedMealItem,
  patch: ParsedMealItemPatch,
  minGrams = 1
): ParsedMealItem {
  const grams = Math.max(minGrams, Math.round(patch.grams ?? item.grams));
  const per100 = 100 / grams;
  return {
    ...item,
    grams,
    food: {
      ...item.food,
      name: patch.name !== undefined ? patch.name : item.food.name,
      servingSizeG: grams,
      servingLabel: `${grams}g`,
      caloriesPer100g:
        patch.kcal !== undefined
          ? Math.max(0, Math.round(patch.kcal * per100))
          : item.food.caloriesPer100g,
      proteinPer100g:
        patch.proteinG !== undefined
          ? Math.max(0, Math.round(patch.proteinG * per100 * 10) / 10)
          : item.food.proteinPer100g,
      carbsPer100g:
        patch.carbsG !== undefined
          ? Math.max(0, Math.round(patch.carbsG * per100 * 10) / 10)
          : item.food.carbsPer100g,
      fatPer100g:
        patch.fatG !== undefined
          ? Math.max(0, Math.round(patch.fatG * per100 * 10) / 10)
          : item.food.fatPer100g,
    },
  };
}

export interface ProfileDrafts {
  nameDraft: string;
  ageDraft: string;
  goalWeightDraft: string;
  calDraft: string;
  protDraft: string;
  carbDraft: string;
  fatDraft: string;
  stepGoalDraft: string;
}

export function getProfileDraftSyncKey(userDoc: UserDocument): string {
  const p = userDoc.profile;
  const m = userDoc.macroTargets;
  const steps = getStepGoal(userDoc.expenditureModifiers);
  return `${userDoc.uid}:${p.unitSystem}:${p.displayName}:${p.age}:${p.goalWeightKg ?? ''}:${m.calories}:${m.proteinG}:${m.carbsG}:${m.fatG}:${steps}`;
}

export function buildProfileDrafts(userDoc: UserDocument): ProfileDrafts {
  const unitSystem = userDoc.profile.unitSystem;
  return {
    nameDraft: userDoc.profile.displayName,
    ageDraft: String(userDoc.profile.age),
    goalWeightDraft: userDoc.profile.goalWeightKg
      ? String(displayWeightValue(userDoc.profile.goalWeightKg, unitSystem, 1))
      : '',
    calDraft: String(userDoc.macroTargets.calories),
    protDraft: String(userDoc.macroTargets.proteinG),
    carbDraft: String(userDoc.macroTargets.carbsG),
    fatDraft: String(userDoc.macroTargets.fatG),
    stepGoalDraft: String(getStepGoal(userDoc.expenditureModifiers)),
  };
}

export function estimateDataUrlBytes(dataUrl: string): number {
  return dataUrl ? dataUrl.length : 0;
}

export function isProgressPhotoWithinBudget(
  dataUrl: string,
  maxBytes = MAX_PROGRESS_PHOTO_BYTES
): boolean {
  const bytes = estimateDataUrlBytes(dataUrl);
  return bytes > 0 && bytes <= maxBytes;
}

export function isMealThumbnailWithinBudget(
  dataUrl?: string,
  maxBytes = MAX_MEAL_THUMBNAIL_BYTES
): boolean {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return false;
  const bytes = estimateDataUrlBytes(dataUrl);
  return bytes > 0 && bytes <= maxBytes;
}

export function clampMealThumbnail(dataUrl?: string): string | undefined {
  return isMealThumbnailWithinBudget(dataUrl) ? dataUrl : undefined;
}

/**
 * Generates a tiny JPEG thumbnail (max 160px, falling back to 120px) strictly within
 * MAX_MEAL_THUMBNAIL_BYTES. Returns undefined safely when canvas is unavailable or over budget.
 */
export async function createMealThumbnailDataUrl(
  sourceDataUrl: string
): Promise<string | undefined> {
  if (!sourceDataUrl || typeof document === 'undefined' || typeof Image === 'undefined') {
    return undefined;
  }
  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = sourceDataUrl;
  });
  if (!img || !img.width || !img.height) return undefined;

  const attempts = [
    { maxDim: 160, quality: 0.55 },
    { maxDim: 120, quality: 0.45 },
    { maxDim: 96, quality: 0.38 },
  ];

  for (const { maxDim, quality } of attempts) {
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    if (w > maxDim || h > maxDim) {
      if (w >= h) {
        h = Math.max(1, Math.round((h / w) * maxDim));
        w = maxDim;
      } else {
        w = Math.max(1, Math.round((w / h) * maxDim));
        h = maxDim;
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.fillStyle = '#1B1B1B';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const out = canvas.toDataURL('image/jpeg', quality);
    if (isMealThumbnailWithinBudget(out)) {
      return out;
    }
  }
  return undefined;
}

/**
 * Scales a list of AI-parsed meal items by a portion multiplier (e.g. 0.5x, 1x, 1.5x, 2x)
 * while keeping per-100g densities untouched so toggling multipliers never drifts.
 */
export function scaleParsedMealItems(
  items: ParsedMealItem[],
  multiplier: number
): ParsedMealItem[] {
  const safeMult = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;
  if (safeMult === 1) return items;
  return items.map((it) => {
    const nextGrams = Math.max(5, Math.round(it.grams * safeMult));
    return {
      ...it,
      grams: nextGrams,
      food: {
        ...it.food,
        servingSizeG: nextGrams,
        servingLabel: `${nextGrams}g`,
      },
    };
  });
}

/**
 * Maps analyzed AI photo items into MealEntry rows carrying shared meal title,
 * explanation, score, confidence, and a budget-clamped thumbnail on the first item.
 */
export function mapPhotoItemsToMealEntries(params: {
  items: ParsedMealItem[];
  mealSlot: MealEntry['mealSlot'];
  loggedHour: number;
  mealGroupTitle?: string;
  aiExplanation?: string;
  foodScore?: MealFoodScore | null;
  photoThumbnailUrl?: string | null;
  aiConfidence?: 'high' | 'medium' | 'low';
  portionMultiplier?: number;
}): MealEntry[] {
  const scaled = scaleParsedMealItems(params.items, params.portionMultiplier ?? 1).filter(
    (it) => it && it.food && Number.isFinite(it.grams) && it.grams > 0
  );
  const safeTitle = params.mealGroupTitle?.trim() || undefined;
  const safeExplanation = params.aiExplanation?.trim() || undefined;
  const safeThumb = clampMealThumbnail(params.photoThumbnailUrl ?? undefined);
  const safeScore = params.foodScore || undefined;

  return scaled.map((it, idx) =>
    createMealEntryFromFood({
      food: it.food,
      grams: it.grams,
      mealSlot: params.mealSlot,
      loggedHour: params.loggedHour,
      mealGroupTitle: safeTitle,
      aiExplanation: safeExplanation,
      foodScore: safeScore,
      photoThumbnailUrl: idx === 0 ? safeThumb : undefined,
      aiConfidence: params.aiConfidence,
    })
  );
}
