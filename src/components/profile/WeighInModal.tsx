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
import { formatShortDate } from '@/utils/date';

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

    const waistTrim = waistDisp.trim();
    const waistNum = parseFloat(waistTrim);
    if (waistTrim === '') {
      delete measurements.waistCm;
    } else if (Number.isFinite(waistNum) && waistNum > 0) {
      const waistCm = unitSystem === 'imperial' ? waistNum * IN_TO_CM : waistNum;
      measurements.waistCm = Math.round(Math.max(10, Math.min(250, waistCm)) * 10) / 10;
    }

    const armTrim = armDisp.trim();
    const armNum = parseFloat(armTrim);
    if (armTrim === '') {
      delete measurements.armCm;
    } else if (Number.isFinite(armNum) && armNum > 0) {
      const armCm = unitSystem === 'imperial' ? armNum * IN_TO_CM : armNum;
      measurements.armCm = Math.round(Math.max(5, Math.min(100, armCm)) * 10) / 10;
    }

    const bfTrim = bodyFatPct.trim();
    const bfNum = parseFloat(bfTrim);
    const nextBodyFatPct =
      bfTrim === ''
        ? undefined
        : Number.isFinite(bfNum)
          ? Math.round(Math.max(3, Math.min(70, bfNum)) * 10) / 10
          : existing?.bodyFatPct;

    const draft = {
      date: selectedDate,
      scaleWeightKg,
      bodyFatPct: nextBodyFatPct,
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
  const dateLabel = formatShortDate(selectedDate);

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Log Weigh-In"
      subtitle={`${dateLabel} • Updates EMA Trend Weight (α = 0.13)`}
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="p-3 rounded-2xl bg-[#222222] border border-[#2A2A2A]">
          <HorizontalRulerDial
            label={`SCALE WEIGHT (${weightUnitLabel(unitSystem).toUpperCase()})`}
            value={wtDisp}
            onChange={(val) => setWeightKg(parseWeightInputToKg(val, unitSystem))}
            min={unitSystem === 'imperial' ? 40 : 18}
            max={unitSystem === 'imperial' ? 450 : 205}
            step={unitSystem === 'imperial' ? 0.5 : 0.2}
            unit={weightUnitLabel(unitSystem)}
            accentColor="#50B87F"
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label htmlFor="weighin-bodyfat" className="type-micro-label block mb-1">
              BODY FAT %
            </label>
            <input
              id="weighin-bodyfat"
              type="number"
              step="0.1"
              min={3}
              max={70}
              placeholder="Optional"
              value={bodyFatPct}
              onChange={(e) => setBodyFatPct(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#222222] border border-[#343434] tabular-telemetry text-[13px] text-white placeholder:text-[#9E9E9E]"
            />
          </div>
          <div>
            <label htmlFor="weighin-waist" className="type-micro-label block mb-1">
              WAIST ({unitSystem === 'imperial' ? 'IN' : 'CM'})
            </label>
            <input
              id="weighin-waist"
              type="number"
              step="0.1"
              min={unitSystem === 'imperial' ? 4 : 10}
              max={unitSystem === 'imperial' ? 100 : 250}
              placeholder="Optional"
              value={waistDisp}
              onChange={(e) => setWaistDisp(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#222222] border border-[#343434] tabular-telemetry text-[13px] text-white placeholder:text-[#9E9E9E]"
            />
          </div>
          <div>
            <label htmlFor="weighin-arm" className="type-micro-label block mb-1">
              ARM ({unitSystem === 'imperial' ? 'IN' : 'CM'})
            </label>
            <input
              id="weighin-arm"
              type="number"
              step="0.1"
              min={unitSystem === 'imperial' ? 2 : 5}
              max={unitSystem === 'imperial' ? 40 : 100}
              placeholder="Optional"
              value={armDisp}
              onChange={(e) => setArmDisp(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#222222] border border-[#343434] tabular-telemetry text-[13px] text-white placeholder:text-[#9E9E9E]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="weighin-notes" className="type-micro-label block mb-1">
            NOTES
          </label>
          <input
            id="weighin-notes"
            type="text"
            placeholder="Morning fasted, post-training day, etc."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full h-10 px-3 rounded-xl bg-[#222222] border border-[#343434] text-[13px] text-white placeholder:text-[#9E9E9E]"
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
