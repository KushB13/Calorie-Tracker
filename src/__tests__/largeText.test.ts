import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isLargeText } from '@/lib/textSize';

const SRC = join(process.cwd(), 'src');
const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.tsx'))
  .map((f) => ({ name: f, code: readFileSync(join(SRC, f), 'utf8') }));
const css = readFileSync(join(SRC, 'index.css'), 'utf8');

const uses = (pattern: RegExp) =>
  files.flatMap(({ name, code }) => [...code.matchAll(pattern)].map((m) => `${name}: ${m[0]}`));

describe('text follows the size chosen in the browser (docs/design.md section 6)', () => {
  it('sizes text in rem, never in px', () => {
    expect(uses(/text-\[[\d.]+px\]/g)).toEqual([]);
    expect(css.match(/font-size:\s*[\d.]+px/g)).toBeNull();
  });

  it('keeps text at 12px or more at the normal size', () => {
    const small = uses(/text-\[([\d.]+)rem\]/g).filter((use) => Number(/\[([\d.]+)rem/.exec(use)![1]) < 0.75);
    expect(small).toEqual([]);
  });
});

describe('waiting (docs/design.md section 8)', () => {
  it('is always the stacking layers, never a spinner or a pulsing block', () => {
    expect(uses(/animate-(spin|pulse|bounce|ping)/g)).toEqual([]);
  });
});

describe('when text counts as large', () => {
  it('goes by the width of the app, which stops at 430px on a computer', () => {
    expect(isLargeText(390, 16)).toBe(false);
    expect(isLargeText(320, 16)).toBe(false);
    expect(isLargeText(390, 32)).toBe(true);
    expect(isLargeText(195, 16)).toBe(true);
    expect(isLargeText(1280, 16)).toBe(false);
    expect(isLargeText(1280, 32)).toBe(true);
  });
});
