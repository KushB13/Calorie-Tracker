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
/** Matches --dur-sheet-exit in tokens.css */
const EXIT_MS = 200;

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
  const [present, setPresent] = useState(open);

  // While the sheet slides away its parent may already have cleared the data behind it, so the
  // exit renders what was last on screen instead of the current props.
  const lastOpenRef = useRef({ title, subtitle, children, headerRight });
  if (open) lastOpenRef.current = { title, subtitle, children, headerRight };
  const shown = lastOpenRef.current;

  useEffect(() => {
    if (open) {
      setPresent(true);
      return;
    }
    const id = window.setTimeout(() => setPresent(false), prefersReducedMotion() ? 0 : EXIT_MS);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setDragging(false);
      pointerIdRef.current = null;
      return;
    }
    setDragY(0);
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

  if (!open && !present) return null;
  const closing = !open;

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
      onClose();
      return;
    }
    setDragY(0);
  };

  const reduced = prefersReducedMotion();

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center ${
        closing ? 'pointer-events-none' : ''
      }`}
      onClick={closing ? undefined : onClose}
      role={closing ? undefined : 'dialog'}
      aria-modal={closing ? undefined : true}
      aria-hidden={closing || undefined}
      inert={closing}
      aria-label={shown.title || 'Sheet'}
    >
      {/* Its own layer, so only the backdrop fades and the sheet stays solid */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-shade/75 backdrop-blur-sm ${
          closing ? 'mf-backdrop-out' : 'mf-backdrop-in'
        }`}
      />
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
              : 'transform var(--dur-ui) var(--ease-out-snappy)',
        }}
        className={`relative w-full max-w-[430px] bg-canvas-alt rounded-t-[28px] max-h-[92dvh] flex flex-col overflow-hidden pb-safe focus:outline-none ${
          closing ? 'mf-sheet-exit' : 'animate-sheet-up'
        }`}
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
          <div className="w-10 h-1 rounded-full bg-edge-strong" />
        </div>

        {/* Header */}
        {(shown.title || shown.headerRight) && (
          <div className="flex items-center justify-between gap-3 px-4 pt-2 pb-2 shrink-0">
            <div className="min-w-0">
              {shown.title && (
                <h2 className="mf-display-title text-[19px] leading-snug truncate">{shown.title}</h2>
              )}
              {shown.subtitle && (
                <p className="text-[13px] text-ink-dim mt-1 leading-snug">{shown.subtitle}</p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {shown.headerRight}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-10 h-10 rounded-full bg-surface-2 hover:bg-surface-3 flex items-center justify-center text-ink-soft hover:text-ink transition-colors cursor-pointer"
              >
                <X className="w-[18px] h-[18px]" />
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="overflow-y-auto px-4 py-4 flex-1">{shown.children}</div>
      </div>
    </div>
  );
};
