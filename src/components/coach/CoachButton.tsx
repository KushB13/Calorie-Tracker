import React from 'react';
import { CoachMark } from '@/components/coach/CoachMark';
import { useCoachStore } from '@/store/useCoachStore';

/** Opens Coach. Sits in the header at the top right of every tab; icon only on 320px phones. */
export const CoachButton: React.FC = () => {
  const openCoach = useCoachStore((s) => s.openCoach);
  return (
    <button
      type="button"
      onClick={openCoach}
      aria-label="Coach"
      aria-haspopup="dialog"
      className="mf-press h-9 min-w-9 pl-2.5 pr-3 max-[359px]:px-2 rounded-full bg-surface-2 hover:bg-surface-3 border border-edge text-ink text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
    >
      <CoachMark className="w-[18px] h-[18px]" />
      <span className="max-[359px]:hidden">Coach</span>
    </button>
  );
};
