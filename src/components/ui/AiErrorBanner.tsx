import React from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';
import { friendlyAiError } from '@/utils/aiErrors';

export interface AiErrorBannerProps {
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  compact?: boolean;
}

/**
 * Calm, adherence-neutral AI notice (docs/design.md §4, §10, §11).
 * Recessed matte well with a hairline border, a monochrome icon badge,
 * a short plain-English headline, what to do next without technical detail,
 * and a 36px tactile Retry pill.
 */
export const AiErrorBanner: React.FC<AiErrorBannerProps> = ({
  message,
  onRetry,
  retrying = false,
  compact = false,
}) => {
  const headline = /not configured|missing/i.test(message)
    ? 'AI insights unavailable'
    : "Couldn't load this insight";

  return (
    <div
      role="alert"
      className={`${
        compact ? 'p-3' : 'p-3.5'
      } rounded-[14px] bg-canvas border border-hairline flex items-center gap-3`}
    >
      <div className="w-9 h-9 rounded-xl bg-surface-2 border border-edge flex items-center justify-center shrink-0">
        <CloudOff className="w-[18px] h-[18px] text-ink-dim" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold text-ink leading-tight">{headline}</div>
        <div className="mt-0.5 text-[12.5px] text-ink-dim leading-snug break-words">
          {friendlyAiError(message)}
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="h-9 px-3.5 rounded-full bg-surface-2 hover:bg-surface-3 border border-edge text-ink text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
};
