import type { StreamBand, StreamDay } from '@/components/strata/StrataStream';
import { splitIntoChannels } from '@/lib/strataEngine';
import type { DailyLog, UnitSystem, WorkoutSession } from '@/types';
import { formatWeekdayShort, parseLocalDateKey } from '@/utils/date';
import { formatVolume } from '@/utils/units';

export const FOOD_BANDS: StreamBand[] = [
  { id: 'calories', color: 'calories' },
  { id: 'carbs', color: 'carbs' },
  { id: 'fat', color: 'fat' },
  { id: 'protein', color: 'protein' },
];

export const LIFT_BANDS: StreamBand[] = [{ id: 'strength', color: 'strength' }];

const fullDate = (key: string) =>
  parseLocalDateKey(key).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

/** Logged days ready for StrataStream. */
export function buildDayStream(
  keys: string[],
  dailyLogs: Record<string, DailyLog>,
  targetFor: (dateKey: string) => number
): StreamDay[] {
  return keys.map((key) => {
    const log = dailyLogs[key];
    const estimate = log?.dayQuickEstimateKcal;
    const kcal = estimate ?? log?.dailyTotals.calories ?? 0;
    const channels =
      typeof estimate === 'number'
        ? [{ channel: 'calories', kcal: estimate }]
        : splitIntoChannels(log ? [log.dailyTotals] : []);
    return {
      key,
      label: formatWeekdayShort(key).slice(0, 1),
      description: `${fullDate(key)}, ${Math.round(kcal).toLocaleString('en-US')} calories`,
      values: FOOD_BANDS.map((b) => channels.find((c) => c.channel === b.id)?.kcal ?? 0),
      target: targetFor(key),
    };
  });
}

/** Weight lifted per day, ready for StrataStream. */
export function buildLiftStream(
  keys: string[],
  workouts: Record<string, WorkoutSession>,
  unitSystem: UnitSystem
): StreamDay[] {
  return keys.map((key) => {
    const kg = Object.values(workouts)
      .filter((w) => w.date === key)
      .reduce((s, w) => s + w.totalVolumeKg, 0);
    return {
      key,
      label: formatWeekdayShort(key).slice(0, 1),
      description: `${fullDate(key)}, ${kg > 0 ? `${formatVolume(kg, unitSystem)} lifted` : 'no training'}`,
      values: [kg],
    };
  });
}
