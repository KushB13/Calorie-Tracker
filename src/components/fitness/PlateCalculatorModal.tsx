import React, { useState } from 'react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { calculateBarbellPlates } from '@/lib/fitnessEngine';
import type { UnitSystem } from '@/types';

export interface PlateCalculatorModalProps {
  open: boolean;
  onClose: () => void;
  initialWeightDisplay?: number;
  unitSystem: UnitSystem;
}

const PLATE_COLORS: Record<number, string> = {
  45: 'var(--color-calories)',
  35: 'var(--color-trend)',
  25: 'var(--color-carbs)',
  20: 'var(--color-calories)',
  15: 'var(--color-fat)',
  10: 'var(--color-trend)',
  5: 'var(--color-protein)',
  2.5: 'var(--color-ink-faint)',
  1.25: 'var(--color-ink-faint)',
};

export function syncPlateTargetWeight(
  prev: { open: boolean; initialWeightDisplay: number; targetWeight: number },
  next: { open: boolean; initialWeightDisplay: number }
): number {
  if (next.open && (!prev.open || next.initialWeightDisplay !== prev.initialWeightDisplay)) {
    return next.initialWeightDisplay;
  }
  return prev.targetWeight;
}

export const PlateCalculatorModal: React.FC<PlateCalculatorModalProps> = ({
  open,
  onClose,
  initialWeightDisplay = 185,
  unitSystem,
}) => {
  const [targetWeight, setTargetWeight] = useState(initialWeightDisplay);
  const [prevOpen, setPrevOpen] = useState(open);
  const [prevInitialWeight, setPrevInitialWeight] = useState(initialWeightDisplay);

  if (open !== prevOpen || initialWeightDisplay !== prevInitialWeight) {
    const synced = syncPlateTargetWeight(
      { open: prevOpen, initialWeightDisplay: prevInitialWeight, targetWeight },
      { open, initialWeightDisplay }
    );
    setPrevOpen(open);
    setPrevInitialWeight(initialWeightDisplay);
    if (synced !== targetWeight) {
      setTargetWeight(synced);
    }
  }

  const breakdown = calculateBarbellPlates(targetWeight, unitSystem);

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Barbell Plate & Dumbbell Calculator"
      subtitle={`Standard ${breakdown.barWeight} ${breakdown.unit} Olympic barbell`}
    >
      <div className="space-y-5">
        <div className="flex justify-center">
          <NumericKeypadStepper
            label={`Target total weight (${breakdown.unit})`}
            value={targetWeight}
            onChange={setTargetWeight}
            step={unitSystem === 'imperial' ? 5 : 2.5}
            min={breakdown.barWeight}
            max={1000}
            unit={breakdown.unit}
            decimals={1}
          />
        </div>

        {/* Visual Barbell Sleeve Preview */}
        <div className="p-4 rounded-2xl bg-surface-1 border border-hairline">
          <div className="type-micro-label mb-3 text-center">Plates per side</div>
          <div className="flex items-center justify-center gap-1 min-h-[84px]">
            <div className="w-10 h-3 rounded-l bg-edge-strong" />
            {breakdown.platesPerSide.length === 0 ? (
              <span className="text-[12px] text-ink-dim px-3">Empty Bar Only</span>
            ) : (
              breakdown.platesPerSide.flatMap((p) =>
                Array.from({ length: p.count }).map((_, i) => {
                  const h = Math.max(36, Math.min(78, 34 + p.plate));
                  const col = PLATE_COLORS[p.plate] || 'var(--color-trend)';
                  return (
                    <div
                      key={`${p.plate}-${i}`}
                      className="min-w-[36px] px-1.5 rounded flex items-center justify-center text-[12px] nums font-bold text-on-ink whitespace-nowrap"
                      style={{ height: h, backgroundColor: col }}
                    >
                      {p.plate}
                    </div>
                  );
                })
              )
            )}
            <div className="w-4 h-3 rounded-r bg-edge-bright" />
          </div>

          <div className="mt-3 pt-3 border-t border-edge flex items-center justify-between text-[12px] nums">
            <span className="text-ink-dim">Load Per Side:</span>
            <span className="text-ink font-semibold">
              {breakdown.platesPerSide.length === 0
                ? '0'
                : breakdown.platesPerSide.map((p) => `${p.count}×${p.plate}`).join(' + ')}{' '}
              {breakdown.unit}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[12px] nums">
            <span className="text-ink-dim">Achievable / DB Equiv:</span>
            <span className="text-calories font-semibold">
              {breakdown.achievableWeight} {breakdown.unit} ({Math.round(targetWeight / 2)}{' '}
              {breakdown.unit}/hand)
            </span>
          </div>
        </div>
      </div>
    </BottomSheetModal>
  );
};
