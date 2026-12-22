import type { UserDocument } from '@/types';

type Modifiers = UserDocument['expenditureModifiers'];

/** Steps to aim for. Plans from before the walking question aim for the usual number. */
export function getStepGoal(m: Modifiers): number {
  return m.stepGoal ?? (m.baselineSteps || 8000);
}

/** A goal someone sets by hand is also what the calorie estimate counts as normal. */
export function setStepGoal(m: Modifiers, steps: number): void {
  m.baselineSteps = steps;
  m.stepGoal = steps;
}
