// Build-time generator for the static dendritic arbors drawn around each project "soma".
// Runs in Astro frontmatter, so it ships as plain SVG with zero client JS.

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Arbor {
  branches: { d: string; w: number; depth: number }[];
  spines: string;
  boutons: { x: number; y: number }[];
  soma: string;
  nucleus: { cx: number; cy: number; rx: number; ry: number; rot: number };
}

const f = (n: number) => n.toFixed(1);

export function arbor(seed: number, size = 260): Arbor {
  const rnd = mulberry32(seed * 9973 + 17);
  const cx = size / 2;
  const cy = size / 2;
  const STEP = 5;
  const R = 14;
  const branches: Arbor['branches'] = [];
  const boutons: Arbor['boutons'] = [];
  let spines = '';

  type B = { x: number; y: number; a: number; len: number; w: number; depth: number };
  const stack: B[] = [];
  const nPrim = 5 + Math.floor(rnd() * 3);
  const off = rnd() * Math.PI * 2;
  for (let i = 0; i < nPrim; i++) {
    const a = off + (i / nPrim) * Math.PI * 2 + (rnd() - 0.5) * 0.6;
    stack.push({
      x: cx + Math.cos(a) * R * 0.85,
      y: cy + Math.sin(a) * R * 0.85,
      a,
      len: 50 + rnd() * 55,
      w: 2.6,
      depth: 0,
    });
  }

  while (stack.length) {
    const b = stack.pop()!;
    let { x, y, a, w } = b;
    const h = b.a;
    let rem = b.len;
    let d = `M${f(x)} ${f(y)}`;
    while (rem > 0) {
      a += (rnd() - 0.5) * 0.55 + (h - a) * 0.1;
      x += Math.cos(a) * STEP;
      y += Math.sin(a) * STEP;
      d += `L${f(x)} ${f(y)}`;
      rem -= STEP;
      w = Math.max(0.6, w * 0.96);
      if (b.depth < 3 && rem > 14 && rnd() < (b.depth === 0 ? 0.13 : 0.09)) {
        const side = rnd() < 0.5 ? -1 : 1;
        stack.push({ x, y, a: a + side * (0.4 + rnd() * 0.5), len: rem * (0.5 + rnd() * 0.45), w: w * 0.75, depth: b.depth + 1 });
        a -= side * 0.15;
      }
      if (b.depth >= 1 && rnd() < 0.3) {
        const side = rnd() < 0.5 ? -1 : 1;
        const sa = a + side * (1.2 + rnd() * 0.5);
        const sl = 2 + rnd() * 2.5;
        spines += `M${f(x)} ${f(y)}l${f(Math.cos(sa) * sl)} ${f(Math.sin(sa) * sl)}`;
      }
    }
    branches.push({ d, w: +b.w.toFixed(2), depth: b.depth });
  }

  // Axon: one long, thin, even process that leaves the frame (it connects to the next cell).
  {
    // Head up / sideways so the axon never crosses the caption under the cell.
    let a = (rnd() < 0.5 ? Math.PI : 0) + (rnd() - 0.5) * 0.9;
    let x = cx + Math.cos(a) * R;
    let y = cy + Math.sin(a) * R;
    let d = `M${f(x)} ${f(y)}`;
    const h = a;
    for (let i = 0; i < 21; i++) {
      a += (rnd() - 0.5) * 0.3 + (h - a) * 0.05;
      x += Math.cos(a) * STEP;
      y += Math.sin(a) * STEP;
      d += `L${f(x)} ${f(y)}`;
    }
    branches.push({ d, w: 0.9, depth: -1 });
    boutons.push({ x, y });
  }

  // Soma: a lumpy closed blob, smoothed with quadratic curves through midpoints.
  const pts: [number, number][] = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = R * (0.82 + rnd() * 0.36);
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  const mid = (i: number) => {
    const p = pts[i % n];
    const q = pts[(i + 1) % n];
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  };
  let soma = `M${f(mid(0)[0])} ${f(mid(0)[1])}`;
  for (let i = 1; i <= n; i++) {
    const p = pts[i % n];
    const m = mid(i);
    soma += `Q${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}`;
  }
  soma += 'Z';

  return {
    branches,
    spines,
    boutons,
    soma,
    nucleus: { cx: cx + (rnd() - 0.5) * 3, cy: cy + (rnd() - 0.5) * 3, rx: R * 0.48, ry: R * 0.38, rot: rnd() * 180 },
  };
}
