// ============================================================================
// OBSIDIAN OS — CORE DOMAIN TYPES & FIRESTORE SCHEMA
// ============================================================================

export type UnitSystem = 'imperial' | 'metric';
export type BiologicalSex = 'male' | 'female';
export type ProgramMode = 'coached' | 'collaborative' | 'manual';
export type PrimaryGoal = 'fat_loss' | 'body_recomp' | 'muscle_gain' | 'maintenance' | 'athletic';
export type TrainingMode = 'strength_hypertrophy' | 'sports_endurance' | 'hybrid' | 'none';
export type DietaryPattern = 'vegetarian_dairy' | 'vegan' | 'pescatarian' | 'omnivore' | 'custom';
export type NavTab = 'hub' | 'nutrition' | 'fitness' | 'analytics' | 'profile';
export type SyncStatus = 'synced' | 'offline_cached' | 'syncing';

export type NutrientCategory =
  | 'vitamins'
  | 'minerals'
  | 'amino_acids'
  | 'fatty_acids'
  | 'carbs_bioactives';

export type NutrientUnit = 'mcg' | 'mg' | 'g' | 'kcal';

export interface MicronutrientDefinition {
  key: string;
  name: string;
  shortName: string;
  category: NutrientCategory;
  unit: NutrientUnit;
  driMale: number;
  driFemale: number;
  upperLimit?: number;
  /** Optional g per kg body weight scaling (e.g., essential amino acids) */
  perKgBodyWeight?: number;
  usdaNutrientIds?: number[];
  description: string;
}

export type MicronutrientMap = Record<string, number>;

export interface MacroTargets {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  trainingDayCalories?: number;
  restDayCalories?: number;
  trainingDayCarbsG?: number;
  restDayCarbsG?: number;
  safetyFloorApplied?: boolean;
  safetyFloorKcal?: number;
}

export interface ExpenditureModifiers {
  stepInformed: boolean;
  goalBased: boolean;
  /** Steps the calorie estimate counts as normal */
  baselineSteps: number;
  /** Steps to aim for, when that is more than normal */
  stepGoal?: number;
}

export interface GymProfile {
  id: string;
  name: string;
  description: string;
  equipment: EquipmentId[];
}

export type EquipmentId =
  | 'commercial_gym'
  | 'barbell_rack'
  | 'dumbbells'
  | 'adjustable_bench'
  | 'flat_bench'
  | 'cables_machines'
  | 'pullup_bar'
  | 'weighted_vest'
  | 'kettlebell'
  | 'resistance_bands'
  | 'treadmill'
  | 'stationary_bike'
  | 'bodyweight';

export interface SplitDayPlan {
  id: string;
  name: string;
  focus: string;
  dayOfWeek?: number; // 0 = Sun ... 6 = Sat
  targetExerciseIds: string[];
  /** Sets, reps and effort for each exercise. Missing on plans made before Issue 64. */
  targets?: Record<string, ExerciseTarget>;
  estimatedMinutes: number;
}

export interface ExerciseTarget {
  sets: number;
  reps: [number, number];
  /** Reps left in the tank at the end of a set */
  rir: number;
}

/** One choice in the training plan, and what it came from */
export interface PlanReason {
  title: string;
  detail: string;
}

/** How setup worked out the first numbers, kept so the app can explain them later. */
export interface StartingPoint {
  goal: PrimaryGoal;
  /** Adds up to `initialTDEE` */
  burn: (PlanReason & { kcal: number })[];
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  caloriesWhy: string;
  proteinWhy: string;
  carbFatWhy: string;
}

export interface ActivePlan {
  goal: PrimaryGoal;
  bmrFormula: 'katch_mcardle' | 'mifflin_st_jeor';
  bmrKcal: number;
  initialTDEE: number;
  weeklyRatePctBW: number;
  calorieCyclingEnabled: boolean;
  trainingDayDeltaKcal: number;
  restDayDeltaKcal: number;
  splitName: string;
  splitDays: SplitDayPlan[];
  trainingReasons?: PlanReason[];
  /** Short advice the AI wrote from the setup answers, already checked by the app */
  coachTips?: PlanReason[];
  startingPoint?: StartingPoint;
  checkInDay: string;
  dietBreakCadenceWeeks?: number;
  safetyNote?: string;
}

export interface ShortcutsConfig {
  showBarcode: boolean;
  showAiPhoto: boolean;
  showAiText: boolean;
  showQuickAdd: boolean;
  showWorkout: boolean;
  showCardio: boolean;
  showWeight: boolean;
}

export interface UserProfile {
  displayName: string;
  email: string;
  photoURL?: string;
  sex: BiologicalSex;
  age: number;
  heightCm: number;
  startingWeightKg: number;
  currentWeightKg: number;
  goalWeightKg?: number;
  bodyFatPct?: number;
  unitSystem: UnitSystem;
  dietaryPattern: DietaryPattern;
  strictNoMeatFishEggs: boolean;
  allergies: string[];
  trainingMode: TrainingMode;
  weeklyLiftingDays: number;
  dailyStepBracket: '<4k' | '4k-7k' | '7k-10k' | '10k+';
  waterTargetMl?: number;
}

export type PrimaryFocusWidgetId = 'weekly_nutrition' | 'training_pulse' | 'micronutrients';
export type InsightCardId =
  | 'expenditure'
  | 'weight_trend'
  | 'steps_7d'
  | 'macro_split'
  | 'tape_measurements'
  | 'strength_split'
  | 'micros_84'
  | 'energy_balance';
export type NutritionBarId = 'calories' | 'protein' | 'fat' | 'carbs';

export interface DashboardWidgetPref<T extends string> {
  id: T;
  visible: boolean;
}

export interface DashboardNutritionPref extends DashboardWidgetPref<NutritionBarId> {
  mode: 'consumed' | 'remaining';
}

export interface DashboardConfig {
  primaryFocus: DashboardWidgetPref<PrimaryFocusWidgetId>[];
  insights: DashboardWidgetPref<InsightCardId>[];
  nutritionBars: DashboardNutritionPref[];
}

export interface UserDocument {
  uid: string;
  profile: UserProfile;
  onboardingAnswers: Record<string, unknown>;
  onboardingCompleted: boolean;
  programMode: ProgramMode;
  activePlan: ActivePlan;
  currentTDEE: number;
  expenditureModifiers: ExpenditureModifiers;
  macroTargets: MacroTargets;
  priorityMicronutrients: string[];
  gymProfiles: GymProfile[];
  activeGymProfileId: string;
  cycleTrackingEnabled: boolean;
  shortcutsConfig: ShortcutsConfig;
  favoriteFoodIds?: string[];
  dashboardConfig?: DashboardConfig;
  updatedAt: number;
  clientMutationId?: string;
}

// ----------------------------------------------------------------------------
// NUTRITION LOGS, FOODS & RECIPES
// ----------------------------------------------------------------------------

export type FoodDietaryTag = 'lacto_vegetarian' | 'vegan' | 'dairy' | 'gluten_free' | 'high_protein' | 'whole_food' | 'fortified';

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  source: 'starter' | 'usda_foundation' | 'usda_sr_legacy' | 'usda_branded' | 'open_food_facts' | 'custom' | 'recipe' | 'ai_estimate';
  barcode?: string;
  servingSizeG: number;
  servingLabel: string;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  micronutrientsPer100g: MicronutrientMap;
  dietaryTags: FoodDietaryTag[];
  containsMeatFishOrEggs?: boolean;
  category?: string;
}

export interface MealFoodScore {
  score: number; // 0..100
  grade: 'Excellent Fit' | 'Strong Fit' | 'Moderate Fit' | 'Occasional Treat';
  why: string;
  highlights: string[];
  watchouts: string[];
}

export interface MealEntry {
  id: string;
  foodId: string;
  name: string;
  brand?: string;
  mealSlot: 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'peri_workout';
  loggedHour: number; // 0-23
  timestamp: number;
  servings: number;
  grams: number;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  micronutrients: MicronutrientMap;
  recipeId?: string;
  source: FoodItem['source'];
  mealGroupTitle?: string;
  aiExplanation?: string;
  foodScore?: MealFoodScore;
  photoThumbnailUrl?: string;
  aiConfidence?: 'high' | 'medium' | 'low';
}

export interface QuickAddEntry {
  id: string;
  label: string;
  timestamp: number;
  loggedHour: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface CardioEntry {
  id: string;
  modality: 'incline_walk' | 'indoor_cycling' | 'running' | 'rowing' | 'elliptical' | 'pickup_sports' | 'hiit' | 'yoga_mobility';
  label: string;
  durationMinutes: number;
  intensity: 'low' | 'moderate' | 'vigorous';
  metValue: number;
  estimatedCaloriesBurned: number;
  timestamp: number;
  notes?: string;
}

export interface DailyTotals {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

export interface DailyLog {
  date: string; // Local YYYY-MM-DD
  meals: MealEntry[];
  quickAdds: QuickAddEntry[];
  dayQuickEstimateKcal?: number;
  waterMl: number;
  steps: number;
  cardioSessions: CardioEntry[];
  cyclePhaseTag?: 'menstrual' | 'follicular' | 'ovulatory' | 'luteal';
  dailyTotals: DailyTotals;
  dailyMicronutrients: MicronutrientMap;
  updatedAt: number;
  clientMutationId?: string;
}

export interface RecipeIngredient {
  foodId: string;
  name: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  micronutrients: MicronutrientMap;
}

/** How often a habit is meant to be done. Weekdays count from 0 (Sunday), like `Date.getDay()`. */
export type HabitRepeat =
  | { kind: 'daily' }
  | { kind: 'weekdays'; days: number[] }
  | { kind: 'times'; times: number; per: 'week' | 'month' };

/** A number to reach on a day, such as 20 minutes. Without one, a habit is just done or not. */
export interface HabitGoal {
  target: number;
  /** As it reads after a number: "minutes" */
  unit: string;
  /** What one tap adds */
  step: number;
}

/** What someone aimed for before they changed it. It still counts for the days before `until`. */
export interface HabitPast {
  /** Local YYYY-MM-DD, the first day it no longer counts */
  until: string;
  repeat: HabitRepeat;
  goal?: HabitGoal;
}

/** A habit someone made. Saved in one document, with each day as its own field. */
export interface Habit {
  id: string;
  name: string;
  /** Names from `src/components/habits/habitLook.ts` */
  icon: string;
  color: string;
  repeat: HabitRepeat;
  goal?: HabitGoal;
  /** Times of day as local HH:MM, earliest first. Shown in the app, never sent to the phone. */
  reminders?: string[];
  /** One of the ready ones or their own word. Categories exist only as long as a habit has them. */
  category?: string;
  /** Times it was archived, oldest first, from local YYYY-MM-DD up to but not on `to`. No `to` yet: it still is. */
  pauses?: { from: string; to?: string }[];
  /** Earlier aims, oldest first */
  past?: HabitPast[];
  /** Place in the list, smallest first */
  order: number;
  createdAt: number;
  /** Local YYYY-MM-DD of each day with something done: 1, or how much toward the goal */
  done: Record<string, number>;
  /** Short notes, by local YYYY-MM-DD */
  notes?: Record<string, string>;
}

export interface CustomRecipe {
  id: string;
  name: string;
  servings: number;
  ingredients: RecipeIngredient[];
  totalGrams: number;
  caloriesPerServing: number;
  proteinPerServing: number;
  carbsPerServing: number;
  fatPerServing: number;
  micronutrientsPerServing: MicronutrientMap;
  createdAt: number;
}

// ----------------------------------------------------------------------------
// BIOMETRICS & CHECK-INS
// ----------------------------------------------------------------------------

export interface BiometricEntry {
  date: string; // Local YYYY-MM-DD
  scaleWeightKg?: number;
  emaTrendWeightKg?: number;
  bodyFatPct?: number;
  measurements: Record<string, number>; // waistCm, chestCm, hipsCm, armCm, thighCm, neckCm
  progressPhotoRef?: string; // Data URL or storage path
  notes?: string;
  updatedAt: number;
  clientMutationId?: string;
}

export interface WeeklyCheckIn {
  date: string; // Local YYYY-MM-DD
  previousTDEE: number;
  newTDEE: number;
  deltaCalories: number;
  previousMacroTargets: MacroTargets;
  newMacroTargets: MacroTargets;
  confidenceScore: number; // 0..100
  loggedDaysCount: number;
  weighInDaysCount: number;
  safetyFloorClamped: boolean;
  rationale: string;
  status: 'pending' | 'accepted' | 'held';
  updatedAt: number;
  clientMutationId?: string;
}

// ----------------------------------------------------------------------------
// FITNESS, EXERCISES, WORKOUTS & COACH BOT
// ----------------------------------------------------------------------------

export type MovementPattern = 'push' | 'pull' | 'squat' | 'hinge' | 'carry' | 'core';

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'calves'
  | 'core'
  | 'forearms';

export type SetType = 'warmup' | 'working' | 'drop' | 'superset' | 'myoreps' | 'partial';

export interface ExerciseDefinition {
  id: string;
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  movementPattern: MovementPattern;
  equipment: EquipmentId[];
  isCompound: boolean;
  defaultRepRange: [number, number];
  defaultRestSeconds: number;
  swapIds?: string[];
  isCustom?: boolean;
  /** From the big search list. A copy is saved with their own exercises once they use it. */
  fromBigList?: boolean;
  /** Gear the app has no name for, like "a sled" */
  needs?: string;
  cues?: string;
}

export interface WorkoutSet {
  id: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  rir?: number; // 0..5
  rpe?: number; // 5..10
  setType: SetType;
  completed: boolean;
  completedAt?: number;
  supersetGroup?: string;
}

export interface LoggedExercise {
  id: string;
  exerciseId: string;
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  targetRepRange: [number, number];
  restSeconds: number;
  sets: WorkoutSet[];
  notes?: string;
}

export interface PRBadge {
  exerciseId: string;
  exerciseName: string;
  type: 'e1rm' | 'volume' | 'rep';
  value: number;
  previousValue: number;
  label: string;
}

export interface WorkoutSession {
  id: string;
  date: string; // Local YYYY-MM-DD
  gymProfileId: string;
  splitDayName: string;
  startedAt: number;
  completedAt?: number;
  durationMinutes: number;
  exercises: LoggedExercise[];
  totalVolumeKg: number;
  hardSetsCount: number;
  prsHit: PRBadge[];
  notes?: string;
  updatedAt: number;
  clientMutationId?: string;
}

export interface CoachMessage {
  id: string;
  role: 'coach' | 'user';
  content: string;
  timestamp: number;
  suggestedAction?: {
    type: 'swap_exercise' | 'apply_overload' | 'add_warmup' | 'generate_workout';
    label: string;
    payload: Record<string, unknown>;
  };
}
