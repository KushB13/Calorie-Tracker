import type { Habit, HabitRepeat } from '@/types';
import { addDaysToLocalKey, getDayOfWeekIndex, getMondayWeekKeys } from '@/utils/date';

/** Everything about habits people make themselves: what is planned, what is done, and streaks. */

/** Weekdays as `Date.getDay()` numbers, in the order shown: Monday first */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const isDone = (habit: Habit, dateKey: string): boolean => (habit.done[dateKey] ?? 0) > 0;

export const inOrder = (habits: Record<string, Habit>): Habit[] =>
  Object.values(habits).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);

/** Whether missing this day would break the streak. With "times a week", no single day would. */
export function isPlanned(repeat: HabitRepeat, dateKey: string): boolean {
  if (repeat.kind === 'daily') return true;
  return repeat.kind === 'weekdays' && repeat.days.includes(getDayOfWeekIndex(dateKey));
}

export function repeatLabel(repeat: HabitRepeat): string {
  if (repeat.kind === 'daily') return 'Every day';
  if (repeat.kind === 'weekdays') {
    return WEEKDAYS.filter((d) => repeat.days.includes(d)).map((d) => WEEKDAY_NAMES[d]).join(', ');
  }
  const times = repeat.times === 1 ? 'Once' : repeat.times === 2 ? 'Twice' : `${repeat.times} times`;
  return `${times} a ${repeat.per}`;
}

export interface HabitStreak {
  current: number;
  best: number;
  unit: 'day' | 'week' | 'month';
}

/** First day of the week (Monday) or month that holds a day */
const startOf = (per: 'week' | 'month', dateKey: string): string =>
  per === 'week' ? getMondayWeekKeys(dateKey)[0] : `${dateKey.slice(0, 7)}-01`;

/** First day of the next week or month. 32 days after the 1st is always in the next month. */
const nextStart = (per: 'week' | 'month', start: string): string =>
  per === 'week' ? addDaysToLocalKey(start, 7) : startOf('month', addDaysToLocalKey(start, 32));

/** How many days are done so far in this week or month. Like streaks, it ignores days after today. */
export function doneInPeriod(habit: Habit, per: 'week' | 'month', todayKey: string): number {
  const start = startOf(per, todayKey);
  return Object.keys(habit.done).filter((d) => d >= start && d <= todayKey && isDone(habit, d)).length;
}

/**
 * Streaks follow the goal. With planned days they count days done with no planned day missed, so a
 * rest day never breaks one. With "times a week" they count weeks in a row that reached the goal.
 * Today, this week and this month only count against someone once they are over.
 */
export function computeStreak(habit: Habit, todayKey: string): HabitStreak {
  const { repeat } = habit;
  const unit = repeat.kind === 'times' ? repeat.per : 'day';
  const days = Object.keys(habit.done).filter((d) => d <= todayKey && isDone(habit, d)).sort();
  let current = 0;
  let best = 0;
  const step = (kept: boolean, breaks: boolean) => {
    if (kept) best = Math.max(best, ++current);
    else if (breaks) current = 0;
  };
  if (days.length === 0) return { current, best, unit };

  if (repeat.kind === 'times') {
    const counts = new Map<string, number>();
    for (const day of days) {
      const start = startOf(repeat.per, day);
      counts.set(start, (counts.get(start) ?? 0) + 1);
    }
    const now = startOf(repeat.per, todayKey);
    for (let at = startOf(repeat.per, days[0]); at <= now; at = nextStart(repeat.per, at)) {
      step((counts.get(at) ?? 0) >= repeat.times, at < now);
    }
  } else {
    const done = new Set(days);
    for (let at = days[0]; at <= todayKey; at = addDaysToLocalKey(at, 1)) {
      step(done.has(at), at < todayKey && isPlanned(repeat, at));
    }
  }
  return { current, best, unit };
}

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

/** "12 days in a row", or how to begin. Never blame: a lost streak is only a new start. */
export function streakText({ current, unit }: HabitStreak): string {
  return current > 0 ? `${count(current, unit)} in a row` : 'Ready when you are';
}

export const bestText = ({ best, unit }: HabitStreak): string => count(best, unit);

/** The last weeks up to today, each from Monday to Sunday, oldest first */
export function gridWeeks(todayKey: string, weeks: number): string[][] {
  const monday = getMondayWeekKeys(todayKey)[0];
  return Array.from({ length: weeks }, (_, i) =>
    getMondayWeekKeys(addDaysToLocalKey(monday, (i - weeks + 1) * 7))
  );
}

/** The days of a month (`YYYY-MM`), with gaps before the 1st so that columns are weekdays */
export function monthDays(month: string): (string | null)[] {
  const first = `${month}-01`;
  const days: (string | null)[] = Array((getDayOfWeekIndex(first) + 6) % 7).fill(null);
  for (let at = first; at.startsWith(month); at = addDaysToLocalKey(at, 1)) days.push(at);
  return days;
}

/** The month before or after (`YYYY-MM`) */
export const shiftMonth = (month: string, by: -1 | 1): string =>
  addDaysToLocalKey(`${month}-01`, by === 1 ? 32 : -1).slice(0, 7);
