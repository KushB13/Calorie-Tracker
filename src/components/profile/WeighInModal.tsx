import React, { useEffect, useState } from 'react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { HorizontalRulerDial } from '@/components/ui/HorizontalRulerDial';
import { useAppStore } from '@/store/useAppStore';
import { computeEmaWeightSeries } from '@/lib/adaptiveEngine';
import {
  CM_TO_IN,
  displayWeightValue,
  IN_TO_CM,
  parseWeightInputToKg,
  roundCanonicalKg,
  weightUnitLabel,
} from '@/utils/units';

export interface WeighInModalProps {
  open: boolean;
  onClose: () => void;
}

export const WeighInModal: React.FC<WeighInModalProps> = ({ open, onClose }) => {
  const userDoc = useAppStore((s) => s.userDoc);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const biometrics = useAppStore((s) => s.biometrics);
  const saveBiometricEntry = useAppStore((s) => s.saveBiometricEntry);

  const unitSystem = userDoc?.profile.unitSystem || 'imperial';
  const existing = biometrics[selectedDate];
  const fallbackKg = existing?.scaleWeightKg || userDoc?.profile.currentWeightKg || 78;

  // Canonical metric kg state (zero rounding drift on unit toggles)
  const [weightKg, setWeightKg] = useState<number>(() => roundCanonicalKg(fallbackKg));
  const [bodyFatPct, setBodyFatPct] = useState<string>(
    existing?.bodyFatPct ? String(existing.bodyFatPct) : ''
  );
  const [waistDisp, setWaistDisp] = useState<string>(
    existing?.measurements?.waistCm
      ? (
          unitSystem === 'imperial'
            ? existing.measurements.waistCm * CM_TO_IN
            : existing.measurements.waistCm
        ).toFixed(1)
      : ''
  );
  const [armDisp, setArmDisp] = useState<string>(
    existing?.measurements?.armCm
      ? (
          unitSystem === 'imperial'
            ? existing.measurements.armCm * CM_TO_IN
            : existing.measurements.armCm
        ).toFixed(1)
      : ''
  );
  const [notes, setNotes] = useState(existing?.notes || '');

  useEffect(() => {
    if (!open) return;
    const entry = biometrics[selectedDate];
    setWeightKg(roundCanonicalKg(entry?.scaleWeightKg || userDoc?.profile.currentWeightKg || 78));
    setBodyFatPct(entry?.bodyFatPct ? String(entry.bodyFatPct) : '');
    setWaistDisp(
      entry?.measurements?.waistCm
        ? (
            unitSystem === 'imperial'
              ? entry.measurements.waistCm * CM_TO_IN
              : entry.measurements.waistCm
          ).toFixed(1)
        : ''
    );
    setArmDisp(
      entry?.measurements?.armCm
        ? (
            unitSystem === 'imperial'
              ? entry.measurements.armCm * CM_TO_IN
              : entry.measurements.armCm
          ).toFixed(1)
        : ''
    );
    setNotes(entry?.notes || '');
  }, [open, selectedDate, biometrics, userDoc?.profile.currentWeightKg, unitSystem]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const scaleWeightKg = roundCanonicalKg(weightKg);
    const measurements: Record<string, number> = { ...(existing?.measurements || {}) };
    if (waistDisp && !Number.isNaN(parseFloat(waistDisp))) {
      measurements.waistCm =
        Math.round(
          (unitSystem === 'imperial' ? parseFloat(waistDisp) * IN_TO_CM : parseFloat(waistDisp)) * 10
        ) / 10;
    }
    if (armDisp && !Number.isNaN(parseFloat(armDisp))) {
      measurements.armCm =
        Math.round(
          (unitSystem === 'imperial' ? parseFloat(armDisp) * IN_TO_CM : parseFloat(armDisp)) * 10
        ) / 10;
    }

    const draft = {
      date: selectedDate,
      scaleWeightKg,
      bodyFatPct: bodyFatPct ? parseFloat(bodyFatPct) : existing?.bodyFatPct,
      measurements,
      progressPhotoRef: existing?.progressPhotoRef,
      notes: notes.trim() || undefined,
      updatedAt: Date.now(),
    };

    const nextSeries = computeEmaWeightSeries(
      { ...biometrics, [selectedDate]: draft },
      selectedDate,
      30
    );
    const todayEma = nextSeries.find((p) => p.date === selectedDate)?.emaTrendWeightKg;

    saveBiometricEntry({
      ...draft,
      emaTrendWeightKg: todayEma ?? scaleWeightKg,
    });
    onClose();
  };

  const wtDisp = displayWeightValue(weightKg, unitSystem, 1);

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Log Weigh-In"
      subtitle={`${selectedDate} • Updates EMA Trend Weight (α = 0.13)`}
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="p-3 rounded-2xl bg-[#222222] border border-[#2E2E2E]">
          <HorizontalRulerDial
            label={`SCALE WEIGHT (${weightUnitLabel(unitSystem).toUpperCase()})`}
            value={wtDisp}
            onChange={(val) => setWeightKg(parseWeightInputToKg(val, unitSystem))}
            min={unitSystem === 'imperial' ? 40 : 18}
            max={unitSystem === 'imperial' ? 450 : 205}
            step={unitSystem === 'imperial' ? 0.5 : 0.2}
            unit={weightUnitLabel(unitSystem)}
            accentColor="#65C486"
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="type-micro-label block mb-1">BODY FAT %</label>
            <input
              type="number"
              step="0.1"
              placeholder="Optional"
              value={bodyFatPct}
              onChange={(e) => setBodyFatPct(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#222222] border border-[#343434] font-mono-telemetry text-[13px] text-white placeholder:text-[#7A7A7A]"
            />
          </div>
          <div>
            <label className="type-micro-label block mb-1">
              WAIST ({unitSystem === 'imperial' ? 'IN' : 'CM'})
            </label>
            <input
              type="number"
              step="0.1"
              placeholder="Optional"
              value={waistDisp}
              onChange={(e) => setWaistDisp(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#222222] border border-[#343434] font-mono-telemetry text-[13px] text-white placeholder:text-[#7A7A7A]"
            />
          </div>
          <div>
            <label className="type-micro-label block mb-1">
              ARM ({unitSystem === 'imperial' ? 'IN' : 'CM'})
            </label>
            <input
              type="number"
              step="0.1"
              placeholder="Optional"
              value={armDisp}
              onChange={(e) => setArmDisp(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#222222] border border-[#343434] font-mono-telemetry text-[13px] text-white placeholder:text-[#7A7A7A]"
            />
          </div>
        </div>

        <div>
          <label className="type-micro-label block mb-1">NOTES</label>
          <input
            type="text"
            placeholder="Morning fasted, post-training day, etc."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full h-10 px-3 rounded-xl bg-[#222222] border border-[#343434] text-[13px] text-white placeholder:text-[#7A7A7A]"
          />
        </div>

        <button
          type="submit"
          className="w-full h-12 mf-btn-white text-[14.5px] cursor-pointer"
        >
          Save Weigh-In
        </button>
      </form>
    </BottomSheetModal>
  );
};
