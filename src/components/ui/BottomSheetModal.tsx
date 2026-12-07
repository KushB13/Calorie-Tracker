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
 * Spring-animated slide-up drawer on mobile (<768px) with drag handle & safe-area padding,
 * and centered obsidian modal on desktop (>=768px).
 */
export const BottomSheetModal: React.FC<BottomSheetModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'md:max-w-xl',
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
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-md p-0 md:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Modal'}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={[
          'w-full bg-[#0E1014] border-t md:border border-white/[0.08] shadow-2xl',
          'rounded-t-[24px] md:rounded-[20px] max-h-[90dvh] flex flex-col overflow-hidden',
          'animate-sheet-up md:animate-modal-pop pb-safe',
          maxWidthClass,
        ].join(' ')}
      >
        {/* Mobile Drag Handle */}
        <div className="flex justify-center pt-2.5 pb-1 md:hidden">
          <div className="w-10 h-1 rounded-full bg-white/15" />
        </div>

        {/* Header */}
        {(title || headerRight) && (
          <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-3.5 border-b border-white/[0.07] shrink-0">
            <div className="min-w-0">
              {title && <h2 className="text-[16px] font-semibold text-[#F9FAFB] truncate">{title}</h2>}
              {subtitle && <p className="type-subtext mt-0.5 truncate">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {headerRight}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full bg-[#161920] hover:bg-[#1F232D] flex items-center justify-center text-[#8E95A2] hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="overflow-y-auto px-5 py-4 flex-1">{children}</div>
      </div>
    </div>
  );
};
