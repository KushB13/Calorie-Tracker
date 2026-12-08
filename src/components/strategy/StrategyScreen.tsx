import React, { useMemo, useState } from 'react';
import { MoreVertical, ShieldCheck, Sparkles } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { MacroColumnsGrid } from '@/components/ui/MacroColumnsGrid';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { HorizontalRulerDial } from '@/components/ui/HorizontalRulerDial';
import { WeeklyCheckInModal } from '@/components/nutrition/WeeklyCheckInModal';
import { SplitArchitectModal } from '@/components/fitness/SplitArchitectModal';
import { computeAdaptiveTDEE, reconcileSafeMacroTargets } from '@/lib/adaptiveEngine';
import { formatShortDate } from '@/utils/date';
import type { ProgramMode } from '@/types';

export interface StrategyScreenProps {
  onOpenProfile: () => void;
  onOpenAnalytics: () => void;
}

type TuneChannel = 'calories' | 'proteinG' | 'fatG' | 'carbsG';

/**
 * Exact MacroFactor STRATEGY screen (Screenshot 21):
 * - Wide extended display "STRATEGY" header + circular ⋮ button
 * - Hero centered pure-white circular "CHECK IN / it's time" button
 * - "In Progress" dark section with Coached Program card & 7-day stacked blue/coral/yellow/green macro columns
 * - Direct gesture-isolated HorizontalRulerDial macro adjusters in Collaborative & Manual modes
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
  const [splitArchitectOpen, setSplitArchitectOpen] = useState(false);
  const [activeChannel, setActiveChannel] = useState<TuneChannel>('calories');
  const [floorNotice, setFloorNotice] = useState<string | null>(null);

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

  const handleTuneMacro = (field: TuneChannel, val: number) => {
    const { macroTargets, floorCapped, safetyFloorKcal } = reconcileSafeMacroTargets(userDoc, {
      [field]: val,
    });
    setFloorNotice(
      floorCapped
        ? `Physiological safety floor active: minimum ${safetyFloorKcal} kcal/day preserved.`
        : null
    );
    saveUserDocument({ ...userDoc, macroTargets });
  };

  const recentCheckIns = Object.values(checkIns)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);

  const tuneMeta: Record<
    TuneChannel,
    { label: string; unit: string; min: number; max: number; step: number; color: string; val: number }
  > = {
    calories: {
      label: 'Daily Calories',
      unit: 'kcal',
      min: userDoc.macroTargets.safetyFloorKcal || 1200,
      max: 5000,
      step: 10,
      color: '#5B9DF9',
      val: userDoc.macroTargets.calories,
    },
    proteinG: {
      label: 'Protein Target',
      unit: 'g',
      min: Math.max(50, Math.round(userDoc.profile.currentWeightKg * 1.1)),
      max: 320,
      step: 2,
      color: '#F5805B',
      val: userDoc.macroTargets.proteinG,
    },
    fatG: {
      label: 'Fat Target',
      unit: 'g',
      min: 30,
      max: 180,
      step: 2,
      color: '#F8D053',
      val: userDoc.macroTargets.fatG,
    },
    carbsG: {
      label: 'Carbs Target',
      unit: 'g',
      min: 20,
      max: 650,
      step: 5,
      color: '#50B87F',
      val: userDoc.macroTargets.carbsG,
    },
  };

  const activeTune = tuneMeta[activeChannel];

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
      <div className="flex-1 bg-[#121212] border-t border-[#262626] px-4 pt-5 pb-6 space-y-5">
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
        <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-4">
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

        {/* Program Mode Switcher (Coached / Collaborative / Manual) + Direct Drag Macro Adjuster */}
        <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="text-[14px] font-semibold text-white">Program Style</div>
            <span className="text-[11px] text-[#9E9E9E]">
              {userDoc.programMode === 'coached'
                ? 'Auto weekly check-ins'
                : 'Swipe rulers to tune live'}
            </span>
          </div>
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
            <div className="space-y-3 pt-1">
              {/* 4 Macro Channel Selector Pills */}
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'calories', short: 'Kcal', val: userDoc.macroTargets.calories, color: '#5B9DF9' },
                    { id: 'proteinG', short: 'Pro', val: `${userDoc.macroTargets.proteinG}g`, color: '#F5805B' },
                    { id: 'fatG', short: 'Fat', val: `${userDoc.macroTargets.fatG}g`, color: '#F8D053' },
                    { id: 'carbsG', short: 'Carb', val: `${userDoc.macroTargets.carbsG}g`, color: '#50B87F' },
                  ] as const
                ).map((ch) => {
                  const selected = activeChannel === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setActiveChannel(ch.id)}
                      className={`p-2 rounded-xl border text-center cursor-pointer transition-all ${
                        selected
                          ? 'bg-[#262626] border-2 border-white'
                          : 'bg-[#181818] border-[#323232] hover:border-[#4A4A4A]'
                      }`}
                    >
                      <div className="text-[10px] uppercase tracking-wider text-[#9E9E9E]">
                        {ch.short}
                      </div>
                      <div
                        className="text-[13px] font-bold font-mono-telemetry mt-0.5"
                        style={{ color: ch.color }}
                      >
                        {ch.val}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Gesture-Isolated Direct Hold-and-Swipe Ruler (Zero White Range Bar) */}
              <div className="p-3 rounded-2xl bg-[#181818] border border-[#2C2C2C]">
                <HorizontalRulerDial
                  compact
                  label={activeTune.label}
                  value={activeTune.val}
                  onChange={(nextVal) => handleTuneMacro(activeChannel, nextVal)}
                  min={activeTune.min}
                  max={activeTune.max}
                  step={activeTune.step}
                  unit={activeTune.unit}
                  accentColor={activeTune.color}
                />
              </div>

              {floorNotice && (
                <div className="p-2.5 rounded-xl bg-[#163360] text-[11.5px] text-white">
                  {floorNotice}
                </div>
              )}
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

        {/* Feature #1: Dynamic AI Split & Program Architect (Intelligence Key) */}
        <button
          type="button"
          onClick={() => setSplitArchitectOpen(true)}
          className="w-full p-4 rounded-2xl bg-[#222222] hover:bg-[#2B2B2B] border border-[#2E2E2E] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#2B2B2B] border border-[#343434] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#A882F6]" />
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-white truncate">
                AI Split &amp; Program Architect
              </div>
              <div className="text-[11.5px] text-[#9E9E9E] truncate">
                {userDoc.activePlan.splitName} • Rebuild dynamically for gear &amp; focus
              </div>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-white text-[#121212] text-[11.5px] font-semibold shrink-0">
            Design
          </span>
        </button>

        {/* Recent Check-In Snapshots */}
        {recentCheckIns.length > 0 && (
          <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-2.5">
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
      <SplitArchitectModal
        open={splitArchitectOpen}
        onClose={() => setSplitArchitectOpen(false)}
      />
    </div>
  );
};
