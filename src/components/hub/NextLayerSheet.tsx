import React from 'react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { Seam } from '@/components/strata/Seam';
import type { NextLayer } from '@/lib/nextLayerEngine';
import { splitIntoChannels } from '@/lib/strataEngine';
import { formatShortDate } from '@/utils/date';

/** What Coach's dotted layer is made of, and the button that makes it real. */
export const NextLayerSheet: React.FC<{
  open: boolean;
  layer: NextLayer | null;
  remainingAfter: number;
  onClose: () => void;
  onAdd: () => void;
  onMore: () => void;
}> = ({ open, layer, remainingAfter, onClose, onAdd, onMore }) => (
  <BottomSheetModal open={open} onClose={onClose} title={layer?.title ?? 'Suggestion'}>
    {layer && (
      <div className="space-y-5">
        <p className="text-[0.9375rem] leading-[1.45] text-ink-soft">
          You had this on {formatShortDate(layer.fromDate)}. It leaves you with{' '}
          <span className="font-semibold text-ink nums">
            {remainingAfter.toLocaleString('en-US')} calories
          </span>
          .
        </p>
        <div className="-mx-5">
          <div className="h-24">
            <Seam channels={splitIntoChannels(layer.items)} seed={2.4} />
          </div>
        </div>
        <ul className="space-y-2.5">
          {layer.items.map((item) => (
            <li key={item.id} className="flex items-baseline justify-between gap-4 text-[0.9375rem]">
              <span className="min-w-0 truncate">{item.name}</span>
              <span className="nums text-ink-dim shrink-0">{Math.round(item.calories)}</span>
            </li>
          ))}
        </ul>
        <p className="text-[0.875rem] text-ink-dim nums">
          Protein {layer.proteinG}g, fat {layer.fatG}g, carbs {layer.carbsG}g
        </p>
        <div className="space-y-2.5">
          <button type="button" onClick={onAdd} className="mf-btn-white w-full min-h-[52px] text-[1rem] cursor-pointer">
            Add to today
          </button>
          <button type="button" onClick={onMore} className="mf-chip w-full min-h-12">
            More ideas
          </button>
        </div>
      </div>
    )}
  </BottomSheetModal>
);
