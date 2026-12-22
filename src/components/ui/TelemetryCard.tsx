import React from 'react';

export interface TelemetryCardProps {
  children: React.ReactNode;
  className?: string;
  microLabel?: string;
  title?: string;
  rightSlot?: React.ReactNode;
  interactive?: boolean;
  onClick?: () => void;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddingMap = {
  none: '',
  sm: 'p-3.5',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

export const TelemetryCard: React.FC<TelemetryCardProps> = ({
  children,
  className = '',
  microLabel,
  title,
  rightSlot,
  interactive = false,
  onClick,
  padding = 'md',
}) => {
  const Component = onClick ? 'button' : 'section';
  return (
    <Component
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={[
        'obsidian-card text-left w-full mf-card-enter transition-colors duration-200',
        paddingMap[padding],
        interactive || onClick
          ? 'mf-press cursor-pointer hover:bg-surface-inset active:bg-surface-2'
          : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {(microLabel || title || rightSlot) && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 mb-3.5">
          <div className="min-w-0">
            {microLabel && <div className="type-micro-label mb-1">{microLabel}</div>}
            {title && <h3 className="type-card-title">{title}</h3>}
          </div>
          {rightSlot && <div className="shrink-0 ml-auto">{rightSlot}</div>}
        </div>
      )}
      {children}
    </Component>
  );
};
