import type { ParsedMealItem } from '@/services/aiService';
import type { UserDocument } from '@/types';
import { displayWeightValue } from '@/utils/units';

/** Safe base64 JPEG byte budget well under Firestore's 1 MiB document cap and localStorage limits. */
export const MAX_PROGRESS_PHOTO_BYTES = 280_000;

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
  const steps = userDoc.expenditureModifiers.baselineSteps || 8000;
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
    stepGoalDraft: String(userDoc.expenditureModifiers.baselineSteps || 8000),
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
