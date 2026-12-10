import React, { useEffect, useState } from 'react';
import { BUDDY_SPRITES, getSpriteRuns, type BuddySpecies } from '@/components/buddy/buddySprites';

export type BuddyMood = 'idle' | 'happy' | 'curious' | 'thinking';

export interface PixelBuddyProps {
  species: BuddySpecies;
  /** Integer pixel scale (keeps edges perfectly crisp). 3 → 48px sprite. */
  scale?: number;
  walking?: boolean;
  facing?: 'left' | 'right';
  mood?: BuddyMood;
  /** Auto-blink every few seconds */
  blink?: boolean;
  /** Gentle breathing / hover bob while idle */
  bob?: boolean;
  shadow?: boolean;
  className?: string;
  title?: string;
}

/**
 * Crisp code-drawn pixel buddy rendered as merged SVG rects (`shape-rendering: crispEdges`).
 * Walk cycle, natural blinking, idle breathing/floating, curious look-around, happy hop,
 * and thinking indicator are all driven cleanly in code with zero external images.
 */
export const PixelBuddy: React.FC<PixelBuddyProps> = ({
  species,
  scale = 3,
  walking = false,
  facing = 'right',
  mood = 'idle',
  blink = true,
  bob = true,
  shadow = true,
  className = '',
  title,
}) => {
  const def = BUDDY_SPRITES[species];
  const [step, setStep] = useState<0 | 1>(0);
  const [blinking, setBlinking] = useState(false);

  // Walk cycle
  useEffect(() => {
    if (!walking) {
      setStep(0);
      return;
    }
    const id = window.setInterval(
      () => setStep((s) => (s === 0 ? 1 : 0)),
      def.floats ? 320 : 210
    );
    return () => window.clearInterval(id);
  }, [walking, def.floats]);

  // Natural, irregular blinking (occasional double-blink)
  useEffect(() => {
    if (!blink) return;
    let t1: number | undefined;
    let t2: number | undefined;
    let cancelled = false;
    const schedule = () => {
      t1 = window.setTimeout(() => {
        if (cancelled) return;
        setBlinking(true);
        t2 = window.setTimeout(() => {
          setBlinking(false);
          if (Math.random() < 0.22) {
            t2 = window.setTimeout(() => {
              setBlinking(true);
              t2 = window.setTimeout(() => setBlinking(false), 110);
            }, 140);
          }
          schedule();
        }, 120);
      }, 2400 + Math.random() * 3200);
    };
    schedule();
    return () => {
      cancelled = true;
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [blink]);

  const runs = getSpriteRuns(species, { blink: blinking, step });
  const size = 16 * scale;

  const motionClass =
    mood === 'happy'
      ? 'mf-buddy-hop'
      : mood === 'curious'
        ? 'mf-buddy-curious'
        : bob
          ? def.floats
            ? 'mf-buddy-float'
            : walking
              ? ''
              : 'mf-buddy-breathe'
          : '';

  return (
    <span
      className={`relative inline-block select-none ${className}`}
      style={{ width: size, height: size + (shadow ? scale : 0) }}
      title={title}
    >
      {shadow && (
        <span
          aria-hidden="true"
          className="absolute left-1/2 -translate-x-1/2 rounded-[50%] bg-black/50 transition-transform duration-200"
          style={{
            bottom: 0,
            width: size * (mood === 'happy' ? 0.5 : 0.62),
            height: Math.max(3, scale * 1.5),
          }}
        />
      )}

      {mood === 'thinking' && (
        <span
          aria-hidden="true"
          className="absolute -top-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#222222] border border-[#343434]"
        >
          <span
            className="w-1 h-1 rounded-full animate-bounce"
            style={{ backgroundColor: def.accent, animationDelay: '0ms' }}
          />
          <span
            className="w-1 h-1 rounded-full animate-bounce"
            style={{ backgroundColor: def.accent, animationDelay: '140ms' }}
          />
          <span
            className="w-1 h-1 rounded-full animate-bounce"
            style={{ backgroundColor: def.accent, animationDelay: '280ms' }}
          />
        </span>
      )}

      <span
        className={`absolute left-0 top-0 block ${motionClass}`}
        style={{ width: size, height: size, ['--px' as string]: `${scale}px` }}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 16 16"
          shapeRendering="crispEdges"
          role="img"
          aria-label={`${def.name} the ${def.kind.toLowerCase()}`}
          style={{
            transform: facing === 'left' ? 'scaleX(-1)' : undefined,
            imageRendering: 'pixelated',
            display: 'block',
          }}
        >
          {runs.map((r, i) => (
            <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.color} />
          ))}
        </svg>
      </span>
    </span>
  );
};
