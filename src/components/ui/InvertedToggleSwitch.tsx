import React from 'react';

export interface InvertedToggleSwitchProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
  className?: string;
}

/** On/off switch: 48×28px track inside a 36px-tall hit area; the thumb slides (docs/design.md §6). */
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
      className={`w-[48px] h-[28px] rounded-full p-0.5 flex items-center border transition-colors duration-[240ms] ${
        checked ? 'bg-ink border-ink' : 'bg-surface-inset border-edge-bright'
      }`}
    >
      <span
        className={`w-[22px] h-[22px] rounded-full transition-[translate,background-color] duration-[240ms] ${
          checked ? 'bg-on-ink translate-x-5' : 'bg-ink-faint translate-x-0'
        }`}
        style={{ transitionTimingFunction: 'var(--ease-spring-subtle)' }}
      />
    </span>
  </button>
);
