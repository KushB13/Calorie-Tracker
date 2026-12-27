import React, { useState } from 'react';
import { Minus } from 'lucide-react';
import { WaterLevel } from '@/components/strata/WaterLevel';
import { CountUp } from '@/components/ui/CountUp';
import { useAppStore } from '@/store/useAppStore';
import {
  computeHydrationProgress,
  getHydrationPresets,
  getHydrationStepMl,
  parseCustomWaterAmountToMl,
  resolveDailyWaterTargetMl,
  resolveSavedWaterGoalMl,
} from '@/lib/hydrationEngine';
import { formatWater, mlToFlOz, waterUnitLabel } from '@/utils/units';

/** Water as a level that rises through the lowest ground of the day. */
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
    const clamped = resolveSavedWaterGoalMl(
      parseFloat(goalDraft),
      progress.targetMl,
      targetDisplay,
      unitSystem
    );
    if (clamped <= 0) return;
    saveUserDocument({
      ...userDoc,
      profile: {
        ...userDoc.profile,
        waterTargetMl: clamped,
      },
    });
  };

  return (
    <div role="group" aria-label="Water">
      <div className="relative h-40 overflow-hidden">
        <WaterLevel pct={progress.pct} />
        <div className="absolute inset-0 px-5 flex items-end justify-between pb-4">
          <Level pct={progress.pct}>
            <span className="mf-hero !text-current nums block text-[clamp(44px,2.75rem,14.6667*var(--frame-vw))]">
              <CountUp value={progress.currentMl}>
                {(ml) => (unitSystem === 'imperial' ? mlToFlOz(ml) : Math.round(ml))}
              </CountUp>
            </span>
            <span className="block mt-1 text-[0.9375rem] font-semibold nums">
              of {formatWater(progress.targetMl, unitSystem)}
            </span>
          </Level>
        </div>
        <div
          role="progressbar"
          aria-valuenow={progress.pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Water goal progress"
          className="absolute inset-0 pointer-events-none"
        />
      </div>

      <div className="px-5 pt-4 flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => updateWaterMl(selectedDate, -stepMl)}
          disabled={progress.currentMl <= 0}
          aria-label={`Remove ${formatWater(stepMl, unitSystem)}`}
          className="mf-press mf-chip mf-chip-icon disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Minus className="w-4 h-4" />
        </button>
        {presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => updateWaterMl(selectedDate, preset.deltaMl)}
            className="mf-press mf-chip nums px-3"
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setCustomOpen((v) => !v)}
          aria-expanded={customOpen}
          className="mf-press mf-chip px-3"
        >
          Other
        </button>
      </div>

      {customOpen && (
        <div className="px-5 pt-4 space-y-3 mf-settle-in">
          {(
            [
              {
                onSubmit: handleAddCustom,
                label: `Amount to add (${unitLabel})`,
                value: customDraft,
                set: setCustomDraft,
                cta: 'Add',
              },
              {
                onSubmit: handleSaveGoal,
                label: `Daily goal (${unitLabel})`,
                value: goalDraft,
                set: setGoalDraft,
                cta: 'Save goal',
              },
            ] as const
          ).map((f) => (
            <form key={f.cta} onSubmit={f.onSubmit} className="flex items-end gap-2">
              <label className="flex-1 min-w-0 text-[0.875rem] text-ink-dim">
                {f.label}
                <input
                  type="number"
                  inputMode="decimal"
                  min={1}
                  step="any"
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  className="mt-1.5 w-full mf-field nums"
                />
              </label>
              <button type="submit" className="mf-press mf-chip min-h-12">
                {f.cta}
              </button>
            </form>
          ))}
        </div>
      )}
    </div>
  );
};

/** Text that stays readable whether it stands in the water or above it. */
const Level: React.FC<{ pct: number; children: React.ReactNode }> = ({ pct, children }) => (
  <div className={pct >= 62 ? 'text-on-ink' : pct >= 6 ? 'self-start pt-3 text-ink' : 'text-ink'}>
    {children}
  </div>
);
