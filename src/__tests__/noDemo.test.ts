import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

function appFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : appFiles(path);
    return /\.tsx?$/.test(e.name) ? [path] : [];
  });
}

describe('The demo stays removed', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('keeps test data out of the app', () => {
    const files = appFiles(join(process.cwd(), 'src'));
    expect(files.length).toBeGreaterThan(50);
    const offenders = files.filter((f) => /__tests__|sampleWorkspace|demoSeeder/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('clears what the old demo left in the browser', async () => {
    const removed: string[] = [];
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: (k: string) => removed.push(k),
    });
    vi.resetModules();
    await import('@/store/useCoachStore');
    expect(removed).toContain('obsidian_demo_v1');
  });
});
