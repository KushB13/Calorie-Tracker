import React, { useState } from 'react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { useAppStore } from '@/store/useAppStore';
import { computeEmaWeightSeries } from '@/lib/adaptiveEngine';
import {
  CM_TO_IN,
  displayWeightValue,
  IN_TO_CM,
  parseWeightInputToKg,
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

  const [weightDisp, setWeightDisp] = useState<number>(() =>
    displayWeightValue(fallbackKg, unitSystem, 1)
  );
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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const scaleWeightKg = Math.round(parseWeightInputToKg(weightDisp, unitSystem) * 100) / 100;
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

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Log Scale Weight & Measurements"
      subtitle={`Date: ${selectedDate} • Updates EMA Trend Weight (α = 0.13)`}
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="flex justify-center py-2">
          <NumericKeypadStepper
            label={`SCALE WEIGHT (${weightUnitLabel(unitSystem).toUpperCase()})`}
            value={weightDisp}
            onChange={setWeightDisp}
            step={unitSystem === 'imperial' ? 0.2 : 0.1}
            min={30}
            max={500}
            unit={weightUnitLabel(unitSystem)}
            decimals={1}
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
              className="w-full h-10 px-3 rounded-xl bg-[#161920] border border-white/[0.07] font-mono-telemetry text-[13px] text-[#F9FAFB]"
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
              className="w-full h-10 px-3 rounded-xl bg-[#161920] border border-white/[0.07] font-mono-telemetry text-[13px] text-[#F9FAFB]"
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
              className="w-full h-10 px-3 rounded-xl bg-[#161920] border border-white/[0.07] font-mono-telemetry text-[13px] text-[#F9FAFB]"
            />
          </div>
        </div>

        <div>
          <label className="type-micro-label block mb-1">NOTES</label>
          <input
            type="text"
            placeholder="Morning fasted, post-high-carb day, etc."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full h-10 px-3 rounded-xl bg-[#161920] border border-white/[0.07] text-[13px] text-[#F9FAFB]"
          />
        </div>

        <button
          type="submit"
          className="w-full h-11 rounded-xl bg-[#00D2FF] hover:bg-[#1AD9FF] text-[#050507] font-semibold text-[14px] cursor-pointer"
        >
          Save Biometric Entry
        </button>
      </form>
    </BottomSheetModal>
  );
};
