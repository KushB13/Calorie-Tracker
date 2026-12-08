import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface BottomSheetModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  headerRight?: React.ReactNode;
}

/**
 * Mobile-first slide-up bottom sheet anchored cleanly inside the 430px mobile app shell
 * so mobile and web share identical MacroFactor ergonomics.
 */
export const BottomSheetModal: React.FC<BottomSheetModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  headerRight,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm mf-backdrop-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Sheet'}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] bg-[#1B1B1B] border-t border-x border-[#2E2E2E] shadow-2xl rounded-t-[24px] max-h-[92dvh] flex flex-col overflow-hidden animate-sheet-up pb-safe"
      >
        {/* Drag Handle */}
        <div className="flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-[#4A4A4A]" />
        </div>

        {/* Header */}
        {(title || headerRight) && (
          <div className="flex items-start justify-between gap-3 px-4 pt-2.5 pb-3 border-b border-[#2E2E2E] shrink-0">
            <div className="min-w-0">
              {title && (
                <h2 className="mf-display-title text-[15px] leading-snug truncate">{title}</h2>
              )}
              {subtitle && <p className="text-[12px] text-[#9E9E9E] mt-0.5 truncate">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {headerRight}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full bg-[#2B2B2B] hover:bg-[#343434] flex items-center justify-center text-[#D4D4D4] hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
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
