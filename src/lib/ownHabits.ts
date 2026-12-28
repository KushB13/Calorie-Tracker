import type { Habit, HabitGoal, HabitPast, HabitRepeat } from '@/types';
import { addDaysToLocalKey, getDayOfWeekIndex, getMondayWeekKeys, toLocalDateKey } from '@/utils/date';

/** Everything about habits people make themselves: what is planned, what is done, and streaks. */

/** Weekdays as `Date.getDay()` numbers, in the order shown: Monday first */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** How much fits, in the form and for Coach */
export const NAME_LIMIT = 40;
export const UNIT_LIMIT = 16;
export const CATEGORY_LIMIT = 20;
export const MOST_REMINDERS = 6;
export const MOST_AMOUNT = 99999;
export const MOST_TIMES = { week: 7, month: 28 };

type Aim = Pick<HabitPast, 'repeat' | 'goal'>;

/** What the habit aimed for on a day. Changing a habit leaves the days before the change alone. */
export const aimOn = (habit: Habit, dateKey: string): Aim => habit.past?.find((p) => dateKey < p.until) ?? habit;

/** Adding 0.1 again and again must still reach 1 */
export const tidyAmount = (n: number): number => Math.round(n * 100) / 100;

export const amountOn = (habit: Habit, dateKey: string): number => tidyAmount(habit.done[dateKey] ?? 0);

/** How much of the day's goal is reached, from 0 to 1. Without a goal it is done or not. */
export function shareOn(habit: Habit, dateKey: string): number {
  const amount = amountOn(habit, dateKey);
  const { goal } = aimOn(habit, dateKey);
  return goal ? Math.min(1, amount / goal.target) : amount > 0 ? 1 : 0;
}

/** Part of a goal is not done */
export const isDone = (habit: Habit, dateKey: string): boolean => shareOn(habit, dateKey) >= 1;

/** "3 of 8 glasses" */
export const amountText = (amount: number, goal: HabitGoal): string => `${amount} of ${goal.target} ${goal.unit}`;

/** "1" for times, else "5 minutes" */
export const addStep = (goal: HabitGoal): string =>
  goal.step === 1 ? '1' : `${goal.step} ${goal.unit}`;

const sameGoal = (a?: HabitGoal, b?: HabitGoal) => a?.target === b?.target && a?.unit === b?.unit;
const sameAim = (a: Aim, b: Aim) =>
  sameGoal(a.goal, b.goal) && repeatLabel(a.repeat) === repeatLabel(b.repeat);

/** A changed habit, with what it aimed for until today kept for the days before. */
export function keepPast(before: Habit, after: Habit, todayKey: string): Habit {
  if (sameAim(before, after)) return after;
  const past = before.past ?? [];
  const last = past.at(-1);
  // Changed again on the same day: what it was in between never counted for a day
  // (or further west, where it is still the day before)
  if (last && last.until >= todayKey) return { ...after, past: sameAim(last, after) ? past.slice(0, -1) : past };
  const isNew =
    toLocalDateKey(new Date(before.createdAt)) >= todayKey && !Object.keys(before.done).some((d) => d < todayKey);
  if (isNew) return after;
  const { repeat, goal } = before;
  return { ...after, past: [...past, { until: todayKey, repeat, ...(goal && { goal }) }] };
}

/**
 * Today's amount after a change. Minutes can't become pages, and part of a goal is not done, so
 * when what is counted changes, a day that was done stays done and any other starts again.
 */
export function amountAfterChange(before: Habit, after: Habit, todayKey: string): number {
  if (before.goal?.unit === after.goal?.unit) return amountOn(before, todayKey);
  return isDone(before, todayKey) ? (after.goal?.target ?? 1) : 0;
}

export const isArchived = (habit: Habit): boolean => {
  const last = habit.pauses?.at(-1);
  return last !== undefined && last.to === undefined;
};

/** Puts a habit away, or brings it back. Everything it holds stays. */
export function withArchived(habit: Habit, archived: boolean, todayKey: string): Habit {
  if (archived === isArchived(habit)) return habit;
  const pauses = habit.pauses ?? [];
  if (archived) return { ...habit, pauses: [...pauses, { from: todayKey }] };
  const { from } = pauses[pauses.length - 1];
  const before = pauses.slice(0, -1);
  return { ...habit, pauses: from < todayKey ? [...before, { from, to: todayKey }] : before };
}

/** The habits in use, in their own order */
export const activeHabits = (habits: Record<string, Habit>): Habit[] => inOrder(habits).filter((h) => !isArchived(h));

/** A habit nobody has done yet, after the ones in use */
export function newHabit(
  start: Pick<Habit, 'name' | 'icon' | 'color' | 'repeat' | 'goal' | 'reminders' | 'category'>,
  habits: Record<string, Habit>
): Habit {
  const now = Date.now();
  const last = activeHabits(habits).at(-1);
  return {
    ...start,
    id: `habit_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    order: last ? last.order + 1 : 0,
    createdAt: now,
    done: {},
  };
}

export const READY_CATEGORIES = ['Health', 'Mind', 'Home', 'Work'];

/** The categories these habits have: the ready ones first, then their own by name */
export function categoriesOf(list: Habit[]): string[] {
  const used = new Set(list.flatMap((h) => h.category ?? []));
  const own = [...used].filter((c) => !READY_CATEGORIES.includes(c)).sort((a, b) => a.localeCompare(b));
  return [...READY_CATEGORIES.filter((c) => used.has(c)), ...own];
}

/** "work " is Work, so one word never makes two categories */
export function tidyCategory(typed: string, known: string[]): string | undefined {
  const name = typed.trim().replace(/\s+/g, ' ');
  if (!name) return undefined;
  return [...READY_CATEGORIES, ...known].find((c) => c.toLowerCase() === name.toLowerCase()) ?? name;
}

export const inOrder = (habits: Record<string, Habit>): Habit[] =>
  Object.values(habits).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);

/** Whether missing this day would break the streak. With "times a week", no single day would. */
export function isPlanned(repeat: HabitRepeat, dateKey: string): boolean {
  if (repeat.kind === 'daily') return true;
  return repeat.kind === 'weekdays' && repeat.days.includes(getDayOfWeekIndex(dateKey));
}

/** Whether it was archived on any day from `start` up to but not on `end` */
const pausedBetween = (habit: Habit, start: string, end: string): boolean =>
  habit.pauses?.some((p) => p.from < end && (p.to === undefined || p.to > start)) ?? false;

/** A day nothing was asked: a day off, or one while it was archived. Shown quieter. */
export function isRestDay(habit: Habit, dateKey: string): boolean {
  const { repeat } = aimOn(habit, dateKey);
  return (
    (repeat.kind === 'weekdays' && !isPlanned(repeat, dateKey)) ||
    pausedBetween(habit, dateKey, addDaysToLocalKey(dateKey, 1))
  );
}

export function repeatLabel(repeat: HabitRepeat): string {
  if (repeat.kind === 'daily') return 'Every day';
  if (repeat.kind === 'weekdays') {
    return WEEKDAYS.filter((d) => repeat.days.includes(d)).map((d) => WEEKDAY_NAMES[d]).join(', ');
  }
  const times = repeat.times === 1 ? 'Once' : repeat.times === 2 ? 'Twice' : `${repeat.times} times`;
  return `${times} a ${repeat.per}`;
}

/**
 * The reminder that is still waiting, or null. With a goal and several times, each asks for its
 * share: of 8 glasses and four times, the first is settled by 2.
 */
export function dueSince(habit: Habit, todayKey: string, now: string): string | null {
  const { repeat, reminders = [] } = habit;
  const asked =
    repeat.kind === 'times' ? doneInPeriod(habit, repeat.per, todayKey) < repeat.times : isPlanned(repeat, todayKey);
  if (!asked || isArchived(habit)) return null;
  const share = shareOn(habit, todayKey);
  if (share >= 1) return null;
  const waiting = reminders[Math.floor(share * reminders.length + 1e-9)];
  return waiting !== undefined && waiting <= now ? waiting : null;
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

/** How many days are done in each week or month, by its first day */
function countBy(per: 'week' | 'month', days: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const day of days) {
    const start = startOf(per, day);
    counts.set(start, (counts.get(start) ?? 0) + 1);
  }
  return counts;
}

/**
 * Streaks follow the goal. With planned days they count days done with no planned day missed, so a
 * rest day never breaks one. With "times a week" they count weeks in a row that reached the goal.
 * Today, this week and this month only count against someone once they are over.
 *
 * Every day is held to what the habit aimed for then. After a change from days to weeks, a week
 * from before counts if something was done and nothing planned was missed, and the other way round.
 *
 * Nothing is asked of a habit while it is archived, so a streak carries on when it comes back.
 */
export function computeStreak(habit: Habit, todayKey: string): HabitStreak {
  const { repeat } = habit;
  const unit = repeat.kind === 'times' ? repeat.per : 'day';
  const days = Object.keys(habit.done).filter((d) => d <= todayKey && isDone(habit, d)).sort();
  let current = 0;
  let best = 0;
  const step = (kept: boolean, breaks: boolean) => {
    if (kept) best = Math.max(best, ++current);
    if (breaks) current = 0;
  };
  if (days.length === 0) return { current, best, unit };

  const done = new Set(days);
  const counts = { week: countBy('week', days), month: countBy('month', days) };
  const paused = (start: string, end: string) => pausedBetween(habit, start, end);
  /** A planned day that wasn't done, or the last day of a week or month that fell short */
  const missed = (day: string): boolean => {
    const aim = aimOn(habit, day).repeat;
    const tomorrow = addDaysToLocalKey(day, 1);
    if (aim.kind !== 'times') return isPlanned(aim, day) && !done.has(day) && !paused(day, tomorrow);
    const start = startOf(aim.per, day);
    return (
      tomorrow === nextStart(aim.per, start) &&
      (counts[aim.per].get(start) ?? 0) < aim.times &&
      !paused(start, tomorrow)
    );
  };

  if (repeat.kind === 'times') {
    const { per } = repeat;
    const now = startOf(per, todayKey);
    for (let at = startOf(per, days[0]); at <= now; at = nextStart(per, at)) {
      const next = nextStart(per, at);
      const aim = aimOn(habit, at === now ? todayKey : addDaysToLocalKey(next, -1)).repeat;
      const count = counts[per].get(at) ?? 0;
      let kept: boolean;
      // After a change midweek the whole week counts: those days were done in it, and a goal set on
      // Saturday could not be reached otherwise
      if (aim.kind === 'times' && aim.per === per) kept = count >= aim.times;
      else {
        kept = count > 0;
        // Nothing was asked before the first day done
        for (let day = at < days[0] ? days[0] : at; kept && day < next; day = addDaysToLocalKey(day, 1)) {
          if (missed(day)) kept = false;
        }
      }
      step(kept, !kept && at < now && !paused(at, next));
    }
  } else {
    for (let at = days[0]; at <= todayKey; at = addDaysToLocalKey(at, 1)) {
      step(done.has(at), at < todayKey && missed(at));
    }
  }
  return { current, best, unit };
}

/** "1 day", "5 weeks" */
export const countText = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

/** "12 days in a row", or how to begin. Never blame: a lost streak is only a new start. */
export function streakText({ current, unit }: HabitStreak): string {
  return current > 0 ? `${countText(current, unit)} in a row` : 'Ready when you are';
}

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
