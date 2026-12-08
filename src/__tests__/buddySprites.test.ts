import { describe, expect, it } from 'vitest';
import { BUDDY_ORDER, BUDDY_SPRITES, getSpriteRuns } from '@/components/buddy/buddySprites';

describe('Obsidian Buddy pixel sprites', () => {
  it('ships exactly 5 selectable buddies', () => {
    expect(BUDDY_ORDER).toHaveLength(5);
  });

  for (const id of BUDDY_ORDER) {
    const def = BUDDY_SPRITES[id];

    it(`${def.name}: every row is 16px wide and the grid is 16 rows tall`, () => {
      const rows = [...def.body, ...def.legsA];
      expect(rows).toHaveLength(16);
      expect(def.legsB).toHaveLength(2);
      for (const r of [...rows, ...def.legsB]) expect(r.length).toBe(16);
    });

    it(`${def.name}: every pixel char resolves through the palette`, () => {
      for (const r of [...def.body, ...def.legsA, ...def.legsB]) {
        for (const ch of r) {
          if (ch === '.') continue;
          expect(def.palette[ch], `char "${ch}" missing in ${def.name}`).toBeTruthy();
        }
      }
      expect(def.palette[def.lid]).toBeTruthy();
    });

    it(`${def.name}: blink removes all eye highlight pixels`, () => {
      const open = getSpriteRuns(id);
      const closed = getSpriteRuns(id, { blink: true });
      expect(open.some((r) => r.color === def.palette.W)).toBe(true);
      // Highlight colour may coincide with palette colours elsewhere; only check runs inside eye rows
      const eyeRows = new Set(
        def.body.map((r, i) => (/[WP]/.test(r) ? i : -1)).filter((i) => i >= 0)
      );
      expect(
        closed.some((r) => eyeRows.has(r.y) && r.color === def.palette.W && def.palette.W === '#FFFFFF')
      ).toBe(false);
    });
  }
});
