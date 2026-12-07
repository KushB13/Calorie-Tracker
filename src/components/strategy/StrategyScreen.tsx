import React, { useMemo, useState } from 'react';
import { MoreVertical, ShieldCheck } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { MacroColumnsGrid } from '@/components/ui/MacroColumnsGrid';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { WeeklyCheckInModal } from '@/components/nutrition/WeeklyCheckInModal';
import { computeAdaptiveTDEE } from '@/lib/adaptiveEngine';
import { formatShortDate } from '@/utils/date';
import type { ProgramMode } from '@/types';

export interface StrategyScreenProps {
  onOpenProfile: () => void;
  onOpenAnalytics: () => void;
}

/**
 * Exact MacroFactor STRATEGY screen (Screenshot 21):
 * - Wide extended display "STRATEGY" header + circular ⋮ button
 * - Hero centered pure-white circular "CHECK IN / it's time" button
 * - "In Progress" dark section with Coached Program card & 7-day stacked blue/coral/yellow/green macro columns
 */
export const StrategyScreen: React.FC<StrategyScreenProps> = ({
  onOpenProfile,
  onOpenAnalytics,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const checkIns = useAppStore((s) => s.checkIns);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const updateProgramMode = useAppStore((s) => s.updateProgramMode);
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);

  const [checkInOpen, setCheckInOpen] = useState(false);

  const adaptive = useMemo(
    () =>
      computeAdaptiveTDEE({
        userDoc,
        dailyLogs,
        biometrics,
        endDateKey: selectedDate,
        lookbackDays: 14,
      }),
    [userDoc, dailyLogs, biometrics, selectedDate]
  );

  const modeTitle =
    userDoc.programMode === 'coached'
      ? 'Coached Program'
      : userDoc.programMode === 'collaborative'
        ? 'Collaborative Program'
        : 'Manual Program';

  const updateManualMacro = (field: 'calories' | 'proteinG' | 'carbsG' | 'fatG', val: number) => {
    const next = { ...userDoc.macroTargets, [field]: Math.max(0, Math.round(val)) };
    if (field !== 'calories') {
      next.calories = Math.max(
        next.safetyFloorKcal || 1200,
        next.proteinG * 4 + next.carbsG * 4 + next.fatG * 9
      );
    }
    saveUserDocument({ ...userDoc, macroTargets: next });
  };

  const recentCheckIns = Object.values(checkIns)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Upper Matte Charcoal Stage (#1B1B1B) with Hero White CHECK IN Circle */}
      <div className="bg-[#1B1B1B] px-5 pt-5 pb-8">
        <header className="flex items-center justify-between mb-8">
          <h1 className="mf-display-title text-[21px]">STRATEGY</h1>
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Program & Profile Settings"
            className="w-10 h-10 rounded-full bg-[#2B2B2B] hover:bg-[#363636] flex items-center justify-center text-white cursor-pointer"
          >
            <MoreVertical className="w-5 h-5" />
          </button>
        </header>

        {/* Giant Centered Pure-White CHECK IN Circle (Screenshot 21) */}
        <div className="flex justify-center py-3">
          <button
            type="button"
            onClick={() => setCheckInOpen(true)}
            className="w-[184px] h-[184px] rounded-full bg-white hover:opacity-95 active:scale-[0.97] transition-all shadow-[0_14px_40px_rgba(0,0,0,0.45)] flex flex-col items-center justify-center text-center cursor-pointer px-4"
          >
            <span className="mf-display-title text-[17px] !text-[#111111] tracking-[0.01em]">
              CHECK IN
            </span>
            <span className="text-[14px] text-[#7A7A7A] mt-1 font-medium">it&apos;s time</span>
          </button>
        </div>
      </div>

      {/* Lower Deep Dark Section (#121212) — "In Progress" */}
      <div className="flex-1 bg-[#121212] px-4 pt-5 pb-6 space-y-5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[19px] font-bold text-white">In Progress</h2>
          <button
            type="button"
            onClick={onOpenAnalytics}
            className="text-[13px] text-[#D4D4D4] underline underline-offset-4 cursor-pointer"
          >
            Weight Trend
          </button>
        </div>

        {/* Coached Program Card with 7-Day Stacked Macro Columns */}
        <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-[#2C2C2C] space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[18px] font-semibold text-white">{modeTitle}</div>
              <div className="text-[12.5px] text-[#9E9E9E] mt-0.5">
                {formatShortDate(selectedDate)} – Active • TDEE{' '}
                <span className="font-mono-telemetry text-[#D4D4D4]">
                  {adaptive.estimatedTDEE.toLocaleString()} kcal
                </span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#2B2B2B] text-[11px] font-mono-telemetry text-[#5B9DF9]">
              {userDoc.activePlan.checkInDay}s
            </span>
          </div>

          <MacroColumnsGrid
            macroTargets={userDoc.macroTargets}
            calorieCyclingEnabled={userDoc.activePlan.calorieCyclingEnabled}
            splitDays={userDoc.activePlan.splitDays}
          />
        </div>

        {/* Program Mode Switcher (Coached / Collaborative / Manual) */}
        <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-[#2C2C2C] space-y-3">
          <div className="text-[14px] font-semibold text-white">Program Style</div>
          <SegmentedControl<ProgramMode>
            fullWidth
            size="sm"
            value={userDoc.programMode}
            onChange={updateProgramMode}
            options={[
              { value: 'coached', label: 'Coached' },
              { value: 'collaborative', label: 'Collaborative' },
              { value: 'manual', label: 'Manual' },
            ]}
          />

          {(userDoc.programMode === 'collaborative' || userDoc.programMode === 'manual') && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              {[
                { k: 'proteinG' as const, label: 'Protein (g)', val: userDoc.macroTargets.proteinG },
                { k: 'fatG' as const, label: 'Fat (g)', val: userDoc.macroTargets.fatG },
                { k: 'carbsG' as const, label: 'Carbs (g)', val: userDoc.macroTargets.carbsG },
                { k: 'calories' as const, label: 'Calories', val: userDoc.macroTargets.calories },
              ].map((f) => (
                <div key={f.k} className="p-2.5 rounded-xl bg-[#262626] border border-[#343434]">
                  <label className="text-[10px] uppercase text-[#9E9E9E] block mb-1">
                    {f.label}
                  </label>
                  <input
                    type="number"
                    value={f.val}
                    onChange={(e) => updateManualMacro(f.k, Number(e.target.value))}
                    className="w-full h-8 px-2 rounded-lg bg-[#161616] font-mono-telemetry text-[13px] text-white"
                  />
                </div>
              ))}
            </div>
          )}

          {userDoc.macroTargets.safetyFloorKcal && (
            <div className="flex items-center gap-2 text-[11.5px] text-[#9E9E9E] pt-1">
              <ShieldCheck className="w-4 h-4 text-[#50B87F] shrink-0" />
              <span>
                Calorie floor protected at {userDoc.macroTargets.safetyFloorKcal} kcal/day
              </span>
            </div>
          )}
        </div>

        {/* Recent Check-In Snapshots */}
        {recentCheckIns.length > 0 && (
          <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-[#2C2C2C] space-y-2.5">
            <div className="text-[14px] font-semibold text-white">Check-In History</div>
            {recentCheckIns.map((ci) => (
              <div
                key={ci.date}
                className="flex items-center justify-between text-[12px] font-mono-telemetry py-1.5 border-b border-[#2A2A2A] last:border-0"
              >
                <span className="text-[#D4D4D4]">{formatShortDate(ci.date)}</span>
                <span className="text-[#A882F6]">
                  {ci.previousTDEE} → {ci.newTDEE} kcal
                </span>
                <span className="capitalize text-[#50B87F]">{ci.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <WeeklyCheckInModal open={checkInOpen} onClose={() => setCheckInOpen(false)} />
    </div>
  );
};
