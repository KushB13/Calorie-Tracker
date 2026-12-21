import React from 'react';

export interface InvertedToggleSwitchProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
  className?: string;
}

/**
 * MacroFactor monochrome inverted toggle switch (docs/design.md §6.9):
 * - Visual track: 48×28px pill (ON: #FFFFFF track / #121212 thumb right; OFF: #2A2A2A track / #444444 border / #8E8E8E thumb left).
 * - Hit target: minimum 48×36px interactive button to satisfy the 36px tap-target floor (§3).
 */
export const InvertedToggleSwitch: React.FC<InvertedToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  disabled = false,
  className = '',
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={onChange}
    className={`min-w-[48px] min-h-[36px] inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed rounded-full ${className}`}
  >
    <span
      aria-hidden="true"
      className={`w-[48px] h-[28px] rounded-full p-0.5 flex items-center transition-colors duration-[220ms] ${
        checked
          ? 'bg-white justify-end'
          : 'bg-[#2A2A2A] border border-[#444444] justify-start'
      }`}
      style={{ transitionTimingFunction: 'var(--ease-spring-subtle)' }}
    >
      <span
        className={`w-6 h-6 rounded-full transition-colors duration-[220ms] ${
          checked ? 'bg-[#121212]' : 'bg-[#8E8E8E]'
        }`}
      />
    </span>
  </button>
);
