import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { CoachButton } from '@/components/coach/CoachButton';

/** Top line of the four main tabs: where you are, then actions, with Coach always last. */
export const TabHeader: React.FC<{ title: string; children?: React.ReactNode }> = ({
  title,
  children,
}) => (
  <header className="relative z-10 px-5 pt-5 flex items-center justify-between min-h-[64px] gap-3 big:flex-wrap">
    <h1 className="text-[1.125rem] font-semibold text-ink truncate">{title}</h1>
    <div className="flex items-center gap-2 shrink-0">
      {children}
      <CoachButton />
    </div>
  </header>
);

/** Top line of a screen you go into and come back from. */
export const DetailHeader: React.FC<{
  title: string;
  onBack: () => void;
  backLabel: string;
  children?: React.ReactNode;
}> = ({ title, onBack, backLabel, children }) => (
  <header className="relative z-10 px-5 pt-5 min-h-[64px] grid grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-3">
    <button type="button" onClick={onBack} aria-label={backLabel} className="mf-press mf-chip mf-chip-icon">
      <ChevronLeft className="w-5 h-5" />
    </button>
    <h1 className="text-[1.125rem] font-semibold text-ink text-center truncate big:order-1 big:col-span-3 big:text-left">{title}</h1>
    <div className="flex justify-end big:col-start-3">{children}</div>
  </header>
);
