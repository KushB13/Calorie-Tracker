import React, { useId } from 'react';

export interface ObsidianLogoProps {
  size?: number;
  className?: string;
}

/**
 * Authoritative Obsidian Macro OS brand emblem:
 * Monolith 'O' ring forged in deep matte obsidian charcoal with the 4 MacroFactor
 * semantic data colors (#5B9DF9 Calories, #F5805B Protein, #F8D053 Fat, #50B87F Carbs)
 * inlaid as a crisp precision inner arc.
 */
export const ObsidianLogo: React.FC<ObsidianLogoProps> = ({ size = 56, className = '' }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bezelId = `obs-bezel-${uid}`;
  const coreId = `obs-core-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      role="img"
      aria-label="Obsidian Macro OS emblem"
    >
      <defs>
        <linearGradient id={bezelId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#343434" />
          <stop offset="50%" stopColor="#1E1E1E" />
          <stop offset="100%" stopColor="#121212" />
        </linearGradient>
        <linearGradient id={coreId} x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#262626" />
          <stop offset="100%" stopColor="#141414" />
        </linearGradient>
      </defs>

      {/* Outer Monolith Squircle / Obsidian Tile */}
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill={`url(#${bezelId})`}
        stroke="#3A3A3A"
        strokeWidth="1.5"
      />

      {/* Deep Recessed Ring Track */}
      <circle cx="32" cy="32" r="20.5" fill={`url(#${coreId})`} stroke="#2A2A2A" strokeWidth="5.5" />

      {/* 4-Color Precision Inner Arc (MacroFactor Semantic Data Channels) */}
      {/* Top-Right: Calories (#5B9DF9) */}
      <path
        d="M 34.8 11.7 A 20.5 20.5 0 0 1 52.3 29.2"
        stroke="#5B9DF9"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      {/* Bottom-Right: Protein (#F5805B) */}
      <path
        d="M 52.3 34.8 A 20.5 20.5 0 0 1 34.8 52.3"
        stroke="#F5805B"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      {/* Bottom-Left: Fat (#F8D053) */}
      <path
        d="M 29.2 52.3 A 20.5 20.5 0 0 1 11.7 34.8"
        stroke="#F8D053"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      {/* Top-Left: Carbs (#50B87F) */}
      <path
        d="M 11.7 29.2 A 20.5 20.5 0 0 1 29.2 11.7"
        stroke="#50B87F"
        strokeWidth="4.6"
        strokeLinecap="round"
      />

      {/* Monolith Inner 'O' Ring Core */}
      <circle cx="32" cy="32" r="10.5" fill="#121212" stroke="#FFFFFF" strokeWidth="2.4" />
      <circle cx="32" cy="32" r="3" fill="#FFFFFF" fillOpacity="0.9" />
    </svg>
  );
};
