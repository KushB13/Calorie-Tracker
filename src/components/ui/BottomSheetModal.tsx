import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useModalFocusTrap } from '@/components/ui/useModalFocusTrap';
import { prefersReducedMotion } from '@/utils/a11y';

export interface BottomSheetModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  headerRight?: React.ReactNode;
}

const DISMISS_DISTANCE_PX = 110;
const DISMISS_VELOCITY_PX_PER_MS = 0.55;

/**
 * Mobile-first slide-up bottom sheet anchored cleanly inside the 430px mobile app shell
 * with focus trapping, Escape handling, focus restoration, and 1:1 pointer drag-to-dismiss.
 */
export const BottomSheetModal: React.FC<BottomSheetModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  headerRight,
}) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const startYRef = useRef(0);
  const lastYRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityRef = useRef(0);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!open) {
      setDragY(0);
      setDragging(false);
      pointerIdRef.current = null;
      return;
    }
    useAppStore.getState().registerOpenModal();
    return () => {
      useAppStore.getState().unregisterOpenModal();
    };
  }, [open]);

  useModalFocusTrap({
    open,
    containerRef: sheetRef,
    onEscape: onClose,
    lockScroll: true,
  });

  if (!open) return null;

  const handleDragPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerIdRef.current = e.pointerId;
    startYRef.current = e.clientY;
    lastYRef.current = e.clientY;
    lastTimeRef.current = performance.now();
    velocityRef.current = 0;
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback if pointer capture is unavailable
    }
  };

  const handleDragPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    const now = performance.now();
    const dt = Math.max(1, now - lastTimeRef.current);
    const dy = e.clientY - startYRef.current;
    velocityRef.current = (e.clientY - lastYRef.current) / dt;
    lastYRef.current = e.clientY;
    lastTimeRef.current = now;
    setDragY(Math.max(0, dy));
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>, allowDismiss: boolean) => {
    if (pointerIdRef.current !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Safe fallback if already released
    }
    const distance = Math.max(0, e.clientY - startYRef.current);
    const velocity = velocityRef.current;
    pointerIdRef.current = null;
    setDragging(false);

    if (
      allowDismiss &&
      (distance >= DISMISS_DISTANCE_PX || (distance > 36 && velocity >= DISMISS_VELOCITY_PX_PER_MS))
    ) {
      setDragY(0);
      onClose();
      return;
    }
    setDragY(0);
  };

  const reduced = prefersReducedMotion();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm mf-backdrop-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Sheet'}
    >
      <div
        ref={sheetRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: dragY > 0 ? `translate3d(0, ${dragY}px, 0)` : undefined,
          transition: dragging
            ? 'none'
            : reduced
              ? 'opacity 100ms ease'
              : 'transform 220ms var(--ease-out-snappy)',
        }}
        className="w-full max-w-[430px] bg-[#1B1B1B] border-t border-x border-[#2A2A2A] shadow-2xl rounded-t-[24px] max-h-[92dvh] flex flex-col overflow-hidden animate-sheet-up pb-safe focus:outline-none"
      >
        {/* Drag Handle (1:1 pointer drag-to-dismiss) */}
        <div
          data-testid="sheet-drag-handle"
          onPointerDown={handleDragPointerDown}
          onPointerMove={handleDragPointerMove}
          onPointerUp={(e) => finishDrag(e, true)}
          onPointerCancel={(e) => finishDrag(e, false)}
          style={{ touchAction: 'none' }}
          className="flex justify-center pt-2.5 pb-2 cursor-grab active:cursor-grabbing shrink-0"
        >
          <div className="w-10 h-1 rounded-full bg-[#444444]" />
        </div>

        {/* Header */}
        {(title || headerRight) && (
          <div className="flex items-center justify-between gap-3 px-4 pt-2 pb-3 border-b border-[#2A2A2A] shrink-0">
            <div className="min-w-0">
              {title && (
                <h2 className="mf-display-title text-[16px] leading-snug truncate">{title}</h2>
              )}
              {subtitle && <p className="text-[13px] text-[#B0B0B0] mt-1 leading-snug">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {headerRight}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-10 h-10 rounded-full bg-[#2B2B2B] hover:bg-[#343434] flex items-center justify-center text-[#DCDCDC] hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-[18px] h-[18px]" />
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="overflow-y-auto px-4 py-4 flex-1">{children}</div>
      </div>
    </div>
  );
};
