import { EXERCISE_BY_ID, EXERCISE_LIBRARY, isExerciseAvailableInGym } from '@/data/exercises';
import { DEMANDS, SPORT_BY_VALUE, type Movement, type SportDemand } from '@/data/sports';
import type {
  BiologicalSex,
  EquipmentId,
  ExerciseDefinition,
  ExerciseTarget,
  PlanReason,
  SplitDayPlan,
  UnitSystem,
} from '@/types';
import { displayWeightValue, parseWeightInputToKg } from '@/utils/units';

// ============================================================================
// WHAT WE KNOW ABOUT THE PERSON
// ============================================================================

export type SplitChoice = 'auto' | 'full_body' | 'upper_lower' | 'ppl';
export type SeasonPhase = 'in_season' | 'pre_season' | 'off_season' | 'no_season';
export type DumbbellRange = 'light' | 'medium' | 'heavy';

export interface TrainingProfile {
  days: number;
  split: SplitChoice;
  minutes: number;
  equipment: EquipmentId[];
  /** Only asked when the person trains with their own dumbbells */
  dumbbells?: DumbbellRange;
  experience: 'none' | 'beginner' | 'intermediate' | 'advanced';
  emphasis: 'balanced' | 'upper_bias' | 'lower_bias' | 'compound_strength';
  rir: number;
  soreJoints: string[];
  poorRecovery: boolean;
  age: number;
  /** Undefined when they play nothing */
  sport?: { label: string; demand: SportDemand; position?: string; value: string };
  season: SeasonPhase;
  practiceDays: number[];
  gameDays: number[];
}

export const FULL_GYM: EquipmentId[] = [
  'commercial_gym',
  'barbell_rack',
  'dumbbells',
  'adjustable_bench',
  'flat_bench',
  'cables_machines',
  'pullup_bar',
  'kettlebell',
  'resistance_bands',
  'treadmill',
  'stationary_bike',
  'bodyweight',
];

type Answers = Record<string, unknown>;

const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
const weekdays = (v: unknown): number[] =>
  Array.from(new Set(list(v).map(Number))).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);

/** Where someone trains. Answers saved before this was asked only had the equipment list. */
export function inferTrainingPlace(answers: Answers): string {
  if (typeof answers.trainingPlace === 'string') return answers.trainingPlace;
  const gear = list(answers.equipmentList);
  if (gear.length === 0 || gear.includes('commercial_gym')) return 'gym';
  return gear.every((g) => g === 'bodyweight') ? 'outside' : 'home';
}

export function resolveEquipment(answers: Answers): EquipmentId[] {
  const place = inferTrainingPlace(answers);
  if (place === 'gym') return FULL_GYM;
  if (place === 'outside') return ['bodyweight'];
  const own = list(answers.equipmentList).filter((g) => g !== 'commercial_gym') as EquipmentId[];
  return Array.from(new Set<EquipmentId>([...own, 'bodyweight']));
}

export function playsSport(answers: Answers): boolean {
  if (answers.athleticSport === undefined) return answers.primaryGoal === 'athletic';
  return answers.athleticSport !== 'none';
}

export function trainingProfileFromAnswers(answers: Answers, age = 30): TrainingProfile {
  const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(v as T) ? (v as T) : fallback;

  const equipment = resolveEquipment(answers);
  const place = inferTrainingPlace(answers);
  const sportValue = String(answers.athleticSport ?? 'none');
  const known = SPORT_BY_VALUE[sportValue];
  const demand = known?.demand ?? pick(answers.sportDemand, ['sprint', 'overhead', 'endurance', 'contact'] as const, 'sprint');
  const customName = String(answers.customSport ?? '').trim();
  const plays = playsSport(answers) && sportValue !== 'none';
  const season = plays
    ? pick(answers.athleticSeasonPhase, ['in_season', 'pre_season', 'off_season', 'no_season'] as const, 'no_season')
    : 'no_season';

  return {
    days: Math.max(1, Math.min(7, Math.round(Number(answers.weeklyLiftingDays) || 4))),
    split: pick(answers.preferredSplit, ['auto', 'full_body', 'upper_lower', 'ppl'] as const, 'auto'),
    minutes: Math.max(20, Math.min(120, Number(answers.sessionDurationMinutes) || 55)),
    equipment,
    dumbbells:
      place !== 'gym' && equipment.includes('dumbbells')
        ? pick(answers.dumbbellMax, ['light', 'medium', 'heavy'] as const, 'medium')
        : undefined,
    experience: pick(answers.liftingExperience, ['none', 'beginner', 'intermediate', 'advanced'] as const, 'intermediate'),
    emphasis: pick(
      answers.trainingEmphasis,
      ['balanced', 'upper_bias', 'lower_bias', 'compound_strength'] as const,
      'balanced'
    ),
    rir: Math.max(0, Math.min(4, Number(answers.typicalRir ?? 2))),
    soreJoints: list(answers.jointConsiderations).filter((j) => j !== 'none'),
    poorRecovery:
      String(answers.sleepHours ?? '').startsWith('<6') ||
      answers.stressLevel === 'high' ||
      answers.stressLevel === 'very_high',
    age,
    sport: plays
      ? {
          value: sportValue,
          label: known?.label ?? (customName || 'Your sport'),
          demand,
          position: typeof answers.sportPosition === 'string' ? answers.sportPosition : undefined,
        }
      : undefined,
    season,
    practiceDays: plays ? weekdays(answers.sportPracticeDays) : [],
    gameDays: plays && season === 'in_season' ? weekdays(answers.sportGameDays) : [],
  };
}

// ============================================================================
// EXERCISES
// ============================================================================

/** For each job, the exercises that do it, best first. */
export const MOVEMENTS: Record<Movement, string[]> = {
  squat: [
    'barbell_back_squat', 'leg_press', 'hack_squat', 'barbell_front_squat', 'smith_squat', 'pendulum_squat',
    'db_goblet_squat', 'kb_goblet_squat', 'bodyweight_squat_tempo',
  ],
  lunge: [
    'bulgarian_split_squat', 'reverse_lunge', 'db_walking_lunge', 'step_up', 'bodyweight_split_squat',
    'pistol_squat_assisted', 'sissy_squat',
  ],
  quad_iso: ['leg_extension'],
  hinge: [
    'barbell_rdl', 'db_rdl', 'trap_bar_deadlift', 'conventional_deadlift', 'single_leg_db_rdl', 'kb_swing',
    'back_extension_45', 'cable_pull_through', 'good_morning',
  ],
  leg_curl: ['seated_leg_curl', 'lying_leg_curl', 'sliding_leg_curl', 'nordic_hamstring_curl'],
  glute: [
    'barbell_hip_thrust', 'machine_hip_thrust', 'db_glute_bridge', 'cable_glute_kickback', 'hip_abduction_machine',
  ],
  calves: [
    'standing_calf_raise', 'single_leg_db_calf_raise', 'seated_calf_raise', 'leg_press_calf_raise',
    'bodyweight_single_calf',
  ],
  press: [
    'barbell_bench_press', 'db_flat_bench_press', 'machine_chest_press', 'db_floor_press', 'weighted_chest_dip',
    'weighted_pushup', 'pushup', 'deficit_pushup', 'incline_pushup',
  ],
  incline: ['db_incline_press', 'incline_barbell_bench', 'incline_machine_press', 'smith_incline_press'],
  fly: ['cable_chest_fly', 'pec_deck_fly', 'low_to_high_cable_fly', 'db_flat_fly', 'db_incline_fly'],
  overhead: [
    'seated_db_ohp', 'barbell_ohp', 'machine_shoulder_press', 'arnold_press', 'landmine_press',
    'standing_db_press', 'pike_pushup',
  ],
  side_delt: [
    'db_lateral_raise', 'cable_lateral_raise', 'machine_lateral_raise', 'lean_away_db_lateral',
    'band_lateral_raise', 'cable_upright_row', 'db_upright_row',
  ],
  rear_delt: [
    'cable_face_pull', 'rear_delt_pec_deck', 'db_rear_delt_fly', 'cable_rear_delt_cross', 'band_pull_apart',
    'floor_back_raise',
  ],
  pulldown: [
    'pullup', 'lat_pulldown_neutral', 'lat_pulldown_wide', 'weighted_pullup', 'chinup', 'straight_arm_pulldown',
    'db_pullover',
  ],
  row: [
    'chest_supported_db_row', 'seated_cable_row', 'barbell_bent_row', 'single_arm_db_row', 'chest_supported_tbar_row',
    'db_bent_row', 'inverted_row', 'kb_row', 'band_row', 'pendlay_row', 'meadows_row',
  ],
  biceps: [
    'incline_db_curl', 'db_hammer_curl', 'bayesian_cable_curl', 'barbell_curl', 'ez_bar_curl', 'preacher_curl',
    'cable_rope_hammer_curl', 'concentration_curl', 'db_preacher_curl', 'spider_curl', 'band_biceps_curl',
  ],
  triceps: [
    'overhead_cable_extension', 'cable_triceps_pushdown', 'db_overhead_extension', 'db_skullcrusher',
    'ez_bar_skullcrusher', 'close_grip_bench', 'straight_bar_pushdown', 'triceps_dip_machine',
    'single_arm_cable_katana', 'db_kickback', 'band_triceps_pushdown', 'diamond_pushup', 'bench_dip',
  ],
  core: [
    'cable_crunch', 'hanging_leg_raise', 'weighted_plank', 'dead_bug', 'side_plank', 'pallof_press',
    'cable_woodchopper', 'decline_crunch', 'bicycle_crunch_slow', 'ab_wheel_rollout',
  ],
  carry: ['farmers_carry', 'kb_suitcase_carry'],
  shrug: ['barbell_shrug'],
  forearm: ['reverse_barbell_curl', 'wrist_curl'],
};

export const MOVEMENT_OF: Record<string, Movement> = Object.fromEntries(
  (Object.entries(MOVEMENTS) as [Movement, string[]][]).flatMap(([m, ids]) => ids.map((id) => [id, m]))
);

/** What to train instead when nothing they have does the job. */
const STAND_IN: Partial<Record<Movement, Movement[]>> = {
  squat: ['lunge'],
  lunge: ['squat'],
  quad_iso: ['lunge', 'squat'],
  hinge: ['glute', 'leg_curl'],
  leg_curl: ['hinge', 'glute'],
  glute: ['hinge', 'leg_curl'],
  press: ['incline', 'overhead'],
  incline: ['press', 'fly'],
  fly: ['press'],
  overhead: ['side_delt', 'incline', 'press'],
  side_delt: ['overhead'],
  rear_delt: ['row'],
  pulldown: ['row'],
  row: ['pulldown', 'rear_delt'],
  biceps: ['forearm', 'row'],
  carry: ['core'],
  shrug: ['carry'],
  forearm: ['carry'],
};

/** Exercises a sore joint rules out. */
const AVOID_FOR: Record<string, string[]> = {
  shoulders: [
    'barbell_ohp', 'arnold_press', 'weighted_chest_dip', 'triceps_dip_machine', 'bench_dip', 'cable_upright_row',
    'db_upright_row', 'barbell_bench_press', 'incline_barbell_bench', 'db_flat_fly', 'db_incline_fly', 'pike_pushup',
    'lat_pulldown_wide', 'db_pullover', 'deficit_pushup',
  ],
  knees: [
    'sissy_squat', 'pistol_squat_assisted', 'db_walking_lunge', 'bulgarian_split_squat', 'leg_extension',
    'barbell_front_squat', 'hack_squat', 'pendulum_squat', 'barbell_back_squat', 'smith_squat',
  ],
  lower_back: [
    'conventional_deadlift', 'trap_bar_deadlift', 'good_morning', 'barbell_bent_row', 'pendlay_row',
    'barbell_back_squat', 'barbell_front_squat', 'barbell_rdl', 'db_rdl', 'kb_swing', 'meadows_row', 'barbell_ohp',
    'db_bent_row',
    'back_extension_45', 'ab_wheel_rollout',
  ],
  elbows_wrists: [
    'barbell_curl', 'ez_bar_skullcrusher', 'db_skullcrusher', 'close_grip_bench', 'diamond_pushup', 'bench_dip',
    'barbell_front_squat', 'reverse_barbell_curl', 'wrist_curl', 'straight_bar_pushdown', 'weighted_chest_dip',
    'preacher_curl', 'spider_curl', 'chinup',
  ],
};

/** Hard to learn or to do well in the first year */
const NOT_FOR_BEGINNERS = new Set([
  'conventional_deadlift', 'good_morning', 'pendlay_row', 'barbell_front_squat', 'weighted_pullup', 'pullup', 'chinup',
  'nordic_hamstring_curl', 'pistol_squat_assisted', 'sissy_squat', 'meadows_row', 'weighted_chest_dip', 'barbell_ohp',
  'bulgarian_split_squat', 'hanging_leg_raise', 'ab_wheel_rollout', 'trap_bar_deadlift',
  'deficit_pushup', 'diamond_pushup', 'pike_pushup',
]);

/** Tagged as bodyweight in the library, but it needs a wheel */
const NEEDS_GYM_FLOOR = new Set(['ab_wheel_rollout']);

export function canDoExercise(ex: ExerciseDefinition, equipment: EquipmentId[]): boolean {
  if (NEEDS_GYM_FLOOR.has(ex.id) && !equipment.includes('commercial_gym')) return false;
  return isExerciseAvailableInGym(ex, equipment);
}

function isRuledOut(id: string, p: Pick<TrainingProfile, 'soreJoints'>): boolean {
  return p.soreJoints.some((j) => AVOID_FOR[j]?.includes(id));
}

const isNewLifter = (p: Pick<TrainingProfile, 'experience'>) =>
  p.experience === 'none' || p.experience === 'beginner';

/** Everything the person can do for one job, best for them first. */
function optionsFor(movement: Movement, p: TrainingProfile, allowHard: boolean): string[] {
  const prefer = p.sport ? DEMANDS[p.sport.demand].prefer : [];
  const can = MOVEMENTS[movement].filter(
    (id) =>
      canDoExercise(EXERCISE_BY_ID[id], p.equipment) &&
      !isRuledOut(id, p) &&
      (allowHard || !isNewLifter(p) || !NOT_FOR_BEGINNERS.has(id))
  );
  return [...can.filter((id) => prefer.includes(id)), ...can.filter((id) => !prefer.includes(id))];
}

// ============================================================================
// SPLIT AND WEEK
// ============================================================================

type SessionKind = 'full' | 'upper' | 'lower' | 'push' | 'pull' | 'legs' | 'extra';

const SESSION: Record<SessionKind, { name: string; focus: string; variants: Movement[][] }> = {
  full: {
    name: 'Full body',
    focus: 'Every big muscle',
    variants: [
      ['squat', 'press', 'row', 'hinge', 'side_delt', 'core', 'biceps', 'triceps', 'calves'],
      ['hinge', 'overhead', 'pulldown', 'lunge', 'triceps', 'core', 'rear_delt', 'biceps', 'calves'],
      ['lunge', 'incline', 'row', 'leg_curl', 'rear_delt', 'calves', 'core', 'side_delt', 'triceps'],
    ],
  },
  upper: {
    name: 'Upper body',
    focus: 'Chest, back, shoulders and arms',
    variants: [
      ['press', 'row', 'overhead', 'pulldown', 'side_delt', 'triceps', 'biceps', 'rear_delt'],
      ['incline', 'pulldown', 'fly', 'row', 'rear_delt', 'biceps', 'triceps', 'side_delt'],
    ],
  },
  lower: {
    name: 'Lower body',
    focus: 'Legs, glutes and core',
    variants: [
      ['squat', 'hinge', 'lunge', 'leg_curl', 'calves', 'core', 'quad_iso'],
      ['hinge', 'lunge', 'glute', 'quad_iso', 'calves', 'core', 'leg_curl'],
    ],
  },
  push: {
    name: 'Push',
    focus: 'Chest, shoulders and triceps',
    variants: [
      ['press', 'overhead', 'incline', 'side_delt', 'triceps', 'fly', 'core'],
      ['incline', 'press', 'overhead', 'fly', 'triceps', 'side_delt', 'core'],
    ],
  },
  pull: {
    name: 'Pull',
    focus: 'Back, rear shoulders and biceps',
    variants: [
      ['pulldown', 'row', 'rear_delt', 'biceps', 'row', 'biceps', 'shrug', 'forearm'],
      ['row', 'pulldown', 'biceps', 'rear_delt', 'row', 'biceps', 'carry', 'forearm'],
    ],
  },
  legs: {
    name: 'Legs',
    focus: 'Legs, glutes and core',
    variants: [
      ['squat', 'hinge', 'lunge', 'leg_curl', 'calves', 'core', 'quad_iso'],
      ['hinge', 'lunge', 'glute', 'quad_iso', 'calves', 'core', 'leg_curl'],
    ],
  },
  extra: {
    name: 'Core and arms',
    focus: 'A light day',
    variants: [['core', 'carry', 'biceps', 'triceps', 'core', 'calves']],
  },
};

const SPLIT_NAME: Record<Exclude<SplitChoice, 'auto'>, string> = {
  full_body: 'Full body',
  upper_lower: 'Upper / lower',
  ppl: 'Push / pull / legs',
};

/** One session for each day picked, whatever the number. */
function sessionKinds(split: Exclude<SplitChoice, 'auto'>, p: TrainingProfile): SessionKind[] {
  const { days, emphasis } = p;
  if (split === 'full_body') return days <= 4 ? Array(days).fill('full') : [...Array(4).fill('full'), ...Array(days - 4).fill('extra')];
  if (split === 'upper_lower') {
    const odd: SessionKind = emphasis === 'lower_bias' ? 'lower' : emphasis === 'upper_bias' ? 'upper' : 'full';
    const byDays: SessionKind[][] = [
      ['full'],
      ['upper', 'lower'],
      ['upper', 'lower', odd],
      ['upper', 'lower', 'upper', 'lower'],
      ['upper', 'lower', 'upper', 'lower', odd],
      ['upper', 'lower', 'upper', 'lower', 'upper', 'lower'],
      ['upper', 'lower', 'upper', 'lower', 'upper', 'lower', 'extra'],
    ];
    return byDays[days - 1];
  }
  const byDays: SessionKind[][] = [
    ['full'],
    ['upper', 'legs'],
    ['push', 'pull', 'legs'],
    ['push', 'pull', 'legs', 'full'],
    ['push', 'pull', 'legs', 'upper', 'lower'],
    ['push', 'pull', 'legs', 'push', 'pull', 'legs'],
    ['push', 'pull', 'legs', 'push', 'pull', 'legs', 'extra'],
  ];
  return byDays[days - 1];
}

/** Which split Coach picks, and the reason in plain words. */
export function chooseSplit(p: TrainingProfile): { split: Exclude<SplitChoice, 'auto'>; why: string } {
  const n = p.days === 1 ? 'one day' : `${p.days} days`;
  if (p.sport && p.season === 'in_season' && p.days <= 4) {
    return {
      split: 'full_body',
      why: 'In season, full body sessions keep every muscle strong without one very sore day before a game',
    };
  }
  if (p.days <= 3) {
    return { split: 'full_body', why: `With ${n} a week, full body trains each muscle often enough to grow` };
  }
  if (p.days === 4) {
    return { split: 'upper_lower', why: 'With 4 days, upper and lower trains every muscle twice and leaves it days to recover' };
  }
  if (p.experience === 'none' || p.experience === 'beginner') {
    return { split: 'upper_lower', why: `With ${n} and less than a year of lifting, repeating the same lifts often is the fastest way to learn them` };
  }
  return { split: 'ppl', why: `With ${n}, push, pull and legs gives each muscle a hard session and time to recover` };
}

const USUAL_DAYS: Record<number, number[]> = {
  1: [1],
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 5, 6],
  6: [1, 2, 3, 4, 5, 6],
  7: [0, 1, 2, 3, 4, 5, 6],
};

const MUSCLE_LOAD: Record<SessionKind, { legs: number; upper: number }> = {
  full: { legs: 1, upper: 1 },
  upper: { legs: 0, upper: 1 },
  lower: { legs: 1, upper: 0 },
  push: { legs: 0, upper: 0.5 },
  pull: { legs: 0, upper: 0.5 },
  legs: { legs: 1, upper: 0 },
  extra: { legs: 0, upper: 0.2 },
};

function combinations(n: number, size: number): number[][] {
  if (size === 0) return [[]];
  if (n < size) return [];
  return [...combinations(n - 1, size), ...combinations(n - 1, size - 1).map((c) => [...c, n - 1])];
}

/** Puts sessions on weekdays: off game days, legs away from games, and tired muscles apart. */
function scheduleWeek(kinds: SessionKind[], p: TrainingProfile): { kind: SessionKind; day: number }[] {
  // Position 0 is Monday, so a week reads Monday to Sunday
  const toDay = (position: number) => (position + 1) % 7;
  let best: { cost: number; week: { kind: SessionKind; day: number }[] } | null = null;

  for (const positions of combinations(7, kinds.length)) {
    for (let turn = 0; turn < kinds.length; turn++) {
      const week = positions.map((position, i) => ({ kind: kinds[(i + turn) % kinds.length], day: toDay(position) }));
      let cost = turn * 0.4;
      for (const { kind, day } of week) {
        const load = MUSCLE_LOAD[kind];
        const next = (day + 1) % 7;
        const before = (day + 6) % 7;
        if (!USUAL_DAYS[kinds.length].includes(day)) cost += 1;
        if (p.gameDays.includes(day)) cost += 60;
        if (p.gameDays.includes(next)) cost += 12 + load.legs * 28;
        if (p.gameDays.includes(before)) cost += 2 + load.legs * 5;
        if (p.practiceDays.includes(day)) cost += 1.5 + load.legs * 3;
        const tomorrow = week.find((w) => w.day === next);
        if (tomorrow) {
          const other = MUSCLE_LOAD[tomorrow.kind];
          cost += 0.6 + 9 * (load.legs * other.legs) + 7 * (load.upper * other.upper);
        }
      }
      if (!best || cost < best.cost - 1e-9) best = { cost, week };
    }
  }
  return best?.week ?? [];
}

// ============================================================================
// SETS, REPS AND EFFORT
// ============================================================================

const LEG_MOVES = new Set<Movement>(['squat', 'lunge', 'quad_iso', 'hinge', 'leg_curl', 'glute', 'calves']);
const NEUTRAL_MOVES = new Set<Movement>(['core', 'carry']);

/** Exercises from the big list counted in seconds. Kept here, because that list isn't always loaded. */
const TIMED_MORE = new Set([
  'more_barbell_farmers_carry',
  'more_chest_squeeze_hold',
  'more_copenhagen_plank',
  'more_dead_hang',
  'more_front_rack_carry',
  'more_hollow_hold',
  'more_l_sit',
  'more_overhead_carry',
  'more_sled_push',
  'more_superman_hold',
  'more_wall_sit',
]);

/** Counted in seconds, not reps */
export const isTimed = (exerciseId: string): boolean =>
  MOVEMENT_OF[exerciseId] === 'carry' || exerciseId === 'weighted_plank' || TIMED_MORE.has(exerciseId);

/** Low reps with a lot of weight. Not for new lifters, sore joints, light dumbbells, the young or the old. */
function liftsHeavy(p: TrainingProfile): boolean {
  const wanted = p.emphasis === 'compound_strength' || (Boolean(p.sport) && p.season === 'pre_season');
  return wanted && p.age >= 16 && p.age < 65 && !isNewLifter(p) && p.soreJoints.length === 0 && p.dumbbells !== 'light';
}

export function targetFor(ex: ExerciseDefinition, order: number, p: TrainingProfile): ExerciseTarget {
  const movement = MOVEMENT_OF[ex.id];
  const isLeg = LEG_MOVES.has(movement);
  const isNew = isNewLifter(p);
  const inSeason = Boolean(p.sport) && p.season === 'in_season';
  const mainLift = ex.isCompound && order < 2;

  let sets = 3;
  if (isNew && !ex.isCompound) sets = 2;
  if (p.experience === 'advanced' && mainLift) sets = 4;
  if (p.emphasis === 'compound_strength' && mainLift) sets += 1;
  if (p.emphasis === 'upper_bias' && !isLeg && !NEUTRAL_MOVES.has(movement)) sets += 1;
  if (p.emphasis === 'lower_bias' && isLeg) sets += 1;
  if (p.poorRecovery && !mainLift) sets -= 1;
  if (inSeason) sets -= 1;
  sets = Math.max(2, Math.min(5, sets));

  let [low, high] = ex.defaultRepRange;
  const loaded = !ex.equipment.includes('bodyweight') && !isTimed(ex.id);
  const barbell = ex.equipment.includes('barbell_rack');
  if (loaded && mainLift && liftsHeavy(p)) {
    [low, high] = barbell ? [4, 6] : [6, 8];
  }
  if (loaded && ex.equipment.includes('dumbbells')) {
    if (p.dumbbells === 'light') [low, high] = ex.isCompound ? [15, 25] : [Math.max(low, 15), Math.max(high, 20)];
    else if (p.dumbbells === 'medium' && isLeg && ex.isCompound) [low, high] = [Math.max(low, 10), Math.max(high, 15)];
  }
  if (loaded && (p.age < 16 || p.age >= 65) && low < 8) [low, high] = [8, 12];

  let rir = p.rir;
  if (isNew || p.age < 18 || p.age >= 65) rir = Math.max(2, rir);
  if (inSeason) rir = Math.max(2, rir);
  if (p.soreJoints.length > 0 && ex.isCompound) rir = Math.max(2, rir);

  return { sets, reps: [low, high], rir };
}

const WARM_UP_MIN = 5;

export function minutesFor(ex: ExerciseDefinition, target: ExerciseTarget): number {
  return (target.sets * (40 + ex.defaultRestSeconds) + 45) / 60;
}

export function estimateSessionMinutes(ids: string[], targets: Record<string, ExerciseTarget>): number {
  const total = ids.reduce((sum, id) => {
    const ex = EXERCISE_BY_ID[id];
    return ex && targets[id] ? sum + minutesFor(ex, targets[id]) : sum;
  }, WARM_UP_MIN);
  return Math.max(15, Math.round(total / 5) * 5);
}

// ============================================================================
// SESSIONS
// ============================================================================

function fitsKind(movement: Movement, kind: SessionKind): boolean {
  if (movement === 'core' || movement === 'carry') return kind !== 'push' && kind !== 'pull';
  if (kind === 'full') return true;
  if (kind === 'lower' || kind === 'legs') return LEG_MOVES.has(movement);
  if (kind === 'extra') return false;
  if (LEG_MOVES.has(movement)) return false;
  const push: Movement[] = ['press', 'incline', 'fly', 'overhead', 'side_delt', 'triceps'];
  if (kind === 'push') return push.includes(movement);
  if (kind === 'pull') return !push.includes(movement);
  return true;
}

/** The jobs of a session in order: the template, then moved around for the sport and focus. */
function orderedJobs(kind: SessionKind, variant: number, p: TrainingProfile): Movement[] {
  let jobs = [...SESSION[kind].variants[variant % SESSION[kind].variants.length]];
  const bring = (moves: Movement[], at: number) => {
    const fitting = moves.filter((m) => fitsKind(m, kind) && jobs.indexOf(m) !== 0);
    fitting
      .slice(0, 2)
      .reverse()
      .forEach((m) => {
        const from = jobs.indexOf(m);
        if (from >= 0 && from <= at) return;
        if (from >= 0) jobs.splice(from, 1);
        jobs.splice(at, 0, m);
      });
  };

  if (p.sport && kind !== 'extra') {
    const demand = DEMANDS[p.sport.demand].boost;
    // Turn through the list, so each session of the week covers different needs of the sport
    const start = (variant * 2) % demand.length;
    bring([...demand.slice(start), ...demand.slice(0, start)], 3);
    const position = SPORT_BY_VALUE[p.sport.value]?.positions?.find((x) => x.value === p.sport?.position);
    if (position) bring(position.boost, 2);
  }
  if (kind === 'full' && (p.emphasis === 'upper_bias' || p.emphasis === 'lower_bias')) {
    const wantsLegs = p.emphasis === 'lower_bias';
    const wanted = jobs.filter((m) => LEG_MOVES.has(m) === wantsLegs && !NEUTRAL_MOVES.has(m));
    const rest = jobs.filter((m) => !wanted.includes(m));
    // Two of the focus for every one of the rest
    const mixed: Movement[] = [];
    while (wanted.length || rest.length) mixed.push(...wanted.splice(0, 2), ...rest.splice(0, 1));
    jobs = mixed;
  }
  return jobs;
}

function buildSession(
  kind: SessionKind,
  variant: number,
  p: TrainingProfile,
  used: Map<string, number>
): Pick<SplitDayPlan, 'targetExerciseIds' | 'targets' | 'estimatedMinutes'> {
  const ids: string[] = [];
  const targets: Record<string, ExerciseTarget> = {};
  let minutes = WARM_UP_MIN;
  const limit = p.season === 'in_season' ? p.minutes * 0.8 : p.minutes + 4;

  const times = (id: string) => used.get(id) ?? 0;
  const bodyOnly = (id: string) => EXERCISE_BY_ID[id].equipment.includes('bodyweight');
  /** The best one, with some variety: a second time counts against it, but less than losing the weight does */
  const best = (movement: Movement, allowHard: boolean): string | undefined => {
    const options = optionsFor(movement, p, allowHard);
    const hasLoaded = EXERCISE_BY_ID[options[0]]?.isCompound && options.some((id) => !bodyOnly(id));
    const cost = (id: string) => options.indexOf(id) + times(id) * 3 + (hasLoaded && bodyOnly(id) ? 9 : 0);
    const free = options.filter((id) => !ids.includes(id));
    return free.length > 0 ? free.reduce((a, b) => (cost(b) < cost(a) ? b : a)) : undefined;
  };

  const choose = (movement: Movement): string | undefined => {
    const standIns = (STAND_IN[movement] ?? []).filter((m) => fitsKind(m, kind));
    for (const allowHard of [false, true]) {
      const own = best(movement, allowHard);
      if (own) {
        // Doing a small exercise twice a week is worth less than a big one they have not done yet
        const fresh =
          times(own) > 0 && !EXERCISE_BY_ID[own].isCompound
            ? standIns
                .map((m) => best(m, allowHard))
                .find((id) => id && times(id) === 0 && EXERCISE_BY_ID[id].isCompound)
            : undefined;
        return fresh ?? own;
      }
      const other = standIns.map((m) => best(m, allowHard)).find(Boolean);
      if (other) return other;
    }
    return undefined;
  };

  for (const job of orderedJobs(kind, variant, p)) {
    if (ids.length >= 9) break;
    const id = choose(job);
    if (!id) continue;
    const bigLiftsSoFar = ids.filter((x) => EXERCISE_BY_ID[x].isCompound).length;
    const target = targetFor(EXERCISE_BY_ID[id], bigLiftsSoFar, p);
    const cost = minutesFor(EXERCISE_BY_ID[id], target);
    if (ids.length >= 3 && minutes + cost > limit) break;
    ids.push(id);
    targets[id] = target;
    used.set(id, times(id) + 1);
    minutes += cost;
  }

  // Big lifts while they are fresh, then small ones, then core and carries
  const place = (id: string) => (NEUTRAL_MOVES.has(MOVEMENT_OF[id]) ? 2 : EXERCISE_BY_ID[id].isCompound ? 0 : 1);
  ids.sort((a, b) => place(a) - place(b));
  return { targetExerciseIds: ids, targets, estimatedMinutes: estimateSessionMinutes(ids, targets) };
}

// ============================================================================
// THE PLAN
// ============================================================================

const GEAR_LABEL: Partial<Record<EquipmentId, string>> = {
  barbell_rack: 'barbell and rack',
  dumbbells: 'dumbbells',
  adjustable_bench: 'a bench that inclines',
  flat_bench: 'a flat bench',
  cables_machines: 'cables and machines',
  pullup_bar: 'a pull-up bar',
  weighted_vest: 'a weighted vest',
  kettlebell: 'kettlebells',
  resistance_bands: 'bands',
};

const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const JOINT_LABEL: Record<string, string> = {
  shoulders: 'shoulders',
  knees: 'knees',
  lower_back: 'lower back',
  elbows_wrists: 'elbows or wrists',
};

function sentenceList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function describeGear(equipment: EquipmentId[]): string {
  if (equipment.includes('commercial_gym')) return 'a full gym';
  const owned = equipment.flatMap((e) => GEAR_LABEL[e] ?? []);
  return owned.length > 0 ? sentenceList(owned) : 'just your body';
}

function explain(p: TrainingProfile, split: string, splitWhy: string, days: SplitDayPlan[]): PlanReason[] {
  const reasons: PlanReason[] = [
    { title: split, detail: `${splitWhy}.` },
    {
      title: capital(describeGear(p.equipment)),
      detail: p.equipment.includes('commercial_gym')
        ? 'You can use everything, so you get the best exercise for each job.'
        : 'Every exercise works with what you have.',
    },
  ];

  if (p.dumbbells === 'light') {
    reasons.push({ title: 'Lighter dumbbells', detail: 'You do more reps in each set, so light weights still feel hard.' });
  }
  if (!days.some((d) => d.targetExerciseIds.some((id) => ['row', 'pulldown'].includes(MOVEMENT_OF[id])))) {
    reasons.push({
      title: 'Your back gets too little',
      detail: 'Nothing you have lets you pull. A pull-up bar, a band or a dumbbell would fix that.',
    });
  }
  if (p.sport) {
    reasons.push({ title: p.sport.label, detail: `You get more ${DEMANDS[p.sport.demand].effect}.` });
    const position = SPORT_BY_VALUE[p.sport.value]?.positions?.find((x) => x.value === p.sport?.position);
    if (position) reasons.push({ title: position.label, detail: `${position.effect}.` });
    if (p.season === 'in_season') {
      reasons.push({ title: 'In season', detail: 'Shorter workouts with fewer sets, and you stop with reps left, so you are fresh to play.' });
    } else if (p.season === 'pre_season') {
      reasons.push({
        title: 'Season starts soon',
        detail: liftsHeavy(p)
          ? 'Your main lifts are heavier with fewer reps, to turn muscle into strength.'
          : 'You keep building with steady sets until it does.',
      });
    } else if (p.season === 'off_season') {
      reasons.push({ title: 'Off season', detail: 'You have time to recover, so this is when you do the most sets and build muscle.' });
    }
    if (p.gameDays.length > 0) {
      const onGame = days.some((d) => d.dayOfWeek !== undefined && p.gameDays.includes(d.dayOfWeek));
      const games = sentenceList(p.gameDays.map((d) => DAY_NAME[d]));
      reasons.push({
        title: `Games on ${games}`,
        detail: onGame
          ? 'You train on so many days that one lands on a game. Pick fewer days to keep games free.'
          : 'No lifting on those days, and hard leg work stays as far from them as your week allows.',
      });
    }
  }
  if (p.emphasis === 'upper_bias') reasons.push({ title: 'Upper body first', detail: 'Your upper body gets an extra set on each exercise.' });
  if (p.emphasis === 'lower_bias') reasons.push({ title: 'Lower body first', detail: 'Your legs and glutes get an extra set on each exercise.' });
  if (p.emphasis === 'compound_strength') {
    reasons.push({ title: 'Strength on the big lifts', detail: 'The first two lifts of each session get an extra set.' });
  }
  if (p.soreJoints.length > 0) {
    const known = p.soreJoints.map((j) => JOINT_LABEL[j] ?? j.replace(/_/g, ' '));
    reasons.push({
      title: `Sore ${sentenceList(known)}`,
      detail: 'Exercises that often bother them are left out. If something still hurts, swap it or see a doctor.',
    });
  }
  if (isNewLifter(p)) {
    reasons.push({ title: 'New to lifting', detail: 'You start with exercises that are easy to learn, and always keep two reps in reserve.' });
  }
  if (p.poorRecovery) {
    reasons.push({ title: 'Short sleep or a lot of stress', detail: 'The smaller exercises get one set less, so you can recover.' });
  }
  return reasons;
}

export interface TrainingPlan {
  splitName: string;
  splitDays: SplitDayPlan[];
  reasons: PlanReason[];
}

/**
 * Builds the training week from the person's answers. Works offline, always gives the number of
 * sessions they asked for, and never uses an exercise their gear or a sore joint rules out.
 */
export function buildTrainingPlan(p: TrainingProfile): TrainingPlan {
  const auto = chooseSplit(p);
  const split = p.split === 'auto' ? auto.split : p.split;
  const why = p.split === 'auto' ? auto.why : 'This is the split you picked';

  const week = scheduleWeek(sessionKinds(split, p), p);
  const used = new Map<string, number>();
  const seen = new Map<SessionKind, number>();
  const totals = new Map<SessionKind, number>();
  week.forEach(({ kind }) => totals.set(kind, (totals.get(kind) ?? 0) + 1));

  const splitDays = week.map(({ kind, day }): SplitDayPlan => {
    const n = seen.get(kind) ?? 0;
    seen.set(kind, n + 1);
    const letter = (totals.get(kind) ?? 1) > 1 ? ` ${String.fromCharCode(65 + n)}` : '';
    return {
      id: `${kind}_${n + 1}`,
      name: `${SESSION[kind].name}${letter}`,
      focus: SESSION[kind].focus,
      dayOfWeek: day,
      ...buildSession(kind, n, p, used),
    };
  });

  return { splitName: SPLIT_NAME[split], splitDays, reasons: explain(p, SPLIT_NAME[split], why, splitDays) };
}

/** What could take an exercise's place for this person: same job, right gear, nothing that hurts. */
export function swapOptions(id: string, p: TrainingProfile): string[] {
  const movement = MOVEMENT_OF[id];
  return movement ? optionsFor(movement, p, !isNewLifter(p)).filter((o) => o !== id) : [];
}

/** Everything in a list this person can do: right gear, nothing that hurts, nothing too hard for a beginner. */
export function suitableExercises(exercises: ExerciseDefinition[], p: TrainingProfile): ExerciseDefinition[] {
  return exercises.filter(
    (ex) =>
      canDoExercise(ex, p.equipment) && !isRuledOut(ex.id, p) && !(isNewLifter(p) && NOT_FOR_BEGINNERS.has(ex.id))
  );
}

/**
 * Swaps what the gear here can't do for the closest thing it can, for a session planned somewhere else
 * or written by hand. Exercises with no match are dropped.
 */
export function fitSessionToGear(
  exercises: ExerciseDefinition[],
  equipment: EquipmentId[]
): { exercises: ExerciseDefinition[]; changed: { from: string; to?: string }[] } {
  const result: ExerciseDefinition[] = [];
  const changed: { from: string; to?: string }[] = [];
  const planned = new Set(exercises.map((e) => e.id));
  for (const ex of exercises) {
    if (ex.isCustom || canDoExercise(ex, equipment)) {
      result.push(ex);
      continue;
    }
    const movement = MOVEMENT_OF[ex.id];
    const candidates = (movement ? [movement, ...(STAND_IN[movement] ?? [])] : [])
      .flatMap((m) => MOVEMENTS[m])
      .map((id) => EXERCISE_BY_ID[id])
      .concat(movement ? [] : EXERCISE_LIBRARY.filter((e) => e.primaryMuscle === ex.primaryMuscle));
    const match = candidates.find(
      (c) => canDoExercise(c, equipment) && !planned.has(c.id) && !result.some((r) => r.id === c.id)
    );
    if (match) result.push(match);
    changed.push({ from: ex.name, to: match?.name });
  }
  return { exercises: result, changed };
}

// ============================================================================
// FIRST WEIGHT
// ============================================================================

const DUMBBELL_MAX_KG: Record<DumbbellRange, number> = { light: 11, medium: 23, heavy: 60 };

/** Share of body weight for someone with a few years of lifting. Dumbbell numbers are for one hand. */
const START_SHARE: Record<Movement, { bar: number; dumbbell: number; machine: number }> = {
  squat: { bar: 0.85, dumbbell: 0.3, machine: 1 },
  lunge: { bar: 0.4, dumbbell: 0.16, machine: 0.4 },
  quad_iso: { bar: 0.4, dumbbell: 0.1, machine: 0.4 },
  hinge: { bar: 0.85, dumbbell: 0.27, machine: 0.5 },
  leg_curl: { bar: 0.3, dumbbell: 0.1, machine: 0.35 },
  glute: { bar: 0.9, dumbbell: 0.3, machine: 0.8 },
  calves: { bar: 0.5, dumbbell: 0.22, machine: 0.6 },
  press: { bar: 0.65, dumbbell: 0.25, machine: 0.55 },
  incline: { bar: 0.55, dumbbell: 0.22, machine: 0.5 },
  fly: { bar: 0.1, dumbbell: 0.1, machine: 0.15 },
  overhead: { bar: 0.4, dumbbell: 0.17, machine: 0.35 },
  side_delt: { bar: 0.1, dumbbell: 0.08, machine: 0.1 },
  rear_delt: { bar: 0.1, dumbbell: 0.07, machine: 0.2 },
  pulldown: { bar: 0.5, dumbbell: 0.2, machine: 0.6 },
  row: { bar: 0.6, dumbbell: 0.25, machine: 0.6 },
  biceps: { bar: 0.28, dumbbell: 0.12, machine: 0.2 },
  triceps: { bar: 0.28, dumbbell: 0.1, machine: 0.22 },
  core: { bar: 0.1, dumbbell: 0.08, machine: 0.3 },
  carry: { bar: 0.4, dumbbell: 0.28, machine: 0.3 },
  shrug: { bar: 0.7, dumbbell: 0.28, machine: 0.6 },
  forearm: { bar: 0.15, dumbbell: 0.1, machine: 0.1 },
};

/** A careful first guess for an exercise with no history. After one session the app uses what was lifted. */
export function suggestStartWeightKg(
  ex: ExerciseDefinition,
  who: {
    bodyWeightKg: number;
    sex: BiologicalSex;
    age: number;
    experience: TrainingProfile['experience'];
    dumbbells?: DumbbellRange;
    unitSystem: UnitSystem;
  }
): number {
  const movement = MOVEMENT_OF[ex.id];
  const bodyOnly = ex.equipment.every((e) => ['bodyweight', 'pullup_bar', 'resistance_bands', 'flat_bench'].includes(e));
  if (ex.equipment.includes('bodyweight') || bodyOnly) return 0;

  const kind = ex.equipment.includes('barbell_rack')
    ? 'bar'
    : ex.equipment.includes('dumbbells') || ex.equipment.includes('kettlebell')
      ? 'dumbbell'
      : 'machine';
  const share = movement ? START_SHARE[movement][kind] : ex.isCompound ? 0.3 : 0.1;
  const skill = { none: 0.45, beginner: 0.6, intermediate: 0.9, advanced: 1.15 }[who.experience];
  const upper = movement ? !LEG_MOVES.has(movement) : true;
  const build = who.sex === 'female' ? (upper ? 0.6 : 0.75) : 1;
  const ageFactor = who.age < 16 ? 0.6 : who.age >= 60 ? 0.75 : 1;
  let kg = who.bodyWeightKg * share * skill * build * ageFactor;
  if (kind === 'dumbbell' && who.dumbbells) kg = Math.min(kg, DUMBBELL_MAX_KG[who.dumbbells]);
  if (kind === 'bar') kg = Math.max(kg, 20);

  // Round down to a weight people really have
  const shown = displayWeightValue(kg, who.unitSystem, 2);
  const step = who.unitSystem === 'imperial' ? (shown < 15 ? 2.5 : 5) : shown < 10 ? 1 : 2.5;
  return parseWeightInputToKg(Math.max(step, Math.floor((shown + 0.01) / step) * step), who.unitSystem);
}
