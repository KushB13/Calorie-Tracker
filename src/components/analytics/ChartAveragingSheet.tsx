import React from 'react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import type { ChartAveraging } from '@/lib/analyticsEngine';

export interface ChartAveragingSheetProps {
  open: boolean;
  value: ChartAveraging;
  onSelect: (mode: ChartAveraging) => void;
  onClose: () => void;
}

const OPTIONS: { id: ChartAveraging; code: string; title: string; desc: string }[] = [
  { id: 'daily', code: 'D', title: 'D — Daily', desc: 'Show every individual day' },
  { id: 'weekly', code: 'W', title: 'W — Weekly', desc: 'Average points by Monday–Sunday week' },
  { id: 'monthly', code: 'M', title: 'M — Monthly', desc: 'Average points by calendar month' },
];

export const ChartAveragingSheet: React.FC<ChartAveragingSheetProps> = ({
  open,
  value,
  onSelect,
  onClose,
}) => {
  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Chart Averaging"
      subtitle="Group data points over time"
    >
      <div className="space-y-2.5" role="radiogroup" aria-label="Chart averaging period">
        {OPTIONS.map((opt) => {
          const selected = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                onSelect(opt.id);
                onClose();
              }}
              className={`w-full min-h-[54px] px-4 py-3 rounded-[14px] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                selected
                  ? 'bg-[#222222] border-2 border-white'
                  : 'bg-[#1B1B1B] border-[1.5px] border-[#444444] hover:border-[#666666]'
              }`}
            >
              <div>
                <div className="text-[15.5px] font-semibold text-white">{opt.title}</div>
                <div className="text-[12.5px] text-[#B0B0B0] mt-0.5">{opt.desc}</div>
              </div>
              <span
                aria-hidden="true"
                className={`w-[22px] h-[22px] rounded-full shrink-0 flex items-center justify-center ${
                  selected ? 'bg-white' : 'border-[1.5px] border-[#7A7A7A]'
                }`}
              >
                {selected && <span className="w-2 h-2 rounded-full bg-[#121212]" />}
              </span>
            </button>
          );
        })}
      </div>
    </BottomSheetModal>
  );
};
