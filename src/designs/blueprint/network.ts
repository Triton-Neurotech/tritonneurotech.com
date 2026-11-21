// Blueprint hero: a procedurally grown 2D neuron culture (derived from Living Network), in
// navy/blue ink on the page's paper, with activity as a soft pink stain.
//
// Layers (bottom to top):
//   far    low-res canvas of tiny, pale cells and fibres (drawn once; upscaling = free blur)
//   dof    the middle depth: smaller, fainter cells (drawn once)
//   sharp  the in-focus arbors, drawn incrementally while growing, then left alone
//   fx     the only per-frame canvas: impulses, synaptic flashes, soma blooms
// far and dof drift a little with the pointer and the scroll (parallax).
//
// Signalling, loosely after the real thing: a cell integrates inputs into a leaky membrane
// potential; at threshold it fires (soma bloom, then absolute + relative refractory period);
// the spike runs out along the actual axon (accelerating out of the hillock, slowing into the
// terminals); at each bouton transmitter is released with some probability (and synapses
// depress with use), then, after a synaptic delay, a decremental potential runs in along the
// target's dendrite to its soma. Cascades thin out on their own.
//
// The arrangement of cells comes from layout.ts (`?arr=<id>` on the page, or opts.arrangement).

import { mulberry32 } from './arbor';
import { measureHero, getArrangement, free, type Measured, type CellSpec, type CellType, type Plan } from './layout';

type RGB = [number, number, number];

interface Colors {
  paper: RGB;
  ink: RGB;
  blue: RGB;
  pink: RGB;
  violet: RGB;
}

const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as RGB;
const rgb = (c: RGB, a = 1) => (a >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`);

function readColors(): Colors {
  const cs = getComputedStyle(document.documentElement);
  const cv = document.createElement('canvas').getContext('2d')!;
  const parse = (name: string, fb: string): RGB => {
    const raw = cs.getPropertyValue(name).trim();
    cv.fillStyle = fb;
    if (raw) cv.fillStyle = raw;
    const s = String(cv.fillStyle);
    if (s[0] === '#') return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
    const m = s.match(/[\d.]+/g);
    return m ? [+m[0], +m[1], +m[2]] : [0, 0, 0];
  };
  return {
    paper: parse('--paper', '#f4f6fa'),
    ink: parse('--ink', '#15204a'),
    blue: parse('--blue', '#2340b8'),
    pink: parse('--pink', '#ff48b0'),
    violet: parse('--violet', '#321871'),
  };
}

interface Path {
  pts: Float32Array;
  cum: Float32Array;
  len: number;
}

interface Neuron {
  x: number;
  y: number;
  r: number;
  type: CellType;
  size: number;
  dir: number;
  stroke: string;
  delay: number;
  nx: number[];
  ny: number[];
  np: number[];
  nd: number[];
  nw: number[];
  nt: number[];
  nk: number[]; // 0 dendrite, 1 axon
  spines: number[]; // x1,y1,x2,y2,t
  boutons: number[];
  soma: [number, number][];
  tips: Tip[];
  v: number;
  refr: number;
  lastSpike: number;
  lastStim: number;
  dend: Map<number, Path>;
  /** dendritic arbor radius (px): every axon and connection is sized relative to it */
  R: number;
  label?: string;
}

interface Syn {
  target: Neuron;
  node: number;
  p: number; // release probability
  w: number; // weight
  res: number; // resources (synaptic depression)
}

interface Tip {
  node: number;
  syn: Syn | null;
  path: Path;
  drawFrom: number;
}

interface Pulse {
  path: Path;
  pos: number;
  base: number;
  phase: number;
  tail: number;
  drawFrom: number;
  kind: 0 | 1 | 2; // 0 dendritic (inward), 1 axonal spike, 2 background layer
  amp: number;
  ampEnd: number;
  width: number;
  arrived: boolean;
  onArrive?: () => void;
}

interface Flash {
  x: number;
  y: number;
  t0: number;
  life: number;
  size: number;
  amp: number;
  sprite: HTMLCanvasElement;
  layer: 0 | 1;
}

interface Ev {
  at: number;
  fn: () => void;
}

export interface NetworkOpts {
  root: HTMLElement;
  avoid?: HTMLElement | null;
  /** arrangement id (see layout.ts ARRANGEMENTS); defaults to ?arr=… or DEFAULT_ARR */
  arrangement?: string;
  onSpike?: (count: number) => void;
  onPointer?: (x: number, y: number, inside: boolean) => void;
  onGrown?: () => void;
  /** called after every (re)build with the layout the culture was grown into (incl. Fig. 1 spot) */
  onLayout?: (l: Measured) => void;
}

const lerpAngle = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

function glowSprite(c: RGB, core: boolean, size = 64) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d')!;
  const h = size / 2;
  const grd = g.createRadialGradient(h, h, 0, h, h, h);
  if (core) {
    grd.addColorStop(0, rgb(c, 1));
    grd.addColorStop(0.12, rgb(c, 0.9));
    grd.addColorStop(0.3, rgb(c, 0.35));
    grd.addColorStop(0.6, rgb(c, 0.1));
  } else {
    grd.addColorStop(0, rgb(c, 0.5));
    grd.addColorStop(0.4, rgb(c, 0.25));
    grd.addColorStop(0.75, rgb(c, 0.07));
  }
  grd.addColorStop(1, rgb(c, 0));
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return cv;
}

interface BranchOpts {
  wander: number;
  home: number;
  homeA?: number; // absolute heading to drift toward (Purkinje fans)
  homeK?: number;
  bp: number;
  bpk: number;
  maxDepth: number;
  spread: [number, number];
  childLen: [number, number];
  childMax?: number;
  spineP: number;
  taper: number;
  tuft?: [number, number, number]; // count, length, spread
  child?: BranchOpts;
}

export function createNetwork(opts: NetworkOpts) {
  const { root } = opts;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const arrId = opts.arrangement ?? new URLSearchParams(location.search).get('arr');
  const arr = getArrangement(arrId);
  root.dataset.arr = arr.id;

  const mk = (cls: string) => {
    const c = document.createElement('canvas');
    c.className = cls;
    c.setAttribute('aria-hidden', 'true');
    root.appendChild(c);
    return c;
  };
  const deepCv = mk('nn-deep');
  const farCv = mk('nn-far');
  const dofCv = mk('nn-dof');
  const sharpCv = mk('nn-sharp');
  const fxCv = mk('nn-fx');
  const deepCtx = deepCv.getContext('2d')!;
  const farCtx = farCv.getContext('2d')!;
  const dofCtx = dofCv.getContext('2d')!;
  const sharpCtx = sharpCv.getContext('2d')!;
  const fxCtx = fxCv.getContext('2d')!;
  const deco = document.createElement('div');
  deco.className = 'nn-deco';
  deco.setAttribute('aria-hidden', 'true');
  root.appendChild(deco);

  const P = 28; // parallax margin around the background canvases
  let W = 0;
  let H = 0;
  let dpr = 1;
  let scale = 1;
  let lite = false; // phones / touch devices: fewer background cells, cheaper glows
  let C: Colors = readColors();
  let neurons: Neuron[] = [];
  let mids: Neuron[] = [];
  let segs: { n: Neuron; j: number; t: number; kind: 0 | 1 | 2 }[] = [];
  let segCursor = 0;
  let spineCursor: number[] = [];
  let growEnd = 0;
  let growing = false;
  let clock = 0;
  let grid = new Map<number, [Neuron, number][]>();
  const CELL = 36;
  let pulses: Pulse[] = [];
  let flashes: Flash[] = [];
  let events: Ev[] = [];
  let maxPulses = 60;
  let spikes = 0;
  let recent: number[] = [];
  let nextSpont = 3;
  let nextBg = 2;
  let raf = 0;
  let last = 0;
  let inView = true;
  let pageVisible = !document.hidden;
  let firstGrowth = true;
  let L: Measured | null = null;
  let fxDrawn = true; // the fx canvas has something on it
  let somaLive = false; // some soma is blooming or charging
  let fxDt = 0;
  let lastFx = 0;
  let plan: Plan | null = null;
  // sprites
  let sPink = glowSprite(C.pink, true);
  let sPinkSoft = glowSprite(C.pink, false);
  let sDend = glowSprite(mix(C.pink, C.paper, 0.12), true);
  let sBg = glowSprite(mix(C.blue, C.pink, 0.55), false);
  let colAxon = rgb(C.pink);
  let colDend = rgb(mix(C.pink, C.paper, 0.12));
  let colBg = rgb(mix(C.blue, C.pink, 0.5));
  function refreshColors() {
    C = readColors();
    sPink = glowSprite(C.pink, true);
    sPinkSoft = glowSprite(C.pink, false);
    sDend = glowSprite(mix(C.pink, C.paper, 0.12), true);
    sBg = glowSprite(mix(C.blue, C.pink, 0.55), false);
    colAxon = rgb(C.pink);
    colDend = rgb(mix(C.pink, C.paper, 0.12));
    colBg = rgb(mix(C.blue, C.pink, 0.5));
  }

  // main-layer growth stays out of the clear zones (copy, trace band)
  let exOn = true;
  const inEx = (x: number, y: number, pad = 0) => exOn && !!L && !free(L, x, y, pad);

  // ---------- generation ----------
  function build() {
    const rect = root.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    // Device class. `coarse` = touch-first (phones, tablets): lighter layers, lower-res glows.
    const coarse = matchMedia('(pointer: coarse)').matches;
    const small = W < 700;
    // Cell size follows the SHORT side of what's on screen (the hero can be taller than the
    // viewport on landscape phones), so cells are never giant on a phone or tiny on a 4K
    // display: ~0.55 on a 360-390px phone, 1 at 900px, capped at 1.3 on 1440p and up.
    const vh = Math.min(H, window.innerHeight || H);
    lite = small || coarse || Math.min(W, vh) < 500;
    dpr = Math.min(coarse ? 1.75 : 2, window.devicePixelRatio || 1);
    scale = clamp(Math.pow(Math.min(W, vh) / 900, 0.8), 0.55, 1.3);
    maxPulses = lite ? 32 : 60;
    refreshColors();

    // the static ink at full resolution; the fx layer (soft glows, redrawn every frame) at <= 1.5x
    // (1.25x on touch devices, whose GPUs are the ones that struggle)
    const fxDpr = Math.min(lite ? 1.25 : 1.5, dpr);
    for (const [cv, ctx, k] of [
      [sharpCv, sharpCtx, dpr],
      [fxCv, fxCtx, fxDpr],
    ] as const) {
      cv.width = Math.round(W * k);
      cv.height = Math.round(H * k);
      ctx.setTransform(k, 0, 0, k, 0, 0);
    }
    fxDrawn = true;

    L = measureHero((root.parentElement as HTMLElement) || root);
    const rnd = mulberry32((small ? 4242 : 1307) + arr.id.length * 97 + arr.id.charCodeAt(0));
    plan = arr.plan({ L, rnd, sx: scale, small, lite });

    neurons = [];
    exOn = true;
    const BLUE_INK = mix(C.ink, C.blue, 0.45);
    for (const s of plan.cells) {
      const base = rnd() < 0.6 ? C.ink : rnd() < 0.6 ? BLUE_INK : C.blue;
      const n = newNeuron(s, base, s.bright, rnd);
      neurons.push(n);
    }
    for (const n of neurons) growCell(n, rnd, plan.grow ?? 1);
    connect(rnd);
    connectBridges(rnd);
    for (const n of neurons) finishNeuron(n);
    compressTime(neurons, 3.2);

    segs = [];
    for (const n of neurons) {
      segs.push({ n, j: 0, t: n.delay, kind: 1 });
      for (let j = 1; j < n.nx.length; j++) segs.push({ n, j, t: n.nt[j], kind: 0 });
      for (const b of n.boutons) segs.push({ n, j: b, t: n.nt[b] + 0.05, kind: 2 });
    }
    segs.sort((a, b) => a.t - b.t);
    growEnd = segs.length ? segs[segs.length - 1].t + 0.1 : 0;
    spineCursor = neurons.map(() => 0);

    grid = new Map();
    for (const n of neurons) {
      for (let j = 1; j < n.nx.length; j += 2) {
        if (n.nk[j] !== 0 || n.nd[j] < 12) continue;
        const key = Math.floor(n.nx[j] / CELL) * 4096 + Math.floor(n.ny[j] / CELL);
        let a = grid.get(key);
        if (!a) grid.set(key, (a = []));
        a.push([n, j]);
      }
    }

    drawBackground(mulberry32(911 + arr.id.charCodeAt(1)));
    placeDeco();
    L.fig = findFig();
    const capI = (root.parentElement || root).querySelector('[data-fig] i');
    if (capI) capI.textContent = plan.caption;
    opts.onLayout?.(L);
  }

  function newNeuron(s: CellSpec, base: RGB, bright: number, rnd: () => number): Neuron {
    const tf = s.type === 'granule' ? 0.5 : s.type === 'stellate' ? 0.8 : s.type === 'purkinje' ? 1.25 : s.type === 'pyramidal' ? 1.1 : 1;
    const r = (6 + rnd() * 3.5) * scale * tf * Math.sqrt(s.size);
    const k = (1 - clamp(bright, 0, 1)) * 0.6;
    const cc = mix(base, C.paper, k);
    return {
      x: s.x,
      y: s.y,
      r,
      type: s.type,
      size: s.size,
      dir: s.dir ?? -Math.PI / 2,
      stroke: rgb(cc),
      delay: rnd() * 0.9,
      nx: [s.x],
      ny: [s.y],
      np: [-1],
      nd: [0],
      nw: [r],
      nt: [0],
      nk: [0],
      spines: [],
      boutons: [],
      soma: [],
      tips: [],
      v: 0,
      refr: 0,
      lastSpike: -99,
      lastStim: -99,
      dend: new Map(),
      R: 0,
      label: s.label,
    };
  }

  function addNode(n: Neuron, x: number, y: number, p: number, w: number, kind: number, step: number) {
    const d = n.nd[p] + step;
    n.nx.push(x);
    n.ny.push(y);
    n.np.push(p);
    n.nd.push(d);
    n.nw.push(w);
    n.nk.push(kind);
    const speed = (kind === 1 ? 300 : 115) * (0.6 + 0.4 * n.size);
    const off = kind === 1 ? 0.35 : 0;
    n.nt.push(n.delay + off + d / (speed * scale));
    return n.nx.length - 1;
  }

  type Branch = { from: number; a: number; len: number; w: number; depth: number; o: BranchOpts; sx?: number; sy?: number; tuft?: boolean; lim?: number };

  function runBranches(n: Neuron, rnd: () => number, stack: Branch[]) {
    const STEP = 4 * scale * (n.size > 1.6 ? 1.3 : 1);
    while (stack.length) {
      const b = stack.pop()!;
      const o = b.o;
      let i = b.from;
      let a = b.a;
      let w = b.w;
      let rem = b.len;
      const h = b.a;
      let x = b.sx ?? n.nx[i];
      let y = b.sy ?? n.ny[i];
      if (b.sx !== undefined) {
        if (inEx(x, y, 6)) continue;
        i = addNode(n, x, y, i, w, 0, n.r * 0.8);
      }
      let ok = true;
      // smoothed heading: the random turn is low-pass filtered so a branch curves gently instead of zigzagging
      let turn = 0;
      const lim = b.lim ?? Infinity;
      while (rem > 0) {
        turn = turn * 0.6 + (rnd() - 0.5) * o.wander * WANDER_K;
        a += turn + lerpAngle(0, h - a, 1) * o.home;
        if (o.homeA !== undefined) a = lerpAngle(a, o.homeA, o.homeK ?? 0.04);
        x += Math.cos(a) * STEP;
        y += Math.sin(a) * STEP;
        if (inEx(x, y, 12)) {
          ok = false;
          break;
        }
        // no arm reaches past its primary's planned extent
        if (Math.hypot(x - n.x, y - n.y) > lim) break;
        i = addNode(n, x, y, i, w, 0, STEP);
        rem -= STEP;
        w = Math.max(0.5, w * o.taper);
        const bp = o.bp * Math.pow(o.bpk, b.depth);
        if (b.depth < o.maxDepth && rem > 14 * scale && rnd() < bp) {
          const side = rnd() < 0.5 ? -1 : 1;
          const co = o.child ?? o;
          let cl = rem * (o.childLen[0] + rnd() * (o.childLen[1] - o.childLen[0]));
          if (o.childMax) cl = Math.min(cl, o.childMax * scale * n.size);
          stack.push({ from: i, a: a + side * (o.spread[0] + rnd() * (o.spread[1] - o.spread[0])), len: cl, w: w * 0.78, depth: b.depth + 1, o: co, lim: b.lim });
          a -= side * 0.12;
        }
        if (b.depth >= 1 && rnd() < o.spineP) {
          const side = rnd() < 0.5 ? -1 : 1;
          const sa = a + side * (1.15 + rnd() * 0.6);
          const sl = (1.6 + rnd() * 2.4) * scale;
          n.spines.push(x, y, x + Math.cos(sa) * sl, y + Math.sin(sa) * sl, n.nt[i]);
        }
      }
      if (ok && o.tuft && !b.tuft) {
        const [cnt, len, spr] = o.tuft;
        const tl = len * scale * n.size;
        for (let k = 0; k < cnt; k++) {
          const t = cnt === 1 ? 0 : k / (cnt - 1) - 0.5;
          stack.push({ from: i, a: a + t * spr * 2 + (rnd() - 0.5) * 0.3, len: tl * (0.85 + rnd() * 0.3), w: w * 0.8, depth: b.depth + 1, o: o.child ?? o, tuft: true, lim: (b.lim ?? Infinity) + tl * 1.1 });
        }
      }
    }
  }

  const WANDER_K = 0.55; // scales every type's random turn per step (smoothed in runBranches)
  const BASE: BranchOpts = { wander: 0.42, home: 0.07, bp: 0.07, bpk: 0.65, maxDepth: 4, spread: [0.35, 0.9], childLen: [0.5, 0.95], spineP: 0.24, taper: 0.978 };

  function growCell(n: Neuron, rnd: () => number, lenK: number) {
    const S = scale * n.size * lenK;
    const wS = scale * Math.sqrt(n.size);
    const st: Branch[] = [];
    const prim = (a: number, len: number, w: number, o: BranchOpts) =>
      st.push({ from: 0, a, len, w, depth: 0, o, sx: n.x + Math.cos(a) * n.r * 0.8, sy: n.y + Math.sin(a) * n.r * 0.8, lim: n.r * 0.8 + len * 0.95 });
    const d = n.dir;
    switch (n.type) {
      case 'pyramidal': {
        const oblique: BranchOpts = { ...BASE, wander: 0.35, home: 0.05, bp: 0.05, maxDepth: 1, spineP: 0.3 };
        const apical: BranchOpts = { ...BASE, wander: 0.2, home: 0.16, bp: 0.045, bpk: 1, maxDepth: 1, spread: [0.85, 1.25], childLen: [0.25, 0.45], childMax: 42, spineP: 0.18, taper: 0.988, tuft: [3, 30, 0.7], child: oblique };
        prim(d + (rnd() - 0.5) * 0.15, (92 + rnd() * 12) * S, 3 * wS + 0.4, apical);
        const nb = 3 + Math.floor(rnd() * 3);
        for (let i = 0; i < nb; i++) {
          const a = d + Math.PI * 0.5 + (i + 0.5) / nb * Math.PI + (rnd() - 0.5) * 0.4;
          prim(a, (64 + rnd() * 14) * S, 2 * wS + 0.3, { ...BASE, wander: 0.45, home: 0.06, bp: 0.07, maxDepth: 3 });
        }
        break;
      }
      case 'purkinje': {
        const fan: BranchOpts = { ...BASE, wander: 0.3, home: 0, homeA: d, homeK: 0.018, bp: 0.2, bpk: 0.9, maxDepth: 6, spread: [0.6, 1.05], childLen: [0.6, 0.9], spineP: 0.45, taper: 0.975 };
        prim(d - 0.35 + (rnd() - 0.5) * 0.2, (120 + rnd() * 25) * S, 3.2 * wS + 0.4, fan);
        prim(d + 0.35 + (rnd() - 0.5) * 0.2, (115 + rnd() * 25) * S, 3 * wS + 0.4, fan);
        break;
      }
      case 'stellate': {
        const np = 6 + Math.floor(rnd() * 4);
        const off = rnd() * Math.PI * 2;
        for (let i = 0; i < np; i++) prim(off + (i / np) * Math.PI * 2 + (rnd() - 0.5) * 0.5, (42 + rnd() * 12) * S, 1.6 * wS + 0.3, { ...BASE, wander: 0.5, home: 0.05, bp: 0.1, maxDepth: 3, spineP: 0.04 });
        break;
      }
      case 'bipolar': {
        const o: BranchOpts = { ...BASE, wander: 0.24, home: 0.14, bp: 0.025, maxDepth: 2, spineP: 0.12, taper: 0.985, tuft: [3, 26, 0.6] };
        prim(d, (82 + rnd() * 14) * S, 1.9 * wS + 0.3, o);
        prim(d + Math.PI, (76 + rnd() * 14) * S, 1.7 * wS + 0.3, o);
        break;
      }
      case 'granule': {
        const np = 3 + Math.floor(rnd() * 2);
        const off = rnd() * Math.PI * 2;
        for (let i = 0; i < np; i++) prim(off + (i / np) * Math.PI * 2 + (rnd() - 0.5) * 0.6, (18 + rnd() * 8) * S, 1.1 * wS + 0.2, { ...BASE, wander: 0.5, bp: 0, maxDepth: 0, spineP: 0, tuft: [3, 6, 0.8] });
        break;
      }
      default: {
        const np = 4 + Math.floor(rnd() * 4);
        const off = rnd() * Math.PI * 2;
        for (let i = 0; i < np; i++) prim(off + (i / np) * Math.PI * 2 + (rnd() - 0.5) * 0.7, (86 + rnd() * 18) * S, 2.3 * wS + 0.3, { ...BASE, bpk: 0.64 });
      }
    }
    runBranches(n, rnd, st);
    // arbor radius: the 90th percentile of dendritic reach (robust to one stray branch)
    const reach = () => {
      const ds: number[] = [];
      for (let j = 1; j < n.nx.length; j++) ds.push(Math.hypot(n.nx[j] - n.x, n.ny[j] - n.y));
      ds.sort((a, b) => a - b);
      return Math.max(n.r * 4, ds.length ? ds[Math.floor(ds.length * 0.9)] : 0);
    };
    n.R = reach();
    // clip any arm that still sticks out past the rest of the arbor (polarised cells get a little more room)
    const radial = n.type !== 'pyramidal' && n.type !== 'bipolar' && n.type !== 'purkinje';
    pruneBeyond(n, n.R * (radial ? DEND_CLIP : DEND_CLIP + 0.12));
    n.R = reach();
  }

  const DEND_CLIP = 1.03; // farthest dendrite node, x the arbor radius R
  /** drop dendrite nodes (and their subtrees and spines) farther than `lim` from the soma */
  function pruneBeyond(n: Neuron, lim: number) {
    const N = n.nx.length;
    const map = new Int32Array(N).fill(-1);
    map[0] = 0;
    let m = 1;
    for (let j = 1; j < N; j++) {
      if (map[n.np[j]] < 0 || Math.hypot(n.nx[j] - n.x, n.ny[j] - n.y) > lim) continue;
      map[j] = m++;
    }
    if (m === N) return;
    for (const arr of [n.nx, n.ny, n.np, n.nd, n.nw, n.nt, n.nk]) {
      for (let j = 1; j < N; j++) if (map[j] >= 0) arr[map[j]] = arr === n.np ? map[arr[j]] : arr[j];
      arr.length = m;
    }
    const sp: number[] = [];
    for (let k = 0; k < n.spines.length; k += 5) {
      if (Math.hypot(n.spines[k] - n.x, n.spines[k + 1] - n.y) <= lim) sp.push(...n.spines.slice(k, k + 5));
    }
    n.spines = sp;
  }

  /** Grow an axon from node `from` toward (tx, ty); returns the tip node, or -1 if it would cross a clear zone. */
  function growAxon(n: Neuron, rnd: () => number, from: number, a0: number, tx: number, ty: number, maxLen = Infinity, partial = false) {
    const STEP = 4 * scale;
    let grown = 0;
    let a = a0;
    let x = n.nx[from];
    let y = n.ny[from];
    const xs: number[] = [];
    const ys: number[] = [];
    if (from === 0) {
      x += Math.cos(a) * n.r * 0.9;
      y += Math.sin(a) * n.r * 0.9;
      xs.push(x);
      ys.push(y);
    }
    const startD = Math.max(1, Math.hypot(tx - x, ty - y));
    let reached = true;
    for (let s = 0; s < 700; s++) {
      const dist = Math.hypot(tx - x, ty - y);
      if (dist < STEP * 1.5) break;
      const desired = Math.atan2(ty - y, tx - x);
      const near = 1 - Math.min(1, dist / startD);
      const pull = dist < 36 * scale ? 0.6 : 0.035 + 0.16 * near;
      a = lerpAngle(a, desired, pull) + (rnd() - 0.5) * (dist < 36 * scale ? 0.04 : 0.12);
      x += Math.cos(a) * STEP;
      y += Math.sin(a) * STEP;
      grown += STEP;
      if (inEx(x, y, 4)) return -1;
      if (grown > maxLen) {
        // out of length: either give up, or (partial) end here, pointing at the target
        if (!partial || xs.length < 3) return -1;
        reached = false;
        break;
      }
      xs.push(x);
      ys.push(y);
    }
    if (reached) {
      xs.push(tx);
      ys.push(ty);
    }
    let i = from;
    for (let k = 0; k < xs.length; k++) {
      const px = k ? xs[k - 1] : n.nx[from];
      const py = k ? ys[k - 1] : n.ny[from];
      i = addNode(n, xs[k], ys[k], i, k === 0 && from === 0 ? 1.0 : 0.8, 1, Math.hypot(xs[k] - px, ys[k] - py));
    }
    return i;
  }

  // Proportions: an axon never runs past its own cell's arbor, and cells only connect to near
  // neighbours. An axon aimed at a neighbour it can't reach within the budget just ends short,
  // pointing at it (the synapse still fires the target), so no thin line streaks across open space.
  const AXON_K = 0.9; // longest axon path, x the cell's arbor radius
  const LINK_K = 2.6; // farthest soma-to-soma connection, x the mean arbor radius
  // Bridges: where two cells' arbors already come close, one of the source's own branches
  // keeps growing (same width, same gentle curve) until it meets a dendrite of the neighbour.
  // It reads as the cell's tendril extending to touch the next, never a line across open space.
  const BRIDGE_K = 0.5; // largest gap a branch will grow across, x the smaller arbor radius
  function bridge(n: Neuron, m: Neuron, rnd: () => number, k = BRIDGE_K): { tip: number; tn: number } | null {
    const gapMax = k * Math.min(n.R, m.R);
    if (Math.hypot(m.x - n.x, m.y - n.y) > n.R + m.R + gapMax) return null;
    let bj = -1, bt = -1, bd = Infinity;
    for (let j = 1; j < n.nx.length; j++) {
      if (n.nk[j] !== 0) continue;
      const rj = Math.hypot(n.nx[j] - n.x, n.ny[j] - n.y);
      if (rj < 0.45 * n.R) continue;
      // only a branch already heading roughly toward the neighbour
      const p = n.np[j];
      const ha = Math.atan2(n.ny[j] - n.ny[p], n.nx[j] - n.nx[p]);
      for (let t = 1; t < m.nx.length; t++) {
        if (m.nk[t] !== 0) continue;
        if (Math.hypot(m.nx[t] - m.x, m.ny[t] - m.y) < 0.3 * m.R) continue;
        const d = Math.hypot(m.nx[t] - n.nx[j], m.ny[t] - n.ny[j]);
        if (d >= bd) continue;
        if (Math.cos(Math.atan2(m.ny[t] - n.ny[j], m.nx[t] - n.nx[j]) - ha) < 0.15) continue;
        bd = d; bj = j; bt = t;
      }
    }
    if (bj < 0 || bd > gapMax || bd < 6 * scale) return null;
    const STEP = 4 * scale;
    const tx = m.nx[bt], ty = m.ny[bt];
    const p = n.np[bj];
    let a = Math.atan2(n.ny[bj] - n.ny[p], n.nx[bj] - n.nx[p]);
    let x = n.nx[bj], y = n.ny[bj];
    let w = Math.max(0.55, n.nw[bj]);
    let i = bj;
    let turn = 0;
    const d0 = bd;
    for (let s = 0; s < 200; s++) {
      const dist = Math.hypot(tx - x, ty - y);
      if (dist < STEP * 1.2) break;
      const done = 1 - dist / d0;
      turn = turn * 0.6 + (rnd() - 0.5) * 0.18;
      a = lerpAngle(a + turn * (1 - done), Math.atan2(ty - y, tx - x), 0.12 + 0.5 * Math.max(0, done));
      x += Math.cos(a) * STEP;
      y += Math.sin(a) * STEP;
      if (inEx(x, y, 6)) return null;
      w = Math.max(0.5, w * 0.985);
      i = addNode(n, x, y, i, w, 0, STEP);
    }
    i = addNode(n, tx, ty, i, Math.max(0.5, w * 0.95), 0, Math.hypot(tx - x, ty - y));
    return { tip: i, tn: bt };
  }
  /** add up to `cap` bridges across a set of cells, nearest pairs first, one per pair */
  function bridgeAll(list: Neuron[], rnd: () => number, cap: number, k = BRIDGE_K) {
    const pairs: [number, number, number][] = [];
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const gap = Math.hypot(list[j].x - list[i].x, list[j].y - list[i].y) - list[i].R - list[j].R;
        if (gap < k * Math.min(list[i].R, list[j].R)) pairs.push([gap, i, j]);
      }
    pairs.sort((a, b) => a[0] - b[0]);
    const out = new Map<Neuron, number>();
    const made: { n: Neuron; m: Neuron; tip: number; tn: number }[] = [];
    for (const [, i, j] of pairs) {
      if (made.length >= cap) break;
      // the cell with fewer outgoing bridges grows toward the other
      const [n, m] = (out.get(list[i]) ?? 0) <= (out.get(list[j]) ?? 0) ? [list[i], list[j]] : [list[j], list[i]];
      if ((out.get(n) ?? 0) >= 1) continue;
      let src = n;
      let r = bridge(n, m, rnd, k);
      if (!r && (out.get(m) ?? 0) < 1) { src = m; r = bridge(m, n, rnd, k); }
      if (!r) continue;
      out.set(src, (out.get(src) ?? 0) + 1);
      made.push({ n: src, m: src === n ? m : n, tip: r.tip, tn: r.tn });
    }
    return made;
  }

  function connect(rnd: () => number) {
    const lk = plan!.link;
    const sc = scale;
    for (const n of neurons) {
      const budget = AXON_K * n.R;
      let cands = neurons
        .filter((m) => m !== n)
        .map((m) => ({ m, d: Math.hypot(m.x - n.x, m.y - n.y), a: Math.atan2(m.y - n.y, m.x - n.x) }))
        .filter((o) => o.d > Math.min(lk.min * sc, 0.9 * n.R) && o.d < Math.min(lk.max * sc, (LINK_K * (n.R + o.m.R)) / 2));
      if (lk.flow !== undefined) cands = cands.filter((o) => Math.cos(o.a - lk.flow!) > 0.15);
      cands.sort((a, b) => a.d - b.d);
      cands = cands.slice(0, lk.k + 1);
      const k = Math.min(cands.length, lk.k > 1 && rnd() < 0.4 ? lk.k - 1 : lk.k);
      const chosen: Neuron[] = [];
      for (let t = 0; chosen.length < k && t < 12; t++) {
        const c = cands[Math.floor(rnd() * cands.length)].m;
        if (!chosen.includes(c)) chosen.push(c);
      }
      let mainAxon: number[] = [];
      const axonOut = n.type === 'pyramidal' || n.type === 'purkinje' || n.type === 'bipolar' ? n.dir + Math.PI : null;
      for (const t of chosen) {
        // synapse on the near side of the target's arbor: the closest fifth of its dendrite
        const options: { j: number; d: number }[] = [];
        for (let j = 1; j < t.nx.length; j++) {
          if (t.nk[j] !== 0 || t.nd[j] < 18 * sc) continue;
          options.push({ j, d: Math.hypot(t.nx[j] - n.x, t.ny[j] - n.y) });
        }
        if (!options.length) continue;
        options.sort((a, b) => a.d - b.d);
        const near = options.slice(0, Math.max(1, Math.ceil(options.length / 5)));
        let tip = -1;
        let tn = 0;
        const startLen = n.nx.length;
        for (let attempt = 0; attempt < 4 && tip < 0; attempt++) {
          tn = near[Math.floor(rnd() * near.length)].j;
          const tx = t.nx[tn];
          const ty = t.ny[tn];
          let from = 0;
          const direct = Math.atan2(ty - n.y, tx - n.x);
          // a pyramidal axon leaves the base of the cell, but bends toward a target off to the side soon
          let a0 = axonOut !== null && Math.cos(axonOut - direct) > -0.2 ? lerpAngle(axonOut, direct, 0.5) + (rnd() - 0.5) * 0.4 : direct + (rnd() - 0.5) * 0.9;
          if (mainAxon.length > 10) {
            // a collateral off the main axon
            from = mainAxon[Math.floor(mainAxon.length * (0.2 + rnd() * 0.4))];
            a0 = Math.atan2(ty - n.ny[from], tx - n.nx[from]) + (rnd() - 0.5) * 0.8;
          }
          tip = growAxon(n, rnd, from, a0, tx, ty, budget - n.nd[from], true);
        }
        if (tip < 0) continue;
        if (!mainAxon.length) for (let j = startLen; j < n.nx.length; j++) mainAxon.push(j);
        n.tips.push({ node: tip, syn: { target: t, node: tn, p: 0.55 + rnd() * 0.4, w: 0.5 + rnd() * 0.55, res: 1 }, path: null as unknown as Path, drawFrom: 0 });
        terminal(n, rnd, tip);
      }
      if (!mainAxon.length) {
        // no neighbour in reach: a short free axon, so the cell still reads as a neuron
        const a = axonOut ?? rnd() * Math.PI * 2;
        const Lc = (0.5 + rnd() * 0.25) * n.R;
        const tip = growAxon(n, rnd, 0, a + (rnd() - 0.5) * 0.5, n.x + Math.cos(a) * Lc, n.y + Math.sin(a) * Lc, budget);
        if (tip >= 0) {
          n.tips.push({ node: tip, syn: null, path: null as unknown as Path, drawFrom: 0 });
          terminal(n, rnd, tip);
        }
      } else if (mainAxon.length > 20 && rnd() < 0.55) {
        const from = mainAxon[Math.floor(mainAxon.length * (0.3 + rnd() * 0.4))];
        const a = rnd() * Math.PI * 2;
        const Lc = (0.18 + rnd() * 0.17) * n.R;
        const tip = growAxon(n, rnd, from, a, n.nx[from] + Math.cos(a) * Lc, n.ny[from] + Math.sin(a) * Lc, budget - n.nd[from]);
        if (tip >= 0) {
          n.tips.push({ node: tip, syn: null, path: null as unknown as Path, drawFrom: 0 });
          n.boutons.push(tip);
        }
      }
    }
  }

  function connectBridges(rnd: () => number) {
    const made = bridgeAll(neurons, rnd, Math.max(1, Math.round(neurons.length * 0.6)), 0.8);
    for (const b of made) b.n.tips.push({ node: b.tip, syn: { target: b.m, node: b.tn, p: 0.7, w: 0.7, res: 1 }, path: null as unknown as Path, drawFrom: 0 });
  }

  /** a single small bouton at an axon tip (no forked twigs: they read as stray Y-shapes) */
  function terminal(n: Neuron, _rnd: () => number, tip: number) {
    n.boutons.push(tip);
  }

  function finishNeuron(n: Neuron) {
    const rnd = mulberry32(Math.floor(n.x * 31 + n.y * 17));
    const pts: [number, number][] = [];
    const k = 12;
    const stretchA = rnd() * Math.PI;
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2;
      let f: number;
      const c = Math.cos(a - n.dir);
      if (n.type === 'pyramidal') f = 0.85 + 0.75 * Math.pow(Math.max(0, c), 5) - 0.1 * Math.max(0, -c);
      else if (n.type === 'bipolar') f = 1 + 0.45 * Math.cos(2 * (a - n.dir));
      else if (n.type === 'purkinje') f = 1 + 0.22 * c;
      else f = 1 + 0.25 * Math.cos(2 * (a - stretchA));
      const r = n.r * f * (0.9 + rnd() * 0.2);
      pts.push([n.x + Math.cos(a) * r, n.y + Math.sin(a) * r]);
    }
    n.soma = pts;
    // cache axon paths; collaterals only draw from where they leave the shared trunk
    const chains: number[][] = [];
    for (const tip of n.tips) {
      const idx: number[] = [];
      for (let j = tip.node; j !== -1; j = n.np[j]) idx.push(j);
      idx.reverse();
      tip.path = pathOf(n, idx);
      let share = 0;
      for (const c of chains) {
        let s = 0;
        while (s < c.length && s < idx.length && c[s] === idx[s]) s++;
        share = Math.max(share, s);
      }
      tip.drawFrom = share > 1 ? tip.path.cum[share - 1] : 0;
      chains.push(idx);
    }
  }

  function compressTime(list: Neuron[], target: number) {
    let mx = 0;
    for (const n of list) for (const t of n.nt) mx = Math.max(mx, t);
    if (mx <= target) return;
    const f = target / mx;
    for (const n of list) {
      n.delay *= f;
      for (let i = 0; i < n.nt.length; i++) n.nt[i] *= f;
      for (let i = 4; i < n.spines.length; i += 5) n.spines[i] *= f;
    }
  }

  function pathOf(n: Neuron, idx: number[]): Path {
    const pts = new Float32Array(idx.length * 2);
    const cum = new Float32Array(idx.length);
    let len = 0;
    for (let i = 0; i < idx.length; i++) {
      const j = idx[i];
      pts[i * 2] = n.nx[j];
      pts[i * 2 + 1] = n.ny[j];
      if (i) len += Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
      cum[i] = len;
    }
    return { pts, cum, len };
  }
  /** a dendritic path from node inward to the soma */
  /** the far tip of the branch a node sits on (follows the longest continuation outward) */
  const kidsOf = new WeakMap<Neuron, number[][]>();
  function leafOf(n: Neuron, node: number) {
    let kids = kidsOf.get(n);
    if (!kids || kids.length !== n.nx.length) {
      kids = n.nx.map(() => [] as number[]);
      for (let j = 1; j < n.nx.length; j++) if (n.np[j] >= 0) kids[n.np[j]].push(j);
      kidsOf.set(n, kids);
    }
    let j = node;
    for (let g = 0; g < 2000; g++) {
      const ks = kids[j].filter((k) => n.nk[k] === 0);
      if (!ks.length) break;
      // keep to the main line of the branch: the child that continues straightest
      const p = n.np[j];
      const h = p >= 0 ? Math.atan2(n.ny[j] - n.ny[p], n.nx[j] - n.nx[p]) : 0;
      ks.sort((a, b) => Math.cos(Math.atan2(n.ny[b] - n.ny[j], n.nx[b] - n.nx[j]) - h) - Math.cos(Math.atan2(n.ny[a] - n.ny[j], n.nx[a] - n.nx[j]) - h));
      j = ks[0];
    }
    return j;
  }

  function dendPath(n: Neuron, node: number) {
    let p = n.dend.get(node);
    if (!p) {
      const idx: number[] = [];
      for (let j = node; j !== -1; j = n.np[j]) idx.push(j);
      p = pathOf(n, idx);
      n.dend.set(node, p);
    }
    return p;
  }

  // ---------- static drawing ----------
  function somaPath(ctx: CanvasRenderingContext2D, n: Neuron) {
    const p = n.soma;
    const k = p.length;
    ctx.beginPath();
    const mx = (i: number) => (p[i % k][0] + p[(i + 1) % k][0]) / 2;
    const my = (i: number) => (p[i % k][1] + p[(i + 1) % k][1]) / 2;
    ctx.moveTo(mx(0), my(0));
    for (let i = 1; i <= k; i++) ctx.quadraticCurveTo(p[i % k][0], p[i % k][1], mx(i), my(i));
    ctx.closePath();
  }

  function drawSegs(ctx: CanvasRenderingContext2D, from: number, to: number) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    let cur: Neuron | null = null;
    for (let s = from; s < to; s++) {
      const it = segs[s];
      const n = it.n;
      if (it.kind === 1) {
        somaPath(ctx, n);
        ctx.fillStyle = n.stroke;
        ctx.fill();
        cur = null;
        continue;
      }
      if (it.kind === 2) {
        ctx.beginPath();
        ctx.arc(n.nx[it.j], n.ny[it.j], 1.1 * scale, 0, Math.PI * 2);
        ctx.fillStyle = n.stroke;
        ctx.fill();
        continue;
      }
      if (cur !== n) {
        ctx.strokeStyle = n.stroke;
        cur = n;
      }
      const j = it.j;
      const p = n.np[j];
      ctx.lineWidth = n.nw[j];
      ctx.beginPath();
      ctx.moveTo(n.nx[p], n.ny[p]);
      ctx.lineTo(n.nx[j], n.ny[j]);
      ctx.stroke();
    }
  }

  function drawSpines(ctx: CanvasRenderingContext2D, until: number) {
    ctx.lineWidth = 0.8;
    neurons.forEach((n, i) => {
      const s = n.spines;
      let c = spineCursor[i];
      if (c >= s.length) return;
      ctx.strokeStyle = n.stroke;
      ctx.beginPath();
      let any = false;
      while (c < s.length && s[c + 4] <= until) {
        ctx.moveTo(s[c], s[c + 1]);
        ctx.lineTo(s[c + 2], s[c + 3]);
        c += 5;
        any = true;
      }
      if (any) ctx.stroke();
      spineCursor[i] = c;
    });
  }

  function drawCellFlat(ctx: CanvasRenderingContext2D, n: Neuron, wk: number) {
    ctx.strokeStyle = n.stroke;
    ctx.fillStyle = n.stroke;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // batch by quantised width
    const buckets = new Map<number, number[]>();
    for (let j = 1; j < n.nx.length; j++) {
      const w = Math.max(0.35, Math.round(n.nw[j] * wk * 4) / 4);
      let b = buckets.get(w);
      if (!b) buckets.set(w, (b = []));
      b.push(j);
    }
    for (const [w, js] of buckets) {
      ctx.lineWidth = w;
      ctx.beginPath();
      for (const j of js) {
        const p = n.np[j];
        ctx.moveTo(n.nx[p], n.ny[p]);
        ctx.lineTo(n.nx[j], n.ny[j]);
      }
      ctx.stroke();
    }
    somaPath(ctx, n);
    ctx.fill();
  }

  function fiber(ctx: CanvasRenderingContext2D, rnd: () => number, w: number) {
    // a short stray neurite in the deeper layers (no long bundles across the plate)
    let x = rnd() * W;
    let y = rnd() * H;
    let a = rnd() * Math.PI * 2;
    let da = 0;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 10 + Math.floor(rnd() * 14);
    for (let s = 0; s < steps; s++) {
      da = da * 0.85 + (rnd() - 0.5) * 0.12;
      a += da;
      x += Math.cos(a) * 6;
      y += Math.sin(a) * 6;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  /** knock a layer back over the clear zones with a feathered rect (destination-out) */
  function fadeZones(ctx: CanvasRenderingContext2D, copyKeep: number, bandKeep: number) {
    if (!L) return;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const steps = 10;
    const run = (z: { l: number; t: number; r: number; b: number }, keep: number, feather: number) => {
      const a = 1 - Math.pow(keep, 1 / steps);
      ctx.fillStyle = `rgba(0,0,0,${a})`;
      for (let i = 0; i < steps; i++) {
        const g = feather * (1 - i / steps) - feather * 0.3;
        ctx.fillRect(z.l - g, z.t - g, z.r - z.l + 2 * g, z.b - z.t + 2 * g);
      }
    };
    run(L.clear, copyKeep, 50);
    if (L.band) run(L.band, bandKeep, 14);
    ctx.restore();
  }

  /** plan.dimLeft: fade a layer out toward the left edge, so the copy's side of the hero stays quiet */
  function dimLeftSide(ctx: CanvasRenderingContext2D) {
    const k = plan?.dimLeft ?? 0;
    // only when the cells sit beside the copy; with the copy below them (phones) there is no "left side"
    if (!L || k <= 0 || L.mode !== 'side') return;
    const x1 = Math.min(W, L.clear.r + 160);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const g = ctx.createLinearGradient(-P, 0, x1, 0);
    g.addColorStop(0, `rgba(0,0,0,${k})`);
    g.addColorStop(0.7, `rgba(0,0,0,${k * 0.75})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-P, -P, x1 + P, H + 2 * P);
    ctx.restore();
  }

  function drawBackground(rnd: () => number) {
    const bg = plan!.bg;
    const A = W * H;
    const types: CellType[] = bg.types ?? ['multipolar', 'pyramidal', 'stellate'];
    const where = bg.where ?? (() => 1);
    exOn = false;
    // Rejection-sampled placement. A candidate is grown first (so its arbor radius R is known),
    // then kept only if it clears the cells it must avoid by gap*(R_a + R_b): no soma sits in
    // another cell's arbor, so the layers read as depth instead of a pile-up.
    type Disc = { x: number; y: number; R: number };
    const place = (n: number, sizeK: number, bright: number, base: RGB, avoid: Disc[] = [], gapAvoid = 0, gapSelf = 0): Neuron[] => {
      const out: Neuron[] = [];
      for (let t = 0; out.length < n && t < n * 30; t++) {
        const x = -P + rnd() * (W + 2 * P);
        const y = -P + rnd() * (H + 2 * P);
        if (L && !free(L, x, y, 10)) continue;
        if (rnd() > where(x, y)) continue;
        // cheap pre-check on the soma before growing anything
        if (avoid.some((a) => Math.hypot(a.x - x, a.y - y) < gapAvoid * a.R)) continue;
        const type = types[Math.floor(rnd() * types.length)];
        const s: CellSpec = { x, y, type, size: sizeK * (0.7 + rnd() * 0.5), bright, dir: -Math.PI / 2 + (rnd() - 0.5) * 0.5 };
        const nn = newNeuron(s, base, bright, rnd);
        nn.delay = 0;
        growCell(nn, rnd, 0.9);
        if (gapAvoid && avoid.some((a) => Math.hypot(a.x - x, a.y - y) < gapAvoid * (a.R + nn.R))) continue;
        if (gapSelf && out.some((o) => Math.hypot(o.x - x, o.y - y) < gapSelf * (o.R + nn.R))) continue;
        finishNeuron(nn);
        out.push(nn);
      }
      return out;
    };
    const sz0 = () => bg.size ?? 0.75;
    const sz = sz0();
    const savedScale0 = scale;
    // deepest: the far back of the dish. Many tiny, very pale cells, drawn at low resolution so
    // they're soft, and moved least by pointer/scroll parallax.
    const dk = Math.min(1, dpr) * 0.42;
    deepCv.width = Math.ceil((W + 2 * P) * dk);
    deepCv.height = Math.ceil((H + 2 * P) * dk);
    deepCtx.setTransform(dk, 0, 0, dk, P * dk, P * dk);
    deepCtx.clearRect(-P, -P, W + 2 * P, H + 2 * P);
    const deepCol = mix(C.blue, C.paper, 0.86);
    scale = savedScale0 * 0.5;
    const bgK0 = bg.density * (lite ? 0.6 : 1);
    const deeps = place(Math.round(clamp((bgK0 * A) / 30000, lite ? 8 : 14, 110)), sz0() * 0.45, 0.4, deepCol, [], 0, 0.35);
    bridgeAll(deeps, rnd, Math.round(deeps.length * 0.35), 0.55);
    for (const n of deeps) {
      n.stroke = rgb(deepCol);
      drawCellFlat(deepCtx, n, 0.7);
    }
    fadeZones(deepCtx, 0.2, 0.55);
    dimLeftSide(deepCtx);
    scale = savedScale0;

    // far: tiny, pale, low-res (soft)
    const fk = Math.min(1, dpr) * 0.55;
    farCv.width = Math.ceil((W + 2 * P) * fk);
    farCv.height = Math.ceil((H + 2 * P) * fk);
    farCtx.setTransform(fk, 0, 0, fk, P * fk, P * fk);
    farCtx.clearRect(-P, -P, W + 2 * P, H + 2 * P);
    const farCol = mix(C.blue, C.paper, 0.8);
    const savedScale = scale;
    scale = savedScale * 0.75;
    // background counts follow area, thinned on phones/touch (lighter look, cheaper build),
    // and allowed to grow on big displays so an ultrawide plate doesn't go bare
    const bgK = bg.density * (lite ? 0.6 : 1);
    const fars = place(Math.round(clamp((bgK * A) / 40000, lite ? 5 : 8, 70)), sz * 0.6, 0.5, farCol, neurons, 0.3, 0.42);
    bridgeAll(fars, rnd, Math.round(fars.length * 0.4), 0.5);
    for (const n of fars) {
      n.stroke = rgb(farCol);
      drawCellFlat(farCtx, n, 0.8);
    }
    farCtx.strokeStyle = rgb(farCol);
    const nf = Math.round((bg.fibers ?? 1) * (lite ? 4 : 7) * Math.sqrt(A / (1440 * 900)));
    for (let i = 0; i < nf; i++) fiber(farCtx, rnd, 0.9);
    fadeZones(farCtx, 0.12, 0.5);
    dimLeftSide(farCtx);

    // mid: smaller, fainter than the main cells
    const mk2 = Math.min(1.5, dpr);
    dofCv.width = Math.ceil((W + 2 * P) * mk2);
    dofCv.height = Math.ceil((H + 2 * P) * mk2);
    dofCtx.setTransform(mk2, 0, 0, mk2, P * mk2, P * mk2);
    dofCtx.clearRect(-P, -P, W + 2 * P, H + 2 * P);
    const midCol = mix(mix(C.blue, C.ink, 0.3), C.paper, 0.62);
    scale = savedScale * 0.9;
    mids = place(Math.round(clamp((bgK * A) / 70000, lite ? 3 : 5, 40)), sz, 0.6, midCol, neurons, 0.85, 0.7);
    bridgeAll(mids, rnd, Math.round(mids.length * 0.5), 0.5);
    for (const n of mids) {
      n.stroke = rgb(midCol);
      drawCellFlat(dofCtx, n, 0.75);
    }
    dofCtx.strokeStyle = rgb(midCol);
    for (let i = 0; i < Math.round(nf * 0.5); i++) fiber(dofCtx, rnd, 0.7);
    fadeZones(dofCtx, 0.08, 0.45);
    dimLeftSide(dofCtx);
    scale = savedScale;
    exOn = true;
    for (const cv of [deepCv, farCv, dofCv]) {
      cv.style.inset = 'auto';
      cv.style.left = cv.style.top = `${-P}px`;
      cv.style.width = `${W + 2 * P}px`;
      cv.style.height = `${H + 2 * P}px`;
    }
  }

  function placeDeco() {
    deco.textContent = '';
    if (!L || !plan) return;
    if (plan.laminae) {
      plan.laminae.forEach((ly, i) => {
        if (i > 0) {
          const rule = document.createElement('span');
          rule.className = 'nn-lamina';
          const blocked = ly.y > L!.clear.t - 4 && ly.y < L!.clear.b + 4;
          const x0 = blocked ? L!.clear.r : 0;
          rule.style.cssText = `left:${x0}px;top:${Math.round(ly.y)}px;width:${W - x0}px`;
          deco.appendChild(rule);
        }
        const next = plan!.laminae![i + 1]?.y ?? (L!.portrait ? L!.clear.t : L!.bottom);
        const lab = document.createElement('span');
        lab.className = 'nn-label nn-label-r';
        lab.textContent = ly.label;
        lab.style.cssText = `right:${Math.max(10, L!.m * 0.35)}px;top:${Math.round((ly.y + next) / 2 - 9)}px`;
        deco.appendChild(lab);
      });
    }
    for (const n of neurons) {
      if (!n.label) continue;
      // under the soma, nudged clear of the arbor if we can
      const y = n.y + n.r + 14 * scale + (n.type === 'pyramidal' || n.type === 'purkinje' ? 40 * scale * n.size : 30 * scale * n.size);
      const x = n.x;
      if (!free(L, x, y, 12) || y > L.bottom - 8) continue;
      const lab = document.createElement('span');
      lab.className = 'nn-label';
      lab.textContent = n.label;
      lab.style.cssText = `left:${Math.round(x)}px;top:${Math.round(Math.min(y, L.bottom - 26))}px`;
      deco.appendChild(lab);
    }
  }

  function findFig() {
    if (!L) return null;
    const fw = Math.min(250, W - 2 * L.m);
    const fh = 50;
    if (fw < 150) return null;
    // occupancy grid of every main-layer node and the labels
    const pts: number[] = [];
    for (const n of neurons) for (let j = 0; j < n.nx.length; j++) pts.push(n.nx[j], n.ny[j]);
    for (const el of deco.children) {
      const s = (el as HTMLElement).style;
      if (s.left && s.top) pts.push(parseFloat(s.left), parseFloat(s.top));
    }
    let best: { x: number; y: number } | null = null;
    let bestScore = Infinity;
    for (let y = L.bottom - fh - 12; y > L.top + 30; y -= 18) {
      for (let x = W - fw - Math.max(20, L.m * 0.6); x > L.m * 0.5; x -= 22) {
        const r = { l: x - 24, t: y - 22, r: x + fw + 24, b: y + fh + 22 };
        let bad = false;
        for (const z of L.zones) if (r.l < z.r && r.r > z.l && r.t < z.b && r.b > z.t) bad = true;
        if (bad) continue;
        let hit = false;
        for (let i = 0; i < pts.length; i += 2) {
          if (pts[i] > r.l && pts[i] < r.r && pts[i + 1] > r.t && pts[i + 1] < r.b) {
            hit = true;
            break;
          }
        }
        if (hit) continue;
        // prefer low and right
        const score = (L.bottom - y) * 1 + (W - x) * 0.6;
        if (score < bestScore) {
          bestScore = score;
          best = { x, y };
        }
      }
    }
    return best ? { x: best.x, y: best.y, w: fw } : null;
  }

  function drawAllStatic() {
    sharpCtx.clearRect(0, 0, W, H);
    segCursor = 0;
    spineCursor = neurons.map(() => 0);
    drawSegs(sharpCtx, 0, segs.length);
    drawSpines(sharpCtx, Infinity);
    segCursor = segs.length;
  }

  // ---------- signalling ----------
  const at = (dt: number, fn: () => void) => events.push({ at: clock + dt, fn });

  function spawn(p: Omit<Pulse, 'pos' | 'arrived'>) {
    if (pulses.length >= maxPulses || p.path.len < 3) {
      p.onArrive?.();
      return;
    }
    pulses.push({ ...p, pos: 0, arrived: false });
  }

  function flash(x: number, y: number, size: number, amp: number, life: number, sprite: HTMLCanvasElement, layer: 0 | 1 = 0) {
    flashes.push({ x, y, t0: clock, life, size, amp, sprite, layer });
  }

  /** a postsynaptic (or stimulus-evoked) potential running in along a dendrite to the soma */
  function epsp(n: Neuron, node: number, w: number, amp: number, fromTip = false) {
    // a spontaneous or stimulus potential starts at the very tip of its branch and runs the
    // whole way in; a synaptic one starts where the incoming axon touches, so it continues it
    const path = dendPath(n, fromTip ? leafOf(n, node) : node);
    spawn({
      path,
      base: (105 + Math.random() * 40) * scale,
      phase: Math.random() * 6,
      tail: (34 + 18 * amp) * scale,
      drawFrom: 0,
      kind: 0,
      amp,
      ampEnd: 0.8 + 0.15 * amp,
      width: 1.5 + amp,
      onArrive: () => deliver(n, w * Math.exp(-path.len / (520 * scale))),
    });
  }

  function threshold(n: Neuron) {
    return 1 + 1.4 * Math.exp(-(clock - n.lastSpike) / 0.9);
  }

  function deliver(n: Neuron, w: number) {
    if (clock < n.refr) return;
    n.v += w;
    somaLive = true;
    if (n.v >= threshold(n)) fire(n);
  }

  function fire(n: Neuron) {
    if (clock < n.refr) return;
    n.refr = clock + 0.45;
    n.lastSpike = clock;
    n.v = 0;
    somaLive = true;
    spikes++;
    recent.push(clock);
    opts.onSpike?.(spikes);
    const spd = (190 + Math.random() * 70) * scale;
    const phase = Math.random() * 6;
    at(0.05 + Math.random() * 0.04, () => {
      for (const tip of n.tips) {
        if (!tip.syn && Math.random() < 0.45) continue;
        spawn({
          path: tip.path,
          base: spd,
          phase,
          tail: 72 * scale,
          drawFrom: tip.drawFrom,
          kind: 1,
          amp: 1,
          ampEnd: 1,
          width: 1.5,
          onArrive: () => release(n, tip),
        });
      }
    });
  }

  function release(n: Neuron, tip: Tip) {
    const bx = n.nx[tip.node];
    const by = n.ny[tip.node];
    const syn = tip.syn;
    if (!syn) {
      flash(bx, by, 12 * scale, 0.45, 0.5, sPinkSoft);
      return;
    }
    // busier network, lower release: cascades thin out instead of running away
    const busy = clamp(1 - (pulses.length / maxPulses) * 0.8, 0.2, 1);
    const recentRate = recent.length;
    const governor = recentRate > 10 ? 0.5 : 1;
    if (Math.random() < syn.p * syn.res * busy * governor) {
      syn.res *= 0.5;
      flash(bx, by, 22 * scale, 0.8, 0.7, sPinkSoft);
      const delay = 0.12 + Math.random() * 0.18;
      at(delay, () => {
        const t = syn.target;
        flash(t.nx[syn.node], t.ny[syn.node], 16 * scale, 0.5, 0.6, sDend);
        epsp(t, syn.node, syn.w, 0.55 + 0.4 * syn.w);
      });
    } else {
      // failure: the terminal just glints
      flash(bx, by, 12 * scale, 0.35, 0.45, sPinkSoft);
    }
  }

  function distalNode(n: Neuron, minD: number) {
    for (let t = 0; t < 30; t++) {
      const j = 1 + Math.floor(Math.random() * (n.nx.length - 1));
      if (n.nk[j] === 0 && n.nd[j] > minD) return j;
    }
    return -1;
  }

  function spontaneous() {
    if (!neurons.length) return;
    const n = neurons[Math.floor(Math.random() * neurons.length)];
    const j = distalNode(n, 30 * scale);
    if (j < 0) return;
    if (Math.random() < 0.22 && recent.length < 6) epsp(n, j, 1.15 + Math.random() * 0.4, 0.85, true);
    else epsp(n, j, 0.2 + Math.random() * 0.3, 0.4 + Math.random() * 0.15, true); // a small one: faint, but it still reaches the soma
  }

  function bgActivity() {
    if (!mids.length) return;
    const n = mids[Math.floor(Math.random() * mids.length)];
    const j = distalNode(n, 20 * scale);
    if (j < 0) return;
    const path = dendPath(n, leafOf(n, j));
    spawn({
      path,
      base: (70 + Math.random() * 30) * scale,
      phase: Math.random() * 6,
      tail: 30 * scale,
      drawFrom: 0,
      kind: 2,
      amp: 0.5,
      ampEnd: 0.8,
      width: 1.2,
      onArrive: () => {
        if (Math.random() < 0.5) flash(n.x, n.y, n.r * 6, 0.45, 1.2, sBg, 1);
      },
    });
  }

  function stimulate(x: number, y: number, budget: number) {
    const R = 64 * scale;
    const best = new Map<Neuron, [number, number]>();
    const c0 = Math.floor((x - R) / CELL);
    const c1 = Math.floor((x + R) / CELL);
    const r0 = Math.floor((y - R) / CELL);
    const r1 = Math.floor((y + R) / CELL);
    for (let cx = c0; cx <= c1; cx++) {
      for (let cy = r0; cy <= r1; cy++) {
        const a = grid.get(cx * 4096 + cy);
        if (!a) continue;
        for (const [n, j] of a) {
          const d = (n.nx[j] - x) ** 2 + (n.ny[j] - y) ** 2;
          if (d > R * R) continue;
          const b = best.get(n);
          if (!b || d < b[1]) best.set(n, [j, d]);
        }
      }
    }
    const list = [...best.entries()].sort((a, b) => a[1][1] - b[1][1]);
    let used = 0;
    for (const [n, [j]] of list) {
      if (used >= budget) break;
      if (clock - n.lastStim < 0.55 || clock < n.refr) continue;
      n.lastStim = clock;
      flash(n.nx[j], n.ny[j], 20 * scale, 0.6, 0.6, sDend);
      epsp(n, j, 1.3, 0.95, true);
      used++;
    }
  }

  // ---------- per-frame fx ----------
  function locate(p: Path, s: number) {
    const c = p.cum;
    let lo = 0;
    let hi = c.length - 1;
    while (lo < hi - 1) {
      const m = (lo + hi) >> 1;
      if (c[m] <= s) lo = m;
      else hi = m;
    }
    return lo;
  }
  const tmp = [0, 0];
  function pointAt(p: Path, s: number, k: number) {
    const k1 = Math.min(k + 1, p.cum.length - 1);
    const s0 = p.cum[k];
    const s1 = p.cum[k1];
    const t = s1 > s0 ? clamp((s - s0) / (s1 - s0), 0, 1) : 0;
    tmp[0] = p.pts[k * 2] + (p.pts[k1 * 2] - p.pts[k * 2]) * t;
    tmp[1] = p.pts[k * 2 + 1] + (p.pts[k1 * 2 + 1] - p.pts[k * 2 + 1]) * t;
  }
  function span(ctx: CanvasRenderingContext2D, p: Path, sa: number, sb: number) {
    const ka = locate(p, sa);
    const kb = locate(p, sb);
    pointAt(p, sa, ka);
    ctx.moveTo(tmp[0], tmp[1]);
    for (let k = ka + 1; k <= kb; k++) ctx.lineTo(p.pts[k * 2], p.pts[k * 2 + 1]);
    pointAt(p, sb, kb);
    ctx.lineTo(tmp[0], tmp[1]);
  }

  const off = { dx: 0, dy: 0, fx: 0, fy: 0, mx: 0, my: 0 };
  const ptr = { x: 0, y: 0 };

  function drawFx(dt: number) {
    if (!pulses.length && !flashes.length && !somaLive) {
      // nothing in flight: clear once, then leave the layer alone
      if (fxDrawn) fxCtx.clearRect(0, 0, W, H);
      fxDrawn = false;
      return;
    }
    fxDrawn = true;
    fxCtx.clearRect(0, 0, W, H);
    fxCtx.lineCap = 'round';
    fxCtx.lineJoin = 'round';
    const alive: Pulse[] = [];
    const arrivals: Pulse[] = [];
    for (const p of pulses) {
      // speed: eases up out of the start, eases down into the end, a slight wobble
      const s = Math.min(p.pos, p.path.len);
      const ramp = 0.4 + 0.6 * smooth(s / (34 * scale));
      const brake = 1 - 0.4 * smooth((s - (p.path.len - 26 * scale)) / (26 * scale));
      const v = p.base * ramp * brake * (1 + 0.08 * Math.sin(clock * 5.3 + p.phase));
      p.pos += Math.max(v, p.base * 0.35) * dt;
      if (!p.arrived && p.pos >= p.path.len) {
        p.arrived = true;
        arrivals.push(p);
      }
      if (p.pos - p.tail >= p.path.len) continue;
      alive.push(p);
    }
    pulses = alive;

    const drawPulses = (layer: 0 | 1) => {
      for (const p of pulses) {
        if ((p.kind === 2) !== (layer === 1)) continue;
        const len = p.path.len;
        const head = Math.min(p.pos, len);
        const tailS = Math.max(p.drawFrom, p.pos - p.tail);
        if (head <= tailS + 0.5) continue;
        const u = head / len;
        let a = p.amp * (1 - (1 - p.ampEnd) * u);
        if (p.arrived) a *= clamp(1 - (p.pos - len) / p.tail, 0, 1);
        const col = p.kind === 1 ? colAxon : p.kind === 0 ? colDend : colBg;
        fxCtx.strokeStyle = col;
        const N = 5;
        for (let i = 0; i < N; i++) {
          const sa = tailS + ((head - tailS) * i) / N;
          const sb = tailS + ((head - tailS) * (i + 1)) / N;
          const f = Math.pow((i + 1) / N, 1.7);
          fxCtx.beginPath();
          span(fxCtx, p.path, sa, sb);
          fxCtx.globalAlpha = a * f * (layer ? 0.18 : 0.16);
          fxCtx.lineWidth = p.width * 3.4 * scale;
          fxCtx.stroke();
          fxCtx.globalAlpha = a * f * (layer ? 0.45 : 0.9);
          fxCtx.lineWidth = p.width * (layer ? 0.7 : 0.95) * scale;
          fxCtx.stroke();
        }
        if (!p.arrived && head > p.drawFrom) {
          const k = locate(p.path, head);
          pointAt(p.path, head, k);
          const sz = (p.kind === 1 ? 20 : 16 + 6 * p.amp) * scale;
          fxCtx.globalAlpha = Math.min(1, a * (layer ? 0.5 : 0.95));
          fxCtx.drawImage(p.kind === 1 ? sPink : p.kind === 0 ? sDend : sBg, tmp[0] - sz / 2, tmp[1] - sz / 2, sz, sz);
        }
      }
    };

    const drawFlashes = (layer: 0 | 1) => {
      for (const f of flashes) {
        if (f.layer !== layer) continue;
        const t = clock - f.t0;
        const e = t < 0.06 ? t / 0.06 : Math.exp(-(t - 0.06) / (f.life * 0.4));
        const s = f.size * (0.8 + 0.4 * smooth(t / f.life));
        fxCtx.globalAlpha = f.amp * e;
        fxCtx.drawImage(f.sprite, f.x - s / 2, f.y - s / 2, s, s);
      }
    };

    // background layer activity, moved with its canvas
    fxCtx.save();
    fxCtx.translate(off.mx, off.my);
    drawPulses(1);
    drawFlashes(1);
    fxCtx.restore();

    drawPulses(0);
    drawFlashes(0);
    flashes = flashes.filter((f) => clock - f.t0 < f.life * 2.2);

    // somata: a bloom on firing (fast rise, slow decay), a faint warmth while charging
    somaLive = false;
    for (const n of neurons) {
      const t = clock - n.lastSpike;
      const e = t < 0 ? 0 : t < 0.07 ? t / 0.07 : t < 3 ? Math.exp(-(t - 0.07) / 0.42) : 0;
      const sub = clamp(n.v / threshold(n), 0, 1);
      if (e < 0.01 && sub < 0.05) continue;
      somaLive = true;
      const bloom = n.r * (5.5 + 4 * smooth(t / 0.9));
      fxCtx.globalAlpha = 0.55 * e + 0.25 * sub;
      fxCtx.drawImage(sPinkSoft, n.x - bloom / 2, n.y - bloom / 2, bloom, bloom);
      fxCtx.globalAlpha = 0.9 * e + 0.35 * sub;
      fxCtx.fillStyle = e > sub ? colAxon : colDend;
      somaPath(fxCtx, n);
      fxCtx.fill();
    }
    fxCtx.globalAlpha = 1;
    for (const p of arrivals) p.onArrive?.();
  }

  function step(dt: number) {
    const leak = Math.exp(-dt / 0.45);
    const rec = 1 - Math.exp(-dt / 2.5);
    for (const n of neurons) {
      n.v *= leak;
      for (const t of n.tips) if (t.syn) t.syn.res += (1 - t.syn.res) * rec;
    }
    while (recent.length && clock - recent[0] > 3) recent.shift();
    if (events.length) {
      const due = events.filter((e) => e.at <= clock);
      if (due.length) {
        events = events.filter((e) => e.at > clock);
        for (const e of due) e.fn();
      }
    }
  }

  function parallax(dt: number) {
    const k = 1 - Math.exp(-dt * 2.2);
    const sy = clamp(window.scrollY, 0, H);
    const tfx = -ptr.x * 16;
    const tfy = -ptr.y * 10 + sy * 0.06;
    const tmx = -ptr.x * 8;
    const tmy = -ptr.y * 5 + sy * 0.03;
    const tdx = -ptr.x * 22;
    const tdy = -ptr.y * 14 + sy * 0.085;
    const ndx = clamp(off.dx + (tdx - off.dx) * k, -P + 2, P - 2);
    const ndy = clamp(off.dy + (tdy - off.dy) * k, -P + 2, P - 2);
    if (Math.abs(ndx - off.dx) + Math.abs(ndy - off.dy) > 0.02) deepCv.style.transform = `translate3d(${ndx.toFixed(2)}px,${ndy.toFixed(2)}px,0)`;
    off.dx = ndx;
    off.dy = ndy;
    const nfx = clamp(off.fx + (tfx - off.fx) * k, -P + 2, P - 2);
    const nfy = clamp(off.fy + (tfy - off.fy) * k, -P + 2, P - 2);
    const nmx = clamp(off.mx + (tmx - off.mx) * k, -P + 2, P - 2);
    const nmy = clamp(off.my + (tmy - off.my) * k, -P + 2, P - 2);
    if (Math.abs(nfx - off.fx) + Math.abs(nfy - off.fy) > 0.02) farCv.style.transform = `translate3d(${nfx.toFixed(2)}px,${nfy.toFixed(2)}px,0)`;
    if (Math.abs(nmx - off.mx) + Math.abs(nmy - off.my) > 0.02) dofCv.style.transform = `translate3d(${nmx.toFixed(2)}px,${nmy.toFixed(2)}px,0)`;
    off.fx = nfx;
    off.fy = nfy;
    off.mx = nmx;
    off.my = nmy;
  }

  // ---------- loop ----------
  function frame(ts: number) {
    raf = 0;
    const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0.016);
    last = ts;
    clock += dt;

    if (growing) {
      let to = segCursor;
      while (to < segs.length && segs[to].t <= clock) to++;
      if (to > segCursor) {
        drawSegs(sharpCtx, segCursor, to);
        segCursor = to;
      }
      drawSpines(sharpCtx, clock);
      if (clock >= growEnd) {
        growing = false;
        drawSpines(sharpCtx, Infinity);
        root.classList.add('is-grown');
        opts.onGrown?.();
        // the culture wakes: two or three cells fire, a beat apart
        const order = [...neurons].sort(() => Math.random() - 0.5).slice(0, Math.min(3, neurons.length));
        order.forEach((n, i) => at(0.25 + i * (0.5 + Math.random() * 0.5), () => {
          const j = distalNode(n, 20 * scale);
          if (j > 0) epsp(n, j, 1.4, 0.9);
          else fire(n);
        }));
        nextSpont = clock + 2.5;
        nextBg = clock + 0.8;
      }
    }

    if (!growing) {
      if (clock > nextSpont) {
        nextSpont = clock + 0.6 + Math.random() * 1.3;
        spontaneous();
      }
      if (clock > nextBg) {
        nextBg = clock + 0.5 + Math.random() * 1.2;
        bgActivity();
      }
    }

    step(dt);
    parallax(dt);
    // the glows don't need 120 Hz: redraw the fx layer at most ~60 times a second
    fxDt += dt;
    if (ts - lastFx >= 15 || lastFx === 0) {
      drawFx(fxDt);
      fxDt = 0;
      lastFx = ts;
    }
    schedule();
  }

  function schedule() {
    if (!raf && inView && pageVisible && !reduced) raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    lastFx = 0;
    fxDt = 0;
  }

  // ---------- events ----------
  let lastMove = 0;
  function local(e: PointerEvent) {
    const r = root.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  const host = root.parentElement || root;
  host.addEventListener('pointermove', (e) => {
    const [x, y] = local(e);
    opts.onPointer?.(x, y, true);
    if (reduced) return;
    ptr.x = clamp(x / Math.max(1, W) - 0.5, -0.5, 0.5);
    ptr.y = clamp(y / Math.max(1, H) - 0.5, -0.5, 0.5);
    const now = performance.now();
    if (now - lastMove < 70) return;
    lastMove = now;
    if (!growing) stimulate(x, y, 2);
  }, { passive: true });
  host.addEventListener('pointerdown', (e) => {
    const [x, y] = local(e);
    if (!reduced && !growing) stimulate(x, y, 3);
  }, { passive: true });
  host.addEventListener('pointerleave', () => {
    opts.onPointer?.(0, 0, false);
    ptr.x = ptr.y = 0;
  });

  const io = new IntersectionObserver((es) => {
    inView = es[0].isIntersecting;
    if (inView) schedule();
    else stop();
  });
  io.observe(root);
  document.addEventListener('visibilitychange', () => {
    pageVisible = !document.hidden;
    if (pageVisible) schedule();
    else stop();
  });

  let lastW = 0;
  let lastH = 0;
  let rt = 0;
  const ro = new ResizeObserver(() => {
    const r = root.getBoundingClientRect();
    // Ignore small height changes (mobile URL bar) so the culture isn't regrown on scroll.
    if (Math.abs(r.width - lastW) < 2 && Math.abs(r.height - lastH) < 140) return;
    clearTimeout(rt);
    rt = window.setTimeout(() => {
      lastW = r.width;
      lastH = r.height;
      pulses = [];
      flashes = [];
      events = [];
      build();
      if (firstGrowth && !reduced) {
        firstGrowth = false;
        sharpCtx.clearRect(0, 0, W, H);
        segCursor = 0;
        clock = 0;
        growing = true;
        root.classList.add('is-growing');
        schedule();
      } else {
        firstGrowth = false;
        growing = false;
        drawAllStatic();
        root.classList.add('is-grown');
        opts.onGrown?.();
      }
      root.classList.add('is-ready');
    }, lastW ? 180 : 0);
  });
  ro.observe(root);

  // read-only snapshot for debugging / viewport tests (no effect on the page)
  (root as HTMLElement & { __nn?: () => unknown }).__nn = () => ({
    W,
    H,
    dpr,
    scale,
    mode: L?.mode,
    box: L?.box,
    zones: L?.zones,
    top: L?.top,
    bottom: L?.bottom,
    cells: neurons.map((n) => ({ x: Math.round(n.x), y: Math.round(n.y), r: +n.r.toFixed(1), R: Math.round(n.R), size: +n.size.toFixed(2),
      // farthest dendrite node and longest axon path, as multiples of R
      dend: +(Math.max(0, ...n.nx.map((x, j) => (n.nk[j] === 0 ? Math.hypot(x - n.x, n.ny[j] - n.y) : 0))) / n.R).toFixed(2),
      axon: +(Math.max(0, ...n.nd.map((d, j) => (n.nk[j] === 1 ? d : 0))) / n.R).toFixed(2),
      links: n.tips.filter((t) => t.syn).length,
      reach: n.tips.filter((t) => t.syn && n.nk[t.node] === 0).length,
    })),
    mids: mids.length,
    // nearest arbor-to-arbor gaps between main cells, as multiples of the smaller R
    gaps: neurons.map((n) => Math.min(...neurons.filter((m) => m !== n).map((m) => {
      let d = Infinity;
      for (let j = 1; j < n.nx.length; j += 2) for (let t = 1; t < m.nx.length; t += 2) d = Math.min(d, Math.hypot(n.nx[j] - m.nx[t], n.ny[j] - m.ny[t]));
      return +(d / Math.min(n.R, m.R)).toFixed(2);
    }))),
    // main-layer nodes that ended up inside a clear zone (should be 0)
    inZone: L ? neurons.reduce((s, n) => s + n.nx.filter((x, j) => !free(L!, x, n.ny[j], 0)).length, 0) : 0,
  });

  return {
    arrangement: arr.id,
    stimulate: (x: number, y: number) => stimulate(x, y, 3),
  };
}
