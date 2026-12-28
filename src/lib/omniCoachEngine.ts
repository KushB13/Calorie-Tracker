import { describePersonForAi } from '@/lib/personForAi';
import { getStepGoal, setStepGoal } from '@/lib/stepGoal';
import { buildSplitDays } from '@/lib/onboardingEngine';
import { computeAdaptiveTDEE, computeEmaWeightSeries, getTargetMacrosForDate, resolveCycledDayTargets } from '@/lib/adaptiveEngine';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import { computeWeeklyMuscleVolume } from '@/lib/fitnessEngine';
import { MICRONUTRIENTS } from '@/data/micronutrients';
import { KG_TO_LBS, LBS_TO_KG, formatHeight, formatVolume, formatWeight } from '@/utils/units';
import { getDayOfWeekIndex, formatShortDate, toLocalDateKey } from '@/utils/date';
import type {
  BiometricEntry,
  CardioEntry,
  CustomRecipe,
  DailyLog,
  DietaryPattern,
  ExerciseDefinition,
  FoodItem,
  PrimaryGoal,
  ProgramMode,
  UserDocument,
  WeeklyCheckIn,
  WorkoutSession,
} from '@/types';

export interface OmniChangeDiff {
  label: string;
  before: string;
  after: string;
}

export interface OmniReferencePill {
  label: string;
  value: string;
  accent: string;
}

export interface OmniLogActions {
  weighInKg?: number;
  steps?: number;
  waterDeltaMl?: number;
  quickAdd?: {
    label: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  };
  cardio?: {
    modality: CardioEntry['modality'];
    durationMinutes: number;
  };
}

export interface OmniAppContext {
  selectedDate: string;
  dailyLogs: Record<string, DailyLog>;
  biometrics: Record<string, BiometricEntry>;
  workouts: Record<string, WorkoutSession>;
  activeWorkout: WorkoutSession | null;
  checkIns: Record<string, WeeklyCheckIn>;
  customFoods: Record<string, FoodItem>;
  customRecipes: Record<string, CustomRecipe>;
  customExercises: Record<string, ExerciseDefinition>;
  /** What `describeHabitsForAi` says. Left out where habits don't matter. */
  habitsSummary?: string;
}

export interface OmniCoachResult {
  reply: string;
  changes: OmniChangeDiff[];
  references?: OmniReferencePill[];
  nextUserDoc?: UserDocument;
  logActions?: OmniLogActions;
  suggestOpenTab?: 'hub' | 'nutrition' | 'fitness' | 'analytics' | 'profile';
}

const GOAL_LABELS: Record<PrimaryGoal, string> = {
  fat_loss: 'Lose Weight',
  maintenance: 'Maintain Weight',
  muscle_gain: 'Gain Weight',
  body_recomp: 'Body Recomp',
  athletic: 'Athletic Performance',
};

const DAYS_OF_WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function cloneDoc(doc: UserDocument): UserDocument {
  return JSON.parse(JSON.stringify(doc)) as UserDocument;
}

/**
 * Computes a complete live telemetry digest across EVERY module of the app
 * (Nutrition, 84 Micronutrients, EMA Weight Trend, Adaptive TDEE, Workouts/PRs/Volume,
 * Check-Ins, Hydration/Steps/Cardio, and Profile/Preferences) for both local Q&A and Gemini AI.
 */
export function buildLiveAppTelemetry(userDoc: UserDocument, ctx?: OmniAppContext) {
  const dateKey = ctx?.selectedDate || toLocalDateKey();
  const dailyLogs = ctx?.dailyLogs || {};
  const biometrics = ctx?.biometrics || {};
  const workouts = ctx?.workouts || {};
  const checkIns = ctx?.checkIns || {};
  const unitSystem = userDoc.profile.unitSystem;

  const todayLog = dailyLogs[dateKey];
  const totals = todayLog?.dailyTotals || { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 };
  const todayWorkouts = Object.values(workouts).filter((w) => w.date === dateKey);
  // A scheduled training day counts before it is trained, as on Dashboard and Food Log (LL-031).
  const isTrainingDay =
    todayWorkouts.length > 0 ||
    userDoc.activePlan.splitDays.some((d) => d.dayOfWeek === getDayOfWeekIndex(dateKey));
  const targetMacros = getTargetMacrosForDate(userDoc, isTrainingDay);

  const remCal = targetMacros.calories - totals.calories;
  const remP = Math.round(targetMacros.proteinG - totals.proteinG);
  const remC = Math.round(targetMacros.carbsG - totals.carbsG);
  const remF = Math.round(targetMacros.fatG - totals.fatG);

  const emaSeries = computeEmaWeightSeries(biometrics, dateKey, 30);
  const latestEmaPoint = emaSeries[emaSeries.length - 1];
  const firstEmaPoint = emaSeries[0];
  const latestWeightKg = latestEmaPoint?.scaleWeightKg ?? userDoc.profile.currentWeightKg;
  const latestTrendKg = latestEmaPoint?.emaTrendWeightKg ?? userDoc.profile.currentWeightKg;
  const trendDeltaKg =
    latestEmaPoint && firstEmaPoint ? latestEmaPoint.emaTrendWeightKg - firstEmaPoint.emaTrendWeightKg : 0;

  const adaptive = computeAdaptiveTDEE({
    userDoc,
    dailyLogs,
    biometrics,
    endDateKey: dateKey,
  });

  const microReport = computeMicronutrientReport({
    dailyLogs,
    dateKey,
    mode: 'daily',
    profile: userDoc.profile,
  });

  const weeklyVolume = computeWeeklyMuscleVolume(workouts, dateKey);
  const weeklyHardSets = weeklyVolume.reduce((acc, m) => acc + m.completedSets, 0);
  const belowMevMuscles = weeklyVolume.filter((m) => m.zone === 'below_mev');
  const optimalMuscles = weeklyVolume.filter((m) => m.zone === 'mev_to_mav' || m.zone === 'mav_to_mrv');

  const recentWorkouts = Object.values(workouts)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const allPrs = recentWorkouts.flatMap((w) =>
    w.prsHit.map((pr) => `${pr.label} (${formatShortDate(w.date)})`)
  );

  const latestCheckIn = Object.values(checkIns).sort((a, b) => b.date.localeCompare(a.date))[0];
  const activeGym =
    userDoc.gymProfiles.find((g) => g.id === userDoc.activeGymProfileId) || userDoc.gymProfiles[0];

  const allMicroRows = microReport.categories.flatMap((c) => c.rows);
  const pinnedMicroRows = allMicroRows.filter((r) =>
    userDoc.priorityMicronutrients.includes(r.definition.key)
  );
  const lowestMicroRows = [...allMicroRows]
    .filter((r) => r.target > 0)
    .sort((a, b) => a.percentOfDri - b.percentOfDri)
    .slice(0, 5);

  const todaySteps = todayLog?.steps || 0;
  const todayWaterMl = todayLog?.waterMl || 0;
  const todayCardioMins = (todayLog?.cardioSessions || []).reduce(
    (sum, c) => sum + c.durationMinutes,
    0
  );

  const mealLines = (todayLog?.meals || [])
    .slice(0, 15)
    .map(
      (m) =>
        `${m.name} (${m.grams}g, ${m.calories}kcal, ${Math.round(m.proteinG)}P/${Math.round(m.carbsG)}C/${Math.round(m.fatG)}F, ${m.mealSlot})`
    )
    .join('; ');

  const quickAddLines = (todayLog?.quickAdds || [])
    .slice(0, 8)
    .map((q) => `${q.label} (${q.calories}kcal, ${q.proteinG}P/${q.carbsG}C/${q.fatG}F)`)
    .join('; ');

  const splitDayLines = userDoc.activePlan.splitDays
    .map((d, idx) => `#${idx + 1} ${d.name} (day ${d.dayOfWeek ?? 'flex'}, ${d.estimatedMinutes}m): ${d.targetExerciseIds.join(', ')}`)
    .join(' | ');

  const activeWorkoutSummary = ctx?.activeWorkout
    ? `${ctx.activeWorkout.splitDayName} — ${ctx.activeWorkout.exercises
        .map((ex) => {
          const setsText = ex.sets
            .map(
              (s, i) =>
                `S${i + 1}:${unitSystem === 'imperial' ? `${Math.round(s.weightKg * KG_TO_LBS)}lb` : `${Math.round(s.weightKg)}kg`}x${s.reps}${s.completed ? '✓' : ''}`
            )
            .join(',');
          return `${ex.name} [${setsText}]`;
        })
        .join('; ')}`
    : 'None active';

  const recentWorkoutLines = recentWorkouts
    .slice(0, 4)
    .map((w) => `${w.date}: ${w.splitDayName} (${w.hardSetsCount} sets, id=${w.id})`)
    .join('; ');

  const llmSummary = [
    `Date: ${dateKey} | User: ${userDoc.profile.displayName} (${userDoc.profile.age}y, ${userDoc.profile.sex}, ${formatHeight(userDoc.profile.heightCm, unitSystem)}, units=${unitSystem})`,
    `Goal: ${GOAL_LABELS[userDoc.activePlan.goal]} (${userDoc.activePlan.goal}), Mode: ${userDoc.programMode}, WeeklyRate: ${userDoc.activePlan.weeklyRatePctBW}%/wk, Cycling: ${userDoc.activePlan.calorieCyclingEnabled ? `ON (+${userDoc.activePlan.trainingDayDeltaKcal}/${userDoc.activePlan.restDayDeltaKcal})` : 'OFF'}, Check-In: ${userDoc.activePlan.checkInDay}`,
    `Plan Targets: ${userDoc.macroTargets.calories} kcal (${userDoc.macroTargets.proteinG}P/${userDoc.macroTargets.carbsG}C/${userDoc.macroTargets.fatG}F)`,
    `Diet: ${userDoc.profile.dietaryPattern} (Strict no meat/fish/eggs: ${userDoc.profile.strictNoMeatFishEggs}), Allergies: ${userDoc.profile.allergies.join(', ') || 'None'}`,
    `Today Nutrition: ${totals.calories}/${targetMacros.calories} kcal, ${Math.round(totals.proteinG)}/${targetMacros.proteinG}g P, ${Math.round(totals.carbsG)}/${targetMacros.carbsG}g C, ${Math.round(totals.fatG)}/${targetMacros.fatG}g F | QuickEstimate: ${todayLog?.dayQuickEstimateKcal ?? 'off'}`,
    `Today Meals (${todayLog?.meals.length || 0}): ${mealLines || 'None logged'}`,
    quickAddLines ? `Today Quick-Adds: ${quickAddLines}` : '',
    `Weight & TDEE: Scale ${formatWeight(latestWeightKg, unitSystem)}, Goal ${userDoc.profile.goalWeightKg ? formatWeight(userDoc.profile.goalWeightKg, unitSystem) : 'unset'}, EMA Trend ${formatWeight(latestTrendKg, unitSystem)} (delta ${trendDeltaKg >= 0 ? '+' : ''}${(unitSystem === 'imperial' ? trendDeltaKg * KG_TO_LBS : trendDeltaKg).toFixed(1)} ${unitSystem === 'imperial' ? 'lb' : 'kg'}), Adaptive TDEE ${adaptive.estimatedTDEE} kcal (${adaptive.confidenceScore}% conf)`,
    `84 Micronutrients: ${microReport.overallCoveragePct}% overall DRI | Pinned: ${pinnedMicroRows.map((r) => `${r.definition.shortName} ${r.percentOfDri}%`).join(', ')} | Lowest: ${lowestMicroRows.map((r) => `${r.definition.shortName} ${r.percentOfDri}%`).join(', ')}`,
    `Training Split (${userDoc.activePlan.splitName}): ${splitDayLines}`,
    `Active Workout: ${activeWorkoutSummary}`,
    `Gyms: active="${activeGym?.name || 'Default'}" | available: ${userDoc.gymProfiles.map((g) => g.name).join(', ')}`,
    `Activity: Weekly Hard Sets ${weeklyHardSets}, Steps ${todaySteps}/${getStepGoal(userDoc.expenditureModifiers)}, Water ${todayWaterMl}ml, Cardio ${todayCardioMins}m | Below-MEV Muscles: ${belowMevMuscles.slice(0, 6).map((m) => `${m.label}(${m.completedSets}/${m.mev})`).join(', ') || 'None'} | Recent Workouts: ${recentWorkoutLines || 'None'} | PRs: ${allPrs.slice(0, 3).join('; ') || 'None'}`,
    ctx?.habitsSummary ?? '',
    `What they told us at setup:\n${describePersonForAi(userDoc)}`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    dateKey,
    unitSystem,
    todayLog,
    totals,
    targetMacros,
    remCal,
    remP,
    remC,
    remF,
    latestWeightKg,
    latestTrendKg,
    trendDeltaKg,
    adaptive,
    microReport,
    allMicroRows,
    pinnedMicroRows,
    lowestMicroRows,
    weeklyVolume,
    weeklyHardSets,
    belowMevMuscles,
    optimalMuscles,
    recentWorkouts,
    todayWorkouts,
    allPrs,
    latestCheckIn,
    activeGym,
    todaySteps,
    todayWaterMl,
    todayCardioMins,
    activeWorkout: ctx?.activeWorkout || null,
    customCounts: {
      foods: Object.keys(ctx?.customFoods || {}).length,
      recipes: Object.keys(ctx?.customRecipes || {}).length,
      exercises: Object.values(ctx?.customExercises || {}).filter((e) => !e.fromBigList).length,
    },
    llmSummary,
  };
}

/**
 * Omni-Coach natural-language engine with FULL live reference to every module of the app.
 * Handles both live customizations (with Undo diffs) AND live data-referenced Q&A.
 */
export function executeOmniCoachCommand(
  rawPrompt: string,
  userDoc: UserDocument,
  appContext?: OmniAppContext
): OmniCoachResult {
  const prompt = rawPrompt.trim();
  const lower = prompt.toLowerCase();
  const next = cloneDoc(userDoc);
  const changes: OmniChangeDiff[] = [];
  const logActions: OmniLogActions = {};
  let mutatedDoc = false;
  const unitSystem = next.profile.unitSystem;

  // -------------------------------------------------------------------------
  // 1. UNITS (Imperial / Metric)
  // -------------------------------------------------------------------------
  if (
    /\b(metric|kilograms?|kg\s+units?|use\s+kg)\b/.test(lower) &&
    !/\b(log|weigh|goal|target|how|what|check|show)\b/.test(lower)
  ) {
    if (next.profile.unitSystem !== 'metric') {
      changes.push({ label: 'Units', before: 'Imperial (lb/ft)', after: 'Metric (kg/cm)' });
      next.profile.unitSystem = 'metric';
      mutatedDoc = true;
    }
  } else if (
    /\b(imperial|pounds?|lbs?\s+units?|use\s+lb)\b/.test(lower) &&
    !/\b(log|weigh|goal|target|how|what|check|show)\b/.test(lower)
  ) {
    if (next.profile.unitSystem !== 'imperial') {
      changes.push({ label: 'Units', before: 'Metric (kg/cm)', after: 'Imperial (lb/ft)' });
      next.profile.unitSystem = 'imperial';
      mutatedDoc = true;
    }
  }

  // -------------------------------------------------------------------------
  // 2. DISPLAY NAME / PROFILE IDENTITY
  // -------------------------------------------------------------------------
  const nameMatch = prompt.match(
    /(?:call me|rename(?: my profile| me)? to|set (?:my )?name to|change (?:my )?name to)\s+([a-zA-Z0-9 _-]{2,28})/i
  );
  if (nameMatch) {
    const newName = nameMatch[1].trim();
    changes.push({ label: 'Display Name', before: next.profile.displayName, after: newName });
    next.profile.displayName = newName;
    mutatedDoc = true;
  }

  // -------------------------------------------------------------------------
  // 3. PRIMARY GOAL & COACHING MODE
  // -------------------------------------------------------------------------
  const isQuestionOnly =
    /^(what|how|show|check|tell|summarize|summary|status|list|which|am i|do i|give me)\b/.test(
      lower
    ) && !/\b(set|change|switch|update|drop|increase|raise|lower|enable|disable|log|pin|add)\b/.test(lower);

  const goalMap: { regex: RegExp; goal: PrimaryGoal; rate: number; kcalDelta: number }[] = [
    { regex: /\b(lose weight|fat loss|cut|cutting|deficit|shred)\b/, goal: 'fat_loss', rate: -0.6, kcalDelta: -400 },
    { regex: /\b(gain weight|muscle gain|bulk|bulking|surplus|lean gain)\b/, goal: 'muscle_gain', rate: 0.35, kcalDelta: 250 },
    { regex: /\b(recomp|body recomp|recomposition)\b/, goal: 'body_recomp', rate: -0.15, kcalDelta: -100 },
    { regex: /\b(maintain|maintenance)\b/, goal: 'maintenance', rate: 0, kcalDelta: 0 },
    { regex: /\b(athletic|performance|sport)\b/, goal: 'athletic', rate: 0.1, kcalDelta: 100 },
  ];
  if (
    !isQuestionOnly &&
    /\b(goal|switch|change|set|make|mode|bulk|cut|recomp|maintain|fat loss|lose weight|gain weight)\b/.test(
      lower
    )
  ) {
    for (const g of goalMap) {
      if (g.regex.test(lower) && !/\b(protein|carb|fat\s+to|fat\s+\d)\b/.test(lower)) {
        if (next.activePlan.goal !== g.goal) {
          changes.push({
            label: 'Primary Goal',
            before: GOAL_LABELS[next.activePlan.goal],
            after: GOAL_LABELS[g.goal],
          });
          next.activePlan.goal = g.goal;
          next.activePlan.weeklyRatePctBW = g.rate;
          if (!/\b(\d{3,4})\s*(kcal|cal|calories)\b/.test(lower)) {
            const floor = next.profile.sex === 'female' ? 1200 : 1500;
            const prevKcal = next.macroTargets.calories;
            const newKcal = Math.max(floor, Math.round((next.currentTDEE + g.kcalDelta) / 10) * 10);
            next.macroTargets.calories = newKcal;
            const remaining = Math.max(
              200,
              newKcal - next.macroTargets.proteinG * 4 - next.macroTargets.fatG * 9
            );
            next.macroTargets.carbsG = Math.round(remaining / 4);
            changes.push({ label: 'Daily Calories', before: `${prevKcal} kcal`, after: `${newKcal} kcal` });
          }
          mutatedDoc = true;
        }
        break;
      }
    }
  }

  const modeMatch = lower.match(/\b(coached|collaborative|manual)\b/);
  if (!isQuestionOnly && modeMatch && /\b(mode|program|coaching|switch|set|change)\b/.test(lower)) {
    const newMode = modeMatch[1] as ProgramMode;
    if (next.programMode !== newMode) {
      changes.push({ label: 'Coaching Mode', before: next.programMode, after: newMode });
      next.programMode = newMode;
      mutatedDoc = true;
    }
  }

  // -------------------------------------------------------------------------
  // 4. CALORIES & MACROS (Exact values, +/- deltas, or diet presets)
  // -------------------------------------------------------------------------
  const floorKcal = next.profile.sex === 'female' ? 1200 : 1500;

  const relCalMatch = lower.match(
    /(?:(increase|raise|add|bump|up|\+)|(decrease|drop|cut|lower|reduce|subtract|-))\s*(?:my\s*)?(?:daily\s*)?(?:calories|kcal|cals?)?\s*(?:by\s*)?(\d{2,4})\s*(?:kcal|cals?|calories)?/
  );
  const absCalMatch = lower.match(
    /(?:set|change|make|target|update)?\s*(?:my\s*)?(?:daily\s*)?(?:calories|kcal|cals?)\s*(?:to|at|=|:)?\s*(\d{3,4})\b|(\d{3,4})\s*(?:kcal|calories|cals)\b/
  );

  const isQuickAdd = /\b(quick add|log\s+\d|ate|had\s+\d)\b/.test(lower);
  if (!isQuickAdd && !isQuestionOnly) {
    if (relCalMatch && /\b(cal|kcal|calories)\b/.test(lower)) {
      const sign = relCalMatch[1] ? 1 : -1;
      const delta = parseInt(relCalMatch[3], 10);
      const prevKcal = next.macroTargets.calories;
      const newKcal = Math.max(floorKcal, Math.min(6000, prevKcal + sign * delta));
      next.macroTargets.calories = newKcal;
      const rem = Math.max(120, newKcal - next.macroTargets.proteinG * 4 - next.macroTargets.fatG * 9);
      next.macroTargets.carbsG = Math.round(rem / 4);
      changes.push({ label: 'Daily Calories', before: `${prevKcal} kcal`, after: `${newKcal} kcal` });
      mutatedDoc = true;
    } else if (absCalMatch) {
      const rawNum = parseInt(absCalMatch[1] || absCalMatch[2], 10);
      if (rawNum >= 500 && rawNum <= 6500) {
        const prevKcal = next.macroTargets.calories;
        const newKcal = Math.max(floorKcal, rawNum);
        next.macroTargets.calories = newKcal;
        const rem = Math.max(160, newKcal - next.macroTargets.proteinG * 4);
        const fatKcal = Math.min(rem * 0.45, next.macroTargets.fatG * 9);
        next.macroTargets.fatG = Math.max(35, Math.round(fatKcal / 9));
        next.macroTargets.carbsG = Math.max(20, Math.round((rem - next.macroTargets.fatG * 9) / 4));
        changes.push({ label: 'Daily Calories', before: `${prevKcal} kcal`, after: `${newKcal} kcal` });
        mutatedDoc = true;
      }
    }

    const protMatch = lower.match(/protein\s*(?:to|at|=|:)?\s*(\d{2,3})\s*g?\b|(\d{2,3})\s*g\s*protein\b/);
    if (protMatch) {
      const val = Math.max(50, Math.min(350, parseInt(protMatch[1] || protMatch[2], 10)));
      changes.push({ label: 'Protein Target', before: `${next.macroTargets.proteinG}g`, after: `${val}g` });
      next.macroTargets.proteinG = val;
      next.macroTargets.calories = Math.max(
        floorKcal,
        val * 4 + next.macroTargets.carbsG * 4 + next.macroTargets.fatG * 9
      );
      mutatedDoc = true;
    }

    const carbMatch = lower.match(/carbs?\s*(?:to|at|=|:)?\s*(\d{1,3})\s*g?\b|(\d{1,3})\s*g\s*carbs?\b/);
    if (carbMatch) {
      const val = Math.max(20, Math.min(700, parseInt(carbMatch[1] || carbMatch[2], 10)));
      changes.push({ label: 'Carbs Target', before: `${next.macroTargets.carbsG}g`, after: `${val}g` });
      next.macroTargets.carbsG = val;
      next.macroTargets.calories = Math.max(
        floorKcal,
        next.macroTargets.proteinG * 4 + val * 4 + next.macroTargets.fatG * 9
      );
      mutatedDoc = true;
    }

    const fatMatch = lower.match(/\bfat\s*(?:to|at|=|:)?\s*(\d{2,3})\s*g?\b|(\d{2,3})\s*g\s*fat\b/);
    if (fatMatch) {
      const val = Math.max(25, Math.min(220, parseInt(fatMatch[1] || fatMatch[2], 10)));
      changes.push({ label: 'Fat Target', before: `${next.macroTargets.fatG}g`, after: `${val}g` });
      next.macroTargets.fatG = val;
      next.macroTargets.calories = Math.max(
        floorKcal,
        next.macroTargets.proteinG * 4 + next.macroTargets.carbsG * 4 + val * 9
      );
      mutatedDoc = true;
    }

    if (/\b(high protein|extra protein)\b/.test(lower) && !protMatch) {
      const targetP = Math.round(next.profile.currentWeightKg * 2.2);
      const rem = Math.max(300, next.macroTargets.calories - targetP * 4);
      const targetF = Math.round((rem * 0.3) / 9);
      const targetC = Math.round((rem - targetF * 9) / 4);
      changes.push({
        label: 'Macro Split',
        before: `${next.macroTargets.proteinG}P / ${next.macroTargets.carbsG}C / ${next.macroTargets.fatG}F`,
        after: `${targetP}P / ${targetC}C / ${targetF}F (High Protein)`,
      });
      next.macroTargets.proteinG = targetP;
      next.macroTargets.carbsG = targetC;
      next.macroTargets.fatG = targetF;
      mutatedDoc = true;
    } else if (/\b(low carb|keto)\b/.test(lower) && !carbMatch) {
      const isKeto = /\bketo\b/.test(lower);
      const targetC = isKeto ? 35 : Math.round((next.macroTargets.calories * 0.2) / 4);
      const rem = Math.max(
        300,
        next.macroTargets.calories - next.macroTargets.proteinG * 4 - targetC * 4
      );
      const targetF = Math.round(rem / 9);
      changes.push({
        label: 'Macro Split',
        before: `${next.macroTargets.carbsG}C / ${next.macroTargets.fatG}F`,
        after: `${targetC}C / ${targetF}F (${isKeto ? 'Keto' : 'Low Carb'})`,
      });
      next.macroTargets.carbsG = targetC;
      next.macroTargets.fatG = targetF;
      mutatedDoc = true;
    } else if (/\blow fat\b/.test(lower) && !fatMatch) {
      const targetF = Math.max(40, Math.round((next.macroTargets.calories * 0.2) / 9));
      const targetC = Math.round(
        Math.max(100, next.macroTargets.calories - next.macroTargets.proteinG * 4 - targetF * 9) / 4
      );
      changes.push({
        label: 'Macro Split',
        before: `${next.macroTargets.carbsG}C / ${next.macroTargets.fatG}F`,
        after: `${targetC}C / ${targetF}F (Low Fat)`,
      });
      next.macroTargets.carbsG = targetC;
      next.macroTargets.fatG = targetF;
      mutatedDoc = true;
    }
  }

  // -------------------------------------------------------------------------
  // 5. GOAL WEIGHT & CHECK-IN DAY & CALORIE CYCLING
  // -------------------------------------------------------------------------
  const goalWtMatch = lower.match(
    /(?:goal|target)\s*weight\s*(?:to|at|=|:)?\s*(\d{2,3}(?:\.\d)?)\s*(lb|lbs|kg)?/
  );
  if (!isQuestionOnly && goalWtMatch) {
    const val = parseFloat(goalWtMatch[1]);
    const unit = goalWtMatch[2] || (unitSystem === 'imperial' ? 'lb' : 'kg');
    const kg = unit.startsWith('lb') ? Math.round(val * LBS_TO_KG * 10) / 10 : val;
    const prevStr = next.profile.goalWeightKg
      ? formatWeight(next.profile.goalWeightKg, next.profile.unitSystem)
      : 'Not set';
    next.profile.goalWeightKg = kg;
    changes.push({
      label: 'Goal Weight',
      before: prevStr,
      after: formatWeight(kg, next.profile.unitSystem),
    });
    mutatedDoc = true;
  }

  if (!isQuestionOnly) {
    for (const day of DAYS_OF_WEEK) {
      if (lower.includes(day) && /\b(check.?in|checkin|day)\b/.test(lower)) {
        const cap = day.charAt(0).toUpperCase() + day.slice(1);
        changes.push({ label: 'Check-In Day', before: next.activePlan.checkInDay, after: cap });
        next.activePlan.checkInDay = cap;
        mutatedDoc = true;
        break;
      }
    }

    if (/\b(calorie cycling|shift calories|higher on training|weekend higher|refeed)\b/.test(lower)) {
      const enable = !/\b(off|disable|even|flat|stop)\b/.test(lower);
      next.activePlan.calorieCyclingEnabled = enable;
      next.activePlan.trainingDayDeltaKcal = enable ? 150 : 0;
      next.activePlan.restDayDeltaKcal = enable ? -150 : 0;
      changes.push({
        label: 'Calorie Cycling',
        before: userDoc.activePlan.calorieCyclingEnabled ? 'Shifted' : 'Even',
        after: enable ? 'Enabled (+150 train / -150 rest)' : 'Even Daily Distribution',
      });
      mutatedDoc = true;
    }

    // -----------------------------------------------------------------------
    // 6. TRAINING SPLIT, DAYS/WEEK & GYM PROFILE
    // -----------------------------------------------------------------------
    const daysMatch = lower.match(
      /(\d)\s*(?:days?\s*(?:a|per)?\s*week|x\s*\/?\s*wk|lifting days|training days)/
    );
    if (daysMatch) {
      const d = Math.max(1, Math.min(7, parseInt(daysMatch[1], 10)));
      changes.push({
        label: 'Lifting Days/Wk',
        before: `${next.profile.weeklyLiftingDays} days`,
        after: `${d} days`,
      });
      next.profile.weeklyLiftingDays = d;
      mutatedDoc = true;
    }

    if (/\b(push pull legs|ppl)\b/.test(lower)) {
      const built = buildSplitDays('ppl', Math.max(3, next.profile.weeklyLiftingDays), next);
      changes.push({ label: 'Training Split', before: next.activePlan.splitName, after: built.splitName });
      next.activePlan.splitName = built.splitName;
      next.activePlan.splitDays = built.splitDays;
      next.activePlan.trainingReasons = built.reasons;
      mutatedDoc = true;
    } else if (/\b(upper\s*\/?\s*lower|upper lower)\b/.test(lower)) {
      const built = buildSplitDays('upper_lower', Math.max(4, next.profile.weeklyLiftingDays), next);
      changes.push({ label: 'Training Split', before: next.activePlan.splitName, after: built.splitName });
      next.activePlan.splitName = built.splitName;
      next.activePlan.splitDays = built.splitDays;
      next.activePlan.trainingReasons = built.reasons;
      mutatedDoc = true;
    } else if (/\b(full body|fullbody)\b/.test(lower)) {
      const built = buildSplitDays('full_body', Math.min(4, Math.max(2, next.profile.weeklyLiftingDays)), next);
      changes.push({ label: 'Training Split', before: next.activePlan.splitName, after: built.splitName });
      next.activePlan.splitName = built.splitName;
      next.activePlan.splitDays = built.splitDays;
      next.activePlan.trainingReasons = built.reasons;
      mutatedDoc = true;
    }

    if (/\b(home gym|home garage|garage)\b/.test(lower)) {
      const target = next.gymProfiles.find((g) => g.name.toLowerCase().includes('home'));
      if (target) {
        changes.push({ label: 'Gym Profile', before: next.activeGymProfileId, after: target.name });
        next.activeGymProfileId = target.id;
        mutatedDoc = true;
      }
    } else if (/\b(commercial gym|full gym)\b/.test(lower)) {
      const target = next.gymProfiles.find((g) => g.name.toLowerCase().includes('commercial'));
      if (target) {
        changes.push({ label: 'Gym Profile', before: next.activeGymProfileId, after: target.name });
        next.activeGymProfileId = target.id;
        mutatedDoc = true;
      }
    } else if (/\b(travel|bodyweight only|hotel)\b/.test(lower)) {
      const target = next.gymProfiles.find((g) => g.name.toLowerCase().includes('travel'));
      if (target) {
        changes.push({ label: 'Gym Profile', before: next.activeGymProfileId, after: target.name });
        next.activeGymProfileId = target.id;
        mutatedDoc = true;
      }
    }

    // -----------------------------------------------------------------------
    // 7. DIETARY GUARDRAILS, ALLERGIES, MICRONUTRIENTS & LIFESTYLE
    // -----------------------------------------------------------------------
    if (/\b(lacto.?veg|vegetarian|vegan|omnivore|pescatarian)\b/.test(lower)) {
      let pattern: DietaryPattern = next.profile.dietaryPattern;
      let strict = next.profile.strictNoMeatFishEggs;
      if (/\bvegan\b/.test(lower)) {
        pattern = 'vegan';
        strict = true;
      } else if (/\b(lacto.?veg|vegetarian)\b/.test(lower)) {
        pattern = 'vegetarian_dairy';
        strict = true;
      } else if (/\bpescatarian\b/.test(lower)) {
        pattern = 'pescatarian';
        strict = false;
      } else if (/\bomnivore\b/.test(lower)) {
        pattern = 'omnivore';
        strict = false;
      }
      changes.push({
        label: 'Dietary Pattern',
        before: next.profile.dietaryPattern,
        after: `${pattern}${strict ? ' (No meat/fish/eggs)' : ''}`,
      });
      next.profile.dietaryPattern = pattern;
      next.profile.strictNoMeatFishEggs = strict;
      mutatedDoc = true;
    }

    const allergyMatch = prompt.match(/(?:add allergy|allergic to|exclude)\s+([a-zA-Z ,-]{2,40})/i);
    if (allergyMatch) {
      const items = allergyMatch[1]
        .split(/,|and/i)
        .map((s) => s.trim())
        .filter(Boolean);
      const merged = Array.from(new Set([...next.profile.allergies, ...items]));
      changes.push({
        label: 'Allergies',
        before: next.profile.allergies.join(', ') || 'None',
        after: merged.join(', '),
      });
      next.profile.allergies = merged;
      mutatedDoc = true;
    }

    if (/\b(pin|track|prioritize|focus)\b/.test(lower)) {
      const matchedMicros = MICRONUTRIENTS.filter(
        (m) =>
          lower.includes(m.name.toLowerCase()) ||
          lower.includes(m.shortName.toLowerCase()) ||
          lower.includes(m.key.replace(/_/g, ' '))
      );
      if (matchedMicros.length > 0) {
        const added = matchedMicros.map((m) => m.key);
        next.priorityMicronutrients = Array.from(new Set([...next.priorityMicronutrients, ...added]));
        changes.push({
          label: 'Pinned Micros',
          before: `${userDoc.priorityMicronutrients.length} pinned`,
          after: `Added ${matchedMicros.map((m) => m.shortName).join(', ')}`,
        });
        mutatedDoc = true;
      }
    }

    if (/\bcycle\s*(tracking|tag|phase)\b/.test(lower)) {
      const enable = /\b(on|enable|turn on|yes|show)\b/.test(lower)
        ? true
        : /\b(off|disable|turn off|no|hide)\b/.test(lower)
          ? false
          : !next.cycleTrackingEnabled;
      changes.push({
        label: 'Cycle Tracking',
        before: next.cycleTrackingEnabled ? 'On' : 'Off',
        after: enable ? 'On' : 'Off',
      });
      next.cycleTrackingEnabled = enable;
      mutatedDoc = true;
    }

    const stepGoalMatch = lower.match(
      /(?:step goal|daily steps? target|baseline steps?)\s*(?:to|at|=|:)?\s*(\d{4,5})/
    );
    if (stepGoalMatch) {
      const stepsTarget = parseInt(stepGoalMatch[1], 10);
      changes.push({
        label: 'Step Target',
        before: `${getStepGoal(next.expenditureModifiers).toLocaleString()} steps`,
        after: `${stepsTarget.toLocaleString()} steps`,
      });
      setStepGoal(next.expenditureModifiers, stepsTarget);
      next.profile.dailyStepBracket =
        stepsTarget >= 10000
          ? '10k+'
          : stepsTarget >= 7000
            ? '7k-10k'
            : stepsTarget >= 4000
              ? '4k-7k'
              : '<4k';
      mutatedDoc = true;
    }
  }

  // -------------------------------------------------------------------------
  // 8. INSTANT LOGGING VIA CHAT (Weight, Steps, Water, Cardio, Quick Add Food)
  // -------------------------------------------------------------------------
  const logWeightMatch = lower.match(
    /(?:log|record|weighed|weigh)\s*(?:my\s*)?(?:weight|in|at)?\s*(\d{2,3}(?:\.\d)?)\s*(lb|lbs|kg)?/
  );
  if (logWeightMatch && !goalWtMatch) {
    const val = parseFloat(logWeightMatch[1]);
    const unit = logWeightMatch[2] || (unitSystem === 'imperial' ? 'lb' : 'kg');
    const kg = unit.startsWith('lb') ? Math.round(val * LBS_TO_KG * 100) / 100 : val;
    logActions.weighInKg = kg;
    next.profile.currentWeightKg = kg;
    mutatedDoc = true;
    changes.push({
      label: 'Logged Weigh-In',
      before: formatWeight(userDoc.profile.currentWeightKg, unitSystem),
      after: `${formatWeight(kg, unitSystem)} (EMA updated)`,
    });
  }

  const logStepsMatch = lower.match(/(?:log|walked|did|hit)\s*(\d{3,5})\s*steps/);
  if (logStepsMatch) {
    const steps = parseInt(logStepsMatch[1], 10);
    logActions.steps = steps;
    changes.push({ label: 'Today Steps', before: 'Updated', after: `${steps.toLocaleString()} steps` });
  }

  const logWaterMatch = lower.match(/(?:log|drank|add)\s*(\d{2,4})\s*(ml|l|oz)\s*(?:of\s*)?water/);
  if (logWaterMatch) {
    const amt = parseFloat(logWaterMatch[1]);
    const u = logWaterMatch[2];
    const ml = u === 'l' ? Math.round(amt * 1000) : u === 'oz' ? Math.round(amt * 29.57) : Math.round(amt);
    logActions.waterDeltaMl = ml;
    changes.push({ label: 'Hydration Logged', before: 'Today', after: `+${ml} ml` });
  }

  const quickAddMatch = lower.match(
    /(?:quick add|log)\s+(\d{2,4})\s*(?:kcal|cal|calories)(?:\s+(\d{1,3})p)?(?:\s+(\d{1,3})c)?(?:\s+(\d{1,3})f)?/
  );
  if (quickAddMatch) {
    const kcal = parseInt(quickAddMatch[1], 10);
    const p = quickAddMatch[2] ? parseInt(quickAddMatch[2], 10) : Math.round((kcal * 0.25) / 4);
    const c = quickAddMatch[3] ? parseInt(quickAddMatch[3], 10) : Math.round((kcal * 0.45) / 4);
    const f = quickAddMatch[4] ? parseInt(quickAddMatch[4], 10) : Math.round((kcal * 0.3) / 9);
    logActions.quickAdd = {
      label: 'AI Chat Quick Log',
      calories: kcal,
      proteinG: p,
      carbsG: c,
      fatG: f,
    };
    changes.push({
      label: 'Food Logged',
      before: 'Today',
      after: `+${kcal} kcal (${p}P / ${c}C / ${f}F)`,
    });
  }

  const cardioMatch = lower.match(
    /(?:log|did)\s*(\d{1,3})\s*(?:min|mins|minutes)\s*(?:of\s*)?(incline walk|walk|run|running|cycling|bike|rowing|hiit|elliptical|yoga)/
  );
  if (cardioMatch) {
    const mins = parseInt(cardioMatch[1], 10);
    const kind = cardioMatch[2];
    const modality: CardioEntry['modality'] = kind.includes('run')
      ? 'running'
      : kind.includes('cyc') || kind.includes('bike')
        ? 'indoor_cycling'
        : kind.includes('row')
          ? 'rowing'
          : kind.includes('hiit')
            ? 'hiit'
            : kind.includes('ellip')
              ? 'elliptical'
              : kind.includes('yoga')
                ? 'yoga_mobility'
                : 'incline_walk';
    logActions.cardio = { modality, durationMinutes: mins };
    changes.push({ label: 'Cardio Logged', before: 'Today', after: `${mins} min ${kind}` });
  }

  // -------------------------------------------------------------------------
  // 9. IF MUTATION OCCURRED, RETURN APPLIED LIVE DIFF
  // -------------------------------------------------------------------------
  const hasLogActions = Object.keys(logActions).length > 0;
  if (mutatedDoc || hasLogActions) {
    const [was, now] = [userDoc, next].map(({ macroTargets: m, activePlan: p }) =>
      [m.calories, m.carbsG, p.calorieCyclingEnabled, p.trainingDayDeltaKcal, p.restDayDeltaKcal].join()
    );
    if (was !== now) {
      // Training and rest days have their own targets, which must move with the base (LL-032).
      Object.assign(
        next.macroTargets,
        resolveCycledDayTargets(
          next.activePlan,
          next.macroTargets,
          Math.max(floorKcal, next.macroTargets.safetyFloorKcal || 0)
        )
      );
    }
    next.updatedAt = Date.now();
    return {
      reply: `Done. ${changes.length > 1 ? `I made ${changes.length} changes` : 'I made that change'}, and you can undo ${changes.length > 1 ? 'them' : 'it'} any time.`,
      changes,
      nextUserDoc: mutatedDoc ? next : undefined,
      logActions: hasLogActions ? logActions : undefined,
    };
  }

  // -------------------------------------------------------------------------
  // 10. FULL LIVE APP-DATA REFERENCING Q&A (NUTRITION, MICROS, WEIGHT, FITNESS, PROFILE)
  // -------------------------------------------------------------------------
  const live = buildLiveAppTelemetry(userDoc, appContext);
  const wtDeltaDisp = (
    unitSystem === 'imperial' ? live.trendDeltaKg * KG_TO_LBS : live.trendDeltaKg
  ).toFixed(1);
  const wtUnit = unitSystem === 'imperial' ? 'lb' : 'kg';

  // A) Micronutrient / Vitamin / Mineral / Specific Nutrient query
  const specificMicro = MICRONUTRIENTS.find(
    (m) =>
      lower.includes(m.name.toLowerCase()) ||
      (m.shortName.length >= 3 && lower.includes(m.shortName.toLowerCase())) ||
      lower.includes(m.key.replace(/_/g, ' '))
  );
  if (
    specificMicro ||
    /\b(micro|micronutrient|vitamin|mineral|dri|deficien|low on|nutrient|amino|omega|fiber)\b/.test(
      lower
    )
  ) {
    if (specificMicro) {
      const row = live.allMicroRows.find((r) => r.definition.key === specificMicro.key);
      if (row) {
        const contribText =
          row.topContributors.length > 0
            ? `Top sources today: ${row.topContributors.map((c) => `${c.foodName} (${c.amount} ${row.definition.unit})`).join(', ')}.`
            : 'No logged food sources for this nutrient yet today.';
        return {
          reply: `${row.definition.name} (${formatShortDate(live.dateKey)}): ${row.intake.toLocaleString(undefined, { maximumFractionDigits: 1 })} / ${row.target} ${row.definition.unit} (${row.percentOfDri}% of your ${userDoc.profile.age}y ${userDoc.profile.sex} DRI).\n\n${contribText}\n\n${row.definition.description}`,
          changes: [],
          references: [
            { label: row.definition.shortName, value: `${row.percentOfDri}% DRI`, accent: 'var(--color-carbs)' },
            { label: '84 Micros Avg', value: `${live.microReport.overallCoveragePct}%`, accent: 'var(--color-calories)' },
          ],
        };
      }
    }

    const pinnedSummary = live.pinnedMicroRows
      .slice(0, 6)
      .map((r) => `• ${r.definition.name}: ${r.percentOfDri}% (${r.intake.toFixed(1)}/${r.target} ${r.definition.unit})`)
      .join('\n');
    const lowestSummary = live.lowestMicroRows
      .slice(0, 4)
      .map((r) => `${r.definition.shortName} (${r.percentOfDri}%)`)
      .join(', ');
    const foodHint = userDoc.profile.strictNoMeatFishEggs
      ? 'Lacto-vegetarian boosters: Greek yogurt, paneer, fortified soy milk, lentils, spinach, pumpkin seeds, chia/flax, or nutritional yeast.'
      : 'Consider nutrient-dense whole foods to close these gaps.';

    return {
      reply: `Your 84-micronutrient lab coverage for ${formatShortDate(live.dateKey)} is ${live.microReport.overallCoveragePct}% overall.\n\nPinned Priorities:\n${pinnedSummary || '• None pinned yet'}\n\nLowest today: ${lowestSummary}.\n${foodHint}`,
      changes: [],
      references: [
        { label: '84 Micros', value: `${live.microReport.overallCoveragePct}% DRI`, accent: 'var(--color-carbs)' },
        { label: 'Pinned', value: `${live.pinnedMicroRows.length} tracked`, accent: 'var(--color-calories)' },
      ],
    };
  }

  // B) Meals / Food Log / Remaining Macros / What did I eat?
  if (/\b(eat|ate|meal|food log|food|remaining|left|macros?|protein|carbs?|calories|hungry|snack)\b/.test(lower)) {
    const mealsList =
      live.todayLog && live.todayLog.meals.length > 0
        ? live.todayLog.meals
            .slice(0, 6)
            .map((m) => `• ${m.name} (${m.calories} kcal • ${Math.round(m.proteinG)}P / ${Math.round(m.carbsG)}C / ${Math.round(m.fatG)}F)`)
            .join('\n')
        : '• No meals logged yet for this date.';
    const remLine =
      live.remCal >= 0
        ? `Remaining today: ${live.remCal} kcal (${Math.max(0, live.remP)}g P • ${Math.max(0, live.remC)}g C • ${Math.max(0, live.remF)}g F).`
        : `Logged ${Math.abs(live.remCal)} kcal above your ${live.targetMacros.calories} kcal target (adherence-neutral — tomorrow stays on track!).`;
    const suggestion =
      live.remP > 20
        ? userDoc.profile.strictNoMeatFishEggs
          ? 'Easy lacto-vegetarian protein idea: 200g 0% Greek yogurt + whey isolate or 150g grilled paneer/tofu.'
          : 'Easy high-protein option: Greek yogurt bowl or whey shake.'
        : 'Your protein intake is right on target!';

    return {
      reply: `Food Log for ${formatShortDate(live.dateKey)}:\nConsumed: ${live.totals.calories} / ${live.targetMacros.calories} kcal (${Math.round(live.totals.proteinG)}P / ${Math.round(live.totals.carbsG)}C / ${Math.round(live.totals.fatG)}F)\n${remLine}\n\nLogged Meals:\n${mealsList}\n\n${suggestion}`,
      changes: [],
      references: [
        { label: 'Calories', value: `${live.totals.calories}/${live.targetMacros.calories}`, accent: 'var(--color-calories)' },
        { label: 'Protein', value: `${Math.round(live.totals.proteinG)}/${live.targetMacros.proteinG}g`, accent: 'var(--color-protein)' },
        { label: 'Carbs', value: `${Math.round(live.totals.carbsG)}/${live.targetMacros.carbsG}g`, accent: 'var(--color-carbs)' },
        { label: 'Fat', value: `${Math.round(live.totals.fatG)}/${live.targetMacros.fatG}g`, accent: 'var(--color-fat)' },
      ],
    };
  }

  // C) Weight Trend / Expenditure / TDEE / Check-In
  if (/\b(weight|trend|ema|tdee|expenditure|burn|check.?in|losing|gaining|scale|progress)\b/.test(lower)) {
    const checkInText = live.latestCheckIn
      ? `Last check-in (${formatShortDate(live.latestCheckIn.date)}): TDEE ${live.latestCheckIn.previousTDEE} → ${live.latestCheckIn.newTDEE} kcal.`
      : `Next check-in is scheduled for ${userDoc.activePlan.checkInDay}.`;
    return {
      reply: `Weight & Expenditure Telemetry:\n• Latest Scale Weight: ${formatWeight(live.latestWeightKg, unitSystem)}\n• EMA Trend Weight: ${formatWeight(live.latestTrendKg, unitSystem)} (${live.trendDeltaKg >= 0 ? '+' : ''}${wtDeltaDisp} ${wtUnit} over window)\n• Adaptive TDEE: ${live.adaptive.estimatedTDEE} kcal/day (${live.adaptive.confidenceScore}% confidence across ${live.adaptive.loggedDaysCount} intake days & ${live.adaptive.weighInDaysCount} weigh-ins)\n• ${checkInText}`,
      changes: [],
      references: [
        { label: 'EMA Trend', value: formatWeight(live.latestTrendKg, unitSystem), accent: 'var(--color-trend)' },
        { label: 'TDEE', value: `${live.adaptive.estimatedTDEE} kcal`, accent: 'var(--color-expenditure)' },
        { label: 'Confidence', value: `${live.adaptive.confidenceScore}%`, accent: 'var(--color-calories)' },
      ],
    };
  }

  // D) Fitness / Workouts / Volume / PRs / Muscles / Gym / Steps / Cardio
  if (
    /\b(workouts?|train(?:ing)?|lift(?:ing)?|split|volume|mev|mav|mrv|muscles?|sets?|prs?|records?|gym|equipment|steps?|cardio|water|hydrat\w*)\b/.test(
      lower
    )
  ) {
    const recentStr =
      live.recentWorkouts.length > 0
        ? live.recentWorkouts
            .slice(0, 3)
            .map(
              (w) =>
                `• ${w.splitDayName} (${formatShortDate(w.date)}) — ${w.hardSetsCount} hard sets, ${formatVolume(w.totalVolumeKg, unitSystem)}`
            )
            .join('\n')
        : '• No workouts logged yet.';
    const needSets =
      live.belowMevMuscles.length > 0
        ? `Muscles below MEV this week: ${live.belowMevMuscles.slice(0, 5).map((m) => `${m.label} (${m.completedSets}/${m.mev})`).join(', ')}.`
        : 'All tracked muscle groups are at or above MEV this week!';
    const prText =
      live.allPrs.length > 0 ? `Recent PRs: ${live.allPrs.slice(0, 3).join(', ')}.` : 'No PRs logged yet.';

    return {
      reply: `Fitness & Movement Telemetry:\n• Active Split: ${userDoc.activePlan.splitName} (${userDoc.profile.weeklyLiftingDays} days/wk) • Gym: ${live.activeGym?.name || 'Default'} (${live.activeGym?.equipment.length || 0} gear items)\n• Weekly Volume: ${live.weeklyHardSets} hard sets (${live.optimalMuscles.length} muscle groups in optimal MEV–MRV)\n• Today Activity: ${live.todaySteps.toLocaleString()} / ${getStepGoal(userDoc.expenditureModifiers).toLocaleString()} steps • ${live.todayCardioMins}m cardio • ${live.todayWaterMl} ml water\n\nRecent Sessions:\n${recentStr}\n\n${needSets}\n${prText}`,
      changes: [],
      references: [
        { label: 'Hard Sets', value: `${live.weeklyHardSets}/wk`, accent: 'var(--color-trend)' },
        { label: 'Steps', value: live.todaySteps.toLocaleString(), accent: 'var(--color-carbs)' },
        { label: 'Water', value: `${live.todayWaterMl} ml`, accent: 'var(--color-calories)' },
      ],
    };
  }

  // E) Full Daily Summary / Profile / Goals / Status
  if (/\b(today|summary|summarize|status|how am i|dashboard|profile|goal|preference|everything|overview)\b/.test(lower)) {
    const goalWtStr = userDoc.profile.goalWeightKg
      ? formatWeight(userDoc.profile.goalWeightKg, unitSystem)
      : 'Not set';
    return {
      reply: `Full Live Snapshot for ${userDoc.profile.displayName} (${formatShortDate(live.dateKey)}):\n• Goal: ${GOAL_LABELS[userDoc.activePlan.goal]} (${userDoc.programMode}) • Age ${userDoc.profile.age} • Target Weight: ${goalWtStr}\n• Nutrition: ${live.totals.calories}/${live.targetMacros.calories} kcal (${Math.round(live.totals.proteinG)}/${live.targetMacros.proteinG}P • ${Math.round(live.totals.carbsG)}/${live.targetMacros.carbsG}C • ${Math.round(live.totals.fatG)}/${live.targetMacros.fatG}F)\n• Weight & TDEE: EMA ${formatWeight(live.latestTrendKg, unitSystem)} (${live.trendDeltaKg >= 0 ? '+' : ''}${wtDeltaDisp} ${wtUnit}) • TDEE ${live.adaptive.estimatedTDEE} kcal\n• 84 Micronutrients: ${live.microReport.overallCoveragePct}% daily DRI coverage\n• Fitness: ${userDoc.activePlan.splitName} • ${live.weeklyHardSets} hard sets/wk • ${live.todaySteps.toLocaleString()} steps • ${live.todayWaterMl} ml water${userDoc.activePlan.safetyNote ? `\n• Coach Note: ${userDoc.activePlan.safetyNote}` : ''}`,
      changes: [],
      references: [
        { label: 'Today', value: `${live.totals.calories}/${live.targetMacros.calories} kcal`, accent: 'var(--color-calories)' },
        { label: 'EMA Trend', value: formatWeight(live.latestTrendKg, unitSystem), accent: 'var(--color-trend)' },
        { label: '84 Micros', value: `${live.microReport.overallCoveragePct}%`, accent: 'var(--color-carbs)' },
        { label: 'Hard Sets', value: `${live.weeklyHardSets}/wk`, accent: 'var(--color-fat)' },
      ],
    };
  }

  // Helpful fallback referencing live app state
  const curLb = Math.round(userDoc.profile.currentWeightKg * KG_TO_LBS);
  return {
    reply: `I have full access to your live Dashboard, Food Log (${live.totals.calories}/${live.targetMacros.calories} kcal), 84 Micronutrients (${live.microReport.overallCoveragePct}% DRI), Weight Trend (${formatWeight(live.latestTrendKg, unitSystem)}), Workouts (${live.weeklyHardSets} hard sets/wk), and Profile.\n\nAsk me anything or tell me to customize:\n• "How am I doing today?" or "What did I eat today?"\n• "What micronutrients am I low on?" or "Check my Vitamin D"\n• "How is my weight trend & TDEE?" or "Which muscles need more sets?"\n• "Set calories to 2350 and protein to 180g"\n• "Switch goal to lose weight and goal weight to ${Math.max(110, curLb - 8)} lb"\n• "Switch split to Push Pull Legs 5 days a week"`,
    changes: [],
    references: [
      { label: 'Calories', value: `${live.totals.calories}/${live.targetMacros.calories}`, accent: 'var(--color-calories)' },
      { label: 'EMA', value: formatWeight(live.latestTrendKg, unitSystem), accent: 'var(--color-trend)' },
      { label: '84 Micros', value: `${live.microReport.overallCoveragePct}%`, accent: 'var(--color-carbs)' },
    ],
  };
}
