import type {
  ActivePlan,
  BiologicalSex,
  DietaryPattern,
  GymProfile,
  MacroTargets,
  PrimaryGoal,
  ProgramMode,
  StartingPoint,
  TrainingMode,
  UnitSystem,
  UserDocument,
} from '@/types';
import { DEFAULT_GYM_PROFILES } from '@/data/exercises';
import { SPORTS, SPORT_BY_VALUE } from '@/data/sports';
import {
  buildTrainingPlan,
  chooseSplit,
  inferTrainingPlace,
  playsSport,
  resolveEquipment,
  trainingProfileFromAnswers,
  type SplitChoice,
  type TrainingPlan,
} from '@/lib/trainingPlan';
import { kgToLbs } from '@/utils/units';

export type OnboardingStage = 'basics' | 'goal' | 'program';

export type OnboardingInputType =
  | 'single_select'
  | 'multi_select'
  | 'chip_select'
  | 'text'
  | 'number'
  | 'height_wheel'
  | 'weight_ruler'
  | 'dob_wheel'
  | 'body_fat_grid'
  | 'slider'
  | 'toggle';

export interface OnboardingOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
  bodyFatPct?: number;
}

export type OnboardingAnswers = Record<string, unknown>;

export interface OnboardingNode {
  id: string;
  stage: OnboardingStage;
  domain: 'biometrics' | 'goal_pacing' | 'fitness_split' | 'cardio_neat' | 'nutrition_rules';
  inputType: OnboardingInputType;
  visibleIf: (state: OnboardingAnswers) => boolean;
  title: (state: OnboardingAnswers) => string;
  subtitle: (state: OnboardingAnswers) => string;
  infoCallout?: (state: OnboardingAnswers) => string | null;
  contextPill?: (state: OnboardingAnswers) => string | null;
  getOptions?: (state: OnboardingAnswers) => OnboardingOption[];
  getDefault: (state: OnboardingAnswers) => unknown;
  min?: number;
  max?: number;
  step?: number;
  unit?: (state: OnboardingAnswers) => string;
}

export const SAFETY_CALORIE_FLOOR_MALE = 1500;
export const SAFETY_CALORIE_FLOOR_FEMALE = 1200;
export const MAX_SAFE_DEFICIT_KCAL = 1000;

export function getCalorieSafetyFloor(
  sex: BiologicalSex,
  bmrKcal: number,
  age?: number
): number {
  const absoluteMin = sex === 'female' ? SAFETY_CALORIE_FLOOR_FEMALE : SAFETY_CALORIE_FLOOR_MALE;
  // Youth/teens (<18) require a growth-preserving floor (>= 1.05 * BMR)
  if (typeof age === 'number' && age < 18) {
    return Math.max(absoluteMin, Math.round(bmrKcal * 1.05));
  }
  return Math.max(absoluteMin, Math.round(bmrKcal * 0.95));
}

export function isLowBodyFat(sex: BiologicalSex, bodyFatPct?: number): boolean {
  if (typeof bodyFatPct !== 'number' || Number.isNaN(bodyFatPct)) return false;
  return sex === 'male' ? bodyFatPct <= 12 : bodyFatPct <= 20;
}

export function ageFromBirthDate(birthDateIso?: string): number {
  if (!birthDateIso) return 26;
  const parts = birthDateIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 26;
  const [y, m, d] = parts;
  const now = new Date();
  let age = now.getFullYear() - y;
  const mDiff = now.getMonth() + 1 - m;
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < d)) age--;
  return Math.max(5, Math.min(110, age));
}

/**
 * 48-Node Conditional Directed Acyclic Graph (DAG) (34–38 active questions on every standard path):
 * Every setup question, in 3 stages (Basics -> Goal -> Program)
 * PLUS Obsidian's signature deep-coaching questions (sleep, stress/recovery, hydration,
 * tracking experience, adherence challenges, training emphasis, joint sensitivities,
 * cardio modalities, meal timing, supplements, allergies, weigh-in cadence, and 84-micronutrient priorities).
 */
const WEEKDAY_OPTIONS: OnboardingOption[] = [
  { value: '1', label: 'Monday' },
  { value: '2', label: 'Tuesday' },
  { value: '3', label: 'Wednesday' },
  { value: '4', label: 'Thursday' },
  { value: '5', label: 'Friday' },
  { value: '6', label: 'Saturday' },
  { value: '0', label: 'Sunday' },
];

const lifts = (s: OnboardingAnswers) => s.trainingMode !== 'none';
const ownsGear = (s: OnboardingAnswers) =>
  lifts(s) && ['home', 'small_gym'].includes(inferTrainingPlace(s));

export const ALL_ONBOARDING_NODES: OnboardingNode[] = [
  // ==========================================================================
  // STAGE 1: BASICS (you, your body and your days)
  // ==========================================================================
  {
    id: 'sex',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What is your sex?',
    subtitle: () => '',
    getOptions: () => [
      { value: 'female', label: 'Female' },
      { value: 'male', label: 'Male' },
    ],
    getDefault: () => 'male',
  },
  {
    id: 'birthDate',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'dob_wheel',
    visibleIf: () => true,
    title: () => 'When were you born?',
    subtitle: () => '',
    getDefault: () => '1999-06-15',
  },
  {
    id: 'heightCm',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'height_wheel',
    visibleIf: () => true,
    title: () => 'What is your height?',
    subtitle: () => '',
    min: 130,
    max: 225,
    step: 1,
    getDefault: (s) => (s.sex === 'female' ? 165 : 175),
  },
  {
    id: 'currentWeightKg',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'weight_ruler',
    visibleIf: () => true,
    title: () => 'What is your weight?',
    subtitle: () => '',
    min: 38,
    max: 210,
    step: 0.5,
    getDefault: (s) => (s.sex === 'female' ? 60 : 78),
  },
  {
    id: 'weighedMoreHistory',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'single_select',
    visibleIf: () => true,
    title: (s) => {
      const curKg = Number(s.currentWeightKg) || 78;
      const isMetric = s.unitSystem === 'metric';
      const threshold = isMetric
        ? `${Math.round(curKg * 1.12)} kilograms`
        : `${Math.round(kgToLbs(curKg) * 1.12)} pounds`;
      return `Have you ever weighed more than ${threshold}?`;
    },
    subtitle: () => '',
    infoCallout: () =>
      'Past weight can change how much you burn now, so it goes into your starting number.',
    getOptions: () => [
      { value: 'yes', label: 'Yes' },
      { value: 'no', label: 'No' },
      { value: 'not_sure', label: 'Not sure' },
    ],
    getDefault: () => 'no',
  },
  {
    id: 'weightTrend30d',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What has your weight done in the past few weeks?',
    subtitle: () => '',
    getOptions: () => [
      { value: 'losing', label: 'Going down' },
      { value: 'gaining', label: 'Going up' },
      { value: 'stable', label: 'Staying the same' },
      { value: 'not_sure', label: 'Not sure' },
    ],
    getDefault: () => 'stable',
  },
  {
    id: 'bodyFatEstimate',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'body_fat_grid',
    visibleIf: () => true,
    title: () => 'Which one looks most like you?',
    subtitle: () => "This is your body fat. A rough match is fine.",
    getOptions: () => [
      { value: '4', label: '3-4%', bodyFatPct: 4 },
      { value: '6', label: '5-7%', bodyFatPct: 6 },
      { value: '10', label: '8-12%', bodyFatPct: 10 },
      { value: '15', label: '13-17%', bodyFatPct: 15 },
      { value: '20', label: '18-23%', bodyFatPct: 20 },
      { value: '26', label: '24-29%', bodyFatPct: 26 },
      { value: '32', label: '30-34%', bodyFatPct: 32 },
      { value: '37', label: '35-39%', bodyFatPct: 37 },
      { value: '42', label: '40% +', bodyFatPct: 42 },
    ],
    getDefault: (s) => (s.sex === 'female' ? '26' : '15'),
  },
  {
    id: 'dailyStepBracket',
    stage: 'basics',
    domain: 'cardio_neat',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'How active are you?',
    subtitle: () =>
      'Think of a normal day, without workouts.',
    getOptions: () => [
      {
        value: '<4k',
        label: 'Mostly sitting',
        description: 'Under 5,000 steps a day',
      },
      {
        value: '7k-10k',
        label: 'Moving around',
        description: '5,000 to 15,000 steps a day',
      },
      {
        value: '10k+',
        label: 'On my feet all day',
        description: 'More than 15,000 steps a day',
      },
    ],
    getDefault: () => '7k-10k',
  },
  {
    id: 'exerciseFrequency',
    stage: 'basics',
    domain: 'cardio_neat',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'How often do you exercise?',
    subtitle: () =>
      'Count sports, cardio and lifting.',
    getOptions: () => [
      { value: '0', label: 'Not at the moment' },
      { value: '1-3', label: '1 to 3 times a week' },
      { value: '4-6', label: '4 to 6 times a week' },
      { value: '7+', label: '7 or more times a week' },
    ],
    getDefault: () => '4-6',
  },
  {
    id: 'liftingExperience',
    stage: 'basics',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'How long have you been lifting?',
    subtitle: () => '',
    getOptions: () => [
      { value: 'none', label: 'None', description: 'I don’t lift now' },
      {
        value: 'beginner',
        label: 'Beginner',
        description: 'Up to a year',
      },
      {
        value: 'intermediate',
        label: 'Intermediate',
        description: 'One to four years',
      },
      {
        value: 'advanced',
        label: 'Advanced',
        description: 'Four years or more',
      },
    ],
    getDefault: () => 'intermediate',
  },
  {
    id: 'cardioExperience',
    stage: 'basics',
    domain: 'cardio_neat',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'How long have you been doing cardio?',
    subtitle: () => '',
    getOptions: () => [
      { value: 'none', label: 'None', description: 'I don’t do cardio now' },
      {
        value: 'beginner',
        label: 'Beginner',
        description: 'Up to a year',
      },
      {
        value: 'intermediate',
        label: 'Intermediate',
        description: 'One to four years',
      },
      {
        value: 'advanced',
        label: 'Advanced',
        description: 'Four years or more',
      },
    ],
    getDefault: () => 'beginner',
  },
  {
    id: 'sleepHours',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'How long do you sleep?',
    subtitle: () => 'Sleep changes how hungry you get and how well you recover.',
    getOptions: () => [
      { value: '<6', label: 'Under 6 hours' },
      { value: '6-7', label: '6 to 7 hours' },
      { value: '7-8', label: '7 to 8 hours' },
      { value: '8+', label: 'More than 8 hours' },
    ],
    getDefault: () => '7-8',
  },
  {
    id: 'stressLevel',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'How stressful is a normal day?',
    subtitle: () => 'Stress uses up some of what you need to recover from training.',
    getOptions: () => [
      { value: 'low', label: 'Calm', description: 'Plenty left for training' },
      { value: 'moderate', label: 'Busy at times', description: 'Some days are full' },
      { value: 'high', label: 'A lot', description: 'I need short sessions and an easy plan' },
    ],
    getDefault: () => 'moderate',
  },
  {
    id: 'hydrationBaseline',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'How much water do you drink a day?',
    subtitle: () => 'This sets your water goal.',
    getOptions: () => [
      { value: '1500', label: 'Under 50 fl oz (1.5 L)' },
      { value: '2500', label: '50 to 85 fl oz (1.5 to 2.5 L)' },
      { value: '3200', label: '85 to 115 fl oz (2.5 to 3.5 L)' },
      { value: '4000', label: 'Over 115 fl oz (3.5 L)' },
    ],
    getDefault: () => '2500',
  },
  {
    id: 'trackMeasurements',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'toggle',
    visibleIf: () => true,
    title: () => 'Measure your waist and arms too?',
    subtitle: () =>
      'It shows progress the scale misses, like building muscle while losing fat.',
    getDefault: () => true,
  },
  {
    id: 'cycleTrackingEnabled',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'toggle',
    visibleIf: (s) => s.sex === 'female',
    title: () => 'Note your cycle on your days?',
    subtitle: () =>
      'It helps explain changes on the scale and how training feels.',
    getDefault: () => false,
  },

  // ==========================================================================
  // STAGE 2: GOAL (what you want and how fast)
  // ==========================================================================
  {
    id: 'primaryGoal',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What is your goal?',
    subtitle: () => '',
    getOptions: () => [
      { value: 'fat_loss', label: 'Lose weight' },
      { value: 'maintenance', label: 'Stay where I am' },
      { value: 'muscle_gain', label: 'Gain weight' },
      {
        value: 'body_recomp',
        label: 'Lose fat, keep muscle',
        description: 'More food on training days, less on rest days',
      },
      {
        value: 'athletic',
        label: 'Perform better',
        description: 'Fuel for your sport and season',
      },
    ],
    getDefault: () => 'body_recomp',
  },
  {
    id: 'targetTrendWeightKg',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'weight_ruler',
    visibleIf: (s) => s.primaryGoal === 'maintenance',
    title: () => 'What weight do you want to hold?',
    subtitle: () =>
      'Your calories change a little each week to keep you close to it.',
    getDefault: (s) => Number(s.currentWeightKg) || 75,
  },
  {
    id: 'goalWeightKg',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'weight_ruler',
    visibleIf: (s) => s.primaryGoal === 'fat_loss' || s.primaryGoal === 'muscle_gain',
    title: (s) =>
      s.primaryGoal === 'fat_loss'
        ? 'What weight do you want to reach?'
        : 'What weight do you want to grow to?',
    subtitle: () => 'There is no deadline. You can change it any time.',
    getDefault: (s) => {
      const cur = Number(s.currentWeightKg) || 75;
      return s.primaryGoal === 'fat_loss'
        ? Math.round((cur - 5) * 2) / 2
        : Math.round((cur + 4) * 2) / 2;
    },
  },
  {
    id: 'fatLossRatePct',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'slider',
    visibleIf: (s) => s.primaryGoal === 'fat_loss',
    title: () => 'How fast do you want to lose?',
    subtitle: (s) => {
      const bf = s.bodyFatEstimate !== 'unknown' ? Number(s.bodyFatEstimate) : undefined;
      return isLowBodyFat((s.sex as BiologicalSex) || 'male', bf)
        ? 'You are already lean, so this stays at 0.5% a week or less to protect muscle.'
        : 'Slower is easier to keep up. Your calories never go below a safe number.';
    },
    min: 0.25,
    max: 1.0,
    step: 0.05,
    unit: () => '% a week',
    getDefault: (s) => {
      const bf = s.bodyFatEstimate !== 'unknown' ? Number(s.bodyFatEstimate) : undefined;
      return isLowBodyFat((s.sex as BiologicalSex) || 'male', bf) ? 0.4 : 0.6;
    },
  },
  {
    id: 'dietBreakCadenceWeeks',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: (s) => s.primaryGoal === 'fat_loss',
    title: () => 'Do you want breaks from dieting?',
    subtitle: () => 'A week at normal calories helps you keep your strength.',
    getOptions: () => [
      { value: 'none', label: 'No breaks', description: 'Change things at your weekly check-in' },
      { value: '6', label: 'Every 6 weeks', description: 'One easier week, then back to it' },
      { value: '8', label: 'Every 8 weeks', description: 'Longer stretches, fewer breaks' },
      { value: 'weekend_refeed', label: 'One day a week', description: 'More carbs on your hardest training day' },
    ],
    getDefault: () => '8',
  },
  {
    id: 'leanGainRatePct',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'slider',
    visibleIf: (s) => s.primaryGoal === 'muscle_gain',
    title: () => 'How fast do you want to gain?',
    subtitle: () => 'Slower means more of what you gain is muscle.',
    min: 0.15,
    max: 0.4,
    step: 0.05,
    unit: () => '% a week',
    getDefault: () => 0.25,
  },
  {
    id: 'athleticSport',
    stage: 'goal',
    domain: 'fitness_split',
    inputType: 'chip_select',
    visibleIf: () => true,
    title: () => 'Do you play a sport?',
    subtitle: () => 'Your workouts are built around it.',
    getOptions: () => [
      { value: 'none', label: 'No sport' },
      ...SPORTS.map(({ value, label }) => ({ value, label })),
      { value: 'other', label: 'Something else' },
    ],
    getDefault: () => 'none',
  },
  {
    id: 'customSport',
    stage: 'goal',
    domain: 'fitness_split',
    inputType: 'text',
    visibleIf: (s) => s.athleticSport === 'other',
    title: () => 'What do you play?',
    subtitle: () => '',
    getDefault: () => '',
  },
  {
    id: 'sportDemand',
    stage: 'goal',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => s.athleticSport === 'other',
    title: () => 'What does it ask of your body?',
    subtitle: () => 'Pick the closest one.',
    getOptions: () => [
      { value: 'sprint', label: 'Sprinting and quick turns' },
      { value: 'overhead', label: 'Throwing, hitting or swimming' },
      { value: 'endurance', label: 'Going for a long time' },
      { value: 'contact', label: 'Pushing, pulling or grappling' },
    ],
    getDefault: () => 'sprint',
  },
  {
    id: 'sportPosition',
    stage: 'goal',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => Boolean(SPORT_BY_VALUE[String(s.athleticSport)]?.positions),
    title: (s) => (s.athleticSport === 'track' ? 'What is your event?' : 'What position do you play?'),
    subtitle: () => 'Your workouts always cover what it needs most.',
    getOptions: (s) => [
      ...(SPORT_BY_VALUE[String(s.athleticSport)]?.positions ?? []).map(({ value, label }) => ({ value, label })),
      { value: 'any', label: 'A bit of everything' },
    ],
    getDefault: () => 'any',
  },
  {
    id: 'athleticSeasonPhase',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: playsSport,
    title: () => 'Where are you in your season?',
    subtitle: () => 'This sets how much you lift and how fresh you stay.',
    getOptions: () => [
      { value: 'in_season', label: 'In season', description: 'Shorter workouts, so you are ready to play' },
      { value: 'pre_season', label: 'It starts soon', description: 'Heavier lifts to get strong and fast' },
      { value: 'off_season', label: 'Off season', description: 'The most lifting, to build muscle' },
      { value: 'no_season', label: 'No season', description: 'I play all year or for fun' },
    ],
    getDefault: () => 'in_season',
  },
  {
    id: 'sportPracticeDays',
    stage: 'goal',
    domain: 'fitness_split',
    inputType: 'multi_select',
    visibleIf: playsSport,
    title: () => 'Which days do you practice?',
    subtitle: () => 'Hard leg workouts go on other days when they can. Skip this if it changes.',
    getOptions: () => WEEKDAY_OPTIONS,
    getDefault: () => [],
  },
  {
    id: 'sportGameDays',
    stage: 'goal',
    domain: 'fitness_split',
    inputType: 'multi_select',
    visibleIf: (s) => playsSport(s) && s.athleticSeasonPhase === 'in_season',
    title: () => 'Which days do you have games?',
    subtitle: () => 'No lifting on these days, and hard leg work stays away from the day before when it can.',
    getOptions: () => WEEKDAY_OPTIONS,
    getDefault: () => [],
  },
  {
    id: 'trackingExperience',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Have you tracked food before?',
    subtitle: () => '',
    getOptions: () => [
      { value: 'new', label: 'This is new to me', description: 'You add food by photo, barcode or a plain sentence' },
      { value: 'experienced', label: 'Yes', description: 'You also get a shortcut for typing in calories' },
    ],
    getDefault: () => 'experienced',
  },
  {
    id: 'primaryChallenge',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What is hardest about eating well?',
    subtitle: () => 'It changes the meals Coach suggests.',
    getOptions: () => [
      { value: 'protein', label: 'Getting enough protein', description: 'Even harder without meat' },
      { value: 'weekends', label: 'Weekends and eating out', description: 'I want room for social days' },
      { value: 'busy', label: 'No time', description: 'Logging has to be quick' },
      { value: 'snacking', label: 'Hunger at night', description: 'I want food that keeps me full' },
      { value: 'eating_enough', label: 'Eating enough', description: 'I find it hard to gain' },
    ],
    getDefault: () => 'protein',
  },

  // ==========================================================================
  // STAGE 3: PROGRAM (training, food and check-ins)
  // ==========================================================================
  {
    id: 'programMode',
    stage: 'program',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Who sets your numbers?',
    subtitle: () => 'You can switch any time in Plan.',
    getOptions: () => [
      { value: 'coached', label: 'Coach does', description: 'New calories and macros each week, worked out for you' },
      { value: 'collaborative', label: 'We share it', description: 'Coach sets calories, you set the macros' },
      { value: 'manual', label: 'I do', description: 'You set every number yourself' },
    ],
    getDefault: () => 'coached',
  },
  {
    id: 'trainingMode',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What training will you do?',
    subtitle: () => '',
    getOptions: (s) => {
      const opts: OnboardingOption[] = [];
      if (s.primaryGoal !== 'body_recomp') {
        opts.push({ value: 'none', label: 'Nothing hard' });
      }
      opts.push(
        { value: 'strength_hypertrophy', label: 'Lifting' },
        { value: 'sports_endurance', label: 'Cardio' },
        { value: 'hybrid', label: 'Cardio and lifting' }
      );
      return opts;
    },
    getDefault: () => 'strength_hypertrophy',
  },
  {
    id: 'trainingPlace',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: lifts,
    title: () => 'Where do you train?',
    subtitle: () => 'You only get exercises you can do there.',
    getOptions: () => [
      { value: 'gym', label: 'A full gym', description: 'Racks, cables and machines' },
      { value: 'home', label: 'At home', description: 'Next, tell us what you have' },
      { value: 'small_gym', label: 'A small gym', description: 'School, hotel or apartment. Next, tell us what is there' },
      { value: 'outside', label: 'Anywhere, no equipment', description: 'Exercises with just your body' },
    ],
    getDefault: inferTrainingPlace,
  },
  {
    id: 'equipmentList',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'multi_select',
    visibleIf: ownsGear,
    title: (s) => (inferTrainingPlace(s) === 'home' ? 'What do you have at home?' : 'What does your gym have?'),
    subtitle: () => 'Pick everything you can use. Anything you leave out stays out of your plan.',
    getOptions: () => [
      { value: 'dumbbells', label: 'Dumbbells' },
      { value: 'adjustable_bench', label: 'Bench that inclines' },
      { value: 'flat_bench', label: 'Flat bench' },
      { value: 'barbell_rack', label: 'Barbell and rack' },
      { value: 'pullup_bar', label: 'Pull-up bar' },
      { value: 'resistance_bands', label: 'Bands' },
      { value: 'kettlebell', label: 'Kettlebells' },
      { value: 'cables_machines', label: 'Cables and machines' },
      { value: 'weighted_vest', label: 'Weighted vest' },
      { value: 'treadmill', label: 'Treadmill' },
      { value: 'stationary_bike', label: 'Exercise bike' },
    ],
    getDefault: () => [],
  },
  {
    id: 'dumbbellMax',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => ownsGear(s) && resolveEquipment(s).includes('dumbbells'),
    title: () => 'How heavy do your dumbbells go?',
    subtitle: () => 'The heaviest one you have. Light ones mean more reps.',
    getOptions: (s) =>
      s.unitSystem === 'metric'
        ? [
            { value: 'light', label: 'Up to 11 kg' },
            { value: 'medium', label: 'Up to 23 kg' },
            { value: 'heavy', label: 'More than 23 kg' },
          ]
        : [
            { value: 'light', label: 'Up to 25 lb' },
            { value: 'medium', label: 'Up to 50 lb' },
            { value: 'heavy', label: 'More than 50 lb' },
          ],
    getDefault: () => 'medium',
  },
  {
    id: 'weeklyLiftingDays',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'slider',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'How many days will you lift?',
    subtitle: (s) =>
      playsSport(s) && s.athleticSeasonPhase === 'in_season'
        ? 'In season, two is plenty for most people.'
        : 'You get one workout for each day.',
    min: 1,
    max: 7,
    step: 1,
    unit: (s) => (Number(s.weeklyLiftingDays) === 1 ? 'day' : 'days'),
    getDefault: (s) => {
      if (playsSport(s) && s.athleticSeasonPhase === 'in_season') return 2;
      if (playsSport(s) && s.athleticSeasonPhase === 'pre_season') return 3;
      return s.liftingExperience === 'none' || s.liftingExperience === 'beginner' ? 3 : 4;
    },
  },
  {
    id: 'preferredSplit',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: lifts,
    title: () => 'How do you want to split your training?',
    subtitle: () => 'You can change it any time in Train.',
    getOptions: (s) => {
      const { split, why } = chooseSplit(trainingProfileFromAnswers({ ...s, preferredSplit: 'auto' }));
      const name = { full_body: 'full body', upper_lower: 'upper and lower', ppl: 'push, pull, legs' }[split];
      return [
        { value: 'auto', label: `Pick for me: ${name}`, description: `${why}.` },
        { value: 'full_body', label: 'Full body', description: 'Everything in each workout' },
        { value: 'upper_lower', label: 'Upper and lower body', description: 'One day for each, taking turns' },
        { value: 'ppl', label: 'Push, pull, legs', description: 'Chest and shoulders, then back, then legs' },
      ];
    },
    getDefault: () => 'auto',
  },
  {
    id: 'trainingEmphasis',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'What do you want to work on most?',
    subtitle: () => 'It gets more sets.',
    getOptions: () => [
      { value: 'balanced', label: 'Everything evenly' },
      { value: 'upper_bias', label: 'Upper body' },
      { value: 'lower_bias', label: 'Lower body' },
      { value: 'compound_strength', label: 'Strength on the big lifts' },
    ],
    getDefault: () => 'balanced',
  },
  {
    id: 'sessionDurationMinutes',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'How long is a workout?',
    subtitle: () => 'This sets how many exercises you get.',
    getOptions: () => [
      { value: '35', label: '30 to 40 minutes' },
      { value: '55', label: '45 to 60 minutes' },
      { value: '75', label: '65 to 85 minutes' },
    ],
    getDefault: () => '55',
  },
  {
    id: 'typicalRir',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'How hard do you push a set?',
    subtitle: () => 'Think of how many more reps you could have done.',
    getOptions: () => [
      { value: '3', label: 'Three reps left', description: 'Steady, clean reps' },
      { value: '2', label: 'Two reps left', description: 'Works best for most people' },
      { value: '1', label: 'One or none left', description: 'As hard as you can' },
    ],
    getDefault: () => '2',
  },
  {
    id: 'jointConsiderations',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'multi_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Does anything hurt when you train?',
    subtitle: () => 'Exercises that often bother these stay out of your plan.',
    getOptions: () => [
      { value: 'none', label: 'Nothing hurts' },
      { value: 'shoulders', label: 'Shoulders' },
      { value: 'knees', label: 'Knees' },
      { value: 'lower_back', label: 'Lower back' },
      { value: 'elbows_wrists', label: 'Elbows or wrists' },
    ],
    getDefault: () => ['none'],
  },
  {
    id: 'neatGranularFocus',
    stage: 'program',
    domain: 'cardio_neat',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode === 'none',
    title: () => 'Do you want to walk more?',
    subtitle: () => 'Walking is an easy way to burn more.',
    getOptions: () => [
      { value: 'maintain_steps', label: 'Keep my steps as they are' },
      { value: 'add_1500', label: '1,500 more a day' },
      { value: 'add_3000', label: 'Build up to 10,000 a day' },
    ],
    getDefault: () => 'add_1500',
  },
  {
    id: 'cardioModalities',
    stage: 'program',
    domain: 'cardio_neat',
    inputType: 'multi_select',
    visibleIf: () => true,
    title: () => 'Which cardio do you like?',
    subtitle: () => '',
    getOptions: () => [
      { value: 'incline_walk', label: 'Incline walking' },
      { value: 'indoor_cycling', label: 'Indoor cycling' },
      { value: 'running', label: 'Running' },
      { value: 'pickup_sports', label: 'Sports' },
      { value: 'rowing', label: 'Rowing or elliptical' },
      { value: 'yoga_mobility', label: 'Yoga' },
    ],
    getDefault: () => ['incline_walk', 'indoor_cycling'],
  },
  {
    id: 'weeklyCardioMinutes',
    stage: 'program',
    domain: 'cardio_neat',
    inputType: 'slider',
    visibleIf: () => true,
    title: () => 'How much cardio in a week?',
    subtitle: () => 'Don’t count your daily steps.',
    min: 0,
    max: 420,
    step: 15,
    unit: () => 'min',
    getDefault: () => 90,
  },
  {
    id: 'stepInformedExpenditure',
    stage: 'program',
    domain: 'cardio_neat',
    inputType: 'toggle',
    visibleIf: () => true,
    title: () => 'Let your steps change your daily burn?',
    subtitle: () => 'On days you walk a lot more or less, the number moves a little.',
    getDefault: () => true,
  },
  {
    id: 'dietaryPattern',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What do you eat?',
    subtitle: () => 'Food you don’t eat stays out of search and ideas.',
    getOptions: () => [
      {
        value: 'vegetarian_dairy',
        label: 'Vegetarian',
        description: 'Dairy is fine. No meat, fish or eggs.',
      },
      {
        value: 'vegan',
        label: 'Vegan',
        description: 'Only plants',
      },
      { value: 'pescatarian', label: 'Pescatarian', description: 'Plants, dairy and seafood' },
      { value: 'omnivore', label: 'Everything' },
    ],
    getDefault: () => 'vegetarian_dairy',
  },
  {
    id: 'allergies',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'multi_select',
    visibleIf: () => true,
    title: () => 'Any allergies?',
    subtitle: () => 'Coach warns you about these. Always check the label too.',
    getOptions: () => [
      { value: 'none', label: 'None' },
      { value: 'peanuts', label: 'Peanuts' },
      { value: 'tree_nuts', label: 'Tree nuts' },
      { value: 'gluten', label: 'Gluten' },
      { value: 'soy', label: 'Soy' },
      { value: 'lactose', label: 'Lactose' },
    ],
    getDefault: () => ['none'],
  },
  {
    id: 'carbFatRatio',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Carbs or fat?',
    subtitle: () => '',
    getOptions: () => [
      {
        value: 'balanced',
        label: 'Balanced',
        description: 'A normal mix of both',
      },
      {
        value: 'higher_carb',
        label: 'Low-fat',
        description: 'Less fat, more carbs',
      },
      {
        value: 'higher_fat',
        label: 'Low-carb',
        description: 'Fewer carbs, more fat',
      },
      {
        value: 'keto',
        label: 'Keto',
        description: 'Almost no carbs',
      },
    ],
    getDefault: (s) => (s.primaryGoal === 'athletic' ? 'higher_carb' : 'balanced'),
  },
  {
    id: 'proteinPreference',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    // Losing weight always gets the most, to protect muscle
    visibleIf: (s) => s.primaryGoal !== 'fat_loss',
    title: () => 'How much protein do you want?',
    subtitle: () => '',
    getOptions: () => [
      { value: 'low', label: 'Low', description: 'Still enough for most people' },
      { value: 'moderate', label: 'Moderate', description: 'A good middle' },
      { value: 'high', label: 'High', description: 'Good for building muscle' },
      { value: 'extra_high', label: 'Very high', description: 'Keeps you full while losing weight' },
    ],
    getDefault: () => 'high',
  },
  {
    id: 'calorieFloorPreference',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What is the least you want to eat?',
    subtitle: () => '',
    getOptions: (s) => {
      const floor = s.sex === 'female' ? SAFETY_CALORIE_FLOOR_FEMALE : SAFETY_CALORIE_FLOOR_MALE;
      return [
        {
          value: 'standard',
          label: 'The safe minimum',
          description: `Never below ${floor} calories a day`,
        },
        {
          value: 'conservative',
          label: 'A bit more',
          description: `Never below ${floor + 200}, for hard training`,
        },
      ];
    },
    getDefault: () => 'standard',
  },
  {
    id: 'calorieCycling',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Same calories every day?',
    subtitle: () => '',
    getOptions: () => [
      {
        value: 'even',
        label: 'The same every day',
        description: 'Simple to remember',
      },
      {
        value: 'shift',
        label: 'More on training days',
        description: 'And a little less on rest days',
      },
    ],
    getDefault: (s) => (s.primaryGoal === 'body_recomp' ? 'shift' : 'even'),
  },
  {
    id: 'mealsPerDay',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'How many meals do you eat?',
    subtitle: () => '',
    getOptions: () => [
      { value: '2-3', label: 'Two or three big ones' },
      { value: '3+1', label: 'Three and a snack' },
      { value: '4-5', label: 'Four or five small ones' },
      { value: 'flexible', label: 'It changes' },
    ],
    getDefault: () => '3+1',
  },
  {
    id: 'periWorkoutFueling',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: (s) => s.primaryGoal === 'athletic' || s.trainingMode === 'hybrid',
    title: () => 'Carbs around training?',
    subtitle: () => 'Before and after your harder sessions.',
    getOptions: () => [
      { value: 'standard', label: '30g before, 45g after' },
      { value: 'high_output', label: '50g before, 70g after' },
      { value: 'fasted_morning', label: 'Nothing before, more after' },
    ],
    getDefault: () => 'standard',
  },
  {
    id: 'weighInFrequency',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'How often will you weigh in?',
    subtitle: () => 'More often makes your trend clearer. Missing a day is fine.',
    getOptions: () => [
      { value: 'daily', label: 'Every morning', description: 'The clearest trend' },
      { value: '3_to_4', label: 'Three or four times a week', description: 'Clear enough for most people' },
      { value: 'weekly', label: 'Once a week', description: 'Slower to show changes' },
    ],
    getDefault: () => 'daily',
  },
  {
    id: 'checkInDay',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Which day for your weekly check-in?',
    subtitle: () => 'Coach updates your numbers on this day.',
    getOptions: () => [
      { value: 'Monday', label: 'Monday' },
      { value: 'Wednesday', label: 'Wednesday' },
      { value: 'Friday', label: 'Friday' },
      { value: 'Saturday', label: 'Saturday' },
      { value: 'Sunday', label: 'Sunday' },
    ],
    getDefault: () => 'Monday',
  },
  {
    id: 'priorityMicronutrients',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'multi_select',
    visibleIf: () => true,
    title: () => 'Which nutrients matter most to you?',
    subtitle: (s) =>
      s.dietaryPattern === 'vegetarian_dairy' || s.dietaryPattern === 'vegan'
        ? 'These are easy to miss without meat, so they are picked for you.'
        : 'All 84 are tracked. These show first.',
    getOptions: () => [
      { value: 'vitamin_b12', label: 'Vitamin B12' },
      { value: 'iron', label: 'Iron' },
      { value: 'zinc', label: 'Zinc' },
      { value: 'calcium', label: 'Calcium' },
      { value: 'total_omega3', label: 'Omega-3' },
      { value: 'vitamin_d', label: 'Vitamin D' },
      { value: 'magnesium', label: 'Magnesium' },
      { value: 'potassium', label: 'Potassium' },
      { value: 'dietary_fiber', label: 'Dietary Fiber' },
      { value: 'leucine', label: 'Leucine' },
    ],
    getDefault: (s) =>
      s.dietaryPattern === 'vegetarian_dairy' || s.dietaryPattern === 'vegan'
        ? ['vitamin_b12', 'iron', 'zinc', 'calcium', 'total_omega3']
        : ['vitamin_d', 'magnesium', 'potassium', 'dietary_fiber', 'total_omega3'],
  },
];

export function getVisibleOnboardingNodes(state: OnboardingAnswers): OnboardingNode[] {
  return ALL_ONBOARDING_NODES.filter((node) => node.visibleIf(state));
}

export function pruneHiddenAnswers(state: OnboardingAnswers): OnboardingAnswers {
  const pruned: OnboardingAnswers = { ...state };
  let changed = true;
  let guard = 0;

  while (changed && guard < 10) {
    changed = false;
    guard++;
    for (const node of ALL_ONBOARDING_NODES) {
      if (node.id in pruned && !node.visibleIf(pruned)) {
        delete pruned[node.id];
        changed = true;
      }
    }
  }
  return pruned;
}

const OLD_SPORT_DEMAND: Record<string, string> = {
  field_court: 'sprint',
  endurance: 'endurance',
  combat_strength: 'contact',
  hybrid_cross: 'sprint',
};

/** Answers saved by an earlier setup, in the words this one uses. */
function updateOldAnswers(state: OnboardingAnswers): OnboardingAnswers {
  const next = { ...state };
  const demand = OLD_SPORT_DEMAND[String(state.athleticSport)];
  if (demand) {
    next.athleticSport = 'other';
    next.sportDemand = demand;
  }
  if (state.trackingExperience === 'some') next.trackingExperience = 'experienced';
  if (state.preferredSplit === 'custom') next.preferredSplit = 'auto';
  return next;
}

/**
 * Saves one answer. Questions the person has not reached yet get their suggestion again, because it
 * can depend on this answer. `answered` lists the questions they have already seen.
 */
export function setOnboardingAnswer(
  state: OnboardingAnswers,
  id: string,
  value: unknown,
  answered: ReadonlySet<string>
): OnboardingAnswers {
  const next: OnboardingAnswers = { ...state, [id]: value };
  for (const node of ALL_ONBOARDING_NODES) {
    if (node.id !== id && !answered.has(node.id)) delete next[node.id];
  }
  // Suggestions go back in before anything is hidden, because an answer can hang on one of them:
  // game days are only asked in season, and the season may still be a suggestion.
  for (const node of ALL_ONBOARDING_NODES) {
    if (next[node.id] === undefined && node.visibleIf(next)) next[node.id] = node.getDefault(next);
  }
  return hydrateVisibleDefaults(next);
}

export function hydrateVisibleDefaults(state: OnboardingAnswers): OnboardingAnswers {
  const next = pruneHiddenAnswers(updateOldAnswers(state));
  for (const node of getVisibleOnboardingNodes(next)) {
    if (next[node.id] === undefined) {
      next[node.id] = node.getDefault(next);
    }
  }
  return next;
}

export function calculateBMR(params: {
  sex: BiologicalSex;
  age: number;
  heightCm: number;
  weightKg: number;
  bodyFatPct?: number;
}): { bmrKcal: number; formula: 'katch_mcardle' | 'mifflin_st_jeor' } {
  const { sex, age, heightCm, weightKg, bodyFatPct } = params;
  if (typeof bodyFatPct === 'number' && bodyFatPct >= 3 && bodyFatPct <= 60) {
    const leanMassKg = weightKg * (1 - bodyFatPct / 100);
    return {
      bmrKcal: Math.round(370 + 21.6 * leanMassKg),
      formula: 'katch_mcardle',
    };
  }
  const s = sex === 'male' ? 5 : -161;
  return {
    bmrKcal: Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + s),
    formula: 'mifflin_st_jeor',
  };
}

/** What the person told us about training, with the gym they have picked now. */
export function trainingProfileFromDoc(doc: UserDocument) {
  const profile = trainingProfileFromAnswers(doc.onboardingAnswers ?? {}, doc.profile.age);
  const gym = doc.gymProfiles.find((g) => g.id === doc.activeGymProfileId);
  const elsewhere = gym && gym.id !== 'primary_gym';
  return {
    ...profile,
    days: Math.max(1, doc.profile.weeklyLiftingDays || profile.days),
    ...(gym ? { equipment: gym.equipment } : {}),
    ...(elsewhere ? { dumbbells: undefined } : {}),
  };
}

/** A week for a split and number of days. With the person's document it also fits their gear, sport and time. */
export function buildSplitDays(
  preferredSplit: 'ppl' | 'upper_lower' | 'full_body' | string,
  liftingDays: number,
  doc?: UserDocument
): TrainingPlan {
  const split = (['full_body', 'upper_lower', 'ppl'].includes(preferredSplit) ? preferredSplit : 'auto') as SplitChoice;
  const profile = doc ? trainingProfileFromDoc(doc) : trainingProfileFromAnswers({});
  return buildTrainingPlan({ ...profile, split, days: Math.max(1, Math.min(7, Math.round(liftingDays) || 1)) });
}

const PLACE_NAME: Record<string, string> = {
  gym: 'Full gym',
  home: 'Home',
  small_gym: 'Small gym',
  outside: 'No equipment',
};

function primaryGymFromAnswers(answers: OnboardingAnswers): GymProfile {
  return {
    id: 'primary_gym',
    name: PLACE_NAME[inferTrainingPlace(answers)] ?? PLACE_NAME.home,
    description: 'What you told us in setup',
    equipment: resolveEquipment(answers),
  };
}

/** The questions behind the training week, so they can be answered again without redoing setup. */
export const TRAINING_QUESTION_IDS = [
  'trainingPlace',
  'equipmentList',
  'dumbbellMax',
  'athleticSport',
  'customSport',
  'sportDemand',
  'sportPosition',
  'athleticSeasonPhase',
  'sportPracticeDays',
  'sportGameDays',
  'weeklyLiftingDays',
  'sessionDurationMinutes',
  'preferredSplit',
  'trainingEmphasis',
  'liftingExperience',
  'typicalRir',
  'jointConsiderations',
];

/** Older plans never asked where people train or let Coach pick the split. */
export function needsTrainingAnswers(doc: UserDocument): boolean {
  return doc.profile.trainingMode !== 'none' && doc.onboardingAnswers?.trainingPlace === undefined;
}

export function trainingAnswersFromDoc(doc: UserDocument): OnboardingAnswers {
  const saved = { ...doc.onboardingAnswers };
  if (needsTrainingAnswers(doc)) saved.preferredSplit = 'auto';
  if (saved.trainingMode === undefined || saved.trainingMode === 'none') saved.trainingMode = 'strength_hypertrophy';
  if (doc.profile.trainingMode !== 'none' && doc.profile.weeklyLiftingDays) {
    saved.weeklyLiftingDays = doc.profile.weeklyLiftingDays;
  }
  return hydrateVisibleDefaults(saved);
}

/** The questions this person really answered. The rest are suggestions, and should follow their answers. */
export function answeredQuestionIds(doc: UserDocument): Set<string> {
  const answered = new Set([...Object.keys(updateOldAnswers(doc.onboardingAnswers ?? {})), 'trainingMode']);
  if (doc.profile.trainingMode !== 'none' && doc.profile.weeklyLiftingDays) answered.add('weeklyLiftingDays');
  return answered;
}

/** Rebuilds only the training week. Food, calories, weight and past workouts stay as they are. */
export function rebuildTrainingWeek(doc: UserDocument, rawAnswers: OnboardingAnswers): UserDocument {
  const answers = hydrateVisibleDefaults(rawAnswers);
  const profile = trainingProfileFromAnswers(answers, doc.profile.age);
  const plan = buildTrainingPlan(profile);
  const gym = primaryGymFromAnswers(answers);
  return {
    ...doc,
    profile: {
      ...doc.profile,
      weeklyLiftingDays: profile.days,
      trainingMode: doc.profile.trainingMode === 'none' ? 'strength_hypertrophy' : doc.profile.trainingMode,
    },
    onboardingAnswers: answers,
    gymProfiles: [gym, ...doc.gymProfiles.filter((g) => g.id !== gym.id)],
    activeGymProfileId: gym.id,
    activePlan: {
      ...doc.activePlan,
      splitName: plan.splitName,
      splitDays: plan.splitDays,
      trainingReasons: plan.reasons,
      // They were written for the answers this replaces
      coachTips: undefined,
    },
  };
}

const PROTEIN_WHY: Record<string, string> = {
  low: 'You asked for less protein',
  moderate: 'You asked for a middle amount',
  high: 'You asked for plenty, which helps build muscle',
  extra_high: 'You asked for a lot, which helps you stay full',
};

const CARB_FAT_WHY: Record<string, string> = {
  balanced: 'You chose a normal mix',
  higher_carb: 'You chose less fat and more carbs',
  higher_fat: 'You chose fewer carbs and more fat',
  keto: 'You chose keto, so almost no carbs',
};

function explainCalories(goal: PrimaryGoal, ratePct: number, gap: number): string {
  if (goal === 'fat_loss') return `Less than you burn, to lose about ${ratePct}% of your weight a week`;
  if (goal === 'muscle_gain') return `More than you burn, to gain about ${ratePct}% of your weight a week`;
  if (goal === 'athletic') return 'A little more than you burn, to fuel training and games';
  if (goal === 'body_recomp' && gap < 0) return 'Just under what you burn, to lose fat and keep muscle';
  if (gap === 0) return 'The same as you burn, so your weight stays steady';
  return gap < 0
    ? 'Just under what you burn, to reach your weight slowly'
    : 'Just over what you burn, to reach your weight slowly';
}

/** Steps to aim for. It is kept apart from the steps the calorie estimate counts as normal. */
function stepGoalFor(focus: unknown, normal: number): number {
  if (focus === 'add_1500') return normal + 1500;
  if (focus === 'add_3000') return Math.max(10000, normal);
  return normal;
}

export function buildUserDocumentFromOnboarding(
  uid: string,
  displayName: string,
  email: string,
  rawAnswers: OnboardingAnswers
): UserDocument {
  const answers = hydrateVisibleDefaults(rawAnswers);

  const unitSystem = (answers.unitSystem as UnitSystem) || 'imperial';
  const sex = (answers.sex as BiologicalSex) || 'male';
  const age =
    typeof answers.age === 'number'
      ? Math.max(5, Math.min(110, answers.age))
      : ageFromBirthDate(answers.birthDate as string | undefined);
  const isYouth = age < 18;
  const isSenior = age >= 60;
  const heightCm = Math.max(90, Math.min(230, Number(answers.heightCm) || 175));
  const currentWeightKg = Math.max(20, Math.min(250, Number(answers.currentWeightKg) || 78));
  const bodyFatPct =
    answers.bodyFatEstimate && answers.bodyFatEstimate !== 'unknown'
      ? Number(answers.bodyFatEstimate)
      : undefined;

  const primaryGoal = (answers.primaryGoal as PrimaryGoal) || 'body_recomp';
  const programMode = (answers.programMode as ProgramMode) || 'coached';
  const trainingMode = (answers.trainingMode as TrainingMode) || 'strength_hypertrophy';
  const weeklyLiftingDays =
    trainingMode === 'none' ? 0 : Math.max(1, Math.min(7, Number(answers.weeklyLiftingDays) || 4));
  const dailyStepBracket =
    (answers.dailyStepBracket as '<4k' | '4k-7k' | '7k-10k' | '10k+') || '7k-10k';
  const dietaryPattern = (answers.dietaryPattern as DietaryPattern) || 'vegetarian_dairy';

  const { bmrKcal, formula } = calculateBMR({
    sex,
    age,
    heightCm,
    weightKg: currentWeightKg,
    bodyFatPct,
  });

  const stepMultiplierMap: Record<typeof dailyStepBracket, number> = {
    '<4k': 1.24,
    '4k-7k': 1.35,
    '7k-10k': 1.46,
    '10k+': 1.6,
  };
  const exFreqBonus: Record<string, number> = {
    '0': 0,
    '1-3': 110,
    '4-6': 210,
    '7+': 310,
  };
  const exerciseBonus =
    exFreqBonus[String(answers.exerciseFrequency || '4-6')] ?? weeklyLiftingDays * 48;
  const cardioBonus = Math.round((Math.max(0, Number(answers.weeklyCardioMinutes) || 0) * 6.5) / 7);
  const weightHistoryAdj = answers.weighedMoreHistory === 'yes' ? -55 : 0;
  const trendAdj =
    answers.weightTrend30d === 'gaining' ? -70 : answers.weightTrend30d === 'losing' ? 70 : 0;

  // Experience, sleep & stress calibration from extended questionnaire nodes
  const liftingExp = String(answers.liftingExperience || 'intermediate');
  const cardioExp = String(answers.cardioExperience || 'beginner');
  const sleepHours = String(answers.sleepHours || '7-8h');
  const stressLevel = String(answers.stressLevel || 'moderate');
  const experienceBonus =
    (liftingExp === 'advanced' ? 45 : liftingExp === 'intermediate' ? 20 : 0) +
    (cardioExp === 'advanced' ? 35 : cardioExp === 'intermediate' ? 15 : 0);
  // Growth-energy allowance for growing youth/teens (<18)
  const youthGrowthBonus = isYouth ? 120 : 0;

  const initialTDEE = Math.round(
    bmrKcal * stepMultiplierMap[dailyStepBracket] +
      Math.max(exerciseBonus, cardioBonus) +
      experienceBonus +
      youthGrowthBonus +
      weightHistoryAdj +
      trendAdj
  );

  const otherBurn = [
    {
      title: 'Exercise',
      detail: exerciseBonus >= cardioBonus ? 'From how often you exercise' : 'From your cardio minutes',
      kcal: Math.max(exerciseBonus, cardioBonus),
    },
    { title: 'Experience', detail: 'You have trained for a while, so your workouts burn more', kcal: experienceBonus },
    { title: 'Growing', detail: 'Your body needs extra while it grows', kcal: youthGrowthBonus },
    { title: 'You used to weigh more', detail: 'A body that has lost weight burns a little less', kcal: weightHistoryAdj },
    {
      title: 'Your last month',
      detail:
        trendAdj < 0
          ? 'You were gaining, so you probably burn a bit less than average'
          : 'You were losing, so you probably burn a bit more than average',
      kcal: trendAdj,
    },
  ].filter((part) => part.kcal !== 0);
  const burn = [
    {
      title: 'Your body at rest',
      detail:
        formula === 'katch_mcardle'
          ? 'From your weight and body fat, with the Katch-McArdle formula'
          : 'From your sex, age, height and weight, with the Mifflin-St Jeor formula',
      kcal: bmrKcal,
    },
    {
      title: 'Moving through the day',
      detail: 'From how active you are on a normal day',
      kcal: initialTDEE - bmrKcal - otherBurn.reduce((sum, part) => sum + part.kcal, 0),
    },
    ...otherBurn,
  ];

  const baseSafetyFloor = getCalorieSafetyFloor(sex, bmrKcal, age);
  const safetyFloorKcal =
    answers.calorieFloorPreference === 'conservative' ? baseSafetyFloor + 200 : baseSafetyFloor;

  let weeklyRatePctBW = 0;
  let targetCalories = initialTDEE;
  const safetyNotes: string[] = [];
  let safetyFloorApplied = false;
  let deficitCapped = false;

  if (primaryGoal === 'fat_loss') {
    const requestedRate = Number(answers.fatLossRatePct) || 0.6;
    const lowBF = isLowBodyFat(sex, bodyFatPct);
    let maxAllowedRate = lowBF ? 0.5 : 1.0;

    if (isYouth) {
      maxAllowedRate = Math.min(maxAllowedRate, 0.35);
      safetyNotes.push(
        `You are ${age} and still growing, so you lose slowly (0.35% a week at most) and keep enough calories to grow.`
      );
    }
    if (sleepHours.startsWith('<6') || stressLevel === 'high' || stressLevel === 'very_high') {
      maxAllowedRate = Math.min(maxAllowedRate, 0.65);
      safetyNotes.push(
        'Short sleep and stress make it harder to recover, so the pace is a little slower to protect muscle.'
      );
    }

    weeklyRatePctBW = Math.min(maxAllowedRate, Math.max(0.2, requestedRate));
    if (lowBF && requestedRate > 0.5) {
      safetyNotes.push(
        'You are already lean, so the pace stays at 0.5% a week or less to protect muscle.'
      );
    }
    const weeklyLossLbs = kgToLbs(currentWeightKg) * (weeklyRatePctBW / 100);
    const wantedDeficit = Math.round((weeklyLossLbs * 3500) / 7);
    deficitCapped = wantedDeficit > MAX_SAFE_DEFICIT_KCAL;
    const rawDeficit = Math.min(MAX_SAFE_DEFICIT_KCAL, wantedDeficit);
    const uncappedTarget = initialTDEE - rawDeficit;
    if (uncappedTarget < safetyFloorKcal) {
      targetCalories = safetyFloorKcal;
      safetyFloorApplied = true;
      safetyNotes.push(
        `Your calories stay at ${safetyFloorKcal} a day or more, so you never eat too little.`
      );
    } else {
      targetCalories = uncappedTarget;
    }
  } else if (primaryGoal === 'muscle_gain') {
    weeklyRatePctBW = Math.min(0.4, Math.max(0.15, Number(answers.leanGainRatePct) || 0.25));
    const weeklyGainLbs = kgToLbs(currentWeightKg) * (weeklyRatePctBW / 100);
    targetCalories = initialTDEE + Math.round((weeklyGainLbs * 3500) / 7);
    if (isYouth) {
      safetyNotes.push(
        `You are ${age} and still growing, so your calories cover growth as well as muscle.`
      );
    }
  } else if (primaryGoal === 'body_recomp') {
    targetCalories = isYouth ? initialTDEE : initialTDEE - 50;
  } else if (primaryGoal === 'athletic') {
    targetCalories = answers.athleticSeasonPhase === 'in_season' ? initialTDEE + 100 : initialTDEE + 175;
  } else {
    const targetMaintKg = Number(answers.targetTrendWeightKg) || currentWeightKg;
    const diffKg = targetMaintKg - currentWeightKg;
    if (diffKg > 0.7) {
      targetCalories = initialTDEE + 75;
    } else if (diffKg < -0.7) {
      targetCalories = Math.max(safetyFloorKcal, initialTDEE - 75);
    } else {
      targetCalories = initialTDEE;
    }
  }

  const weightLbs = kgToLbs(currentWeightKg);
  const leanLbs = bodyFatPct ? weightLbs * (1 - bodyFatPct / 100) : weightLbs * 0.82;
  let proteinG: number;
  if (primaryGoal === 'fat_loss') {
    proteinG = Math.round(Math.max(leanLbs * 1.1, weightLbs * 0.92));
  } else if (answers.proteinPreference === 'extra_high') {
    proteinG = Math.round(leanLbs * 1.15);
  } else if (answers.proteinPreference === 'low') {
    proteinG = Math.round(weightLbs * 0.72);
  } else if (answers.proteinPreference === 'moderate') {
    proteinG = Math.round(weightLbs * 0.82);
  } else {
    proteinG = Math.round(weightLbs * 0.94);
  }
  // Older adults (60+): account for anabolic resistance to preserve lean mass & bone density
  if (isSenior) {
    const seniorFloor = Math.round(Math.max(leanLbs * 0.96, currentWeightKg * 1.35));
    if (proteinG < seniorFloor) {
      proteinG = seniorFloor;
    }
    safetyNotes.push(
      `At ${age}, protein is set higher to keep muscle, and vitamin D, calcium and B12 show first.`
    );
  }
  proteinG = Math.min(proteinG, Math.round((targetCalories * 0.42) / 4));

  // Joint considerations & sleep/stress recovery note
  const joints = Array.isArray(answers.jointConsiderations)
    ? (answers.jointConsiderations as string[]).filter((j) => j !== 'none')
    : [];
  if (joints.length > 0) {
    safetyNotes.push(
      `Go easy on: ${joints.map((j) => j.replace(/_/g, ' ')).join(', ')}. You can swap any exercise during a session.`
    );
  }

  const safetyNote = safetyNotes.length > 0 ? safetyNotes.join(' ') : undefined;

  const remainingAfterProtein = Math.max(300, targetCalories - proteinG * 4);
  const fatShare =
    answers.carbFatRatio === 'keto'
      ? 0.78
      : answers.carbFatRatio === 'higher_fat'
        ? 0.46
        : answers.carbFatRatio === 'higher_carb'
          ? 0.22
          : 0.31;
  const fatG = Math.max(35, Math.round((remainingAfterProtein * fatShare) / 9));
  const carbsG = Math.max(
    answers.carbFatRatio === 'keto' ? 25 : 50,
    Math.round((targetCalories - proteinG * 4 - fatG * 9) / 4)
  );

  const calorieCyclingEnabled =
    (answers.calorieCycling === true || answers.calorieCycling === 'shift') &&
    trainingMode !== 'none';
  const trainingDayDeltaKcal = calorieCyclingEnabled
    ? primaryGoal === 'body_recomp'
      ? 150
      : 140
    : 0;
  const restDayDeltaKcal = calorieCyclingEnabled
    ? primaryGoal === 'body_recomp'
      ? -250
      : -140
    : 0;

  const restDayCalories = calorieCyclingEnabled
    ? Math.max(safetyFloorKcal, targetCalories + restDayDeltaKcal)
    : targetCalories;
  const trainingDayCalories = calorieCyclingEnabled
    ? targetCalories + trainingDayDeltaKcal
    : targetCalories;

  const macroTargets: MacroTargets = {
    calories: targetCalories,
    proteinG,
    carbsG,
    fatG,
    trainingDayCalories,
    restDayCalories,
    trainingDayCarbsG: Math.max(40, carbsG + Math.round((trainingDayCalories - targetCalories) / 4)),
    restDayCarbsG: Math.max(30, carbsG + Math.round((restDayCalories - targetCalories) / 4)),
    safetyFloorApplied,
    safetyFloorKcal,
  };

  const customPrimaryGym = primaryGymFromAnswers(answers);

  const trainingPlan: TrainingPlan =
    trainingMode === 'none'
      ? { splitName: 'Steps and walking', splitDays: [], reasons: [] }
      : buildTrainingPlan(trainingProfileFromAnswers(answers, age));

  const basePriorityMicros = Array.isArray(answers.priorityMicronutrients)
    ? (answers.priorityMicronutrients as string[])
    : ['vitamin_b12', 'iron', 'zinc', 'calcium', 'total_omega3'];
  const ageAutoMicros = isSenior
    ? ['vitamin_d', 'calcium', 'vitamin_b12']
    : isYouth
      ? ['calcium', 'vitamin_d', 'iron']
      : [];
  const priorityMicronutrients = Array.from(new Set([...basePriorityMicros, ...ageAutoMicros]));

  const baselineStepsMap: Record<typeof dailyStepBracket, number> = {
    '<4k': 4000,
    '4k-7k': 6000,
    '7k-10k': 8500,
    '10k+': 14000,
  };

  const startingPoint: StartingPoint = {
    goal: primaryGoal,
    burn,
    calories: targetCalories,
    proteinG,
    carbsG,
    fatG,
    caloriesWhy: safetyFloorApplied
      ? 'As low as is safe for you, so you lose a little slower than you asked'
      : deficitCapped
        ? `${MAX_SAFE_DEFICIT_KCAL.toLocaleString('en-US')} less than you burn. That is the most the app takes off, so you lose a little slower than you asked`
        : explainCalories(primaryGoal, weeklyRatePctBW, targetCalories - initialTDEE),
    proteinWhy:
      primaryGoal === 'fat_loss'
        ? 'High, to protect your muscle while you lose weight'
        : (PROTEIN_WHY[String(answers.proteinPreference)] ?? PROTEIN_WHY.high),
    carbFatWhy: CARB_FAT_WHY[String(answers.carbFatRatio)] ?? CARB_FAT_WHY.balanced,
  };

  const activePlan: ActivePlan = {
    goal: primaryGoal,
    bmrFormula: formula,
    bmrKcal,
    initialTDEE,
    weeklyRatePctBW,
    calorieCyclingEnabled,
    trainingDayDeltaKcal,
    restDayDeltaKcal,
    splitName: trainingPlan.splitName,
    splitDays: trainingPlan.splitDays,
    trainingReasons: trainingPlan.reasons,
    startingPoint,
    checkInDay: String(answers.checkInDay || 'Monday'),
    dietBreakCadenceWeeks:
      answers.dietBreakCadenceWeeks && !Number.isNaN(Number(answers.dietBreakCadenceWeeks))
        ? Number(answers.dietBreakCadenceWeeks)
        : undefined,
    safetyNote,
  };

  return {
    uid,
    profile: {
      displayName: displayName || 'Athlete',
      email: email || '',
      sex,
      age,
      heightCm,
      startingWeightKg: currentWeightKg,
      currentWeightKg,
      goalWeightKg:
        answers.goalWeightKg
          ? Number(answers.goalWeightKg)
          : answers.targetTrendWeightKg
            ? Number(answers.targetTrendWeightKg)
            : undefined,
      bodyFatPct,
      unitSystem,
      dietaryPattern,
      strictNoMeatFishEggs:
        dietaryPattern === 'vegetarian_dairy' || dietaryPattern === 'vegan',
      allergies: Array.isArray(answers.allergies)
        ? (answers.allergies as string[]).filter((a) => a !== 'none')
        : [],
      trainingMode,
      weeklyLiftingDays,
      dailyStepBracket,
    },
    onboardingAnswers: answers,
    onboardingCompleted: true,
    programMode,
    activePlan,
    currentTDEE: initialTDEE,
    expenditureModifiers: {
      stepInformed: Boolean(answers.stepInformedExpenditure ?? true),
      goalBased: true,
      baselineSteps: baselineStepsMap[dailyStepBracket],
      stepGoal: stepGoalFor(answers.neatGranularFocus, baselineStepsMap[dailyStepBracket]),
    },
    macroTargets,
    priorityMicronutrients,
    gymProfiles: [customPrimaryGym, ...DEFAULT_GYM_PROFILES],
    activeGymProfileId: customPrimaryGym.id,
    cycleTrackingEnabled: Boolean(answers.cycleTrackingEnabled),
    shortcutsConfig: {
      showBarcode: true,
      showAiPhoto: true,
      showAiText: true,
      showQuickAdd: answers.trackingExperience !== 'new',
      showWorkout: trainingMode !== 'none',
      showCardio: true,
      showWeight: true,
    },
    updatedAt: Date.now(),
  };
}

export interface OnboardingNavState {
  stageIntro: OnboardingStage | null;
  showGoalSummary: boolean;
  stepIdx: number;
}

export type OnboardingBackResult =
  | { action: 'cancel' }
  | { action: 'noop' }
  | { action: 'update'; next: OnboardingNavState };

export function resolveOnboardingBackTransition(
  state: OnboardingNavState,
  visibleNodes: OnboardingNode[],
  hasCancel: boolean
): OnboardingBackResult {
  const safeIdx = Math.min(state.stepIdx, Math.max(0, visibleNodes.length - 1));
  if (state.stageIntro === 'basics') {
    return hasCancel ? { action: 'cancel' } : { action: 'noop' };
  }
  if (state.stageIntro === 'goal') {
    return {
      action: 'update',
      next: { stageIntro: null, showGoalSummary: false, stepIdx: Math.max(0, safeIdx - 1) },
    };
  }
  if (state.stageIntro === 'program') {
    return {
      action: 'update',
      next: { stageIntro: null, showGoalSummary: true, stepIdx: safeIdx },
    };
  }
  if (state.showGoalSummary) {
    return {
      action: 'update',
      next: { stageIntro: null, showGoalSummary: false, stepIdx: Math.max(0, safeIdx - 1) },
    };
  }
  if (safeIdx <= 0) {
    return {
      action: 'update',
      next: { stageIntro: 'basics', showGoalSummary: false, stepIdx: 0 },
    };
  }
  const currentNode = visibleNodes[safeIdx];
  const prevNode = visibleNodes[safeIdx - 1];
  if (currentNode && prevNode && currentNode.stage !== prevNode.stage) {
    return {
      action: 'update',
      next: { stageIntro: currentNode.stage, showGoalSummary: false, stepIdx: safeIdx },
    };
  }
  return {
    action: 'update',
    next: { stageIntro: null, showGoalSummary: false, stepIdx: safeIdx - 1 },
  };
}
