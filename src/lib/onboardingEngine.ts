import type {
  ActivePlan,
  BiologicalSex,
  DietaryPattern,
  EquipmentId,
  GymProfile,
  MacroTargets,
  PrimaryGoal,
  ProgramMode,
  SplitDayPlan,
  TrainingMode,
  UnitSystem,
  UserDocument,
} from '@/types';
import { DEFAULT_GYM_PROFILES } from '@/data/exercises';
import { kgToLbs } from '@/utils/units';

export type OnboardingStage = 'basics' | 'goal' | 'program';

export type OnboardingInputType =
  | 'single_select'
  | 'multi_select'
  | 'number'
  | 'height_wheel'
  | 'weight_ruler'
  | 'dob_wheel'
  | 'body_fat_grid'
  | 'health_sync'
  | 'slider'
  | 'toggle';

export interface OnboardingOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
  icon?: string;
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
 * Combines EVERY MacroFactor questionnaire screen across 3 stages (Basics -> Goal -> Program)
 * PLUS Obsidian's signature deep-coaching questions (sleep, stress/recovery, hydration,
 * tracking experience, adherence challenges, training emphasis, joint sensitivities,
 * cardio modalities, meal timing, supplements, allergies, weigh-in cadence, and 84-micronutrient priorities).
 */
export const ALL_ONBOARDING_NODES: OnboardingNode[] = [
  // ==========================================================================
  // STAGE 1: BASICS (16 nodes — MacroFactor Basics + Recovery/Lifestyle Baseline)
  // ==========================================================================
  {
    id: 'healthSyncEnabled',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'health_sync',
    visibleIf: () => true,
    title: () => 'Optionally sync your data',
    subtitle: () => '',
    getDefault: () => false,
  },
  {
    id: 'sex',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What is your sex?',
    subtitle: () => '',
    getOptions: () => [
      { value: 'female', label: 'Female', icon: 'female' },
      { value: 'male', label: 'Male', icon: 'male' },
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
        ? `${Math.round(curKg * 1.12)} Kilograms`
        : `${Math.round(kgToLbs(curKg) * 1.12)} Pounds`;
      return `Have you ever weighed more than ${threshold}?`;
    },
    subtitle: () => '',
    infoCallout: () =>
      'Your weight history can impact your current metabolism. Our algorithms take this into account.',
    getOptions: () => [
      { value: 'yes', label: 'Yes', icon: 'check' },
      { value: 'no', label: 'No', icon: 'x' },
      { value: 'not_sure', label: 'Not sure', icon: 'help' },
    ],
    getDefault: () => 'no',
  },
  {
    id: 'weightTrend30d',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'How has your weight trended for the past few weeks?',
    subtitle: () => '',
    getOptions: () => [
      { value: 'losing', label: 'I have been losing weight', icon: 'down' },
      { value: 'gaining', label: 'I have been gaining weight', icon: 'up' },
      { value: 'stable', label: 'I have been weight stable', icon: 'minus' },
      { value: 'not_sure', label: 'Not sure', icon: 'help' },
    ],
    getDefault: () => 'stable',
  },
  {
    id: 'bodyFatEstimate',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'body_fat_grid',
    visibleIf: () => true,
    title: () => 'What is your body fat level?',
    subtitle: () => "Use a visual assessment and don't worry about being too precise",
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
      'Select your level of physical activity outside of exercise during work and leisure time',
    getOptions: () => [
      {
        value: '<4k',
        label: 'Mostly Sedentary',
        description: 'Commonly under 5,000 steps a day',
        icon: 'couch',
      },
      {
        value: '7k-10k',
        label: 'Moderately Active',
        description: 'Commonly 5,000 – 15,000 steps a day',
        icon: 'footprints',
      },
      {
        value: '10k+',
        label: 'Very Active',
        description: 'Commonly more than 15,000 steps a day',
        icon: 'active',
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
      'Estimate the number of recreational sports, cardio, or resistance training sessions',
    getOptions: () => [
      { value: '0', label: '0 sessions / week', icon: 'cal0' },
      { value: '1-3', label: '1-3 sessions / week', icon: 'cal1' },
      { value: '4-6', label: '4-6 sessions / week', icon: 'cal2' },
      { value: '7+', label: '7+ sessions / week', icon: 'cal3' },
    ],
    getDefault: () => '4-6',
  },
  {
    id: 'liftingExperience',
    stage: 'basics',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What is your experience level with lifting?',
    subtitle: () => '',
    getOptions: () => [
      { value: 'none', label: 'None', description: 'Currently not lifting', icon: 'sig0' },
      {
        value: 'beginner',
        label: 'Beginner',
        description: 'Lifting for the past year or less',
        icon: 'sig1',
      },
      {
        value: 'intermediate',
        label: 'Intermediate',
        description: 'Lifting for more than the past year, but less than 4 years',
        icon: 'sig2',
      },
      {
        value: 'advanced',
        label: 'Advanced',
        description: 'Lifting for the past 4 years or more',
        icon: 'sig3',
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
    title: () => 'What is your experience level with cardio?',
    subtitle: () => '',
    getOptions: () => [
      { value: 'none', label: 'None', description: 'Currently not doing cardio', icon: 'sig0' },
      {
        value: 'beginner',
        label: 'Beginner',
        description: 'Doing cardio for the past year or less',
        icon: 'sig1',
      },
      {
        value: 'intermediate',
        label: 'Intermediate',
        description: 'Doing cardio for more than the past year, but less than 4 years',
        icon: 'sig2',
      },
      {
        value: 'advanced',
        label: 'Advanced',
        description: 'Doing cardio for the past 4 years or more',
        icon: 'sig3',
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
    title: () => 'How much sleep do you typically get?',
    subtitle: () => 'Sleep duration strongly influences recovery capacity, satiety, and training volume.',
    infoCallout: () =>
      'Under 6.5 hours of sleep reduces muscle protein synthesis and recovery bandwidth—Obsidian scales volume recommendations accordingly.',
    getOptions: () => [
      { value: '<6', label: 'Under 6 hours', description: 'Elevated recovery demand', icon: 'moon' },
      { value: '6-7', label: '6 – 7 hours', description: 'Moderate recovery baseline', icon: 'moon' },
      { value: '7-8', label: '7 – 8 hours', description: 'Optimal hypertrophy & cognitive recovery', icon: 'moon' },
      { value: '8+', label: '8+ hours', description: 'Peak athletic recovery bandwidth', icon: 'moon' },
    ],
    getDefault: () => '7-8',
  },
  {
    id: 'stressLevel',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What is your typical daily stress load?',
    subtitle: () => 'Work, academic, and life stress compete with hard lifting for central recovery.',
    getOptions: () => [
      { value: 'low', label: 'Low & Predictable', description: 'Plenty of bandwidth for higher training volume', icon: 'sig1' },
      { value: 'moderate', label: 'Moderate', description: 'Balanced workload with normal busy days', icon: 'sig2' },
      { value: 'high', label: 'High / Demanding', description: 'Prioritize efficient sessions and adherence-neutral flexibility', icon: 'sig3' },
    ],
    getDefault: () => 'moderate',
  },
  {
    id: 'hydrationBaseline',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'How much water do you drink daily?',
    subtitle: () => 'Sets your daily hydration target on the Food Log alongside food moisture.',
    getOptions: () => [
      { value: '1500', label: 'Under 50 fl oz (1.5 L)', icon: 'droplet' },
      { value: '2500', label: '50 – 85 fl oz (1.5 – 2.5 L)', icon: 'droplet' },
      { value: '3200', label: '85 – 115 fl oz (2.5 – 3.5 L)', icon: 'droplet' },
      { value: '4000', label: '115+ fl oz (3.5 L+)', icon: 'droplet' },
    ],
    getDefault: () => '2500',
  },
  {
    id: 'trackMeasurements',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'toggle',
    visibleIf: () => true,
    title: () => 'Track waist & muscle tape measurements?',
    subtitle: () =>
      'Helpful alongside EMA Trend Weight when building muscle while leaning out (recomposition).',
    getDefault: () => true,
  },
  {
    id: 'cycleTrackingEnabled',
    stage: 'basics',
    domain: 'biometrics',
    inputType: 'toggle',
    visibleIf: (s) => s.sex === 'female',
    title: () => 'Enable cycle phase tagging?',
    subtitle: () =>
      'Optional neutral phase tags on daily logs to contextualize scale fluctuations and training readiness.',
    getDefault: () => false,
  },

  // ==========================================================================
  // STAGE 2: GOAL ("Set New Goal" — 11 nodes: MacroFactor Goal + Coaching Mindset)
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
      { value: 'fat_loss', label: 'Lose Weight', icon: 'scale_minus' },
      { value: 'maintenance', label: 'Maintain Weight', icon: 'scale_eq' },
      { value: 'muscle_gain', label: 'Gain Weight', icon: 'scale_plus' },
      {
        value: 'body_recomp',
        label: 'Body Recomposition',
        description: 'Build muscle & reduce fat with training/rest calorie cycling',
        icon: 'recomp',
      },
      {
        value: 'athletic',
        label: 'Athletic Performance',
        description: 'Sport-specific season fueling & peri-workout carbohydrates',
        icon: 'athletic',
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
    title: () => 'What is your target trend weight?',
    subtitle: () =>
      'Maintenance mode is dynamic. It monitors your weight and metabolism and makes small weekly adjustments to keep your trend weight within your target range.',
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
        ? 'What is your target goal weight?'
        : 'What is your target gain weight?',
    subtitle: () => 'Used for pacing telemetry — never for deadlines or guilt.',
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
    title: () => 'Weekly fat-loss rate',
    subtitle: (s) => {
      const bf = s.bodyFatEstimate !== 'unknown' ? Number(s.bodyFatEstimate) : undefined;
      return isLowBodyFat((s.sex as BiologicalSex) || 'male', bf)
        ? 'Low body-fat safety cap active: capped at 0.5% BW/week to protect lean muscle.'
        : 'Sustainable rate is 0.25%–1.0% BW/week with automatic calorie safety floors.';
    },
    min: 0.25,
    max: 1.0,
    step: 0.05,
    unit: () => '% BW/wk',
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
    title: () => 'Planned diet-break cadence',
    subtitle: () => 'Scheduled maintenance weeks help preserve strength and adherence.',
    getOptions: () => [
      { value: 'none', label: 'Continuous', description: 'Adjust flexibly via weekly check-ins' },
      { value: '6', label: 'Every 6 weeks', description: '1-week maintenance break every 6 weeks' },
      { value: '8', label: 'Every 8 weeks', description: 'Standard balanced fat-loss block' },
      { value: 'weekend_refeed', label: 'Weekly 1-day refeed', description: 'Higher carb refeed on heaviest lifting day' },
    ],
    getDefault: () => '8',
  },
  {
    id: 'leanGainRatePct',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'slider',
    visibleIf: (s) => s.primaryGoal === 'muscle_gain',
    title: () => 'Weekly lean-gain rate',
    subtitle: () => '0.15%–0.40% BW/wk maximizes hypertrophy while minimizing unwanted fat gain.',
    min: 0.15,
    max: 0.4,
    step: 0.05,
    unit: () => '% BW/wk',
    getDefault: () => 0.25,
  },
  {
    id: 'maintenanceStyle',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: (s) => s.primaryGoal === 'maintenance',
    title: () => 'Maintenance transition style',
    subtitle: () => 'Choose dynamic steady maintenance or a gradual reverse-diet ramp.',
    getOptions: () => [
      { value: 'steady', label: 'Dynamic Steady Maintenance', description: 'Hold smoothly within ±1.5 lb of target trend weight' },
      { value: 'reverse_ramp', label: 'Reverse-Diet Ramp (+75 kcal/wk)', description: 'Gradually climb back from a prior deficit' },
    ],
    getDefault: () => 'steady',
  },
  {
    id: 'athleticSport',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: (s) => s.primaryGoal === 'athletic',
    title: () => 'Primary sport & energy system',
    subtitle: () => 'Calibrates glycogen demand and peri-workout fueling.',
    getOptions: () => [
      { value: 'field_court', label: 'Court / Field Sport (Basketball, Soccer, Tennis)' },
      { value: 'endurance', label: 'Endurance (Running, Cycling, Triathlon)' },
      { value: 'combat_strength', label: 'Strength / Combat (Powerlifting, Wrestling, MMA)' },
      { value: 'hybrid_cross', label: 'Hybrid / Functional Fitness' },
    ],
    getDefault: () => 'field_court',
  },
  {
    id: 'athleticSeasonPhase',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: (s) => s.primaryGoal === 'athletic',
    title: () => 'Current season phase',
    subtitle: () => 'In-season prioritizes recovery and peri-workout carbs; off-season builds capacity.',
    getOptions: () => [
      { value: 'in_season', label: 'In-Season (Peak Performance & Recovery)' },
      { value: 'off_season', label: 'Off-Season (Strength & Capacity Building)' },
    ],
    getDefault: () => 'in_season',
  },
  {
    id: 'trackingExperience',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'How familiar are you with food tracking?',
    subtitle: () => 'Helps tailor quick-log shortcuts, AI parsing, and check-in guidance.',
    getOptions: () => [
      { value: 'new', label: 'Brand New', description: 'Prefer fast AI text/photo logging & simple guidance', icon: 'sig1' },
      { value: 'some', label: 'Tracked Occasionally', description: 'Comfortable searching foods and scanning barcodes', icon: 'sig2' },
      { value: 'experienced', label: 'Experienced Tracker', description: 'Love granular gram precision & 84-micronutrient telemetry', icon: 'sig3' },
    ],
    getDefault: () => 'some',
  },
  {
    id: 'primaryChallenge',
    stage: 'goal',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What is your biggest nutrition hurdle?',
    subtitle: () => 'No judgment—we use this to tune meal suggestions and weekly strategies.',
    getOptions: () => [
      { value: 'protein', label: 'Hitting Daily Protein Targets', description: 'Especially on vegetarian / dairy-friendly diets', icon: 'prot_high' },
      { value: 'weekends', label: 'Weekend & Social Flexibility', description: 'Want to shift calories smoothly for social days', icon: 'cal2' },
      { value: 'busy', label: 'Busy Schedule & Logging Speed', description: 'Need 5-second AI text, barcode & Quick-Add workflows', icon: 'active' },
      { value: 'snacking', label: 'Late-Night Hunger & Satiety', description: 'Prioritize high-volume fiber and slow-digesting protein', icon: 'moon' },
      { value: 'eating_enough', label: 'Eating Enough for Muscle Gain', description: 'Need calorie-dense whole-food combos', icon: 'up' },
    ],
    getDefault: () => 'protein',
  },

  // ==========================================================================
  // STAGE 3: PROGRAM ("Set New Program" — 21 nodes: MacroFactor Program + Full Strength/Nutrition Blueprint)
  // ==========================================================================
  {
    id: 'programMode',
    stage: 'program',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Choose your coaching style',
    subtitle: () => 'Switch anytime in Strategy without losing historical data.',
    getOptions: () => [
      { value: 'coached', label: 'Coached', description: 'Weekly adaptive TDEE & macro targets managed for you', icon: 'star' },
      { value: 'collaborative', label: 'Collaborative', description: 'Adaptive energy budget with custom macro sliders', icon: 'balance' },
      { value: 'manual', label: 'Manual', description: 'Full direct control over daily targets', icon: 'sliders' },
    ],
    getDefault: () => 'coached',
  },
  {
    id: 'trainingMode',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What training will you do during this program?',
    subtitle: () => '',
    getOptions: (s) => {
      const opts: OnboardingOption[] = [];
      if (s.primaryGoal !== 'body_recomp') {
        opts.push({ value: 'none', label: 'None or Relaxed Activity', icon: 'yoga' });
      }
      opts.push(
        { value: 'strength_hypertrophy', label: 'Lifting', icon: 'dumbbell' },
        { value: 'sports_endurance', label: 'Cardio', icon: 'runner' },
        { value: 'hybrid', label: 'Cardio & Lifting', icon: 'checks' }
      );
      return opts;
    },
    getDefault: () => 'strength_hypertrophy',
  },
  {
    id: 'weeklyLiftingDays',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'slider',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Resistance training days per week',
    subtitle: () => 'Shapes your weekly split, MEV/MAV volume targets, and high-calorie training days.',
    min: 1,
    max: 7,
    step: 1,
    unit: () => 'days/wk',
    getDefault: () => 4,
  },
  {
    id: 'preferredSplit',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Preferred weekly split structure',
    subtitle: () => 'Matches your 126+ Exercise Library & Obsidian templates.',
    getOptions: () => [
      { value: 'upper_lower', label: 'Upper / Lower A & B', description: 'Balanced 4-day 2×/muscle frequency', icon: 'dumbbell' },
      { value: 'ppl', label: 'Push / Pull / Legs', description: '3- or 6-day hypertrophy specialization', icon: 'dumbbell' },
      { value: 'full_body', label: 'Full Body', description: 'High-efficiency 2–4 day compound sessions', icon: 'dumbbell' },
      { value: 'custom', label: 'Custom / Flexible', description: 'Start from an adaptive template and edit freely', icon: 'sliders' },
    ],
    getDefault: (s) => {
      const days = Number(s.weeklyLiftingDays) || 4;
      if (days <= 3) return 'full_body';
      if (days >= 5) return 'ppl';
      return 'upper_lower';
    },
  },
  {
    id: 'trainingEmphasis',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Which areas do you want to emphasize?',
    subtitle: () => 'Tilts weekly hard-set volume and exercise selection toward your priority muscles.',
    getOptions: () => [
      { value: 'balanced', label: 'Balanced Full-Body Hypertrophy', icon: 'balance' },
      { value: 'upper_bias', label: 'Upper Body (Chest, Back, Delts, Arms)', icon: 'dumbbell' },
      { value: 'lower_bias', label: 'Lower Body (Quads, Glutes, Hamstrings)', icon: 'runner' },
      { value: 'compound_strength', label: 'Compound Strength (Squat, Bench, Hinge)', icon: 'star' },
    ],
    getDefault: () => 'balanced',
  },
  {
    id: 'equipmentList',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'multi_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Available gym equipment',
    subtitle: () => 'Builds your primary Gym Profile and filters Obsidian exercise swaps.',
    getOptions: () => [
      { value: 'commercial_gym', label: 'Full Commercial Gym' },
      { value: 'barbell_rack', label: 'Barbell & Rack' },
      { value: 'dumbbells', label: 'Dumbbells' },
      { value: 'adjustable_bench', label: 'Adjustable Bench' },
      { value: 'cables_machines', label: 'Cables & Machines' },
      { value: 'pullup_bar', label: 'Pull-Up Bar' },
      { value: 'weighted_vest', label: 'Weighted Vest' },
      { value: 'kettlebell', label: 'Kettlebells' },
      { value: 'resistance_bands', label: 'Resistance Bands' },
      { value: 'treadmill', label: 'Treadmill' },
      { value: 'stationary_bike', label: 'Stationary Bike' },
      { value: 'bodyweight', label: 'Bodyweight Only' },
    ],
    getDefault: () => [
      'commercial_gym',
      'barbell_rack',
      'dumbbells',
      'adjustable_bench',
      'cables_machines',
      'pullup_bar',
    ],
  },
  {
    id: 'sessionDurationMinutes',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Typical workout duration',
    subtitle: () => 'Tunes exercises per split day and rest-timer defaults.',
    getOptions: () => [
      { value: '35', label: '30–40 min (Express)', icon: 'clock' },
      { value: '55', label: '45–60 min (Standard)', icon: 'clock' },
      { value: '75', label: '65–85 min (Extended Hypertrophy)', icon: 'clock' },
    ],
    getDefault: () => '55',
  },
  {
    id: 'typicalRir',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Typical working-set intensity (RIR)',
    subtitle: () => 'Calibrates Obsidian progressive overload load jumps.',
    getOptions: () => [
      { value: '3', label: '3 RIR / RPE 7', description: 'Moderate effort — technique & longevity', icon: 'sig1' },
      { value: '2', label: '2 RIR / RPE 8', description: 'Hypertrophy & progressive overload sweet spot', icon: 'sig2' },
      { value: '1', label: '0–1 RIR / RPE 9–10', description: 'High-intensity near-failure sets', icon: 'sig3' },
    ],
    getDefault: () => '2',
  },
  {
    id: 'jointConsiderations',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'multi_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Any joint sensitivities for Obsidian?',
    subtitle: () => 'Obsidian prioritizes joint-friendly swap angles when these are tagged.',
    getOptions: () => [
      { value: 'none', label: 'None / All Clear' },
      { value: 'shoulders', label: 'Shoulders' },
      { value: 'knees', label: 'Knees' },
      { value: 'lower_back', label: 'Lower Back' },
      { value: 'elbows_wrists', label: 'Elbows / Wrists' },
    ],
    getDefault: () => ['none'],
  },
  {
    id: 'trainingTimeOfDay',
    stage: 'program',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'When do you usually train?',
    subtitle: () => 'Aligns peri-workout carbohydrate & post-workout protein reminders.',
    getOptions: () => [
      { value: 'morning', label: 'Early Morning', description: 'Quick-digesting pre or front-loaded post-workout fuel', icon: 'clock' },
      { value: 'midday', label: 'Midday / Lunch', description: 'Balanced breakfast + post-training lunch', icon: 'clock' },
      { value: 'evening', label: 'Afternoon / Evening', description: 'Glycogen loaded from earlier meals', icon: 'clock' },
      { value: 'varies', label: 'Schedule Varies', description: 'Flexible daily meal timing', icon: 'clock' },
    ],
    getDefault: () => 'evening',
  },
  {
    id: 'neatGranularFocus',
    stage: 'program',
    domain: 'cardio_neat',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode === 'none',
    title: () => 'Daily step progression focus',
    subtitle: () => 'Supports sustainable energy expenditure without structured lifting.',
    getOptions: () => [
      { value: 'maintain_steps', label: 'Maintain current daily steps', icon: 'footprints' },
      { value: 'add_1500', label: 'Add +1,500 steps/day gradually', icon: 'footprints' },
      { value: 'add_3000', label: 'Build toward 10,000 steps/day', icon: 'footprints' },
    ],
    getDefault: () => 'add_1500',
  },
  {
    id: 'cardioModalities',
    stage: 'program',
    domain: 'cardio_neat',
    inputType: 'multi_select',
    visibleIf: () => true,
    title: () => 'Preferred cardio & conditioning modalities',
    subtitle: () => 'Pre-populates quick MET cardio presets in your Fitness wing.',
    getOptions: () => [
      { value: 'incline_walk', label: 'Incline Walking' },
      { value: 'indoor_cycling', label: 'Indoor Cycling' },
      { value: 'running', label: 'Running' },
      { value: 'pickup_sports', label: 'Pickup Sports' },
      { value: 'rowing', label: 'Rowing / Elliptical' },
      { value: 'yoga_mobility', label: 'Yoga & Mobility' },
    ],
    getDefault: () => ['incline_walk', 'indoor_cycling'],
  },
  {
    id: 'weeklyCardioMinutes',
    stage: 'program',
    domain: 'cardio_neat',
    inputType: 'slider',
    visibleIf: () => true,
    title: () => 'Dedicated weekly cardio minutes',
    subtitle: () => 'Outside daily step counts—helps calibrate initial energy expenditure.',
    min: 0,
    max: 420,
    step: 15,
    unit: () => 'min/wk',
    getDefault: () => 90,
  },
  {
    id: 'stepInformedExpenditure',
    stage: 'program',
    domain: 'cardio_neat',
    inputType: 'toggle',
    visibleIf: () => true,
    title: () => 'Enable step-informed expenditure modifier?',
    subtitle: () => 'Allows meaningful changes in daily step counts to gently inform short-term TDEE.',
    getDefault: () => true,
  },
  {
    id: 'dietaryPattern',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Dietary preferences & guardrails',
    subtitle: () => 'Filters food search, AI parsers, and auto-pins key micronutrients.',
    getOptions: () => [
      {
        value: 'vegetarian_dairy',
        label: 'Lacto-Vegetarian',
        description: 'Dairy allowed; strictly no meat, fish, or eggs',
        icon: 'leaf',
      },
      {
        value: 'vegan',
        label: 'Plant-Based / Vegan',
        description: '100% plant-derived whole foods',
        icon: 'leaf',
      },
      { value: 'pescatarian', label: 'Pescatarian', description: 'Plant + dairy + seafood', icon: 'plate' },
      { value: 'omnivore', label: 'Omnivore', description: 'No food group exclusions', icon: 'plate' },
    ],
    getDefault: () => 'vegetarian_dairy',
  },
  {
    id: 'allergies',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'multi_select',
    visibleIf: () => true,
    title: () => 'Any food allergies or intolerances?',
    subtitle: () => 'Used as advisory filters across recipes and AI food parsing.',
    getOptions: () => [
      { value: 'none', label: 'None' },
      { value: 'peanuts', label: 'Peanuts' },
      { value: 'tree_nuts', label: 'Tree Nuts' },
      { value: 'gluten', label: 'Gluten' },
      { value: 'soy', label: 'Soy' },
      { value: 'lactose', label: 'Lactose Sensitivity' },
    ],
    getDefault: () => ['none'],
  },
  {
    id: 'carbFatRatio',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What is your preferred diet?',
    subtitle: () => '',
    getOptions: () => [
      {
        value: 'balanced',
        label: 'Balanced',
        description: 'Standard distribution of carbs and fat',
        icon: 'balance',
      },
      {
        value: 'higher_carb',
        label: 'Low-fat',
        description: 'Fat will be reduced to prioritize carb and protein intake',
        icon: 'bowl',
      },
      {
        value: 'higher_fat',
        label: 'Low-carb',
        description: 'Carbs will be reduced to prioritize fat and protein intake',
        icon: 'plate',
      },
      {
        value: 'keto',
        label: 'Keto',
        description: 'Carbs will be very restricted to allow for higher fat intake',
        icon: 'avocado',
      },
    ],
    getDefault: (s) => (s.primaryGoal === 'athletic' ? 'higher_carb' : 'balanced'),
  },
  {
    id: 'proteinPreference',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What is your preferred protein intake?',
    subtitle: () => '',
    getOptions: () => [
      { value: 'low', label: 'Low', description: 'On the low side of the optimal range.', icon: 'peanut' },
      { value: 'moderate', label: 'Moderate', description: 'In the middle of the optimal range.', icon: 'prot_med' },
      { value: 'high', label: 'High', description: 'On the high end of the optimal range.', icon: 'prot_high' },
      { value: 'extra_high', label: 'Extra High', description: 'Highest recommended intake.', icon: 'prot_max' },
    ],
    getDefault: (s) => (s.primaryGoal === 'fat_loss' ? 'extra_high' : 'high'),
  },
  {
    id: 'calorieFloorPreference',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What Calorie floor do you prefer?',
    subtitle: () => '',
    getOptions: (s) => {
      const floor = s.sex === 'female' ? SAFETY_CALORIE_FLOOR_FEMALE : SAFETY_CALORIE_FLOOR_MALE;
      return [
        {
          value: 'standard',
          label: 'Standard Floor',
          description: `Your Calorie recommendations will never go below ${floor} kcal`,
          icon: 'star',
        },
        {
          value: 'conservative',
          label: 'Higher Recovery Floor',
          description: `Protects energy at ${floor + 200} kcal minimum for high training output`,
          icon: 'alert',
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
    title: () => 'How would you like to distribute Calorie targets throughout the week?',
    subtitle: () => '',
    getOptions: () => [
      {
        value: 'even',
        label: 'Distribute Evenly',
        description: 'Distribute your Calorie targets evenly across all days of the week.',
        icon: 'bars_even',
      },
      {
        value: 'shift',
        label: 'Shift Calorie Targets',
        description: 'Distribute your Calorie targets to increase them on training days.',
        icon: 'bars_wave',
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
    title: () => 'Preferred daily meal structure',
    subtitle: () => 'Helps organize your Food Log timeline slots and per-meal protein pacing.',
    getOptions: () => [
      { value: '2-3', label: '2 – 3 Larger Meals', description: 'Higher satiety per sitting', icon: 'bowl' },
      { value: '3+1', label: '3 Meals + 1 Protein Snack', description: 'Balanced MPS distribution across the day', icon: 'bowl' },
      { value: '4-5', label: '4 – 5 Smaller Meals', description: 'Steady energy for high-calorie targets', icon: 'bowl' },
      { value: 'flexible', label: 'Flexible / Varies Daily', description: 'No rigid meal window', icon: 'sliders' },
    ],
    getDefault: () => '3+1',
  },
  {
    id: 'periWorkoutFueling',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: (s) => s.primaryGoal === 'athletic' || s.trainingMode === 'hybrid',
    title: () => 'Peri-workout carbohydrate fueling',
    subtitle: () => 'Allocates pre/post-training carbs around high-output sessions.',
    getOptions: () => [
      { value: 'standard', label: 'Standard (30g pre + 45g post)' },
      { value: 'high_output', label: 'High-Output (50g pre + 70g post)' },
      { value: 'fasted_morning', label: 'Fasted AM (Front-load post-workout)' },
    ],
    getDefault: () => 'standard',
  },
  {
    id: 'supplementStack',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'multi_select',
    visibleIf: () => true,
    title: () => 'Daily supplements or staples you take',
    subtitle: () => 'Pins relevant micronutrients and quick-add staples to your Food Logger.',
    getOptions: () => [
      { value: 'whey_plant', label: 'Whey / Plant Protein' },
      { value: 'creatine', label: 'Creatine Monohydrate' },
      { value: 'vitamin_d3', label: 'Vitamin D3' },
      { value: 'vitamin_b12', label: 'Vitamin B12' },
      { value: 'algae_omega3', label: 'Algae Omega-3' },
      { value: 'electrolytes', label: 'Electrolytes / Magnesium' },
      { value: 'none', label: 'None' },
    ],
    getDefault: () => ['whey_plant', 'creatine', 'vitamin_b12'],
  },
  {
    id: 'weighInFrequency',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'How often do you plan to weigh in?',
    subtitle: () => 'More weigh-ins smooth EMA trend faster—missing days never incurs any penalty.',
    getOptions: () => [
      { value: 'daily', label: 'Daily Morning Weigh-Ins', description: 'Highest EMA Trend Weight precision', icon: 'scale_eq' },
      { value: '3_to_4', label: '3 – 4 Times / Week', description: 'Great accuracy with low friction', icon: 'scale_eq' },
      { value: 'weekly', label: 'Once Per Week', description: 'Relaxed cadence', icon: 'scale_eq' },
    ],
    getDefault: () => 'daily',
  },
  {
    id: 'checkInDay',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Weekly Coach Check-In day',
    subtitle: () => 'Your adaptive TDEE and macro targets update cleanly on this day.',
    getOptions: () => [
      { value: 'Monday', label: 'Monday', icon: 'cal1' },
      { value: 'Wednesday', label: 'Wednesday', icon: 'cal1' },
      { value: 'Friday', label: 'Friday', icon: 'cal1' },
      { value: 'Saturday', label: 'Saturday', icon: 'cal1' },
      { value: 'Sunday', label: 'Sunday', icon: 'cal1' },
    ],
    getDefault: () => 'Monday',
  },
  {
    id: 'priorityMicronutrients',
    stage: 'program',
    domain: 'nutrition_rules',
    inputType: 'multi_select',
    visibleIf: () => true,
    title: () => 'Priority micronutrients to pin',
    subtitle: (s) =>
      s.dietaryPattern === 'vegetarian_dairy' || s.dietaryPattern === 'vegan'
        ? 'Auto-preselected Vitamin B12, Iron, Zinc, Calcium & Omega-3 for your vegetarian/vegan profile.'
        : 'All 84 micronutrients are tracked daily—pin your top 5 here.',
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

export function hydrateVisibleDefaults(state: OnboardingAnswers): OnboardingAnswers {
  const next = pruneHiddenAnswers(state);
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

export function buildSplitDays(
  preferredSplit: 'ppl' | 'upper_lower' | 'full_body' | string,
  liftingDays: number
): { splitName: string; splitDays: SplitDayPlan[] } {
  const splitDays = buildInitialSplitDays('strength_hypertrophy', preferredSplit, liftingDays);
  const splitName =
    preferredSplit === 'ppl'
      ? 'Push / Pull / Legs'
      : preferredSplit === 'full_body'
        ? 'Full Body Strength'
        : 'Upper / Lower A & B';
  return { splitName, splitDays };
}

export function buildInitialSplitDays(
  trainingMode: TrainingMode,
  preferredSplit: string,
  liftingDays: number
): SplitDayPlan[] {
  if (trainingMode === 'none' || liftingDays <= 0) return [];

  if (preferredSplit === 'ppl') {
    return [
      {
        id: 'push_a',
        name: 'Push A (Chest & Delts)',
        focus: 'Chest, Shoulders, Triceps',
        dayOfWeek: 1,
        targetExerciseIds: ['db_incline_press', 'machine_chest_press', 'db_lateral_raise', 'overhead_cable_extension', 'cable_chest_fly'],
        estimatedMinutes: 55,
      },
      {
        id: 'pull_a',
        name: 'Pull A (Back & Biceps)',
        focus: 'Lats, Upper Back, Biceps',
        dayOfWeek: 2,
        targetExerciseIds: ['lat_pulldown_wide', 'chest_supported_db_row', 'cable_face_pull', 'incline_db_curl', 'db_hammer_curl'],
        estimatedMinutes: 55,
      },
      {
        id: 'legs_a',
        name: 'Legs A (Quads & Posterior)',
        focus: 'Quads, Hamstrings, Glutes, Calves',
        dayOfWeek: 4,
        targetExerciseIds: ['barbell_back_squat', 'barbell_rdl', 'bulgarian_split_squat', 'seated_leg_curl', 'standing_calf_raise'],
        estimatedMinutes: 60,
      },
    ].slice(0, Math.min(3, liftingDays));
  }

  if (preferredSplit === 'full_body') {
    return [
      {
        id: 'full_a',
        name: 'Full Body A',
        focus: 'Squat, Horizontal Push, Horizontal Pull, Core',
        dayOfWeek: 1,
        targetExerciseIds: ['barbell_back_squat', 'db_incline_press', 'seated_cable_row', 'db_lateral_raise', 'hanging_leg_raise'],
        estimatedMinutes: 55,
      },
      {
        id: 'full_b',
        name: 'Full Body B',
        focus: 'Hinge, Vertical Push, Vertical Pull, Arms',
        dayOfWeek: 3,
        targetExerciseIds: ['barbell_rdl', 'seated_db_ohp', 'pullup', 'incline_db_curl', 'cable_triceps_pushdown'],
        estimatedMinutes: 55,
      },
      {
        id: 'full_c',
        name: 'Full Body C',
        focus: 'Unilateral Legs, Chest, Back, Posterior',
        dayOfWeek: 5,
        targetExerciseIds: ['bulgarian_split_squat', 'barbell_bench_press', 'chest_supported_db_row', 'seated_leg_curl', 'standing_calf_raise'],
        estimatedMinutes: 55,
      },
    ].slice(0, Math.max(1, Math.min(3, liftingDays)));
  }

  return [
    {
      id: 'upper_a',
      name: 'Upper Body A',
      focus: 'Horizontal Push/Pull, Delts & Arms',
      dayOfWeek: 1,
      targetExerciseIds: ['barbell_bench_press', 'chest_supported_db_row', 'seated_db_ohp', 'lat_pulldown_neutral', 'db_lateral_raise', 'incline_db_curl'],
      estimatedMinutes: 55,
    },
    {
      id: 'lower_a',
      name: 'Lower Body A',
      focus: 'Quad-Biased Squat, Hinge, Calves & Core',
      dayOfWeek: 2,
      targetExerciseIds: ['barbell_back_squat', 'barbell_rdl', 'leg_extension', 'seated_leg_curl', 'standing_calf_raise', 'hanging_leg_raise'],
      estimatedMinutes: 60,
    },
    {
      id: 'upper_b',
      name: 'Upper Body B',
      focus: 'Incline Press, Vertical Pull, Rear Delts & Triceps',
      dayOfWeek: 4,
      targetExerciseIds: ['db_incline_press', 'pullup', 'seated_cable_row', 'cable_chest_fly', 'cable_face_pull', 'overhead_cable_extension'],
      estimatedMinutes: 55,
    },
    {
      id: 'lower_b',
      name: 'Lower Body B',
      focus: 'Posterior Chain, Unilateral Quads & Core',
      dayOfWeek: 5,
      targetExerciseIds: ['barbell_hip_thrust', 'bulgarian_split_squat', 'db_rdl', 'leg_press', 'seated_calf_raise', 'cable_crunch'],
      estimatedMinutes: 60,
    },
  ].slice(0, Math.max(1, Math.min(4, liftingDays)));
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

  const baseSafetyFloor = getCalorieSafetyFloor(sex, bmrKcal, age);
  const safetyFloorKcal =
    answers.calorieFloorPreference === 'conservative' ? baseSafetyFloor + 200 : baseSafetyFloor;

  let weeklyRatePctBW = 0;
  let targetCalories = initialTDEE;
  const safetyNotes: string[] = [];
  let safetyFloorApplied = false;

  if (primaryGoal === 'fat_loss') {
    const requestedRate = Number(answers.fatLossRatePct) || 0.6;
    const lowBF = isLowBodyFat(sex, bodyFatPct);
    let maxAllowedRate = lowBF ? 0.5 : 1.0;

    if (isYouth) {
      maxAllowedRate = Math.min(maxAllowedRate, 0.35);
      safetyNotes.push(
        `Youth growth guardrail (age ${age}): gentle pace cap (≤0.35% BW/wk) and growth-preserving calorie floor active.`
      );
    }
    if (sleepHours === '<6h' || stressLevel === 'high' || stressLevel === 'very_high') {
      maxAllowedRate = Math.min(maxAllowedRate, 0.65);
      safetyNotes.push(
        'Recovery-aware pacing applied for low sleep / elevated daily stress to protect lean tissue and adherence.'
      );
    }

    weeklyRatePctBW = Math.min(maxAllowedRate, Math.max(0.2, requestedRate));
    if (lowBF && requestedRate > 0.5) {
      safetyNotes.push(
        'Low body-fat safety cap limited loss pace to 0.5% BW/week to protect lean tissue.'
      );
    }
    const weeklyLossLbs = kgToLbs(currentWeightKg) * (weeklyRatePctBW / 100);
    const rawDeficit = Math.min(MAX_SAFE_DEFICIT_KCAL, Math.round((weeklyLossLbs * 3500) / 7));
    const uncappedTarget = initialTDEE - rawDeficit;
    if (uncappedTarget < safetyFloorKcal) {
      targetCalories = safetyFloorKcal;
      safetyFloorApplied = true;
      safetyNotes.push(
        `Calorie safety floor applied (${safetyFloorKcal} kcal/day minimum) to prevent overly aggressive deficits.`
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
        `Youth growth-supportive surplus calibrated for age ${age} with bone- and muscle-building micronutrient focus.`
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
      `Healthy-aging calibration (age ${age}): muscle-preserving protein floor and Vitamin D / Calcium / B12 priority active.`
    );
  }
  proteinG = Math.min(proteinG, Math.round((targetCalories * 0.42) / 4));

  // Joint considerations & sleep/stress recovery note
  const joints = Array.isArray(answers.jointConsiderations)
    ? (answers.jointConsiderations as string[]).filter((j) => j !== 'none')
    : [];
  if (joints.length > 0) {
    safetyNotes.push(
      `Joint-friendly progression noted for: ${joints.join(', ')} (use Smart Swap in Fitness anytime).`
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

  const selectedEquipment = Array.isArray(answers.equipmentList)
    ? (answers.equipmentList as EquipmentId[])
    : DEFAULT_GYM_PROFILES[0].equipment;

  const customPrimaryGym: GymProfile = {
    id: 'primary_gym',
    name: selectedEquipment.includes('commercial_gym')
      ? 'Primary Commercial Gym'
      : selectedEquipment.includes('dumbbells')
        ? 'Primary Home Gym'
        : 'Primary Bodyweight Setup',
    description: 'Configured from your onboarding equipment checklist',
    equipment: selectedEquipment.length > 0 ? selectedEquipment : ['bodyweight'],
  };

  const preferredSplit = String(answers.preferredSplit || 'upper_lower');
  const splitDays = buildInitialSplitDays(trainingMode, preferredSplit, weeklyLiftingDays);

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

  const activePlan: ActivePlan = {
    goal: primaryGoal,
    bmrFormula: formula,
    bmrKcal,
    initialTDEE,
    weeklyRatePctBW,
    calorieCyclingEnabled,
    trainingDayDeltaKcal,
    restDayDeltaKcal,
    splitName:
      trainingMode === 'none'
        ? 'NEAT & Daily Steps Focus'
        : preferredSplit === 'ppl'
          ? 'Push / Pull / Legs'
          : preferredSplit === 'full_body'
            ? 'Full Body Strength'
            : 'Upper / Lower A & B',
    splitDays,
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
      showQuickAdd: true,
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
