import { reconcileSafeMacroTargets, resolveSafetyFloor, setCalorieCycling } from '@/lib/adaptiveEngine';
import { weighInGoal } from '@/lib/habitEngine';
import { resolveDailyWaterTargetMl } from '@/lib/hydrationEngine';
import {
  buildUserDocumentFromOnboarding,
  getVisibleOnboardingNodes,
  hydrateVisibleDefaults,
  type OnboardingAnswers,
} from '@/lib/onboardingEngine';
import { getStepGoal } from '@/lib/stepGoal';
import type { PlanReason, StartingPoint, UserDocument, WeeklyCheckIn } from '@/types';
import { formatShortDate } from '@/utils/date';
import { formatWater } from '@/utils/units';

// ============================================================================
// WHERE THE NUMBERS COME FROM
// ============================================================================

export interface ExplainedNumber extends PlanReason {
  value: string;
}

export interface PlanExplanation {
  /** How the daily burn adds up. Empty when setup's sums are not known any more. */
  burn: ExplainedNumber[];
  food: ExplainedNumber[];
  day: ExplainedNumber[];
  /** The goal was changed without working the calories out again */
  goalMoved: boolean;
}

const whole = (n: number) => Math.round(n).toLocaleString('en-US');
const signed = (n: number) => `${n < 0 ? '−' : '+'}${whole(Math.abs(n))}`;

/** The builder run again on this person's answers, with the goal they have now. */
function rebuild(doc: UserDocument, answers: OnboardingAnswers): UserDocument {
  return buildUserDocumentFromOnboarding(doc.uid, '', '', { ...answers, age: doc.profile.age });
}

/** Setup's own sums. Plans from before they were saved are worked out again, and only trusted if they match. */
function startingPointOf(doc: UserDocument): StartingPoint | undefined {
  if (doc.activePlan.startingPoint) return doc.activePlan.startingPoint;
  const again = rebuild(doc, doc.onboardingAnswers ?? {}).activePlan;
  return again.initialTDEE === doc.activePlan.initialTDEE ? again.startingPoint : undefined;
}

/**
 * Every number in the plan with its reason. A reason is only given while it is still true: once a
 * number has moved, it says what moved it, or just that it has changed.
 */
export function explainPlan(
  doc: UserDocument,
  checkIns: Record<string, WeeklyCheckIn>,
  /** The burn every other screen shows today */
  burnNow: number
): PlanExplanation {
  const { activePlan, macroTargets, onboardingAnswers = {}, profile } = doc;
  const start = startingPointOf(doc);
  const checkIn = Object.values(checkIns)
    .filter((c) => c.status === 'accepted')
    .sort((a, b) => b.date.localeCompare(a.date))[0];

  const why = (key: 'calories' | 'proteinG' | 'carbsG' | 'fatG', reason?: string): string => {
    if (start && reason && macroTargets[key] === start[key]) return reason;
    if (checkIn && macroTargets[key] === checkIn.newMacroTargets[key]) {
      return `From your check-in on ${formatShortDate(checkIn.date)}`;
    }
    return start ? 'Changed since setup, by you, a new goal or Coach' : 'Your target now';
  };

  const learned = doc.currentTDEE - activePlan.initialTDEE;
  const burn: ExplainedNumber[] = start
    ? start.burn.map((part, i) => ({
        title: part.title,
        detail: part.detail,
        value: i === 0 ? whole(part.kcal) : signed(part.kcal),
      }))
    : [];
  if (start && learned !== 0) {
    burn.push({
      title: checkIn ? 'Learned from your logs' : 'Changed since setup',
      detail: checkIn ? 'What your food and weight showed at check-ins' : 'Your burn was updated after setup',
      value: signed(learned),
    });
  }

  if (start && burnNow !== doc.currentTDEE) {
    burn.push({
      title: 'Your last two weeks',
      detail: 'From your food, weight and steps since then',
      value: signed(burnNow - doc.currentTDEE),
    });
  }

  // The target only moves at a check-in, so it can lag behind the burn shown above it
  const burnMoved = Math.abs(burnNow - activePlan.initialTDEE) >= 50;
  const caloriesWhy =
    start && burnMoved
      ? `At setup: ${start.caloriesWhy.charAt(0).toLowerCase()}${start.caloriesWhy.slice(1)}. Your burn has moved since, so your next check-in may change this`
      : start?.caloriesWhy;

  const goalMoved = Boolean(start && start.goal !== activePlan.goal && macroTargets.calories === start.calories);
  const food: ExplainedNumber[] = [
    {
      title: 'Calories',
      detail: goalMoved ? 'Still set for the goal you had before' : why('calories', caloriesWhy),
      value: whole(macroTargets.calories),
    },
    { title: 'Protein', detail: why('proteinG', start?.proteinWhy), value: `${macroTargets.proteinG}g` },
    { title: 'Fat', detail: why('fatG', start?.carbFatWhy), value: `${macroTargets.fatG}g` },
    { title: 'Carbs', detail: 'What is left after protein and fat', value: `${macroTargets.carbsG}g` },
    {
      title: 'The least you eat',
      detail:
        profile.age < 18
          ? 'Your plan never goes lower. It is higher while you are growing'
          : 'Your plan never goes lower, so your body gets what it needs',
      value: whole(resolveSafetyFloor(doc)),
    },
  ];
  if (activePlan.calorieCyclingEnabled) {
    food.push({
      title: 'Training days and rest days',
      detail: 'You chose to eat more when you train',
      value: `${signed(activePlan.trainingDayDeltaKcal)}, ${signed(activePlan.restDayDeltaKcal)}`,
    });
  }

  const steps = getStepGoal(doc.expenditureModifiers);
  const day: ExplainedNumber[] = [
    {
      title: 'Steps',
      detail:
        steps > doc.expenditureModifiers.baselineSteps
          ? 'Your normal day, plus the extra walking you asked for'
          : 'What a normal day looks like for you',
      value: whole(steps),
    },
    {
      title: 'Water',
      detail:
        profile.waterTargetMl === undefined && onboardingAnswers.hydrationBaseline !== undefined
          ? 'From how much you usually drink'
          : profile.waterTargetMl === undefined
            ? 'From your weight'
            : 'The goal you set',
      value: formatWater(resolveDailyWaterTargetMl(doc), profile.unitSystem),
    },
    {
      title: 'Weigh-ins',
      detail: 'From how often you want to weigh in',
      value: `${weighInGoal(onboardingAnswers.weighInFrequency)} a week`,
    },
  ];

  return { burn, food, day, goalMoved };
}

// ============================================================================
// CHANGING THE ANSWERS BEHIND THEM
// ============================================================================

/** Answers that can be changed on their own. Goal, pace and body data have their own places. */
export const FOOD_QUESTION_IDS = [
  'dailyStepBracket',
  'exerciseFrequency',
  'weeklyCardioMinutes',
  'cardioExperience',
  'proteinPreference',
  'carbFatRatio',
  'calorieFloorPreference',
  'calorieCycling',
  'mealsPerDay',
  'primaryChallenge',
  'periWorkoutFueling',
  'hydrationBaseline',
  'neatGranularFocus',
  'weighInFrequency',
];

/** Their answers, with what they have changed elsewhere since setup. */
export function foodAnswersFromDoc(doc: UserDocument): OnboardingAnswers {
  return hydrateVisibleDefaults({
    ...doc.onboardingAnswers,
    primaryGoal: doc.activePlan.goal,
    trainingMode: doc.profile.trainingMode,
    calorieCycling: doc.activePlan.calorieCyclingEnabled ? 'shift' : 'even',
  });
}

export const foodQuestions = (answers: OnboardingAnswers) => {
  const visible = getVisibleOnboardingNodes(answers);
  return FOOD_QUESTION_IDS.flatMap((id) => visible.find((n) => n.id === id) ?? []);
};

/**
 * Moves the numbers by what the changed answers are worth, so check-ins, a new goal and changes made by
 * hand all stay. Training, weight and logs are not touched.
 */
export function rebuildNumbers(doc: UserDocument, answers: OnboardingAnswers): UserDocument {
  const before = foodAnswersFromDoc(doc);
  const changed = (id: string) => JSON.stringify(before[id]) !== JSON.stringify(answers[id]);
  if (!FOOD_QUESTION_IDS.some(changed)) return doc;

  const was = rebuild(doc, before);
  const now = rebuild(doc, answers);
  const moved = (key: 'calories' | 'proteinG' | 'fatG') =>
    doc.macroTargets[key] + now.macroTargets[key] - was.macroTargets[key];
  const burnMoved = now.activePlan.initialTDEE - was.activePlan.initialTDEE;
  const start = startingPointOf(doc);

  const next: UserDocument = {
    ...doc,
    onboardingAnswers: answers,
    profile: { ...doc.profile },
    currentTDEE: doc.currentTDEE + burnMoved,
    expenditureModifiers: { ...doc.expenditureModifiers },
    activePlan: {
      ...doc.activePlan,
      initialTDEE: doc.activePlan.initialTDEE + burnMoved,
      // Only explained when setup's sums still fit this plan
      startingPoint:
        start && doc.activePlan.initialTDEE + burnMoved === now.activePlan.initialTDEE
          ? now.activePlan.startingPoint
          : undefined,
    },
    macroTargets: {
      ...doc.macroTargets,
      safetyFloorKcal: changed('calorieFloorPreference')
        ? now.macroTargets.safetyFloorKcal
        : doc.macroTargets.safetyFloorKcal,
    },
  };

  const targetsMoved = (['calories', 'proteinG', 'fatG'] as const).some((k) => moved(k) !== doc.macroTargets[k]);
  if (targetsMoved || changed('calorieFloorPreference')) {
    next.macroTargets = reconcileSafeMacroTargets(next, {
      calories: moved('calories'),
      proteinG: moved('proteinG'),
      fatG: moved('fatG'),
    }).macroTargets;
  }
  if (changed('calorieCycling')) {
    const { calorieCyclingEnabled, trainingDayDeltaKcal, restDayDeltaKcal } = now.activePlan;
    setCalorieCycling(
      next,
      calorieCyclingEnabled ? { trainingDeltaKcal: trainingDayDeltaKcal, restDeltaKcal: restDayDeltaKcal } : null
    );
  }
  if (changed('dailyStepBracket') || changed('neatGranularFocus')) {
    next.profile.dailyStepBracket = now.profile.dailyStepBracket;
    next.expenditureModifiers.baselineSteps = now.expenditureModifiers.baselineSteps;
    next.expenditureModifiers.stepGoal = now.expenditureModifiers.stepGoal;
  }
  // The new answer replaces a goal set by hand
  if (changed('hydrationBaseline')) next.profile.waterTargetMl = undefined;
  return next;
}

/** The numbers the food answers can move, to compare two plans. */
export function targetNumbers(doc: UserDocument): { title: string; value: string }[] {
  const { macroTargets: m, activePlan, profile } = doc;
  return [
    { title: 'Calories', value: whole(m.calories) },
    { title: 'Protein', value: `${m.proteinG}g` },
    { title: 'Fat', value: `${m.fatG}g` },
    { title: 'Carbs', value: `${m.carbsG}g` },
    {
      title: 'Training days, rest days',
      value: activePlan.calorieCyclingEnabled
        ? `${whole(m.trainingDayCalories ?? m.calories)}, ${whole(m.restDayCalories ?? m.calories)}`
        : 'The same',
    },
    { title: 'The least you eat', value: whole(resolveSafetyFloor(doc)) },
    { title: 'Steps', value: whole(getStepGoal(doc.expenditureModifiers)) },
    { title: 'Water', value: formatWater(resolveDailyWaterTargetMl(doc), profile.unitSystem) },
    { title: 'Weigh-ins', value: `${weighInGoal(doc.onboardingAnswers?.weighInFrequency)} a week` },
  ];
}

/** Takes over the numbers only, so anything logged in between stays. */
export const withNumbersFrom = (doc: UserDocument, source: UserDocument): UserDocument => ({
  ...doc,
  onboardingAnswers: source.onboardingAnswers,
  profile: {
    ...doc.profile,
    dailyStepBracket: source.profile.dailyStepBracket,
    waterTargetMl: source.profile.waterTargetMl,
  },
  currentTDEE: source.currentTDEE,
  expenditureModifiers: source.expenditureModifiers,
  macroTargets: source.macroTargets,
  activePlan: {
    ...doc.activePlan,
    initialTDEE: source.activePlan.initialTDEE,
    startingPoint: source.activePlan.startingPoint,
    calorieCyclingEnabled: source.activePlan.calorieCyclingEnabled,
    trainingDayDeltaKcal: source.activePlan.trainingDayDeltaKcal,
    restDayDeltaKcal: source.activePlan.restDayDeltaKcal,
  },
});
