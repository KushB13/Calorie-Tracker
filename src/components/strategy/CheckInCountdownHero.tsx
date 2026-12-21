import React from 'react';
import { Calendar } from 'lucide-react';
import type { CheckInCountdownState } from '@/lib/strategyEngine';

export interface CheckInCountdownHeroProps {
  countdown: CheckInCountdownState;
  checkInDay: string;
  onOpenCheckIn: () => void;
}

const OUTER_RADIUS = 84;
const INNER_RADIUS = 68;
const OUTER_CIRC = 2 * Math.PI * OUTER_RADIUS;
const INNER_CIRC = 2 * Math.PI * INNER_RADIUS;

/**
 * Dual-ring concentric check-in countdown hero (docs/design.md §8 STRATEGY).
 * Transforms into the pure-white breathing CHECK IN circle on check-in day.
 */
export const CheckInCountdownHero: React.FC<CheckInCountdownHeroProps> = ({
  countdown,
  checkInDay,
  onOpenCheckIn,
}) => {
  if (countdown.isCheckInReady) {
    return (
      <div className="flex flex-col items-center py-3">
        <button
          type="button"
          onClick={onOpenCheckIn}
          aria-label="Check in — it's time"
          className="w-[188px] h-[188px] rounded-full bg-white hover:opacity-95 active:scale-[0.97] transition-all mf-checkin-pulse flex flex-col items-center justify-center text-center cursor-pointer px-4"
        >
          <span className="mf-display-title text-[17px] !text-[#121212] tracking-[0.01em]">
            CHECK IN
          </span>
          <span className="text-[14px] text-[#595959] mt-1 font-medium">it&apos;s time</span>
        </button>
      </div>
    );
  }

  const dayWord = countdown.daysUntilCheckIn === 1 ? 'day' : 'days';
  const outerOffset = OUTER_CIRC * (1 - countdown.goalProgressPct / 100);
  const innerOffset = INNER_CIRC * (1 - countdown.checkInProgressPct / 100);

  return (
    <div className="flex flex-col items-center py-2">
      <button
        type="button"
        onClick={onOpenCheckIn}
        aria-label={`${countdown.daysUntilCheckIn} ${dayWord} until check-in`}
        className="relative w-[188px] h-[188px] rounded-full flex items-center justify-center cursor-pointer active:scale-[0.98] transition-transform"
      >
        <svg viewBox="0 0 188 188" className="w-full h-full -rotate-90" aria-hidden="true">
          {/* Outer Goal ring track + progress (#50B87F) */}
          <circle
            cx="94"
            cy="94"
            r={OUTER_RADIUS}
            fill="none"
            stroke="#2B2B2B"
            strokeWidth="8"
          />
          <circle
            cx="94"
            cy="94"
            r={OUTER_RADIUS}
            fill="none"
            stroke="#50B87F"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={OUTER_CIRC}
            strokeDashoffset={outerOffset}
            style={{
              transition: 'stroke-dashoffset 450ms var(--ease-data-flow)',
            }}
          />

          {/* Inner Check-In countdown track + progress (#FFFFFF) */}
          <circle
            cx="94"
            cy="94"
            r={INNER_RADIUS}
            fill="none"
            stroke="#2B2B2B"
            strokeWidth="8"
          />
          <circle
            cx="94"
            cy="94"
            r={INNER_RADIUS}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={INNER_CIRC}
            strokeDashoffset={innerOffset}
            style={{
              transition: 'stroke-dashoffset 450ms var(--ease-data-flow)',
            }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <span className="text-[32px] font-bold tabular-telemetry text-white leading-none">
            {countdown.daysUntilCheckIn} {dayWord}
          </span>
          <span className="text-[13px] text-[#B0B0B0] mt-1 font-medium">until check-in</span>
        </div>
      </button>

      <div className="flex items-center justify-center gap-5 mt-3.5 text-[13px] text-[#DCDCDC]">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-full border-2 border-[#50B87F] inline-block"
            aria-hidden="true"
          />
          <span className="font-medium">Goal</span>
          <span className="text-[#B0B0B0] tabular-telemetry">{countdown.goalProgressPct}%</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-white" aria-hidden="true" />
          <span className="font-medium">Check-In</span>
          <span className="text-[#B0B0B0]">{checkInDay}</span>
        </span>
      </div>
    </div>
  );
};
