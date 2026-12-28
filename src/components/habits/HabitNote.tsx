import React, { useId, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import type { Habit } from '@/types';

const NOTE_LIMIT = 280;

/** A short note on any day up to today. */
export const HabitNote: React.FC<{ habit: Habit; day: string; todayKey: string; onDone: () => void }> = ({
  habit,
  day: startDay,
  todayKey,
  onDone,
}) => {
  const setHabitNote = useAppStore((s) => s.setHabitNote);
  const id = useId();
  const [day, setDay] = useState(startDay);
  /** What was typed for each day, so choosing another day loses nothing */
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const ready = day !== '' && day <= todayKey;
  const saved = habit.notes?.[day] ?? '';
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        for (const [date, text] of Object.entries(drafts)) setHabitNote(habit.id, date, text);
        onDone();
      }}
    >
      <div>
        <label htmlFor={`${id}-day`} className="block mb-2.5 text-[1rem] font-semibold text-ink">
          Day
        </label>
        <input
          id={`${id}-day`}
          type="date"
          value={day}
          max={todayKey}
          onChange={(e) => setDay(e.target.value)}
          className="mf-field w-full"
        />
      </div>
      <div>
        <label htmlFor={`${id}-note`} className="block mb-2.5 text-[1rem] font-semibold text-ink">
          Note
        </label>
        <textarea
          id={`${id}-note`}
          rows={4}
          maxLength={NOTE_LIMIT}
          disabled={!ready}
          value={drafts[day] ?? saved}
          placeholder="What helped, or got in the way"
          onChange={(e) => setDrafts({ ...drafts, [day]: e.target.value })}
          className="mf-field w-full resize-none"
        />
      </div>
      <div className="flex gap-2.5 big:flex-col">
        <button type="submit" disabled={!ready} className="mf-press mf-btn-white flex-1 min-h-[52px]">
          Save
        </button>
        {saved && (
          <button
            type="button"
            onClick={() => {
              setHabitNote(habit.id, day, '');
              onDone();
            }}
            className="mf-press mf-chip min-h-[52px]"
          >
            Delete note
          </button>
        )}
      </div>
    </form>
  );
};
