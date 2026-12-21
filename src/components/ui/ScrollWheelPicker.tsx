import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface WheelOption<T extends string | number = string | number> {
  value: T;
  label: string;
}

export interface ScrollWheelPickerProps<T extends string | number = string | number> {
  options: WheelOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  compact?: boolean;
}

const ITEM_HEIGHT_PX = 42;

/**
 * Gesture-isolated vertical hold-and-drag drum wheel picker (ZERO native range sliders or clunky selects).
 * - Applies touch-action: none + setPointerCapture / releasePointerCapture so dragging vertically never scrolls the page.
 * - Cleans up pointer listeners on pointercancel and unmount.
 * - Supports click-to-select adjacent items, mouse wheel stepping, and keyboard ArrowUp/ArrowDown/PageUp/PageDown/Home/End.
 */
export function ScrollWheelPicker<T extends string | number = string | number>({
  options,
  value,
  onChange,
  ariaLabel,
  compact = false,
}: ScrollWheelPickerProps<T>) {
  const currentIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const [dragging, setDragging] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const startYRef = useRef(0);
  const startIndexRef = useRef(currentIndex);
  const latestIndexRef = useRef(currentIndex);
  const didDragRef = useRef(false);

  latestIndexRef.current = currentIndex;

  const releasePointer = useCallback(() => {
    const pid = activePointerIdRef.current;
    if (pid !== null && containerRef.current) {
      try {
        if (containerRef.current.hasPointerCapture(pid)) {
          containerRef.current.releasePointerCapture(pid);
        }
      } catch {
        // Ignore if already released
      }
    }
    activePointerIdRef.current = null;
    setDragging(false);
    setDragOffsetPx(0);
  }, []);

  useEffect(() => {
    return () => {
      releasePointer();
    };
  }, [releasePointer]);

  const selectIndex = useCallback(
    (idx: number) => {
      if (options.length === 0) return;
      const clamped = Math.max(0, Math.min(options.length - 1, idx));
      if (clamped !== latestIndexRef.current) {
        latestIndexRef.current = clamped;
        onChange(options[clamped].value);
      }
    },
    [onChange, options]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    activePointerIdRef.current = e.pointerId;
    startYRef.current = e.clientY;
    startIndexRef.current = latestIndexRef.current;
    didDragRef.current = false;
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if capture unsupported
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    const dy = e.clientY - startYRef.current;
    if (Math.abs(dy) > 4) didDragRef.current = true;

    // Dragging up (negative dy) advances to next option
    const rawDelta = -dy / ITEM_HEIGHT_PX;
    const wholeSteps = Math.trunc(rawDelta);
    const nextIdx = Math.max(0, Math.min(options.length - 1, startIndexRef.current + wholeSteps));
    const remainderPx = (rawDelta - wholeSteps) * ITEM_HEIGHT_PX;
    setDragOffsetPx(-remainderPx * 0.45);

    if (nextIdx !== latestIndexRef.current) {
      latestIndexRef.current = nextIdx;
      onChange(options[nextIdx].value);
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    releasePointer();
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY === 0) return;
    e.preventDefault();
    selectIndex(latestIndexRef.current + (e.deltaY > 0 ? 1 : -1));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      selectIndex(latestIndexRef.current + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      selectIndex(latestIndexRef.current - 1);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      selectIndex(latestIndexRef.current + 5);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      selectIndex(latestIndexRef.current - 5);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectIndex(options.length - 1);
    }
  };

  const currentOption = options[currentIndex];

  return (
    <div
      ref={containerRef}
      role="spinbutton"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={Math.max(0, options.length - 1)}
      aria-valuenow={currentIndex}
      aria-valuetext={currentOption?.label || ''}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onWheel={handleWheel}
      onKeyDown={handleKeyDown}
      style={{ touchAction: 'none' }}
      className={`relative rounded-2xl bg-[var(--bg-canvas-alt)] border transition-colors select-none overflow-hidden overscroll-none ${
        dragging
          ? 'border-white/45 cursor-grabbing'
          : 'border-[#2A2A2A] hover:border-[#444444] cursor-grab'
      } ${compact ? 'py-1' : 'py-2'}`}
    >
      {/* Center Highlight Band */}
      <div
        className="pointer-events-none absolute left-1.5 right-1.5 top-1/2 -translate-y-1/2 rounded-xl border-y border-[var(--border-card)] bg-[#2A2A2A]/75"
        style={{ height: ITEM_HEIGHT_PX }}
      />

      <div
        className="relative z-10 flex flex-col items-stretch will-change-transform"
        style={{ transform: `translate3d(0, ${dragOffsetPx}px, 0)` }}
      >
        {[-2, -1, 0, 1, 2].map((offset) => {
          const targetIdx = currentIndex + offset;
          const opt = targetIdx >= 0 && targetIdx < options.length ? options[targetIdx] : null;
          const isCenter = offset === 0;

          return (
            <button
              key={offset}
              type="button"
              tabIndex={-1}
              disabled={!opt}
              onClick={() => {
                if (didDragRef.current || !opt) return;
                selectIndex(targetIdx);
              }}
              style={{ height: ITEM_HEIGHT_PX }}
              className={`w-full px-2 flex items-center justify-center tabular-telemetry transition-colors ${
                opt ? 'cursor-pointer' : 'pointer-events-none opacity-0'
              } ${
                isCenter
                  ? compact
                    ? 'text-[17px] font-semibold text-white'
                    : 'text-[20px] font-semibold text-white'
                  : Math.abs(offset) === 1
                    ? compact
                      ? 'text-[14px] text-[#8E8E8E]'
                      : 'text-[16px] text-[#8E8E8E]'
                    : compact
                      ? 'text-[12px] text-[#7A7A7A]'
                      : 'text-[14px] text-[#7A7A7A]'
              }`}
            >
              <span className="truncate">{opt?.label ?? ''}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
