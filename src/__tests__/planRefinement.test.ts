import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXERCISE_BY_ID, EXERCISE_LIBRARY } from '@/data/exercises';
import { buildUserDocumentFromOnboarding, rebuildTrainingWeek, trainingAnswersFromDoc } from '@/lib/onboardingEngine';
import { allowedSwaps, applyRefinement } from '@/lib/planRefinement';
import { canDoExercise, MOVEMENT_OF } from '@/lib/trainingPlan';

const make = (extra: object = {}) =>
  buildUserDocumentFromOnboarding('u', 'Sam', '', {
    primaryGoal: 'body_recomp', trainingPlace: 'home', equipmentList: ['dumbbells', 'flat_bench'],
    athleticSport: 'soccer', jointConsiderations: ['knees'], weeklyLiftingDays: 3, dietaryPattern: 'omnivore', ...extra,
  });
const doc = make();
const swaps = allowedSwaps(doc);
const day = doc.activePlan.splitDays[0];
const from = day.targetExerciseIds.find((id) => swaps[day.id][id].length > 0)!;
const to = swaps[day.id][from][0];
const good = { day: day.id, from, to, why: 'Better for sprinting.' };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

vi.mock('@/lib/signedInUser', () => ({
  signedInUser: () => ({ getIdToken: async () => 'test-token' }),
}));

describe('the AI can only make checked changes', () => {
  it('offers swaps that do the same job, fit the gear and spare the knees', () => {
    for (const [id, options] of Object.values(swaps).flatMap((d) => Object.entries(d))) {
      for (const option of options) {
        expect(MOVEMENT_OF[option]).toBe(MOVEMENT_OF[id]);
        expect(canDoExercise(EXERCISE_BY_ID[option], doc.gymProfiles[0].equipment)).toBe(true);
        expect(option).not.toBe('bulgarian_split_squat');
        if (!EXERCISE_BY_ID[id].equipment.includes('bodyweight')) {
          expect(EXERCISE_BY_ID[option].equipment).not.toContain('bodyweight');
        }
      }
    }
  });

  it('makes an allowed swap, with its own sets and a reason', () => {
    const { doc: next, changes } = applyRefinement(doc, { changes: [good] });
    const changed = next.activePlan.splitDays[0];
    expect(changed.targetExerciseIds).toContain(to);
    expect(changed.targetExerciseIds).not.toContain(from);
    expect(changed.targetExerciseIds).toHaveLength(day.targetExerciseIds.length);
    expect(Object.keys(changed.targets!).sort()).toEqual([...changed.targetExerciseIds].sort());
    expect(next.activePlan.trainingReasons).toContainEqual(changes[0]);
    expect(next.macroTargets).toEqual(doc.macroTargets);
    expect(day.targetExerciseIds).toContain(from);
  });

  it('drops everything else', () => {
    const bad = [
      { ...good, to: 'barbell_back_squat' }, { ...good, to: 'made_up' }, { ...good, day: 'nope' },
      { ...good, from: 'leg_press' }, { ...good, why: '' }, null, 'x', { day: 4 },
    ];
    expect(applyRefinement(doc, { changes: bad }).changes).toEqual([]);
    expect(applyRefinement(doc, { changes: [good, { ...good, from: to, to: from }] }).changes).toHaveLength(1);
    for (const junk of [null, 'text', [], { changes: 'x', tips: 3 }]) {
      expect(applyRefinement(doc, junk).doc.activePlan.splitDays).toEqual(doc.activePlan.splitDays);
    }
  });

  it('keeps out tips with other calorie numbers, food they avoid, or dieting for a teenager', () => {
    const tips = (d: typeof doc, detail: string) => applyRefinement(d, { tips: [{ title: 'Tip', detail }] }).tips;
    expect(tips(doc, 'Eat a banana before practice.')).toHaveLength(1);
    expect(tips(doc, 'Aim for 1,200 calories today.')).toEqual([]);
    expect(tips(make({ dietaryPattern: 'vegetarian_dairy' }), 'Add grilled chicken after training.')).toEqual([]);
    expect(tips(make({ allergies: ['peanuts'] }), 'Keep peanut butter in your bag.')).toEqual([]);
    const year = new Date().getFullYear();
    expect(tips(make({ birthDate: `${year - 15}-01-01` }), 'Try fasting on rest days.')).toEqual([]);
    expect(tips(doc, 'a '.repeat(400))[0].detail.length).toBeLessThanOrEqual(220);
  });

  it('forgets the tips when the answers change', () => {
    const { doc: next } = applyRefinement(doc, { tips: [{ title: 'Tip', detail: 'Eat a banana.' }] });
    expect(rebuildTrainingWeek(next, trainingAnswersFromDoc(next)).activePlan.coachTips).toBeUndefined();
  });
});

describe('asking the AI', () => {
  const load = async (reply: () => Promise<Response>) => {
    vi.resetModules();
    const fetchMock = vi.fn((..._args: unknown[]) => reply());
    vi.stubGlobal('fetch', fetchMock);
    return { ai: await import('@/services/aiService'), fetchMock };
  };
  const answer = (value: unknown) => async () =>
    new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] }), { status: 200 });

  it('sends the answers to the intelligence channel, and asks once for the same plan', async () => {
    const { ai, fetchMock } = await load(answer({ changes: [good], tips: [] }));
    const { refinement } = await ai.refinePlanWithAi(doc);
    expect(refinement?.changes).toHaveLength(1);
    const sent = JSON.stringify(fetchMock.mock.calls[0]);
    expect(JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body)).channel).toBe('intelligence');
    expect(sent).toContain('Soccer');
    await ai.refinePlanWithAi(doc);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('writes a new day summary when the setup answers change, and only then', async () => {
    const { ai, fetchMock } = await load(answer({ headline: 'Good start', insight: 'You ate well.', focusAction: 'Drink water.' }));
    const saved = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => void saved.set(k, v),
    });
    const ask = (person: string) => ai.generateDailyBriefing({ uid: 'u', dateKey: '2026-12-22', telemetrySummary: 'x', person });
    await ask('Sport: Soccer');
    await ask('Sport: Soccer');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await ask('Sport: Tennis');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('leaves the plan alone when the answer is unusable', async () => {
    const { ai } = await load(answer('nothing useful'));
    expect((await ai.refinePlanWithAi(doc)).refinement).toBeNull();
  });

  it('keeps a custom AI week to the gear, sore joints and free days', async () => {
    const match = make({ athleticSeasonPhase: 'in_season', sportGameDays: ['6'] });
    const { ai } = await load(
      answer({
        splitName: 'Mine', rationale: 'Because.',
        days: [1, 2, 3].map((n) => ({ name: `Day ${n}`, focus: 'All', exerciseIds: ['leg_press', 'bulgarian_split_squat', 'db_bent_row'] })),
      })
    );
    const res = await ai.generateDynamicSplitPlan({
      goal: 'body_recomp', daysPerWeek: 3, sessionMinutes: 45, focusMuscles: [], injuryNotes: '',
      gymEquipment: match.gymProfiles[0].equipment, availableExercises: EXERCISE_LIBRARY, userDoc: match,
    });
    expect(res.usedGemini).toBe(true);
    expect(res.splitDays).toHaveLength(3);
    for (const d of res.splitDays) {
      expect(d.dayOfWeek).not.toBe(6);
      expect(d.targetExerciseIds.length).toBeGreaterThanOrEqual(3);
      for (const id of d.targetExerciseIds) {
        expect(canDoExercise(EXERCISE_BY_ID[id], match.gymProfiles[0].equipment)).toBe(true);
        expect(id).not.toBe('bulgarian_split_squat');
        expect(d.targets![id]).toBeDefined();
      }
    }
  });
});
