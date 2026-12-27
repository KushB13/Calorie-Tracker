import React from 'react';

const CHANNELS = ['protein', 'fat', 'carbs'] as const;

const bandStyle = (channel: string, i: number) =>
  ({
    backgroundColor: `var(--color-${channel})`,
    '--stagger': `${(2 - i) * 150}ms`,
  }) as React.CSSProperties;

/** Waiting: the app's own layers stack up, again and again. `fill` takes the height it is given. */
export const StackingLayers: React.FC<{ label?: string; fill?: boolean }> = ({ label = 'Loading', fill = false }) => (
  <div role="status" className={`w-full ${fill ? 'h-full' : ''}`}>
    <span className="sr-only">{label}</span>
    <div aria-hidden="true" className={fill ? 'h-full flex flex-col' : 'space-y-1.5'}>
      {CHANNELS.map((channel, i) => (
        // The faint band is there from the first frame, so the wait never starts out blank
        <div key={channel} className={`relative overflow-hidden ${fill ? 'flex-1' : 'h-8 rounded-[10px]'}`}>
          <div className="absolute inset-0 opacity-25" style={{ backgroundColor: `var(--color-${channel})` }} />
          <div
            className={`mf-layer-stack absolute inset-0 ${fill ? '' : 'rounded-[10px]'}`}
            style={bandStyle(channel, i)}
          />
        </div>
      ))}
    </div>
  </div>
);

/** The same three layers at the size of an icon, for a button or a line of text that is waiting. */
export const StackingMark: React.FC<{ className?: string }> = ({ className = 'w-4' }) => (
  <span aria-hidden="true" className={`inline-block shrink-0 space-y-[2px] ${className}`}>
    {CHANNELS.map((channel, i) => (
      <span key={channel} className="mf-layer-stack block h-1 rounded-full" style={bandStyle(channel, i)} />
    ))}
  </span>
);
