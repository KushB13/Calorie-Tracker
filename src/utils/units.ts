import type { UnitSystem } from '@/types';

export const KG_TO_LBS = 2.20462262185;
export const LBS_TO_KG = 1 / KG_TO_LBS;
export const CM_TO_IN = 0.3937007874;
export const IN_TO_CM = 2.54;
export const ML_TO_OZ = 0.0338140227;
export const OZ_TO_ML = 1 / ML_TO_OZ;

export function kgToLbs(kg: number): number {
  return kg * KG_TO_LBS;
}

export function lbsToKg(lbs: number): number {
  return lbs * LBS_TO_KG;
}

/** Keeps 4 decimal places internally so Imperial <-> Metric round-trips have zero drift */
export function roundCanonicalKg(kg: number): number {
  return Math.round(kg * 10000) / 10000;
}

export function roundCanonicalCm(cm: number): number {
  return Math.round(cm * 100) / 100;
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm * CM_TO_IN);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return { feet, inches };
}

export function feetInchesToCm(feet: number, inches: number): number {
  return roundCanonicalCm((feet * 12 + inches) * IN_TO_CM);
}

export function formatWeight(kg: number, unitSystem: UnitSystem, decimals = 1): string {
  if (unitSystem === 'imperial') {
    return `${kgToLbs(kg).toFixed(decimals)} lb`;
  }
  return `${kg.toFixed(decimals)} kg`;
}

export function displayWeightValue(kg: number, unitSystem: UnitSystem, decimals = 1): number {
  const val = unitSystem === 'imperial' ? kgToLbs(kg) : kg;
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

export function parseWeightInputToKg(value: number, unitSystem: UnitSystem): number {
  return unitSystem === 'imperial' ? roundCanonicalKg(lbsToKg(value)) : roundCanonicalKg(value);
}

export function weightUnitLabel(unitSystem: UnitSystem): 'lb' | 'kg' {
  return unitSystem === 'imperial' ? 'lb' : 'kg';
}

export function formatHeight(cm: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    const { feet, inches } = cmToFeetInches(cm);
    return `${feet}'${inches}"`;
  }
  return `${Math.round(cm)} cm`;
}

export function formatVolume(kg: number, unitSystem: UnitSystem): string {
  const val = unitSystem === 'imperial' ? kgToLbs(kg) : kg;
  const unit = unitSystem === 'imperial' ? 'lb' : 'kg';
  if (val >= 1000) {
    return `${(val / 1000).toFixed(1)}k ${unit}`;
  }
  return `${Math.round(val).toLocaleString()} ${unit}`;
}

export function displayHydrationValue(ml: number, unitSystem: UnitSystem): number {
  if (unitSystem === 'imperial') {
    return Math.round(ml * ML_TO_OZ);
  }
  return Math.round((ml / 1000) * 10) / 10;
}

export function parseHydrationInputToMl(displayValue: number, unitSystem: UnitSystem): number {
  if (unitSystem === 'imperial') {
    return Math.round(displayValue * OZ_TO_ML);
  }
  return Math.round(displayValue * 1000);
}

export function mlToFlOz(ml: number): number {
  return Math.round(ml * ML_TO_OZ);
}

export function flOzToMl(flOz: number): number {
  return Math.round(flOz * OZ_TO_ML);
}

export function waterUnitLabel(unitSystem: UnitSystem): 'fl oz' | 'ml' {
  return unitSystem === 'imperial' ? 'fl oz' : 'ml';
}

export function formatWater(ml: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    return `${mlToFlOz(ml)} fl oz`;
  }
  return `${Math.round(ml)} ml`;
}

export function formatMeasurement(cm: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    return `${(cm * CM_TO_IN).toFixed(1)} in`;
  }
  return `${cm.toFixed(1)} cm`;
}

export function formatKcal(kcal: number): string {
  return `${Math.round(kcal).toLocaleString()} kcal`;
}
