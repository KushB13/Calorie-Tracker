import React, { useId, useState } from 'react';
import { HABIT_ICONS, type HabitIdea } from '@/components/habits/habitLook';
import { MultiChips, SingleChips } from '@/components/onboarding/AnswerChips';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { HABIT_COLORS, habitColor } from '@/lib/habitColors';
import { WEEKDAYS } from '@/lib/ownHabits';
import type { HabitRepeat } from '@/types';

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
  /** Said under "How often" when changing it recounts the streak */
  recounts?: boolean;
  onSave: (habit: HabitIdea) => void;
}> = ({ start, saveLabel, recounts, onSave }) => {
  const nameId = useId();
  const [name, setName] = useState(start.name);
  const [icon, setIcon] = useState(start.icon);
  const [color, setColor] = useState(start.color);
  const [often, setOften] = useState<Often>(start.repeat.kind === 'times' ? start.repeat.per : start.repeat.kind);
  const [days, setDays] = useState<string[]>(
    start.repeat.kind === 'weekdays' ? start.repeat.days.map(String) : ['1', '3', '5']
  );
  const [times, setTimes] = useState(start.repeat.kind === 'times' ? start.repeat.times : 3);

  const ready = name.trim() !== '' && (often !== 'weekdays' || days.length > 0);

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
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSave({ name: name.trim(), icon, color, repeat: repeat() });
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
        {recounts && (
          <p className="mt-3 text-[0.875rem] text-ink-dim">Changing this counts your streak again, with the new goal.</p>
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
