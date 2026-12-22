import { describe, expect, it } from 'vitest';
import {
  RIR_BLOCK_TAPER,
  buildRirBlock,
  computeTargetMuscles,
  rirBadgeColors,
} from '@/lib/fitnessEngine';
import type { LoggedExercise, MuscleGroup, WorkoutSession, WorkoutSet } from '@/types';

const END = '2026-03-01';

function sets(completed: number, warmups = 0): WorkoutSet[] {
  const out: WorkoutSet[] = [];
  for (let i = 0; i < warmups; i++) {
    out.push({ id: `w${i}`, setNumber: i + 1, weightKg: 20, reps: 10, setType: 'warmup', completed: true });
  }
  for (let i = 0; i < completed; i++) {
    out.push({ id: `s${i}`, setNumber: i + 1, weightKg: 60, reps: 8, setType: 'working', completed: true });
  }
  out.push({ id: 'open', setNumber: 99, weightKg: 60, reps: 8, setType: 'working', completed: false });
  return out;
}

function ex(
  exerciseId: string,
  primaryMuscle: MuscleGroup,
  secondaryMuscles: MuscleGroup[],
  workingSets: number,
  warmups = 0
): LoggedExercise {
  return {
    id: `lex_${exerciseId}`,
    exerciseId,
    name: exerciseId,
    primaryMuscle,
    secondaryMuscles,
    targetRepRange: [6, 10],
    restSeconds: 120,
    sets: sets(workingSets, warmups),
  };
}

function session(id: string, date: string, exercises: LoggedExercise[]): WorkoutSession {
  return {
    id,
    date,
    gymProfileId: 'commercial_gym',
    splitDayName: 'Upper A',
    startedAt: 0,
    durationMinutes: 60,
    exercises,
    totalVolumeKg: 0,
    hardSetsCount: 0,
    prsHit: [],
    updatedAt: 0,
  };
}

describe('fitnessEngine — Target Muscles', () => {
  it('sums weekly sets and counts distinct exercises per muscle, most sets first', () => {
    const workouts = {
      a: session('a', '2026-02-24', [
        ex('bench', 'chest', ['triceps'], 4, 2), // warm-ups ignored
        ex('pushdown', 'triceps', [], 3),
      ]),
      b: session('b', END, [ex('bench', 'chest', ['triceps'], 3)]),
      old: session('old', '2026-02-20', [ex('squat', 'quads', [], 5)]), // outside 7 days
    };

    const result = computeTargetMuscles(workouts, END);
    expect(result.map((r) => r.muscle)).toEqual(['chest', 'triceps']);

    const chest = result[0];
    expect(chest).toMatchObject({ label: 'Chest', weeklySets: 7, exerciseCount: 1 });

    // 3 direct sets + (4 + 3) secondary bench sets at half a set each = 6.5
    const triceps = result[1];
    expect(triceps).toMatchObject({ label: 'Triceps', weeklySets: 6.5, exerciseCount: 2 });
  });

  it('returns nothing when no hard sets were completed this week', () => {
    expect(computeTargetMuscles({}, END)).toEqual([]);
    const onlyWarmups = { a: session('a', END, [ex('bench', 'chest', [], 0, 3)]) };
    expect(computeTargetMuscles(onlyWarmups, END)).toEqual([]);
  });
});

describe('fitnessEngine — multi-week RIR block', () => {
  it('tapers RIR 3 → 2 → 1 across 3 weeks with the exercise rep range', () => {
    const block = buildRirBlock({ defaultRepRange: [3, 5] });
    expect(block.map((w) => [w.week, w.rir])).toEqual([
      [1, 3],
      [2, 2],
      [3, 1],
    ]);
    for (const week of block) {
      expect(week.sets.map((s) => s.setNumber)).toEqual([1, 2, 3]);
      expect(week.sets.every((s) => s.repRange[0] === 3 && s.repRange[1] === 5)).toBe(true);
    }
  });

  it('holds the final RIR for longer blocks and supports custom set counts', () => {
    const block = buildRirBlock({ defaultRepRange: [8, 12] }, 5, 4);
    expect(block.map((w) => w.rir)).toEqual([3, 2, 1, 1, 1]);
    expect(block[0].sets).toHaveLength(4);
    expect(RIR_BLOCK_TAPER).toEqual([3, 2, 1]);
  });

  it('maps RIR to the design token badge colours', () => {
    expect(rirBadgeColors(0).background).toBe('var(--color-rir-1)');
    expect(rirBadgeColors(1).background).toBe('var(--color-rir-1)');
    expect(rirBadgeColors(2).background).toBe('var(--color-rir-2)');
    expect(rirBadgeColors(3)).toEqual({ background: 'var(--color-rir-3)', ink: 'var(--color-on-ink)' });
    expect(rirBadgeColors(4).background).toBe('var(--color-rir-3)');
  });
});
