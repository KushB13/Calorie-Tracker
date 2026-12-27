import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { prefersReducedMotion } from '@/utils/a11y';

export interface HorizontalRulerDialProps {
  value: number;
  onChange: (next: number) => void;
  min: number;
  max: number;
  step?: number;
  unit: string;
  accentColor?: string;
  label?: string;
  compact?: boolean;
  formatValue?: (val: number) => string;
}

const PIXELS_PER_STEP = 10;

function snapAndClamp(raw: number, min: number, max: number, step: number): number {
  const clamped = Math.min(max, Math.max(min, raw));
  const decimals = step < 1 ? (String(step).split('.')[1]?.length ?? 1) : 0;
  const snapped = Math.round((clamped - min) / step) * step + min;
  const bounded = Math.min(max, Math.max(min, snapped));
  return Number(bounded.toFixed(decimals));
}

/**
 * A ruler you drag sideways under a fixed marker (never a range slider).
 * - Pointer capture and touch-action: none, so dragging never scrolls the page.
 * - Arrow keys, Page Up/Down, Home and End work, as do the two round buttons.
 */
export const HorizontalRulerDial: React.FC<HorizontalRulerDialProps> = ({
  value,
  onChange,
  min,
  max,
  step = 0.5,
  unit,
  accentColor = 'var(--color-carbs)',
  label,
  compact = false,
  formatValue,
}) => {
  const safeVal = snapAndClamp(value, min, max, step);
  const [dragging, setDragging] = useState(false);
  const [subPixelOffset, setSubPixelOffset] = useState(0);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const startValRef = useRef(safeVal);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityPxPerMsRef = useRef(0);
  const latestValRef = useRef(safeVal);
  const rafRef = useRef<number | null>(null);

  latestValRef.current = safeVal;

  const cancelMomentum = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const releaseActivePointer = useCallback(() => {
    const pid = activePointerIdRef.current;
    if (pid !== null && trackRef.current) {
      try {
        if (trackRef.current.hasPointerCapture(pid)) {
          trackRef.current.releasePointerCapture(pid);
        }
      } catch {
        // Ignore if element is unmounting or pointer already released
      }
    }
    activePointerIdRef.current = null;
    setDragging(false);
    setSubPixelOffset(0);
  }, []);

  useEffect(() => {
    return () => {
      cancelMomentum();
      releaseActivePointer();
    };
  }, [cancelMomentum, releaseActivePointer]);

  const emitValue = useCallback(
    (nextRaw: number) => {
      const snapped = snapAndClamp(nextRaw, min, max, step);
      if (snapped !== latestValRef.current) {
        latestValRef.current = snapped;
        onChange(snapped);
      }
    },
    [max, min, onChange, step]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    cancelMomentum();
    activePointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    lastXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
    velocityPxPerMsRef.current = 0;
    startValRef.current = latestValRef.current;
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Fallback safely if capture unavailable
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    const now = performance.now();
    const dt = Math.max(1, now - lastTimeRef.current);
    const instVel = (e.clientX - lastXRef.current) / dt;
    velocityPxPerMsRef.current = velocityPxPerMsRef.current * 0.65 + instVel * 0.35;
    lastXRef.current = e.clientX;
    lastTimeRef.current = now;

    // Swiping left (negative dx) increases value, like sliding a physical ruler beneath a fixed needle
    const dx = e.clientX - startXRef.current;
    const rawDeltaSteps = -dx / PIXELS_PER_STEP;
    const wholeSteps = Math.trunc(rawDeltaSteps);
    const nextVal = snapAndClamp(startValRef.current + wholeSteps * step, min, max, step);
    const remainderPx = (rawDeltaSteps - wholeSteps) * PIXELS_PER_STEP;
    setSubPixelOffset(-remainderPx);

    if (nextVal !== latestValRef.current) {
      latestValRef.current = nextVal;
      onChange(nextVal);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>, withMomentum: boolean) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    releaseActivePointer();

    if (!withMomentum || prefersReducedMotion()) return;
    let vel = velocityPxPerMsRef.current; // px/ms
    if (Math.abs(vel) < 0.18) return;

    let accumulatorPx = 0;
    let prevTime = performance.now();

    const stepMomentum = (now: number) => {
      const dt = Math.min(32, Math.max(1, now - prevTime));
      prevTime = now;
      vel *= Math.pow(0.92, dt / 16);
      accumulatorPx += vel * dt;

      const deltaSteps = Math.trunc(-accumulatorPx / PIXELS_PER_STEP);
      if (deltaSteps !== 0) {
        accumulatorPx += deltaSteps * PIXELS_PER_STEP;
        emitValue(latestValRef.current + deltaSteps * step);
      }

      if (Math.abs(vel) > 0.04) {
        rafRef.current = window.requestAnimationFrame(stepMomentum);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(stepMomentum);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const primaryDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (primaryDelta === 0) return;
    e.preventDefault();
    const dir = primaryDelta > 0 ? 1 : -1;
    emitValue(latestValRef.current + dir * step);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      emitValue(latestValRef.current + step);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      emitValue(latestValRef.current - step);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      emitValue(latestValRef.current + step * 5);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      emitValue(latestValRef.current - step * 5);
    } else if (e.key === 'Home') {
      e.preventDefault();
      emitValue(min);
    } else if (e.key === 'End') {
      e.preventDefault();
      emitValue(max);
    }
  };

  const tickCount = 43;
  const half = Math.floor(tickCount / 2);
  const majorInterval =
    step >= 10 ? 50 : step >= 1 ? 5 : step >= 0.5 ? 5 : step >= 0.25 ? 2 : 0.5;

  const valueText = formatValue
    ? formatValue(safeVal)
    : step >= 1
      ? String(Math.round(safeVal))
      : safeVal.toFixed(step === 0.05 || step === 0.25 ? 2 : 1);
  const unitText = formatValue || !unit ? '' : unit;
  const displayText = unitText ? `${valueText} ${unitText}` : valueText;

  const nudge = (by: -1 | 1) => (
    <button
      type="button"
      onClick={() => emitValue(safeVal + by * step)}
      aria-label={`${by === -1 ? 'Decrease' : 'Increase'} by ${step} ${unit}`}
      className="mf-press mf-chip mf-chip-icon w-11 h-11"
    >
      {by === -1 ? <Minus className="w-[18px] h-[18px]" /> : <Plus className="w-[18px] h-[18px]" />}
    </button>
  );

  return (
    <div className="w-full select-none">
      {label && <div className="text-[0.875rem] text-ink-dim text-center">{label}</div>}
      <div className="mt-1 flex items-center justify-between gap-2">
        {nudge(-1)}
        <div
          className={`mf-hero nums text-center whitespace-nowrap ${
            compact ? 'text-[clamp(28px,1.75rem,10.7692*var(--frame-vw))] big:!text-[1.5rem]' : 'text-[clamp(52px,3.25rem,17.3333*var(--frame-vw))] max-[359px]:text-[clamp(40px,2.5rem,13.3333*var(--frame-vw))] big:!text-[1.75rem]'
          }`}
        >
          {valueText}
          {unitText && <span className="text-[0.45em]"> {unitText}</span>}
        </div>
        {nudge(1)}
      </div>

      {/* Drag anywhere on the ruler (touch-action: none + pointer capture keeps the page still) */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label || `Adjust ${unit || 'value'}`}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={safeVal}
        aria-valuetext={displayText}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishDrag(e, true)}
        onPointerCancel={(e) => finishDrag(e, false)}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        style={{
          touchAction: 'none',
          maskImage: 'linear-gradient(90deg, transparent, var(--color-shade) 22% 78%, transparent)',
        }}
        className={`relative ${compact ? 'h-14' : 'h-20 mt-3'} overflow-hidden flex items-end justify-center overscroll-none ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-1 rounded-full z-10"
          style={{ backgroundColor: accentColor }}
        />
        <div
          aria-hidden="true"
          className="flex items-end will-change-transform"
          style={{
            gap: `${PIXELS_PER_STEP - 2}px`,
            transform: `translate3d(${subPixelOffset}px, 0, 0)`,
          }}
        >
          {Array.from({ length: tickCount }).map((_, idx) => {
            const offset = idx - half;
            const tickVal = snapAndClamp(safeVal + offset * step, min - step * 30, max + step * 30, step);
            const inRange = tickVal >= min - 1e-6 && tickVal <= max + 1e-6;
            const modCheck = Math.abs(Math.round(tickVal * 100) % Math.round(majorInterval * 100));
            const isMajor = modCheck === 0 || modCheck === Math.round(majorInterval * 100);
            const showNumber = inRange && isMajor && !compact && offset !== 0;
            return (
              <div key={idx} className="flex flex-col items-center w-[2px] shrink-0">
                {showNumber && (
                  <span className="text-[0.8125rem] nums text-ink-dim mb-2 leading-none whitespace-nowrap">
                    {step >= 0.5 ? Math.round(tickVal) : Number(tickVal.toFixed(1))}
                  </span>
                )}
                <div
                  className="w-[2px] rounded-full bg-ink"
                  style={{
                    height: (isMajor ? 40 : 20) * (compact ? 0.75 : 1),
                    opacity: !inRange ? 0.08 : isMajor ? 0.6 : 0.28,
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
