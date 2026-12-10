import React from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';

export interface AiErrorBannerProps {
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  compact?: boolean;
}

/**
 * Calm, adherence-neutral AI notice (docs/design.md §4, §10, §11).
 * Recessed matte #181818 well with a hairline border, a monochrome icon badge,
 * a short plain-English headline, the original detail line in secondary text,
 * and a 36px tactile Retry pill. Visual-only: props and Retry behaviour are unchanged.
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
      } rounded-[14px] bg-[#181818] border border-[#2A2A2A] flex items-center gap-3`}
    >
      <div className="w-9 h-9 rounded-xl bg-[#2B2B2B] border border-[#343434] flex items-center justify-center shrink-0">
        <CloudOff className="w-[18px] h-[18px] text-[#B0B0B0]" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold text-white leading-tight">{headline}</div>
        <div className="mt-0.5 text-[12.5px] text-[#B0B0B0] leading-snug break-words">
          {message}
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="h-9 px-3.5 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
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
