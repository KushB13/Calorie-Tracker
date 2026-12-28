// ============================================================================
// HABIT ENGINE — derives Dashboard habit heatmaps (Weigh-In, Food Logging,
// Training) from data the user has already logged. No new data model.
// ============================================================================

import type { BiometricEntry, DailyLog, WorkoutSession } from '@/types';
import { getLocalDateWindow } from '@/utils/date';

export const HABIT_HEATMAP_DAYS = 30;
export const HABIT_WEEK_DAYS = 7;

/** Weigh-ins to aim for in a week, from the setup answer. */
export function weighInGoal(frequency: unknown): number {
  if (frequency === 'weekly') return 1;
  if (frequency === '3_to_4') return 3;
  return HABIT_WEEK_DAYS;
}

export interface HabitDay {
  /** Part of a goal, from 0 to 1 */
  share?: number;
  date: string; // Local YYYY-MM-DD
  done: boolean;
}

export interface HabitSummary {
  /** Oldest → newest, always `HABIT_HEATMAP_DAYS` long, ending at the given day. */
  days: HabitDay[];
  /** Days done in the last `HABIT_WEEK_DAYS` days (including the end day). */
  weekCount: number;
}

export interface HabitSources {
  dailyLogs: Record<string, DailyLog>;
  biometrics: Record<string, BiometricEntry>;
  workouts: Record<string, WorkoutSession>;
}

/** A day counts as weighed-in when it has a scale weight. */
export function hasWeighIn(entry: BiometricEntry | undefined): boolean {
  return typeof entry?.scaleWeightKg === 'number' && entry.scaleWeightKg > 0;
}

/** A day counts as logged when it has any food, quick-add or a day estimate. */
export function hasFoodLogged(log: DailyLog | undefined): boolean {
  if (!log) return false;
  return (
    (log.meals?.length ?? 0) > 0 ||
    (log.quickAdds?.length ?? 0) > 0 ||
    (log.dayQuickEstimateKcal ?? 0) > 0
  );
}

/** Dates with a saved workout session or a logged cardio session. */
export function getTrainingDates(
  workouts: Record<string, WorkoutSession>,
  dailyLogs: Record<string, DailyLog>
): Set<string> {
  const dates = new Set<string>();
  for (const w of Object.values(workouts)) dates.add(w.date);
  for (const log of Object.values(dailyLogs)) {
    if ((log.cardioSessions?.length ?? 0) > 0) dates.add(log.date);
  }
  return dates;
}

function summarize(endDateKey: string, isDone: (date: string) => boolean): HabitSummary {
  const days = getLocalDateWindow(endDateKey, HABIT_HEATMAP_DAYS).map((date) => ({
    date,
    done: isDone(date),
  }));
  const weekCount = days.slice(-HABIT_WEEK_DAYS).filter((d) => d.done).length;
  return { days, weekCount };
}

export function computeHabitSummaries(
  sources: HabitSources,
  endDateKey: string
): { weighIn: HabitSummary; foodLogging: HabitSummary; training: HabitSummary } {
  const trainingDates = getTrainingDates(sources.workouts, sources.dailyLogs);
  return {
    weighIn: summarize(endDateKey, (d) => hasWeighIn(sources.biometrics[d])),
    foodLogging: summarize(endDateKey, (d) => hasFoodLogged(sources.dailyLogs[d])),
    training: summarize(endDateKey, (d) => trainingDates.has(d)),
  };
}
