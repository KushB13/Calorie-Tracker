import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextFolding, foldClass } from '@/components/ui/useFoldingList';
import { buzz, setFeel } from '@/lib/feel';
import { EASE_DATA_FLOW, MOTION_MS, countAt, openFrames, openFrom } from '@/lib/motion';

const SRC = path.resolve(process.cwd(), 'src');
const read = (file: string) => fs.readFileSync(path.join(SRC, file), 'utf8');
const css = read('index.css');
const tokens = read('styles/tokens.css');
const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));

const components = fs
  .readdirSync(path.join(SRC, 'components'), { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.tsx'))
  .map((f) => ({ file: f, text: read(path.join('components', f)) }));

afterEach(() => vi.unstubAllGlobals());

describe('the five moves', () => {
  it('has an instant version of each one', () => {
    for (const move of ['mf-pour', 'mf-rise', 'mf-settle', 'mf-settle-in', 'mf-split', 'mf-solidify']) {
      expect(css).toMatch(new RegExp(`\\.${move}[ ,]`));
      expect(reduced).toMatch(new RegExp(`\\.${move}[ ,]`));
    }
    expect(reduced).toMatch(/\.mf-settle,\s+\.mf-split \{\s+transition: none !important;/);

    // Open runs in code
    const animate = vi.fn();
    const el = { animate, getBoundingClientRect: () => ({ left: 0, top: 0, width: 390 }) };
    const tapped = { left: 0, top: 0, width: 68 };
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
    expect(openFrom(el as unknown as HTMLElement, tapped)).toBeNull();
    expect(animate).not.toHaveBeenCalled();
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    openFrom(el as unknown as HTMLElement, tapped);
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.calls[0][1]).not.toHaveProperty('fill');
  });

  it('animates only transform and opacity, apart from a row folding', () => {
    const frames = [...css.matchAll(/@keyframes (\w+) \{([\s\S]*?)\n\}/g)];
    expect(frames.length).toBeGreaterThan(5);
    for (const [, name, body] of frames) {
      const moved = [...body.matchAll(/^\s+([a-z-]+):/gm)].map((m) => m[1]);
      expect(moved.filter((p) => p !== 'transform' && p !== 'opacity'), name).toEqual([]);
    }
    const stretched = components.filter(({ text }) =>
      /transition: '[^']*\b(width|height|grid-template-rows)|transition-\[[^\]]*(width|height)|transition-all/.test(text)
    );
    expect(stretched.map((c) => c.file)).toEqual([]);
  });

  it('keeps keyframes in index.css, not in a screen', () => {
    const own = components.filter(({ text }) => /@keyframes|\.animate\(|\banimation: '/.test(text));
    expect(own.map((c) => c.file)).toEqual([]);
  });

  it('uses the same times in code as in tokens.css', () => {
    for (const [token, ms] of [
      ['--dur-ui', MOTION_MS.ui],
      ['--dur-sheet', MOTION_MS.sheet],
      ['--dur-sheet-exit', MOTION_MS.sheetExit],
      ['--dur-data', MOTION_MS.data],
    ]) {
      expect(tokens).toContain(`${token}: ${ms}ms;`);
    }
    expect(tokens).toContain(`--ease-data-flow: ${EASE_DATA_FLOW};`);
  });

  it('opens from the place that was tapped and ends with nothing held', () => {
    const [from, to] = openFrames({ left: 96, top: 80, width: 78 }, { left: 0, top: 160, width: 390 });
    expect(from.transform).toBe('translate(96px, -80px) scale(0.2)');
    expect(to.transform).toBe('none');
  });

  it('turns a closing row round instead of starting again', () => {
    const [a, b] = [{ id: 'a' }, { id: 'b' }];
    const start = { listKey: '', items: [a, b], shown: [a, b], closing: new Set<string>(), opening: new Set<string>() };
    const closing = nextFolding(start, [a], '');
    expect(foldClass(closing.closing.has('b'), closing.opening.has('b'))).toContain('mf-split-shut');
    const back = nextFolding(closing, [a, b], '');
    expect(back.closing.has('b')).toBe(false);
    expect(foldClass(false, back.opening.has('b'))).not.toContain('mf-split-shut');
    // Always there, so there is something to move from
    expect(foldClass(false, false)).toContain('mf-split');
  });
});

describe('counting numbers', () => {
  it('goes from one value to the next and lands exactly', () => {
    expect(countAt(2000, 1500, 0)).toBe(2000);
    expect(countAt(2000, 1500, -5)).toBe(2000);
    const mid = countAt(2000, 1500, 200);
    expect(mid).toBeLessThan(2000);
    expect(mid).toBeGreaterThan(1500);
    expect(countAt(0, 12.5, MOTION_MS.data)).toBe(12.5);
  });

  it('starts from where it is when the value changes halfway', () => {
    const shown = countAt(2000, 1500, 100);
    expect(countAt(shown, 1800, 0)).toBe(shown);
  });
});

describe('touch', () => {
  const vibrate = vi.fn();
  beforeEach(() => vibrate.mockClear());

  it('is light for small things and stronger for the end of rest', () => {
    vi.stubGlobal('navigator', { vibrate });
    buzz('light');
    buzz('strong');
    expect(vibrate.mock.calls).toEqual([[12], [[180, 90, 180]]]);
  });

  it('is silent where the phone has none', () => {
    vi.stubGlobal('navigator', {});
    expect(() => buzz('light')).not.toThrow();
  });

  it('is silent when switched off, and keeps the choice made as Rest alerts', () => {
    const saved = new Map<string, string>([['obsidian_rest_alerts_off', '1']]);
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => saved.set(k, v),
      removeItem: (k: string) => saved.delete(k),
    });
    vi.stubGlobal('navigator', { vibrate });
    buzz('light');
    expect(vibrate).not.toHaveBeenCalled();
    setFeel(true);
    buzz('light');
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
});
