import React from 'react';

export interface ObsidianIconProps {
  name?: string;
  selected?: boolean;
  size?: 'sm' | 'md';
}

const BLUE = 'var(--color-calories)';
const CORAL = 'var(--color-protein)';
const GOLD = 'var(--color-fat)';
const MINT = 'var(--color-carbs)';
const PURPLE = 'var(--color-trend)';

/**
 * Custom duotone SVG icon badges strictly adhering to docs/design.md:
 * Matte charcoal rounded containers with soft translucent
 * duotone fills and crisp strokes exclusively in the 5 semantic colors.
 */
export const ObsidianOptionIcon: React.FC<ObsidianIconProps> = ({
  name,
  selected = false,
  size = 'md',
}) => {
  if (!name) return null;

  const boxSize = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';
  const svgSize = size === 'sm' ? 18 : 22;

  const badgeClass = `${boxSize} shrink-0 flex items-center justify-center border transition-colors ${
    selected
      ? 'bg-surface-2 border-ink/30'
      : 'bg-surface-inset border-edge'
  }`;

  const renderSvg = (): React.ReactNode => {
    switch (name) {
      case 'female':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="9" r="5.5" fill={CORAL} fillOpacity="0.22" stroke={CORAL} strokeWidth="2" />
            <path d="M12 14.5V21M9 18H15" stroke={CORAL} strokeWidth="2" strokeLinecap="round" />
          </svg>
        );
      case 'male':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="10" cy="14" r="5.5" fill={BLUE} fillOpacity="0.22" stroke={BLUE} strokeWidth="2" />
            <path d="M14 10L20 4M15.5 4H20V8.5" stroke={BLUE} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'check':
      case 'checks':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9" fill={MINT} fillOpacity="0.2" stroke={MINT} strokeWidth="1.8" />
            <path d="M8.5 12.2L11 14.7L15.8 9.5" stroke={MINT} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'x':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9" fill="var(--color-ink-faint)" fillOpacity="0.16" stroke="var(--color-ink-dim)" strokeWidth="1.8" />
            <path d="M9 9L15 15M15 9L9 15" stroke="var(--color-ink-soft)" strokeWidth="2" strokeLinecap="round" />
          </svg>
        );
      case 'help':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9" fill={PURPLE} fillOpacity="0.2" stroke={PURPLE} strokeWidth="1.8" />
            <path d="M9.5 9.5A2.5 2.5 0 0 1 14.5 9.5C14.5 11.2 12 11.6 12 13.5" stroke={PURPLE} strokeWidth="2" strokeLinecap="round" />
            <circle cx="12" cy="16.8" r="1.1" fill={PURPLE} />
          </svg>
        );
      case 'down':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 7L10 13L14 9L20 15" stroke={MINT} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M15 15H20V10" stroke={MINT} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 7L10 13L14 9L20 15V19H4V7Z" fill={MINT} fillOpacity="0.18" />
          </svg>
        );
      case 'up':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 16L10 10L14 14L20 8" stroke={CORAL} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M15 8H20V13" stroke={CORAL} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 16L10 10L14 14L20 8V19H4V16Z" fill={CORAL} fillOpacity="0.18" />
          </svg>
        );
      case 'minus':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3" y="9" width="18" height="6" rx="3" fill={BLUE} fillOpacity="0.2" stroke={BLUE} strokeWidth="1.8" />
            <line x1="7" y1="12" x2="17" y2="12" stroke={BLUE} strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        );
      case 'couch':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M5 10V7.5A2.5 2.5 0 0 1 7.5 5H16.5A2.5 2.5 0 0 1 19 7.5V10" fill={PURPLE} fillOpacity="0.18" stroke={PURPLE} strokeWidth="1.8" />
            <rect x="3" y="10" width="18" height="6" rx="2.5" fill={PURPLE} fillOpacity="0.25" stroke={PURPLE} strokeWidth="1.8" />
            <path d="M6 16V18.5M18 16V18.5" stroke={PURPLE} strokeWidth="2" strokeLinecap="round" />
          </svg>
        );
      case 'footprints':
      case 'runner':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <ellipse cx="8.5" cy="9" rx="2.7" ry="4.2" fill={MINT} fillOpacity="0.24" stroke={MINT} strokeWidth="1.8" />
            <circle cx="8.5" cy="15.8" r="1.7" fill={MINT} />
            <ellipse cx="15.5" cy="13" rx="2.7" ry="4.2" fill={MINT} fillOpacity="0.24" stroke={MINT} strokeWidth="1.8" />
            <circle cx="15.5" cy="19.8" r="1.7" fill={MINT} />
          </svg>
        );
      case 'active':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z" fill={GOLD} fillOpacity="0.24" stroke={GOLD} strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
        );
      case 'cal0':
      case 'cal1':
      case 'cal2':
      case 'cal3': {
        const level = Number(name.slice(3));
        const col = level === 0 ? 'var(--color-ink-faint)' : level === 1 ? BLUE : level === 2 ? MINT : GOLD;
        const dots = level === 0 ? 0 : level === 1 ? 2 : level === 2 ? 4 : 6;
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3.5" y="5" width="17" height="15" rx="3" fill={col} fillOpacity="0.16" stroke={col} strokeWidth="1.8" />
            <path d="M8 3V6.5M16 3V6.5M3.5 9.5H20.5" stroke={col} strokeWidth="1.8" strokeLinecap="round" />
            {[
              [8, 13],
              [12, 13],
              [16, 13],
              [8, 16.5],
              [12, 16.5],
              [16, 16.5],
            ].map(([cx, cy], idx) => (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r="1.2"
                fill={idx < dots ? col : 'var(--color-edge-strong)'}
              />
            ))}
          </svg>
        );
      }
      case 'sig0':
      case 'sig1':
      case 'sig2':
      case 'sig3': {
        const bars = Number(name.slice(3));
        const col = bars === 0 ? 'var(--color-ink-faint)' : bars === 1 ? BLUE : bars === 2 ? PURPLE : GOLD;
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="4" y="14" width="3.8" height="6" rx="1.4" fill={bars >= 1 ? col : 'var(--color-surface-3)'} />
            <rect x="10.1" y="10" width="3.8" height="10" rx="1.4" fill={bars >= 2 ? col : 'var(--color-surface-3)'} />
            <rect x="16.2" y="5" width="3.8" height="15" rx="1.4" fill={bars >= 3 ? col : 'var(--color-surface-3)'} />
          </svg>
        );
      }
      case 'scale_minus':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="4" y="4" width="16" height="16" rx="4" fill={BLUE} fillOpacity="0.18" stroke={BLUE} strokeWidth="1.8" />
            <path d="M8 12H16M13 9L16 12L13 15" stroke={BLUE} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="rotate(90 12 12)" />
          </svg>
        );
      case 'scale_eq':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="4" y="4" width="16" height="16" rx="4" fill={PURPLE} fillOpacity="0.2" stroke={PURPLE} strokeWidth="1.8" />
            <path d="M8 10H16M8 14H16" stroke={PURPLE} strokeWidth="2.1" strokeLinecap="round" />
          </svg>
        );
      case 'scale_plus':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="4" y="4" width="16" height="16" rx="4" fill={CORAL} fillOpacity="0.2" stroke={CORAL} strokeWidth="1.8" />
            <path d="M8 12H16M12 8V16" stroke={CORAL} strokeWidth="2.1" strokeLinecap="round" />
          </svg>
        );
      case 'recomp':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M18.5 9A7 7 0 0 0 6.8 6.8L5 8.5" stroke={PURPLE} strokeWidth="2" strokeLinecap="round" />
            <path d="M5 5V8.5H8.5" stroke={PURPLE} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M5.5 15A7 7 0 0 0 17.2 17.2L19 15.5" stroke={MINT} strokeWidth="2" strokeLinecap="round" />
            <path d="M19 19V15.5H15.5" stroke={MINT} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'athletic':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" fill={GOLD} fillOpacity="0.18" stroke={GOLD} strokeWidth="1.8" />
            <path d="M13 6.5L8.5 12.5H12L11 17.5L15.5 11.5H12L13 6.5Z" fill={GOLD} />
          </svg>
        );
      case 'dumbbell':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3" y="8" width="3.5" height="8" rx="1.2" fill={PURPLE} fillOpacity="0.3" stroke={PURPLE} strokeWidth="1.8" />
            <rect x="17.5" y="8" width="3.5" height="8" rx="1.2" fill={PURPLE} fillOpacity="0.3" stroke={PURPLE} strokeWidth="1.8" />
            <rect x="6.5" y="6.5" width="2.5" height="11" rx="1" fill={PURPLE} />
            <rect x="15" y="6.5" width="2.5" height="11" rx="1" fill={PURPLE} />
            <line x1="9" y1="12" x2="15" y2="12" stroke={PURPLE} strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        );
      case 'leaf':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M19.5 4.5C12 4.5 6 8.5 5.5 16.5C5.4 18.2 7 19.5 8.5 19.3C15.5 18.5 19.5 12.5 19.5 4.5Z" fill={MINT} fillOpacity="0.24" stroke={MINT} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M5 19.5L13.5 11" stroke={MINT} strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );
      case 'star':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 3.5L14.7 8.9L20.6 9.8L16.3 14L17.3 19.9L12 17.1L6.7 19.9L7.7 14L3.4 9.8L9.3 8.9L12 3.5Z" fill={GOLD} fillOpacity="0.24" stroke={GOLD} strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
        );
      case 'sliders':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <line x1="4" y1="7" x2="20" y2="7" stroke={BLUE} strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="9" cy="7" r="2.3" fill="var(--color-surface-1)" stroke={BLUE} strokeWidth="2" />
            <line x1="4" y1="12" x2="20" y2="12" stroke={PURPLE} strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="15" cy="12" r="2.3" fill="var(--color-surface-1)" stroke={PURPLE} strokeWidth="2" />
            <line x1="4" y1="17" x2="20" y2="17" stroke={MINT} strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="11" cy="17" r="2.3" fill="var(--color-surface-1)" stroke={MINT} strokeWidth="2" />
          </svg>
        );
      case 'alert':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 3.5L20.5 18.5H3.5L12 3.5Z" fill={GOLD} fillOpacity="0.2" stroke={GOLD} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="12" y1="9.5" x2="12" y2="13.5" stroke={GOLD} strokeWidth="2" strokeLinecap="round" />
            <circle cx="12" cy="16.3" r="1" fill={GOLD} />
          </svg>
        );
      case 'moon':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5A7.5 7.5 0 1 0 19.5 14.5Z" fill={PURPLE} fillOpacity="0.24" stroke={PURPLE} strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
        );
      case 'droplet':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 3.5C12 3.5 6 10.3 6 14.5A6 6 0 0 0 18 14.5C18 10.3 12 3.5 12 3.5Z" fill={BLUE} fillOpacity="0.25" stroke={BLUE} strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
        );
      case 'clock':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" fill={BLUE} fillOpacity="0.18" stroke={BLUE} strokeWidth="1.8" />
            <path d="M12 7.5V12L15 14" stroke={BLUE} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'bars_even':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="4" y="10" width="3.5" height="9" rx="1.2" fill={BLUE} />
            <rect x="10.25" y="10" width="3.5" height="9" rx="1.2" fill={BLUE} />
            <rect x="16.5" y="10" width="3.5" height="9" rx="1.2" fill={BLUE} />
            <line x1="4" y1="7" x2="20" y2="7" stroke={BLUE} strokeOpacity="0.5" strokeWidth="1.6" strokeDasharray="2 2" />
          </svg>
        );
      case 'bars_wave':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="4" y="13" width="3.5" height="6" rx="1.2" fill={BLUE} fillOpacity="0.6" />
            <rect x="10.25" y="6.5" width="3.5" height="12.5" rx="1.2" fill={MINT} />
            <rect x="16.5" y="9.5" width="3.5" height="9.5" rx="1.2" fill={PURPLE} />
          </svg>
        );
      case 'balance':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="8" stroke="var(--color-surface-3)" strokeWidth="3.2" />
            <path d="M12 4 A8 8 0 0 1 20 12" stroke={CORAL} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M20 12 A8 8 0 0 1 12 20" stroke={GOLD} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M12 20 A8 8 0 0 1 4 12" stroke={MINT} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M4 12 A8 8 0 0 1 12 4" stroke={BLUE} strokeWidth="3.2" strokeLinecap="round" />
          </svg>
        );
      case 'bowl':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 12H20C20 16.4 16.4 19.5 12 19.5C7.6 19.5 4 16.4 4 12Z" fill={MINT} fillOpacity="0.24" stroke={MINT} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M8 9C8 7.5 9.5 6.5 12 6.5C14.5 6.5 16 7.5 16 9" stroke={MINT} strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );
      case 'plate':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="8" fill={CORAL} fillOpacity="0.18" stroke={CORAL} strokeWidth="1.8" />
            <circle cx="12" cy="12" r="4.2" stroke={CORAL} strokeWidth="1.6" strokeDasharray="3 2" />
          </svg>
        );
      case 'avocado':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 3.5C8.5 3.5 6 8.5 6 13.2C6 17.3 8.6 20 12 20C15.4 20 18 17.3 18 13.2C18 8.5 15.5 3.5 12 3.5Z" fill={GOLD} fillOpacity="0.22" stroke={GOLD} strokeWidth="1.8" />
            <circle cx="12" cy="14" r="3" fill={GOLD} fillOpacity="0.65" />
          </svg>
        );
      case 'peanut':
      case 'prot_med':
      case 'prot_high':
      case 'prot_max': {
        const tier =
          name === 'peanut' ? 1 : name === 'prot_med' ? 2 : name === 'prot_high' ? 3 : 4;
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            {[0, 1, 2, 3].map((idx) => (
              <rect
                key={idx}
                x={3.5 + idx * 4.5}
                y={15 - idx * 3}
                width="3.2"
                height={5 + idx * 3}
                rx="1.2"
                fill={idx < tier ? CORAL : 'var(--color-surface-3)'}
                fillOpacity={idx < tier ? 0.95 : 1}
              />
            ))}
          </svg>
        );
      }
      case 'daily_overview':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="3.5"
              y="4.5"
              width="17"
              height="15"
              rx="3.5"
              fill={PURPLE}
              fillOpacity="0.18"
              stroke={PURPLE}
              strokeWidth="1.8"
            />
            <path
              d="M7.5 14.5L10.5 11.2L13.2 13.4L16.8 9"
              stroke={BLUE}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="16.8" cy="9" r="1.8" fill="var(--color-canvas-alt)" stroke={GOLD} strokeWidth="1.6" />
          </svg>
        );
      case 'vitality':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 20C12 20 4.5 15.2 4.5 9.5C4.5 6.8 6.5 5 8.9 5C10.4 5 11.5 5.8 12 6.8C12.5 5.8 13.6 5 15.1 5C17.5 5 19.5 6.8 19.5 9.5C19.5 15.2 12 20 12 20Z"
              fill={MINT}
              fillOpacity="0.2"
              stroke={MINT}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M7.5 11.5H9.8L11.1 8.8L12.9 14L14.2 11.5H16.5"
              stroke="var(--color-ink)"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );
      case 'trend_forecast':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4 16.5C7 15.5 9.5 11.5 12.5 12C15.5 12.5 17.5 8.5 20 7.5"
              stroke={PURPLE}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M4 16.5C7 15.5 9.5 11.5 12.5 12C15.5 12.5 17.5 8.5 20 7.5V19H4V16.5Z"
              fill={PURPLE}
              fillOpacity="0.18"
            />
            <circle cx="12.5" cy="12" r="2.2" fill="var(--color-canvas-alt)" stroke={PURPLE} strokeWidth="1.8" />
            <circle cx="20" cy="7.5" r="2.2" fill="var(--color-canvas-alt)" stroke={BLUE} strokeWidth="1.8" />
          </svg>
        );
      case 'micronutrients':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="9.5" cy="10" r="4.5" fill={MINT} fillOpacity="0.22" stroke={MINT} strokeWidth="1.8" />
            <circle cx="15.5" cy="14" r="4" fill={GOLD} fillOpacity="0.22" stroke={GOLD} strokeWidth="1.8" />
            <circle cx="15.5" cy="7.2" r="2.2" fill={BLUE} fillOpacity="0.28" stroke={BLUE} strokeWidth="1.6" />
          </svg>
        );
      case 'readiness':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="8" fill={BLUE} fillOpacity="0.18" stroke={BLUE} strokeWidth="1.8" />
            <path
              d="M12.8 7.2L8.8 12.6H12L11.2 16.8L15.2 11.4H12L12.8 7.2Z"
              fill={MINT}
              fillOpacity="0.32"
              stroke={MINT}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        );
      case 'split_architect':
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="4" y="4.5" width="7" height="6.5" rx="2" fill={PURPLE} fillOpacity="0.24" stroke={PURPLE} strokeWidth="1.7" />
            <rect x="13" y="4.5" width="7" height="6.5" rx="2" fill={BLUE} fillOpacity="0.24" stroke={BLUE} strokeWidth="1.7" />
            <rect x="4" y="13" width="7" height="6.5" rx="2" fill={CORAL} fillOpacity="0.24" stroke={CORAL} strokeWidth="1.7" />
            <rect x="13" y="13" width="7" height="6.5" rx="2" fill={MINT} fillOpacity="0.24" stroke={MINT} strokeWidth="1.7" />
          </svg>
        );
      default:
        return (
          <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="7" fill={BLUE} fillOpacity="0.22" stroke={BLUE} strokeWidth="1.8" />
            <circle cx="12" cy="12" r="2.2" fill={BLUE} />
          </svg>
        );
    }
  };

  return <div className={badgeClass}>{renderSvg()}</div>;
};
