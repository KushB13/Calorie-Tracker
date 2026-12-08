import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export interface AiErrorBannerProps {
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  compact?: boolean;
}

/**
 * Calm, high-contrast docs/design.md error notice for Gemini channel failures.
 * Never uses harsh red shame blocks; uses matte #1B1B1B with warm coral accent & crisp white Retry CTA.
 */
export const AiErrorBanner: React.FC<AiErrorBannerProps> = ({
  message,
  onRetry,
  retrying = false,
  compact = false,
}) => {
  return (
    <div
      role="alert"
      className={`${
        compact ? 'px-3 py-2' : 'p-3'
      } rounded-xl bg-[#1B1B1B] border border-[#F5805B]/45 flex items-start justify-between gap-2.5`}
    >
      <div className="flex items-start gap-2 min-w-0">
        <AlertTriangle className="w-4 h-4 text-[#F5805B] shrink-0 mt-0.5" />
        <span className="text-[12px] text-[#F0F0F0] leading-snug">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="px-2.5 py-1 rounded-full bg-white text-[#121212] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${retrying ? 'animate-spin' : ''}`} />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
};
