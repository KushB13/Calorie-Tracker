import type { TelemetryDataPoint } from '@/components/ui/InteractiveTelemetryChart';
import type { DailyLog } from '@/types';
import { formatShortDate, getMondayWeekKeys, parseLocalDateKey } from '@/utils/date';

export type ChartAveraging = 'daily' | 'weekly' | 'monthly';
export type AnalyticsSubScreen = 'weight_trend' | 'expenditure' | 'nutrition';

export type AnalyticsRangeKey = '1w' | '1m' | '3m' | '6m' | '1y' | 'all';

export function getAnalyticsWindowDays(range: AnalyticsRangeKey): number {
  switch (range) {
    case '1w':
      return 7;
    case '1m':
      return 30;
    case '3m':
      return 90;
    case '6m':
      return 180;
    case '1y':
    case 'all':
      return 365;
  }
}

export interface NutritionStackedPoint {
  date: string;
  label: string;
  carbsKcal: number;
  fatKcal: number;
  proteinKcal: number;
  quickAddKcal: number;
  totalKcal: number;
  proteinG: number;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function averageOptional(values: (number | null | undefined)[]): number | null {
  const valid = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (valid.length === 0) return null;
  return round1(valid.reduce((a, b) => a + b, 0) / valid.length);
}

function formatMonthBucketLabel(ym: string): string {
  return parseLocalDateKey(`${ym}-01`).toLocaleDateString('en-US', {
    month: 'short',
    year: '2-digit',
  });
}

export function aggregateTelemetrySeries(
  points: TelemetryDataPoint[],
  averaging: ChartAveraging
): TelemetryDataPoint[] {
  if (averaging === 'daily' || points.length === 0) return points;

  const buckets = new Map<string, TelemetryDataPoint[]>();
  for (const pt of points) {
    const key =
      averaging === 'weekly' ? getMondayWeekKeys(pt.date)[0] : pt.date.slice(0, 7);
    const list = buckets.get(key) || [];
    list.push(pt);
    buckets.set(key, list);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, items]) => ({
      date: averaging === 'weekly' ? key : `${key}-01`,
      label: averaging === 'weekly' ? formatShortDate(key) : formatMonthBucketLabel(key),
      primary: averageOptional(items.map((i) => i.primary)),
      secondary: averageOptional(items.map((i) => i.secondary)),
      bandLow: averageOptional(items.map((i) => i.bandLow)),
      bandHigh: averageOptional(items.map((i) => i.bandHigh)),
      barValue: averageOptional(items.map((i) => i.barValue)),
      isHolding: items.every((i) => i.isHolding === true) ? true : undefined,
    }));
}

export function buildNutritionStackedBars(
  dailyLogs: Record<string, DailyLog>,
  dateKeys: string[],
  averaging: ChartAveraging
): NutritionStackedPoint[] {
  const dailyPoints: NutritionStackedPoint[] = dateKeys.map((date) => {
    const log = dailyLogs[date];
    if (!log) {
      return {
        date,
        label: formatShortDate(date),
        carbsKcal: 0,
        fatKcal: 0,
        proteinKcal: 0,
        quickAddKcal: 0,
        totalKcal: 0,
        proteinG: 0,
      };
    }

    let mealCarbsG = 0;
    let mealFatG = 0;
    let mealProteinG = 0;
    for (const m of log.meals) {
      mealCarbsG += m.carbsG;
      mealFatG += m.fatG;
      mealProteinG += m.proteinG;
    }

    const carbsKcal = Math.max(0, Math.round(mealCarbsG * 4));
    const fatKcal = Math.max(0, Math.round(mealFatG * 9));
    const proteinKcal = Math.max(0, Math.round(mealProteinG * 4));
    const quickAddsKcal = log.quickAdds.reduce((sum, q) => sum + Math.max(0, q.calories), 0);
    const estimateExtra =
      typeof log.dayQuickEstimateKcal === 'number' && log.dayQuickEstimateKcal > 0
        ? Math.max(0, log.dayQuickEstimateKcal - (carbsKcal + fatKcal + proteinKcal + quickAddsKcal))
        : 0;
    const quickAddKcal = Math.round(quickAddsKcal + estimateExtra);

    return {
      date,
      label: formatShortDate(date),
      carbsKcal,
      fatKcal,
      proteinKcal,
      quickAddKcal,
      totalKcal: Math.round(log.dailyTotals.calories),
      proteinG: round1(log.dailyTotals.proteinG),
    };
  });

  if (averaging === 'daily') return dailyPoints;

  const buckets = new Map<string, NutritionStackedPoint[]>();
  for (const pt of dailyPoints) {
    const key =
      averaging === 'weekly' ? getMondayWeekKeys(pt.date)[0] : pt.date.slice(0, 7);
    const list = buckets.get(key) || [];
    list.push(pt);
    buckets.set(key, list);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, items]) => {
      const logged = items.filter((p) => p.totalKcal > 0);
      const count = logged.length;
      const label = averaging === 'weekly' ? formatShortDate(key) : formatMonthBucketLabel(key);
      if (count === 0) {
        return {
          date: averaging === 'weekly' ? key : `${key}-01`,
          label,
          carbsKcal: 0,
          fatKcal: 0,
          proteinKcal: 0,
          quickAddKcal: 0,
          totalKcal: 0,
          proteinG: 0,
        };
      }
      return {
        date: averaging === 'weekly' ? key : `${key}-01`,
        label,
        carbsKcal: Math.round(logged.reduce((s, p) => s + p.carbsKcal, 0) / count),
        fatKcal: Math.round(logged.reduce((s, p) => s + p.fatKcal, 0) / count),
        proteinKcal: Math.round(logged.reduce((s, p) => s + p.proteinKcal, 0) / count),
        quickAddKcal: Math.round(logged.reduce((s, p) => s + p.quickAddKcal, 0) / count),
        totalKcal: Math.round(logged.reduce((s, p) => s + p.totalKcal, 0) / count),
        proteinG: round1(logged.reduce((s, p) => s + p.proteinG, 0) / count),
      };
    });
}
