import React from 'react';
import { Crest } from '@/components/strata/Ground';

interface State {
  hasError: boolean;
}

/** Catches any crash while drawing a screen, so there is always a way back and never a blank page. */
export class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  handleRecover = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div role="alert" className="mf-mobile-shell flex flex-col bg-canvas text-ink">
        <div className="flex-1 flex flex-col justify-end px-5 pt-16 pb-16">
          <h1 className="mf-hero text-[clamp(44px,2.75rem,14.6667*var(--frame-vw))]">This screen hit a problem</h1>
          <p className="mt-4 text-[1.0625rem] text-ink-soft leading-[1.45]">
            What you logged is safe. Try again, or load the app from the start.
          </p>
        </div>
        <div className="relative bg-surface-2 px-5 pt-8 pb-10 space-y-2.5">
          <Crest tone="surface-2" seed={2.4} />
          <button type="button" onClick={this.handleRecover} className="mf-press mf-btn-white w-full min-h-[52px]">
            Try again
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mf-press mf-chip w-full min-h-12"
          >
            Reload the app
          </button>
        </div>
      </div>
    );
  }
}
