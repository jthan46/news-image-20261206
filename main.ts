// news-image-20261206 — "The World Today": a program that DRAWS a front-page
// poster summing up the world news of Sunday 6 December 2026 and writes it to
// /output/entry.png (or $MAKEFUN_OUTPUT_DIR/entry.png outside the grader).
//
// Node 22, standard library only, no network, no inputs: the picture is a pure
// function of the constants below, so two runs write byte-identical bytes.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// ---------------------------------------------------------------- canvas ---

const W = 1024;
const H = 1024;

type RGB = [number, number, number];

const px = new Uint8Array(W * H * 3);

function setPx(x: number, y: number, c: RGB): void {
  // Coordinates are rounded to whole pixels: a fractional index into a typed
  // array truncates and lands between pixels, smearing the whole picture.
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  x = Math.round(x);
  y = Math.round(y);
  w = Math.round(w);
  h = Math.round(h);
  for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++)
    for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) setPx(xx, yy, c);
}

/** Filled ellipse by scanline. */
function fillEllipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let yy = Math.floor(cy - ry); yy <= cy + ry; yy++) {
    const t = (yy - cy) / ry;
    const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - t * t)));
    fillRect(cx - half, yy, 2 * half + 1, 1, c);
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let yy = Math.floor(cy - r); yy <= cy + r; yy++)
    for (let xx = Math.floor(cx - r); xx <= cx + r; xx++) {
      const dx = xx - cx;
      const dy = yy - cy;
      if (dx * dx + dy * dy <= r * r) setPx(xx, yy, c);
    }
}

/** Filled triangle via edge functions. */
function fillTri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
  const maxX = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
  const maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const w0 = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / d;
      const w1 = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / d;
      const w2 = 1 - w0 - w1;
      if (w0 >= 0 && w1 >= 0 && w2 >= 0) setPx(x, y, c);
    }
}

/** Thick line: a row of filled circles along the segment. */
function drawLine(x0: number, y0: number, x1: number, y1: number, thick: number, c: RGB): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    fillCircle(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), Math.floor(thick / 2), c);
  }
}

/** Rectangle outline of the given thickness. */
function strokeRect(x: number, y: number, w: number, h: number, t: number, c: RGB): void {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}

// ------------------------------------------------------------------ font ---
// A hand-drawn 5x7 bitmap font. Every glyph is 7 rows of 5 pixels, written
// out as strings so the letterforms stay easy to adjust.

const GLYPHS: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '.#.#.', '..#..', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '##..#', '#...#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
  "'": ['.##..', '.##..', '.#...', '.....', '.....', '.....', '.....'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.#...'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '(': ['...##', '..#..', '.#...', '.#...', '.#...', '..#..', '...##'],
  ')': ['##...', '..#..', '...#.', '...#.', '...#.', '..#..', '##...'],
  '%': ['##..#', '##.#.', '....#', '...#.', '..#..', '.#.##', '#..##'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '•': ['.....', '.....', '.##..', '.##..', '.....', '.....', '.....'],
  '·': ['.....', '.....', '.##..', '.##..', '.....', '.....', '.....'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};

const FALLBACK = GLYPHS['?']!;

/** Pixel width of a string at a scale (each glyph advances 6 cells). */
function textWidth(s: string, scale: number): number {
  return s.length === 0 ? 0 : s.length * 6 * scale - scale;
}

function drawText(s: string, x: number, y: number, scale: number, c: RGB, bold = false): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = GLYPHS[ch] ?? FALLBACK;
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r]![col] === '#') {
          fillRect(cx + col * scale, y + r * scale, scale, scale, c);
          if (bold) fillRect(cx + col * scale + Math.max(1, scale - 1), y + r * scale, scale, scale, c);
        }
    cx += 6 * scale;
  }
}

function drawTextCentered(s: string, cx: number, y: number, scale: number, c: RGB, bold = false): void {
  drawText(s, Math.round(cx - textWidth(s, scale) / 2), y, scale, c, bold);
}

/** Greedy word wrap to a pixel width; returns the lines. */
function wrap(s: string, maxWidth: number, scale: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur === '' ? w : cur + ' ' + w;
    if (textWidth(trial, scale) <= maxWidth || cur === '') cur = trial;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------- palette ---

const PAPER: RGB = [247, 243, 234];
const CARD: RGB = [255, 253, 247];
const INK: RGB = [26, 26, 32];
const FAINT: RGB = [96, 94, 88];
const RED: RGB = [178, 34, 44];
const NAVY: RGB = [24, 42, 74];
const SEA: RGB = [38, 96, 128];
const SAND: RGB = [233, 224, 203];
const FLAME: RGB = [232, 116, 32];
const FLAME2: RGB = [246, 178, 44];

// -------------------------------------------------------------- the news ---
// The six biggest stories of Sunday 6 December 2026, as reported that day.

interface Story {
  kicker: string;
  accent: RGB;
  tint: RGB;
  headline: string;
  sub: string;
  icon: (x: number, y: number) => void;
}

// Icons are drawn inside a 120x120 box whose top-left corner is (x, y).

function iconTanker(x: number, y: number): void {
  // Sun and smoke over a tanker; flames on deck; waves below.
  fillCircle(x + 96, y + 22, 11, FLAME2);
  fillCircle(x + 30, y + 16, 8, [198, 194, 186]);
  fillCircle(x + 42, y + 12, 10, [198, 194, 186]);
  fillCircle(x + 56, y + 16, 8, [198, 194, 186]);
  // Flames: three teardrops (triangle over circle) along the deck.
  for (const fx of [38, 62, 86]) {
    fillTri(x + fx - 9, y + 58, x + fx + 9, y + 58, x + fx, y + 30, FLAME);
    fillCircle(x + fx, y + 56, 8, FLAME2);
  }
  // Deck and hull.
  fillRect(x + 14, y + 58, 92, 8, [70, 74, 84]);
  fillRect(x + 20, y + 48, 16, 10, [70, 74, 84]); // bridge block
  fillTri(x + 14, y + 66, x + 106, y + 66, x + 96, y + 84, [150, 44, 40]);
  fillTri(x + 14, y + 66, x + 96, y + 84, x + 24, y + 84, [150, 44, 40]);
  // Waves.
  for (const wx of [8, 34, 60, 86]) {
    fillTri(x + wx, y + 104, x + wx + 22, y + 104, x + wx + 11, y + 92, SEA);
  }
  fillRect(x + 4, y + 104, 112, 4, SEA);
}

function iconMine(x: number, y: number): void {
  // Mountains behind a mine headframe; a cart of ore in front.
  fillTri(x + 2, y + 88, x + 44, y + 30, x + 86, y + 88, [146, 128, 96]);
  fillTri(x + 48, y + 88, x + 84, y + 44, x + 118, y + 88, [120, 104, 78]);
  fillCircle(x + 34, y + 38, 4, CARD); // snow cap glint
  // Headframe: two legs, cross braces, a wheel on top.
  drawLine(x + 66, y + 96, x + 78, y + 34, 5, INK);
  drawLine(x + 98, y + 96, x + 86, y + 34, 5, INK);
  drawLine(x + 71, y + 66, x + 93, y + 66, 4, INK);
  drawLine(x + 73, y + 80, x + 91, y + 52, 3, INK);
  drawLine(x + 91, y + 80, x + 73, y + 52, 3, INK);
  fillCircle(x + 82, y + 30, 9, INK);
  fillCircle(x + 82, y + 30, 4, SAND);
  drawLine(x + 82, y + 39, x + 82, y + 62, 3, INK); // cable
  // Ground and ore cart.
  fillRect(x + 4, y + 96, 112, 5, [90, 78, 60]);
  fillRect(x + 22, y + 82, 26, 12, [84, 60, 40]);
  fillCircle(x + 28, y + 97, 4, INK);
  fillCircle(x + 42, y + 97, 4, INK);
  fillTri(x + 24, y + 82, x + 46, y + 82, x + 35, y + 72, [168, 132, 60]);
}

function iconSkyline(x: number, y: number): void {
  // A city skyline under a burst; smoke drifting off one tower.
  fillCircle(x + 88, y + 26, 12, [210, 204, 192]);
  fillCircle(x + 100, y + 20, 9, [210, 204, 192]);
  // Burst: eight short rays around a core, upper left.
  const bx = x + 30;
  const by = y + 26;
  for (const [dx, dy] of [[0, -14], [10, -10], [14, 0], [10, 10], [0, 14], [-10, 10], [-14, 0], [-10, -10]] as const)
    drawLine(bx, by, bx + dx, by + dy, 4, FLAME);
  fillCircle(bx, by, 6, FLAME2);
  // Buildings.
  const blocks: Array<[number, number, number]> = [
    [8, 52, 20], [32, 38, 16], [52, 60, 22], [78, 44, 18], [100, 56, 14],
  ];
  for (const [bxo, top, bw] of blocks) {
    fillRect(x + bxo, y + top, bw, 108 - top, [74, 78, 92]);
    for (let wy = y + top + 8; wy < y + 100; wy += 12)
      for (let wx = x + bxo + 4; wx + 5 < x + bxo + bw; wx += 9)
        fillRect(wx, wy, 5, 6, [240, 214, 120]);
  }
  fillRect(x + 4, y + 106, 112, 5, INK);
}

function iconCourthouse(x: number, y: number): void {
  // A courthouse: pediment, four columns, steps — law and a sentence carried out.
  fillTri(x + 14, y + 34, x + 106, y + 34, x + 60, y + 10, INK);
  fillCircle(x + 60, y + 27, 4, SAND);
  fillRect(x + 18, y + 38, 84, 6, INK);
  for (const cx of [26, 48, 70, 90]) fillRect(x + cx, y + 48, 9, 40, [104, 112, 128]);
  fillRect(x + 16, y + 88, 88, 6, INK);
  fillRect(x + 10, y + 96, 100, 6, [104, 112, 128]);
  fillRect(x + 4, y + 104, 112, 6, INK);
}

function iconParliament(x: number, y: number): void {
  // A domed parliament house with a small tricolour flying above it.
  drawLine(x + 60, y + 6, x + 60, y + 22, 3, INK); // flagpole
  fillRect(x + 60, y + 6, 20, 5, [232, 116, 32]);
  fillRect(x + 60, y + 11, 20, 5, [250, 248, 240]);
  fillRect(x + 60, y + 16, 20, 5, [30, 130, 76]);
  fillCircle(x + 60, y + 52, 27, [146, 96, 52]); // dome
  fillRect(x + 33, y + 52, 54, 8, [146, 96, 52]); // dome base blends into the roofline
  fillRect(x + 16, y + 58, 88, 7, INK); // entablature
  for (const cx of [22, 40, 58, 76, 92]) fillRect(x + cx, y + 65, 7, 30, [120, 84, 50]);
  fillRect(x + 12, y + 95, 96, 6, INK);
  fillRect(x + 6, y + 103, 108, 6, [120, 84, 50]);
}

function iconDrum(x: number, y: number): void {
  // Gambia votes with marbles dropped into drums: three marbles falling
  // toward the slot of a big ballot drum.
  for (const [mx, my, mc] of [
    [36, 14, [178, 34, 44]],
    [60, 8, [250, 248, 240]],
    [84, 14, [38, 64, 160]],
  ] as Array<[number, number, RGB]>) {
    drawLine(x + mx, y + my - 8, x + mx, y + my - 2, 2, FAINT);
    fillCircle(x + mx, y + my + 4, 7, mc);
    fillCircle(x + mx - 2, y + my + 2, 2, [255, 255, 255]);
  }
  // Drum: an elliptical lid over a straight body.
  fillEllipse(x + 60, y + 44, 42, 10, [24, 94, 58]);
  fillRect(x + 18, y + 44, 84, 56, [30, 110, 70]);
  fillEllipse(x + 60, y + 100, 42, 9, [24, 94, 58]);
  fillRect(x + 48, y + 40, 24, 6, INK); // the slot
  // A marble already inside, seen through a round window.
  fillCircle(x + 60, y + 74, 10, [16, 70, 42]);
  fillCircle(x + 60, y + 74, 6, [246, 178, 44]);
}

const STORIES: Story[] = [
  {
    kicker: '1 · STRAIT OF HORMUZ',
    accent: [178, 34, 44],
    tint: [250, 232, 214],
    headline: 'FIVE OIL TANKERS ABLAZE IN THE STRAIT',
    sub: "IRAN SAYS THE FIRES BROKE OUT IN THE WORLD'S BUSIEST OIL CHOKEPOINT",
    icon: iconTanker,
  },
  {
    kicker: '2 · PAKISTAN',
    accent: [122, 84, 30],
    tint: [243, 234, 214],
    headline: 'MILITANTS STORM REKO DIQ MINE, KILL 8 WORKERS',
    sub: 'HOSTAGES TAKEN AT THE BALOCHISTAN COPPER-GOLD SITE',
    icon: iconMine,
  },
  {
    kicker: '3 · GAZA',
    accent: [84, 92, 110],
    tint: [232, 234, 238],
    headline: "ISRAEL SAYS IT KILLED HAMAS'S MILITARY CHIEF",
    sub: "THE MILITARY AND SHIN BET ANNOUNCE THE KILLING IN GAZA",
    icon: iconSkyline,
  },
  {
    kicker: '4 · UNITED STATES',
    accent: [38, 64, 110],
    tint: [226, 233, 244],
    headline: 'FORT HOOD GUNMAN EXECUTED BY FIRING SQUAD',
    sub: 'NIDAL HASAN DIES IN TEXAS: FIRST US MILITARY EXECUTION SINCE 1961',
    icon: iconCourthouse,
  },
  {
    kicker: '5 · INDIA',
    accent: [206, 110, 30],
    tint: [250, 236, 218],
    headline: "INDIA CLEARS DELIMITATION AND WOMEN'S QUOTA BILL",
    sub: 'PARLIAMENT PASSES IT; THE STATES MUST NOW APPROVE',
    icon: iconParliament,
  },
  {
    kicker: '6 · GAMBIA',
    accent: [30, 110, 70],
    tint: [222, 240, 228],
    headline: 'GAMBIA COUNTS ITS MARBLES, AWAITS A PRESIDENT',
    sub: 'BARROW SEEKS A THIRD TERM; RESULTS DUE TODAY',
    icon: iconDrum,
  },
];

// ------------------------------------------------------------- the poster ---

const MARGIN = 36;

function masthead(): void {
  fillRect(0, 0, W, H, PAPER);
  fillRect(MARGIN, 34, W - 2 * MARGIN, 4, INK);
  drawTextCentered('THE WORLD TODAY', W / 2, 52, 10, INK, true);
  fillRect(MARGIN, 140, W - 2 * MARGIN, 3, INK);
  drawTextCentered('SUNDAY 6 DECEMBER 2026', W / 2, 156, 5, RED, true);
  drawTextCentered("ONE DAY'S NEWS IN ONE PICTURE", W / 2, 196, 2, FAINT);
  fillRect(MARGIN, 224, W - 2 * MARGIN, 6, RED);
}

function panel(s: Story, x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, CARD);
  strokeRect(x, y, w, h, 2, INK);
  // Kicker bar.
  fillRect(x, y, w, 30, s.accent);
  drawText(s.kicker, x + 14, y + 8, 2, [255, 255, 255], true);
  // Icon tile.
  const ix = x + 16;
  const iy = y + 46;
  fillRect(ix, iy, 120, 120, s.tint);
  strokeRect(ix, iy, 120, 120, 2, s.accent);
  s.icon(ix, iy);
  // Headline beside the icon.
  const hx = x + 152;
  const hw = x + w - 16 - hx;
  let ly = y + 50;
  for (const line of wrap(s.headline, hw, 3)) {
    drawText(line, hx, ly, 3, INK, true);
    ly += 27;
  }
  // Sub-line across the bottom of the panel.
  let sy = y + h - 52;
  for (const line of wrap(s.sub, w - 32, 2)) {
    drawText(line, x + 16, sy, 2, FAINT);
    sy += 18;
  }
}

function ticker(): void {
  // A dark strip of the day's other headlines, for breadth beyond the six.
  const y = 962;
  fillRect(MARGIN, y, W - 2 * MARGIN, 46, NAVY);
  drawText('ALSO TODAY - ECUADOR FLOODS AS EL NINO INTENSIFIES - DOHA TALKS ON TENSIONS', MARGIN + 14, y + 7, 2, [255, 255, 255]);
  drawText('AUSTRALIA BANS SOCIAL MEDIA FOR UNDER-16S - THREE MIGRANTS DIE IN THE CHANNEL', MARGIN + 14, y + 26, 2, [255, 255, 255]);
}

function compose(): void {
  masthead();
  const top = 246;
  const gap = 14;
  const pw = 469; // (1024 - 2*36 - 14) / 2, kept whole
  const ph = 225; // three rows: 246 .. 949
  for (let i = 0; i < STORIES.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    panel(STORIES[i]!, MARGIN + col * (pw + gap), top + row * (ph + gap), pw, ph);
  }
  ticker();
}

// ------------------------------------------------------------ PNG output ---

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

compose();
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePng();
writeFileSync(join(outDir, 'entry.png'), png);
console.log(`wrote ${join(outDir, 'entry.png')} (${png.length} bytes)`);
