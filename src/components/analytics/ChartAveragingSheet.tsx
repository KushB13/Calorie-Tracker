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
  { id: 'daily', code: 'D', title: 'Daily', desc: 'Every day on its own' },
  { id: 'weekly', code: 'W', title: 'Weekly', desc: 'One average for each week, Monday to Sunday' },
  { id: 'monthly', code: 'M', title: 'Monthly', desc: 'One average for each month' },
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
      title="Smooth the chart"
      subtitle="Averages make the direction easier to see"
    >
      <div className="divide-y divide-ink/10" role="radiogroup" aria-label="Chart averaging period">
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
              className="w-full min-h-[64px] py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div>
                <div className="text-[1rem] font-semibold text-ink">{opt.title}</div>
                <div className="text-[0.875rem] text-ink-dim mt-0.5">{opt.desc}</div>
              </div>
              <span
                aria-hidden="true"
                className={`w-[22px] h-[22px] rounded-full shrink-0 flex items-center justify-center ${
                  selected ? 'bg-ink' : 'border-[1.5px] border-edge-bright'
                }`}
              >
                {selected && <span className="w-2 h-2 rounded-full bg-on-ink" />}
              </span>
            </button>
          );
        })}
      </div>
    </BottomSheetModal>
  );
};
