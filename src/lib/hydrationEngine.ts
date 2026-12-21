import type { UnitSystem, UserDocument } from '@/types';
import { flOzToMl } from '@/utils/units';

export const DEFAULT_WATER_TARGET_ML = 2500;
export const MIN_WATER_TARGET_ML = 500;
export const MAX_WATER_TARGET_ML = 10000;

export interface HydrationPreset {
  id: string;
  label: string;
  deltaMl: number;
}

export interface HydrationProgress {
  currentMl: number;
  targetMl: number;
  remainingMl: number;
  pct: number;
}

export function resolveDailyWaterTargetMl(
  userDoc: Pick<UserDocument, 'profile' | 'onboardingAnswers'>
): number {
  const explicit = userDoc.profile.waterTargetMl;
  if (
    typeof explicit === 'number' &&
    Number.isFinite(explicit) &&
    explicit >= MIN_WATER_TARGET_ML &&
    explicit <= MAX_WATER_TARGET_ML
  ) {
    return Math.round(explicit);
  }

  const onboardingVal = Number(userDoc.onboardingAnswers?.hydrationBaseline);
  if (
    Number.isFinite(onboardingVal) &&
    onboardingVal >= MIN_WATER_TARGET_ML &&
    onboardingVal <= MAX_WATER_TARGET_ML
  ) {
    return Math.round(onboardingVal);
  }

  if (userDoc.profile.currentWeightKg > 0) {
    const raw = Math.max(1800, Math.min(4500, userDoc.profile.currentWeightKg * 35));
    return Math.round(raw / 50) * 50;
  }

  return DEFAULT_WATER_TARGET_ML;
}

export function getHydrationPresets(unitSystem: UnitSystem): HydrationPreset[] {
  if (unitSystem === 'imperial') {
    return [
      { id: 'glass', label: '+8 fl oz', deltaMl: flOzToMl(8) },
      { id: 'bottle', label: '+16 fl oz', deltaMl: flOzToMl(16) },
      { id: 'large', label: '+24 fl oz', deltaMl: flOzToMl(24) },
    ];
  }
  return [
    { id: 'glass', label: '+250 ml', deltaMl: 250 },
    { id: 'bottle', label: '+500 ml', deltaMl: 500 },
    { id: 'large', label: '+750 ml', deltaMl: 750 },
  ];
}

export function getHydrationStepMl(unitSystem: UnitSystem): number {
  return unitSystem === 'imperial' ? flOzToMl(8) : 250;
}

export function computeHydrationProgress(waterMl: number, targetMl: number): HydrationProgress {
  const currentMl = Math.max(0, Math.round(waterMl));
  const safeTarget = Math.max(MIN_WATER_TARGET_ML, Math.round(targetMl));
  const remainingMl = Math.max(0, safeTarget - currentMl);
  const pct = Math.min(100, Math.round((currentMl / safeTarget) * 100));
  return { currentMl, targetMl: safeTarget, remainingMl, pct };
}

export function parseCustomWaterAmountToMl(value: number, unitSystem: UnitSystem): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (unitSystem === 'imperial') {
    return flOzToMl(value);
  }
  return Math.round(value);
}

/**
 * Prevents Imperial round-trip drift (e.g. 2500ml displayed as 85 fl oz re-saving as 2514ml)
 * when the user saves without changing the displayed integer goal.
 */
export function resolveSavedWaterGoalMl(
  draftValue: number,
  currentTargetMl: number,
  currentDisplayValue: number,
  unitSystem: UnitSystem
): number {
  if (!Number.isFinite(draftValue) || draftValue <= 0) return 0;
  if (Math.abs(draftValue - currentDisplayValue) < 1e-6) {
    return Math.max(MIN_WATER_TARGET_ML, Math.min(MAX_WATER_TARGET_ML, Math.round(currentTargetMl)));
  }
  const ml = parseCustomWaterAmountToMl(draftValue, unitSystem);
  if (ml <= 0) return 0;
  return Math.max(MIN_WATER_TARGET_ML, Math.min(MAX_WATER_TARGET_ML, ml));
}
