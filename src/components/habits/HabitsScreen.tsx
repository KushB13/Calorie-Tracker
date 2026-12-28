import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, ArrowUpDown, Plus } from 'lucide-react';
import { HabitAmount } from '@/components/habits/HabitAmount';
import { HabitArchive } from '@/components/habits/HabitArchive';
import { HabitCount, HabitDot } from '@/components/habits/HabitDot';
import { HabitForm } from '@/components/habits/HabitForm';
import { HabitGrid } from '@/components/habits/HabitGrid';
import { HabitNote } from '@/components/habits/HabitNote';
import { HabitOrder } from '@/components/habits/HabitOrder';
import { HabitPage } from '@/components/habits/HabitPage';
import { HABIT_IDEAS, habitIcon, type HabitIdea } from '@/components/habits/habitLook';
import { DetailHeader } from '@/components/layout/ScreenHeader';
import { SingleChips } from '@/components/onboarding/AnswerChips';
import { Ground, type GroundTone } from '@/components/strata/Ground';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { habitColor } from '@/lib/habitColors';
import {
  READY_CATEGORIES, activeHabits, categoriesOf, computeStreak, countText, inOrder, isArchived, isDone, repeatLabel, streakText } from '@/lib/ownHabits';
import { archiveOwnHabit, deleteOwnHabit } from '@/lib/undo';
import { useAppStore } from '@/store/useAppStore';
import type { Habit } from '@/types';
import { useTodayKey } from '@/utils/useTodayKey';

const EMPTY: HabitIdea = { name: '', icon: 'star', color: 'green', repeat: { kind: 'daily' } };

// Down the screen, always one step apart
const TONES: GroundTone[] = ['surface-2', 'surface-1', 'canvas-alt', 'surface-1'];

type Sheet = { view: 'order' | 'archive' } | { view: 'new'; start: HabitIdea } 
  | { view: 'page' | 'change'; id: string }
  | { view: 'note'; id: string; day: string }
  | { view: 'amount'; id: string; day: string; from: 'list' | 'page' };

const HabitRow: React.FC<{ habit: Habit; todayKey: string; onOpen: () => void; onAmount: () => void }> = ({
  habit,
  todayKey,
  onOpen,
  onAmount,
}) => {
  const streak = useMemo(() => computeStreak(habit, todayKey), [habit, todayKey]);
  const Icon = habitIcon(habit.icon);
  return (
    <>
      <div className="flex items-center gap-3">
        <h2 className="flex-1 min-w-0">
          <button
            type="button"
            onClick={onOpen}
            className="mf-press w-full min-h-[52px] flex items-center gap-3 text-left cursor-pointer"
          >
            <Icon className="w-6 h-6 shrink-0" style={{ color: habitColor(habit.color) }} aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-[1.0625rem] font-semibold text-ink leading-snug [overflow-wrap:anywhere]">
                {habit.name}
              </span>
              <span className="block mt-0.5 text-[0.875rem] text-ink-dim leading-snug">
                {repeatLabel(habit.repeat)}
                {habit.goal && `, ${habit.goal.target} ${habit.goal.unit}`}
              </span>
            </span>
          </button>
        </h2>
        <HabitCount habit={habit} todayKey={todayKey} onAmount={onAmount} />
        <HabitDot habit={habit} todayKey={todayKey} onAmount={onAmount} />
      </div>
      {/* A bigger place to tap. The name above is the button for keyboards and screen readers. */}
      <div className="mt-3 cursor-pointer" onClick={onOpen}>
        <HabitGrid habit={habit} todayKey={todayKey} />
      </div>
      <p className="mt-3 text-[0.9375rem] text-ink-soft nums">
        {streakText(streak)}
        {streak.best > streak.current && <span className="text-ink-dim">. Best {countText(streak.best, streak.unit)}</span>}
      </p>
    </>
  );
};

/** Habits people make themselves: one tap fills today, and the grid shows the months behind it. */
export const HabitsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const habits = useAppStore((s) => s.habits);
  const archiveHabit = useAppStore((s) => s.archiveHabit);
  const saveHabit = useAppStore((s) => s.saveHabit);
  const todayKey = useTodayKey();
  const list = useMemo(() => activeHabits(habits), [habits]);
  const archived = useMemo(() => inOrder(habits).filter(isArchived), [habits]);
  const everyone = useMemo(() => Object.values(habits), [habits]);
  const ownCategories = categoriesOf(everyone).filter((c) => !READY_CATEGORIES.includes(c));
  const categories = categoriesOf(list);
  const [picked, setPicked] = useState('');
  // The last habit of a category can leave it while it is chosen
  const category = categories.includes(picked) ? picked : '';
  const visible = category ? list.filter((h) => h.category === category) : list;

  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [month, setMonth] = useState('');
  const openPage = (id: string) => {
    setMonth(todayKey.slice(0, 7));
    setSheet({ view: 'page', id });
  };
  const viewRef = useRef<HTMLDivElement>(null);
  const shown = sheet && 'id' in sheet ? habits[sheet.id] : undefined;
  const open = sheet !== null && (!('id' in sheet) || shown !== undefined);

  // The button that was pressed is gone once the view changes, so focus follows to the new one
  const lastView = useRef<Sheet['view'] | null>(null);
  useEffect(() => {
    const view = sheet?.view ?? null;
    if (view && lastView.current && lastView.current !== view) {
      viewRef.current?.focus();
      viewRef.current?.scrollIntoView({ block: 'start' });
    }
    lastView.current = view;
  }, [sheet]);

  const add = (idea: HabitIdea) => {
    const now = Date.now();
    saveHabit({
      ...idea,
      id: `habit_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      order: list.length ? list[list.length - 1].order + 1 : 0,
      createdAt: now,
      done: {},
    });
    // A new habit is never hidden by the filter
    if (idea.category !== category) setPicked('');
    setSheet(null);
  };

  const unused = HABIT_IDEAS.filter((idea) => !everyone.some((h) => h.name.toLowerCase() === idea.name.toLowerCase()));
  const doneToday = visible.filter((h) => isDone(h, todayKey)).length;
  const title = sheet?.view === 'new' ? 'New habit' : sheet?.view === 'order' ? 'Your order' : sheet?.view === 'archive' ? 'Archived' : sheet?.view === 'change' ? 'Change habit' : shown?.name;

  return (
    <div className="min-h-dvh flex flex-col">
      <DetailHeader title="Habits" onBack={onBack} backLabel="Back to Today">
        <button
          type="button"
          aria-label="New habit"
          onClick={() => setSheet({ view: 'new', start: EMPTY })}
          className="mf-press mf-chip mf-chip-icon"
        >
          <Plus className="w-5 h-5" />
        </button>
      </DetailHeader>

      <div className="px-5 pt-6 pb-12">
        {list.length === 0 ? (
          <>
            <p className="mf-bed-title">{archived.length ? 'All your habits are archived' : 'Make your first habit'}</p>
            <p className="mt-2 text-[1rem] text-ink-soft leading-[1.45]">
              One tap a day fills a dot, and the dots build up into months.
            </p>
            <button
              type="button"
              onClick={() => setSheet({ view: 'new', start: EMPTY })}
              className="mf-press mf-btn-white w-full min-h-[52px] mt-5"
            >
              Make a habit
            </button>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="mf-bed-title nums">
              {doneToday} of {visible.length} done today
            </p>
            {list.length > 1 && (
              <button type="button" onClick={() => setSheet({ view: 'order' })} className="mf-press mf-chip">
                <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
                Change order
              </button>
            )}
          </div>
        )}
        {categories.length > 0 && (
          <div className="mt-5">
            <SingleChips
              label="Show"
              options={[{ value: '', label: 'All' }, ...categories.map((c) => ({ value: c, label: c }))]}
              value={category}
              onChange={setPicked}
            />
          </div>
        )}
      </div>

      {visible.map((habit, i) => (
        <Ground key={habit.id} tone={TONES[i % TONES.length]} seed={1.3 + i * 1.7} label={habit.name}>
          <HabitRow
            habit={habit}
            todayKey={todayKey}
            onOpen={() => openPage(habit.id)}
            onAmount={() => setSheet({ view: 'amount', id: habit.id, day: todayKey, from: 'list' })}
          />
        </Ground>
      ))}

      <Ground tone="deep" seed={5.4} last title={unused.length ? 'Ideas' : undefined}>
        <div className="flex flex-wrap gap-2.5">
          {unused.map((idea) => {
            const Icon = habitIcon(idea.icon);
            return (
              <button
                key={idea.name}
                type="button"
                onClick={() => setSheet({ view: 'new', start: idea })}
                className="mf-press mf-chip min-h-12"
              >
                <Icon className="w-4 h-4" style={{ color: habitColor(idea.color) }} aria-hidden="true" />
                {idea.name}
              </button>
            );
          })}
        </div>
        {archived.length > 0 && (
          <button
            type="button"
            onClick={() => setSheet({ view: 'archive' })}
            className={`mf-press mf-chip nums ${unused.length ? 'mt-6' : ''}`}
          >
            <Archive className="w-4 h-4" aria-hidden="true" />
            Archived ({archived.length})
          </button>
        )}
      </Ground>

      <BottomSheetModal open={open} onClose={() => setSheet(null)} title={title}>
        <div ref={viewRef} tabIndex={-1} className="focus:outline-none">
          {sheet?.view === 'new' && (
            <HabitForm start={sheet.start} saveLabel="Add habit" ownCategories={ownCategories} onSave={add} />
          )}
          {sheet?.view === 'archive' && <HabitArchive list={archived} onOpen={openPage} />}
          {sheet?.view === 'order' && <HabitOrder list={list} />}
          {sheet?.view === 'change' && shown && (
            <HabitForm
              start={shown}
              saveLabel="Save"
              keepsPast
              ownCategories={ownCategories}
              onSave={(next) => {
                // Read again: it may have changed on another device while the form was open
                const now = useAppStore.getState().habits[shown.id];
                if (now) saveHabit({ ...now, ...next });
                setSheet({ view: 'page', id: shown.id });
              }}
            />
          )}
          {sheet?.view === 'amount' && shown && (
            <HabitAmount
              habit={shown}
              day={sheet.day}
              todayKey={todayKey}
              onDone={() => setSheet(sheet.from === 'page' ? { view: 'page', id: shown.id } : null)}
            />
          )}
          {sheet?.view === 'note' && shown && (
            <HabitNote
              habit={shown}
              day={sheet.day}
              todayKey={todayKey}
              onDone={() => setSheet({ view: 'page', id: shown.id })}
            />
          )}
          {sheet?.view === 'page' && shown && (
            <HabitPage
              habit={shown}
              todayKey={todayKey}
              month={month}
              onMonth={setMonth}
              onAmount={(day) => setSheet({ view: 'amount', id: shown.id, day, from: 'page' })}
              onNote={(day) => setSheet({ view: 'note', id: shown.id, day })}
              onEdit={() => setSheet({ view: 'change', id: shown.id })}
              onArchive={(away) => {
                setSheet(null);
                if (away) archiveOwnHabit(shown.id);
                else {
                  // Shown among all of them, not under a filter chosen before it was archived
                  setPicked('');
                  archiveHabit(shown.id, false);
                }
              }}
              onDelete={() => {
                setSheet(null);
                deleteOwnHabit(shown.id);
              }}
            />
          )}
        </div>
      </BottomSheetModal>
    </div>
  );
};
