import React, { useId, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

/** A list of facts on a ground section. No boxes: a hairline between rows is enough. */
export const Rows: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => <div className={`divide-y divide-ink/10 ${className}`}>{children}</div>;

const RowBody: React.FC<{
  title: string;
  detail?: React.ReactNode;
  graphic?: React.ReactNode;
  value?: React.ReactNode;
}> = ({ title, detail, graphic, value }) => (
  <>
    <span className="flex-1 min-w-0">
      <span className="block text-[16px] font-semibold text-ink leading-snug">{title}</span>
      {detail && <span className="block mt-0.5 text-[14px] text-ink-dim leading-snug nums">{detail}</span>}
    </span>
    {graphic && <span className="shrink-0">{graphic}</span>}
    {value && (
      <span className="shrink-0 min-w-[52px] text-right text-[17px] font-bold nums text-ink">{value}</span>
    )}
  </>
);

/** A row that goes somewhere (chevron), or one with its own action on the right. */
export const Row: React.FC<{
  title: string;
  detail?: React.ReactNode;
  graphic?: React.ReactNode;
  value?: React.ReactNode;
  action?: React.ReactNode;
  onClick?: () => void;
  ariaLabel?: string;
}> = ({ onClick, action, ariaLabel, ...body }) =>
  onClick ? (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="w-full min-h-[64px] py-3 flex items-center gap-3 text-left cursor-pointer"
    >
      <RowBody {...body} />
      <ChevronRight className="w-4 h-4 shrink-0 text-ink-faint" aria-hidden="true" />
    </button>
  ) : (
    <div className="min-h-[64px] py-3 flex items-center gap-3">
      <RowBody {...body} />
      {action}
    </div>
  );

/** A row that opens in place to show its chart. */
export const FoldRow: React.FC<{
  title: string;
  detail?: React.ReactNode;
  graphic?: React.ReactNode;
  value?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ defaultOpen = false, children, ...body }) => {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[64px] py-3 flex items-center gap-3 text-left cursor-pointer"
      >
        <RowBody {...body} />
        <ChevronDown
          className="w-4 h-4 shrink-0 text-ink-faint"
          style={{
            transform: open ? 'rotate(180deg)' : undefined,
            transition: 'transform var(--dur-ui) var(--ease-out-snappy)',
          }}
          aria-hidden="true"
        />
      </button>
      <div
        id={id}
        className="grid"
        style={{
          gridTemplateRows: open ? '1fr' : '0fr',
          transition: 'grid-template-rows var(--dur-ui) var(--ease-out-snappy)',
        }}
      >
        <div className="overflow-hidden" inert={!open}>
          <div className="pt-1 pb-5">{children}</div>
        </div>
      </div>
    </div>
  );
};
