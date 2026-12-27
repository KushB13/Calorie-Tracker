import React from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';
import { StackingMark } from '@/components/ui/StackingLayers';
import { friendlyAiError } from '@/utils/aiErrors';

export interface AiErrorBannerProps {
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  compact?: boolean;
}

/** Says that Coach couldn't answer and what to do, in one calm line without technical detail. */
export const AiErrorBanner: React.FC<AiErrorBannerProps> = ({
  message,
  onRetry,
  retrying = false,
  compact = false,
}) => (
  <div role="alert" className={`flex big:flex-wrap items-center gap-3 rounded-[14px] bg-ink/8 pl-4 pr-2 ${compact ? 'py-2' : 'py-3'}`}>
    <CloudOff className="w-[18px] h-[18px] text-ink-dim shrink-0" aria-hidden="true" />
    <p className="min-w-0 flex-1 big:flex-[1_0_70%] text-[0.875rem] text-ink-soft leading-snug break-words">
      {friendlyAiError(message)}
    </p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="mf-press mf-chip px-3.5 disabled:opacity-50"
      >
        {retrying ? <StackingMark className="w-3.5" /> : <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
        <span>Retry</span>
      </button>
    )}
  </div>
);
