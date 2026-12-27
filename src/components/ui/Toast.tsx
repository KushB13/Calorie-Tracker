import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';

const TOAST_MS = 2600;
/** Long enough to read it, find the button and reach it. */
const ACTION_MS = 8000;
/** After a closing sheet has handed focus back. */
const FOCUS_AFTER_MS = 260;

let lastInputWasKey = false;
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', () => (lastInputWasKey = true), true);
  window.addEventListener('pointerdown', () => (lastInputWasKey = false), true);
}

/** Confirms something that just finished, such as logging a meal, and can offer one way back. */
export const Toast: React.FC<{ bottom?: number }> = ({ bottom = 84 }) => {
  const toast = useToastStore((s) => s.toast);
  const clearToast = useToastStore((s) => s.clearToast);
  const sheetOpen = useAppStore((s) => s.openModalCount > 0);
  const [held, setHeld] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const action = toast?.action;

  useEffect(() => setHeld(false), [toast]);

  useEffect(() => {
    if (!toast || held) return;
    const id = window.setTimeout(clearToast, toast.action ? ACTION_MS : TOAST_MS);
    return () => window.clearTimeout(id);
  }, [toast, held, clearToast]);

  // The button someone pressed is often gone with the row, so with a keyboard, go to Undo
  useEffect(() => {
    if (!toast?.action || !lastInputWasKey) return;
    const id = window.setTimeout(
      () => buttonRef.current?.focus({ preventScroll: true }),
      FOCUS_AFTER_MS
    );
    return () => window.clearTimeout(id);
  }, [toast]);

  return (
    <div
      role="status"
      data-toast
      className={`fixed left-1/2 -translate-x-1/2 ${sheetOpen ? 'z-[60]' : 'z-40'} w-full max-w-[430px] px-4 flex justify-center pointer-events-none`}
      style={{ bottom: `calc(${sheetOpen ? 20 : bottom}px + env(safe-area-inset-bottom, 0px))` }}
    >
      {toast && (
        <div
          key={toast.id}
          onPointerEnter={(e) => action && e.pointerType === 'mouse' && setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          className={`mf-settle-in max-w-full rounded-full bg-surface-3 text-ink pl-3 text-[0.875rem] font-semibold flex items-center gap-2 ${
            action ? 'pr-1.5 py-1.5 pointer-events-auto' : 'pr-4 py-2.5'
          }`}
        >
          <Check className="w-4 h-4 stroke-[2.8] shrink-0" aria-hidden="true" />
          <span className="truncate">{toast.text}</span>
          {action && (
            <button
              ref={buttonRef}
              type="button"
              onClick={() => {
                clearToast();
                action.run();
              }}
              className="mf-press mf-chip ml-1 shrink-0"
            >
              {action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
