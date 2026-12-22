import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

/**
 * Top-level docs/design.md error boundary so no component error can ever leave a blank black screen.
 */
export class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  handleRecover = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-deep text-ink flex items-center justify-center p-5">
          <div className="w-full max-w-[390px] p-5 rounded-2xl bg-surface-1 border border-hairline space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-surface-2 border border-edge flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-protein" />
              </div>
              <div>
                <div className="mf-display-title text-[14px]">This screen hit a problem</div>
                <div className="text-[12px] text-ink-dim">
                  Obsidian prevented a screen crash
                </div>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-canvas-alt border border-hairline text-[12px] nums text-ink-soft break-words">
              {this.state.message}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={this.handleRecover}
                className="flex-1 h-11 mf-btn-white text-[13.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Try Again</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="h-11 px-4 rounded-full bg-surface-2 border border-edge text-[13px] font-semibold text-ink cursor-pointer"
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
