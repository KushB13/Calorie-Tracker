import type {
  BiometricEntry,
  CardioEntry,
  CustomRecipe,
  DailyLog,
  ExerciseDefinition,
  FoodItem,
  LoggedExercise,
  MealEntry,
  MicronutrientMap,
  UserDocument,
  WeeklyCheckIn,
  WorkoutSession,
} from '@/types';
import { STARTER_FOOD_BY_ID } from '@/data/starterFoods';
import { EXERCISE_BY_ID } from '@/data/exercises';
import { buildUserDocumentFromOnboarding } from '@/lib/onboardingEngine';
import { computeEmaWeightSeries, generateWeeklyCheckIn } from '@/lib/adaptiveEngine';
import { computeWorkoutMetrics, detectSessionPRs, estimateCardioCalories } from '@/lib/fitnessEngine';
import { computeDailyTotalsAndMicros, useAppStore } from '@/store/useAppStore';
import { addDaysToLocalKey, toLocalDateKey } from '@/utils/date';

// Test data only. Nothing in the app may import this file, so it never reaches the production build.

export interface SampleWorkspace {
  userDoc: UserDocument | null;
  dailyLogs: Record<string, DailyLog>;
  biometrics: Record<string, BiometricEntry>;
  workouts: Record<string, WorkoutSession>;
  checkIns: Record<string, WeeklyCheckIn>;
  customFoods: Record<string, FoodItem>;
  customRecipes: Record<string, CustomRecipe>;
  customExercises: Record<string, ExerciseDefinition>;
}

/** Puts a workspace in the store. It never sets a signed-in account, so nothing is written to Firestore. */
export function loadSampleWorkspace(sample: SampleWorkspace): void {
  useAppStore.setState({ ...sample });
}

function buildMealFromStarter(
  foodId: string,
  grams: number,
  mealSlot: MealEntry['mealSlot'],
  loggedHour: number,
  dateOffset: number,
  idx: number
): MealEntry {
  const food: FoodItem = STARTER_FOOD_BY_ID[foodId] || Object.values(STARTER_FOOD_BY_ID)[0];
  const factor = grams / 100;
  const micros: MicronutrientMap = {};
  for (const [k, v] of Object.entries(food.micronutrientsPer100g)) {
    micros[k] = Math.round(v * factor * 1000) / 1000;
  }

  return {
    id: `sample_meal_${dateOffset}_${idx}_${foodId}`,
    foodId: food.id,
    name: food.name,
    mealSlot,
    loggedHour,
    timestamp: Date.now() - (13 - dateOffset) * 86_400_000 + loggedHour * 3_600_000,
    servings: Math.round((grams / food.servingSizeG) * 10) / 10,
    grams,
    servingLabel: `${grams}g`,
    calories: Math.round(food.caloriesPer100g * factor),
    proteinG: Math.round(food.proteinPer100g * factor * 10) / 10,
    carbsG: Math.round(food.carbsPer100g * factor * 10) / 10,
    fatG: Math.round(food.fatPer100g * factor * 10) / 10,
    micronutrients: micros,
    source: 'starter',
  };
}

/**
 * Generates a realistic 14-day lacto-vegetarian telemetry dataset
 * (dairy allowed; zero meat, fish, or eggs) with scale weigh-ins, EMA trend,
 * progressive strength workouts with PR badges, cardio sessions, and a weekly check-in.
 */
export function build14DaySampleWorkspace(
  uid = 'sample-user',
  displayName = 'Sample Person',
  email = 'sample@example.com',
  endDateKey = toLocalDateKey()
): SampleWorkspace {
  const userDoc = buildUserDocumentFromOnboarding(uid, displayName, email, {
    unitSystem: 'imperial',
    sex: 'male',
    age: 26,
    heightCm: 178,
    currentWeightKg: 78.2,
    bodyFatEstimate: '16',
    weightTrend30d: 'stable',
    primaryGoal: 'body_recomp',
    programMode: 'coached',
    trainingMode: 'strength_hypertrophy',
    weeklyLiftingDays: 4,
    preferredSplit: 'upper_lower',
    equipmentList: [
      'commercial_gym',
      'barbell_rack',
      'dumbbells',
      'adjustable_bench',
      'cables_machines',
      'pullup_bar',
      'treadmill',
      'stationary_bike',
    ],
    sessionDurationMinutes: '55',
    typicalRir: '2',
    trainingEmphasis: 'balanced',
    dailyStepBracket: '7k-10k',
    weeklyCardioMinutes: 110,
    dietaryPattern: 'vegetarian_dairy',
    proteinPreference: 'high',
    carbFatRatio: 'balanced',
    calorieCycling: true,
    priorityMicronutrients: ['vitamin_b12', 'iron', 'zinc', 'calcium', 'total_omega3'],
    weighInFrequency: 'daily',
    checkInDay: 'Monday',
    stepInformedExpenditure: true,
  });

  const dailyLogs: Record<string, DailyLog> = {};
  const biometrics: Record<string, BiometricEntry> = {};
  const workouts: Record<string, WorkoutSession> = {};

  // 14-day realistic weight drift (gradual recomp: 78.8 -> 78.1 kg with normal water noise)
  const weightNoise = [0.2, -0.15, 0.35, 0.1, -0.25, 0.05, -0.1, 0.25, -0.2, 0.15, -0.3, 0.05, -0.15, 0.0];

  // Strictly lacto-vegetarian rotating daily meal templates (dairy allowed, zero meat/fish/eggs)
  const dayTemplates: { foodId: string; grams: number; slot: MealEntry['mealSlot']; hour: number }[][] = [
    [
      { foodId: 'starter_greek_yogurt_0', grams: 250, slot: 'breakfast', hour: 8 },
      { foodId: 'starter_rolled_oats', grams: 75, slot: 'breakfast', hour: 8 },
      { foodId: 'starter_blueberries', grams: 120, slot: 'breakfast', hour: 8 },
      { foodId: 'starter_chia_seeds', grams: 20, slot: 'breakfast', hour: 8 },
      { foodId: 'starter_lowfat_paneer', grams: 160, slot: 'lunch', hour: 13 },
      { foodId: 'starter_basmati_rice', grams: 220, slot: 'lunch', hour: 13 },
      { foodId: 'starter_spinach', grams: 80, slot: 'lunch', hour: 13 },
      { foodId: 'starter_red_bell_pepper', grams: 100, slot: 'lunch', hour: 13 },
      { foodId: 'starter_whey_isolate', grams: 38, slot: 'peri_workout', hour: 17 },
      { foodId: 'starter_banana', grams: 120, slot: 'peri_workout', hour: 17 },
      { foodId: 'starter_tofu_extra_firm', grams: 170, slot: 'dinner', hour: 20 },
      { foodId: 'starter_red_lentils', grams: 200, slot: 'dinner', hour: 20 },
      { foodId: 'starter_broccoli', grams: 150, slot: 'dinner', hour: 20 },
      { foodId: 'starter_olive_oil', grams: 14, slot: 'dinner', hour: 20 },
      { foodId: 'starter_nutritional_yeast', grams: 12, slot: 'dinner', hour: 20 },
      { foodId: 'starter_algae_omega3', grams: 2, slot: 'dinner', hour: 20 },
    ],
    [
      { foodId: 'starter_skyr', grams: 240, slot: 'breakfast', hour: 8 },
      { foodId: 'starter_ezekiel_bread', grams: 70, slot: 'breakfast', hour: 8 },
      { foodId: 'starter_peanut_butter', grams: 28, slot: 'breakfast', hour: 8 },
      { foodId: 'starter_strawberries', grams: 140, slot: 'breakfast', hour: 8 },
      { foodId: 'starter_chickpeas', grams: 200, slot: 'lunch', hour: 13 },
      { foodId: 'starter_quinoa', grams: 190, slot: 'lunch', hour: 13 },
      { foodId: 'starter_avocado', grams: 85, slot: 'lunch', hour: 13 },
      { foodId: 'starter_roma_tomatoes', grams: 120, slot: 'lunch', hour: 13 },
      { foodId: 'starter_fairlife_milk', grams: 300, slot: 'peri_workout', hour: 17 },
      { foodId: 'starter_whey_isolate', grams: 34, slot: 'peri_workout', hour: 17 },
      { foodId: 'starter_tempeh', grams: 140, slot: 'dinner', hour: 20 },
      { foodId: 'starter_sweet_potato', grams: 220, slot: 'dinner', hour: 20 },
      { foodId: 'starter_kale', grams: 70, slot: 'dinner', hour: 20 },
      { foodId: 'starter_pumpkin_seeds', grams: 25, slot: 'dinner', hour: 20 },
      { foodId: 'starter_cottage_cheese_2', grams: 160, slot: 'snack', hour: 21 },
    ],
    [
      { foodId: 'starter_cottage_cheese_2', grams: 225, slot: 'breakfast', hour: 8 },
      { foodId: 'starter_rolled_oats', grams: 70, slot: 'breakfast', hour: 8 },
      { foodId: 'starter_walnuts', grams: 24, slot: 'breakfast', hour: 8 },
      { foodId: 'starter_kiwi', grams: 110, slot: 'breakfast', hour: 8 },
      { foodId: 'starter_paneer', grams: 130, slot: 'lunch', hour: 13 },
      { foodId: 'starter_whole_wheat_roti', grams: 120, slot: 'lunch', hour: 13 },
      { foodId: 'starter_moong_dal', grams: 210, slot: 'lunch', hour: 13 },
      { foodId: 'starter_cucumber', grams: 120, slot: 'lunch', hour: 13 },
      { foodId: 'starter_whey_isolate', grams: 36, slot: 'peri_workout', hour: 17 },
      { foodId: 'starter_medjool_dates', grams: 48, slot: 'peri_workout', hour: 17 },
      { foodId: 'starter_chickpea_pasta', grams: 210, slot: 'dinner', hour: 20 },
      { foodId: 'starter_edamame', grams: 150, slot: 'dinner', hour: 20 },
      { foodId: 'starter_cremini_mushrooms', grams: 120, slot: 'dinner', hour: 20 },
      { foodId: 'starter_mozzarella_part_skim', grams: 45, slot: 'dinner', hour: 20 },
      { foodId: 'starter_hemp_hearts', grams: 20, slot: 'dinner', hour: 20 },
    ],
  ];

  // 4-day Upper/Lower workout rotation over 14 days
  const workoutScheduleOffsets: Record<number, { splitName: string; exIds: string[]; weekBoostKg: number }> = {
    0: { splitName: 'Upper Body A', exIds: ['barbell_bench_press', 'chest_supported_db_row', 'seated_db_ohp', 'lat_pulldown_neutral', 'incline_db_curl'], weekBoostKg: 0 },
    1: { splitName: 'Lower Body A', exIds: ['barbell_back_squat', 'barbell_rdl', 'leg_extension', 'seated_leg_curl', 'standing_calf_raise'], weekBoostKg: 0 },
    3: { splitName: 'Upper Body B', exIds: ['db_incline_press', 'pullup', 'seated_cable_row', 'db_lateral_raise', 'overhead_cable_extension'], weekBoostKg: 0 },
    4: { splitName: 'Lower Body B', exIds: ['barbell_hip_thrust', 'bulgarian_split_squat', 'db_rdl', 'seated_calf_raise', 'hanging_leg_raise'], weekBoostKg: 0 },
    7: { splitName: 'Upper Body A', exIds: ['barbell_bench_press', 'chest_supported_db_row', 'seated_db_ohp', 'lat_pulldown_neutral', 'incline_db_curl'], weekBoostKg: 2.5 },
    8: { splitName: 'Lower Body A', exIds: ['barbell_back_squat', 'barbell_rdl', 'leg_extension', 'seated_leg_curl', 'standing_calf_raise'], weekBoostKg: 2.5 },
    10: { splitName: 'Upper Body B', exIds: ['db_incline_press', 'pullup', 'seated_cable_row', 'db_lateral_raise', 'overhead_cable_extension'], weekBoostKg: 2.5 },
    11: { splitName: 'Lower Body B', exIds: ['barbell_hip_thrust', 'bulgarian_split_squat', 'db_rdl', 'seated_calf_raise', 'hanging_leg_raise'], weekBoostKg: 2.5 },
    13: { splitName: 'Upper Body A', exIds: ['barbell_bench_press', 'chest_supported_db_row', 'seated_db_ohp', 'lat_pulldown_neutral', 'incline_db_curl'], weekBoostKg: 5.0 },
  };

  const baseWeightsKg: Record<string, number> = {
    barbell_bench_press: 80,
    chest_supported_db_row: 30,
    seated_db_ohp: 24,
    lat_pulldown_neutral: 65,
    incline_db_curl: 14,
    barbell_back_squat: 105,
    barbell_rdl: 95,
    leg_extension: 55,
    seated_leg_curl: 50,
    standing_calf_raise: 70,
    db_incline_press: 30,
    pullup: 80,
    seated_cable_row: 65,
    db_lateral_raise: 10,
    overhead_cable_extension: 28,
    barbell_hip_thrust: 110,
    bulgarian_split_squat: 22,
    db_rdl: 28,
    seated_calf_raise: 45,
    hanging_leg_raise: 0,
  };

  const completedWorkoutHistory: WorkoutSession[] = [];

  for (let i = 0; i < 14; i++) {
    const dateKey = addDaysToLocalKey(endDateKey, -(13 - i));
    const isTrainingDay = Boolean(workoutScheduleOffsets[i]);
    const template = dayTemplates[i % dayTemplates.length];

    // On today (i === 13), log breakfast + lunch + peri-workout so user sees live remaining calories and can add dinner
    const sliceCount = i === 13 ? Math.max(8, template.length - 4) : template.length;
    const scaleFactor = isTrainingDay ? 1.06 : 0.92;
    const meals = template
      .slice(0, sliceCount)
      .map((item, idx) =>
        buildMealFromStarter(
          item.foodId,
          Math.round(item.grams * scaleFactor),
          item.slot,
          item.hour,
          i,
          idx
        )
      );

    const { dailyTotals, dailyMicronutrients } = computeDailyTotalsAndMicros(meals, []);

    const cardioSessions: CardioEntry[] = [];
    if (i % 3 === 2) {
      const { metValue, estimatedCaloriesBurned } = estimateCardioCalories({
        modality: i % 2 === 0 ? 'incline_walk' : 'indoor_cycling',
        intensity: 'moderate',
        durationMinutes: 28,
        weightKg: 78.3,
      });
      cardioSessions.push({
        id: `sample_cardio_${i}`,
        modality: i % 2 === 0 ? 'incline_walk' : 'indoor_cycling',
        label: i % 2 === 0 ? 'Incline Treadmill Walk' : 'Zone 2 Indoor Cycling',
        durationMinutes: 28,
        intensity: 'moderate',
        metValue,
        estimatedCaloriesBurned,
        timestamp: Date.now() - (13 - i) * 86_400_000 + 18 * 3_600_000,
      });
    }

    dailyLogs[dateKey] = {
      date: dateKey,
      meals,
      quickAdds: [],
      waterMl: i === 13 ? 2100 : 2800 + (i % 3) * 250,
      steps: i === 13 ? 7420 : 8200 + ((i * 731) % 3200),
      cardioSessions,
      dailyTotals,
      dailyMicronutrients,
      updatedAt: Date.now() - (13 - i) * 86_400_000,
    };

    // Scale weigh-ins (12 of 14 days to demonstrate realistic adherence-neutral telemetry)
    if (i !== 5 && i !== 10) {
      const baseKg = 78.7 - i * 0.045 + weightNoise[i];
      biometrics[dateKey] = {
        date: dateKey,
        scaleWeightKg: Math.round(baseKg * 100) / 100,
        bodyFatPct: Math.round((16.2 - i * 0.02) * 10) / 10,
        measurements: i === 0 || i === 13 ? { waistCm: i === 13 ? 81.2 : 82.0, armCm: 38.4 } : {},
        updatedAt: Date.now() - (13 - i) * 86_400_000,
      };
    }

    // Seed workouts (keep today's workout completed only on days 0..11 so today has a ready "Start Workout" CTA on Hub,
    // while still seeding day 13's morning session on day 12 so Post-Workout Fueling & PRs are visible!)
    const sched = workoutScheduleOffsets[i];
    if (sched && i < 13) {
      const exercises: LoggedExercise[] = sched.exIds.map((exId, exIdx) => {
        const def = EXERCISE_BY_ID[exId];
        const baseW = (baseWeightsKg[exId] ?? 30) + (exId === 'hanging_leg_raise' ? 0 : sched.weekBoostKg);
        const repTarget = def ? def.defaultRepRange : ([8, 12] as [number, number]);
        return {
          id: `sample_ex_${i}_${exIdx}`,
          exerciseId: exId,
          name: def?.name || exId,
          primaryMuscle: def?.primaryMuscle || 'chest',
          secondaryMuscles: def?.secondaryMuscles || [],
          targetRepRange: repTarget,
          restSeconds: def?.defaultRestSeconds || 90,
          sets: [
            {
              id: `sample_s_${i}_${exIdx}_1`,
              setNumber: 1,
              weightKg: Math.round(baseW * 0.6),
              reps: 8,
              setType: 'warmup',
              completed: true,
            },
            {
              id: `sample_s_${i}_${exIdx}_2`,
              setNumber: 2,
              weightKg: baseW,
              reps: repTarget[1] - 1,
              rir: 2,
              rpe: 8,
              setType: 'working',
              completed: true,
            },
            {
              id: `sample_s_${i}_${exIdx}_3`,
              setNumber: 3,
              weightKg: baseW,
              reps: repTarget[1] - 1,
              rir: 2,
              rpe: 8,
              setType: 'working',
              completed: true,
            },
            {
              id: `sample_s_${i}_${exIdx}_4`,
              setNumber: 4,
              weightKg: baseW,
              reps: repTarget[1],
              rir: 1.5,
              rpe: 8.5,
              setType: 'working',
              completed: true,
            },
          ],
        };
      });

      const { totalVolumeKg, hardSetsCount } = computeWorkoutMetrics(exercises);
      const session: WorkoutSession = {
        id: `sample_workout_${dateKey}`,
        date: dateKey,
        gymProfileId: userDoc.activeGymProfileId,
        splitDayName: sched.splitName,
        startedAt: Date.now() - (13 - i) * 86_400_000 + 16 * 3_600_000,
        completedAt: Date.now() - (13 - i) * 86_400_000 + 17 * 3_600_000,
        durationMinutes: 54 + (i % 3) * 4,
        exercises,
        totalVolumeKg,
        hardSetsCount,
        prsHit: [],
        updatedAt: Date.now() - (13 - i) * 86_400_000,
      };
      session.prsHit = detectSessionPRs(session, completedWorkoutHistory, 'imperial');
      completedWorkoutHistory.push(session);
      workouts[session.id] = session;
    }
  }

  // Stamp computed EMA trend weights into biometrics
  const emaSeries = computeEmaWeightSeries(biometrics, endDateKey, 30);
  for (const pt of emaSeries) {
    if (biometrics[pt.date]) {
      biometrics[pt.date].emaTrendWeightKg = pt.emaTrendWeightKg;
    }
  }

  // Seed one historical accepted weekly check-in from 7 days ago
  const weekAgoKey = addDaysToLocalKey(endDateKey, -7);
  const sampleCheckIn = generateWeeklyCheckIn({
    userDoc,
    dailyLogs,
    biometrics,
    dateKey: weekAgoKey,
  });
  sampleCheckIn.status = 'accepted';

  return {
    userDoc,
    dailyLogs,
    biometrics,
    workouts,
    checkIns: { [weekAgoKey]: sampleCheckIn },
    customFoods: {},
    customRecipes: {},
    customExercises: {},
  };
}
