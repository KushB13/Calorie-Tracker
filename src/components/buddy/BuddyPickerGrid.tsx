import React from 'react';
import { BUDDY_ORDER, BUDDY_SPRITES, type BuddySpecies } from '@/components/buddy/buddySprites';
import { PixelBuddy } from '@/components/buddy/PixelBuddy';

export interface BuddyPickerGridProps {
  selected: BuddySpecies;
  onSelect: (species: BuddySpecies) => void;
  compact?: boolean;
}

/**
 * 5-Avatar selector following docs/design.md §8 radio card rules:
 * Unselected: #1B1B1B / 1.5px solid #444444
 * Selected:   #222222 / 2px solid #FFFFFF + white radio dot
 */
export const BuddyPickerGrid: React.FC<BuddyPickerGridProps> = ({
  selected,
  onSelect,
  compact = false,
}) => {
  return (
    <div className={compact ? 'grid grid-cols-5 gap-2' : 'space-y-2'}>
      {BUDDY_ORDER.map((id) => {
        const def = BUDDY_SPRITES[id];
        const isSelected = id === selected;

        if (compact) {
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-pressed={isSelected}
              aria-label={`Select ${def.name} the ${def.kind}`}
              className={`mf-press flex flex-col items-center gap-1.5 py-2.5 px-1 rounded-2xl cursor-pointer ${
                isSelected
                  ? 'bg-[#222222] border-2 border-white'
                  : 'bg-[#1B1B1B] border-[1.5px] border-[#444444] hover:border-[#666666]'
              }`}
            >
              <PixelBuddy species={id} scale={2} walking={isSelected} mood={isSelected ? 'idle' : 'idle'} />
              <span className="text-[11px] font-semibold text-white truncate max-w-full">
                {def.name}
              </span>
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: def.accent }}
                aria-hidden="true"
              />
            </button>
          );
        }

        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelect(id)}
            aria-pressed={isSelected}
            className={`mf-press w-full p-3 rounded-[14px] flex items-center justify-between gap-3 text-left cursor-pointer ${
              isSelected
                ? 'bg-[#222222] border-2 border-white'
                : 'bg-[#1B1B1B] border-[1.5px] border-[#444444] hover:border-[#666666]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-[#262626] border border-[#343434] flex items-center justify-center shrink-0">
                <PixelBuddy species={id} scale={2} walking={isSelected} shadow={false} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[15px] font-semibold text-white">{def.name}</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#2B2B2B] text-[10px] font-mono-telemetry text-[#D4D4D4]">
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: def.accent }}
                    />
                    {def.kind}
                  </span>
                </div>
                <p className="text-[12.5px] text-[#A8A8A8] truncate mt-0.5">{def.tagline}</p>
              </div>
            </div>

            {/* MacroFactor Radio Indicator */}
            <div
              aria-hidden="true"
              className={`w-5 h-5 rounded-full shrink-0 flex items-center justify-center border-[1.5px] ${
                isSelected ? 'bg-white border-white' : 'border-[#6E6E6E]'
              }`}
            >
              {isSelected && <span className="w-2 h-2 rounded-full bg-[#121212]" />}
            </div>
          </button>
        );
      })}
    </div>
  );
};
