/** The app is never wider than this, also on a computer (`.mf-mobile-shell`) */
const FRAME_PX = 430;
/** A screen narrower than this, in the reader's own text size, needs the large-text layout */
const LARGE_BELOW_REM = 19;

const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

export const isLargeText = (screenPx: number, rem: number) => Math.min(screenPx, FRAME_PX) < LARGE_BELOW_REM * rem;

let current = { large: false, textScale: 1 };
const listeners = new Set<() => void>();

/**
 * Marks the page while text is large, which turns on the `big:` variant in src/index.css. A media
 * query can't do this: on a computer the window is wide, but the app inside it is not.
 */
export function watchTextSize(): void {
  const measure = () => {
    const rem = remPx();
    const next = { large: isLargeText(window.innerWidth, rem), textScale: rem / 16 };
    if (next.large === current.large && next.textScale === current.textScale) return;
    current = next;
    document.documentElement.toggleAttribute('data-large-text', next.large);
    listeners.forEach((tell) => tell());
  };
  measure();
  window.addEventListener('resize', measure);
  if (typeof ResizeObserver === 'undefined') return;
  // One rem wide, so it changes when the browser's text size does
  const ruler = document.createElement('div');
  ruler.setAttribute('aria-hidden', 'true');
  ruler.style.cssText = 'position:fixed;top:0;left:0;width:1rem;height:0;visibility:hidden';
  document.body.append(ruler);
  new ResizeObserver(measure).observe(ruler);
}

export const textSize = () => current;
export const onTextSizeChange = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
