import React, { useId } from 'react';

export interface ObsidianLogoProps {
  size?: number;
  className?: string;
}

/** Brand mark: a cut stone whose layers are the three macros (docs/design.md §6). */
export const ObsidianLogo: React.FC<ObsidianLogoProps> = ({ size = 56, className = '' }) => {
  const clipId = `obs-stone-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      role="img"
      aria-label="Obsidian logo"
    >
      <clipPath id={clipId}>
        <rect width="64" height="64" rx="17" />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <rect width="64" height="64" fill="var(--color-surface-3)" />
        <path d="M0 24Q16 17 32 23T64 21V64H0Z" fill="var(--color-fat)" />
        <path d="M0 36Q16 42 32 36T64 37V64H0Z" fill="var(--color-protein)" />
        <path d="M0 50Q16 44 32 49T64 48V64H0Z" fill="var(--color-carbs)" />
      </g>
    </svg>
  );
};
