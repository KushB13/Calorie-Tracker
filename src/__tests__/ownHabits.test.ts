import { initializeApp } from 'firebase/app';
import {
  disableNetwork,
  doc,
  getDocFromCache,
  initializeFirestore,
  memoryLocalCache,
  type Firestore,
} from 'firebase/firestore';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { HABIT_ICONS, HABIT_IDEAS } from '@/components/habits/habitLook';
import { HABIT_COLORS } from '@/lib/habitColors';
import { activeHabits, amountOn, categoriesOf, computeStreak, doneInPeriod, dueSince, gridWeeks, inOrder, isArchived, isDone, isRestDay, keepPast, monthDays, repeatLabel, shareOn, shiftMonth, streakText, tidyCategory, withArchived } from '@/lib/ownHabits';
import { archiveOwnHabit, deleteOwnHabit } from '@/lib/undo';
import { loadFirestore, subscribeToUserWorkspace, type SnapshotHydrationHandlers } from '@/services/firestoreSync';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import type { Habit, HabitGoal, HabitRepeat } from '@/types';
import { addDaysToLocalKey, formatClock, getDayOfWeekIndex } from '@/utils/date';

const firebase = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('@/lib/firestoreDb', () => ({ getDb: () => firebase.db }));

const daily: HabitRepeat = { kind: 'daily' };
const habit = (repeat: HabitRepeat, days: string[], extra: Partial<Habit> = {}): Habit => ({
  id: 'h1',
  name: 'Read',
  icon: 'book',
  color: 'sky',
  repeat,
  order: 0,
  createdAt: 1,
  done: Object.fromEntries(days.map((d) => [d, 1])),
  ...extra,
});
const run = (from: string, count: number) => Array.from({ length: count }, (_, i) => addDaysToLocalKey(from, i));
const streak = (repeat: HabitRepeat, days: string[], today: string) => {
  const { current, best } = computeStreak(habit(repeat, days), today);
  return [current, best];
};

describe('streaks follow the goal (#111)', () => {
  // 2026-12-28 is a Monday
  const MON = '2026-12-28';

  it('counts days in a row, and today only counts against you once it is over', () => {
    expect(streak(daily, [], MON)).toEqual([0, 0]);
    expect(streak(daily, run('2026-12-24', 4), MON)).toEqual([4, 4]);
    expect(streak(daily, run('2026-12-24', 5), MON)).toEqual([5, 5]);
    expect(streak(daily, run('2026-12-24', 4), '2026-12-29')).toEqual([0, 4]);
  });

  it('keeps the best one after a gap, and joins up when a past day is fixed', () => {
    const days = [...run('2026-12-10', 6), ...run('2026-12-17', 3)];
    expect(streak(daily, days, '2026-12-19')).toEqual([3, 6]);
    expect(streak(daily, [...days, '2026-12-16'], '2026-12-19')).toEqual([10, 10]);
  });

  it('is not broken by days that were not planned', () => {
    const workdays: HabitRepeat = { kind: 'weekdays', days: [1, 2, 3, 4, 5] };
    const week = run('2026-12-21', 5); // Monday to Friday
    expect(streak(workdays, week, '2026-12-27')).toEqual([5, 5]);
    expect(streak(workdays, week, MON)).toEqual([5, 5]);
    expect(streak(workdays, week, '2026-12-29')).toEqual([0, 5]);
    expect(streak(workdays, [...week, '2026-12-26'], MON)).toEqual([6, 6]);
  });

  it('counts weeks in a row for "times a week", from Monday to Sunday', () => {
    const twice: HabitRepeat = { kind: 'times', times: 2, per: 'week' };
    // Sunday belongs to the week that is ending, not the new one
    const days = ['2026-12-08', '2026-12-13', '2026-12-14', '2026-12-20', '2026-12-22', '2026-12-27'];
    expect(streak(twice, days, '2026-12-27')).toEqual([3, 3]);
    expect(streak(twice, days, MON)).toEqual([3, 3]);
    expect(streak(twice, [...days, MON, '2026-12-29'], '2026-12-29')).toEqual([4, 4]);
    expect(streak(twice, days, '2027-01-04')).toEqual([0, 3]);
    expect(doneInPeriod(habit(twice, days), 'week', '2026-12-27')).toBe(2);
  });

  it('counts months in a row across the end of a year and a short February', () => {
    const monthly: HabitRepeat = { kind: 'times', times: 1, per: 'month' };
    const days = ['2026-12-31', '2027-01-01', '2027-02-28', '2027-03-31'];
    expect(streak(monthly, days, '2027-04-15')).toEqual([4, 4]);
    expect(streak(monthly, days, '2027-05-01')).toEqual([0, 4]);
  });

  it('ignores days after today, for example after flying west', () => {
    expect(streak(daily, [MON, '2026-12-29'], MON)).toEqual([1, 1]);
    const weekly: HabitRepeat = { kind: 'times', times: 3, per: 'week' };
    expect(doneInPeriod(habit(weekly, [MON, '2026-12-29']), 'week', MON)).toBe(1);
    expect(doneInPeriod(habit(weekly, [MON, '2026-12-29']), 'month', MON)).toBe(1);
  });

  it('says it plainly', () => {
    expect(streakText({ current: 1, best: 3, unit: 'day' })).toBe('1 day in a row');
    expect(streakText({ current: 5, best: 5, unit: 'week' })).toBe('5 weeks in a row');
    expect(streakText({ current: 0, best: 5, unit: 'week' })).not.toMatch(/lost|broke|miss|fail/i);
    expect(repeatLabel({ kind: 'weekdays', days: [0, 1, 3] })).toBe('Mon, Wed, Sun');
    expect(repeatLabel({ kind: 'times', times: 1, per: 'week' })).toBe('Once a week');
  });
});

describe('counting toward a goal (#112)', () => {
  const MON = '2026-12-28';
  const glasses: HabitGoal = { target: 8, unit: 'glasses', step: 1 };
  const counted = (done: Record<string, number>, extra: Partial<Habit> = {}) =>
    habit(daily, [], { goal: glasses, done, ...extra });
  const now = (h: Habit, today: string) => computeStreak(h, today).current;

  it('fills bit by bit, and only a reached goal counts', () => {
    const h = counted({ '2026-12-25': 8, '2026-12-26': 12, '2026-12-27': 8, [MON]: 4 });
    expect([shareOn(h, MON), shareOn(h, '2026-12-26'), shareOn(h, '2026-12-24')]).toEqual([0.5, 1, 0]);
    expect(isDone(h, MON)).toBe(false);
    expect(now(h, MON)).toBe(3);
    expect(now(h, '2026-12-29')).toBe(0);
    expect(doneInPeriod(h, 'month', MON)).toBe(3);
  });

  it('reaches a goal made of small decimals', () => {
    let total = 0;
    for (let i = 0; i < 10; i++) total += 0.1;
    expect(total).toBeLessThan(1);
    expect(isDone(counted({ [MON]: total }, { goal: { target: 1, unit: 'liters', step: 0.1 } }), MON)).toBe(true);
  });

  it('keeps past days on the goal they had', () => {
    const before = counted({ '2026-12-26': 8, '2026-12-27': 8, [MON]: 8 });
    const after = keepPast(before, { ...before, goal: { ...glasses, target: 10 } }, MON);
    expect(after.past).toEqual([{ until: MON, repeat: daily, goal: glasses }]);
    expect([isDone(after, '2026-12-27'), isDone(after, MON)]).toEqual([true, false]);
    expect(now(after, MON)).toBe(2);

    // Changed again the same day, then back: no trace is left
    const twice = keepPast(after, { ...after, goal: { ...glasses, target: 12 } }, MON);
    expect(twice.past).toEqual(after.past);
    expect(keepPast(twice, { ...twice, goal: glasses }, MON).past).toEqual([]);

    // A later change adds to the list, and each day finds its own goal
    const later = keepPast(after, { ...after, goal: undefined }, '2026-12-30');
    expect(later.past?.map((p) => p.until)).toEqual([MON, '2026-12-30']);
    expect(isDone({ ...later, done: { '2026-12-29': 9, '2026-12-30': 1 } }, '2026-12-29')).toBe(false);
    expect(isDone({ ...later, done: { '2026-12-29': 9, '2026-12-30': 1 } }, '2026-12-30')).toBe(true);
  });

  it('keeps nothing when only the look or the step changes, or on the day it was made', () => {
    const before = counted({ '2026-12-27': 8 });
    expect(keepPast(before, { ...before, name: 'Water', goal: { ...glasses, step: 2 } }, MON).past).toBeUndefined();
    const made = counted({ [MON]: 1 }, { createdAt: new Date(2026, 11, 28, 9).getTime() });
    expect(keepPast(made, { ...made, repeat: { kind: 'weekdays', days: [1] } }, MON).past).toBeUndefined();
  });

  it('does not end a streak when how often changes', () => {
    const weekly: HabitRepeat = { kind: 'times', times: 3, per: 'week' };
    // Every day for three weeks, then three times a week
    const everyDay = habit(daily, run('2026-12-07', 21));
    const eased = keepPast(everyDay, { ...everyDay, repeat: weekly }, MON);
    expect(computeStreak(eased, MON)).toEqual({ current: 3, best: 3, unit: 'week' });
    const { '2026-12-16': _missed, ...rest } = everyDay.done;
    expect(now({ ...eased, done: rest }, MON)).toBe(1);

    // Three times a week for two weeks, then every day. The free days in between break nothing.
    const some = habit(weekly, ['2026-12-14', '2026-12-16', '2026-12-18', '2026-12-21', '2026-12-23', '2026-12-26']);
    const harder = keepPast(some, { ...some, repeat: daily }, MON);
    expect(computeStreak(harder, MON)).toEqual({ current: 6, best: 6, unit: 'day' });
    const { '2026-12-18': _short, ...less } = some.done;
    expect(now({ ...harder, done: less }, MON)).toBe(3);

    // Changed on a Thursday: what was done since Monday counts toward that week
    const midweek = habit(daily, ['2026-12-21', '2026-12-22']);
    const changed = keepPast(midweek, { ...midweek, repeat: weekly }, '2026-12-24');
    expect(now(changed, '2026-12-24')).toBe(0);
    expect(now({ ...changed, done: { ...changed.done, '2026-12-26': 1 } }, MON)).toBe(1);

    // Certain days, then every day: the old days off stay days off
    const workdays = habit({ kind: 'weekdays', days: [1, 2, 3, 4, 5] }, run('2026-12-21', 5));
    expect(now(keepPast(workdays, { ...workdays, repeat: daily }, MON), MON)).toBe(5);
  });
});

describe('reminders inside the app (#112)', () => {
  const MON = '2026-12-28';

  it('waits from its time until the habit is done', () => {
    const h = habit(daily, [], { reminders: ['09:00', '21:30'] });
    expect(['08:59', '09:00', '23:59'].map((now) => dueSince(h, MON, now))).toEqual([null, '09:00', '09:00']);
    expect(dueSince({ ...h, done: { [MON]: 1 } }, MON, '23:59')).toBeNull();
    expect(dueSince(habit(daily, []), MON, '23:59')).toBeNull();
  });

  it('asks for a share of the goal at each time', () => {
    const goal: HabitGoal = { target: 9, unit: 'glasses', step: 1 };
    const at = (amount: number, now: string) =>
      dueSince(habit(daily, [], { goal, reminders: ['08:00', '12:00', '18:00'], done: { [MON]: amount } }), MON, now);
    expect([at(2, '09:00'), at(3, '09:00'), at(3, '12:00'), at(6, '17:59'), at(8, '18:00'), at(9, '18:00')]).toEqual([
      '08:00', null, '12:00', null, '18:00', null,
    ]);
  });

  it('is quiet on days off, and once the week has enough', () => {
    const reminders = ['07:00'];
    expect(dueSince(habit({ kind: 'weekdays', days: [2] }, [], { reminders }), MON, '08:00')).toBeNull();
    const twice: HabitRepeat = { kind: 'times', times: 2, per: 'week' };
    expect(dueSince(habit(twice, [MON], { reminders }), '2026-12-29', '08:00')).toBe('07:00');
    expect(dueSince(habit(twice, [MON, '2026-12-29'], { reminders }), '2026-12-30', '08:00')).toBeNull();
  });

  it('says times the usual way', () => {
    expect(['00:05', '09:00', '12:00', '23:30'].map(formatClock)).toEqual(['12:05 AM', '9:00 AM', '12:00 PM', '11:30 PM']);
  });
});

describe('archiving and categories (#112)', () => {
  const MON = '2026-12-28';

  it('lets a streak wait while a habit is archived', () => {
    const away = withArchived(habit(daily, run('2026-12-01', 5)), true, '2026-12-06');
    expect(isArchived(away)).toBe(true);
    expect(computeStreak(away, MON).current).toBe(5);
    expect(dueSince({ ...away, reminders: ['00:00'] }, MON, '12:00')).toBeNull();
    const back = withArchived(away, false, MON);
    expect(back.pauses).toEqual([{ from: '2026-12-06', to: MON }]);
    expect(computeStreak({ ...back, done: { ...back.done, [MON]: 1 } }, MON).current).toBe(6);
    // Asked again from the day it came back
    expect(computeStreak(back, '2026-12-29').current).toBe(0);
    // The days in between look like days off, not like empty ones
    expect(['2026-12-05', '2026-12-06', '2026-12-27', MON].map((d) => isRestDay(back, d))).toEqual([false, true, true, false]);
    // Back on the same day leaves no trace, and doing it twice changes nothing
    expect(withArchived(withArchived(back, true, MON), false, MON).pauses).toEqual(back.pauses);
    expect(withArchived(away, true, MON)).toBe(away);
  });

  it('does not count a week that was partly archived against someone', () => {
    const twice: HabitRepeat = { kind: 'times', times: 2, per: 'week' };
    const h = habit(twice, ['2026-12-07', '2026-12-08', '2026-12-14', '2026-12-28', '2026-12-29']);
    expect(computeStreak(h, '2026-12-29').current).toBe(1);
    const paused = { ...h, pauses: [{ from: '2026-12-16', to: '2026-12-25' }] };
    expect(computeStreak(paused, '2026-12-29').current).toBe(2);
  });

  it('lists categories in use, and never makes two of one word', () => {
    const of = (category?: string) => habit(daily, [], { category });
    expect(categoriesOf([of('Work'), of('Zoo'), of(), of('Family'), of('Health'), of('Zoo')])).toEqual([
      'Health', 'Work', 'Family', 'Zoo',
    ]);
    expect(['  work ', 'FAMILY', 'Side   project', ' '].map((c) => tidyCategory(c, ['Family']))).toEqual([
      'Work', 'Family', 'Side project', undefined,
    ]);
  });
});

describe('streaks and grids when the clocks change (#111)', () => {
  const zone = process.env.TZ;
  afterEach(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });

  // Santiago's clocks change at midnight, so one day a year has no 00:00
  it.each(['America/New_York', 'Europe/London', 'America/Santiago', 'Pacific/Auckland'])('%s', (tz) => {
    process.env.TZ = tz;
    const days = run('2026-01-01', 365);
    expect(new Set(days).size).toBe(365);
    expect(streak(daily, days, '2026-12-31')).toEqual([365, 365]);
    expect(streak({ kind: 'times', times: 7, per: 'week' }, days, '2026-12-27')[0]).toBe(51);
    expect(streak({ kind: 'times', times: 28, per: 'month' }, days, '2026-12-31')).toEqual([12, 12]);
    const weeks = gridWeeks('2026-12-31', 53);
    expect(new Set(weeks.flat()).size).toBe(53 * 7);
    expect(weeks.every((week) => getDayOfWeekIndex(week[0]) === 1)).toBe(true);
    expect(weeks[52]).toContain('2026-12-31');
  });

  it('lays a month out under the right weekdays', () => {
    // December 2026 starts on a Tuesday
    const december = monthDays('2026-12');
    expect(december.slice(0, 2)).toEqual([null, '2026-12-01']);
    expect(december.filter(Boolean)).toHaveLength(31);
    expect(monthDays('2028-02').filter(Boolean)).toHaveLength(29);
    expect([shiftMonth('2026-12', 1), shiftMonth('2027-01', -1)]).toEqual(['2027-01', '2026-12']);
  });
});

describe('how habits look (#111)', () => {
  it('has the icon and color of every idea', () => {
    for (const idea of HABIT_IDEAS) {
      expect(HABIT_ICONS).toHaveProperty(idea.icon);
      expect(HABIT_COLORS).toHaveProperty(idea.color);
    }
  });
});

// The real Firestore SDK, offline, as in clearedFieldsSync.test.ts
describe('saving habits (#111)', () => {
  const UID = 'u';
  const TODAY = '2026-12-28';
  let db: Firestore;
  const saved = async (id = 'h1') => (await getDocFromCache(doc(db, 'users', UID, 'habits', id))).data();
  const store = () => useAppStore.getState();

  beforeAll(async () => {
    const app = initializeApp({ projectId: 'demo-offline-test', apiKey: 'none' }, 'ownHabits');
    db = initializeFirestore(app, { localCache: memoryLocalCache() });
    await disableNetwork(db);
    firebase.db = db;
    await loadFirestore();
  });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 28, 12) });
    useAppStore.setState({ authMode: 'firebase', authUid: UID, habits: {} });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('fills and clears single days, but never a day in the future', async () => {
    store().saveHabit(habit(daily, ['2026-12-27']));
    store().setHabitAmount('h1', TODAY, 1);
    store().setHabitAmount('h1', '2026-12-29', 1);
    expect(store().habits.h1.done).toEqual({ '2026-12-27': 1, [TODAY]: 1 });
    expect((await saved())?.done).toEqual({ '2026-12-27': 1, [TODAY]: 1 });
    store().setHabitAmount('h1', '2026-12-27', 0);
    expect((await saved())?.done).toEqual({ [TODAY]: 1 });
  });

  it('keeps days ticked on another device, when ticking one here and when changing the habit', async () => {
    store().saveHabit(habit(daily, ['2026-12-20', '2026-12-21']));
    // This device hasn't heard of those two days yet
    useAppStore.setState({ habits: { h1: habit(daily, []) } });
    store().setHabitAmount('h1', TODAY, 1);
    store().saveHabit(habit({ kind: 'weekdays', days: [1] }, [], { name: 'Read more' }));
    expect(await saved()).toMatchObject({
      name: 'Read more',
      repeat: { kind: 'weekdays', days: [1] },
      done: { '2026-12-20': 1, '2026-12-21': 1, [TODAY]: 1 },
    });
    expect((await saved())?.repeat).not.toHaveProperty('times');
  });

  it('adds up taps from two devices, and goes back to a plain habit (#112)', async () => {
    const goal: HabitGoal = { target: 8, unit: 'glasses', step: 2 };
    store().saveHabit(habit(daily, [], { id: 'h4', goal, done: { '2026-12-27': 8 } }));
    store().addToHabitDay('h4', TODAY, 2);
    // Another device added 3 that this one hasn't heard of
    const alone = store().habits.h4;
    store().addToHabitDay('h4', TODAY, 3);
    useAppStore.setState({ habits: { h4: alone } });
    store().addToHabitDay('h4', TODAY, 2);
    expect((await saved('h4'))?.done[TODAY]).toBe(7);
    store().addToHabitDay('h4', '2026-12-29', 2);
    expect((await saved('h4'))?.done).not.toHaveProperty('2026-12-29');

    // Four of eight is not done, so it doesn't become done once nothing is counted
    expect(amountOn(store().habits.h4, TODAY)).toBe(4);
    store().saveHabit({ ...store().habits.h4, goal: undefined });
    const plain = await saved('h4');
    expect(plain).not.toHaveProperty('goal');
    expect(plain?.done).toEqual({ '2026-12-27': 8 });
    expect(plain?.past).toEqual([{ until: TODAY, repeat: daily, goal }]);

    // Done stays done the other way round
    store().setHabitAmount('h4', TODAY, 1);
    store().saveHabit({ ...store().habits.h4, goal: { target: 20, unit: 'minutes', step: 5 } });
    expect((await saved('h4'))?.done[TODAY]).toBe(20);
  });

  it('saves notes one day at a time, and takes reminders away again (#112)', async () => {
    store().saveHabit(habit(daily, [], { id: 'h5', reminders: ['09:00'], notes: { '2026-12-20': 'From the tablet' } }));
    // This device hasn't heard of that note yet
    useAppStore.setState({ habits: { h5: habit(daily, [], { id: 'h5', reminders: ['09:00'] }) } });
    store().setHabitNote('h5', TODAY, '  Slept well  ');
    store().setHabitNote('h5', '2026-12-29', 'Too early');
    store().saveHabit({ ...store().habits.h5, reminders: undefined });
    expect((await saved('h5'))?.notes).toEqual({ '2026-12-20': 'From the tablet', [TODAY]: 'Slept well' });
    expect(await saved('h5')).not.toHaveProperty('reminders');
    expect(store().habits.h5.notes).toEqual({ [TODAY]: 'Slept well' });
    store().setHabitNote('h5', TODAY, ' ');
    expect((await saved('h5'))?.notes).toEqual({ '2026-12-20': 'From the tablet' });
    expect((await saved('h5'))?.done).toEqual({});
  });

  it('archives with everything kept, and puts it back in place or last (#112)', async () => {
    for (const [id, order] of [['a', 0], ['b', 1], ['c', 2]] as const) {
      store().saveHabit(habit(daily, ['2026-12-20'], { id, order, notes: { '2026-12-20': 'Hi' }, category: 'Home' }));
    }
    const ids = () => activeHabits(store().habits).map((h) => h.id).join('');
    archiveOwnHabit('b');
    expect(ids()).toBe('ac');
    expect(await saved('b')).toMatchObject({ done: { '2026-12-20': 1 }, notes: { '2026-12-20': 'Hi' }, pauses: [{ from: TODAY }] });
    useToastStore.getState().toast?.action?.run();
    expect(ids()).toBe('abc');
    expect((await saved('b'))?.pauses).toEqual([]);

    // Moving skips what isn't shown
    store().archiveHabit('b', true);
    store().moveHabit('c', -1);
    expect(ids()).toBe('ca');
    store().archiveHabit('b', false);
    expect(ids()).toBe('cab');

    store().saveHabit({ ...store().habits.a, category: undefined });
    expect(await saved('a')).not.toHaveProperty('category');
  });

  it('brings a deleted habit back with every day', async () => {
    store().saveHabit(habit(daily, run('2026-12-20', 5), { id: 'h2' }));
    deleteOwnHabit('h2');
    expect(store().habits.h2).toBeUndefined();
    expect((await getDocFromCache(doc(db, 'users', UID, 'habits', 'h2'))).exists()).toBe(false);
    useToastStore.getState().toast?.action?.run();
    expect(Object.keys(store().habits.h2.done)).toHaveLength(5);
    expect(Object.keys((await saved('h2'))?.done)).toHaveLength(5);
  });

  it('shows habits when the app opens offline with changes still to send', async () => {
    store().saveHabit(habit(daily, [TODAY], { id: 'h3' }));
    const onHabits = vi.fn();
    const quiet = new Proxy({ onHabits } as unknown as SnapshotHydrationHandlers, {
      get: (target, key) => Reflect.get(target, key) ?? (() => {}),
    });
    const stop = subscribeToUserWorkspace(UID, quiet);
    await vi.waitFor(() => expect(onHabits).toHaveBeenCalled());
    expect(onHabits.mock.lastCall![0].h3.done).toEqual({ [TODAY]: 1 });
    stop();
  });

  it('keeps their order', () => {
    const list = { a: habit(daily, [], { id: 'a', order: 2 }), b: habit(daily, [], { id: 'b', order: 1 }) };
    expect(inOrder(list).map((h) => h.id)).toEqual(['b', 'a']);
  });

  it('saves a new order, also when two habits had the same place, and keeps every day', async () => {
    // Two devices can each have made a habit while offline, and given it the same place
    for (const [id, order] of [['a', 0], ['b', 1], ['c', 1]] as const) {
      store().saveHabit(habit(daily, [TODAY], { id, order, createdAt: id.charCodeAt(0) }));
    }
    const ids = () => inOrder(store().habits).map((h) => h.id).join('');
    store().moveHabit('c', -1);
    expect(ids()).toBe('acb');
    store().moveHabit('c', -1);
    expect(ids()).toBe('cab');
    store().moveHabit('c', -1);
    store().moveHabit('b', 1);
    expect(ids()).toBe('cab');
    expect([(await saved('c'))?.order, (await saved('a'))?.order, (await saved('b'))?.order]).toEqual([0, 1, 2]);
    expect((await saved('c'))?.done).toEqual({ [TODAY]: 1 });
  });
});
