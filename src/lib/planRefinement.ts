import { EXERCISE_BY_ID } from '@/data/exercises';
import { violatesLactoVegetarianConstraint } from '@/data/starterFoods';
import { clashesWithAllergies } from '@/lib/allergens';
import { trainingProfileFromDoc } from '@/lib/onboardingEngine';
import { estimateSessionMinutes, swapOptions, targetFor } from '@/lib/trainingPlan';
import type { PlanReason, UserDocument } from '@/types';

export interface PlanRefinement {
  /** The same document with the changes made */
  doc: UserDocument;
  changes: PlanReason[];
  tips: PlanReason[];
}

const MAX_CHANGES = 4;
const MAX_TIPS = 3;

const text = (value: unknown, max: number): string => {
  if (typeof value !== 'string') return '';
  const clean = value.replace(/[*#`]/g, '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
};

const isBodyweight = (id: string) => EXERCISE_BY_ID[id].equipment.includes('bodyweight');

const rows = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter((v): v is Record<string, unknown> => Boolean(v) && typeof v === 'object') : [];

/** Every swap the AI may pick from, worked out by the app: day → exercise → what could take its place. */
export function allowedSwaps(doc: UserDocument): Record<string, Record<string, string[]>> {
  const profile = trainingProfileFromDoc(doc);
  return Object.fromEntries(
    doc.activePlan.splitDays.map((day) => [
      day.id,
      Object.fromEntries(
        day.targetExerciseIds.map((id) => [
          id,
          swapOptions(id, profile)
            // Never trade a weighted lift for an easier bodyweight one
            .filter((o) => !day.targetExerciseIds.includes(o) && (isBodyweight(id) || !isBodyweight(o)))
            .slice(0, 6),
        ])
      ),
    ])
  );
}

/** Advice the app won't pass on: other numbers than the plan's, food they can't eat, dieting for a teenager. */
function isTipSafe(words: string, doc: UserDocument): boolean {
  const { profile } = doc;
  if (/\d[\d,.]*\s*(k?cals?\b|calories|kilojoules|kj\b)/i.test(words)) return false;
  if (profile.strictNoMeatFishEggs && violatesLactoVegetarianConstraint(words)) return false;
  if (clashesWithAllergies([words], profile.allergies)) return false;
  if (profile.age < 18 && /\b(fast(ing|ed)|deficit|los(e|ing) (weight|fat)|supplements?|creatine|caffeine)\b/i.test(words)) {
    return false;
  }
  return true;
}

/**
 * Puts the AI's answer into the plan, one checked piece at a time. A swap counts only if it was offered
 * to the AI, so it always fits their gear and sore joints. Anything else is dropped.
 */
export function applyRefinement(doc: UserDocument, raw: unknown): PlanRefinement {
  const answer = (raw && typeof raw === 'object' ? raw : {}) as { changes?: unknown; tips?: unknown };
  const allowed = allowedSwaps(doc);
  const profile = trainingProfileFromDoc(doc);
  const days = doc.activePlan.splitDays.map((d) => ({
    ...d,
    targetExerciseIds: [...d.targetExerciseIds],
    targets: { ...d.targets },
  }));

  const changes: PlanReason[] = [];
  const touched = new Set<string>();
  for (const change of rows(answer.changes)) {
    if (changes.length >= MAX_CHANGES) break;
    const { day: dayId, from, to } = change as { day?: string; from?: string; to?: string };
    const why = text(change.why, 160);
    const day = days.find((d) => d.id === dayId);
    if (!day || !from || !to || !why || touched.has(`${dayId}:${from}`)) continue;
    if (!allowed[day.id]?.[from]?.includes(to) || day.targetExerciseIds.includes(to)) continue;
    const at = day.targetExerciseIds.indexOf(from);
    if (at === -1) continue;
    touched.add(`${dayId}:${from}`);
    touched.add(`${dayId}:${to}`);
    day.targetExerciseIds[at] = to;
    delete day.targets[from];
    day.targets[to] = targetFor(EXERCISE_BY_ID[to], at, profile);
    day.estimatedMinutes = estimateSessionMinutes(day.targetExerciseIds, day.targets);
    changes.push({ title: `${EXERCISE_BY_ID[to].name} instead of ${EXERCISE_BY_ID[from].name}`, detail: `${day.name}. ${why}` });
  }

  const tips = rows(answer.tips)
    .map((t) => ({ title: text(t.title, 60), detail: text(t.detail, 220) }))
    .filter((t) => t.title && t.detail && isTipSafe(`${t.title}. ${t.detail}`, doc))
    .slice(0, MAX_TIPS);

  return {
    changes,
    tips,
    doc: {
      ...doc,
      activePlan: {
        ...doc.activePlan,
        splitDays: changes.length > 0 ? days : doc.activePlan.splitDays,
        trainingReasons: [...(doc.activePlan.trainingReasons ?? []), ...changes],
        coachTips: tips,
      },
    },
  };
}
