import React, { useId, useState } from 'react';
import { MOST_AMOUNT } from '@/components/habits/HabitAmount';
import { Plus, X } from 'lucide-react';
import { HABIT_ICONS, type HabitIdea } from '@/components/habits/habitLook';
import { MultiChips, SingleChips } from '@/components/onboarding/AnswerChips';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { HABIT_COLORS, habitColor } from '@/lib/habitColors';
import { READY_CATEGORIES, WEEKDAYS, tidyCategory } from '@/lib/ownHabits';
import type { HabitRepeat } from '@/types';
import { clockKey } from '@/utils/date';

export const NAME_LIMIT = 40;

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_OPTIONS = WEEKDAYS.map((d) => ({ value: String(d), label: DAY_NAMES[d].slice(0, 3) }));

type Often = 'daily' | 'weekdays' | 'week' | 'month';
const OFTEN: { value: Often; label: string }[] = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Certain days' },
  { value: 'week', label: 'Times a week' },
  { value: 'month', label: 'Times a month' },
];
const UNITS = ['minutes', 'times', 'pages', 'glasses'];
const OTHER = 'other';
const UNIT_LIMIT = 16;
const CATEGORY_LIMIT = 20;

const MOST_REMINDERS = 6;
/** 9 in the morning first, then three hours after the last one, but never past the end of the day */
const nextTime = (times: string[]): string => {
  const last = times.at(-1);
  if (!last) return '09:00';
  const [hours, minutes] = last.split(':').map(Number);
  return hours + 3 > 23 ? '23:00' : clockKey(new Date(2000, 0, 1, hours + 3, minutes));
};

const MOST = { week: 7, month: 28 };

/** A labelled group of choices */
const Part: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section>
    <h3 className="mb-2.5 text-[1rem] font-semibold text-ink">{title}</h3>
    {children}
  </section>
);

/** Making a habit, or changing one. */
export const HabitForm: React.FC<{
  start: HabitIdea;
  saveLabel: string;
  /** Says that days before today keep the goal they had */
  keepsPast?: boolean;
  /** The person's own categories so far, next to the ready ones */
  ownCategories: string[];
  onSave: (habit: HabitIdea) => void;
}> = ({ start, saveLabel, keepsPast, ownCategories, onSave }) => {
  const nameId = useId();
  const [name, setName] = useState(start.name);
  const [icon, setIcon] = useState(start.icon);
  const [color, setColor] = useState(start.color);
  const [often, setOften] = useState<Often>(start.repeat.kind === 'times' ? start.repeat.per : start.repeat.kind);
  const [days, setDays] = useState<string[]>(
    start.repeat.kind === 'weekdays' ? start.repeat.days.map(String) : ['1', '3', '5']
  );
  const [times, setTimes] = useState(start.repeat.kind === 'times' ? start.repeat.times : 3);

  const categoryId = useId();
  const [category, setCategory] = useState(start.category ?? '');
  /** What they typed for a new one, or null while one of the others is chosen */
  const [newCategory, setNewCategory] = useState<string | null>(null);

  const unitId = useId();
  const [counts, setCounts] = useState(start.goal !== undefined);
  const [target, setTarget] = useState(start.goal?.target ?? 20);
  const [step, setStep] = useState(start.goal?.step ?? 5);
  const [unit, setUnit] = useState(start.goal && UNITS.includes(start.goal.unit) ? start.goal.unit : 'minutes');
  /** What they typed, or null while one of the ready ones is chosen */
  const [ownUnit, setOwnUnit] = useState(
    start.goal && !UNITS.includes(start.goal.unit) ? start.goal.unit : null
  );
  const [reminders, setReminders] = useState(start.reminders ?? []);
  const reminderTimes = [...new Set(reminders.filter(Boolean))].sort();
  const countedIn = (ownUnit ?? unit).trim();

  const ready = name.trim() !== '' && (!counts || countedIn !== '') && (often !== 'weekdays' || days.length > 0);

  const repeat = (): HabitRepeat => {
    if (often === 'daily') return { kind: 'daily' };
    if (often === 'weekdays') {
      return days.length === 7 ? { kind: 'daily' } : { kind: 'weekdays', days: days.map(Number).sort() };
    }
    return { kind: 'times', times: Math.min(MOST[often], Math.max(1, Math.round(times) || 1)), per: often };
  };

  return (
    <form
      className="space-y-7"
      // The browser would refuse amounts between two steps, such as 12.5 with a step of 5
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        onSave({
          name: name.trim(),
          icon,
          color,
          repeat: repeat(),
          goal: counts ? { target, unit: countedIn, step } : undefined,
          reminders: reminderTimes.length ? reminderTimes : undefined,
          category: tidyCategory(newCategory ?? category, ownCategories),
        });
      }}
    >
      <div>
        <label htmlFor={nameId} className="block mb-2.5 text-[1rem] font-semibold text-ink">
          Name
        </label>
        <input
          id={nameId}
          type="text"
          value={name}
          maxLength={NAME_LIMIT}
          autoComplete="off"
          placeholder="Read 10 pages"
          onChange={(e) => setName(e.target.value)}
          className="mf-field w-full"
        />
      </div>

      <Part title="How often">
        <SingleChips label="How often" options={OFTEN} value={often} onChange={(v) => setOften(v as Often)} />
        {often === 'weekdays' && (
          <div className="mt-4">
            <MultiChips label="Which days" options={DAY_OPTIONS} value={days} onChange={setDays} />
          </div>
        )}
        {(often === 'week' || often === 'month') && (
          <div className="mt-4">
            <NumericKeypadStepper
              label={`Times a ${often}`}
              value={Math.min(times, MOST[often])}
              min={1}
              max={MOST[often]}
              decimals={0}
              onChange={setTimes}
            />
          </div>
        )}
      </Part>

      <Part title="Each day">
        <SingleChips
          label="Each day"
          options={[
            { value: 'once', label: 'Just done' },
            { value: 'count', label: 'Count to a goal' },
          ]}
          value={counts ? 'count' : 'once'}
          onChange={(v) => setCounts(v === 'count')}
        />
        {counts && (
          <div className="mt-4 space-y-4">
            <NumericKeypadStepper label="Goal for a day" value={target} step={target < 1 ? 0.5 : 1} min={0.5} max={MOST_AMOUNT} onChange={setTarget} />
            <SingleChips
              label="What to count"
              options={[...UNITS.map((u) => ({ value: u, label: u })), { value: OTHER, label: 'something else' }]}
              value={ownUnit === null ? unit : OTHER}
              onChange={(v) => {
                setOwnUnit(v === OTHER ? '' : null);
                if (v !== OTHER) setUnit(v);
              }}
            />
            {ownUnit !== null && (
              <div>
                <label htmlFor={unitId} className="block mb-1.5 text-[0.875rem] text-ink-dim">
                  Counted in
                </label>
                <input
                  id={unitId}
                  type="text"
                  value={ownUnit}
                  maxLength={UNIT_LIMIT}
                  autoComplete="off"
                  autoCapitalize="none"
                  placeholder="push-ups"
                  onChange={(e) => setOwnUnit(e.target.value)}
                  className="mf-field w-full"
                />
              </div>
            )}
            <NumericKeypadStepper label="One tap adds" value={step} step={step < 1 ? 0.5 : 1} min={0.5} max={MOST_AMOUNT} onChange={setStep} />
          </div>
        )}
        {keepsPast && (
          <p className="mt-3 text-[0.875rem] text-ink-dim">
            A new goal counts from today. The days before keep the one they had.
          </p>
        )}
      </Part>

      <Part title="Remind me">
        {reminders.length > 0 && (
          <ul className="mb-3 space-y-2.5">
            {reminders.map((time, i) => (
              <li key={i} className="flex items-center gap-2.5">
                <input
                  type="time"
                  aria-label={`Reminder ${i + 1}`}
                  value={time}
                  onChange={(e) => setReminders(reminders.map((t, at) => (at === i ? e.target.value : t)))}
                  className="mf-field flex-1 min-w-0"
                />
                <button
                  type="button"
                  aria-label={`Remove reminder ${i + 1}`}
                  onClick={() => setReminders(reminders.filter((_, at) => at !== i))}
                  className="mf-press mf-chip mf-chip-icon"
                >
                  <X className="w-5 h-5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {reminders.length < MOST_REMINDERS && (
          <button
            type="button"
            onClick={() => setReminders([...reminders, nextTime(reminderTimes)])}
            className="mf-press mf-chip min-h-12"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add a time
          </button>
        )}
        <p className="mt-3 text-[0.875rem] text-ink-dim">
          From then on it waits at the top of Today until it’s done. You see it when you open the app. Your phone
          won’t ring or show a notification.
        </p>
      </Part>

      <Part title="Category">
        <SingleChips
          label="Category"
          options={[
            { value: '', label: 'None' },
            ...[...READY_CATEGORIES, ...ownCategories].map((c) => ({ value: `=${c}`, label: c })),
            { value: OTHER, label: 'New one' },
          ]}
          value={newCategory !== null ? OTHER : category && `=${category}`}
          onChange={(v) => {
            setNewCategory(v === OTHER ? '' : null);
            if (v !== OTHER) setCategory(v.slice(1));
          }}
        />
        {newCategory !== null && (
          <div className="mt-4">
            <label htmlFor={categoryId} className="block mb-1.5 text-[0.875rem] text-ink-dim">
              Name of the category
            </label>
            <input
              id={categoryId}
              type="text"
              value={newCategory}
              maxLength={CATEGORY_LIMIT}
              autoComplete="off"
              placeholder="Family"
              onChange={(e) => setNewCategory(e.target.value)}
              className="mf-field w-full"
            />
          </div>
        )}
      </Part>

      <Part title="Color">
        <div role="group" aria-label="Color" className="flex flex-wrap gap-2.5">
          {Object.entries(HABIT_COLORS).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-label={label}
              aria-pressed={color === key}
              onClick={() => setColor(key)}
              className={`mf-press w-11 h-11 rounded-full cursor-pointer ${
                color === key ? 'ring-[3px] ring-ink ring-offset-[3px] ring-offset-surface-1' : ''
              }`}
              style={{ backgroundColor: habitColor(key) }}
            />
          ))}
        </div>
      </Part>

      <Part title="Icon">
        <div role="group" aria-label="Icon" className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-2">
          {Object.entries(HABIT_ICONS).map(([key, { label, icon: Icon }]) => (
            <button
              key={key}
              type="button"
              aria-label={label}
              aria-pressed={icon === key}
              onClick={() => setIcon(key)}
              className={`mf-press h-12 rounded-[14px] flex items-center justify-center cursor-pointer ${
                icon === key ? 'text-on-ink' : 'bg-ink/8 text-ink'
              }`}
              style={icon === key ? { backgroundColor: habitColor(color) } : undefined}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
            </button>
          ))}
        </div>
      </Part>

      <button type="submit" disabled={!ready} className="mf-press mf-btn-white w-full min-h-[52px]">
        {saveLabel}
      </button>
    </form>
  );
};
