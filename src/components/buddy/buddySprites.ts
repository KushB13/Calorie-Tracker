/**
 * Obsidian Buddy — hand-authored 16×16 pixel sprites (pure code, zero image assets).
 *
 * Each buddy is tinted with exactly one MacroFactor semantic channel colour so the
 * companion feels native to docs/design.md (Calories blue, Protein coral, Carbs green,
 * Trend purple, Fat gold) against the matte charcoal chrome.
 *
 * Grid legend (shared):
 *   '.' transparent   'k' outline   'W' eye highlight   'P' pupil
 * Every other char is resolved through the buddy's own palette.
 *
 * Rows 0–13 are the body; rows 14–15 are swapped between `legsA` / `legsB` for the walk cycle.
 */

export type BuddySpecies = 'byte' | 'mochi' | 'sprout' | 'nova' | 'pip';

export interface BuddySpriteDef {
  id: BuddySpecies;
  name: string;
  kind: string;
  tagline: string;
  /** Semantic channel accent (docs/design.md §4) */
  accent: string;
  accentLabel: string;
  palette: Record<string, string>;
  /** Palette char painted over the top eye row when blinking */
  lid: string;
  body: string[];
  legsA: string[];
  legsB: string[];
  /** Ghost-style buddies hover instead of stepping */
  floats?: boolean;
}

const OUTLINE = '#0F0F10';
const EYE_HIGHLIGHT = '#FFFFFF';
const PUPIL = '#141414';

export const BUDDY_SPRITES: Record<BuddySpecies, BuddySpriteDef> = {
  byte: {
    id: 'byte',
    name: 'Byte',
    kind: 'Robot',
    tagline: 'Precise, calm, loves clean telemetry.',
    accent: '#5B9DF9',
    accentLabel: 'Calories blue',
    palette: {
      k: OUTLINE,
      B: '#A9CCFF',
      b: '#5B9DF9',
      g: '#C9CED6',
      G: '#8C939E',
      d: '#24303F',
      W: '#DCEBFF',
      P: '#5B9DF9',
    },
    lid: 'd',
    body: [
      '......kBBk......',
      '......kbbk......',
      '.......kk.......',
      '...kkkkkkkkkk...',
      '..kggggggggggk..',
      '..kgkkkkkkkkgk..',
      '..kgkWPddWPkgk..',
      '..kgkPPddPPkgk..',
      '..kgkddbbddkgk..',
      '..kgkkkkkkkkgk..',
      '..kGggggggggGk..',
      '...kGGGGGGGGk...',
      '.kgkggbBBbggkgk.',
      '.kGkgGGGGGGgkGk.',
    ],
    legsA: ['...kGGk..kGGk...', '..kGGGk..kGGGk..'],
    legsB: ['..kGGk....kGGk..', '.kGGGk....kGGGk.'],
  },
  mochi: {
    id: 'mochi',
    name: 'Mochi',
    kind: 'Cat',
    tagline: 'Curious tabby, never judges a snack.',
    accent: '#F5805B',
    accentLabel: 'Protein coral',
    palette: {
      k: OUTLINE,
      o: '#F5805B',
      O: '#C2583A',
      c: '#FFE6D5',
      p: '#FF9FB0',
      W: EYE_HIGHLIGHT,
      P: PUPIL,
    },
    lid: 'o',
    body: [
      '..kk........kk..',
      '..kOk......kOk..',
      '..kpOkkkkkkOpk..',
      '..kooOoOOoOook..',
      '.kooooooooooook.',
      '.kooWPooooWPook.',
      '.kooPPooooPPook.',
      '.kpoooocpcooopk.',
      '.kOcccckkccccOk.',
      '..kOccccccccOk..',
      '...koooooooook..',
      '..kooOccccOookOk',
      '..koOccccccOokk.',
      '..koooooooooook.',
    ],
    legsA: ['...kOOk..kOOk...', '...kkkk..kkkk...'],
    legsB: ['..kOOk....kOOk..', '..kkkk....kkkk..'],
  },
  sprout: {
    id: 'sprout',
    name: 'Sprout',
    kind: 'Slime',
    tagline: 'Squishy optimist. Grows with every log.',
    accent: '#50B87F',
    accentLabel: 'Carbs green',
    palette: {
      k: OUTLINE,
      g: '#50B87F',
      G: '#2F8457',
      l: '#A6EBC2',
      L: '#7ED957',
      s: '#3D6B2C',
      p: '#FF9FB0',
      W: EYE_HIGHLIGHT,
      P: PUPIL,
    },
    lid: 'g',
    body: [
      '........kk......',
      '......kkLLk.....',
      '.......ksk......',
      '.....kkkkkk.....',
      '...kkggggggkk...',
      '..kglggggggggk..',
      '.kglgggggggggGk.',
      '.kggWPggggWPgGk.',
      '.kggPPggggPPgGk.',
      '.kgpgggkkgggpgk.',
      '.kggggggggggGGk.',
      '.kGggggggggGGGk.',
      '..kGGggggGGGGk..',
      '...kkkkkkkkkk...',
    ],
    legsA: ['....kGk..kGk....', '....kkk..kkk....'],
    legsB: ['...kGk....kGk...', '...kkk....kkk...'],
  },
  nova: {
    id: 'nova',
    name: 'Nova',
    kind: 'Spirit',
    tagline: 'Floaty trend-watcher. Sees the long game.',
    accent: '#A882F6',
    accentLabel: 'Trend purple',
    palette: {
      k: OUTLINE,
      v: '#A882F6',
      V: '#7550CC',
      w: '#DCCEFF',
      p: '#F5A3C7',
      W: EYE_HIGHLIGHT,
      P: PUPIL,
    },
    lid: 'v',
    floats: true,
    body: [
      '......kkkk......',
      '....kkvvvvkk....',
      '...kvwvvvvvvk...',
      '..kvwvvvvvvvvk..',
      '..kvvvvvvvvvvk..',
      '.kvvWPvvvvWPvvk.',
      '.kvvPPvvvvPPvvk.',
      '.kvpvvvkkvvvpvk.',
      '.kvvvvvvvvvvvVk.',
      '.kvvvvvvvvvvVVk.',
      '.kVvvvvvvvvvVVk.',
      '.kVVvvvvvvvVVVk.',
      '.kVVVvvvvVVVVVk.',
      '.kVVVVVVVVVVVVk.',
    ],
    legsA: ['.kVVkkVVVVkkVVk.', '..kk..kkkk..kk..'],
    legsB: ['.kkVVVVkkVVVVkk.', '...kkkk..kkkk...'],
  },
  pip: {
    id: 'pip',
    name: 'Pip',
    kind: 'Chick',
    tagline: 'Tiny hype-bird. Celebrates every PR.',
    accent: '#F8D053',
    accentLabel: 'Fat gold',
    palette: {
      k: OUTLINE,
      y: '#F8D053',
      Y: '#C99A24',
      w: '#FFF3C4',
      o: '#F5805B',
      O: '#C2583A',
      p: '#FF9FB0',
      W: EYE_HIGHLIGHT,
      P: PUPIL,
    },
    lid: 'y',
    body: [
      '.......kk.......',
      '......kyyk......',
      '....kkkyykkk....',
      '...kywyyyyyyk...',
      '..kywyyyyyyyyk..',
      '..kyyWPyyWPyyk..',
      '..kyyPPyyPPyyk..',
      '..kpyyooooyypk..',
      '.kyyyyyOOyyyyYk.',
      '.kyYywwwwwwyYyk.',
      '.kyYywwwwwwyYyk.',
      '.kYYyywwwwyyYYk.',
      '..kYYyyyyyyYYk..',
      '...kkkkkkkkkk...',
    ],
    legsA: ['.....kok..kok...', '....kooo.kooo...'],
    legsB: ['....kok....kok..', '...kooo...kooo..'],
  },
};

export const BUDDY_ORDER: BuddySpecies[] = ['byte', 'mochi', 'sprout', 'nova', 'pip'];

export type BuddyFrame = 'idle' | 'walk';

export interface PixelRun {
  x: number;
  y: number;
  w: number;
  color: string;
}

const runCache = new Map<string, PixelRun[]>();

/**
 * Resolves a sprite + animation state into horizontally-merged pixel runs so each
 * sprite renders as ~60 crisp <rect>s instead of 256.
 */
export function getSpriteRuns(
  species: BuddySpecies,
  opts: { blink?: boolean; step?: 0 | 1 } = {}
): PixelRun[] {
  const blink = Boolean(opts.blink);
  const step = opts.step ?? 0;
  const cacheKey = `${species}|${blink ? 1 : 0}|${step}`;
  const cached = runCache.get(cacheKey);
  if (cached) return cached;

  const def = BUDDY_SPRITES[species];
  const rows = [...def.body, ...(step === 1 ? def.legsB : def.legsA)];

  // Locate eye rows for blink (first row containing eye pixels = upper lid)
  let firstEyeRow = -1;
  rows.forEach((r, i) => {
    if (firstEyeRow === -1 && /[WP]/.test(r)) firstEyeRow = i;
  });

  const runs: PixelRun[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      let ch = row[x];
      if (blink && /[WP]/.test(ch)) {
        ch = y === firstEyeRow ? def.lid : 'k';
      }
      if (ch === '.') {
        x++;
        continue;
      }
      const color = def.palette[ch] || OUTLINE;
      let w = 1;
      while (x + w < row.length) {
        let next = row[x + w];
        if (blink && /[WP]/.test(next)) next = y === firstEyeRow ? def.lid : 'k';
        if ((def.palette[next] || (next === '.' ? null : OUTLINE)) !== color) break;
        w++;
      }
      runs.push({ x, y, w, color });
      x += w;
    }
  });

  runCache.set(cacheKey, runs);
  return runs;
}
