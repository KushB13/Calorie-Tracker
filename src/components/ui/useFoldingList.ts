import { useEffect, useState } from 'react';
import { MOTION_MS } from '@/lib/motion';
import { putBack } from '@/lib/undo';

/** Just past the end of Split */
const FOLD_MS = MOTION_MS.ui + 20;

interface Folding<T> {
  listKey: string;
  items: T[] | undefined;
  shown: T[];
  closing: Set<string>;
  opening: Set<string>;
}

const NONE = new Set<string>();

export function nextFolding<T extends { id: string }>(
  last: Folding<T>,
  items: T[] | undefined,
  listKey: string
): Folding<T> {
  // Another day or exercise, or the first load: just show it
  if (last.listKey !== listKey || !last.items || !items) {
    return { listKey, items, shown: items ?? [], closing: NONE, opening: NONE };
  }
  const had = new Set(last.items.map((x) => x.id));
  const has = new Set(items.map((x) => x.id));
  const closing = new Set([...last.closing, ...had].filter((id) => !has.has(id)));
  return {
    listKey,
    items,
    shown: putBack(last.shown, items, closing),
    closing,
    opening: new Set([...[...last.opening].filter((id) => has.has(id)), ...[...has].filter((id) => !had.has(id))]),
  };
}

const sameItems = <T,>(a: T[] | undefined, b: T[] | undefined) =>
  a === b || (!!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]));

/** A list whose rows fold shut when they leave and open when they arrive. */
export function useFoldingList<T extends { id: string }>(
  items: T[] | undefined,
  listKey = '',
  ms = FOLD_MS
) {
  const [state, setState] = useState<Folding<T>>(() => ({
    listKey,
    items,
    shown: items ?? [],
    closing: NONE,
    opening: NONE,
  }));
  let current = state;
  if (state.listKey !== listKey || !sameItems(state.items, items)) {
    current = nextFolding(state, items, listKey);
    setState(current);
  }
  const { shown, closing, opening } = current;

  useEffect(() => {
    if (closing.size === 0 && opening.size === 0) return;
    const id = window.setTimeout(
      () => setState((s) => ({ ...s, shown: s.items ?? [], closing: NONE, opening: NONE })),
      ms
    );
    return () => window.clearTimeout(id);
  }, [closing, opening, ms]);

  return {
    shown,
    isClosing: (id: string) => closing.has(id),
    fold: (id: string) => foldClass(closing.has(id), opening.has(id)),
  };
}

export function foldClass(closing: boolean, opening: boolean): string {
  return `mf-split ${closing ? 'mf-split-shut' : opening ? 'mf-split-new' : ''}`;
}
