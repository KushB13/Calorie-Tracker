import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { StrataStream } from '@/components/strata/StrataStream';
import { FOOD_BANDS, buildDayStream } from '@/components/strata/dayStream';
import { getTargetMacrosForDate } from '@/lib/adaptiveEngine';
import { useAppStore } from '@/store/useAppStore';
import {
  addDaysToLocalKey,
  formatRelativeDayLabel,
  getDayOfWeekIndex,
  getLocalDateWindow,
  toLocalDateKey,
} from '@/utils/date';

/**
 * Which day the food log shows: its name with a step either way, and its week as one run of
 * layers. Both change the shared `selectedDate`. Days to come aren't shown.
 */
export const FoodLogDateNav: React.FC<{ summary: string }> = ({ summary }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const setSelectedDate = useAppStore((s) => s.setSelectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const workouts = useAppStore((s) => s.workouts);

  const todayKey = toLocalDateKey();
  const weekEnd = addDaysToLocalKey(selectedDate, 6) < todayKey ? selectedDate : todayKey;
  const week = useMemo(
    () =>
      buildDayStream(
        getLocalDateWindow(weekEnd, 7),
        dailyLogs,
        (key) => {
          const training =
            userDoc.activePlan.splitDays.some((d) => d.dayOfWeek === getDayOfWeekIndex(key)) ||
            Object.values(workouts).some((w) => w.date === key);
          return getTargetMacrosForDate(userDoc, training).calories;
        }
      ),
    [weekEnd, dailyLogs, userDoc, workouts]
  );

  return (
    <div>
      <div className="px-5 flex big:flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div
            aria-live="polite"
            data-testid="food-log-date"
            className="mf-hero nums text-[clamp(40px,2.5rem,13.3333*var(--frame-vw))] max-[359px]:text-[clamp(32px,2rem,10.6667*var(--frame-vw))] whitespace-nowrap"
          >
            {formatRelativeDayLabel(selectedDate, todayKey)}
          </div>
          <p className="mt-2 text-[1rem] text-ink-dim nums">{summary}</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => setSelectedDate(addDaysToLocalKey(selectedDate, -1))}
            className="mf-press mf-chip mf-chip-icon"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Next day"
            disabled={selectedDate >= todayKey}
            onClick={() => setSelectedDate(addDaysToLocalKey(selectedDate, 1))}
            className="mf-press mf-chip mf-chip-icon disabled:opacity-35 disabled:cursor-default"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
      <div className="mt-4">
        <StrataStream
          label="Week"
          bands={FOOD_BANDS}
          days={week}
          height={84}
          selectedKey={selectedDate}
          onSelect={setSelectedDate}
        />
      </div>
    </div>
  );
};
