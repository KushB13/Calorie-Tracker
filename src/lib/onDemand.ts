import { createElement, use, type ComponentType, type FC } from 'react';

/** Part of the app did not download: no connection, or an update replaced it while the app was open. */
export class LoadError extends Error {
  constructor(cause: unknown) {
    super('Part of the app did not load', { cause });
    this.name = 'LoadError';
  }
}

const failed = new Set<() => void>();

/** Lets everything that did not load be asked for again. */
export function forgetFailedLoads(): void {
  failed.forEach((forget) => forget());
  failed.clear();
}

/**
 * For when trying again failed too. Some browsers remember a failed download until the page reloads,
 * and after an update the old file is gone for good (LL-052). A reload fixes both, but only with a
 * connection: without one it would swap the app for the browser's offline page.
 */
export async function reloadIfOnline(): Promise<void> {
  try {
    const res = await fetch('/', { method: 'HEAD', cache: 'no-store' });
    if (res.ok) window.location.reload();
  } catch {
    // Still no connection, so the message stays
  }
}

export type OnDemand<P> = FC<P> & { preload: () => Promise<void> };

/**
 * A screen that downloads when it is first needed, or earlier with `preload`. Once it is here it
 * draws at once, with nothing in between, which `React.lazy` does not promise.
 */
export function onDemand<P extends object>(load: () => Promise<ComponentType<P>>): OnDemand<P> {
  let ready: ComponentType<P> | null = null;
  let loading: Promise<ComponentType<P>> | null = null;
  const forget = () => {
    loading = null;
  };
  const start = () =>
    (loading ??= load().then(
      (component) => (ready = component),
      (err) => {
        failed.add(forget);
        throw new LoadError(err);
      }
    ));
  const Screen: OnDemand<P> = (props) => createElement(ready ?? use(start()), props);
  // A download ahead of time that fails says nothing: opening the screen tries again
  Screen.preload = () => start().then(() => undefined, forget);
  return Screen;
}

/** Downloads the rest once the phone has nothing better to do, one at a time. */
export function preloadWhenIdle(screens: Pick<OnDemand<never>, 'preload'>[]): () => void {
  const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  if (saveData) return () => {};
  let stopped = false;
  const run = async () => {
    for (const screen of screens) {
      if (stopped) return;
      await screen.preload();
    }
  };
  const id = window.setTimeout(() => void run(), 1500);
  return () => {
    stopped = true;
    window.clearTimeout(id);
  };
}
