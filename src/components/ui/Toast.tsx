import React, { useEffect } from 'react';
import { Check } from 'lucide-react';
import { useToastStore } from '@/store/useToastStore';

const TOAST_MS = 2600;

/** Confirms something that just finished, such as logging a meal. Sits above the bottom bar. */
export const Toast: React.FC<{ aboveSearchBar?: boolean }> = ({ aboveSearchBar = false }) => {
  const toast = useToastStore((s) => s.toast);
  const clearToast = useToastStore((s) => s.clearToast);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(clearToast, TOAST_MS);
    return () => window.clearTimeout(id);
  }, [toast, clearToast]);

  return (
    <div
      role="status"
      className="fixed left-1/2 -translate-x-1/2 z-40 w-full max-w-[430px] px-4 flex justify-center pointer-events-none"
      style={{ bottom: `calc(${aboveSearchBar ? 144 : 84}px + env(safe-area-inset-bottom, 0px))` }}
    >
      {toast && (
        <div
          key={toast.id}
          className="mf-bubble-in max-w-full rounded-full bg-surface-3 text-ink pl-3 pr-4 py-2.5 text-[14px] font-semibold flex items-center gap-2"
        >
          <Check className="w-4 h-4 stroke-[2.8] shrink-0" aria-hidden="true" />
          <span className="truncate">{toast.text}</span>
        </div>
      )}
    </div>
  );
};
