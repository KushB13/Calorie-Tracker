import type {
  BiometricEntry,
  DailyLog,
  DashboardConfig,
  DashboardNutritionPref,
  DashboardWidgetPref,
  InsightCardId,
  NutritionBarId,
  PrimaryFocusWidgetId,
  UnitSystem,
} from '@/types';
import { formatShortDate, formatWeekdayShort, getLocalDateWindow } from '@/utils/date';
import { formatMeasurement } from '@/utils/units';

export const DEFAULT_DASHBOARD_CONFIG: DashboardConfig = {
  primaryFocus: [
    { id: 'weekly_nutrition', visible: true },
    { id: 'training_pulse', visible: true },
    { id: 'micronutrients', visible: true },
  ],
  insights: [
    { id: 'expenditure', visible: true },
    { id: 'weight_trend', visible: true },
    { id: 'steps_7d', visible: true },
    { id: 'macro_split', visible: true },
    { id: 'tape_measurements', visible: true },
    { id: 'strength_split', visible: true },
    // Off to begin with: Today already has a vitamins and minerals section
    { id: 'micros_84', visible: false },
    { id: 'energy_balance', visible: true },
  ],
  nutritionBars: [
    { id: 'calories', visible: true, mode: 'remaining' },
    { id: 'protein', visible: true, mode: 'consumed' },
    { id: 'fat', visible: true, mode: 'consumed' },
    { id: 'carbs', visible: true, mode: 'consumed' },
  ],
};

function mergePrefList<T extends string>(
  saved: DashboardWidgetPref<T>[] | undefined,
  defaults: DashboardWidgetPref<T>[]
): DashboardWidgetPref<T>[] {
  const validIds = new Set(defaults.map((d) => d.id));
  const seen = new Set<T>();
  const out: DashboardWidgetPref<T>[] = [];
  for (const item of saved || []) {
    if (validIds.has(item.id) && !seen.has(item.id)) {
      seen.add(item.id);
      out.push({ id: item.id, visible: Boolean(item.visible) });
    }
  }
  for (const def of defaults) {
    if (!seen.has(def.id)) out.push({ ...def });
  }
  return out;
}

function mergeNutritionList(
  saved: DashboardNutritionPref[] | undefined,
  defaults: DashboardNutritionPref[]
): DashboardNutritionPref[] {
  const validIds = new Set(defaults.map((d) => d.id));
  const seen = new Set<NutritionBarId>();
  const out: DashboardNutritionPref[] = [];
  for (const item of saved || []) {
    if (validIds.has(item.id) && !seen.has(item.id)) {
      seen.add(item.id);
      out.push({
        id: item.id,
        visible: Boolean(item.visible),
        mode: item.mode === 'remaining' ? 'remaining' : 'consumed',
      });
    }
  }
  for (const def of defaults) {
    if (!seen.has(def.id)) out.push({ ...def });
  }
  return out;
}

export function resolveDashboardConfig(config?: DashboardConfig): DashboardConfig {
  const primaryFocus = mergePrefList<PrimaryFocusWidgetId>(
    config?.primaryFocus,
    DEFAULT_DASHBOARD_CONFIG.primaryFocus
  );
  if (!primaryFocus.some((w) => w.visible)) {
    primaryFocus[0] = { ...primaryFocus[0], visible: true };
  }
  const insights = mergePrefList<InsightCardId>(
    config?.insights,
    DEFAULT_DASHBOARD_CONFIG.insights
  );
  const nutritionBars = mergeNutritionList(
    config?.nutritionBars,
    DEFAULT_DASHBOARD_CONFIG.nutritionBars
  );
  return { primaryFocus, insights, nutritionBars };
}

export function moveListItem<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) {
    return list;
  }
  const copy = [...list];
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item);
  return copy;
}

export interface StepsDayPoint {
  date: string;
  dayLetter: string;
  steps: number;
}

export function compute7DayStepsSummary(
  dailyLogs: Record<string, DailyLog>,
  todayKey: string,
  stepGoal = 8000
): { days: StepsDayPoint[]; averageSteps: number; totalSteps: number; stepGoal: number } {
  const keys = getLocalDateWindow(todayKey, 7);
  const days: StepsDayPoint[] = keys.map((date) => ({
    date,
    dayLetter: formatWeekdayShort(date).slice(0, 1),
    steps: Math.max(0, Math.round(dailyLogs[date]?.steps || 0)),
  }));
  const totalSteps = days.reduce((s, d) => s + d.steps, 0);
  const activeDays = days.filter((d) => d.steps > 0).length;
  const averageSteps = activeDays > 0 ? Math.round(totalSteps / activeDays) : 0;
  return { days, averageSteps, totalSteps, stepGoal: Math.max(1000, Math.round(stepGoal)) };
}

export interface CloserLookMacroRow {
  date: string;
  label: string;
  calories: number;
  proteinPct: number;
  fatPct: number;
  carbsPct: number;
}

export function computeCloserLookMacros(
  dailyLogs: Record<string, DailyLog>,
  todayKey: string,
  maxRows = 4
): CloserLookMacroRow[] {
  const keys = getLocalDateWindow(todayKey, 14).reverse();
  const rows: CloserLookMacroRow[] = [];

  for (const date of keys) {
    if (rows.length >= maxRows) break;
    const log = dailyLogs[date];
    if (!log || log.dailyTotals.calories <= 0) continue;

    const pKcal = Math.max(0, log.dailyTotals.proteinG * 4);
    const fKcal = Math.max(0, log.dailyTotals.fatG * 9);
    const cKcal = Math.max(0, log.dailyTotals.carbsG * 4);
    const macroSum = pKcal + fKcal + cKcal;
    if (macroSum <= 0) continue;

    const proteinPct = Math.round((pKcal / macroSum) * 100);
    const fatPct = Math.round((fKcal / macroSum) * 100);
    const carbsPct = Math.max(0, 100 - proteinPct - fatPct);

    rows.push({
      date,
      label: `${formatWeekdayShort(date)}, ${formatShortDate(date)}`,
      calories: Math.round(log.dailyTotals.calories),
      proteinPct,
      fatPct,
      carbsPct,
    });
  }

  return rows;
}

export interface TapeMeasurementGroup {
  id: 'upper' | 'arms' | 'legs';
  label: string;
  metricName: string;
  latestText: string;
  deltaText: string | null;
}

export function computeTapeMeasurementsSummary(
  biometrics: Record<string, BiometricEntry>,
  unitSystem: UnitSystem
): { groups: TapeMeasurementGroup[]; latestDate: string | null } {
  const entries = Object.values(biometrics)
    .filter((b) => Object.keys(b.measurements || {}).length > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  const latestDate = entries.length > 0 ? entries[entries.length - 1].date : null;

  const findPair = (keys: string[]) => {
    const vals: number[] = [];
    for (const e of entries) {
      for (const k of keys) {
        const v = e.measurements?.[k];
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          vals.push(v);
          break;
        }
      }
    }
    if (vals.length === 0) return { latestText: '—', deltaText: null };
    const latest = vals[vals.length - 1];
    const latestText = formatMeasurement(latest, unitSystem);
    if (vals.length < 2) return { latestText, deltaText: null };
    const prev = vals[vals.length - 2];
    const diffCm = latest - prev;
    if (Math.abs(diffCm) < 0.05) return { latestText, deltaText: 'No change' };
    const sign = diffCm > 0 ? '+' : '−';
    return {
      latestText,
      deltaText: `${sign}${formatMeasurement(Math.abs(diffCm), unitSystem)}`,
    };
  };

  const upper = findPair(['waistCm', 'chestCm', 'hipsCm', 'neckCm']);
  const arms = findPair(['armCm']);
  const legs = findPair(['thighCm']);

  return {
    latestDate,
    groups: [
      { id: 'upper', label: 'Upper Body', metricName: 'Waist / Chest', ...upper },
      { id: 'arms', label: 'Arms', metricName: 'Bicep', ...arms },
      { id: 'legs', label: 'Legs', metricName: 'Thigh', ...legs },
    ],
  };
}
