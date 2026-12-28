import { beforeEach, describe, expect, it, vi } from 'vitest';
import { executeCoachActions } from '@/lib/coachActionExecutor';
import {
  answerHabitsOffline, describeHabitsForAi, noHabitOutcome, runHabitAction, undoHabits, type CoachHabitAction,
} from '@/lib/coachHabits';
import { buildUserDocumentFromOnboarding } from '@/lib/onboardingEngine';
import { activeHabits, isArchived } from '@/lib/ownHabits';
import { useAppStore } from '@/store/useAppStore';
import type { Habit } from '@/types';
import { addDaysToLocalKey, toLocalDateKey } from '@/utils/date';

vi.mock('@/lib/signedInUser', () => ({ signedInUser: () => ({ getIdToken: async () => 'test-token' }) }));

const TODAY = toLocalDateKey();
const YESTERDAY = addDaysToLocalKey(TODAY, -1);
const store = () => useAppStore.getState();
const make = (id: string, name: string, more: Partial<Habit> = {}): Habit => ({
  id, name, icon: 'star', color: 'green', repeat: { kind: 'daily' }, order: 0, createdAt: 0, done: {}, ...more,
});
const seed = (...habits: Habit[]) =>
  useAppStore.setState({ habits: Object.fromEntries(habits.map((h, order) => [h.id, { ...h, order }])) });
/** As the AI would ask: through the same door as every other change */
const ask = (...actions: unknown[]) => executeCoachActions(actions as CoachHabitAction[]).habits;
const names = () => activeHabits(store().habits).map((h) => h.name);

beforeEach(() => {
  useAppStore.setState({
    userDoc: buildUserDocumentFromOnboarding('u1', 'Sam', '', {}), authMode: 'none' as never, authUid: null, habits: {},
  });
});

describe('Coach makes and changes habits (#113)', () => {
  it('makes one with everything asked for, and Undo takes it out', () => {
    seed(make('a', 'Read'));
    const out = ask({
      type: 'create_habit', name: '  Drink   water ', icon: 'water', color: 'sky', category: 'health',
      goal: { target: 8, unit: 'glasses' }, reminders: ['18:00', '9:00', '25:00'],
    });
    const made = activeHabits(store().habits)[1];
    expect(made).toMatchObject({
      name: 'Drink water', icon: 'water', color: 'sky', category: 'Health', repeat: { kind: 'daily' },
      goal: { target: 8, unit: 'glasses', step: 1 }, reminders: ['09:00', '18:00'], order: 1, done: {},
    });
    expect(out.diffs[0]).toEqual({ label: 'New habit: Drink water', before: '', after: 'Every day, 8 glasses' });
    undoHabits(out.undo);
    expect(names()).toEqual(['Read']);
  });

  it('survives nonsense from the AI', () => {
    const out = ask(
      { type: 'create_habit' }, { type: 'create_habit', name: 5 }, { type: 'mark_habit' }, { type: 'update_habit', habit: null },
      { type: 'create_habit', name: 'x'.repeat(90), icon: 'constructor', color: 'toString', repeat: { kind: 'weekdays', days: ['1', 9] },
        goal: { target: 'lots', unit: 4 }, reminders: 'noon', category: 7 },
      { type: 'suggest_habits', habits: [null, {}, 'Nap'] }
    );
    const [only] = activeHabits(store().habits);
    expect(only).toMatchObject({ icon: 'star', repeat: { kind: 'daily' } });
    expect(only.name).toHaveLength(40);
    expect([only.goal, only.reminders, only.category]).toEqual([undefined, undefined, undefined]);
    expect(out.say).toContain('Which habit do you mean?');
    expect(out.ideas.length).toBeGreaterThan(0);
  });

  it('never makes a second one with the same name', () => {
    seed(make('a', 'Read'), make('b', 'Stretch', { pauses: [{ from: YESTERDAY }] }));
    expect(ask({ type: 'create_habit', name: 'read' }).say).toEqual(['You already have Read.']);
    const out = ask({ type: 'create_habit', name: 'Stretch' });
    expect(out.choices.map((c) => c.label)).toEqual(['Bring back Stretch']);
    expect(Object.keys(store().habits)).toHaveLength(2);
    runHabitAction(out.choices[0].action!, noHabitOutcome());
    expect(names()).toEqual(['Read', 'Stretch']);
    expect(ask({ type: 'update_habit', habit: 'Read', newName: 'STRETCH' }).say).toEqual(['You already have Stretch.']);
  });

  it('ticks, unticks and counts, on the day that was meant', () => {
    seed(make('a', 'Read'), make('w', 'Water', { goal: { target: 8, unit: 'glasses', step: 1 }, done: { [TODAY]: 3 } }));
    const out = ask({ type: 'mark_habit', habit: 'read' }, { type: 'mark_habit', habit: 'Water', add: 2 }, { type: 'mark_habit', habit: 'Read', date: 'yesterday' });
    expect(store().habits.a.done).toEqual({ [TODAY]: 1, [YESTERDAY]: 1 });
    expect(store().habits.w.done[TODAY]).toBe(5);
    expect(out.diffs[1]).toEqual({ label: 'Water, today', before: '3 of 8 glasses', after: '5 of 8 glasses' });
    expect(ask({ type: 'mark_habit', habit: 'Read' }).say).toEqual(['Read already says done for today.']);
    ask({ type: 'mark_habit', habit: 'Read', done: false }, { type: 'mark_habit', habit: 'Water', done: true });
    expect([store().habits.a.done, store().habits.w.done]).toEqual([{ [YESTERDAY]: 1 }, { [TODAY]: 8 }]);

    for (const date of [addDaysToLocalKey(TODAY, 1), '2026-02-31', 'soon']) {
      const no = ask({ type: 'mark_habit', habit: 'Read', date });
      expect([no.diffs, no.say.length]).toEqual([[], 1]);
    }
  });

  it('changes only what was asked, and Undo leaves later taps alone', () => {
    const before = make('a', 'Read', { goal: { target: 20, unit: 'pages', step: 5 }, reminders: ['21:00'], category: 'Mind', done: { [YESTERDAY]: 20, [TODAY]: 5 } });
    seed(before);
    const out = ask({ type: 'update_habit', habit: 'Read', newName: 'Read a book', goal: { target: 30, unit: 'pages' }, reminders: null });
    expect(store().habits.a).toMatchObject({ name: 'Read a book', goal: { target: 30, unit: 'pages', step: 5 }, category: 'Mind', done: before.done });
    expect(out.diffs.map((d) => [d.label, d.before, d.after])).toEqual([
      ['Read a book: name', 'Read', 'Read a book'],
      ['Read a book: goal for a day', '20 pages', '30 pages'],
      ['Read a book: reminders', '9:00 PM', 'None'],
    ]);
    store().setHabitAmount('a', TODAY, 15);
    undoHabits(out.undo);
    expect(store().habits.a).toMatchObject({ name: 'Read', goal: before.goal, reminders: ['21:00'], done: { [YESTERDAY]: 20, [TODAY]: 15 } });
    expect(store().habits.a.past ?? []).toEqual([]);
    expect(ask({ type: 'update_habit', habit: 'Read', color: 'green' }).say).toEqual(['Read is already like that.']);
  });

  it('adds the way a tap does, so two devices add up, and sets a whole number as asked', () => {
    seed(make('w', 'Water', { goal: { target: 8, unit: 'glasses', step: 1 }, done: { [TODAY]: 3 } }));
    const add = vi.fn(store().addToHabitDay);
    const set = vi.fn(store().setHabitAmount);
    const real = { addToHabitDay: store().addToHabitDay, setHabitAmount: store().setHabitAmount };
    useAppStore.setState({ addToHabitDay: add, setHabitAmount: set });
    try {
      ask({ type: 'mark_habit', habit: 'Water', add: 2 });
      expect(add.mock.calls).toEqual([['w', TODAY, 2]]);
      expect(set).not.toHaveBeenCalled();
      ask({ type: 'mark_habit', habit: 'Water', amount: 7 }, { type: 'mark_habit', habit: 'Water', add: -9 });
      expect(set.mock.calls).toEqual([['w', TODAY, 7], ['w', TODAY, 0]]);
      expect(add).toHaveBeenCalledTimes(1);
    } finally {
      useAppStore.setState(real);
    }
  });

  it('keeps a newer change to the same setting when Coach is undone', () => {
    seed(make('a', 'Read', { reminders: ['21:00'], category: 'Mind', goal: { target: 20, unit: 'pages', step: 5 }, done: { [TODAY]: 20 } }));
    const out = ask({ type: 'update_habit', habit: 'Read', reminders: ['20:00'], category: 'Home', goal: { target: 30, unit: 'minutes' } });
    expect(store().habits.a.done[TODAY]).toBe(30);
    store().saveHabit({ ...store().habits.a, reminders: ['07:00'], goal: { target: 40, unit: 'minutes', step: 5 } });
    undoHabits(out.undo);
    // The category goes back. The newer reminder and goal stay, and so does the amount counted in minutes
    expect(store().habits.a).toMatchObject({
      category: 'Mind', reminders: ['07:00'], goal: { target: 40, unit: 'minutes' }, done: { [TODAY]: 30 },
    });
  });

  it('archives and brings back, both with Undo', () => {
    seed(make('a', 'Read'), make('b', 'Stretch'));
    const out = ask({ type: 'archive_habit', habit: 'Read', archived: true });
    expect(names()).toEqual(['Stretch']);
    expect(ask({ type: 'mark_habit', habit: 'Read' }).choices[0].label).toBe('Bring back Read');
    undoHabits(out.undo);
    expect(names()).toEqual(['Read', 'Stretch']);
    ask({ type: 'archive_habit', habit: 'Read' });
    const back = ask({ type: 'archive_habit', habit: 'Read', archived: false });
    expect(names()).toEqual(['Stretch', 'Read']);
    undoHabits(back.undo);
    expect(isArchived(store().habits.a)).toBe(true);
  });

  it('asks before deleting, even if the AI says it is sure', () => {
    const read = make('a', 'Read', { done: { [YESTERDAY]: 1 }, notes: { [YESTERDAY]: 'Good' } });
    seed(read);
    const out = ask({ type: 'delete_habit', habit: 'Read', deletes: true, tapped: true });
    expect(store().habits.a).toBeDefined();
    expect(out.say).toEqual(['Delete Read? Its 1 day would go too.']);
    expect(out.choices.map((c) => [c.label, c.deletes ?? false])).toEqual([
      ['Delete Read', true], ['Archive it instead', false], ['Keep Read', false],
    ]);
    const done = noHabitOutcome();
    runHabitAction(out.choices[0].action!, done, true);
    expect(store().habits.a).toBeUndefined();
    undoHabits(done.undo);
    expect(store().habits.a).toEqual({ ...read, order: 0 });
  });

  it('asks which one instead of guessing', () => {
    seed(make('a', 'Morning walk'), make('b', 'Evening walk'), make('c', 'Read'), make('d', 'વાંચન'));
    const out = ask({ type: 'mark_habit', habit: 'walk' });
    expect(out.say).toEqual(['Which habit do you mean by walk?']);
    expect(out.choices.map((c) => c.label)).toEqual(['Morning walk', 'Evening walk']);
    expect(Object.values(store().habits).every((h) => Object.keys(h.done).length === 0)).toBe(true);
    runHabitAction(out.choices[1].action!, noHabitOutcome());
    expect(store().habits.b.done).toEqual({ [TODAY]: 1 });
    // One word is enough when only one habit has it. Something merely alike is asked about.
    ask({ type: 'mark_habit', habit: 'morning' });
    expect(store().habits.a.done).toEqual({ [TODAY]: 1 });
    expect(ask({ type: 'mark_habit', habit: 'reading' }).say).toEqual(['Do you mean Read?']);
    expect(ask({ type: 'mark_habit', habit: 'Swim' })).toMatchObject({ say: ["I couldn't find a habit called Swim."], choices: [] });
    ask({ type: 'mark_habit', habit: 'વાંચન' });
    expect(store().habits.d.done).toEqual({ [TODAY]: 1 });
  });

  it('suggests only new ones, and adding waits for a tap', () => {
    seed(make('a', 'Read'));
    const out = ask({ type: 'suggest_habits', habits: [{ name: 'Read' }, { name: 'Lights out by 11', icon: 'bed' }, { name: 'lights out by 11' }] });
    expect(out.ideas.map((i) => [i.name, i.icon])).toEqual([['Lights out by 11', 'bed']]);
    expect(names()).toEqual(['Read']);
  });

  it('undoes a new habit that was used since with a way back', () => {
    const out = ask({ type: 'create_habit', name: 'Nap' });
    const { id } = activeHabits(store().habits)[0];
    store().setHabitAmount(id, TODAY, 1);
    undoHabits(out.undo);
    expect(names()).toEqual([]);
  });
});

describe('what Coach knows about habits', () => {
  it('tells the AI how they are going, but never a note', () => {
    const text = describeHabitsForAi(
      {
        a: make('a', 'Read', { done: { [YESTERDAY]: 1 }, notes: { [YESTERDAY]: 'Secret' }, category: 'Mind' }),
        b: make('b', 'Water', { order: 1, goal: { target: 8, unit: 'glasses', step: 1 }, done: { [TODAY]: 3 }, reminders: ['09:00'] }),
        c: make('c', 'Swim', { pauses: [{ from: YESTERDAY }] }),
      },
      TODAY
    );
    expect(text).toContain('- "Read": Every day; not done yet today, 1 day in a row; category Mind');
    expect(text).toContain('- "Water": Every day, 8 glasses; 3 of 8 glasses; reminders 09:00');
    expect(text).toContain('Archived habits: "Swim"');
    expect(text).not.toContain('Secret');
    expect(describeHabitsForAi({}, TODAY)).toContain('none yet');
  });

  it('still helps without the AI, and leaves everything else alone', () => {
    const habits = { a: make('a', 'Read'), b: make('b', 'Go for a walk') };
    expect(answerHabitsOffline('Tick off read', habits)?.actions).toEqual([{ type: 'mark_habit', habit: 'a', date: undefined, done: true }]);
    expect(answerHabitsOffline('mark walk as done for yesterday.', habits)?.actions).toEqual([{ type: 'mark_habit', habit: 'b', date: 'yesterday', done: true }]);
    expect(answerHabitsOffline('untick Read', habits)?.actions).toMatchObject([{ done: false }]);
    expect(answerHabitsOffline('How are my habits?', habits)).toMatchObject({ actions: [], open: true });
    expect(answerHabitsOffline('Suggest a new habit', habits)?.actions).toEqual([{ type: 'suggest_habits' }]);
    // Not a workout or cardio, whatever words are in it
    expect(answerHabitsOffline('Make a habit to run 20 minutes', habits)).toMatchObject({ actions: [], open: true });
    for (const text of ['Log 500 ml water', 'Mark my workout as done', 'I walked 20 minutes']) {
      expect(answerHabitsOffline(text, habits)).toBeNull();
    }
  });

  it('teaches the AI the habit actions', async () => {
    vi.resetModules();
    const seen: string[] = [];
    const fetchBefore = globalThis.fetch;
    globalThis.fetch = vi.fn(async (_url: unknown, init?: RequestInit) => {
      seen.push(String(init?.body));
      const text = JSON.stringify({ reply: 'Ticked.', actions: [{ type: 'mark_habit', habit: 'Read' }] });
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
    }) as unknown as typeof fetch;
    try {
      const { askObsidianBuddy } = await import('@/services/aiService');
      const res = await askObsidianBuddy({ prompt: 'I read', telemetrySummary: '', liveSnapshot: { displayName: 'Sam' } as never });
      expect(res.actions).toEqual([{ type: 'mark_habit', habit: 'Read' }]);
      for (const type of ['create_habit', 'update_habit', 'mark_habit', 'archive_habit', 'delete_habit', 'suggest_habits']) {
        expect(seen[0]).toContain(type);
      }
    } finally {
      globalThis.fetch = fetchBefore;
    }
  });
});
