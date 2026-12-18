import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { getTargetMacrosForDate } from '@/lib/adaptiveEngine';
import {
  addDaysToLocalKey,
  formatDayNumber,
  formatRelativeDayLabel,
  getDayOfWeekIndex,
  getMondayWeekKeys,
  parseLocalDateKey,
  toLocalDateKey,
} from '@/utils/date';

const PILL_W = 44;
const PILL_H = 58;
const RING = 3;

/**
 * Food Log date stepper (`< Today >`) and 7-day oval pill strip (docs/design.md §8 FOOD LOG).
 * Both change the app's shared `selectedDate`, which the Food Log and Food Logger sheet use.
 * Future days can't be selected.
 */
export const FoodLogDateNav: React.FC = () => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const setSelectedDate = useAppStore((s) => s.setSelectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const workouts = useAppStore((s) => s.workouts);

  const todayKey = toLocalDateKey();
  const canGoForward = selectedDate < todayKey;
  const weekKeys = useMemo(() => getMondayWeekKeys(selectedDate), [selectedDate]);

  const progressByDate = useMemo(() => {
    const out: Record<string, number> = {};
    for (const dateKey of weekKeys) {
      const isTrainingDay =
        userDoc.activePlan.splitDays.some((d) => d.dayOfWeek === getDayOfWeekIndex(dateKey)) ||
        Object.values(workouts).some((w) => w.date === dateKey);
      const target = getTargetMacrosForDate(userDoc, isTrainingDay).calories;
      const consumed = dailyLogs[dateKey]?.dailyTotals.calories ?? 0;
      out[dateKey] = Math.min(1, Math.max(0, consumed / Math.max(1, target)));
    }
    return out;
  }, [weekKeys, userDoc, workouts, dailyLogs]);

  const stepButton =
    'mf-press w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#343434] flex items-center justify-center text-white cursor-pointer disabled:opacity-35 disabled:cursor-default';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          aria-label="Previous day"
          onClick={() => setSelectedDate(addDaysToLocalKey(selectedDate, -1))}
          className={stepButton}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span
          aria-live="polite"
          data-testid="food-log-date"
          className="min-w-[120px] text-center text-[15px] font-semibold text-white tabular-telemetry"
        >
          {formatRelativeDayLabel(selectedDate, todayKey)}
        </span>
        <button
          type="button"
          aria-label="Next day"
          disabled={!canGoForward}
          onClick={() => setSelectedDate(addDaysToLocalKey(selectedDate, 1))}
          className={stepButton}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      <div role="group" aria-label="Week" className="flex items-start justify-between">
        {weekKeys.map((dateKey) => {
          const active = dateKey === selectedDate;
          const isFuture = dateKey > todayKey;
          const pct = Math.round((progressByDate[dateKey] ?? 0) * 100);
          const dayLetter = parseLocalDateKey(dateKey)
            .toLocaleDateString('en-US', { weekday: 'narrow' });
          const fullLabel = parseLocalDateKey(dateKey).toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          });
          return (
            <div key={dateKey} className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                disabled={isFuture}
                aria-pressed={active}
                aria-label={`${fullLabel}, ${pct}% of calorie target`}
                onClick={() => setSelectedDate(dateKey)}
                className="mf-press relative flex flex-col items-center justify-center cursor-pointer disabled:cursor-default disabled:opacity-40"
                style={{ width: PILL_W, height: PILL_H }}
              >
                <svg
                  aria-hidden="true"
                  className="absolute inset-0"
                  width={PILL_W}
                  height={PILL_H}
                  viewBox={`0 0 ${PILL_W} ${PILL_H}`}
                >
                  <rect
                    x={RING / 2}
                    y={RING / 2}
                    width={PILL_W - RING}
                    height={PILL_H - RING}
                    rx={(PILL_W - RING) / 2}
                    fill={active ? '#2B2B2B' : 'transparent'}
                    stroke="#2B2B2B"
                    strokeWidth={RING}
                  />
                  {pct > 0 && (
                    <rect
                      x={RING / 2}
                      y={RING / 2}
                      width={PILL_W - RING}
                      height={PILL_H - RING}
                      rx={(PILL_W - RING) / 2}
                      fill="none"
                      stroke="var(--color-calories)"
                      strokeWidth={RING}
                      strokeLinecap="round"
                      pathLength={100}
                      strokeDasharray={`${pct} 100`}
                      style={{ transition: 'stroke-dasharray var(--dur-data) var(--ease-data-flow)' }}
                    />
                  )}
                </svg>
                <span className="relative text-[12px] font-bold text-[#B0B0B0]">{dayLetter}</span>
                <span className="relative text-[12px] font-bold text-white tabular-telemetry">
                  {formatDayNumber(dateKey)}
                </span>
              </button>
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-white' : 'bg-transparent'}`}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
