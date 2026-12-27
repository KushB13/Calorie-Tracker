import React, { useState } from 'react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { Row, Rows } from '@/components/strata/Rows';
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
  45: 'var(--color-strength)',
  35: 'var(--color-strength-alt)',
  25: 'var(--color-carbs)',
  20: 'var(--color-strength)',
  15: 'var(--color-fat)',
  10: 'var(--color-expenditure)',
  5: 'var(--color-protein)',
  2.5: 'var(--color-calories)',
  1.25: 'var(--color-calories)',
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
      title="Plate calculator"
      subtitle={`For a ${breakdown.barWeight} ${breakdown.unit} bar`}
    >
      <div className="space-y-7">
        <NumericKeypadStepper
          label={`Weight you want to lift (${breakdown.unit})`}
          value={targetWeight}
          onChange={setTargetWeight}
          step={unitSystem === 'imperial' ? 5 : 2.5}
          min={breakdown.barWeight}
          max={1000}
          unit={breakdown.unit}
          decimals={1}
        />

        {/* One end of the bar, plates in loading order */}
        <div aria-hidden="true" className="-ml-5 h-[104px] flex items-center gap-1">
          <div className="w-14 h-3.5 rounded-r-sm bg-ink/35 shrink-0" />
          {breakdown.platesPerSide.flatMap((p) =>
            Array.from({ length: p.count }).map((_, i) => (
              <div
                key={`${p.plate}-${i}`}
                className="min-w-[36px] px-1 rounded-[8px] flex items-center justify-center text-[0.875rem] nums font-extrabold text-on-ink whitespace-nowrap"
                style={{
                  height: Math.max(46, Math.min(104, 44 + p.plate * 1.35)),
                  backgroundColor: PLATE_COLORS[p.plate] || 'var(--color-trend)',
                }}
              >
                {p.plate}
              </div>
            ))
          )}
          <div className="flex-1 h-3.5 rounded-l-sm bg-ink/35 min-w-6" />
        </div>

        <Rows>
          <Row
            title="On each side"
            value={
              breakdown.platesPerSide.length === 0
                ? 'Just the bar'
                : breakdown.platesPerSide.map((p) => (p.count > 1 ? `${p.count} × ${p.plate}` : p.plate)).join(' + ')
            }
          />
          <Row title="On the bar" value={`${breakdown.achievableWeight} ${breakdown.unit}`} />
          <Row
            title="With dumbbells"
            detail="In each hand"
            value={`${Math.round(targetWeight / 2)} ${breakdown.unit}`}
          />
        </Rows>
      </div>
    </BottomSheetModal>
  );
};
