import { useLayoutEffect, useRef } from 'react';
import { settleFrom, thickenFrom } from '@/lib/motion';

/**
 * When a meal's calories change, its band gets thicker or thinner and everything below settles
 * into place. A band is a `data-band` section whose first box is the layer and second its foods.
 */
export function useSettlingBands(screen: React.RefObject<HTMLElement | null>, dateKey: string): void {
  const last = useRef({ dateKey, heights: new Map<string, number>() });

  useLayoutEffect(() => {
    const heights = new Map<string, number>();
    const sameDay = last.current.dateKey === dateKey;
    let moved = 0;
    for (const child of Array.from(screen.current?.children ?? []) as HTMLElement[]) {
      settleFrom(child, -moved);
      const key = child.dataset.band;
      const [layer, foods] = Array.from(child.firstElementChild?.children ?? []) as HTMLElement[];
      if (!key || !layer) continue;
      const height = layer.offsetHeight;
      heights.set(key, height);
      const before = sameDay ? last.current.heights.get(key) : undefined;
      if (before === undefined || before === height) continue;
      const art = layer.firstElementChild as HTMLElement | null;
      if (art) thickenFrom(art, before, height);
      if (foods) settleFrom(foods, before - height);
      moved += height - before;
    }
    last.current = { dateKey, heights };
  });
}
