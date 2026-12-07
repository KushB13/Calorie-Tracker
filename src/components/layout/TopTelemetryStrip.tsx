import React from 'react';
import { Cloud, CloudOff, Database, RefreshCw } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import {
  formatDayNumber,
  formatWeekdayShort,
  getDayOfWeekIndex,
  getLocalDateWindow,
  toLocalDateKey,
} from '@/utils/date';
import { getTargetMacrosForDate } from '@/lib/adaptiveEngine';

export const TopTelemetryStrip: React.FC = () => {
  const userDoc = useAppStore((s) => s.userDoc);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const setSelectedDate = useAppStore((s) => s.setSelectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const workouts = useAppStore((s) => s.workouts);
  const syncStatus = useAppStore((s) => s.syncStatus);

  const todayKey = toLocalDateKey();
  const weekDays = getLocalDateWindow(todayKey, 7);

  const scheduledSplit = userDoc?.activePlan.splitDays.find(
    (d) => d.dayOfWeek === getDayOfWeekIndex(selectedDate)
  );
  const hasWorkoutLogged = Object.values(workouts).some((w) => w.date === selectedDate);
  const isTrainingDay = Boolean(scheduledSplit || hasWorkoutLogged);

  const goalTagMap = {
    fat_loss: 'Cut',
    body_recomp: 'Recomp',
    muscle_gain: 'Lean Bulk',
    maintenance: 'Maintenance',
    athletic: 'Athletic',
  } as const;
  const goalTag = userDoc ? goalTagMap[userDoc.activePlan.goal] : 'Telemetry';

  const modeBadge = userDoc
    ? scheduledSplit
      ? `${goalTag} • Training Day • ${scheduledSplit.name}${
          userDoc.activePlan.calorieCyclingEnabled
            ? ` • +${userDoc.activePlan.trainingDayDeltaKcal} kcal`
            : ''
        }`
      : `${goalTag} • ${getTargetMacrosForDate(userDoc, isTrainingDay).modeLabel}`
    : 'Obsidian Telemetry';

  const syncChip = {
    synced: { icon: Cloud, label: 'Synced', color: 'text-[#10B981]' },
    syncing: { icon: RefreshCw, label: 'Syncing', color: 'text-[#00D2FF]' },
    offline_cached: { icon: CloudOff, label: 'Offline Cached', color: 'text-[#94A3B8]' },
    demo_local: { icon: Database, label: 'Demo Local', color: 'text-[#A78BFA]' },
  }[syncStatus];

  const SyncIcon = syncChip.icon;

  return (
    <div className="sticky top-0 z-20 obsidian-glass border-b border-white/[0.07]">
      <div className="max-w-6xl mx-auto px-4 py-2.5 space-y-2.5">
        {/* Top Row: Metabolic Mode Badge + Sync Status Pill */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: isTrainingDay ? '#818CF8' : '#00D2FF' }}
            />
            <span className="text-[12px] font-medium text-[#E5E7EB] truncate">{modeBadge}</span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#161920] border border-white/[0.06] shrink-0">
            <SyncIcon
              className={`w-3 h-3 ${syncChip.color} ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
            />
            <span className={`text-[11px] font-mono-telemetry ${syncChip.color}`}>
              {syncChip.label}
            </span>
          </div>
        </div>

        {/* 7-Day Horizontal Local Date Strip with Completion Dots */}
        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((dateKey) => {
            const active = dateKey === selectedDate;
            const isToday = dateKey === todayKey;
            const log = dailyLogs[dateKey];
            const hasFood = Boolean(log && log.dailyTotals.calories > 0);
            const hasWorkout = Object.values(workouts).some((w) => w.date === dateKey);

            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => setSelectedDate(dateKey)}
                className={`flex flex-col items-center py-1.5 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#1F232D] border-[#00D2FF]/50 text-[#F9FAFB]'
                    : 'bg-[#0E1014]/60 border-white/[0.05] text-[#8E95A2] hover:bg-[#161920]'
                }`}
              >
                <span className="text-[10px] uppercase tracking-wider font-semibold">
                  {isToday ? 'Today' : formatWeekdayShort(dateKey)}
                </span>
                <span className="text-[14px] font-bold font-mono-telemetry mt-0.5">
                  {formatDayNumber(dateKey)}
                </span>
                <div className="flex items-center gap-1 mt-1 h-1.5">
                  {hasFood && <span className="w-1.5 h-1.5 rounded-full bg-[#00D2FF]" />}
                  {hasWorkout && <span className="w-1.5 h-1.5 rounded-full bg-[#818CF8]" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
