import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXERCISE_LIBRARY, isExerciseAvailableInGym, missingGearWords } from '@/data/exercises';
import { MORE_EXERCISES } from '@/data/moreExercises';
import { recentExerciseIds, searchExercises } from '@/lib/exerciseSearch';
import { bestLift } from '@/lib/fitnessEngine';
import { isTimed } from '@/lib/trainingPlan';
import type { ExerciseDefinition, WorkoutSession } from '@/types';

const ALL = [...EXERCISE_LIBRARY, ...MORE_EXERCISES];
const checkedFirst = (ex: ExerciseDefinition) => (ex.fromBigList ? 0 : 5);
const find = (query: string) => searchExercises(query, ALL, checkedFirst).map((ex) => ex.name);
const more = (name: string) => MORE_EXERCISES.find((ex) => ex.name === name)!;

describe('the big exercise list (#107)', () => {
  it('has 500 or more exercises with the checked ones, and no doubles', () => {
    expect(ALL.length).toBeGreaterThanOrEqual(500);
    expect(new Set(ALL.map((ex) => ex.id)).size).toBe(ALL.length);
    // The same words in another order are the same exercise
    const same = (name: string) =>
      name.toLowerCase().replace(/\b(the|a|with|on|of)\b/g, '').split(/[^a-z0-9]+/).filter(Boolean).sort().join(' ');
    const names = ALL.map((ex) => same(ex.name));
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it('has everything a workout needs for each one', () => {
    for (const ex of MORE_EXERCISES) {
      expect(ex.cues, ex.name).toBeTruthy();
      expect(ex.equipment.length, ex.name).toBeGreaterThan(0);
      expect(ex.defaultRepRange[0], ex.name).toBeLessThan(ex.defaultRepRange[1]);
      expect(ex.secondaryMuscles, ex.name).not.toContain(ex.primaryMuscle);
      expect(ex.fromBigList, ex.name).toBe(true);
      if (ex.needs) expect(ex.equipment, ex.name).toContain('commercial_gym');
    }
  });

  it('downloads on its own, and plans and AI never see it', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'))
      .filter((f) => readFileSync(join('src', f), 'utf8').includes('data/moreExercises'));
    expect(files).toEqual([join('lib', 'moreExercises.ts')]);
    expect(readFileSync('src/lib/moreExercises.ts', 'utf8')).not.toMatch(/^import .*data\/moreExercises/m);
    expect(EXERCISE_LIBRARY.some((ex) => ex.fromBigList)).toBe(false);
  });
});

describe('exercise search (#107)', () => {
  it('understands short forms', () => {
    expect(find('rdl')[0]).toBe('Barbell Romanian Deadlift (RDL)');
    expect(find('db press').slice(0, 5).every((n) => /Dumbbell.*Press/.test(n))).toBe(true);
    expect(find('ohp')).toContain('Standing Barbell Overhead Press');
    expect(find('kb swing')[0]).toBe('Kettlebell Swing');
    expect(find('one arm row').every((n) => /Single-Arm/.test(n))).toBe(true);
  });

  it('does not mind how a word is written', () => {
    for (const q of ['pushup', 'push up', 'Push-Ups', 'push ups']) expect(find(q)[0], q).toBe('Push-Up');
    for (const q of ['pull up', 'pullups']) expect(find(q)[0], q).toBe('Pull-Up');
    expect(find('skull crusher')).toContain('EZ-Bar Lying Triceps Extension (Skullcrusher)');
    expect(find('dumbbell flyes')).toContain('Dumbbell Flat Fly');
    expect(find('crunches')).toContain('Crunch');
  });

  it('forgives small typos', () => {
    expect(find('benhc press')[0]).toMatch(/Bench Press/);
    expect(find('dumbell curl')[0]).toMatch(/Dumbbell.*Curl/);
    expect(find('sqaut')[0]).toMatch(/Squat/);
    expect(find('romanain deadlift')[0]).toMatch(/Romanian Deadlift/);
    expect(find('lateral riase')[0]).toMatch(/Lateral Raise/);
  });

  it('shows results while a word is still being typed', () => {
    expect(find('bulg')[0]).toMatch(/Bulgarian/);
    expect(find('hip thr')[0]).toMatch(/Hip Thrust/);
  });

  it('finds by muscle and gear, and needs every word to fit', () => {
    const lats = searchExercises('lats', ALL);
    expect(lats.length).toBeGreaterThan(20);
    expect(searchExercises('kettlebell glutes', ALL).every((ex) => ex.equipment.includes('kettlebell'))).toBe(true);
    // Gear that isn't in the exercise's name
    expect(find('pull-up bar')).toContain('Dead Hang');
    expect(find('bench')).toContain('Seal Row');
    for (const gear of ['bench', 'pull-up bar', 'weighted vest'] as const) {
      const id = { bench: 'adjustable_bench', 'pull-up bar': 'pullup_bar', 'weighted vest': 'weighted_vest' }[gear];
      const found = new Set(find(gear));
      expect(ALL.filter((ex) => (ex.equipment as string[]).includes(id) && !found.has(ex.name)).map((ex) => ex.name)).toEqual([]);
    }
    // Names still win
    expect(find('bench press').slice(0, 5).every((n) => /Bench Press/.test(n))).toBe(true);
    expect(find('zzzz')).toEqual([]);
    expect(find('bench zzzz')).toEqual([]);
  });

  it('finds one they made, and gives everything back for an empty search', () => {
    const own: ExerciseDefinition = { ...EXERCISE_LIBRARY[0], id: 'custom_1', name: 'Garage Rope Heave', isCustom: true };
    expect(searchExercises('garage heave', [...ALL, own])[0]).toBe(own);
    expect(searchExercises('  ', ALL)).toBe(ALL);
  });

  it('puts what they did last first, newest first, each once', () => {
    const workout = (id: string, date: string, ids: string[]) =>
      ({ id, date, startedAt: 0, exercises: ids.map((exerciseId) => ({ exerciseId })) }) as unknown as WorkoutSession;
    const workouts = { a: workout('a', '2026-12-01', ['x', 'y']), b: workout('b', '2026-12-03', ['y', 'z']) };
    expect(recentExerciseIds(workouts)).toEqual(['y', 'z', 'x']);
    expect(recentExerciseIds(workouts, 2)).toEqual(['y', 'z']);
  });
});

describe('gear a place does not have (#107)', () => {
  it('says what is missing in words', () => {
    expect(missingGearWords(more('Seal Row'), ['bodyweight'])).toBe('dumbbells and a bench');
    expect(missingGearWords(more('Seal Row'), ['dumbbells', 'flat_bench'])).toBe('');
    expect(missingGearWords(more('Incline Hammer Curl'), ['dumbbells', 'flat_bench'])).toBe('a bench that tilts');
    expect(missingGearWords(more('Sled Push'), ['dumbbells'])).toBe('a sled');
    expect(missingGearWords(more('Machine Row'), ['cables_machines'])).toBe('a full gym');
    expect(missingGearWords(more('Sled Push'), ['commercial_gym'])).toBe('');
  });

  it('agrees with the yes or no answer for every exercise', () => {
    for (const ex of ALL) {
      expect(missingGearWords(ex, ['dumbbells', 'bodyweight']) === '', ex.name).toBe(
        isExerciseAvailableInGym(ex, ['dumbbells', 'bodyweight'])
      );
    }
  });

  it('knows which ones are counted in seconds, so they never look like reps (LL-051)', () => {
    const inSeconds = MORE_EXERCISES.filter((ex) => ex.cues?.startsWith('Reps = seconds')).map((ex) => ex.name);
    expect(inSeconds.length).toBeGreaterThan(5);
    expect(MORE_EXERCISES.filter((ex) => isTimed(ex.id)).map((ex) => ex.name)).toEqual(inSeconds);
    expect(bestLift(more('Overhead Carry').id, { weightKg: 20, reps: 45 })).toBe(20);
  });
});
