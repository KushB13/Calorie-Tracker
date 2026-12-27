import React from 'react';
import type { CheckInCountdownState } from '@/lib/strategyEngine';
import { STRATA_WIDTH, crestPoints, filledBelow } from '@/lib/strataShapes';

export interface CheckInCountdownHeroProps {
  countdown: CheckInCountdownState;
  checkInDay: string;
  onOpenCheckIn: () => void;
}

const SUN = 176;

const Hills: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox={`0 0 ${STRATA_WIDTH} 100`}
    preserveAspectRatio="none"
    className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-[100px]"
  >
    {(['surface-3', 'surface-2'] as const).map((tone, i) => (
      <path
        key={tone}
        d={filledBelow(crestPoints(2.2 + i * 2.6, 1.6).map(([x, y]) => [x, y + 24 + i * 34] as const), 100)}
        fill={`var(--color-${tone})`}
      />
    ))}
  </svg>
);

/**
 * The weekly check-in as a sunrise: the sun climbs from behind the hills as the day gets closer,
 * and on the day it stands clear of them and becomes the button.
 */
export const CheckInCountdownHero: React.FC<CheckInCountdownHeroProps> = ({
  countdown,
  checkInDay,
  onOpenCheckIn,
}) => {
  if (countdown.isCheckInReady) {
    return (
      <div className="relative pt-4 pb-6 flex justify-center overflow-hidden">
        <Hills />
        <button
          type="button"
          onClick={onOpenCheckIn}
          aria-label="Check in, it's time"
          className="mf-press mf-checkin-pulse relative rounded-full bg-ink flex flex-col items-center justify-center text-center cursor-pointer"
          style={{ width: 'min(13rem, 78 * var(--frame-vw))', height: 'min(13rem, 78 * var(--frame-vw))' }}
        >
          <span className="mf-hero !text-on-ink text-[clamp(36px,2.25rem,12*var(--frame-vw))]">Check in</span>
          <span className="mt-2 text-[1rem] font-medium text-on-ink-dim">it&apos;s time</span>
        </button>
      </div>
    );
  }

  const days = countdown.daysUntilCheckIn;
  const dayWord = days === 1 ? 'day' : 'days';
  const height = Math.min(100, Math.max(0, countdown.checkInProgressPct));

  return (
    <div className="relative h-[16.375rem] overflow-hidden">
      <div
        aria-hidden="true"
        className="mf-settle absolute right-6 rounded-full bg-ink/90"
        style={{
          width: SUN,
          height: SUN,
          bottom: 0,
          transform: `translateY(${(118 - height * 1.1).toFixed(0)}px)`,
        }}
      />
      <Hills />
      <button
        type="button"
        onClick={onOpenCheckIn}
        aria-label={`${days} ${dayWord} until check-in`}
        className="absolute left-5 top-3 text-left cursor-pointer"
      >
        <span className="mf-hero nums block text-[clamp(64px,4rem,21.3333*var(--frame-vw))] max-[359px]:text-[clamp(52px,3.25rem,17.3333*var(--frame-vw))]">
          {days} {dayWord}
        </span>
        <span className="block mt-2 text-[1rem] text-ink-dim">until check-in, {checkInDay}</span>
      </button>
    </div>
  );
};
