import React from 'react';

export interface HorizontalRulerDialProps {
  value: number;
  onChange: (next: number) => void;
  min: number;
  max: number;
  step?: number;
  unit: string;
  accentColor?: string;
}

/**
 * MacroFactor-style interactive horizontal ruler dial with centered numeric readout,
 * green (#65C486) or lavender (#A882F6) center needle, and fine tick marks.
 */
export const HorizontalRulerDial: React.FC<HorizontalRulerDialProps> = ({
  value,
  onChange,
  min,
  max,
  step = 0.5,
  unit,
  accentColor = '#65C486',
}) => {
  const safeVal = Math.min(max, Math.max(min, value));
  // Render 41 ticks centered around the current value
  const tickCount = 41;
  const half = Math.floor(tickCount / 2);
  const roundedBase = Math.round(safeVal / step) * step;

  return (
    <div className="w-full py-4 space-y-5 select-none">
      {/* Large Centered Numeric Readout */}
      <div className="text-center">
        <span className="text-[28px] font-bold font-mono-telemetry text-white">
          {Number.isInteger(safeVal) ? safeVal : safeVal.toFixed(1)} {unit}
        </span>
      </div>

      {/* Visual Tick Ruler with Center Needle */}
      <div className="relative h-20 overflow-hidden flex items-end justify-center">
        {/* Fade Edges */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-16 z-10"
          style={{ background: 'linear-gradient(90deg, #1B1B1B 15%, transparent)' }}
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-16 z-10"
          style={{ background: 'linear-gradient(270deg, #1B1B1B 15%, transparent)' }}
        />

        {/* Center Needle */}
        <div
          className="pointer-events-none absolute top-1 bottom-0 left-1/2 -translate-x-1/2 w-[2.5px] rounded-full z-20"
          style={{ backgroundColor: accentColor }}
        />

        {/* Ticks */}
        <div className="flex items-end gap-[7px]">
          {Array.from({ length: tickCount }).map((_, idx) => {
            const offset = idx - half;
            const tickVal = Math.round((roundedBase + offset * step) * 10) / 10;
            const isMajor = Math.abs(Math.round(tickVal * 10)) % (step >= 1 ? 50 : 10) === 0;
            const isLabelMajor = Math.abs(Math.round(tickVal * 10)) % (step >= 1 ? 10 : 10) === 0;
            const showNumber = isLabelMajor && offset % 5 === 0;

            return (
              <div key={idx} className="flex flex-col items-center w-[2px]">
                {showNumber && (
                  <span className="text-[11px] font-mono-telemetry text-[#8E8E8E] mb-2">
                    {Math.round(tickVal)}
                  </span>
                )}
                <div
                  className="w-[1.5px] rounded-full transition-colors"
                  style={{
                    height: isMajor ? 42 : 26,
                    backgroundColor: offset === 0 ? accentColor : isMajor ? '#666666' : '#3C3C3C',
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Tactile Fine-Scrub Range Slider + Quick -/+ Nudge */}
      <div className="px-2 space-y-2.5">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={safeVal}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          aria-label={`Adjust ${unit}`}
          className="w-full cursor-pointer accent-white"
        />
        <div className="flex items-center justify-between text-[11px] font-mono-telemetry text-[#7A7A7A]">
          <button
            type="button"
            onClick={() => onChange(Math.max(min, Math.round((safeVal - step) * 10) / 10))}
            className="px-3 py-1 rounded-full bg-[#262626] hover:bg-[#333333] text-[#D4D4D4] cursor-pointer"
          >
            − {step} {unit}
          </button>
          <span>Drag or tap to adjust</span>
          <button
            type="button"
            onClick={() => onChange(Math.min(max, Math.round((safeVal + step) * 10) / 10))}
            className="px-3 py-1 rounded-full bg-[#262626] hover:bg-[#333333] text-[#D4D4D4] cursor-pointer"
          >
            + {step} {unit}
          </button>
        </div>
      </div>
    </div>
  );
};
