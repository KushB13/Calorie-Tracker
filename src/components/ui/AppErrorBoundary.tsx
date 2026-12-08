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
        <div className="min-h-dvh bg-[#121212] text-white flex items-center justify-center p-5">
          <div className="w-full max-w-[390px] p-5 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#2B2B2B] border border-[#343434] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-[#F5805B]" />
              </div>
              <div>
                <div className="mf-display-title text-[14px]">VIEW RECOVERED</div>
                <div className="text-[12px] text-[#9E9E9E]">
                  Obsidian prevented a screen crash
                </div>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E] text-[12px] font-mono-telemetry text-[#D4D4D4] break-words">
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
                className="h-11 px-4 rounded-full bg-[#2B2B2B] border border-[#383838] text-[13px] font-semibold text-white cursor-pointer"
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
