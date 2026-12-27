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
  // Asked at setup. Whatever was measured that day always shows.
  const [addTape, setAddTape] = useState(false);
  const showTape =
    addTape || userDoc?.onboardingAnswers?.trackMeasurements !== false || Boolean(existing?.measurements);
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
      ...existing,
      date: selectedDate,
      scaleWeightKg,
      bodyFatPct: nextBodyFatPct,
      measurements,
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
    <BottomSheetModal open={open} onClose={onClose} title="Weigh in" subtitle={dateLabel}>
      <form onSubmit={handleSave} className="space-y-6">
        <HorizontalRulerDial
          label={`Scale weight (${weightUnitLabel(unitSystem)})`}
          value={wtDisp}
          onChange={(val) => setWeightKg(parseWeightInputToKg(val, unitSystem))}
          min={unitSystem === 'imperial' ? 40 : 18}
          max={unitSystem === 'imperial' ? 450 : 205}
          step={unitSystem === 'imperial' ? 0.5 : 0.2}
          unit={weightUnitLabel(unitSystem)}
          accentColor="var(--color-trend)"
        />
        <p className="text-[0.9375rem] text-ink-dim leading-snug text-center">
          A single day jumps around. Your trend smooths it out.
        </p>
        <div className="grid grid-cols-3 big:grid-cols-1 gap-3">
          <div>
            <label htmlFor="weighin-bodyfat" className="block mb-1.5 text-[0.875rem] text-ink-dim whitespace-nowrap">
              Body fat (%)
            </label>
            <input
              id="weighin-bodyfat"
              type="number"
              inputMode="decimal"
              step="0.1"
              min={3}
              max={70}
              placeholder="–"
              value={bodyFatPct}
              onChange={(e) => setBodyFatPct(e.target.value)}
              className="mf-field w-full nums"
            />
          </div>
          {showTape && (
            <div>
              <label htmlFor="weighin-waist" className="block mb-1.5 text-[0.875rem] text-ink-dim whitespace-nowrap">
                Waist ({unitSystem === 'imperial' ? 'in' : 'cm'})
              </label>
              <input
                id="weighin-waist"
                type="number"
                inputMode="decimal"
                step="0.1"
                min={unitSystem === 'imperial' ? 4 : 10}
                max={unitSystem === 'imperial' ? 100 : 250}
                placeholder="–"
                value={waistDisp}
                onChange={(e) => setWaistDisp(e.target.value)}
                className="mf-field w-full nums"
              />
            </div>
          )}
          {showTape && (
            <div>
              <label htmlFor="weighin-arm" className="block mb-1.5 text-[0.875rem] text-ink-dim whitespace-nowrap">
                Arm ({unitSystem === 'imperial' ? 'in' : 'cm'})
              </label>
              <input
                id="weighin-arm"
                type="number"
                inputMode="decimal"
                step="0.1"
                min={unitSystem === 'imperial' ? 2 : 5}
                max={unitSystem === 'imperial' ? 40 : 100}
                placeholder="–"
                value={armDisp}
                onChange={(e) => setArmDisp(e.target.value)}
                className="mf-field w-full nums"
              />
            </div>
          )}
        </div>
        {!showTape && (
          <button type="button" onClick={() => setAddTape(true)} className="mf-press mf-chip">
            Add waist and arm
          </button>
        )}
        <div>
          <label htmlFor="weighin-notes" className="block mb-1.5 text-[0.875rem] text-ink-dim">
            Notes
          </label>
          <input
            id="weighin-notes"
            type="text"
            placeholder="Before breakfast"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mf-field w-full"
          />
        </div>
        <button type="submit" className="mf-press mf-btn-white w-full min-h-[52px]">
          Save weight
        </button>
      </form>
    </BottomSheetModal>
  );
};
