import React, { useEffect, useRef, useState } from 'react';
import { BUDDY_SPRITES } from '@/components/buddy/buddySprites';
import { PixelBuddy, type BuddyMood } from '@/components/buddy/PixelBuddy';
import { useBuddyStore } from '@/store/useBuddyStore';

export interface BuddyRoamerProps {
  /** Whether the floating Search + AI pill bar sits above the 5-slot nav bar */
  aboveSearchBar: boolean;
  /** Hide completely while inside Buddy Chat or full-screen modal sheets */
  hidden?: boolean;
  onOpenBuddyChat: () => void;
}

/**
 * Non-distracting 2D pixel companion that gently roams along the top ledge of the bottom dock
 * inside the 430px mobile shell. Pointer events pass through the entire track except the
 * buddy itself so it never blocks scrolling, cards, or inputs.
 */
export const BuddyRoamer: React.FC<BuddyRoamerProps> = ({
  aboveSearchBar,
  hidden = false,
  onOpenBuddyChat,
}) => {
  const species = useBuddyStore((s) => s.species);
  const roamEnabled = useBuddyStore((s) => s.roamEnabled);
  const announcement = useBuddyStore((s) => s.announcement);
  const clearAnnouncement = useBuddyStore((s) => s.clearAnnouncement);

  const def = BUDDY_SPRITES[species];
  const trackRef = useRef<HTMLDivElement>(null);

  // Position as percentage [8..86] inside the 430px mobile shell so it adapts cleanly to any screen width
  const [posPct, setPosPct] = useState(82);
  const [facing, setFacing] = useState<'left' | 'right'>('left');
  const [walking, setWalking] = useState(false);
  const [mood, setMood] = useState<BuddyMood>('idle');
  const [walkDurationMs, setWalkDurationMs] = useState(1400);
  const [speech, setSpeech] = useState<string | null>(null);

  const posRef = useRef(posPct);
  posRef.current = posPct;

  // React to transient announcements (e.g., "Logged 3 items!", "Right here!")
  useEffect(() => {
    if (!announcement) return;
    setSpeech(announcement.text);
    setMood('happy');
    const hopReset = window.setTimeout(() => setMood('idle'), 520);
    const hideTimer = window.setTimeout(() => {
      setSpeech(null);
      clearAnnouncement();
    }, 3400);
    return () => {
      window.clearTimeout(hopReset);
      window.clearTimeout(hideTimer);
    };
  }, [announcement, clearAnnouncement]);

  // Autonomous calm roaming + looking around loop
  useEffect(() => {
    if (hidden || !roamEnabled) {
      setWalking(false);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setWalking(false);
      setPosPct(84);
      return;
    }

    let cancelled = false;
    let timerA: number | undefined;
    let timerB: number | undefined;

    const scheduleNext = () => {
      const pauseMs = 3400 + Math.random() * 4200;
      timerA = window.setTimeout(() => {
        if (cancelled) return;

        const roll = Math.random();
        if (roll < 0.34) {
          // Curious look-around in place: glance opposite direction briefly
          setMood('curious');
          setFacing((f) => (f === 'left' ? 'right' : 'left'));
          timerB = window.setTimeout(() => {
            if (cancelled) return;
            setMood('idle');
            scheduleNext();
          }, 1150);
          return;
        }

        // Gentle stroll to a new spot along the ledge
        const current = posRef.current;
        let next = 10 + Math.random() * 76;
        // Keep walks noticeable but not frantically crossing the full screen every time
        if (Math.abs(next - current) < 14) {
          next = current > 50 ? Math.max(12, current - 26) : Math.min(84, current + 26);
        }
        const distance = Math.abs(next - current);
        const duration = Math.round(900 + distance * 32);

        setFacing(next < current ? 'left' : 'right');
        setWalkDurationMs(duration);
        setWalking(true);
        setPosPct(next);

        timerB = window.setTimeout(() => {
          if (cancelled) return;
          setWalking(false);
          scheduleNext();
        }, duration);
      }, pauseMs);
    };

    scheduleNext();
    return () => {
      cancelled = true;
      window.clearTimeout(timerA);
      window.clearTimeout(timerB);
    };
  }, [hidden, roamEnabled]);

  // Keep docked neatly on the right when roaming is paused
  useEffect(() => {
    if (!roamEnabled) {
      setWalking(false);
      setWalkDurationMs(350);
      setPosPct(85);
      setFacing('left');
    }
  }, [roamEnabled]);

  if (hidden) return null;

  const handleTapBuddy = () => {
    setMood('happy');
    window.setTimeout(() => {
      onOpenBuddyChat();
    }, 140);
  };

  // Walk on a dedicated dock ledge directly above the search bar / nav. The ledge fades into the
  // #121212 dock and AppShell reserves matching bottom padding, so the buddy never overlaps
  // scroll content, buttons or chart labels (docs/design.md §7, §11.2).
  const bottomOffsetClass = aboveSearchBar ? 'bottom-[126px]' : 'bottom-[64px]';

  return (
    <div
      ref={trackRef}
      aria-hidden={false}
      className={`fixed ${bottomOffsetClass} left-1/2 -translate-x-1/2 w-full max-w-[430px] h-[58px] z-[25] pointer-events-none select-none transition-[bottom] duration-200 bg-gradient-to-t from-[#121212] via-[#121212]/95 to-[#121212]/0`}
    >
      <div
        className="absolute bottom-0"
        style={{
          left: `${posPct}%`,
          transform: 'translateX(-50%)',
          transition: `left ${walkDurationMs}ms linear`,
        }}
      >
        {/* Transient speech bubble (pointer-events-none so it never blocks taps) */}
        {speech && (
          <div
            className={`pointer-events-none absolute -top-10 ${
              posPct < 28
                ? 'left-0'
                : posPct > 72
                  ? 'right-0'
                  : 'left-1/2 -translate-x-1/2'
            }`}
          >
            <div
              role="status"
              className="mf-bubble-in max-w-[calc(min(100vw,430px)-24px)] truncate whitespace-nowrap px-3.5 py-1.5 rounded-full bg-[#222222] border border-[#343434] text-[13px] font-medium text-white shadow-lg flex items-center gap-1.5"
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: def.accent }}
              />
              <span className="truncate">{speech}</span>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleTapBuddy}
          aria-label={`Chat with ${def.name} your pixel buddy`}
          title={`Tap to chat with ${def.name}`}
          className="pointer-events-auto relative group p-1 rounded-2xl cursor-pointer focus-visible:ring-2 focus-visible:ring-white/60 active:scale-95 transition-transform"
        >
          {/* Subtle hover/focus matte halo — stays invisible at rest so the buddy blends cleanly */}
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-2xl bg-[#222222]/0 group-hover:bg-[#222222]/80 border border-transparent group-hover:border-[#343434] transition-colors"
          />
          <span className="relative block">
            <PixelBuddy
              species={species}
              scale={3}
              walking={walking}
              facing={facing}
              mood={mood}
              blink
              bob
              shadow
            />
          </span>
        </button>
      </div>
    </div>
  );
};
