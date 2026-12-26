import React, { useLayoutEffect, useRef } from 'react';
import { openFrom } from '@/lib/motion';

/**
 * Grows out of what was tapped. On the tap, put its `getBoundingClientRect()` in `origin`, and
 * give this a new `key` for each thing it shows. With no origin it is just there.
 */
export const OpenFrom: React.FC<{
  origin: React.RefObject<DOMRect | null>;
  children: React.ReactNode;
}> = ({ origin, children }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    if (ref.current && origin.current) openFrom(ref.current, origin.current);
    origin.current = null;
  }, [origin]);
  return <div ref={ref}>{children}</div>;
};
