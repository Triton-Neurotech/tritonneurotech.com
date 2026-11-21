// Blueprint hero layout: where the copy and the trace band sit (the clear zones nothing in
// the main layer may grow into), and the catalogue of cell arrangements the culture can be
// grown in (selected on the home page with ?arr=<id>).
//
// measureHero() keeps its old shape (mode / box / poly / outlet) so trace.ts's legacy branch
// still compiles; there is no outlet cell any more, `outlet` is just a harmless point.

export type Pt = { x: number; y: number };
export interface Rect {
  l: number;
  t: number;
  r: number;
  b: number;
}
export interface HeroLayout {
  mode: 'side' | 'top' | 'none';
  /** the free region beside (landscape) or above (portrait) the copy, px relative to the hero */
  box: { x: number; y: number; w: number; h: number };
  /** kept for API compatibility: the box as a polygon */
  poly: Pt[];
  /** legacy: no cell sits here any more; a harmless point low in the box */
  outlet: Pt;
}

export interface FigPos {
  x: number;
  y: number;
  w: number;
}

export type Measured = HeroLayout & {
  /** Fig. 1 caption position (chosen by the culture once it knows where the cells are) */
  fig: FigPos | null;
  /** the copy's clear zone (padded) */
  clear: Rect;
  /** every clear zone: the copy and the trace band */
  zones: Rect[];
  /** the trace band, if any (padded) */
  band: Rect | null;
  W: number;
  H: number;
  top: number;
  bottom: number;
  portrait: boolean;
  m: number;
};

export function heroLayout(W: number, H: number, copy: DOMRect | null, m: number, navH = 64, bandR: DOMRect | null = null): Measured {
  const c = copy ?? new DOMRect(m, H * 0.4, Math.min(640, W - 2 * m), H * 0.5);
  const portrait = W < 760 || W < H * 0.95;
  const pad = portrait ? 34 : Math.max(28, Math.min(48, W * 0.03));
  const clear = { l: c.left - pad, t: c.top - pad, r: c.right + pad, b: c.bottom + pad };
  const band = bandR ? { l: -100, t: bandR.top - 14, r: W + 100, b: bandR.bottom + 14 } : null;
  const zones = band ? [clear, band] : [clear];
  const top = navH + 8;
  // the plate ends at the trace band when the band runs along the foot of the hero; when it
  // runs through the copy (portrait: under the title) the plate carries on below the copy
  const bottom = band && band.t > clear.b - 60 ? band.t : H - Math.max(28, H * 0.035);
  const right = W - Math.max(10, m * 0.2);

  let mode: HeroLayout['mode'] = 'none';
  let box: HeroLayout['box'] = { x: 0, y: top, w: W, h: Math.max(0, bottom - top) };
  if (!portrait && right - clear.r >= 260) {
    mode = 'side';
    box = { x: clear.r + 16, y: top, w: right - clear.r - 16, h: bottom - top };
  } else if (clear.t - top >= 150) {
    mode = 'top';
    box = { x: m * 0.5, y: top, w: W - m, h: clear.t - top - 16 };
  }
  const poly = [
    { x: box.x, y: box.y },
    { x: box.x + box.w, y: box.y },
    { x: box.x + box.w, y: box.y + box.h },
    { x: box.x, y: box.y + box.h },
  ];
  const outlet = { x: box.x + box.w * 0.5, y: box.y + box.h * 0.8 };
  return { mode, box, poly, outlet, fig: null, clear, zones, band, W, H, top, bottom, portrait, m };
}

export function inPoly(poly: Pt[], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Measure the live hero and lay it out (used by the culture and, in a legacy branch, the trace). */
export function measureHero(hero: HTMLElement): Measured {
  const r = hero.getBoundingClientRect();
  const copyEl = hero.querySelector<HTMLElement>('[data-avoid]');
  let copy: DOMRect | null = null;
  if (copyEl) {
    const c = copyEl.getBoundingClientRect();
    // the title's ink can run past the copy's box (big italic type), so measure that too
    let right = c.right;
    const h1 = copyEl.querySelector('h1');
    if (h1) {
      const rg = document.createRange();
      rg.selectNodeContents(h1);
      right = Math.max(right, rg.getBoundingClientRect().right);
    }
    copy = new DOMRect(c.left - r.left, c.top - r.top, right - c.left, c.height);
  }
  let band: DOMRect | null = null;
  const bandEl = hero.querySelector<HTMLElement>('[data-tr="cover"] [data-tr-rule]') ?? hero.querySelector<HTMLElement>('[data-tr="cover"]');
  if (bandEl) {
    const b = bandEl.getBoundingClientRect();
    if (b.height > 0) band = new DOMRect(b.left - r.left, b.top - r.top, b.width, b.height);
  }
  const wrap = document.querySelector('.sg-wrap');
  const m = (wrap && parseFloat(getComputedStyle(wrap).paddingLeft)) || 24;
  return heroLayout(r.width, r.height, copy, m, 64, band);
}

// ---------------------------------------------------------------------------------------
// Arrangements
// ---------------------------------------------------------------------------------------

export type CellType = 'multipolar' | 'pyramidal' | 'purkinje' | 'stellate' | 'bipolar' | 'granule';

export interface CellSpec {
  x: number;
  y: number;
  type: CellType;
  /** overall size multiplier (arbor length, soma, line weight) */
  size: number;
  /** 0.5 (pale, deeper) .. 1 (full ink) */
  bright: number;
  /** main orientation in radians (apical dendrite / Purkinje fan / bipolar axis); -PI/2 = up */
  dir?: number;
  label?: string;
}

export interface Plan {
  cells: CellSpec[];
  /** background (deep) layer: density multiplier, optional weighting of where cells go, types */
  bg: { density: number; where?: (x: number, y: number) => number; types?: CellType[]; size?: number; fibers?: number };
  /** connections: soma distance range (px, before scale), targets per cell, optional flow direction.
   *  network.ts also caps every link at ~2x the cells' arbor radius and every axon at ~1.35x, so
   *  `max` is only an upper bound; no process ever runs far past its own cell. */
  link: { min: number; max: number; k: number; flow?: number };
  /** 0..1: knock the background layers back toward the left edge (behind the copy) */
  dimLeft?: number;
  /** dendrite length multiplier for every main cell */
  grow?: number;
  caption: string;
  /** horizontal laminar boundaries, drawn as faint rules with labels at the right */
  laminae?: { y: number; label: string }[];
}

export interface ArrCtx {
  L: Measured;
  rnd: () => number;
  /** sx: a size scale (about 1 on a 1440x900 hero) */
  sx: number;
  small: boolean;
  /** phones / touch devices: keep things lighter */
  lite?: boolean;
}

export interface Arrangement {
  id: string;
  name: string;
  blurb: string;
  plan(c: ArrCtx): Plan;
}

const PI = Math.PI;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const UP = -PI / 2;

/** true if (x, y) is clear of every clear zone by `pad` */
export function free(L: Measured, x: number, y: number, pad = 0) {
  for (const z of L.zones) if (x > z.l - pad && x < z.r + pad && y > z.t - pad && y < z.b + pad) return false;
  return true;
}

/** Rejection-sample up to `n` points with weight fn w(x,y) in 0..1, spaced at least minD apart. */
function scatter(c: ArrCtx, n: number, minD: number, w: (x: number, y: number) => number, pad = 50, area?: Rect, existing: Pt[] = []) {
  const { L, rnd } = c;
  const a = area ?? { l: -30, t: L.top - 10, r: L.W + 30, b: L.bottom - 10 };
  const out: Pt[] = [];
  for (let tries = 0; out.length < n && tries < 6000; tries++) {
    const x = a.l + rnd() * (a.r - a.l);
    const y = a.t + rnd() * (a.b - a.t);
    if (!free(L, x, y, pad * c.sx)) continue;
    if (rnd() > w(x, y)) continue;
    const d2 = minD * minD;
    if (out.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < d2) || existing.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < d2)) continue;
    out.push({ x, y });
  }
  return out;
}

const area = (L: Measured) => L.W * Math.max(1, L.bottom - L.top);

/** px² of the plate (between the nav and the band) not covered by a clear zone, padded by `pad` */
export function freeArea(L: Measured, pad = 0, rect?: Rect) {
  const a = rect ?? { l: 0, t: L.top, r: L.W, b: L.bottom };
  const st = 16;
  let n = 0;
  for (let y = a.t + st / 2; y < a.b; y += st) for (let x = a.l + st / 2; x < a.r; x += st) if (free(L, x, y, pad)) n++;
  return n * st * st;
}

/** where a soma may sit: on the plate, fully visible (arbors may still bleed off the edges) */
function somaArea(c: ArrCtx): Rect {
  const e = 14 * c.sx;
  // (and below the nav's fade, which would wash out a soma tucked right under it)
  return { l: e, t: c.L.top + 18 + 20 * c.sx, r: c.L.W - e, b: c.L.bottom - 18 * c.sx };
}

function pickType(rnd: () => number, list: [CellType, number][]): CellType {
  let r = rnd() * list.reduce((s, [, w]) => s + w, 0);
  for (const [t, w] of list) if ((r -= w) <= 0) return t;
  return list[0][0];
}

export const ARRANGEMENTS: Arrangement[] = [
  {
    id: 'spread',
    name: 'Spread right',
    blurb: 'The original: a loose spread of large cells, mostly to the right of the copy.',
    plan(c) {
      const { L, rnd, sx } = c;
      const b = L.box;
      const inBox = (x: number, y: number) => L.mode !== 'none' && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h;
      // Count follows the free area measured in units of one cell's footprint (which grows
      // with sx²), so density reads the same on a phone, a laptop and an ultrawide.
      const pad = 60 * sx;
      const fa = freeArea(L, pad);
      const fb = L.mode === 'none' ? fa : freeArea(L, pad, { l: b.x, t: b.y, r: b.x + b.w, b: b.y + b.h });
      const foot = 58000 * sx * sx; // roomier than before: fewer cells, none stacked
      // the box carries the hero; the rest (around the copy) only gets a few pale ghosts
      const nBox = Math.round(clamp(fb / foot, c.lite ? 3 : 5, c.lite ? 9 : 26));
      // (with the cells above the copy, the margins around it get a little more company)
      const top = L.mode === 'top';
      const nGhost = L.mode === 'none' ? 0 : Math.round(clamp((fa - fb) / (foot * (top ? 2.5 : 3.5)), 0, c.lite ? 2 : 5));
      const ar = somaArea(c);
      const box = L.mode === 'none' ? ar : { l: Math.max(ar.l, b.x), t: Math.max(ar.t, b.y), r: Math.min(ar.r, b.x + b.w), b: Math.min(ar.b, b.y + b.h) };
      const pts = scatter(c, nBox, Math.sqrt(fb / nBox) * 0.84, () => 1, 60, box);
      const ghosts = nGhost ? scatter(c, nGhost, Math.sqrt(fa / (nBox + nGhost)) * 0.62, (x, y) => (inBox(x, y) ? 0 : 1), 60, ar, pts) : [];
      const all = [...pts.map((p) => ({ ...p, ghost: false })), ...ghosts.map((p) => ({ ...p, ghost: true }))];
      return {
        cells: all.map((p) => ({
          x: p.x,
          y: p.y,
          type: pickType(rnd, [['multipolar', 3], ['pyramidal', 1]]),
          size: p.ghost ? 0.7 + rnd() * 0.15 : 0.88 + rnd() * 0.3,
          bright: p.ghost ? (top ? 0.28 : 0.16) + rnd() * 0.1 : 0.62 + rnd() * 0.36,
          dir: UP + (rnd() - 0.5) * 0.6,
        })),
        bg: { density: 1, where: (x, y) => (L.mode === 'none' || inBox(x, y) ? 1 : L.mode === 'top' ? 0.6 : 0.35) },
        link: { min: 110, max: 340, k: 2 },
        dimLeft: L.mode === 'side' ? 0.8 : 0,
        caption: 'Cortical neurons, living preparation.',
      };
    },
  },
  {
    id: 'field',
    name: 'Full field',
    blurb: 'Cells fill the whole plate, edge to edge, flowing around the copy.',
    plan(c) {
      const { L, rnd } = c;
      const n = Math.round(Math.min(22, Math.max(7, area(L) / 62000)));
      const pts = scatter(c, n, Math.sqrt(area(L) / n) * 0.62, () => 1, 46);
      return {
        cells: pts.map((p) => ({ ...p, type: pickType(rnd, [['multipolar', 3], ['pyramidal', 2], ['stellate', 1.2]]), size: 0.72 + rnd() * 0.38, bright: 0.5 + rnd() * 0.45, dir: UP + (rnd() - 0.5) * 0.7 })),
        bg: { density: 1.3 },
        link: { min: 90, max: 420, k: 2 },
        grow: 0.9,
        caption: 'Dissociated cortical culture, day 14.',
      };
    },
  },
  {
    id: 'cascade',
    name: 'Diagonal cascade',
    blurb: 'A river of cells from the top right down toward the left; activity flows downstream.',
    plan(c) {
      const { L, rnd } = c;
      // the band runs from beyond the top-right corner down toward the bottom left, passing
      // just right of the copy (landscape) or above it (portrait)
      const x0 = L.W + 40;
      const y0 = L.top - 40;
      const x1 = L.portrait ? -40 : Math.max(L.W * 0.3, L.clear.r - 60);
      const y1 = L.portrait ? L.clear.t - 20 : L.bottom + 20;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      const half = Math.max(80, Math.min(200, (L.portrait ? 0.3 : 0.17) * len));
      const w = (x: number, y: number) => {
        const t = ((x - x0) * dx + (y - y0) * dy) / (len * len);
        const d = Math.abs((x - x0) * dy - (y - y0) * dx) / len;
        if (t < -0.05 || t > 1.05) return 0;
        return Math.max(0, 1 - d / half) ** 1.4;
      };
      const n = Math.round(Math.min(16, Math.max(6, len / 95)));
      const pts = scatter(c, n, (len / n) * 0.75, w, 40);
      const flow = Math.atan2(dy, dx);
      return {
        cells: pts.map((p) => {
          const t = ((p.x - x0) * dx + (p.y - y0) * dy) / (len * len);
          return { ...p, type: pickType(rnd, [['pyramidal', 2], ['multipolar', 2], ['bipolar', 1]]), size: 1.25 - 0.55 * t + rnd() * 0.15, bright: 0.95 - 0.35 * t, dir: flow + PI + (rnd() - 0.5) * 0.8 };
        }),
        bg: { density: 0.9, where: (x, y) => 0.25 + 0.75 * Math.min(1, w(x, y) * 1.6) },
        link: { min: 80, max: 380, k: 2, flow },
        caption: 'Cells along a cortical fold, oblique section.',
      };
    },
  },
  {
    id: 'giants',
    name: 'Giant cells',
    blurb: 'Two or three huge pyramidal neurons, with a fine dust of tiny cells behind them.',
    plan(c) {
      const { L, rnd } = c;
      const b = L.box;
      const cells: CellSpec[] = [];
      const g = L.portrait ? 2 : 3;
      for (let i = 0; i < g; i++) {
        const fx = L.portrait ? 0.25 + i * 0.5 : 0.18 + i * 0.34;
        const x = b.x + b.w * fx + (rnd() - 0.5) * 40;
        const y = L.portrait ? b.y + b.h * (0.7 + rnd() * 0.15) : b.y + b.h * (0.62 + (i % 2) * 0.16 + rnd() * 0.06);
        if (!free(L, x, y, 70)) continue;
        cells.push({ x, y, type: 'pyramidal', size: (L.portrait ? 1.5 : 2.3) + rnd() * 0.4, bright: 0.95, dir: UP + (rnd() - 0.5) * 0.25 });
      }
      // a handful of small interneurons so the giants have something to talk to
      const pts = scatter(c, L.portrait ? 4 : 7, 120, () => 1, 40, undefined, cells);
      for (const p of pts) cells.push({ ...p, type: pickType(rnd, [['stellate', 2], ['granule', 1]]), size: 0.55 + rnd() * 0.2, bright: 0.6 + rnd() * 0.25 });
      return {
        cells,
        bg: { density: 2.2, types: ['granule', 'stellate', 'multipolar'], size: 0.6 },
        link: { min: 60, max: 520, k: 2 },
        caption: 'Betz cells, layer V, motor cortex.',
      };
    },
  },
  {
    id: 'laminae',
    name: 'Cortical layers',
    blurb: 'Cells stacked in laminae I to VI, like a histology section, with apical dendrites to the pia.',
    plan(c) {
      const { L, rnd } = c;
      const t0 = L.top - 6;
      const t1 = L.portrait ? L.clear.t - 4 : L.bottom;
      const H = t1 - t0;
      const layers: { a: number; b: number; label: string; n: number; types: [CellType, number][]; size: [number, number] }[] = [
        { a: 0, b: 0.1, label: 'I', n: 0.6, types: [['granule', 1]], size: [0.45, 0.55] },
        { a: 0.1, b: 0.36, label: 'II/III', n: 1.4, types: [['pyramidal', 3], ['stellate', 1]], size: [0.6, 0.8] },
        { a: 0.36, b: 0.5, label: 'IV', n: 1.5, types: [['stellate', 2], ['granule', 1]], size: [0.5, 0.65] },
        { a: 0.5, b: 0.74, label: 'V', n: 0.8, types: [['pyramidal', 1]], size: [1.05, 1.35] },
        { a: 0.74, b: 1, label: 'VI', n: 1, types: [['bipolar', 1], ['multipolar', 1], ['pyramidal', 1]], size: [0.6, 0.85] },
      ];
      const cells: CellSpec[] = [];
      const per = L.portrait ? 2.8 : (L.W / 1440) * 4.2;
      for (const ly of layers) {
        const n = Math.max(1, Math.round(ly.n * per * (ly.b - ly.a) * 5));
        const ar = { l: -10, t: t0 + H * ly.a + 8, r: L.W + 10, b: t0 + H * ly.b - 8 };
        const pts = scatter(c, n, Math.max(L.portrait ? 44 : 70, (L.W / n) * 0.55), () => 1, L.portrait ? 24 : 36, ar, cells);
        for (const p of pts) cells.push({ ...p, type: pickType(rnd, ly.types), size: ly.size[0] + rnd() * (ly.size[1] - ly.size[0]), bright: 0.6 + rnd() * 0.35, dir: UP + (rnd() - 0.5) * 0.18 });
      }
      return {
        cells,
        bg: { density: 1.1, types: ['pyramidal', 'stellate', 'granule'] },
        link: { min: 60, max: 360, k: 2 },
        grow: 0.85,
        caption: 'Neocortex, Golgi stain, pia at top.',
        laminae: layers.map((ly) => ({ y: t0 + H * ly.a, label: ly.label })),
      };
    },
  },
  {
    id: 'constellation',
    name: 'Constellation',
    blurb: 'A sparse scatter of small cells across the whole plate, linked only to near neighbours.',
    plan(c) {
      const { L, rnd } = c;
      const n = Math.round(Math.min(18, Math.max(7, area(L) / 70000)));
      const pts = scatter(c, n, Math.sqrt(area(L) / n) * 0.7, () => 1, 40);
      return {
        cells: pts.map((p) => ({ ...p, type: pickType(rnd, [['stellate', 2], ['multipolar', 1], ['granule', 1]]), size: 0.42 + rnd() * 0.22, bright: 0.7 + rnd() * 0.3 })),
        bg: { density: 0.7, size: 0.5, fibers: 1.8 },
        link: { min: 50, max: 300, k: 3 },
        grow: 0.8,
        caption: 'Sparse network, low-density culture.',
      };
    },
  },
  {
    id: 'edge',
    name: 'Edge cluster',
    blurb: 'A dense colony at the right edge, bleeding off the plate, thinning toward the copy.',
    plan(c) {
      const { L, rnd } = c;
      const cx = L.W + 40;
      const cy = L.portrait ? L.top + 40 : (L.top + L.bottom) * 0.48;
      const R = L.portrait ? L.W * 0.95 : Math.min(L.W * 0.45, 640);
      const w = (x: number, y: number) => Math.max(0, 1 - Math.hypot(x - cx, (y - cy) * 1.15) / R) ** 0.9;
      const pts = scatter(c, L.portrait ? 9 : 16, L.portrait ? 70 : 92, w, 40, { l: L.W - R, t: L.top - 30, r: L.W + 90, b: L.bottom }, []);
      return {
        cells: pts.map((p) => ({ ...p, type: pickType(rnd, [['multipolar', 3], ['pyramidal', 1], ['stellate', 1]]), size: 0.7 + rnd() * 0.45, bright: 0.55 + 0.4 * w(p.x, p.y) + rnd() * 0.05 })),
        bg: { density: 1.3, where: (x, y) => 0.15 + 0.85 * w(x, y) },
        link: { min: 60, max: 300, k: 2 },
        caption: 'Colony at the margin of the coverslip.',
      };
    },
  },
  {
    id: 'forest',
    name: 'Forest',
    blurb: 'A dense row of pyramidal cells rising from the trace band, apical dendrites reaching up.',
    plan(c) {
      const { L, rnd } = c;
      const base = L.portrait ? L.clear.t - 18 : L.bottom - 18;
      const cells: CellSpec[] = [];
      const n = Math.round(L.W / (L.portrait ? 62 : 78));
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5 + (rnd() - 0.5) * 0.6) / n) * L.W;
        const y = base - rnd() * 70 * c.sx;
        if (!free(L, x, y, 26)) continue;
        cells.push({ x, y, type: rnd() < 0.82 ? 'pyramidal' : 'bipolar', size: (L.portrait ? 0.7 : 0.9) + rnd() * (L.portrait ? 0.5 : 0.85), bright: 0.55 + rnd() * 0.4, dir: UP + (rnd() - 0.5) * 0.22 });
      }
      return {
        cells,
        bg: { density: 1.1, where: (_x, y) => 0.2 + 0.8 * Math.max(0, Math.min(1, (y - L.top) / (base - L.top))) },
        link: { min: 50, max: 260, k: 2 },
        grow: 1.15,
        caption: 'Pyramidal cells in a row, apical dendrites up.',
      };
    },
  },
  {
    id: 'halo',
    name: 'Halo',
    blurb: 'Cells arranged on a ring that frames the copy, dendrites reaching outward.',
    plan(c) {
      const { L, rnd } = c;
      const cl = L.clear;
      const cx = (cl.l + cl.r) / 2;
      const cy = (cl.t + cl.b) / 2;
      const rx = (cl.r - cl.l) / 2 + 90 * c.sx;
      const ry = (cl.b - cl.t) / 2 + 80 * c.sx;
      const cells: CellSpec[] = [];
      const n = L.portrait ? 18 : 26;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2 + (rnd() - 0.5) * 0.12;
        const k = 1 + (rnd() - 0.3) * 0.12;
        const x = cx + Math.cos(a) * rx * k;
        const y = cy + Math.sin(a) * ry * k;
        if (x < -10 || x > L.W + 10 || y < L.top - 10 || y > L.bottom - 10 || !free(L, x, y, 30)) continue;
        if (cells.some((p) => Math.hypot(p.x - x, p.y - y) < 70 * c.sx)) continue;
        cells.push({ x, y, type: pickType(rnd, [['pyramidal', 2], ['multipolar', 1]]), size: 0.6 + rnd() * 0.3, bright: 0.65 + rnd() * 0.3, dir: Math.atan2(Math.sin(a) * rx, Math.cos(a) * ry) });
      }
      return {
        cells,
        bg: { density: 0.8, where: (x, y) => Math.max(0.1, 1 - Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1.25) * 1.4) },
        link: { min: 50, max: 260, k: 2 },
        caption: 'Ring of cells around a lesion, transverse section.',
      };
    },
  },
  {
    id: 'specimens',
    name: 'Specimen sheet',
    blurb: 'One of each cell type, spaced out and labelled like a plate in a histology atlas.',
    plan(c) {
      const { L, rnd } = c;
      const types: [CellType, string, number][] = [
        ['pyramidal', 'Pyramidal cell', 1.25],
        ['purkinje', 'Purkinje cell', 1.15],
        ['stellate', 'Stellate cell', 0.85],
        ['bipolar', 'Bipolar cell', 1],
        ['multipolar', 'Motor neuron', 1],
        ['granule', 'Granule cells', 0.8],
      ];
      const b = L.box;
      const cols = L.portrait ? 3 : 3;
      const rows = 2;
      const cells: CellSpec[] = [];
      types.forEach(([type, label, size], i) => {
        const cx = b.x + b.w * ((i % cols) + 0.5) / cols + (rnd() - 0.5) * 20;
        const cy = b.y + b.h * (Math.floor(i / cols) + 0.62) / rows + (rnd() - 0.5) * 16;
        const s = L.portrait ? size * 0.6 : size;
        if (!free(L, cx, cy, 30)) return;
        const letter = String.fromCharCode(97 + i);
        if (type === 'granule') {
          for (let k = 0; k < 3; k++) cells.push({ x: cx + (k - 1) * 22 * c.sx, y: cy + (k % 2) * 14, type, size: s * 0.8, bright: 0.85, label: k === 1 ? `${letter}. ${label}` : undefined });
        } else {
          cells.push({ x: cx, y: cy, type, size: s, bright: 0.9, dir: UP + (rnd() - 0.5) * 0.15, label: `${letter}. ${label}` });
        }
      });
      return {
        cells,
        bg: { density: 0.55 },
        link: { min: 40, max: 360, k: 1 },
        grow: L.portrait ? 0.6 : 0.85,
        caption: 'Neuron types, after Cajal.',
      };
    },
  },
];

export const DEFAULT_ARR = 'spread';

export function getArrangement(id: string | null | undefined) {
  return ARRANGEMENTS.find((a) => a.id === id) ?? ARRANGEMENTS.find((a) => a.id === DEFAULT_ARR)!;
}
