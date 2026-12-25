import { useEffect, useRef, type RefObject } from 'react';
import { computeNextFocusIndex, getFocusableElements } from '@/utils/a11y';

export interface UseModalFocusTrapOptions {
  open: boolean;
  containerRef: RefObject<HTMLElement | null>;
  onEscape?: () => void;
  lockScroll?: boolean;
}

/**
 * Manages modal/sheet accessibility:
 * - Saves previously focused element on open and restores focus on close.
 * - Moves initial focus inside the dialog if focus isn't already there.
 * - Traps Tab / Shift+Tab navigation inside the dialog container.
 * - Optional Escape handling and body scroll lock.
 */
export function useModalFocusTrap({
  open,
  containerRef,
  onEscape,
  lockScroll = true,
}: UseModalFocusTrapOptions): void {
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;

  useEffect(() => {
    if (!open) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = lockScroll ? document.body.style.overflow : '';
    if (lockScroll) {
      document.body.style.overflow = 'hidden';
    }

    const focusInitial = () => {
      const container = containerRef.current;
      if (!container) return;
      if (container.contains(document.activeElement)) return;
      const focusable = getFocusableElements(container);
      if (focusable.length > 0) {
        focusable[0].focus({ preventScroll: true });
      } else {
        container.focus({ preventScroll: true });
      }
    };

    const rafId = window.requestAnimationFrame(focusInitial);

    const handleKeyDown = (e: KeyboardEvent) => {
      const container = containerRef.current;
      if (!container) return;

      const ownDialog = container.closest('[role="dialog"][aria-modal="true"]') ?? container;
      const allDialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (allDialogs.length > 1 && allDialogs[allDialogs.length - 1] !== ownDialog) {
        return;
      }

      if (e.key === 'Escape' && onEscapeRef.current) {
        e.stopPropagation();
        onEscapeRef.current();
        return;
      }

      if (e.key !== 'Tab') return;

      // A toast above the sheet can hold Undo, so it comes after the sheet's own controls
      const own = getFocusableElements(container);
      const toast = getFocusableElements(document.querySelector<HTMLElement>('[data-toast]'));
      const focusable = [...own, ...toast];
      const lastOwn = own.length - 1;
      if (focusable.length === 0) {
        e.preventDefault();
        container.focus({ preventScroll: true });
        return;
      }

      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const currentIdx = active ? focusable.indexOf(active) : -1;
      const isAtFirstShift = e.shiftKey && (currentIdx <= 0 || currentIdx > lastOwn);
      const isAtLastForward =
        !e.shiftKey && (currentIdx === -1 || currentIdx >= lastOwn);

      if (isAtFirstShift || isAtLastForward) {
        e.preventDefault();
        const nextIdx = computeNextFocusIndex(currentIdx, focusable.length, e.shiftKey);
        if (nextIdx >= 0) {
          focusable[nextIdx].focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      if (lockScroll) {
        document.body.style.overflow = prevOverflow;
      }
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open, containerRef, lockScroll]);
}
