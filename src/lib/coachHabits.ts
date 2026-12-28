import { HABIT_ICONS, HABIT_IDEAS, type HabitIdea } from '@/components/habits/habitLook';
import { HABIT_COLORS } from '@/lib/habitColors';
import type { OmniChangeDiff } from '@/lib/omniCoachEngine';
import {
  CATEGORY_LIMIT, MOST_AMOUNT, MOST_REMINDERS, MOST_TIMES, NAME_LIMIT, UNIT_LIMIT, activeHabits, aimOn, amountOn,
  amountText, computeStreak, countText, doneInPeriod, inOrder, isArchived, isDone, isPlanned, newHabit, repeatLabel,
  tidyAmount, tidyCategory,
} from '@/lib/ownHabits';
import { deleteOwnHabit } from '@/lib/undo';
import { useAppStore } from '@/store/useAppStore';
import type { Habit, HabitGoal, HabitRepeat } from '@/types';
import { addDaysToLocalKey, formatClock, formatShortDate, toLocalDateKey } from '@/utils/date';

/**
 * What Coach can do with habits. Nothing here trusts what the AI sends: every value is checked, an
 * unclear name becomes a question, and deleting always waits for a tap.
 */

interface CoachHabitFields {
  icon?: string;
  color?: string;
  category?: string | null;
  repeat?: HabitRepeat;
  goal?: { target: number; unit: string; step?: number } | null;
  reminders?: string[] | null;
}

export type CoachHabitAction =
  | ({ type: 'create_habit'; name: string } & CoachHabitFields)
  | ({ type: 'update_habit'; habit: string; newName?: string } & CoachHabitFields)
  | { type: 'mark_habit'; habit: string; date?: string; done?: boolean; amount?: number; add?: number }
  | { type: 'archive_habit'; habit: string; archived?: boolean }
  | { type: 'delete_habit'; habit: string }
  | { type: 'suggest_habits'; habits?: ({ name: string } & CoachHabitFields)[] };

/** One habit before and after a change. No `before`: Coach made it. No `after`: it was deleted. */
export interface HabitUndo {
  before?: Habit;
  after?: Habit;
}

/** An answer to a question of Coach's. Without an action it changes nothing. */
export interface HabitChoice {
  label: string;
  action?: CoachHabitAction;
  /** Only the button that says Delete can delete */
  deletes?: boolean;
  /** Answers to the same question go away together */
  group: string;
}

export interface HabitOutcome {
  diffs: OmniChangeDiff[];
  undo: HabitUndo[];
  /** What didn't happen, or what Coach needs to know. It takes the place of the AI's reply. */
  say: string[];
  choices: HabitChoice[];
  ideas: HabitIdea[];
}

export const noHabitOutcome = (): HabitOutcome => ({ diffs: [], undo: [], say: [], choices: [], ideas: [] });

const HABIT_ACTIONS = ['create_habit', 'update_habit', 'mark_habit', 'archive_habit', 'delete_habit', 'suggest_habits'];
export const isHabitAction = (action: { type: string }): action is CoachHabitAction => HABIT_ACTIONS.includes(action.type);

const tidy = (value: unknown): string => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');
const lower = (value: string): string => tidy(value).normalize('NFKC').toLowerCase();
/** Any alphabet, so names that aren't in English are found too */
const wordsOf = (value: string): string[] => lower(value).match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const sameName = (a: string, b: string): boolean =>
  lower(a) === lower(b) || (wordsOf(a).length > 0 && wordsOf(a).join(' ') === wordsOf(b).join(' '));

// -------------------------------------------------------------------------------------------------
// Checking what the AI sends
// -------------------------------------------------------------------------------------------------

const whole = (value: unknown, most: number): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(most, Math.max(1, Math.round(value))) : null;

function cleanRepeat(raw: unknown): HabitRepeat | null {
  const r = (raw ?? {}) as { kind?: unknown; days?: unknown; times?: unknown; per?: unknown };
  if (r.kind === 'daily') return { kind: 'daily' };
  if (r.kind === 'weekdays' && Array.isArray(r.days)) {
    const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => (r.days as unknown[]).includes(d));
    if (days.length === 7) return { kind: 'daily' };
    return days.length ? { kind: 'weekdays', days } : null;
  }
  if (r.kind === 'times' && (r.per === 'week' || r.per === 'month')) {
    const times = whole(r.times, MOST_TIMES[r.per]);
    return times ? { kind: 'times', times, per: r.per } : null;
  }
  return null;
}

const STEPS = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];

function cleanGoal(raw: unknown, before?: HabitGoal): HabitGoal | null {
  const g = (raw ?? {}) as { target?: unknown; unit?: unknown; step?: unknown };
  if (typeof g.target !== 'number' || !Number.isFinite(g.target) || g.target <= 0) return null;
  const target = tidyAmount(Math.min(MOST_AMOUNT, Math.max(0.5, g.target)));
  const unit = tidy(g.unit).slice(0, UNIT_LIMIT).trim() || before?.unit || 'times';
  const kept = before?.unit === unit ? before.step : undefined;
  const asked = typeof g.step === 'number' && g.step > 0 ? tidyAmount(g.step) : kept;
  // About four taps for a day, or one at a time for a small number
  const step = asked && asked <= target ? asked : Math.min(target, STEPS.filter((s) => s <= target / 4).at(-1) ?? 1);
  return { target, unit, step };
}

function cleanReminders(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const times = raw.flatMap((t) => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(tidy(t));
    return match && Number(match[1]) < 24 && Number(match[2]) < 60 ? [`${match[1].padStart(2, '0')}:${match[2]}`] : [];
  });
  return times.length ? [...new Set(times)].sort().slice(0, MOST_REMINDERS) : undefined;
}

/** The color fewest habits have, so a new one is easy to tell apart */
function freshColor(used: string[]): string {
  const count = (color: string) => used.filter((c) => c === color).length;
  return Object.keys(HABIT_COLORS).reduce((best, color) => (count(color) < count(best) ? color : best));
}

/** What was asked for on top of what the habit is. `null` takes something away; nonsense changes nothing. */
function withFields(start: HabitIdea, raw: CoachHabitFields, habits: Habit[]): HabitIdea {
  const own = habits.flatMap((h) => h.category ?? []);
  return {
    name: start.name,
    icon: typeof raw.icon === 'string' && Object.hasOwn(HABIT_ICONS, raw.icon) ? raw.icon : start.icon,
    color: typeof raw.color === 'string' && Object.hasOwn(HABIT_COLORS, raw.color) ? raw.color : start.color,
    repeat: cleanRepeat(raw.repeat) ?? start.repeat,
    goal: raw.goal === null ? undefined : (cleanGoal(raw.goal, start.goal) ?? start.goal),
    reminders:
      raw.reminders === null || (Array.isArray(raw.reminders) && raw.reminders.length === 0)
        ? undefined
        : (cleanReminders(raw.reminders) ?? start.reminders),
    category:
      raw.category === null
        ? undefined
        : (tidyCategory(tidy(raw.category).slice(0, CATEGORY_LIMIT), own) ?? start.category),
  };
}

function toIdea(raw: { name?: unknown } & CoachHabitFields, habits: Habit[], colors: string[]): HabitIdea | null {
  const name = tidy(raw?.name).slice(0, NAME_LIMIT).trim();
  if (!name) return null;
  return withFields({ name, icon: 'star', color: freshColor(colors), repeat: { kind: 'daily' } }, raw, habits);
}

/** Today, yesterday or a real date. Null for anything else. */
function cleanDate(raw: unknown, today: string): string | null {
  const value = lower(typeof raw === 'string' ? raw : 'today');
  if (!value || value === 'today') return today;
  if (value === 'yesterday') return addDaysToLocalKey(today, -1);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && addDaysToLocalKey(value, 0) === value ? value : null;
}

// -------------------------------------------------------------------------------------------------
// Finding the habit that was meant
// -------------------------------------------------------------------------------------------------

type Found = { habit: Habit } | { unsure: Habit[] };

/**
 * One clear match, or the ones it could be. The whole name wins, then a name that holds every word
 * ("walk" for "Go for a walk"). Anything weaker is never acted on without asking.
 */
function findHabit(query: string, habits: Habit[], wantArchived: boolean): Found {
  const byId = habits.find((h) => h.id === query);
  if (byId) return { habit: byId };
  const pools = [habits.filter((h) => isArchived(h) === wantArchived), habits.filter((h) => isArchived(h) !== wantArchived)];
  const asked = wordsOf(query);
  const holds = (h: Habit) => asked.length > 0 && asked.every((w) => wordsOf(h.name).includes(w));
  for (const fits of [(h: Habit) => sameName(h.name, query), holds]) {
    for (const pool of pools) {
      const hits = pool.filter(fits);
      if (hits.length === 1) return { habit: hits[0] };
      if (hits.length > 1) return { unsure: hits };
    }
  }
  const alike = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));
  const long = asked.filter((w) => w.length > 2 && !['the', 'and', 'for', 'habit'].includes(w));
  return { unsure: habits.filter((h) => wordsOf(h.name).some((w) => long.some((l) => alike(w, l)))) };
}

/** The one habit a name clearly means, for when there is no AI to ask */
function clearHabit(query: string, habits: Habit[]): Habit | null {
  const found = findHabit(query, habits, false);
  return 'habit' in found ? found.habit : null;
}

// -------------------------------------------------------------------------------------------------
// Doing it
// -------------------------------------------------------------------------------------------------

export const habitSummary = ({ repeat, goal }: Pick<Habit, 'repeat' | 'goal'>): string =>
  `${repeatLabel(repeat)}${goal ? `, ${goal.target} ${goal.unit}` : ''}`;

const amountLabel = (habit: Habit, day: string): string => {
  const { goal } = aimOn(habit, day);
  return goal ? amountText(amountOn(habit, day), goal) : isDone(habit, day) ? 'Done' : 'Not done';
};

const timesLabel = (times?: string[]): string => (times?.length ? times.map(formatClock).join(', ') : 'None');

function describeChange(before: Habit, after: Habit): OmniChangeDiff[] {
  const rows: [string, string, string][] = [
    ['Name', before.name, after.name],
    ['How often', repeatLabel(before.repeat), repeatLabel(after.repeat)],
    ['Goal for a day', before.goal ? `${before.goal.target} ${before.goal.unit}` : 'Just done', after.goal ? `${after.goal.target} ${after.goal.unit}` : 'Just done'],
    ['One tap adds', before.goal && after.goal ? String(before.goal.step) : '', before.goal && after.goal ? String(after.goal.step) : ''],
    ['Reminders', timesLabel(before.reminders), timesLabel(after.reminders)],
    ['Category', before.category ?? 'None', after.category ?? 'None'],
    ['Icon', HABIT_ICONS[before.icon]?.label ?? 'Star', HABIT_ICONS[after.icon]?.label ?? 'Star'],
    ['Color', HABIT_COLORS[before.color] ?? 'Green', HABIT_COLORS[after.color] ?? 'Green'],
  ];
  return rows.filter(([, a, b]) => a !== b).map(([what, a, b]) => ({ label: `${after.name}: ${what.toLowerCase()}`, before: a, after: b }));
}

/**
 * Does one thing with habits and adds what came of it to `out`. `tapped` is only for a button the
 * person pressed: without it, deleting asks first.
 */
export function runHabitAction(action: CoachHabitAction, out: HabitOutcome, tapped = false): void {
  const store = useAppStore.getState();
  const all = inOrder(store.habits);
  const today = toLocalDateKey();
  const group = `${out.choices.length}_${Math.random().toString(36).slice(2, 8)}`;
  const read = (id: string) => useAppStore.getState().habits[id];
  const change = (id: string, act: () => void, describe: (before: Habit, after: Habit) => OmniChangeDiff[]) => {
    const before = read(id);
    act();
    const after = read(id);
    const diffs = describe(before, after);
    if (diffs.length === 0) return false;
    out.undo.push({ before, after });
    out.diffs.push(...diffs);
    return true;
  };
  const offerBack = (habit: Habit, text: string) => {
    out.say.push(text);
    out.choices.push({ label: `Bring back ${habit.name}`, action: { type: 'archive_habit', habit: habit.id, archived: false }, group });
  };
  /** False, with the reason said, when a habit has that name already */
  const isFree = (name: string, butNot?: string): boolean => {
    const taken = all.filter((h) => h.id !== butNot && sameName(h.name, name));
    const inUse = taken.find((h) => !isArchived(h));
    if (inUse) out.say.push(`You already have ${inUse.name}.`);
    else if (taken[0]) offerBack(taken[0], `${taken[0].name} is in your archive, with its history.`);
    return taken.length === 0;
  };

  if (action.type === 'suggest_habits') {
    const ideas: HabitIdea[] = [];
    for (const raw of Array.isArray(action.habits) ? action.habits : []) {
      const idea = toIdea(raw, all, [...all, ...ideas].map((h) => h.color));
      if (idea && ![...all, ...ideas].some((h) => sameName(h.name, idea.name))) ideas.push(idea);
    }
    if (ideas.length === 0) ideas.push(...HABIT_IDEAS.filter((i) => !all.some((h) => sameName(h.name, i.name))));
    out.ideas.push(...ideas.slice(0, 5));
    if (ideas.length === 0) out.say.push('You already have every habit I would suggest.');
    return;
  }

  if (action.type === 'create_habit') {
    const idea = toIdea(action, all, all.map((h) => h.color));
    if (!idea) {
      out.say.push('What should the new habit be called?');
      return;
    }
    if (!isFree(idea.name)) return;
    const habit = newHabit(idea, store.habits);
    store.saveHabit(habit);
    out.undo.push({ after: read(habit.id) });
    out.diffs.push({ label: `New habit: ${habit.name}`, before: '', after: habitSummary(habit) });
    if (habit.reminders) out.diffs.push({ label: `${habit.name}: reminders in the app`, before: '', after: timesLabel(habit.reminders) });
    return;
  }

  const query = tidy(action.habit);
  const found = findHabit(query, all, action.type === 'archive_habit' && action.archived === false);
  if ('unsure' in found) {
    const names = found.unsure.slice(0, 6);
    if (names.length === 0) {
      out.say.push(query ? `I couldn't find a habit called ${query}.` : 'Which habit do you mean?');
      return;
    }
    out.say.push(names.length === 1 ? `Do you mean ${names[0].name}?` : `Which habit do you mean by ${query}?`);
    for (const h of names) {
      const twice = names.some((other) => other !== h && sameName(other.name, h.name));
      out.choices.push({
        label: `${h.name}${twice ? ` (${habitSummary(h)})` : ''}${isArchived(h) ? ' (archived)' : ''}`,
        action: { ...action, habit: h.id },
        group,
      });
    }
    return;
  }

  const { habit } = found;
  switch (action.type) {
    case 'mark_habit': {
      const day = cleanDate(action.date, today);
      if (!day) {
        out.say.push(`Which day do you mean for ${habit.name}?`);
        return;
      }
      if (day > today) {
        out.say.push(`${formatShortDate(day)} isn't here yet, so I left ${habit.name} as it is.`);
        return;
      }
      if (isArchived(habit)) {
        offerBack(habit, `${habit.name} is archived.`);
        return;
      }
      const { goal } = aimOn(habit, day);
      const now = amountOn(habit, day);
      const number = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
      let amount: number;
      if (number(action.add)) amount = goal ? now + action.add : action.add > 0 ? 1 : 0;
      else if (number(action.amount)) amount = goal ? action.amount : action.amount > 0 ? 1 : 0;
      else if (action.done === false) amount = 0;
      else amount = isDone(habit, day) ? now : (goal?.target ?? 1);
      amount = tidyAmount(Math.min(MOST_AMOUNT, Math.max(0, amount)));
      // Adding goes through the same door as a tap, so what two devices add counts twice
      const adds = goal && number(action.add) && action.add > 0 && amount === tidyAmount(now + action.add);
      const save = () =>
        adds ? store.addToHabitDay(habit.id, day, action.add!) : store.setHabitAmount(habit.id, day, amount);
      const when = day === today ? 'today' : formatShortDate(day);
      const did = change(habit.id, save, (before, after) =>
        amountOn(before, day) === amountOn(after, day)
          ? []
          : [{ label: `${habit.name}, ${when}`, before: amountLabel(before, day), after: amountLabel(after, day) }]
      );
      if (!did) out.say.push(`${habit.name} already says ${amountLabel(habit, day).toLowerCase()} for ${when}.`);
      return;
    }

    case 'update_habit': {
      const name = tidy(action.newName).slice(0, NAME_LIMIT).trim() || habit.name;
      if (name !== habit.name && !isFree(name, habit.id)) return;
      const next = { ...withFields(habit, action, all), name };
      const did = change(habit.id, () => {
        if (describeChange(habit, { ...habit, ...next }).length) store.saveHabit({ ...habit, ...next });
      }, describeChange);
      if (!did) out.say.push(`${habit.name} is already like that.`);
      return;
    }

    case 'archive_habit': {
      const archived = action.archived !== false;
      const did = change(habit.id, () => store.archiveHabit(habit.id, archived), (before, after) =>
        isArchived(before) === isArchived(after)
          ? []
          : [{ label: habit.name, before: archived ? 'In use' : 'Archived', after: archived ? 'Archived' : 'In use' }]
      );
      if (!did) out.say.push(archived ? `${habit.name} is already archived.` : `${habit.name} is already in use.`);
      return;
    }

    case 'delete_habit': {
      const days = Object.keys(habit.done).length;
      if (!tapped) {
        out.say.push(`Delete ${habit.name}?${days ? ` Its ${countText(days, 'day')} would go too.` : ''}`);
        out.choices.push({ label: `Delete ${habit.name}`, action: { type: 'delete_habit', habit: habit.id }, deletes: true, group });
        if (days && !isArchived(habit)) {
          out.choices.push({ label: 'Archive it instead', action: { type: 'archive_habit', habit: habit.id }, group });
        }
        out.choices.push({ label: `Keep ${habit.name}`, group });
        return;
      }
      store.deleteHabit(habit.id);
      out.undo.push({ before: habit });
      out.diffs.push({ label: habit.name, before: isArchived(habit) ? 'Archived' : 'In use', after: 'Deleted' });
    }
  }
}

const SETTINGS = ['name', 'icon', 'color', 'repeat', 'goal', 'reminders', 'category', 'pauses', 'order'] as const;

/** Takes back what Coach did, last first, and leaves alone whatever changed since. */
export function undoHabits(changes: HabitUndo[]): void {
  for (const { before, after } of [...changes].reverse()) {
    const { habits, saveHabit, deleteHabit, setHabitAmount } = useAppStore.getState();
    const now = habits[(before ?? after)!.id];
    if (!before) {
      if (!now || !after) continue;
      // With days or notes in it by now, there is a way back from this too
      const used = Object.keys(now.done).length > 0 || Object.keys(now.notes ?? {}).length > 0;
      if (used) deleteOwnHabit(now.id);
      else deleteHabit(now.id);
    } else if (!after) {
      if (!now) saveHabit(before);
    } else if (now) {
      const same = (a: Habit, b: Habit, key: (typeof SETTINGS)[number]) => JSON.stringify(a[key]) === JSON.stringify(b[key]);
      const changed = SETTINGS.filter((key) => !same(before, after, key) && same(now, after, key));
      // An amount only means something with the goal it was counted for
      const goalStays = !same(before, after, 'goal') && !changed.includes('goal');
      const days = [...new Set([...Object.keys(before.done), ...Object.keys(after.done)])].filter(
        (day) => !goalStays && amountOn(before, day) !== amountOn(after, day) && amountOn(now, day) === amountOn(after, day)
      );
      if (changed.length) saveHabit({ ...now, ...Object.fromEntries(changed.map((key) => [key, before[key]])) });
      for (const day of days) setHabitAmount(now.id, day, amountOn(before, day));
    }
  }
}

// -------------------------------------------------------------------------------------------------
// What Coach knows about them
// -------------------------------------------------------------------------------------------------

const MOST_TOLD = 40;

/** How a habit stands today, such as "3 of 8 glasses" or "Not done yet" */
function standing(habit: Habit, today: string): string {
  const { repeat, goal } = habit;
  const parts = [goal ? amountText(amountOn(habit, today), goal) : isDone(habit, today) ? 'done today' : 'not done yet today'];
  if (repeat.kind === 'times') parts.push(`${doneInPeriod(habit, repeat.per, today)} of ${repeat.times} this ${repeat.per}`);
  else if (!isPlanned(repeat, today)) parts.push('today is a day off');
  const { current, best, unit } = computeStreak(habit, today);
  if (current > 0) parts.push(`${countText(current, unit)} in a row`);
  if (best > current) parts.push(`best ${countText(best, unit)}`);
  return parts.join(', ');
}

/** For the AI. Notes are private, so it only hears about what the habit is and how it is going. */
export function describeHabitsForAi(habits: Record<string, Habit>, today: string): string {
  const active = activeHabits(habits);
  const archived = inOrder(habits).filter(isArchived);
  const lines = active.slice(0, MOST_TOLD).map((h) => {
    const more = [
      h.category && `category ${h.category}`,
      h.reminders?.length && `reminders ${h.reminders.join(', ')}`,
    ].filter(Boolean);
    return `- ${JSON.stringify(h.name)}: ${[habitSummary(h), standing(h, today), ...more].join('; ')}`;
  });
  return [
    `Habits (today is ${today}):`,
    ...(lines.length ? lines : ['- none yet']),
    archived.length ? `Archived habits: ${archived.slice(0, MOST_TOLD).map((h) => JSON.stringify(h.name)).join(', ')}` : '',
  ].filter(Boolean).join('\n');
}

/**
 * Without the AI, Coach can still tick a habit, say how they are going and suggest some. Null when
 * this isn't about habits.
 */
export function answerHabitsOffline(
  text: string,
  habits: Record<string, Habit>
): { reply: string; actions: CoachHabitAction[]; open: boolean } | null {
  const q = tidy(text).replace(/[.!?]+$/, '');
  const active = activeHabits(habits);
  const about = /\bhabits?\b/i.test(q);

  const tick = /^(?:please )?(un)?(?:tick(?: off)?|check(?: off)?|mark) (?:my )?(.+?)(?: habit)?(?: as)?(?: (?:done|not done|complete))?(?: for)?(?: (today|yesterday))?$/i.exec(q);
  const named = tick && clearHabit(tick[2], active);
  if (tick && named) {
    const done = !tick[1] && !/\bnot done\b/i.test(q);
    return { reply: done ? 'Done.' : 'Taken back.', actions: [{ type: 'mark_habit', habit: named.id, date: tick[3], done }], open: false };
  }
  if (!about) return null;

  if (active.length === 0 || /\b(suggest|recommend|ideas?|help me|new)\b/i.test(q)) {
    return { reply: 'Here are a few to start with. Tap the ones you want.', actions: [{ type: 'suggest_habits' }], open: false };
  }
  if (/\b(add|make|create|change|rename|edit|archive|delete|remove|bring back|remind)\b/i.test(q)) {
    return { reply: "I can't do that one right now, but you can on the Habits screen.", actions: [], open: true };
  }
  const today = toLocalDateKey();
  const lines = active.slice(0, 8).map((h) => `${h.name}: ${standing(h, today)}`);
  return { reply: lines.join('\n'), actions: [], open: true };
}
