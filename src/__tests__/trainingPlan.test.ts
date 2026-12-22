import { describe, expect, it } from 'vitest';
import { EXERCISE_BY_ID, EXERCISE_LIBRARY, isExerciseAvailableInGym } from '@/data/exercises';
import { DEMANDS, SPORTS } from '@/data/sports';
import {
  answeredQuestionIds,
  buildSplitDays,
  buildUserDocumentFromOnboarding,
  getVisibleOnboardingNodes,
  hydrateVisibleDefaults,
  needsTrainingAnswers,
  rebuildTrainingWeek,
  setOnboardingAnswer,
  TRAINING_QUESTION_IDS,
  trainingAnswersFromDoc,
  type OnboardingAnswers,
} from '@/lib/onboardingEngine';
import { buildPlannedExercise } from '@/lib/plannedWorkout';
import {
  buildTrainingPlan,
  canDoExercise,
  fitSessionToGear,
  MOVEMENT_OF,
  MOVEMENTS,
  suggestStartWeightKg,
  trainingProfileFromAnswers,
} from '@/lib/trainingPlan';
import type { EquipmentId, WorkoutSession } from '@/types';

const plan = (answers: OnboardingAnswers) => buildTrainingPlan(trainingProfileFromAnswers(answers));
const ids = (answers: OnboardingAnswers) => plan(answers).splitDays.flatMap((d) => d.targetExerciseIds);
const HOME = { trainingPlace: 'home', equipmentList: ['dumbbells', 'adjustable_bench'] };
const makeDoc = (answers: OnboardingAnswers) =>
  buildUserDocumentFromOnboarding('u', 'Sam', '', { primaryGoal: 'body_recomp', ...answers });

const GEAR: EquipmentId[] = [
  'dumbbells', 'adjustable_bench', 'flat_bench', 'barbell_rack', 'pullup_bar', 'resistance_bands', 'kettlebell',
  'cables_machines', 'weighted_vest',
];

describe('training plan fits the gear', () => {
  it('uses only what someone has, for every mix of gear', () => {
    for (let mask = 0; mask < 2 ** GEAR.length; mask++) {
      const equipmentList = GEAR.filter((_, i) => mask & (1 << i));
      const days = plan({ trainingPlace: 'home', equipmentList, weeklyLiftingDays: 4 }).splitDays;
      for (const day of days) {
        expect(day.targetExerciseIds.length, equipmentList.join()).toBeGreaterThanOrEqual(3);
        expect(new Set(day.targetExerciseIds).size).toBe(day.targetExerciseIds.length);
        for (const id of day.targetExerciseIds) {
          expect(isExerciseAvailableInGym(EXERCISE_BY_ID[id], [...equipmentList, 'bodyweight']), `${id} with ${equipmentList}`).toBe(true);
        }
      }
    }
  });

  it('gives a dumbbell and bench owner no barbell, cable or machine work', () => {
    const doc = makeDoc({ ...HOME, weeklyLiftingDays: 4 });
    expect(doc.gymProfiles[0].name).toBe('Home');
    for (const day of doc.activePlan.splitDays) {
      for (const id of day.targetExerciseIds) {
        expect(EXERCISE_BY_ID[id].equipment.every((e) => ['dumbbells', 'adjustable_bench', 'bodyweight'].includes(e))).toBe(true);
      }
    }
  });

  it('needs what is listed next to bodyweight (LL-039)', () => {
    const can = (id: string, gear: EquipmentId[]) => isExerciseAvailableInGym(EXERCISE_BY_ID[id], gear);
    expect(can('inverted_row', ['bodyweight'])).toBe(false);
    expect(can('inverted_row', ['bodyweight', 'pullup_bar'])).toBe(true);
    expect(can('weighted_pushup', ['bodyweight'])).toBe(false);
    expect(can('pushup', [])).toBe(true);
    expect(can('db_flat_bench_press', ['dumbbells', 'flat_bench'])).toBe(true);
    expect(can('db_incline_press', ['dumbbells', 'flat_bench'])).toBe(false);
    expect(can('pallof_press', ['resistance_bands'])).toBe(true);
  });

  it('says so when nothing they have trains the back', () => {
    expect(plan({ trainingPlace: 'outside' }).reasons.map((r) => r.title)).toContain('Your back gets too little');
    expect(plan(HOME).reasons.map((r) => r.title)).not.toContain('Your back gets too little');
  });

  it('knows the job of every library exercise', () => {
    expect(EXERCISE_LIBRARY.filter((e) => !MOVEMENT_OF[e.id]).map((e) => e.id)).toEqual([]);
    const listed = Object.values(MOVEMENTS).flat();
    expect(new Set(listed).size).toBe(listed.length);
    for (const id of [...listed, ...Object.values(DEMANDS).flatMap((d) => d.prefer)]) {
      expect(EXERCISE_BY_ID[id], id).toBeDefined();
    }
  });
});

describe('training plan fits the week', () => {
  it('gives one workout for each day picked, on its own weekday', () => {
    for (const preferredSplit of ['auto', 'full_body', 'upper_lower', 'ppl']) {
      for (let weeklyLiftingDays = 1; weeklyLiftingDays <= 7; weeklyLiftingDays++) {
        const days = plan({ preferredSplit, weeklyLiftingDays }).splitDays;
        expect(days).toHaveLength(weeklyLiftingDays);
        expect(new Set(days.map((d) => d.dayOfWeek)).size).toBe(weeklyLiftingDays);
        expect(new Set(days.map((d) => d.id)).size).toBe(weeklyLiftingDays);
        expect(new Set(days.map((d) => d.name)).size).toBe(weeklyLiftingDays);
      }
    }
  });

  it('keeps workouts close to the time picked', () => {
    for (const minutes of [35, 55, 75]) {
      for (const days of [2, 4, 6]) {
        for (const d of plan({ sessionDurationMinutes: String(minutes), weeklyLiftingDays: days }).splitDays) {
          expect(d.estimatedMinutes).toBeLessThanOrEqual(minutes + 5);
          expect(d.estimatedMinutes).toBeGreaterThanOrEqual(Math.min(minutes - 15, 50));
        }
      }
    }
  });

  it('keeps game days free and hard leg work away from the day before', () => {
    for (let game = 0; game < 7; game++) {
      for (const weeklyLiftingDays of [1, 2, 3]) {
        const days = plan({
          athleticSport: 'soccer', athleticSeasonPhase: 'in_season', sportGameDays: [String(game)], weeklyLiftingDays,
        }).splitDays.map((d) => d.dayOfWeek);
        expect(days).not.toContain(game);
        expect(days).not.toContain((game + 6) % 7);
      }
    }
  });
});

describe('every training answer changes the plan', () => {
  const base: OnboardingAnswers = {
    primaryGoal: 'athletic', trainingMode: 'strength_hypertrophy', trainingPlace: 'home',
    equipmentList: ['dumbbells', 'adjustable_bench', 'barbell_rack', 'pullup_bar'], dumbbellMax: 'medium',
    athleticSport: 'soccer', sportPosition: 'any', athleticSeasonPhase: 'in_season', weeklyLiftingDays: 4,
    preferredSplit: 'auto', liftingExperience: 'intermediate', typicalRir: '3',
  };
  const other: Record<string, [OnboardingAnswers, unknown, unknown]> = {
    trainingPlace: [{}, 'gym', 'outside'],
    equipmentList: [{}, ['dumbbells'], ['barbell_rack', 'flat_bench']],
    dumbbellMax: [{ equipmentList: ['dumbbells', 'adjustable_bench'] }, 'light', 'heavy'],
    athleticSport: [{}, 'soccer', 'baseball'],
    customSport: [{ athleticSport: 'other' }, 'Pickleball', 'Climbing'],
    sportDemand: [{ athleticSport: 'other' }, 'sprint', 'contact'],
    sportPosition: [{}, 'goalkeeper', 'midfielder'],
    athleticSeasonPhase: [{}, 'in_season', 'off_season'],
    sportPracticeDays: [{}, [], ['1', '4']],
    sportGameDays: [{}, ['6'], ['3']],
    weeklyLiftingDays: [{}, 2, 5],
    sessionDurationMinutes: [{}, '35', '75'],
    preferredSplit: [{}, 'ppl', 'upper_lower'],
    trainingEmphasis: [{}, 'upper_bias', 'compound_strength'],
    liftingExperience: [{}, 'none', 'advanced'],
    typicalRir: [{}, '3', '1'],
    jointConsiderations: [{}, ['none'], ['knees']],
  };

  it('covers every question in the sheet', () => {
    expect(Object.keys(other).sort()).toEqual([...TRAINING_QUESTION_IDS].sort());
  });

  it.each(TRAINING_QUESTION_IDS)('%s', (id) => {
    const [extra, a, b] = other[id];
    const build = (value: unknown) => {
      const { splitDays, reasons } = plan(hydrateVisibleDefaults({ ...base, ...extra, [id]: value }));
      return id === 'customSport' ? reasons : splitDays;
    };
    expect(build(a)).not.toEqual(build(b));
  });

  it('trains what each position needs', () => {
    for (const sport of SPORTS) {
      for (const position of sport.positions ?? []) {
        for (const weeklyLiftingDays of [2, 3, 4]) {
          const jobs = new Set(
            ids({ athleticSport: sport.value, sportPosition: position.value, weeklyLiftingDays }).map((id) => MOVEMENT_OF[id])
          );
          for (const m of position.boost) expect(jobs.has(m), `${sport.value} ${position.value} ${m}`).toBe(true);
        }
      }
    }
  });

  it('leaves out what a sore joint rules out, and hard moves for new lifters', () => {
    const gym = { trainingPlace: 'gym', weeklyLiftingDays: 6 };
    expect(ids({ ...gym, jointConsiderations: ['knees'] })).not.toContain('barbell_back_squat');
    expect(ids({ ...gym, jointConsiderations: ['lower_back'] })).not.toContain('barbell_rdl');
    expect(ids({ ...gym, jointConsiderations: ['shoulders'] })).not.toContain('barbell_bench_press');
    const first = plan({ ...gym, liftingExperience: 'none', typicalRir: '1' });
    expect(first.splitDays.flatMap((d) => d.targetExerciseIds)).not.toContain('pullup');
    for (const d of first.splitDays) for (const t of Object.values(d.targets!)) expect(t.rir).toBeGreaterThanOrEqual(2);
  });

  it('never tells someone to lift heavy for few reps when it is not right for them', () => {
    const strong = { trainingPlace: 'gym', trainingEmphasis: 'compound_strength' };
    const lowest = (answers: OnboardingAnswers, age: number) =>
      Math.min(
        ...buildTrainingPlan(trainingProfileFromAnswers(answers, age)).splitDays.flatMap((d) =>
          d.targetExerciseIds.filter((id) => EXERCISE_BY_ID[id].equipment.includes('barbell_rack')).map((id) => d.targets![id].reps[0])
        )
      );
    expect(lowest(strong, 25)).toBe(4);
    expect(lowest(strong, 14)).toBeGreaterThanOrEqual(8);
    expect(lowest(strong, 70)).toBeGreaterThanOrEqual(8);
  });
});

describe('setup questions', () => {
  it('asks about gear only where it is needed', () => {
    const asked = (s: OnboardingAnswers) => getVisibleOnboardingNodes(hydrateVisibleDefaults(s)).map((n) => n.id);
    expect(asked({ trainingPlace: 'gym' })).not.toContain('equipmentList');
    expect(asked({ trainingPlace: 'home' })).toContain('equipmentList');
    expect(asked({ trainingPlace: 'home' })).not.toContain('dumbbellMax');
    expect(asked(HOME)).toContain('dumbbellMax');
    expect(asked({ athleticSport: 'soccer' })).toEqual(expect.arrayContaining(['sportPosition', 'sportGameDays', 'sportPracticeDays']));
    expect(asked({ athleticSport: 'none' })).not.toContain('athleticSeasonPhase');
    expect(asked({ athleticSport: 'other' })).toEqual(expect.arrayContaining(['customSport', 'sportDemand']));
  });

  it('starts with no gear ticked at home', () => {
    expect(hydrateVisibleDefaults({ trainingPlace: 'home' }).equipmentList).toEqual([]);
  });

  it('updates suggestions that were not answered yet, and keeps the ones that were (LL-040)', () => {
    const start = hydrateVisibleDefaults({ primaryGoal: 'body_recomp' });
    expect(start.weeklyLiftingDays).toBe(4);
    const soccer = setOnboardingAnswer(start, 'athleticSport', 'soccer', new Set(['athleticSport']));
    expect(soccer.weeklyLiftingDays).toBe(2);
    const five = setOnboardingAnswer(soccer, 'weeklyLiftingDays', 5, new Set(['athleticSport', 'weeklyLiftingDays']));
    const tennis = setOnboardingAnswer(five, 'athleticSport', 'none', new Set(['athleticSport', 'weeklyLiftingDays']));
    expect(tennis.weeklyLiftingDays).toBe(5);
  });

  it('keeps an answer that hangs on a question still showing its suggestion', () => {
    const start = hydrateVisibleDefaults({ primaryGoal: 'body_recomp', athleticSport: 'soccer' });
    const next = setOnboardingAnswer(start, 'sportGameDays', ['6'], new Set(['athleticSport', 'sportGameDays']));
    expect(next).toMatchObject({ athleticSeasonPhase: 'in_season', sportGameDays: ['6'] });
  });

  it('repeats a weighted leg lift before dropping to a bodyweight one', () => {
    for (const weeklyLiftingDays of [3, 4, 5]) {
      expect(ids({ ...HOME, preferredSplit: 'full_body', weeklyLiftingDays })).not.toContain('bodyweight_squat_tempo');
    }
  });

  it('reads answers from an earlier setup', () => {
    const old = hydrateVisibleDefaults({ primaryGoal: 'athletic', athleticSport: 'combat_strength', preferredSplit: 'custom' });
    expect(old).toMatchObject({ athleticSport: 'other', sportDemand: 'contact', preferredSplit: 'auto' });
  });
});

describe('rebuilding a saved plan', () => {
  it('changes training only, and asks people who were never asked', () => {
    const doc = makeDoc({ weeklyLiftingDays: 4 });
    const old = { ...doc, onboardingAnswers: { ...doc.onboardingAnswers } };
    delete old.onboardingAnswers.trainingPlace;
    expect(needsTrainingAnswers(old)).toBe(true);
    const next = rebuildTrainingWeek(old, { ...trainingAnswersFromDoc(old), ...HOME, weeklyLiftingDays: 3 });
    expect(needsTrainingAnswers(next)).toBe(false);
    expect(next.macroTargets).toEqual(old.macroTargets);
    expect(next.currentTDEE).toBe(old.currentTDEE);
    expect(next.activePlan.checkInDay).toBe(old.activePlan.checkInDay);
    expect(next.activePlan.splitDays).toHaveLength(3);
    expect(next.gymProfiles.filter((g) => g.id === 'primary_gym')).toHaveLength(1);
    expect(next.gymProfiles).toHaveLength(old.gymProfiles.length);
    expect(next.activeGymProfileId).toBe('primary_gym');
  });

  it('suggests days again for someone who has never trained, and keeps days that were picked', () => {
    const daysInSeason = (doc: ReturnType<typeof makeDoc>) => {
      const seen = answeredQuestionIds(doc).add('athleticSport');
      return setOnboardingAnswer(trainingAnswersFromDoc(doc), 'athleticSport', 'soccer', seen).weeklyLiftingDays;
    };
    expect(daysInSeason(makeDoc({ trainingMode: 'none' }))).toBe(2);
    expect(daysInSeason(makeDoc({ trainingMode: 'strength_hypertrophy', weeklyLiftingDays: 5 }))).toBe(5);
  });

  it('keeps the gear and sport when only the split is switched', () => {
    const doc = makeDoc({ ...HOME, athleticSport: 'soccer', weeklyLiftingDays: 4 });
    const built = buildSplitDays('ppl', 6, doc);
    expect(built.splitDays).toHaveLength(6);
    for (const id of built.splitDays.flatMap((d) => d.targetExerciseIds)) {
      expect(canDoExercise(EXERCISE_BY_ID[id], doc.gymProfiles[0].equipment)).toBe(true);
    }
    expect(built.reasons.map((r) => r.title)).toContain('Soccer');
  });

  it('fits a gym session to the gear at home, and leaves custom exercises alone', () => {
    const custom = { ...EXERCISE_BY_ID.leg_press, id: 'mine', name: 'Mine', isCustom: true };
    const session = ['barbell_bench_press', 'leg_press', 'db_lateral_raise'].map((id) => EXERCISE_BY_ID[id]);
    const fitted = fitSessionToGear([...session, custom], ['dumbbells', 'flat_bench']);
    expect(fitted.exercises.map((e) => e.id)).toEqual(['db_flat_bench_press', 'db_goblet_squat', 'db_lateral_raise', 'mine']);
    expect(fitted.changed).toHaveLength(2);
  });
});

describe('a planned exercise', () => {
  const doc = makeDoc({ ...HOME, dumbbellMax: 'light', currentWeightKg: 90, weeklyLiftingDays: 3 });
  const day = doc.activePlan.splitDays[0];

  it('starts with the sets, reps and effort of the plan', () => {
    const id = day.targetExerciseIds[0];
    const planned = buildPlannedExercise(EXERCISE_BY_ID[id], day, doc, {});
    expect(planned.sets).toHaveLength(day.targets![id].sets);
    expect(planned.targetRepRange).toEqual(day.targets![id].reps);
    expect(planned.sets[0].rir).toBe(day.targets![id].rir);
  });

  it('never suggests more than their heaviest dumbbell, and nothing for bodyweight', () => {
    for (const id of doc.activePlan.splitDays.flatMap((d) => d.targetExerciseIds)) {
      const kg = buildPlannedExercise(EXERCISE_BY_ID[id], day, doc, {}).sets[0].weightKg;
      expect(kg).toBeLessThanOrEqual(11.4);
      if (EXERCISE_BY_ID[id].equipment.includes('bodyweight')) expect(kg).toBe(0);
    }
  });

  it('starts lighter for new lifters and uses the last weight once there is one', () => {
    const who = { bodyWeightKg: 80, sex: 'male', age: 30, unitSystem: 'metric' } as const;
    const row = EXERCISE_BY_ID.single_arm_db_row;
    expect(suggestStartWeightKg(row, { ...who, experience: 'none' })).toBeLessThan(
      suggestStartWeightKg(row, { ...who, experience: 'advanced' })
    );
    const logged = buildPlannedExercise(row, day, doc, {});
    const workout = {
      id: 'w', date: '2026-01-01', updatedAt: 1,
      exercises: [{ ...logged, sets: [{ ...logged.sets[0], weightKg: 9, completed: true }] }],
    } as unknown as WorkoutSession;
    expect(buildPlannedExercise(row, day, doc, { w: workout }).sets[0].weightKg).toBe(9);
    const set = (weightKg: number, setType = 'working') => ({ ...logged.sets[0], weightKg, setType, completed: true });
    const built = { ...workout, exercises: [{ ...logged, sets: [set(5), set(8), set(3, 'drop')] }] } as unknown as WorkoutSession;
    const weights = buildPlannedExercise(row, { targets: { [row.id]: { sets: 3, reps: [8, 12], rir: 2 } } }, doc, { w: built });
    expect(weights.sets.map((s) => s.weightKg)).toEqual([5, 8, 8]);
  });
});
