import { describe, expect, it } from 'vitest';
import {
  computeAdaptiveTDEE,
  computeEmaWeightSeries,
  EMA_ALPHA,
  generateWeeklyCheckIn,
} from '@/lib/adaptiveEngine';
import { buildUserDocumentFromOnboarding, SAFETY_CALORIE_FLOOR_FEMALE } from '@/lib/onboardingEngine';
import {
  addDaysToLocalKey,
  diffLocalDateKeys,
  getLocalDateWindow,
  toLocalDateKey,
} from '@/utils/date';
import type { BiometricEntry, DailyLog } from '@/types';

function makeLog(date: string, calories: number, steps = 8000): DailyLog {
  return {
    date,
    meals: [],
    quickAdds: [],
    waterMl: 2000,
    steps,
    cardioSessions: [],
    dailyTotals: { calories, proteinG: 150, carbsG: 200, fatG: 65, fiberG: 30 },
    dailyMicronutrients: {},
    updatedAt: Date.now(),
  };
}

describe('adaptiveEngine — EMA, TDEE, Edge Cases & Local Date Boundaries', () => {
  it('computes EMA trend weight with alpha = 0.13 accurately', () => {
    const biometrics: Record<string, BiometricEntry> = {
      '2026-03-01': { date: '2026-03-01', scaleWeightKg: 80.0, measurements: {}, updatedAt: 1 },
      '2026-03-02': { date: '2026-03-02', scaleWeightKg: 82.0, measurements: {}, updatedAt: 2 },
    };
    const series = computeEmaWeightSeries(biometrics, '2026-03-02', 30);
    expect(series).toHaveLength(2);
    expect(series[0].emaTrendWeightKg).toBe(80.0);
    const expectedDay2 = Math.round((EMA_ALPHA * 82.0 + (1 - EMA_ALPHA) * 80.0) * 100) / 100;
    expect(series[1].emaTrendWeightKg).toBe(expectedDay2);
  });

  it('gracefully handles zero or single missing weight-trend days without NaN or Infinity', () => {
    const userDoc = buildUserDocumentFromOnboarding('u1', 'Test', 't@test.com', {
      primaryGoal: 'fat_loss',
      sex: 'male',
      currentWeightKg: 80,
    });

    // Zero biometrics & zero logs
    const zeroResult = computeAdaptiveTDEE({
      userDoc,
      dailyLogs: {},
      biometrics: {},
      endDateKey: '2026-03-14',
    });
    expect(zeroResult.usedFallbackHold).toBe(true);
    expect(Number.isFinite(zeroResult.estimatedTDEE)).toBe(true);
    expect(zeroResult.estimatedTDEE).toBe(userDoc.currentTDEE);
    expect(zeroResult.deltaTrendWeightLbs).toBe(0);

    // Only 1 weigh-in day (missing trend delta)
    const singleWeighIn: Record<string, BiometricEntry> = {
      '2026-03-10': { date: '2026-03-10', scaleWeightKg: 79.5, measurements: {}, updatedAt: 1 },
    };
    const oneResult = computeAdaptiveTDEE({
      userDoc,
      dailyLogs: { '2026-03-10': makeLog('2026-03-10', 2200) },
      biometrics: singleWeighIn,
      endDateKey: '2026-03-14',
    });
    expect(oneResult.usedFallbackHold).toBe(true);
    expect(Number.isNaN(oneResult.estimatedTDEE)).toBe(false);
    expect(oneResult.confidenceScore).toBeLessThanOrEqual(55);
  });

  it('computes accurate rolling TDEE and enforces calorie-deficit safety floor on downward check-ins', () => {
    const userDoc = buildUserDocumentFromOnboarding('u2', 'Small Cut', 's@test.com', {
      sex: 'female',
      age: 30,
      heightCm: 160,
      currentWeightKg: 54,
      bodyFatEstimate: '24',
      primaryGoal: 'fat_loss',
      fatLossRatePct: 0.7,
      trainingMode: 'none',
      dailyStepBracket: '<4k',
      weeklyCardioMinutes: 0,
    });
    // Force current calories right near safety floor
    userDoc.macroTargets.calories = 1230;

    const endKey = '2026-03-14';
    const window = getLocalDateWindow(endKey, 14);
    const logs: Record<string, DailyLog> = {};
    const bios: Record<string, BiometricEntry> = {};

    window.forEach((d, idx) => {
      // Eating 1250 kcal yet gaining slightly -> downward TDEE pressure
      logs[d] = makeLog(d, 1250, 3500);
      bios[d] = {
        date: d,
        scaleWeightKg: 54 + idx * 0.06,
        measurements: {},
        updatedAt: idx,
      };
    });

    const checkIn = generateWeeklyCheckIn({
      userDoc,
      dailyLogs: logs,
      biometrics: bios,
      dateKey: endKey,
    });

    expect(checkIn.newMacroTargets.calories).toBeGreaterThanOrEqual(SAFETY_CALORIE_FLOOR_FEMALE);
    expect(checkIn.safetyFloorClamped).toBe(true);
    expect(Number.isFinite(checkIn.newTDEE)).toBe(true);
  });

  it('preserves strictly local YYYY-MM-DD boundary dates across midnight, month, and year rollovers', () => {
    // Late night 23:59:59 local time must remain the same local calendar day (never UTC-shifted tomorrow)
    const lateNight = new Date(2026, 11, 31, 23, 59, 59); // Dec 31, 2026 23:59:59 local
    expect(toLocalDateKey(lateNight)).toBe('2026-12-31');

    const earlyMorning = new Date(2027, 0, 1, 0, 0, 1); // Jan 1, 2027 00:00:01 local
    expect(toLocalDateKey(earlyMorning)).toBe('2027-01-01');

    expect(addDaysToLocalKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToLocalKey('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDaysToLocalKey('2024-02-28', 1)).toBe('2024-02-29'); // leap year
    expect(diffLocalDateKeys('2026-12-31', '2027-01-01')).toBe(1);

    const sevenDay = getLocalDateWindow('2027-01-02', 7);
    expect(sevenDay[0]).toBe('2026-12-27');
    expect(sevenDay[6]).toBe('2027-01-02');
    expect(sevenDay).toHaveLength(7);
  });
});
