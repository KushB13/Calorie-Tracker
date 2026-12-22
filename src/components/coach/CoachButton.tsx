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
      className="mf-press mf-chip shrink-0 px-3.5 max-[359px]:px-2.5"
    >
      <CoachMark className="w-5 h-5" />
      <span className="max-[359px]:hidden">Coach</span>
    </button>
  );
};
