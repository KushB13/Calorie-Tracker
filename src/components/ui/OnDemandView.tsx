import React, { Suspense, useState } from 'react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { StackingLayers } from '@/components/ui/StackingLayers';
import { LoadError, forgetFailedLoads, reloadIfOnline } from '@/lib/onDemand';

const NOT_LOADED = 'This part didn’t load';

/** What someone sees when part of the app did not download. In a sheet, the sheet's title says it. */
export const NotLoaded: React.FC<{ onRetry: () => void; inSheet?: boolean }> = ({ onRetry, inSheet = false }) => (
  <div role="alert">
    {!inSheet && <h2 className="mf-hero text-[clamp(34px,2.125rem,11.3333*var(--frame-vw))] !leading-[1.05] mb-3">{NOT_LOADED}</h2>}
    <p className="text-[1rem] text-ink-soft leading-[1.45]">
      What you logged is safe. Check your connection and try again.
    </p>
    <button type="button" onClick={onRetry} className="mf-press mt-6 w-full min-h-[52px] mf-btn-white text-[1.0625rem]">
      Try again
    </button>
  </div>
);

/** Catches only downloads that failed. Anything else is a real crash, for AppErrorBoundary. */
class LoadBoundary extends React.Component<
  { children: React.ReactNode; renderFailed: (retry: () => void) => React.ReactNode },
  { error: unknown }
> {
  state = { error: null as unknown };

  // Leaving a screen that failed and coming back tries again
  componentWillUnmount() {
    if (this.state.error !== null) forgetFailedLoads();
  }

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  retried = false;

  componentDidCatch() {
    if (this.retried) void reloadIfOnline();
  }

  retry = () => {
    this.retried = true;
    forgetFailedLoads();
    this.setState({ error: null });
  };

  render() {
    if (this.state.error === null) return this.props.children;
    if (!(this.state.error instanceof LoadError)) throw this.state.error;
    return this.props.renderFailed(this.retry);
  }
}

export const ScreenOnDemand: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <LoadBoundary
    renderFailed={(retry) => (
      <div className="min-h-dvh px-5 pt-24 pb-40">
        <NotLoaded onRetry={retry} />
      </div>
    )}
  >
    <Suspense
      fallback={
        <div className="min-h-dvh px-5 pt-[34dvh]">
          <StackingLayers />
        </div>
      }
    >
      {children}
    </Suspense>
  </LoadBoundary>
);

/** A sheet downloads when it is first opened. The sheet itself is there at once, so a tap is answered. */
export const SheetOnDemand: React.FC<{ open: boolean; onClose: () => void; children: React.ReactNode }> = ({
  open,
  onClose,
  children,
}) => {
  const [wanted, setWanted] = useState(open);
  if (open && !wanted) setWanted(true);
  if (!wanted) return null;
  const inSheet = (title: string, content: React.ReactNode) => (
    <BottomSheetModal open={open} onClose={onClose} title={title}>
      <div className="pt-2 pb-6">{content}</div>
    </BottomSheetModal>
  );
  return (
    <LoadBoundary renderFailed={(retry) => inSheet(NOT_LOADED, <NotLoaded onRetry={retry} inSheet />)}>
      <Suspense fallback={inSheet('Opening', <StackingLayers />)}>{children}</Suspense>
    </LoadBoundary>
  );
};
