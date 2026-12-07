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

export type OnboardingInputType =
  | 'single_select'
  | 'multi_select'
  | 'number'
  | 'height'
  | 'body_fat_cards'
  | 'slider'
  | 'toggle'
  | 'measurements';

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
  domain: 'biometrics' | 'goal_pacing' | 'fitness_split' | 'cardio_neat' | 'nutrition_rules';
  inputType: OnboardingInputType;
  visibleIf: (state: OnboardingAnswers) => boolean;
  title: (state: OnboardingAnswers) => string;
  subtitle: (state: OnboardingAnswers) => string;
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

export function getCalorieSafetyFloor(sex: BiologicalSex, bmrKcal: number): number {
  const absoluteMin = sex === 'female' ? SAFETY_CALORIE_FLOOR_FEMALE : SAFETY_CALORIE_FLOOR_MALE;
  return Math.max(absoluteMin, Math.round(bmrKcal * 0.95));
}

export function isLowBodyFat(sex: BiologicalSex, bodyFatPct?: number): boolean {
  if (typeof bodyFatPct !== 'number' || Number.isNaN(bodyFatPct)) return false;
  return sex === 'male' ? bodyFatPct <= 12 : bodyFatPct <= 20;
}

/**
 * 34-Node Conditional Directed Acyclic Graph (DAG) covering:
 * 1. Biometrics & Baseline (9 nodes)
 * 2. Primary Goal, Pacing & Program Mode (9 nodes)
 * 3. Fitness, Gym Profiles, Equipment & Split (7 nodes)
 * 4. Cardio & Daily NEAT (3 nodes)
 * 5. Nutrition & Micronutrient Rules (6 nodes)
 */
export const ONBOARDING_NODES: OnboardingNode[] = [
  // ===================== 1. BIOMETRICS & BASELINE (9) =====================
  {
    id: 'unitSystem',
    domain: 'biometrics',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Preferred measurement units',
    subtitle: () => 'Switchable anytime in Profile & Lab—all internal math stays metric-exact.',
    getOptions: () => [
      { value: 'imperial', label: 'Imperial (lbs, ft/in, fl oz)', badge: 'Default' },
      { value: 'metric', label: 'Metric (kg, cm, ml)' },
    ],
    getDefault: () => 'imperial',
  },
  {
    id: 'sex',
    domain: 'biometrics',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Biological sex for metabolic & DRI equations',
    subtitle: () => 'Used for Mifflin-St Jeor BMR, safe calorie floors, and 84-micronutrient DRI baselines.',
    getOptions: () => [
      { value: 'male', label: 'Male', description: 'Male physiological BMR & DRI reference values' },
      { value: 'female', label: 'Female', description: 'Female physiological BMR, DRI & optional cycle tracking' },
    ],
    getDefault: () => 'male',
  },
  {
    id: 'age',
    domain: 'biometrics',
    inputType: 'number',
    visibleIf: () => true,
    title: () => 'How old are you?',
    subtitle: () => 'Age calibrates resting metabolic rate and age-adjusted micronutrient DRIs.',
    min: 16,
    max: 90,
    step: 1,
    unit: () => 'yrs',
    getDefault: () => 26,
  },
  {
    id: 'heightCm',
    domain: 'biometrics',
    inputType: 'height',
    visibleIf: () => true,
    title: () => 'What is your height?',
    subtitle: () => 'Used alongside body weight to estimate baseline energy expenditure.',
    min: 130,
    max: 230,
    step: 1,
    unit: (s) => (s.unitSystem === 'metric' ? 'cm' : 'ft/in'),
    getDefault: (s) => (s.sex === 'female' ? 165 : 178),
  },
  {
    id: 'currentWeightKg',
    domain: 'biometrics',
    inputType: 'number',
    visibleIf: () => true,
    title: () => 'Current scale weight',
    subtitle: () => 'We track a smoothed EMA trend weight (α = 0.13) so normal daily water shifts never throw off coaching.',
    min: 38,
    max: 220,
    step: 0.5,
    unit: (s) => (s.unitSystem === 'metric' ? 'kg' : 'lbs'),
    getDefault: (s) => (s.sex === 'female' ? 62 : 78),
  },
  {
    id: 'bodyFatEstimate',
    domain: 'biometrics',
    inputType: 'body_fat_cards',
    visibleIf: () => true,
    title: () => 'Estimated body fat range',
    subtitle: () => 'Selecting a range enables Katch-McArdle lean-mass BMR; choosing "I don’t know" switches cleanly to Mifflin-St Jeor.',
    contextPill: (s) =>
      s.bodyFatEstimate === 'unknown'
        ? 'Formula: Mifflin-St Jeor (No BF% required)'
        : 'Formula: Katch-McArdle (Lean-mass calibrated)',
    getOptions: (s) =>
      s.sex === 'female'
        ? [
            { value: '18', label: '16–20%', description: 'Athletic & lean definition', bodyFatPct: 18 },
            { value: '24', label: '21–26%', description: 'Fit / moderate definition', bodyFatPct: 24 },
            { value: '30', label: '27–32%', description: 'Average healthy range', bodyFatPct: 30 },
            { value: '36', label: '33%+', description: 'Higher body fat reserve', bodyFatPct: 36 },
            { value: 'unknown', label: "I don't know", description: 'Use Mifflin-St Jeor BMR equation' },
          ]
        : [
            { value: '11', label: '9–12%', description: 'Very lean / visible abs', bodyFatPct: 11 },
            { value: '16', label: '13–18%', description: 'Athletic / lean build', bodyFatPct: 16 },
            { value: '22', label: '19–25%', description: 'Average / moderate build', bodyFatPct: 22 },
            { value: '29', label: '26%+', description: 'Higher body fat reserve', bodyFatPct: 29 },
            { value: 'unknown', label: "I don't know", description: 'Use Mifflin-St Jeor BMR equation' },
          ],
    getDefault: (s) => (s.sex === 'female' ? '24' : '16'),
  },
  {
    id: 'weightTrend30d',
    domain: 'biometrics',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => '30-day body weight trend',
    subtitle: () => 'Helps calibrate your starting TDEE before your first 14 days of adaptive check-ins.',
    getOptions: () => [
      { value: 'losing', label: 'Trending down', description: 'Lost > 1–2 lbs over the last month' },
      { value: 'stable', label: 'Roughly stable', description: 'Holding within ±1–2 lbs' },
      { value: 'gaining', label: 'Trending up', description: 'Gained > 1–2 lbs over the last month' },
    ],
    getDefault: () => 'stable',
  },
  {
    id: 'trackMeasurements',
    domain: 'biometrics',
    inputType: 'toggle',
    visibleIf: () => true,
    title: () => 'Include baseline tape measurements?',
    subtitle: () => 'Optional waist/chest/arm tracking—especially helpful during body recomposition.',
    getDefault: () => false,
  },
  {
    id: 'cycleTrackingEnabled',
    domain: 'biometrics',
    inputType: 'toggle',
    visibleIf: (s) => s.sex === 'female',
    title: () => 'Enable menstrual cycle phase tagging?',
    subtitle: () => 'Optional neutral phase tags on daily logs to contextualize scale fluctuations and training readiness.',
    contextPill: () => 'Shown based on female profile (optional)',
    getDefault: () => false,
  },

  // ===================== 2. PRIMARY GOAL, PACING & PROGRAM MODE (9) =====================
  {
    id: 'primaryGoal',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'What is your primary physiological goal?',
    subtitle: () => 'This dynamically unlocks goal-specific pacing, protein floors, and calorie cycling rules.',
    getOptions: () => [
      { value: 'fat_loss', label: 'Fat Loss', description: 'Controlled deficit with high protein floor & lean-mass protection' },
      { value: 'body_recomp', label: 'Body Recomposition', description: 'Simultaneous fat reduction & strength gain via training/rest cycling' },
      { value: 'muscle_gain', label: 'Lean Muscle Gain', description: 'Measured surplus minimizing excess fat accumulation' },
      { value: 'maintenance', label: 'Maintenance & Health', description: 'Hold weight steady while optimizing strength & 84 micronutrients' },
      { value: 'athletic', label: 'Athletic Performance', description: 'Sport-specific season fueling & peri-workout carbohydrates' },
    ],
    getDefault: () => 'body_recomp',
  },
  {
    id: 'programMode',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Choose your coaching program mode',
    subtitle: () => 'Switch between Coached, Collaborative, or Manual anytime without losing historical data.',
    getOptions: () => [
      { value: 'coached', label: 'Coached (Adaptive)', badge: 'Recommended', description: 'Auto-adjusts weekly TDEE and macro targets from your telemetry' },
      { value: 'collaborative', label: 'Collaborative', description: 'Engine sets energy budget while you customize macro sliders' },
      { value: 'manual', label: 'Manual', description: 'Full direct control over daily or per-day custom targets' },
    ],
    getDefault: () => 'coached',
  },
  {
    id: 'goalWeightKg',
    domain: 'goal_pacing',
    inputType: 'number',
    visibleIf: (s) => s.primaryGoal === 'fat_loss' || s.primaryGoal === 'muscle_gain',
    title: (s) => (s.primaryGoal === 'fat_loss' ? 'Target goal weight' : 'Target lean-gain weight'),
    subtitle: () => 'Used strictly for progress telemetry and milestone pacing—never for guilt or deadlines.',
    contextPill: (s) =>
      s.primaryGoal === 'fat_loss' ? 'Unlocked by Fat Loss goal' : 'Unlocked by Muscle Gain goal',
    min: 40,
    max: 200,
    step: 0.5,
    unit: (s) => (s.unitSystem === 'metric' ? 'kg' : 'lbs'),
    getDefault: (s) => {
      const cur = Number(s.currentWeightKg) || 75;
      return s.primaryGoal === 'fat_loss'
        ? Math.round((cur - 5) * 2) / 2
        : Math.round((cur + 4) * 2) / 2;
    },
  },
  {
    id: 'fatLossRatePct',
    domain: 'goal_pacing',
    inputType: 'slider',
    visibleIf: (s) => s.primaryGoal === 'fat_loss',
    title: () => 'Weekly fat-loss pacing (% body weight / week)',
    subtitle: (s) => {
      const bf = s.bodyFatEstimate !== 'unknown' ? Number(s.bodyFatEstimate) : undefined;
      return isLowBodyFat((s.sex as BiologicalSex) || 'male', bf)
        ? 'Low body-fat safety cap active: capped at 0.5% BW/wk to preserve lean muscle.'
        : 'Sustainable range is 0.25%–1.0% BW/wk with automatic calorie safety floors.';
    },
    contextPill: (s) => {
      const bf = s.bodyFatEstimate !== 'unknown' ? Number(s.bodyFatEstimate) : undefined;
      return isLowBodyFat((s.sex as BiologicalSex) || 'male', bf)
        ? 'Low-BF Safety Cap: Max 0.5% BW/wk'
        : 'Protein floor elevated to 1.0–1.2 g/lb LBM';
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
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: (s) => s.primaryGoal === 'fat_loss',
    title: () => 'Planned diet-break / refeed cadence',
    subtitle: () => 'Scheduled maintenance weeks support training output and metabolic adherence.',
    contextPill: () => 'Fat Loss Recovery Strategy',
    getOptions: () => [
      { value: 'none', label: 'Continuous (no fixed breaks)', description: 'Adjust flexibly via check-ins' },
      { value: '6', label: 'Every 6 weeks', description: '1-week maintenance break every 6 weeks' },
      { value: '8', label: 'Every 8 weeks', description: 'Balanced standard cutting block' },
      { value: 'weekend_refeed', label: 'Weekly 1-day refeed', description: 'Higher carb refeed on heaviest training day' },
    ],
    getDefault: () => '8',
  },
  {
    id: 'leanGainRatePct',
    domain: 'goal_pacing',
    inputType: 'slider',
    visibleIf: (s) => s.primaryGoal === 'muscle_gain',
    title: () => 'Weekly lean-gain rate (% body weight / week)',
    subtitle: () => '0.15%–0.40% BW/wk maximizes hypertrophy while minimizing unwanted fat gain.',
    contextPill: () => 'Unlocked by Lean Muscle Gain goal',
    min: 0.15,
    max: 0.4,
    step: 0.05,
    unit: () => '% BW/wk',
    getDefault: () => 0.25,
  },
  {
    id: 'maintenanceStyle',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: (s) => s.primaryGoal === 'maintenance',
    title: () => 'Maintenance transition style',
    subtitle: () => 'Choose immediate steady maintenance or a gradual reverse-diet ramp.',
    contextPill: () => 'Goal weight skipped for Maintenance',
    getOptions: () => [
      { value: 'steady', label: 'Immediate Steady Maintenance', description: 'Hold directly at estimated TDEE' },
      { value: 'reverse_ramp', label: 'Reverse-Diet Ramp (+75 kcal/wk)', description: 'Gradually climb back from a prior deficit' },
    ],
    getDefault: () => 'steady',
  },
  {
    id: 'athleticSport',
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: (s) => s.primaryGoal === 'athletic',
    title: () => 'Primary sport & energy system',
    subtitle: () => 'Calibrates glycogen demand and peri-workout fueling.',
    contextPill: () => 'Unlocked by Athletic Performance goal',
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
    domain: 'goal_pacing',
    inputType: 'single_select',
    visibleIf: (s) => s.primaryGoal === 'athletic',
    title: () => 'Current season phase',
    subtitle: () => 'In-season prioritizes recovery and peri-workout carbs; off-season allows hypertrophy building.',
    contextPill: (s) => `Sport: ${String(s.athleticSport || 'Athletic')}`,
    getOptions: () => [
      { value: 'in_season', label: 'In-Season (Peak Performance & Recovery)' },
      { value: 'off_season', label: 'Off-Season (Strength & Capacity Building)' },
    ],
    getDefault: () => 'in_season',
  },

  // ===================== 3. FITNESS, GYM PROFILES & SPLIT (7) =====================
  {
    id: 'trainingMode',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Primary training style',
    subtitle: (s) =>
      s.primaryGoal === 'body_recomp'
        ? 'Body recomposition relies on progressive resistance training.'
        : 'Selecting "None" skips lifting splits and expands daily NEAT/step guidance.',
    getOptions: (s) => {
      const base: OnboardingOption[] = [
        { value: 'strength_hypertrophy', label: 'Strength & Hypertrophy', description: 'Barbells, dumbbells, cables, and progressive overload' },
        { value: 'hybrid', label: 'Hybrid (Lifting + Cardio/Sport)', description: 'Structured lifting paired with conditioning' },
        { value: 'sports_endurance', label: 'Sports & Endurance', description: 'Conditioning-focused with supportive strength work' },
      ];
      if (s.primaryGoal !== 'body_recomp') {
        base.push({
          value: 'none',
          label: 'No Structured Lifting (Steps & NEAT)',
          description: 'Skip gym splits and focus on nutrition + daily movement',
        });
      }
      return base;
    },
    getDefault: () => 'strength_hypertrophy',
  },
  {
    id: 'weeklyLiftingDays',
    domain: 'fitness_split',
    inputType: 'slider',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Resistance training days per week',
    subtitle: () => 'Shapes your weekly split, MEV/MAV volume targets, and calorie cycling schedule.',
    contextPill: (s) => `Training Mode: ${String(s.trainingMode || 'strength_hypertrophy').replace('_', ' ')}`,
    min: 1,
    max: 7,
    step: 1,
    unit: () => 'days/wk',
    getDefault: () => 4,
  },
  {
    id: 'preferredSplit',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Preferred weekly split structure',
    subtitle: () => 'We auto-build your initial split days and match exercises to your gym equipment.',
    contextPill: (s) => `${Number(s.weeklyLiftingDays) || 4} lifting days/week`,
    getOptions: () => [
      { value: 'upper_lower', label: 'Upper / Lower A & B', description: 'Optimal 4-day balanced frequency (2x/muscle/wk)' },
      { value: 'ppl', label: 'Push / Pull / Legs', description: 'Classic 3- or 6-day hypertrophy specialization' },
      { value: 'full_body', label: 'Full Body', description: 'High-efficiency 2–4 day compound sessions' },
      { value: 'custom', label: 'Custom / Flexible', description: 'Start from an adaptive template and customize freely' },
    ],
    getDefault: (s) => {
      const days = Number(s.weeklyLiftingDays) || 4;
      if (days <= 3) return 'full_body';
      if (days >= 5) return 'ppl';
      return 'upper_lower';
    },
  },
  {
    id: 'equipmentList',
    domain: 'fitness_split',
    inputType: 'multi_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Available gym equipment',
    subtitle: () => 'Creates your primary Gym Profile and filters the 126-exercise library + Coach Bot swaps.',
    getOptions: () => [
      { value: 'commercial_gym', label: 'Full Commercial Gym' },
      { value: 'barbell_rack', label: 'Barbell & Squat Rack' },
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
    getDefault: () => ['commercial_gym', 'barbell_rack', 'dumbbells', 'adjustable_bench', 'cables_machines', 'pullup_bar'],
  },
  {
    id: 'sessionDurationMinutes',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Typical workout session duration',
    subtitle: () => 'Calibrates exercises per split day and rest-timer pacing.',
    getOptions: () => [
      { value: '35', label: '30–40 min (Express)' },
      { value: '55', label: '45–60 min (Standard)' },
      { value: '75', label: '65–85 min (Extended Hypertrophy)' },
    ],
    getDefault: () => '55',
  },
  {
    id: 'typicalRir',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Typical working-set intensity (RIR / RPE)',
    subtitle: () => 'Reps In Reserve (RIR) tunes Coach Bot progressive overload triggers.',
    getOptions: () => [
      { value: '3', label: '3 RIR / RPE 7', description: 'Moderate effort — great for technique & longevity' },
      { value: '2', label: '2 RIR / RPE 8', badge: 'Optimal', description: 'Sweet spot for hypertrophy and progressive overload' },
      { value: '1', label: '0–1 RIR / RPE 9–10', description: 'High-intensity near-failure working sets' },
    ],
    getDefault: () => '2',
  },
  {
    id: 'trainingEmphasis',
    domain: 'fitness_split',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Muscle & movement emphasis',
    subtitle: () => 'Tilts your generated split volume toward your preferred focus.',
    getOptions: () => [
      { value: 'balanced', label: 'Balanced Full-Body Hypertrophy' },
      { value: 'upper_bias', label: 'Upper-Body Emphasis (Chest, Back, Arms, Delts)' },
      { value: 'lower_bias', label: 'Lower-Body Emphasis (Quads, Glutes, Hamstrings)' },
      { value: 'compound_strength', label: 'Compound Strength Focus (Squat / Bench / Hinge / Press)' },
    ],
    getDefault: () => 'balanced',
  },

  // ===================== 4. CARDIO & DAILY NEAT (3) =====================
  {
    id: 'dailyStepBracket',
    domain: 'cardio_neat',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Average daily step count (NEAT)',
    subtitle: (s) =>
      s.trainingMode === 'none'
        ? 'Expanded NEAT precision since structured lifting is skipped.'
        : 'Powers your initial TDEE multiplier and optional step-informed expenditure modifier.',
    contextPill: (s) =>
      s.trainingMode === 'none' ? 'Expanded NEAT Mode (No Lifting)' : 'Daily NEAT Baseline',
    getOptions: () => [
      { value: '<4k', label: 'Under 4,000 steps/day', description: 'Mostly desk / sedentary baseline' },
      { value: '4k-7k', label: '4,000 – 7,000 steps/day', description: 'Lightly active daily movement' },
      { value: '7k-10k', label: '7,000 – 10,000 steps/day', description: 'Moderately active lifestyle' },
      { value: '10k+', label: '10,000+ steps/day', description: 'High daily NEAT & walking volume' },
    ],
    getDefault: () => '7k-10k',
  },
  {
    id: 'neatGranularFocus',
    domain: 'cardio_neat',
    inputType: 'single_select',
    visibleIf: (s) => s.trainingMode === 'none',
    title: () => 'Daily movement progression target',
    subtitle: () => 'Since lifting is disabled, gradual step progression helps sustain expenditure.',
    contextPill: () => 'Unlocked when Training Mode = None',
    getOptions: () => [
      { value: 'maintain_steps', label: 'Maintain current daily steps' },
      { value: 'add_1500', label: 'Add +1,500 steps/day gradually' },
      { value: 'add_3000', label: 'Build toward 10,000 steps/day' },
    ],
    getDefault: () => 'add_1500',
  },
  {
    id: 'weeklyCardioMinutes',
    domain: 'cardio_neat',
    inputType: 'slider',
    visibleIf: () => true,
    title: () => 'Dedicated weekly cardio minutes',
    subtitle: () => 'Incline walking, indoor cycling, running, or pickup sports outside daily steps.',
    min: 0,
    max: 420,
    step: 15,
    unit: () => 'min/wk',
    getDefault: () => 90,
  },

  // ===================== 5. NUTRITION & MICRONUTRIENT RULES (6) =====================
  {
    id: 'dietaryPattern',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Dietary pattern & food guardrails',
    subtitle: () => 'Filters food search, AI meal/recipe parsers, and auto-highlights priority micronutrients.',
    getOptions: () => [
      { value: 'vegetarian_dairy', label: 'Lacto-Vegetarian (Dairy Allowed, No Meat/Fish/Eggs)', badge: 'Default' },
      { value: 'vegan', label: 'Plant-Based / Vegan (No Animal Products)' },
      { value: 'pescatarian', label: 'Pescatarian' },
      { value: 'omnivore', label: 'Omnivore' },
      { value: 'custom', label: 'Custom Preferences' },
    ],
    getDefault: () => 'vegetarian_dairy',
  },
  {
    id: 'allergies',
    domain: 'nutrition_rules',
    inputType: 'multi_select',
    visibleIf: () => true,
    title: () => 'Any food allergies or intolerances?',
    subtitle: () => 'Used as advisory filters when parsing recipes or recommending protein sources.',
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
    id: 'proteinPreference',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Protein target preference',
    subtitle: (s) =>
      s.primaryGoal === 'fat_loss'
        ? 'Fat loss automatically enforces an elevated lean-mass protein floor (1.0–1.2 g/lb LBM).'
        : 'Balances satiety, muscle protein synthesis, and food flexibility.',
    getOptions: () => [
      { value: 'moderate', label: 'Moderate (0.8 g/lb BW)', description: 'Solid baseline for general health & lifting' },
      { value: 'high', label: 'High (1.0 g/lb BW)', badge: 'Optimal', description: 'Maximizes hypertrophy & satiety' },
      { value: 'extra_high', label: 'Extra High (1.15 g/lb LBM)', description: 'Enhanced retention during deep cuts' },
    ],
    getDefault: (s) => (s.primaryGoal === 'fat_loss' ? 'extra_high' : 'high'),
  },
  {
    id: 'carbFatRatio',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Carbohydrate vs. dietary fat split',
    subtitle: () => 'Allocates remaining calories after your protein target is anchored.',
    getOptions: () => [
      { value: 'balanced', label: 'Balanced (Standard)', description: 'Even glycogen fuel + hormonal fat adequacy' },
      { value: 'higher_carb', label: 'Higher Carb / Lower Fat', description: 'Ideal for high-volume hypertrophy & athletics' },
      { value: 'higher_fat', label: 'Higher Fat / Lower Carb', description: 'Higher satiety from nuts, paneer, olive oil, avocado' },
    ],
    getDefault: (s) => (s.primaryGoal === 'athletic' ? 'higher_carb' : 'balanced'),
  },
  {
    id: 'calorieCycling',
    domain: 'nutrition_rules',
    inputType: 'toggle',
    visibleIf: (s) => s.trainingMode !== 'none',
    title: () => 'Enable training-day vs. rest-day calorie cycling?',
    subtitle: (s) =>
      s.primaryGoal === 'body_recomp'
        ? 'Recommended for Body Recomp: +150 kcal on lifting days, -250 kcal on rest days.'
        : 'Shifts extra carbohydrates to lifting days while preserving your weekly energy average.',
    contextPill: (s) =>
      s.primaryGoal === 'body_recomp' ? 'Body Recomp Cycling (+150 / -250 kcal)' : 'Synced to Lifting Days',
    getDefault: (s) => s.primaryGoal === 'body_recomp',
  },
  {
    id: 'priorityMicronutrients',
    domain: 'nutrition_rules',
    inputType: 'multi_select',
    visibleIf: () => true,
    title: () => 'Priority micronutrients to pin on your Hub',
    subtitle: (s) =>
      s.dietaryPattern === 'vegetarian_dairy' || s.dietaryPattern === 'vegan'
        ? 'Auto-preselected Vitamin B12, Iron, Zinc, Calcium, and Omega-3 for your vegetarian/vegan profile.'
        : 'Choose 4–6 nutrients to monitor daily alongside the full 84-micronutrient engine.',
    contextPill: (s) =>
      s.dietaryPattern === 'vegetarian_dairy' || s.dietaryPattern === 'vegan'
        ? 'Auto-preselected for Vegetarian/Vegan profile'
        : 'Pinned to Hub Nutrition Pulse',
    getOptions: () => [
      { value: 'vitamin_b12', label: 'Vitamin B12' },
      { value: 'iron', label: 'Iron' },
      { value: 'zinc', label: 'Zinc' },
      { value: 'calcium', label: 'Calcium' },
      { value: 'total_omega3', label: 'Omega-3 (ALA/EPA/DHA)' },
      { value: 'vitamin_d', label: 'Vitamin D' },
      { value: 'magnesium', label: 'Magnesium' },
      { value: 'potassium', label: 'Potassium' },
      { value: 'dietary_fiber', label: 'Dietary Fiber' },
      { value: 'leucine', label: 'Leucine (MPS Trigger)' },
    ],
    getDefault: (s) =>
      s.dietaryPattern === 'vegetarian_dairy' || s.dietaryPattern === 'vegan'
        ? ['vitamin_b12', 'iron', 'zinc', 'calcium', 'total_omega3']
        : ['vitamin_d', 'magnesium', 'potassium', 'dietary_fiber', 'total_omega3'],
  },
];

// Additional metadata nodes to ensure 30+ branching questions total (34 nodes)
const EXTRA_CHECKIN_NODES: OnboardingNode[] = [
  {
    id: 'periWorkoutFueling',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: (s) => s.primaryGoal === 'athletic' || s.trainingMode === 'hybrid',
    title: () => 'Peri-workout carbohydrate fueling preset',
    subtitle: () => 'Allocates easily digestible pre/post-training carbs around high-output sessions.',
    contextPill: () => 'Athletic / Hybrid Fueling',
    getOptions: () => [
      { value: 'standard', label: 'Standard (30g pre + 45g post)' },
      { value: 'high_output', label: 'High-Output (50g pre + 70g post)' },
      { value: 'fasted_morning', label: 'Fasted AM (Front-load post-workout)' },
    ],
    getDefault: () => 'standard',
  },
  {
    id: 'weighInFrequency',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Preferred weigh-in cadence',
    subtitle: () => 'More weigh-ins improve EMA smoothness, but partial weeks never incur penalties.',
    getOptions: () => [
      { value: 'daily', label: 'Daily morning weigh-ins', badge: 'Highest precision' },
      { value: '3_to_4', label: '3–4 times per week' },
      { value: 'weekly', label: 'Once per week' },
    ],
    getDefault: () => 'daily',
  },
  {
    id: 'checkInDay',
    domain: 'nutrition_rules',
    inputType: 'single_select',
    visibleIf: () => true,
    title: () => 'Weekly Coach Check-In day',
    subtitle: () => 'Every week on this day, Obsidian reviews your adaptive TDEE and offers calm Accept / Hold adjustments.',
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
    id: 'stepInformedExpenditure',
    domain: 'cardio_neat',
    inputType: 'toggle',
    visibleIf: () => true,
    title: () => 'Enable step-informed expenditure modifier?',
    subtitle: () => 'Allows notable changes in daily step volume to inform short-term TDEE estimates alongside weight trend.',
    getDefault: () => true,
  },
];

export const ALL_ONBOARDING_NODES: OnboardingNode[] = [
  ...ONBOARDING_NODES,
  ...EXTRA_CHECKIN_NODES,
];

/**
 * Returns the active ordered sequence of visible nodes given current answers.
 */
export function getVisibleOnboardingNodes(state: OnboardingAnswers): OnboardingNode[] {
  return ALL_ONBOARDING_NODES.filter((node) => node.visibleIf(state));
}

/**
 * Back-Navigation State Pruning:
 * Purges any keys from `state` whose node is currently hidden (`visibleIf(state) === false`),
 * ensuring stale branch values never leak into BMR/TDEE/Split blueprints when a user goes back.
 */
export function pruneHiddenAnswers(state: OnboardingAnswers): OnboardingAnswers {
  const pruned: OnboardingAnswers = { ...state };
  let changed = true;
  let guard = 0;

  // Iterate to fixed point in case hiding one node hides a downstream dependent node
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

/**
 * Populates defaults for any visible node that doesn't yet have an answer.
 */
export function hydrateVisibleDefaults(state: OnboardingAnswers): OnboardingAnswers {
  const next = pruneHiddenAnswers(state);
  for (const node of getVisibleOnboardingNodes(next)) {
    if (next[node.id] === undefined) {
      next[node.id] = node.getDefault(next);
    }
  }
  return next;
}

/**
 * Calculates BMR using Katch-McArdle when BF% is known, or Mifflin-St Jeor when unknown.
 */
export function calculateBMR(params: {
  sex: BiologicalSex;
  age: number;
  heightCm: number;
  weightKg: number;
  bodyFatPct?: number;
}): { bmrKcal: number; formula: 'katch_mcardle' | 'mifflin_st_jeor' } {
  const { sex, age, heightCm, weightKg, bodyFatPct } = params;
  if (typeof bodyFatPct === 'number' && bodyFatPct >= 4 && bodyFatPct <= 60) {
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

/**
 * Generates initial weekly split days matching user split structure and equipment.
 */
export function buildInitialSplitDays(
  trainingMode: TrainingMode,
  preferredSplit: string,
  liftingDays: number
): SplitDayPlan[] {
  if (trainingMode === 'none' || liftingDays <= 0) {
    return [];
  }

  if (preferredSplit === 'ppl') {
    const base: SplitDayPlan[] = [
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
    ];
    return base.slice(0, Math.min(base.length, liftingDays));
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

  // Default: Upper / Lower A & B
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

/**
 * Generates the complete UserDocument (ActivePlan, MacroTargets with strict safety floors,
 * GymProfiles, Priority Micronutrients) from pruned onboarding answers.
 */
export function buildUserDocumentFromOnboarding(
  uid: string,
  displayName: string,
  email: string,
  rawAnswers: OnboardingAnswers
): UserDocument {
  const answers = hydrateVisibleDefaults(rawAnswers);

  const unitSystem = (answers.unitSystem as UnitSystem) || 'imperial';
  const sex = (answers.sex as BiologicalSex) || 'male';
  const age = Math.max(16, Math.min(90, Number(answers.age) || 26));
  const heightCm = Math.max(130, Math.min(230, Number(answers.heightCm) || 178));
  const currentWeightKg = Math.max(38, Math.min(220, Number(answers.currentWeightKg) || 78));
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
  const weeklyCardioMinutes = Math.max(0, Number(answers.weeklyCardioMinutes) || 90);
  const dietaryPattern = (answers.dietaryPattern as DietaryPattern) || 'vegetarian_dairy';

  const { bmrKcal, formula } = calculateBMR({
    sex,
    age,
    heightCm,
    weightKg: currentWeightKg,
    bodyFatPct,
  });

  // NEAT + Lifting + Cardio TDEE estimation
  const stepMultiplierMap: Record<typeof dailyStepBracket, number> = {
    '<4k': 1.22,
    '4k-7k': 1.34,
    '7k-10k': 1.46,
    '10k+': 1.58,
  };
  const liftingBonusKcal = weeklyLiftingDays * 48; // Daily average of lifting + EPOC
  const cardioBonusKcal = Math.round((weeklyCardioMinutes * 7.5) / 7);
  const trendAdj =
    answers.weightTrend30d === 'gaining' ? -80 : answers.weightTrend30d === 'losing' ? 80 : 0;

  const initialTDEE = Math.round(
    bmrKcal * stepMultiplierMap[dailyStepBracket] + liftingBonusKcal + cardioBonusKcal + trendAdj
  );

  // Target calories + strict calorie-deficit safety floor & low-BF rate cap
  let weeklyRatePctBW = 0;
  let targetCalories = initialTDEE;
  let safetyNote: string | undefined;

  const safetyFloorKcal = getCalorieSafetyFloor(sex, bmrKcal);
  let safetyFloorApplied = false;

  if (primaryGoal === 'fat_loss') {
    const requestedRate = Number(answers.fatLossRatePct) || 0.6;
    const lowBF = isLowBodyFat(sex, bodyFatPct);
    weeklyRatePctBW = lowBF ? Math.min(0.5, requestedRate) : Math.min(1.0, Math.max(0.25, requestedRate));
    if (lowBF && requestedRate > 0.5) {
      safetyNote = 'Low body-fat safety cap limited loss pace to 0.5% BW/week to protect lean tissue.';
    }
    const weeklyLossLbs = kgToLbs(currentWeightKg) * (weeklyRatePctBW / 100);
    const rawDeficit = Math.min(MAX_SAFE_DEFICIT_KCAL, Math.round((weeklyLossLbs * 3500) / 7));
    const uncappedTarget = initialTDEE - rawDeficit;
    if (uncappedTarget < safetyFloorKcal) {
      targetCalories = safetyFloorKcal;
      safetyFloorApplied = true;
      safetyNote = `Calorie safety floor applied (${safetyFloorKcal} kcal/day minimum) to prevent overly aggressive deficits.`;
    } else {
      targetCalories = uncappedTarget;
    }
  } else if (primaryGoal === 'muscle_gain') {
    weeklyRatePctBW = Math.min(0.4, Math.max(0.15, Number(answers.leanGainRatePct) || 0.25));
    const weeklyGainLbs = kgToLbs(currentWeightKg) * (weeklyRatePctBW / 100);
    targetCalories = initialTDEE + Math.round((weeklyGainLbs * 3500) / 7);
  } else if (primaryGoal === 'body_recomp') {
    targetCalories = initialTDEE - 50;
  } else if (primaryGoal === 'athletic') {
    targetCalories = answers.athleticSeasonPhase === 'in_season' ? initialTDEE + 100 : initialTDEE + 175;
  } else {
    targetCalories = initialTDEE;
  }

  // Protein calculation (elevated floor for fat loss)
  const weightLbs = kgToLbs(currentWeightKg);
  const leanLbs = bodyFatPct ? weightLbs * (1 - bodyFatPct / 100) : weightLbs * 0.82;
  let proteinG: number;
  if (primaryGoal === 'fat_loss') {
    proteinG = Math.round(Math.max(leanLbs * 1.1, weightLbs * 0.92));
  } else if (answers.proteinPreference === 'extra_high') {
    proteinG = Math.round(leanLbs * 1.15);
  } else if (answers.proteinPreference === 'moderate') {
    proteinG = Math.round(weightLbs * 0.8);
  } else {
    proteinG = Math.round(weightLbs * 0.95);
  }
  // Ensure protein never crowds out healthy fats/carbs below safe bounds
  proteinG = Math.min(proteinG, Math.round((targetCalories * 0.42) / 4));

  const remainingAfterProtein = Math.max(300, targetCalories - proteinG * 4);
  const fatShare =
    answers.carbFatRatio === 'higher_fat'
      ? 0.42
      : answers.carbFatRatio === 'higher_carb'
        ? 0.24
        : 0.31;
  const fatG = Math.max(40, Math.round((remainingAfterProtein * fatShare) / 9));
  const carbsG = Math.max(50, Math.round((targetCalories - proteinG * 4 - fatG * 9) / 4));

  // Calorie cycling (training vs rest day)
  const calorieCyclingEnabled = Boolean(answers.calorieCycling) && trainingMode !== 'none';
  const trainingDayDeltaKcal = calorieCyclingEnabled
    ? primaryGoal === 'body_recomp'
      ? 150
      : 120
    : 0;
  const restDayDeltaKcal = calorieCyclingEnabled
    ? primaryGoal === 'body_recomp'
      ? -250
      : -120
    : 0;

  const restDayRaw = targetCalories + restDayDeltaKcal;
  const restDayCalories = calorieCyclingEnabled
    ? Math.max(safetyFloorKcal, restDayRaw)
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
    trainingDayCarbsG: Math.max(50, carbsG + Math.round((trainingDayCalories - targetCalories) / 4)),
    restDayCarbsG: Math.max(40, carbsG + Math.round((restDayCalories - targetCalories) / 4)),
    safetyFloorApplied,
    safetyFloorKcal,
  };

  // Build custom gym profile from selected equipment alongside standard presets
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

  const gymProfiles: GymProfile[] = [customPrimaryGym, ...DEFAULT_GYM_PROFILES];

  const preferredSplit = String(answers.preferredSplit || 'upper_lower');
  const splitDays = buildInitialSplitDays(trainingMode, preferredSplit, weeklyLiftingDays);

  const priorityMicronutrients = Array.isArray(answers.priorityMicronutrients)
    ? (answers.priorityMicronutrients as string[])
    : ['vitamin_b12', 'iron', 'zinc', 'calcium', 'total_omega3'];

  const baselineStepsMap: Record<typeof dailyStepBracket, number> = {
    '<4k': 3500,
    '4k-7k': 5500,
    '7k-10k': 8500,
    '10k+': 11500,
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
      goalWeightKg: answers.goalWeightKg ? Number(answers.goalWeightKg) : undefined,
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
    gymProfiles,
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
