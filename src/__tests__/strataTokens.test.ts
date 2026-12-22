import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';

const SRC = path.resolve(process.cwd(), 'src');
const css = fs.readFileSync(path.join(SRC, 'styles/tokens.css'), 'utf8');
const indexCss = fs.readFileSync(path.join(SRC, 'index.css'), 'utf8');

const tokens = Object.fromEntries(
  [...css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]])
);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(tokens[a]), luminance(tokens[b])].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function listFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return listFiles(full);
    return /\.tsx?$/.test(e.name) ? [full] : [];
  });
}

const SURFACES = ['deep', 'canvas', 'canvas-alt', 'surface-1', 'surface-inset', 'surface-2'];

describe('Strata design tokens', () => {
  it('keeps every text colour at WCAG AA (4.5:1) on every surface', () => {
    const failures: string[] = [];
    const check = (fg: string, bg: string, min: number) => {
      const ratio = contrast(fg, bg);
      if (!(ratio >= min)) failures.push(`${fg} on ${bg}: ${ratio.toFixed(2)} < ${min}`);
    };
    for (const bg of [...SURFACES, 'surface-3']) {
      for (const fg of ['ink', 'ink-soft', 'ink-dim', 'ink-faint']) check(fg, bg, 4.5);
    }
    for (const bg of SURFACES) {
      for (const fg of ['calories', 'protein', 'fat', 'carbs', 'trend', 'expenditure', 'pr']) {
        check(fg, bg, 4.5);
      }
    }
    for (const bg of ['info', 'goal']) check('ink', bg, 4.5);
    for (const bg of ['ink', 'accent', 'calories', 'protein', 'fat', 'carbs', 'rir-1', 'rir-2', 'rir-3']) {
      check('on-ink', bg, 4.5);
    }
    check('on-ink-dim', 'ink', 4.5);
    for (const bg of SURFACES) check('edge-bright', bg, 3);
    expect(failures).toEqual([]);
  });

  it('allows no hard-coded colours outside tokens.css', () => {
    // Google's logo must keep its brand colours; the pixel sprites are artwork.
    const exempt = ['components/AuthGate.tsx', 'components/buddy/buddySprites.ts'];
    const violations: string[] = [];
    for (const file of [...listFiles(path.join(SRC, 'components')), path.join(SRC, 'App.tsx')]) {
      const rel = path.relative(SRC, file);
      const text = fs.readFileSync(file, 'utf8');
      const classes = /-\[#|\b(bg|text|border|ring|fill|stroke|from|via|to)-(white|black)\b/;
      const values = /["'`(]#[0-9A-Fa-f]{3,8}\b|rgba?\(/;
      const hit = text.match(classes) ?? (exempt.includes(rel) ? null : text.match(values));
      if (hit) violations.push(`${rel}: ${hit[0]}`);
    }
    expect(violations).toEqual([]);
  });

  it('only uses colour tokens that exist', () => {
    const missing = new Set<string>();
    for (const file of listFiles(SRC).filter((f) => !f.includes('__tests__'))) {
      for (const m of fs.readFileSync(file, 'utf8').matchAll(/var\(--color-([a-z0-9-]+)\)/g)) {
        if (!(m[1] in tokens)) missing.add(`${path.relative(SRC, file)}: ${m[1]}`);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('loads one self-hosted typeface and no third-party font requests', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(css).toContain("--font-sans: 'Mona Sans Variable'");
    expect(css + indexCss).not.toMatch(/Unbounded|JetBrains|'Inter'/);
  });

  it('does not hold the sheet entry transform, so dragging can move the sheet (LL-029)', () => {
    const rule = indexCss.match(/\.animate-sheet-up \{[^}]*\}/)?.[0] ?? '';
    expect(rule).toMatch(/animation: sheetSlideUp [^;]*\bbackwards;/);
    expect(renderToStaticMarkup(
      React.createElement(BottomSheetModal, { open: true, onClose: () => {}, title: 'T', children: 'x' })
    )).toContain('animate-sheet-up');
  });

  it('turns every looping or moving animation off for reduced motion', () => {
    const reduced = indexCss.slice(indexCss.indexOf('@media (prefers-reduced-motion: reduce)'));
    const animated = [...indexCss.matchAll(/\.([a-z-]+) \{[^}]*\banimation:/g)].map((m) => m[1]);
    expect(animated.length).toBeGreaterThan(10);
    for (const name of animated) expect(reduced).toContain(`.${name}`);
  });
});
