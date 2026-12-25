import { beforeEach, describe, expect, it } from 'vitest';
import { build14DaySampleWorkspace, loadSampleWorkspace } from './fixtures/sampleWorkspace';
import { nextFolding } from '@/components/ui/useFoldingList';
import { deleteCardio, deleteMeals, deleteOwnFood, deleteQuickAdd, putBack } from '@/lib/undo';
import { generateWeeklyCheckIn } from '@/lib/adaptiveEngine';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import type { CardioEntry, FoodItem, QuickAddEntry } from '@/types';

const store = () => useAppStore.getState();
const undo = () => useToastStore.getState().toast!.action!.run();
const ids = (list: { id: string }[]) => list.map((x) => x.id).join('');
const list = (letters: string) => [...letters].map((id) => ({ id }));

describe('Undo (#78)', () => {
  let day = '';
  beforeEach(() => {
    loadSampleWorkspace(build14DaySampleWorkspace());
    useAppStore.setState({ authMode: 'firebase', authUid: null });
    useToastStore.getState().clearToast();
    day = Object.keys(store().dailyLogs).find((d) => store().dailyLogs[d].meals.length > 2)!;
  });
  const log = () => store().dailyLogs[day];

  it('puts items back beside the neighbours they had', () => {
    expect(ids(putBack(list('abcd'), list('acd'), new Set('b')))).toBe('abcd');
    expect(ids(putBack(list('abcd'), list('d'), new Set('abc')))).toBe('abcd');
    expect(ids(putBack(list('abc'), list('bcz'), new Set('a')))).toBe('abcz');
    expect(ids(putBack(list('abc'), list('abz'), new Set('c')))).toBe('abcz');
    expect(ids(putBack(list('ab'), list('ab'), new Set('a')))).toBe('ab');
  });

  it('puts one food or several back where they were, with the same totals', () => {
    const before = log();
    for (const gone of [[before.meals[1].id], [before.meals[0].id, before.meals[2].id]]) {
      deleteMeals(day, gone);
      expect(log().meals).toHaveLength(before.meals.length - gone.length);
      expect(log().dailyTotals.calories).toBeLessThan(before.dailyTotals.calories);
      undo();
      expect(log().meals).toEqual(before.meals);
      expect(log().dailyTotals).toEqual(before.dailyTotals);
      expect(log().dailyMicronutrients).toEqual(before.dailyMicronutrients);
    }
  });

  it('keeps what was logged between the delete and the Undo', () => {
    const [first] = log().meals;
    const water = log().waterMl;
    deleteMeals(day, [first.id]);
    store().addMealEntry(day, { ...first, id: 'new' });
    store().updateWaterMl(day, 250);
    undo();
    expect(log().meals[0].id).toBe(first.id);
    expect(log().meals.at(-1)!.id).toBe('new');
    expect(log().waterMl).toBe(water + 250);
  });

  it('works for a quick add and cardio', () => {
    const quick = (id: string) => ({ id, label: id, calories: 100, proteinG: 0, carbsG: 0, fatG: 0 }) as QuickAddEntry;
    store().editDailyLog(day, () => ({
      quickAdds: [quick('a'), quick('b')],
      cardioSessions: [{ id: 'run' } as CardioEntry],
    }));
    const calories = log().dailyTotals.calories;
    deleteQuickAdd(day, 'a');
    expect(log().dailyTotals.calories).toBe(calories - 100);
    undo();
    expect(ids(log().quickAdds)).toBe('ab');
    deleteCardio(day, 'run');
    expect(log().cardioSessions).toHaveLength(0);
    undo();
    expect(ids(log().cardioSessions)).toBe('run');
  });

  it('puts your own food back in the same place', () => {
    const food = (id: string) => ({ id, name: id }) as FoodItem;
    useAppStore.setState({ customFoods: { a: food('a'), b: food('b'), c: food('c') } });
    deleteOwnFood(food('b'));
    expect(Object.keys(store().customFoods)).toEqual(['a', 'c']);
    undo();
    expect(Object.keys(store().customFoods)).toEqual(['a', 'b', 'c']);
  });

  it('takes back a check-in, with its targets and the one saved before', () => {
    const userDoc = store().userDoc!;
    const proposal = generateWeeklyCheckIn({
      userDoc,
      dailyLogs: store().dailyLogs,
      biometrics: store().biometrics,
      dateKey: '2031-01-01',
    });
    const targets = { currentTDEE: userDoc.currentTDEE, macroTargets: userDoc.macroTargets };
    const changed = {
      ...proposal,
      newTDEE: 1,
      newMacroTargets: { ...userDoc.macroTargets, calories: 1 },
    };
    store().saveCheckIn(changed, true);
    expect(store().userDoc!.macroTargets.calories).toBe(1);
    store().undoCheckIn(proposal.date, { targets });
    expect(store().checkIns[proposal.date]).toBeUndefined();
    expect(store().userDoc!.macroTargets).toEqual(userDoc.macroTargets);
    expect(store().userDoc!.currentTDEE).toBe(userDoc.currentTDEE);

    store().saveCheckIn({ ...proposal, status: 'accepted' });
    const first = store().checkIns[proposal.date];
    store().saveCheckIn({ ...proposal, status: 'held' });
    store().undoCheckIn(proposal.date, { checkIn: first });
    expect(store().checkIns[proposal.date].status).toBe('accepted');
  });

  it('does nothing once someone else is signed in', () => {
    const count = log().meals.length;
    deleteMeals(day, [log().meals[0].id]);
    useAppStore.setState({ authMode: 'unauthenticated', authUid: 'someone-else' });
    undo();
    expect(log().meals).toHaveLength(count - 1);
    useAppStore.setState({ authUid: null });
  });

  it('keeps a deleted row on screen while it folds shut, and opens it on Undo', () => {
    const start = { listKey: 'mon', items: list('abc'), shown: list('abc'), closing: new Set<string>(), opening: new Set<string>() };
    const shut = nextFolding(start, list('ac'), 'mon');
    expect(ids(shut.shown)).toBe('abc');
    expect([...shut.closing]).toEqual(['b']);
    const open = nextFolding({ ...shut, shown: list('ac'), closing: new Set() }, list('abc'), 'mon');
    expect([...open.opening]).toEqual(['b']);
    expect(open.closing.size).toBe(0);
    // Another day is not a delete
    const other = nextFolding(start, list('xy'), 'tue');
    expect(ids(other.shown)).toBe('xy');
    expect(other.closing.size + other.opening.size).toBe(0);
  });
});
