import type {
  BiometricEntry,
  DailyLog,
  MacroTargets,
  UserDocument,
  WeeklyCheckIn,
} from '@/types';
import { addDaysToLocalKey, diffLocalDateKeys, getLocalDateWindow } from '@/utils/date';
import { kgToLbs } from '@/utils/units';
import { getCalorieSafetyFloor, MAX_SAFE_DEFICIT_KCAL } from '@/lib/onboardingEngine';

export const EMA_ALPHA = 0.13;

export interface EmaPoint {
  date: string;
  scaleWeightKg?: number;
  emaTrendWeightKg: number;
}

/**
 * Computes Exponential Moving Average (alpha = 0.13) trend weight across sorted biometric dates.
 * Gracefully handles missing/zero weigh-in days without producing NaN or jumps.
 */
export function computeEmaWeightSeries(
  biometrics: Record<string, BiometricEntry>,
  endDateKey?: string,
  windowDays = 30
): EmaPoint[] {
  const datedEntries = Object.values(biometrics)
    .filter((b) => typeof b.scaleWeightKg === 'number' && Number.isFinite(b.scaleWeightKg) && b.scaleWeightKg > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (datedEntries.length === 0) return [];

  const firstDate = datedEntries[0].date;
  const lastEntryDate = datedEntries[datedEntries.length - 1].date;
  const finalDate = endDateKey && endDateKey > lastEntryDate ? endDateKey : lastEntryDate;

  const totalSpan = Math.max(1, diffLocalDateKeys(firstDate, finalDate) + 1);
  const fullSeries: EmaPoint[] = [];

  let currentEma = datedEntries[0].scaleWeightKg!;
  for (let i = 0; i < totalSpan; i++) {
    const key = addDaysToLocalKey(firstDate, i);
    const scale = biometrics[key]?.scaleWeightKg;
    if (typeof scale === 'number' && Number.isFinite(scale) && scale > 0) {
      currentEma = i === 0 ? scale : EMA_ALPHA * scale + (1 - EMA_ALPHA) * currentEma;
    }
    fullSeries.push({
      date: key,
      scaleWeightKg: typeof scale === 'number' && scale > 0 ? scale : undefined,
      emaTrendWeightKg: Math.round(currentEma * 100) / 100,
    });
  }

  if (windowDays > 0 && fullSeries.length > windowDays) {
    return fullSeries.slice(fullSeries.length - windowDays);
  }
  return fullSeries;
}

export interface AdaptiveTDEEResult {
  estimatedTDEE: number;
  rawCalculatedTDEE: number | null;
  deltaTrendWeightLbs: number;
  avgLoggedCalories: number;
  loggedDaysCount: number;
  weighInDaysCount: number;
  confidenceScore: number; // 0..100
  stepModifierKcal: number;
  usedFallbackHold: boolean;
}

/**
 * Computes rolling 7-to-14-day true adaptive TDEE:
 *   TDEE = avgLoggedCalories - ((deltaTrendWeightLbs * 3500) / days)
 *
 * Gracefully handles zero or missing weight-trend days / partial logging weeks
 * without NaN, Infinity, or punitive penalties (adherence-neutral).
 */
export function computeAdaptiveTDEE(params: {
  userDoc: UserDocument;
  dailyLogs: Record<string, DailyLog>;
  biometrics: Record<string, BiometricEntry>;
  endDateKey: string;
  lookbackDays?: number;
}): AdaptiveTDEEResult {
  const { userDoc, dailyLogs, biometrics, endDateKey, lookbackDays = 14 } = params;
  const dateKeys = getLocalDateWindow(endDateKey, lookbackDays);

  // Collect valid logged nutrition days (ignore zero/unlogged days adherence-neutrally)
  const loggedCalories: number[] = [];
  const stepCounts: number[] = [];
  for (const key of dateKeys) {
    const log = dailyLogs[key];
    if (log && log.dailyTotals.calories > 0) {
      loggedCalories.push(log.dailyTotals.calories);
    }
    if (log && log.steps > 0) {
      stepCounts.push(log.steps);
    }
  }

  const emaSeries = computeEmaWeightSeries(biometrics, endDateKey, lookbackDays + 14);
  const windowEma = emaSeries.filter((p) => p.date >= dateKeys[0] && p.date <= endDateKey);
  const weighInDaysCount = windowEma.filter((p) => typeof p.scaleWeightKg === 'number').length;

  const avgLoggedCalories =
    loggedCalories.length > 0
      ? Math.round(loggedCalories.reduce((a, b) => a + b, 0) / loggedCalories.length)
      : 0;

  // Step-informed expenditure modifier (gentle, bounded ±120 kcal)
  let stepModifierKcal = 0;
  if (userDoc.expenditureModifiers.stepInformed && stepCounts.length >= 3) {
    const avgSteps = stepCounts.reduce((a, b) => a + b, 0) / stepCounts.length;
    const stepDelta = avgSteps - userDoc.expenditureModifiers.baselineSteps;
    stepModifierKcal = Math.max(-120, Math.min(120, Math.round((stepDelta / 1000) * 32)));
  }

  // Graceful hold when insufficient weigh-ins or logged days exist (zero / missing weight-trend days)
  if (weighInDaysCount < 2 || loggedCalories.length < 3 || windowEma.length < 2) {
    const confidenceScore = Math.min(
      55,
      Math.round((loggedCalories.length / 7) * 30 + (weighInDaysCount / 4) * 25)
    );
    return {
      estimatedTDEE: Math.round(userDoc.currentTDEE + stepModifierKcal * 0.25),
      rawCalculatedTDEE: null,
      deltaTrendWeightLbs: 0,
      avgLoggedCalories,
      loggedDaysCount: loggedCalories.length,
      weighInDaysCount,
      confidenceScore,
      stepModifierKcal,
      usedFallbackHold: true,
    };
  }

  const startPoint = windowEma[0];
  const endPoint = windowEma[windowEma.length - 1];
  const actualDays = Math.max(1, diffLocalDateKeys(startPoint.date, endPoint.date));
  const deltaTrendWeightLbs =
    Math.round((kgToLbs(endPoint.emaTrendWeightKg) - kgToLbs(startPoint.emaTrendWeightKg)) * 100) /
    100;

  // Core energy-balance TDEE equation
  const rawCalculatedTDEE = Math.round(
    avgLoggedCalories - (deltaTrendWeightLbs * 3500) / actualDays
  );

  // Dampen weekly shift smoothly (max ±150 kcal/check-in) and blend with prior TDEE by confidence
  const confidenceScore = Math.min(
    100,
    Math.round(
      Math.min(1, loggedCalories.length / Math.min(10, lookbackDays)) * 55 +
        Math.min(1, weighInDaysCount / Math.min(7, lookbackDays)) * 45
    )
  );
  const blendWeight = Math.min(0.45, (confidenceScore / 100) * 0.45);
  const blended = userDoc.currentTDEE * (1 - blendWeight) + (rawCalculatedTDEE + stepModifierKcal * 0.2) * blendWeight;
  const clampedDelta = Math.max(-150, Math.min(150, Math.round(blended - userDoc.currentTDEE)));
  const estimatedTDEE = Math.max(1200, userDoc.currentTDEE + clampedDelta);

  return {
    estimatedTDEE,
    rawCalculatedTDEE,
    deltaTrendWeightLbs,
    avgLoggedCalories,
    loggedDaysCount: loggedCalories.length,
    weighInDaysCount,
    confidenceScore,
    stepModifierKcal,
    usedFallbackHold: false,
  };
}

/**
 * Generates an adherence-neutral Weekly Coach Check-In proposal with strict calorie-deficit safety floors.
 */
export function generateWeeklyCheckIn(params: {
  userDoc: UserDocument;
  dailyLogs: Record<string, DailyLog>;
  biometrics: Record<string, BiometricEntry>;
  dateKey: string;
}): WeeklyCheckIn {
  const { userDoc, dailyLogs, biometrics, dateKey } = params;
  const adaptive = computeAdaptiveTDEE({
    userDoc,
    dailyLogs,
    biometrics,
    endDateKey: dateKey,
    lookbackDays: 14,
  });

  const previousTDEE = userDoc.currentTDEE;
  const newTDEE = adaptive.estimatedTDEE;
  const tdeeDelta = newTDEE - previousTDEE;

  // Recompute target calories from newTDEE while honoring safety floors
  const safetyFloorKcal = getCalorieSafetyFloor(
    userDoc.profile.sex,
    userDoc.activePlan.bmrKcal
  );

  let targetCalories = userDoc.macroTargets.calories + tdeeDelta;
  if (userDoc.activePlan.goal === 'fat_loss') {
    const maxDeficitTarget = newTDEE - MAX_SAFE_DEFICIT_KCAL;
    targetCalories = Math.max(maxDeficitTarget, targetCalories);
  }

  let safetyFloorClamped = false;
  if (targetCalories < safetyFloorKcal) {
    targetCalories = safetyFloorKcal;
    safetyFloorClamped = true;
  }

  const deltaCalories = Math.round(targetCalories - userDoc.macroTargets.calories);
  const proteinG = userDoc.macroTargets.proteinG;
  const fatG = Math.max(
    40,
    Math.round(userDoc.macroTargets.fatG + (deltaCalories * 0.25) / 9)
  );
  const carbsG = Math.max(
    50,
    Math.round((targetCalories - proteinG * 4 - fatG * 9) / 4)
  );

  const cycling = userDoc.activePlan.calorieCyclingEnabled;
  const trainingDayCalories = cycling
    ? targetCalories + userDoc.activePlan.trainingDayDeltaKcal
    : targetCalories;
  const restDayCalories = cycling
    ? Math.max(safetyFloorKcal, targetCalories + userDoc.activePlan.restDayDeltaKcal)
    : targetCalories;

  const newMacroTargets: MacroTargets = {
    calories: Math.round(targetCalories),
    proteinG,
    carbsG,
    fatG,
    trainingDayCalories,
    restDayCalories,
    trainingDayCarbsG: Math.max(50, carbsG + Math.round((trainingDayCalories - targetCalories) / 4)),
    restDayCarbsG: Math.max(40, carbsG + Math.round((restDayCalories - targetCalories) / 4)),
    safetyFloorApplied: safetyFloorClamped,
    safetyFloorKcal,
  };

  let rationale: string;
  if (adaptive.usedFallbackHold) {
    rationale =
      'Holding targets steady while additional weigh-ins and intake days accumulate—partial logging weeks are always handled neutrally with zero penalty.';
  } else if (safetyFloorClamped) {
    rationale = `Expenditure updated by ${tdeeDelta >= 0 ? '+' : ''}${tdeeDelta} kcal, and your daily intake target is protected at the ${safetyFloorKcal} kcal safety floor.`;
  } else if (deltaCalories === 0) {
    rationale = `Your rolling 14-day energy balance tracks tightly with your ${previousTDEE.toLocaleString()} kcal expenditure. Targets hold steady.`;
  } else {
    rationale = `Based on ${adaptive.loggedDaysCount} logged days and a ${adaptive.deltaTrendWeightLbs >= 0 ? '+' : ''}${adaptive.deltaTrendWeightLbs} lb EMA weight trend, your adaptive TDEE shifted by ${tdeeDelta >= 0 ? '+' : ''}${tdeeDelta} kcal.`;
  }

  return {
    date: dateKey,
    previousTDEE,
    newTDEE,
    deltaCalories,
    previousMacroTargets: userDoc.macroTargets,
    newMacroTargets,
    confidenceScore: adaptive.confidenceScore,
    loggedDaysCount: adaptive.loggedDaysCount,
    weighInDaysCount: adaptive.weighInDaysCount,
    safetyFloorClamped,
    rationale,
    status: 'pending',
    updatedAt: Date.now(),
  };
}

/**
 * Resolves the active calorie/macro target for a specific date (training day vs rest day cycling).
 */
export function getTargetMacrosForDate(
  userDoc: UserDocument,
  isTrainingDay: boolean
): { calories: number; proteinG: number; carbsG: number; fatG: number; modeLabel: string } {
  const mt = userDoc.macroTargets;
  if (userDoc.activePlan.calorieCyclingEnabled) {
    if (isTrainingDay) {
      const kcal = mt.trainingDayCalories ?? mt.calories;
      const delta = kcal - mt.calories;
      return {
        calories: kcal,
        proteinG: mt.proteinG,
        carbsG: mt.trainingDayCarbsG ?? mt.carbsG,
        fatG: mt.fatG,
        modeLabel: `Training Day • ${delta >= 0 ? '+' : ''}${delta} kcal Cycling`,
      };
    }
    const kcal = mt.restDayCalories ?? mt.calories;
    const delta = kcal - mt.calories;
    return {
      calories: kcal,
      proteinG: mt.proteinG,
      carbsG: mt.restDayCarbsG ?? mt.carbsG,
      fatG: mt.fatG,
      modeLabel: `Rest / Recovery Day • ${delta >= 0 ? '+' : ''}${delta} kcal Cycling`,
    };
  }
  return {
    calories: mt.calories,
    proteinG: mt.proteinG,
    carbsG: mt.carbsG,
    fatG: mt.fatG,
    modeLabel: isTrainingDay ? 'Training Day • Steady Target' : 'Recovery Day • Steady Target',
  };
}

/**
 * Training-day and rest-day targets for a base target. Anything that changes `calories` or
 * `carbsG` must also store these, or the day on screen keeps its old target (LL-032).
 */
export function resolveCycledDayTargets(
  plan: UserDocument['activePlan'],
  { calories, carbsG }: Pick<MacroTargets, 'calories' | 'carbsG'>,
  safetyFloorKcal: number
) {
  const cycling = plan.calorieCyclingEnabled;
  const trainingDayCalories = cycling ? calories + plan.trainingDayDeltaKcal : calories;
  const restDayCalories = cycling
    ? Math.max(safetyFloorKcal, calories + plan.restDayDeltaKcal)
    : calories;
  const carbsFor = (dayKcal: number) =>
    Math.max(20, carbsG + Math.round((dayKcal - calories) / 4));
  return {
    trainingDayCalories,
    restDayCalories,
    trainingDayCarbsG: carbsFor(trainingDayCalories),
    restDayCarbsG: carbsFor(restDayCalories),
  };
}

/** The fewest calories a day may have. Older accounts have none saved, so it is always worked out. */
export function resolveSafetyFloor(userDoc: UserDocument): number {
  return Math.max(
    userDoc.macroTargets.safetyFloorKcal || 0,
    getCalorieSafetyFloor(
      userDoc.profile.sex,
      userDoc.activePlan.bmrKcal,
      userDoc.profile.age
    )
  );
}

/** Turns training-day calories on, or off with `null`, and moves the day targets with it. */
export function setCalorieCycling(
  userDoc: UserDocument,
  shift: { trainingDeltaKcal: number; restDeltaKcal: number } | null
): void {
  userDoc.activePlan.calorieCyclingEnabled = Boolean(shift);
  userDoc.activePlan.trainingDayDeltaKcal = shift?.trainingDeltaKcal ?? 0;
  userDoc.activePlan.restDayDeltaKcal = shift?.restDeltaKcal ?? 0;
  userDoc.macroTargets = {
    ...userDoc.macroTargets,
    ...resolveCycledDayTargets(
      userDoc.activePlan,
      userDoc.macroTargets,
      resolveSafetyFloor(userDoc)
    ),
  };
}

/**
 * Reconciles user-tuned Collaborative or Manual macro targets while strictly enforcing
 * physiological calorie floors (sex, BMR, and youth <18 growth protection) and safe macro bounds.
 */
export function reconcileSafeMacroTargets(
  userDoc: UserDocument,
  patch: Partial<Pick<MacroTargets, 'calories' | 'proteinG' | 'carbsG' | 'fatG'>>
): { macroTargets: MacroTargets; floorCapped: boolean; safetyFloorKcal: number } {
  const safetyFloorKcal = resolveSafetyFloor(userDoc);
  const maxCalories = 6500;
  const minProtein = Math.max(50, Math.round(userDoc.profile.currentWeightKg * 1.1));
  const minFat = 30;
  const minCarbs = 20;

  let proteinG = Math.max(minProtein, Math.min(350, Math.round(patch.proteinG ?? userDoc.macroTargets.proteinG)));
  let fatG = Math.max(minFat, Math.min(220, Math.round(patch.fatG ?? userDoc.macroTargets.fatG)));
  let carbsG = Math.max(minCarbs, Math.min(750, Math.round(patch.carbsG ?? userDoc.macroTargets.carbsG)));

  let floorCapped = false;
  let calories: number;

  if (typeof patch.calories === 'number') {
    const requested = Math.round(patch.calories);
    if (requested < safetyFloorKcal) {
      calories = safetyFloorKcal;
      floorCapped = true;
    } else {
      calories = Math.min(maxCalories, requested);
    }
    // Reconcile carbs cleanly to match the chosen calorie target without violating fat/protein floors
    const remForCarbs = calories - proteinG * 4 - fatG * 9;
    if (remForCarbs >= minCarbs * 4) {
      carbsG = Math.round(remForCarbs / 4);
    } else {
      carbsG = minCarbs;
      const remForFat = Math.max(minFat * 9, calories - proteinG * 4 - carbsG * 4);
      fatG = Math.max(minFat, Math.round(remForFat / 9));
      calories = Math.max(safetyFloorKcal, proteinG * 4 + carbsG * 4 + fatG * 9);
    }
  } else {
    const sumKcal = proteinG * 4 + carbsG * 4 + fatG * 9;
    if (sumKcal < safetyFloorKcal) {
      calories = safetyFloorKcal;
      floorCapped = true;
      carbsG = Math.max(minCarbs, Math.round((safetyFloorKcal - proteinG * 4 - fatG * 9) / 4));
    } else {
      calories = Math.min(maxCalories, sumKcal);
    }
  }

  return {
    macroTargets: {
      ...userDoc.macroTargets,
      calories,
      proteinG,
      carbsG,
      fatG,
      ...resolveCycledDayTargets(userDoc.activePlan, { calories, carbsG }, safetyFloorKcal),
      safetyFloorKcal,
      safetyFloorApplied: floorCapped || userDoc.macroTargets.safetyFloorApplied,
    },
    floorCapped,
    safetyFloorKcal,
  };
}

export interface HistoricalTDEEPoint {
  date: string;
  estimatedTDEE: number;
  fluxLow: number;
  fluxHigh: number;
  status: 'updating' | 'holding';
  confidenceScore: number;
}

export interface ExpenditureChangeRow {
  label: '3-day' | '7-day' | '14-day';
  days: number;
  deltaKcal: number;
  direction: 'increase' | 'decrease' | 'steady';
  sparkValues: number[];
}

export function computeHistoricalTDEESeries(params: {
  userDoc: UserDocument;
  dailyLogs: Record<string, DailyLog>;
  biometrics: Record<string, BiometricEntry>;
  endDateKey: string;
  windowDays?: number;
}): HistoricalTDEEPoint[] {
  const { userDoc, dailyLogs, biometrics, endDateKey } = params;
  const clampedWindow = Math.max(1, Math.min(365, Math.round(params.windowDays ?? 30)));
  const dateKeys = getLocalDateWindow(endDateKey, clampedWindow);

  const emaSeries = computeEmaWeightSeries(biometrics, endDateKey, clampedWindow + 28);
  const emaByDate = new Map<string, EmaPoint>();
  for (const pt of emaSeries) {
    emaByDate.set(pt.date, pt);
  }

  let runningTDEE = userDoc.activePlan.initialTDEE || userDoc.currentTDEE || 2200;
  const points: HistoricalTDEEPoint[] = [];

  for (const date of dateKeys) {
    const win14 = getLocalDateWindow(date, 14);
    const loggedCalories: number[] = [];
    const stepCounts: number[] = [];
    const windowEma: EmaPoint[] = [];

    for (const d of win14) {
      const log = dailyLogs[d];
      if (log && log.dailyTotals.calories > 0) {
        loggedCalories.push(log.dailyTotals.calories);
      }
      if (log && log.steps > 0) {
        stepCounts.push(log.steps);
      }
      const emaPt = emaByDate.get(d);
      if (emaPt) {
        windowEma.push(emaPt);
      }
    }

    const weighInDaysCount = windowEma.filter((p) => typeof p.scaleWeightKg === 'number').length;

    let stepModifierKcal = 0;
    if (userDoc.expenditureModifiers.stepInformed && stepCounts.length >= 3) {
      const avgSteps = stepCounts.reduce((a, b) => a + b, 0) / stepCounts.length;
      const stepDelta = avgSteps - userDoc.expenditureModifiers.baselineSteps;
      stepModifierKcal = Math.max(-120, Math.min(120, Math.round((stepDelta / 1000) * 32)));
    }

    let status: 'updating' | 'holding' = 'holding';
    let confidenceScore = 0;

    if (weighInDaysCount >= 2 && loggedCalories.length >= 3 && windowEma.length >= 2) {
      const avgLoggedCalories =
        loggedCalories.reduce((a, b) => a + b, 0) / loggedCalories.length;
      const actualDays = Math.max(
        1,
        diffLocalDateKeys(windowEma[0].date, windowEma[windowEma.length - 1].date)
      );
      const deltaTrendWeightLbs =
        kgToLbs(windowEma[windowEma.length - 1].emaTrendWeightKg) -
        kgToLbs(windowEma[0].emaTrendWeightKg);
      const rawTDEE = avgLoggedCalories - (deltaTrendWeightLbs * 3500) / actualDays;
      confidenceScore = Math.min(
        100,
        Math.round(
          Math.min(1, loggedCalories.length / 10) * 55 +
            Math.min(1, weighInDaysCount / 7) * 45
        )
      );
      const alpha = 0.08 * (confidenceScore / 100);
      const target = rawTDEE + stepModifierKcal * 0.2;
      const stepDelta = Math.max(-35, Math.min(35, (target - runningTDEE) * alpha));
      runningTDEE = Math.max(1200, runningTDEE + stepDelta);
      status = 'updating';
    } else {
      confidenceScore = Math.min(
        55,
        Math.round((loggedCalories.length / 7) * 30 + (weighInDaysCount / 4) * 25)
      );
      runningTDEE = Math.max(1200, runningTDEE + stepModifierKcal * 0.03);
      status = 'holding';
    }

    const fluxHalfWidth = Math.round(45 + ((100 - confidenceScore) / 100) * 95);
    points.push({
      date,
      estimatedTDEE: Math.round(runningTDEE),
      fluxLow: Math.max(1000, Math.round(runningTDEE - fluxHalfWidth)),
      fluxHigh: Math.round(runningTDEE + fluxHalfWidth),
      status,
      confidenceScore,
    });
  }

  return points;
}

export function computeExpenditureChanges(series: HistoricalTDEEPoint[]): ExpenditureChangeRow[] {
  const horizons: { label: '3-day' | '7-day' | '14-day'; days: number }[] = [
    { label: '3-day', days: 3 },
    { label: '7-day', days: 7 },
    { label: '14-day', days: 14 },
  ];

  return horizons.map(({ label, days }) => {
    if (series.length === 0) {
      return { label, days, deltaKcal: 0, direction: 'steady', sparkValues: [] };
    }
    const last = series[series.length - 1].estimatedTDEE;
    const prevIdx = Math.max(0, series.length - 1 - days);
    const prev = series[prevIdx].estimatedTDEE;
    const deltaKcal = Math.round((last - prev) * 10) / 10;
    const direction = deltaKcal > 3 ? 'increase' : deltaKcal < -3 ? 'decrease' : 'steady';
    const sparkValues = series.slice(-(days + 1)).map((p) => p.estimatedTDEE);
    return { label, days, deltaKcal, direction, sparkValues };
  });
}
