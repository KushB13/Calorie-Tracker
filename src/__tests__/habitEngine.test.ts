import { describe, expect, it } from 'vitest';
import {
  HABIT_HEATMAP_DAYS,
  computeHabitSummaries,
  hasFoodLogged,
  hasWeighIn,
} from '@/lib/habitEngine';
import { createEmptyDailyLog } from '@/store/useAppStore';
import type { BiometricEntry, DailyLog, MealEntry, WorkoutSession } from '@/types';

const END = '2026-03-01'; // window crosses the Feb → Mar month boundary

function logWith(date: string, patch: Partial<DailyLog>): DailyLog {
  return { ...createEmptyDailyLog(date), ...patch };
}

function weighIn(date: string, kg?: number): BiometricEntry {
  return { date, scaleWeightKg: kg, measurements: {}, updatedAt: 0 };
}

function workout(date: string): WorkoutSession {
  return {
    id: `w_${date}`,
    date,
    gymProfileId: 'commercial_gym',
    splitDayName: 'Upper A',
    startedAt: 0,
    durationMinutes: 45,
    exercises: [],
    totalVolumeKg: 0,
    hardSetsCount: 0,
    prsHit: [],
    updatedAt: 0,
  };
}

const meal = { id: 'm1' } as MealEntry;

describe('habitEngine — Dashboard habit heatmaps', () => {
  it('decides what counts as a weigh-in and a logged food day', () => {
    expect(hasWeighIn(undefined)).toBe(false);
    expect(hasWeighIn(weighIn(END))).toBe(false);
    expect(hasWeighIn(weighIn(END, 0))).toBe(false);
    expect(hasWeighIn(weighIn(END, 80))).toBe(true);

    expect(hasFoodLogged(undefined)).toBe(false);
    expect(hasFoodLogged(createEmptyDailyLog(END))).toBe(false);
    expect(hasFoodLogged(logWith(END, { meals: [meal] }))).toBe(true);
    expect(hasFoodLogged(logWith(END, { dayQuickEstimateKcal: 1800 }))).toBe(true);
  });

  it('returns 30 days oldest → newest ending on the given day', () => {
    const { weighIn: w } = computeHabitSummaries(
      { dailyLogs: {}, biometrics: {}, workouts: {} },
      END
    );
    expect(w.days).toHaveLength(HABIT_HEATMAP_DAYS);
    expect(w.days[0].date).toBe('2026-01-31');
    expect(w.days[29].date).toBe(END);
    expect(w.days.every((d) => !d.done)).toBe(true);
    expect(w.weekCount).toBe(0);
  });

  it('counts only the last 7 days for the weekly total', () => {
    const biometrics = {
      '2026-03-01': weighIn('2026-03-01', 80),
      '2026-02-23': weighIn('2026-02-23', 80), // 6 days before → in the week
      '2026-02-22': weighIn('2026-02-22', 80), // 7 days before → outside the week
    };
    const { weighIn: w } = computeHabitSummaries({ dailyLogs: {}, biometrics, workouts: {} }, END);
    expect(w.days.filter((d) => d.done)).toHaveLength(3);
    expect(w.weekCount).toBe(2);
  });

  it('counts strength workouts and cardio sessions as training', () => {
    const dailyLogs = {
      '2026-02-27': logWith('2026-02-27', {
        cardioSessions: [{ id: 'c1' } as DailyLog['cardioSessions'][number]],
      }),
      '2026-02-28': logWith('2026-02-28', { meals: [meal] }),
    };
    const workouts = { a: workout('2026-03-01'), b: workout('2026-01-01') };
    const { training, foodLogging } = computeHabitSummaries(
      { dailyLogs, biometrics: {}, workouts },
      END
    );
    expect(training.days.filter((d) => d.done).map((d) => d.date)).toEqual([
      '2026-02-27',
      '2026-03-01',
    ]);
    expect(training.weekCount).toBe(2);
    expect(foodLogging.weekCount).toBe(1);
  });
});
