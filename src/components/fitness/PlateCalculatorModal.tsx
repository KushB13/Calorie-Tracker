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
  45: '#00D2FF',
  35: '#818CF8',
  25: '#10B981',
  20: '#00D2FF',
  15: '#F59E0B',
  10: '#A78BFA',
  5: '#F43F5E',
  2.5: '#94A3B8',
  1.25: '#64748B',
};

export const PlateCalculatorModal: React.FC<PlateCalculatorModalProps> = ({
  open,
  onClose,
  initialWeightDisplay = 185,
  unitSystem,
}) => {
  const [targetWeight, setTargetWeight] = useState(initialWeightDisplay);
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
            label={`TARGET TOTAL WEIGHT (${breakdown.unit.toUpperCase()})`}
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
        <div className="p-4 rounded-2xl bg-[#161920] border border-white/[0.07]">
          <div className="type-micro-label mb-3 text-center">PLATES PER SIDE</div>
          <div className="flex items-center justify-center gap-1 min-h-[84px]">
            <div className="w-10 h-3 rounded-l bg-[#475569]" />
            {breakdown.platesPerSide.length === 0 ? (
              <span className="text-[12px] text-[#8E95A2] px-3">Empty Bar Only</span>
            ) : (
              breakdown.platesPerSide.flatMap((p) =>
                Array.from({ length: p.count }).map((_, i) => {
                  const h = Math.max(36, Math.min(78, 34 + p.plate));
                  const col = PLATE_COLORS[p.plate] || '#818CF8';
                  return (
                    <div
                      key={`${p.plate}-${i}`}
                      className="w-6 rounded flex items-center justify-center text-[10px] font-mono-telemetry font-bold text-[#050507]"
                      style={{ height: h, backgroundColor: col }}
                    >
                      {p.plate}
                    </div>
                  );
                })
              )
            )}
            <div className="w-4 h-3 rounded-r bg-[#64748B]" />
          </div>

          <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[12px] font-mono-telemetry">
            <span className="text-[#8E95A2]">Load Per Side:</span>
            <span className="text-[#F9FAFB] font-semibold">
              {breakdown.platesPerSide.length === 0
                ? '0'
                : breakdown.platesPerSide.map((p) => `${p.count}×${p.plate}`).join(' + ')}{' '}
              {breakdown.unit}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[12px] font-mono-telemetry">
            <span className="text-[#8E95A2]">Achievable Total / Dumbbell Equivalent:</span>
            <span className="text-[#00D2FF] font-semibold">
              {breakdown.achievableWeight} {breakdown.unit} ({Math.round(targetWeight / 2)}{' '}
              {breakdown.unit}/hand)
            </span>
          </div>
        </div>
      </div>
    </BottomSheetModal>
  );
};
