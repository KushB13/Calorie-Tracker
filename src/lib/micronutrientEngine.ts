import type {
  DailyLog,
  MicronutrientDefinition,
  MicronutrientMap,
  NutrientCategory,
  UserProfile,
} from '@/types';
import { MICRONUTRIENTS, NUTRIENT_CATEGORY_META } from '@/data/micronutrients';
import { getLocalDateWindow } from '@/utils/date';

export interface TopContributor {
  foodName: string;
  amount: number;
  percentOfIntake: number;
}

export interface MicronutrientStatusRow {
  definition: MicronutrientDefinition;
  intake: number;
  target: number;
  upperLimit?: number;
  percentOfDri: number;
  aboveUpperLimit: boolean;
  topContributors: TopContributor[];
}

export interface MicronutrientCategorySummary {
  category: NutrientCategory;
  label: string;
  accent: string;
  description: string;
  rows: MicronutrientStatusRow[];
  averageCoveragePct: number;
  metCount: number;
}

/**
 * Computes personalized DRI target by biological sex, age, and body weight.
 */
export function getPersonalizedDri(
  def: MicronutrientDefinition,
  profile?: Pick<UserProfile, 'sex' | 'age' | 'currentWeightKg'>
): number {
  const sex = profile?.sex || 'male';
  const age = profile?.age || 28;
  const weightKg = profile?.currentWeightKg || 75;

  if (def.perKgBodyWeight && weightKg > 0) {
    return Math.round(def.perKgBodyWeight * weightKg * 100) / 100;
  }

  let base = sex === 'female' ? def.driFemale : def.driMale;

  // Age-calibrated physiological DRI adjustments
  if (def.key === 'calcium' && age >= 51) base = 1200;
  if (def.key === 'vitamin_d' && age >= 71) base = 20;
  if (def.key === 'iron' && sex === 'female' && age >= 51) base = 8;
  if (def.key === 'magnesium' && age >= 31) base = sex === 'female' ? 320 : 420;
  if (def.key === 'vitamin_b6' && age >= 51) base = sex === 'female' ? 1.5 : 1.7;

  return base;
}

/**
 * Aggregates micronutrient intake for either a single day or a 7-day rolling average
 * and identifies top contributing foods for every nutrient.
 */
export function computeMicronutrientReport(params: {
  dailyLogs: Record<string, DailyLog>;
  dateKey: string;
  mode: 'daily' | '7day_avg';
  profile?: Pick<UserProfile, 'sex' | 'age' | 'currentWeightKg'>;
}): {
  categories: MicronutrientCategorySummary[];
  overallCoveragePct: number;
  trackedCount: number;
  daysIncluded: number;
} {
  const { dailyLogs, dateKey, mode, profile } = params;
  const keys = mode === '7day_avg' ? getLocalDateWindow(dateKey, 7) : [dateKey];

  const activeLogs = keys
    .map((k) => dailyLogs[k])
    .filter((l): l is DailyLog => Boolean(l && (l.meals.length > 0 || l.dailyTotals.calories > 0)));

  const divisor = mode === '7day_avg' ? Math.max(1, activeLogs.length) : 1;

  // Sum nutrient totals and per-food contributions
  const totals: MicronutrientMap = {};
  const foodContribByNutrient: Record<string, Record<string, number>> = {};

  for (const log of activeLogs) {
    for (const meal of log.meals) {
      for (const [k, rawVal] of Object.entries(meal.micronutrients || {})) {
        if (!Number.isFinite(rawVal) || rawVal <= 0) continue;
        totals[k] = (totals[k] || 0) + rawVal;
        if (!foodContribByNutrient[k]) foodContribByNutrient[k] = {};
        foodContribByNutrient[k][meal.name] = (foodContribByNutrient[k][meal.name] || 0) + rawVal;
      }
    }
  }

  const categoryOrder: NutrientCategory[] = [
    'vitamins',
    'minerals',
    'amino_acids',
    'fatty_acids',
    'carbs_bioactives',
  ];

  const categories: MicronutrientCategorySummary[] = categoryOrder.map((cat) => {
    const meta = NUTRIENT_CATEGORY_META[cat];
    const defs = MICRONUTRIENTS.filter((m) => m.category === cat);

    const rows: MicronutrientStatusRow[] = defs.map((def) => {
      const intake = (totals[def.key] || 0) / divisor;
      const target = getPersonalizedDri(def, profile);
      const percentOfDri = target > 0 ? Math.round((intake / target) * 100) : intake > 0 ? 100 : 0;
      const aboveUpperLimit =
        typeof def.upperLimit === 'number' && def.upperLimit > 0 && intake > def.upperLimit;

      const contribMap = foodContribByNutrient[def.key] || {};
      const totalRaw = totals[def.key] || 0;
      const topContributors: TopContributor[] = Object.entries(contribMap)
        .map(([foodName, val]) => ({
          foodName,
          amount: Math.round((val / divisor) * 100) / 100,
          percentOfIntake: totalRaw > 0 ? Math.round((val / totalRaw) * 100) : 0,
        }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 4);

      return {
        definition: def,
        intake: Math.round(intake * 100) / 100,
        target,
        upperLimit: def.upperLimit,
        percentOfDri,
        aboveUpperLimit,
        topContributors,
      };
    });

    const scoredRows = rows.filter((r) => r.target > 0 && r.definition.key !== 'trans_fat' && r.definition.key !== 'added_sugars');
    const averageCoveragePct =
      scoredRows.length > 0
        ? Math.round(
            scoredRows.reduce((sum, r) => sum + Math.min(100, r.percentOfDri), 0) /
              scoredRows.length
          )
        : 0;
    const metCount = scoredRows.filter((r) => r.percentOfDri >= 80).length;

    return {
      category: cat,
      label: meta.label,
      accent: meta.accent,
      description: meta.description,
      rows,
      averageCoveragePct,
      metCount,
    };
  });

  const allScored = categories.flatMap((c) =>
    c.rows.filter(
      (r) =>
        r.target > 0 &&
        r.definition.key !== 'trans_fat' &&
        r.definition.key !== 'added_sugars' &&
        r.definition.key !== 'alcohol'
    )
  );
  const overallCoveragePct =
    allScored.length > 0
      ? Math.round(
          allScored.reduce((sum, r) => sum + Math.min(100, r.percentOfDri), 0) / allScored.length
        )
      : 0;

  return {
    categories,
    overallCoveragePct,
    trackedCount: MICRONUTRIENTS.length,
    daysIncluded: activeLogs.length,
  };
}
