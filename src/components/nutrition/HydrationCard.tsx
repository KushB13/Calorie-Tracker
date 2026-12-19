import React, { useState } from 'react';
import { Droplets, Minus, Plus } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import {
  MAX_WATER_TARGET_ML,
  MIN_WATER_TARGET_ML,
  computeHydrationProgress,
  getHydrationPresets,
  getHydrationStepMl,
  parseCustomWaterAmountToMl,
  resolveDailyWaterTargetMl,
} from '@/lib/hydrationEngine';
import { formatWater, mlToFlOz, waterUnitLabel } from '@/utils/units';

export const HydrationCard: React.FC = () => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const updateWaterMl = useAppStore((s) => s.updateWaterMl);
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);

  const unitSystem = userDoc.profile.unitSystem;
  const unitLabel = waterUnitLabel(unitSystem);
  const targetMl = resolveDailyWaterTargetMl(userDoc);
  const waterMl = dailyLogs[selectedDate]?.waterMl || 0;
  const progress = computeHydrationProgress(waterMl, targetMl);
  const presets = getHydrationPresets(unitSystem);
  const stepMl = getHydrationStepMl(unitSystem);

  const targetDisplay = unitSystem === 'imperial' ? mlToFlOz(progress.targetMl) : progress.targetMl;

  const [customOpen, setCustomOpen] = useState(false);
  const [customDraft, setCustomDraft] = useState('');
  const [goalDraft, setGoalDraft] = useState(String(targetDisplay));
  const [prevUnit, setPrevUnit] = useState(unitSystem);
  const [prevTargetMl, setPrevTargetMl] = useState(progress.targetMl);

  if (unitSystem !== prevUnit || progress.targetMl !== prevTargetMl) {
    setPrevUnit(unitSystem);
    setPrevTargetMl(progress.targetMl);
    setGoalDraft(String(targetDisplay));
  }

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const ml = parseCustomWaterAmountToMl(parseFloat(customDraft), unitSystem);
    if (ml <= 0) return;
    updateWaterMl(selectedDate, ml);
    setCustomDraft('');
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const ml = parseCustomWaterAmountToMl(parseFloat(goalDraft), unitSystem);
    if (ml <= 0) return;
    const clamped = Math.max(MIN_WATER_TARGET_ML, Math.min(MAX_WATER_TARGET_ML, ml));
    saveUserDocument({
      ...userDoc,
      profile: {
        ...userDoc.profile,
        waterTargetMl: clamped,
      },
    });
  };

  return (
    <section
      aria-label="Daily Hydration"
      className="p-3.5 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Droplets className="w-4 h-4 text-[#5B9DF9] shrink-0" aria-hidden="true" />
          <span className="text-[15px] font-semibold text-white">Hydration</span>
        </div>
        <span className="text-[13px] font-semibold tabular-telemetry text-white whitespace-nowrap">
          {formatWater(progress.currentMl, unitSystem)}{' '}
          <span className="text-[#B0B0B0] font-medium">
            / {formatWater(progress.targetMl, unitSystem)}
          </span>
        </span>
      </div>

      <div className="space-y-1.5">
        <div
          role="progressbar"
          aria-valuenow={progress.pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Daily hydration goal progress"
          className="h-2 rounded-full bg-[#2B2B2B] overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-[#5B9DF9] transition-[width] duration-[400ms]"
            style={{
              width: `${progress.pct}%`,
              transitionTimingFunction: 'var(--ease-data-flow)',
            }}
          />
        </div>
        <div className="flex items-center justify-between text-[12px] tabular-telemetry text-[#B0B0B0]">
          <span>{progress.pct}% of daily goal</span>
          <span>
            {progress.remainingMl > 0
              ? `${formatWater(progress.remainingMl, unitSystem)} remaining`
              : 'Goal reached'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => updateWaterMl(selectedDate, -stepMl)}
          disabled={progress.currentMl <= 0}
          aria-label={`Remove ${formatWater(stepMl, unitSystem)}`}
          className="mf-press w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] disabled:opacity-40 text-white inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed shrink-0"
        >
          <Minus className="w-4 h-4" />
        </button>

        {presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => updateWaterMl(selectedDate, preset.deltaMl)}
            className="mf-press min-h-[36px] px-3 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-[13px] font-semibold tabular-telemetry text-white cursor-pointer whitespace-nowrap"
          >
            {preset.label}
          </button>
        ))}

        <button
          type="button"
          onClick={() => setCustomOpen((v) => !v)}
          aria-expanded={customOpen}
          className={`mf-press min-h-[36px] px-3 rounded-full border text-[13px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
            customOpen
              ? 'bg-white text-[#121212] border-white'
              : 'bg-[#2B2B2B] hover:bg-[#343434] border-[#343434] text-white'
          }`}
        >
          Custom
        </button>
      </div>

      {customOpen && (
        <div className="pt-2.5 border-t border-[#2A2A2A] space-y-2.5">
          <form onSubmit={handleAddCustom} className="flex items-center gap-2">
            <input
              type="number"
              inputMode="decimal"
              min={1}
              step="any"
              placeholder={`Amount (${unitLabel})`}
              aria-label={`Custom water amount (${unitLabel})`}
              value={customDraft}
              onChange={(e) => setCustomDraft(e.target.value)}
              className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[#181818] border border-[#343434] text-[14px] tabular-telemetry text-white placeholder:text-[#9E9E9E]"
            />
            <button
              type="submit"
              className="mf-press h-10 px-4 mf-btn-white text-[13px] inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              Add
            </button>
          </form>

          <form onSubmit={handleSaveGoal} className="flex items-center gap-2">
            <input
              type="number"
              inputMode="decimal"
              min={1}
              step="any"
              placeholder={`Goal (${unitLabel})`}
              aria-label={`Daily water goal (${unitLabel})`}
              value={goalDraft}
              onChange={(e) => setGoalDraft(e.target.value)}
              className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[#181818] border border-[#343434] text-[14px] tabular-telemetry text-white placeholder:text-[#9E9E9E]"
            />
            <button
              type="submit"
              className="mf-press h-10 px-3.5 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-[13px] font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              Save Goal
            </button>
          </form>
        </div>
      )}
    </section>
  );
};
