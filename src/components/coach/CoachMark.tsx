import React from 'react';

/** Coach's mark: a solid layer with the next one dotted above it (docs/design.md §10). */
export const CoachMark: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={`shrink-0 ${className}`}>
    <path
      d="M2 8.5q5-4.4 10 0t10 0"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeDasharray="2.6 4"
    />
    <path d="M2 14.5q5-4.4 10 0t10 0V18a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z" fill="currentColor" />
  </svg>
);
