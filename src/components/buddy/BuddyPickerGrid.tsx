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
 * Unselected: / 1.5px solid
 * Selected: / 2px solid + white radio dot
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
                  ? 'bg-surface-1 border-2 border-ink'
                  : 'bg-canvas-alt border-[1.5px] border-edge-strong hover:border-edge-bright'
              }`}
            >
              <PixelBuddy species={id} scale={2} walking={isSelected} mood="idle" />
              <span className="text-[12px] font-semibold text-ink truncate max-w-full">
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
                ? 'bg-surface-1 border-2 border-ink'
                : 'bg-canvas-alt border-[1.5px] border-edge-strong hover:border-edge-bright'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-surface-inset border border-edge flex items-center justify-center shrink-0">
                <PixelBuddy species={id} scale={2} walking={isSelected} shadow={false} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[15px] font-semibold text-ink">{def.name}</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-2 text-[12px] nums text-ink-soft">
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: def.accent }}
                    />
                    {def.kind}
                  </span>
                </div>
                <p className="text-[12.5px] text-ink-dim truncate mt-0.5">{def.tagline}</p>
              </div>
            </div>

            {/* Radio Indicator */}
            <div
              aria-hidden="true"
              className={`w-5 h-5 rounded-full shrink-0 flex items-center justify-center border-[1.5px] ${
                isSelected ? 'bg-ink border-ink' : 'border-edge-bright'
              }`}
            >
              {isSelected && <span className="w-2 h-2 rounded-full bg-deep" />}
            </div>
          </button>
        );
      })}
    </div>
  );
};
