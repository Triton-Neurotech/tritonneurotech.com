// Blueprint: The Signal's continuous EEG trace, grown out of the hero's neuron culture.
// It leaves the brain silhouette at the foot of the brainstem as a plain axon, picks up
// the EEG as it goes, then runs The Signal's route: down the margins and once across
// under every chapter title, where a node lights and that chapter's specimen fires.
//
// Route (built once per layout: load, resize, font swap, ScrollTrigger refresh):
//   cover strip (left -> right, drawn on load) -> down the right margin ->
//   at every chapter it turns through a rounded corner and crosses the page once,
//   along the empty band under the chapter title, then carries on down the other
//   margin. Sides alternate, so the line is a clean boustrophedon: it only ever moves
//   down or sideways, never back up, and it only leaves the margins inside the
//   chapter bands (and the footer band, where the recording ends).
//
// Timing: every base point gets a scroll time t. In the margins t == y, so the pen
// sits at a fixed screen height (ANCHOR * viewport). A crossing has no vertical
// travel, so it is given a fixed slice of scroll (CROSS * viewport) centred on its
// band, and the margin runs either side ease into and out of that slice.
//
// On scroll we only set stroke-dashoffset on the chunk(s) at the pen tip and move
// the pen with a transform. No DOM is rebuilt while scrolling.

import { measureHero } from './layout';

type Pt = { x: number; y: number };
type Style = 'axon' | 'hero' | 'side' | 'band' | 'corner' | 'foot';
type FeatureKind = 'blink' | 'p300' | 'spindle';
interface Feature {
  at: number; // 0..1 along the primitive
  kind: FeatureKind;
  label?: string;
}
interface Prim {
  pts: Pt[];
  style: Style;
  features: Feature[];
}

const STEP = 2;
const CHUNK = 160; // points per <path> (small, so a dash change repaints only a small box)
export const ANCHOR = 0.56; // pen height, as a fraction of the viewport
const CROSS = 0.26; // scroll budget for one crossing, as a fraction of the viewport
const RELAX = 0.42; // margin distance over which the pen eases back to ANCHOR
const AMP = 0.82;
const WAKE = 110; // px of pink behind the impulse
function mulberryTwig(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
} // Blueprint: the whole waveform ~18% quieter than The Signal's

const g = (x: number, w: number) => Math.exp(-((x / w) ** 2));
const smooth = (e: number) => e * e * (3 - 2 * e);

// Deterministic value noise for the irregular part of the EEG.
const noiseTab = (() => {
  const t = new Float32Array(4096);
  let s = 1234567;
  for (let i = 0; i < t.length; i++) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    t[i] = ((s >>> 0) % 10000) / 5000 - 1;
  }
  return t;
})();
function vnoise(x: number) {
  const i = Math.floor(x);
  const f = x - i;
  const a = noiseTab[i & 4095];
  const b = noiseTab[(i + 1) & 4095];
  return a + (b - a) * (f * f * (3 - 2 * f));
}
/** A drawn axon's slow, organic wander, as a function of arc length (px), about [-1, 1]. */
function wander(s: number) {
  return 0.55 * Math.sin(s * 0.011 + 0.4) + 0.3 * Math.sin(s * 0.027 + 1.9) + 0.15 * vnoise(s / 60);
}
/** (unused) Synthetic EEG sample, kept from The Signal. */
export function eeg(s: number) {
  const burst = 0.72 + 0.85 * Math.max(0, Math.sin(s * 0.0043 + 0.6)) ** 6;
  const v =
    burst *
    (0.56 * Math.sin(s * 0.165 + 1.3) +
      0.34 * Math.sin(s * 0.37 + 0.2 + 0.6 * Math.sin(s * 0.011)) +
      0.26 * Math.sin(s * 0.061 + 2.1) +
      0.14 * Math.sin(s * 0.83 + 0.7) +
      0.32 * vnoise(s / 6.5));
  return (0.8 * v) / (1 + 0.38 * Math.abs(v)); // peaks stay within about +-1
}

class Route {
  prims: Prim[] = [];
  cur: Pt;
  /** hard timing anchors: t at the END of prim `prim` (-1 = the start point) */
  anchors: { prim: number; t: number }[] = [];
  sides: number[] = []; // indices of margin runs
  constructor(start: Pt) {
    this.cur = start;
  }
  anchor(t: number) {
    this.anchors.push({ prim: this.prims.length - 1, t });
  }
  private push(pts: Pt[], style: Style, features: Feature[] = []) {
    if (pts.length < 2) return;
    this.prims.push({ pts, style, features });
    this.cur = pts[pts.length - 1];
  }
  line(to: Pt, style: Style, features?: Feature[]) {
    const a = this.cur;
    const len = Math.hypot(to.x - a.x, to.y - a.y);
    if (len < 1) return;
    const n = Math.max(2, Math.ceil(len / STEP));
    const pts: Pt[] = [];
    for (let i = 0; i <= n; i++) pts.push({ x: a.x + ((to.x - a.x) * i) / n, y: a.y + ((to.y - a.y) * i) / n });
    if (style === 'side') this.sides.push(this.prims.length);
    this.push(pts, style, features);
  }
  /** rounded corner (quadratic, control point at the square corner) */
  corner(c: Pt, to: Pt) {
    const a = this.cur;
    const len = Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(to.x - c.x, to.y - c.y);
    const n = Math.max(6, Math.ceil(len / STEP));
    const pts: Pt[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      pts.push({ x: u * u * a.x + 2 * u * t * c.x + t * t * to.x, y: u * u * a.y + 2 * u * t * c.y + t * t * to.y });
    }
    this.push(pts, 'corner');
  }
}

export interface TraceLabel {
  L: number;
  el: SVGTextElement;
  on: boolean;
  /** an element outside the SVG that lights up with this mark (a chapter's specimen) */
  extra?: Element;
}

export class Trace {
  root: HTMLElement;
  svg: SVGSVGElement;
  gEl: SVGGElement;
  labelsG: SVGGElement;
  pen: HTMLElement;
  reduced: boolean;

  xs = new Float32Array(0);
  ys = new Float32Array(0);
  ts = new Float32Array(0);
  Ls = new Float32Array(0);
  total = 0;
  anchorPx = 0;
  chunks: { el: SVGPathElement; L0: number; len: number; last: number }[] = [];
  labels: TraceLabel[] = [];
  introL = 0; // the cover strip draws itself on load
  introEndL = 0;
  lastL = -1;
  built = false;
  spike: SVGPathElement | null = null;
  wake: SVGPathElement | null = null;

  constructor(root: HTMLElement, reduced: boolean) {
    this.root = root;
    this.svg = root.querySelector('[data-trace-svg]')!;
    this.gEl = root.querySelector('[data-trace-g]')!;
    this.labelsG = root.querySelector('[data-trace-labels]')!;
    this.pen = root.querySelector('[data-pen]')!;
    this.reduced = reduced;
  }

  build() {
    this.root.style.height = '0px'; // don't let the old overlay inflate the measurement
    const W = document.documentElement.clientWidth;
    const H = document.documentElement.scrollHeight;
    const vh = window.innerHeight;
    const sy = window.scrollY;
    const mobile = W < 760;
    const docRect = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top + sy, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + sy + r.height / 2, b: r.bottom + sy, r: r.right };
    };
    const m = parseFloat(getComputedStyle(document.querySelector('.sg-wrap')!).paddingLeft) || 20;
    const xL = m * 0.5;
    const xR = W - m * 0.5;
    const rad = Math.min(m * 0.5, 34); // corner radius
    const A = vh * ANCHOR;
    this.anchorPx = A;
    const D = vh * CROSS;
    const R = vh * RELAX;
    // amplitudes: the margin runs fill most of the margin without touching the text
    const sideA = AMP * Math.max(5, Math.min(m * 0.34, 22));

    const hero = document.querySelector<HTMLElement>('[data-culture]');
    const cover = document.querySelector<HTMLElement>('[data-tr="cover"]');
    const heads = [...document.querySelectorAll<HTMLElement>('[data-tr="ch"]')];
    const foot = document.querySelector('[data-tr-foot]');
    if ((!hero && !cover) || !foot) return;

    let route: Route;
    let heroA: number;
    if (hero && !cover) {
      // HOME (legacy: out of an outlet cell): from the outlet cell in the hero's culture, out of the plate and into the
      // right margin. The first stretch is a plain axon; the EEG swells in along it.
      const hr = docRect(hero);
      const lay = measureHero((hero.parentElement as HTMLElement) || hero);
      let so = { x: hr.x + lay.outlet.x, y: hr.y + lay.outlet.y };
      if (lay.mode === 'none') so = { x: xR - rad * 3, y: hr.b - 60 };
      route = new Route(so);
      route.anchor(A + 1);
      if (lay.mode === 'top') {
        const gy = hr.y + lay.box.y + lay.box.h + 16;
        heroA = Math.min(7, AMP * 12);
        route.line({ x: so.x, y: gy - Math.min(rad, 9) }, 'axon');
        route.corner({ x: so.x, y: gy }, { x: so.x + Math.min(rad, 9), y: gy });
        route.line({ x: xR - rad, y: gy }, 'hero');
      } else {
        const yb = Math.max(so.y + 46, hr.b - Math.min(64, hr.h * 0.07));
        heroA = AMP * Math.min(mobile ? 16 : 26, (hr.b - yb) * 0.5 + 10);
        route.line({ x: so.x, y: yb - rad }, 'axon');
        route.corner({ x: so.x, y: yb }, { x: so.x + rad, y: yb });
        route.line({ x: xR - rad, y: yb }, 'hero', xR - so.x > 360 ? [{ at: 0.55, kind: 'spindle' }] : []);
      }
    } else if (hero && cover) {
      // HOME: the rule under the club's name is where the recording starts. It runs flat
      // along that underline, steps past the end of the copy, drops to the band at the foot
      // of the hero (the EEG swelling in on the way down) and crosses to the right margin.
      const rule = document.querySelector<HTMLElement>('.hero .h1-rule');
      const copy = document.querySelector<HTMLElement>('.hero [data-avoid]');
      const band = docRect(cover.querySelector('[data-tr-rule]') ?? cover);
      const yb = band.cy;
      heroA = AMP * Math.max(8, Math.min(band.h * 0.42, mobile ? 18 : 30));
      if (rule && copy) {
        const r = docRect(rule);
        const c = docRect(copy);
        const ry = r.cy;
        const rr = Math.min(rad, 22);
        const xd = Math.min(xR - rr * 4, Math.max(r.r + 48, c.r + (mobile ? 0 : 36)));
        route = new Route({ x: r.x, y: ry });
        route.anchor(A + 1);
        route.line({ x: r.r, y: ry }, 'corner'); // the underline itself, flat
        if (mobile || xd >= xR - rr * 4) {
          // no room beside the copy: run the underline straight on into the margin
          route.line({ x: xR - rad, y: ry }, 'axon');
        } else {
          route.line({ x: xd - rr, y: ry }, 'axon');
          route.corner({ x: xd, y: ry }, { x: xd, y: ry + rr });
          route.line({ x: xd, y: yb - rr }, 'axon');
          route.corner({ x: xd, y: yb }, { x: xd + rr, y: yb });
          route.line({ x: xR - rad, y: yb }, 'hero', xR - xd > 520 ? [{ at: 0.5, kind: 'spindle' }] : []);
        }
      } else {
        route = new Route({ x: m, y: yb });
        route.anchor(A + 1);
        route.line({ x: xR - rad, y: yb }, 'hero');
      }
    } else {
      // INNER PAGES: the recording starts under the page number (a small electrode dot
      // marks it), runs once across the band under the page title and turns into the margin.
      const band = docRect(cover!.querySelector('[data-tr-rule]') ?? cover!);
      const y = band.cy;
      route = new Route({ x: m, y });
      route.anchor(A + 1);
      heroA = AMP * Math.max(8, Math.min(band.h * 0.42, mobile ? 18 : 30));
      route.line({ x: xR - rad, y }, 'hero', W > 900 ? [{ at: 0.36, kind: 'spindle' }, { at: 0.76, kind: 'spindle' }] : []);
    }
    route.corner({ x: xR, y: route.cur.y }, { x: xR, y: route.cur.y + rad });
    const introEndIdx = route.prims.length;
    route.anchor(A + 3);

    // SECTIONS: the line stays in the right margin all the way down; it never crosses the
    // content again. A node of Ranvier lights beside each section title as the pen passes.
    const onRight = true;
    const nodes: (Pt & { head: Element })[] = [];
    const bands: { prim: number; y: number; h: number; titleR: number }[] = [];
    heads.forEach((head) => {
      const r = docRect(head.querySelector('[data-tr-rule]') ?? head);
      if (r.cy > route.cur.y + rad) nodes.push({ x: xR, y: r.cy, head });
    });

    // FOOTER: across the band at the top of the footer, and the recording ends.
    const f = docRect(foot);
    const fy = f.cy;
    const xs = onRight ? xR : xL;
    const dir = onRight ? -1 : 1;
    route.line({ x: xs, y: Math.max(route.cur.y + 1, fy - rad) }, 'side');
    route.corner({ x: xs, y: fy }, { x: xs + dir * rad, y: fy });
    route.anchor(fy - D / 2);
    route.line({ x: onRight ? m : W - m, y: fy }, 'foot', [{ at: 0.5, kind: 'spindle' }]);
    route.anchor(fy + D / 2);

    // ---- flatten base points, per-point style/amp, timing anchors ----
    const prims = route.prims;
    const primEnd: number[] = []; // global index of each prim's last point
    const base: Pt[] = [];
    const bs: number[] = []; // base arc length
    const owner: number[] = [];
    const local: number[] = []; // arc length within the prim
    prims.forEach((p, pi) => {
      let ll = 0;
      for (let i = pi > 0 ? 1 : 0; i < p.pts.length; i++) {
        const q = p.pts[i];
        if (i > 0) ll += Math.hypot(q.x - p.pts[i - 1].x, q.y - p.pts[i - 1].y);
        const prev = base[base.length - 1];
        bs.push(prev ? bs[bs.length - 1] + Math.hypot(q.x - prev.x, q.y - prev.y) : 0);
        base.push(q);
        owner.push(pi);
        local.push(ll);
      }
      primEnd.push(base.length - 1);
    });
    const N = base.length;

    // hard anchors
    type Anc = { i: number; t: number; hard: boolean };
    let anc: Anc[] = route.anchors.map((a) => ({ i: a.prim < 0 ? 0 : primEnd[a.prim], t: a.t, hard: true }));
    // soft anchors: in the middle of every margin run the pen sits exactly at ANCHOR (t = y)
    for (const pi of route.sides) {
      const i0 = pi > 0 ? primEnd[pi - 1] : 0;
      const i1 = primEnd[pi];
      const y0 = base[i0].y;
      const y1 = base[i1].y;
      const len = y1 - y0;
      if (len <= 2) continue;
      const r = Math.min(R, len / 2);
      const want = r < len / 2 ? [y0 + r, y1 - r] : [y0 + len / 2];
      for (const yy of want) {
        const k = i0 + Math.round(((yy - y0) / len) * (i1 - i0));
        anc.push({ i: k, t: base[k].y, hard: false });
      }
    }
    anc.sort((a, b) => a.i - b.i || (a.hard ? -1 : 1));
    // drop soft anchors that would make time run backwards or stall
    const ok = (a: Anc, b: Anc) => b.t - a.t >= 0.3 * (bs[b.i] - bs[a.i]) && b.t > a.t;
    for (let pass = 0; pass < 3; pass++) {
      anc = anc.filter((a, k) => {
        if (a.hard) return true;
        const prev = anc[k - 1];
        const next = anc[k + 1];
        return (!prev || ok(prev, a)) && (!next || ok(a, next));
      });
    }
    // the end of the page must be reachable: compress the last stretch if it isn't
    const tMax = Math.max(1, H - vh) + A;
    const tLast = anc[anc.length - 1].t;
    if (tLast > tMax) {
      const k = Math.max(anc[0].t + 1, tMax - vh * 1.2);
      for (const a of anc) if (a.t > k) a.t = k + ((a.t - k) * (tMax - k)) / (tLast - k);
    }
    const tArr = new Float32Array(N);
    {
      let k = 0;
      for (let i = 0; i < N; i++) {
        while (k < anc.length - 1 && anc[k + 1].i <= i) k++;
        const a = anc[k];
        const b = anc[Math.min(anc.length - 1, k + 1)];
        if (i <= anc[0].i) tArr[i] = anc[0].t;
        else if (b === a || b.i === a.i) tArr[i] = a.t;
        else tArr[i] = a.t + ((b.t - a.t) * (bs[i] - bs[a.i])) / (bs[b.i] - bs[a.i] || 1);
      }
    }

    // ---- offsets along the normal ----
    const bandH = bands[0]?.h ?? 60;
    const bandA = AMP * Math.min(bandH * 0.36, mobile ? 20 : 28);
    const footA = AMP * Math.min(f.h * 0.26, mobile ? 18 : 28);
    const ampOf = (st: Style) =>
      st === 'hero' ? heroA : st === 'band' ? bandA : st === 'foot' ? footA : st === 'side' ? sideA : 0;
    const blinkH = AMP * Math.min(bandH * 0.5, mobile ? 26 : 40);
    const labelW = (t: string) => t.length * 7.9 + 24;

    const pts: Pt[] = new Array(N);
    const featLabels: { i: number; x: number; y: number; text: string; anchorEnd: boolean }[] = [];
    // precompute per-prim feature positions (and quiet zones for labels)
    const primFeat = prims.map((p, pi) => {
      const plen = local[primEnd[pi]] || 1;
      return p.features.map((ft) => {
        const at = ft.at * plen;
        const q0 = ft.kind === 'blink' ? 128 : 64;
        const q1 = q0 + (ft.label && !mobile ? labelW(ft.label) : 0);
        return { ft, at, q0, q1 };
      });
    });
    let sGlob = 0;
    for (let i = 0; i < N; i++) {
      const pi = owner[i];
      const p = prims[pi];
      const a = base[Math.max(0, i - 1)];
      const b = base[Math.min(N - 1, i + 1)];
      let tx = b.x - a.x;
      let ty = b.y - a.y;
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      // normal; positive offsets point up (or right, on vertical runs)
      let nx = -ty;
      let ny = tx;
      if (ny > 0.01 || (Math.abs(ny) <= 0.01 && nx < 0)) {
        nx = -nx;
        ny = -ny;
      }
      const ls = local[i];
      const plen = local[primEnd[pi]] || 1;
      const edge = p.style === 'axon' || p.style === 'hero' ? 1 : Math.min(1, ls / 40, (plen - ls) / 40);
      let env = smooth(Math.max(0, edge));
      sGlob = bs[i];
      let amp = ampOf(p.style);
      // the axon out of the brainstem: quiet at the cell, the EEG swelling in as it leaves
      if (p.style === 'axon') amp = heroA * 0.55 * smooth(Math.max(0, Math.min(1, (ls / plen - 0.25) / 0.75)));
      if (p.style === 'hero' && pi <= 8) amp *= 0.55 + 0.45 * smooth(Math.min(1, ls / 160));
      let o = 0;
      let quiet = 1;
      for (const { ft, at, q0, q1 } of primFeat[pi]) {
        const d = ls - at;
        if (q1 > q0) quiet = Math.min(quiet, 1 - 0.82 * smooth(Math.max(0, Math.min(1, Math.min((d - q0 + 30) / 30, (q1 - d) / 30)))));
        if (ft.kind === 'blink') {
          // two eye blinks: big slow positive deflections with a small undershoot
          o += blinkH * (g(d, 16) + 0.9 * g(d - 74, 16)) - blinkH * 0.18 * (g(d - 32, 18) + g(d - 104, 18));
          env *= 1 - 0.7 * g(d - 37, 70);
        } else if (ft.kind === 'p300') {
          o += -bandA * 0.6 * g(d + 30, 9) + AMP * Math.min(bandH * 0.56, mobile ? 26 : 44) * g(d - 30, 30);
          env *= 1 - 0.75 * g(d, 60);
        } else if (ft.kind === 'spindle') {
          o += amp * 0.85 * g(d, 70) * Math.sin(d * 0.55);
        }
      }
      o += amp * eeg(sGlob) * env * quiet;
      pts[i] = { x: base[i].x + nx * o, y: base[i].y + ny * o };
    }
    // label positions (desktop only; hidden on phones by CSS anyway)
    prims.forEach((p, pi) => {
      primFeat[pi].forEach(({ ft, at, q0 }) => {
        if (!ft.label) return;
        const i0 = pi > 0 ? primEnd[pi - 1] : 0;
        let k = i0;
        while (k < primEnd[pi] && local[k] < at + q0) k++;
        const goingLeft = base[primEnd[pi]].x < base[i0].x;
        let kf = i0;
        while (kf < primEnd[pi] && local[kf] < at) kf++;
        // above the line, unless that would run into the chapter title; then just below it
        const titleR = bands.find((b) => b.prim === pi)?.titleR ?? 0;
        const x = base[k].x;
        const left = goingLeft ? x - labelW(ft.label) : x;
        const y = left < titleR + 16 ? base[k].y + 22 : base[k].y - 12;
        featLabels.push({ i: kf, x, y, text: ft.label, anchorEnd: goingLeft });
      });
    });

    this.xs = new Float32Array(N);
    this.ys = new Float32Array(N);
    this.ts = new Float32Array(N);
    this.Ls = new Float32Array(N);
    let L = 0;
    let tm = -Infinity;
    for (let i = 0; i < N; i++) {
      this.xs[i] = pts[i].x;
      this.ys[i] = pts[i].y;
      if (i > 0) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      this.Ls[i] = L;
      tm = Math.max(tm, tArr[i]);
      this.ts[i] = tm;
    }
    this.total = L;
    this.introEndL = this.Ls[primEnd[introEndIdx - 1]] ?? 0;

    // ---- render chunks ----
    this.root.style.height = H + 'px';
    this.svg.setAttribute('width', String(W));
    this.svg.setAttribute('height', String(H));
    this.gEl.textContent = '';
    this.chunks = [];
    const NS = 'http://www.w3.org/2000/svg';
    for (let start = 0; start < N - 1; start += CHUNK) {
      const end = Math.min(N - 1, start + CHUNK);
      let d = `M${this.xs[start].toFixed(1)} ${this.ys[start].toFixed(1)}`;
      for (let i = start + 1; i <= end; i++) d += `L${this.xs[i].toFixed(1)} ${this.ys[i].toFixed(1)}`;
      const el = document.createElementNS(NS, 'path');
      el.setAttribute('d', d);
      const len = this.Ls[end] - this.Ls[start];
      el.style.strokeDasharray = `${len + 2} ${len + 4}`;
      el.style.strokeDashoffset = this.reduced ? '0' : String(len + 2);
      this.gEl.appendChild(el);
      this.chunks.push({ el, L0: this.Ls[start], len, last: this.reduced ? len : -1 });
    }

    // ---- the stain: the blink and the P300 are re-inked in pink, like a neuron firing ----
    prims.forEach((p, pi) => {
      primFeat[pi].forEach(({ ft, at }) => {
        if (ft.kind === 'spindle') return;
        const [d0, d1] = ft.kind === 'blink' ? [-36, 136] : [-52, 84];
        const i0 = pi > 0 ? primEnd[pi - 1] : 0;
        let a = i0;
        while (a < primEnd[pi] && local[a] < at + d0) a++;
        let z = a;
        while (z < primEnd[pi] && local[z] < at + d1) z++;
        if (z - a < 2) return;
        let d = `M${this.xs[a].toFixed(1)} ${this.ys[a].toFixed(1)}`;
        for (let i = a + 1; i <= z; i++) d += `L${this.xs[i].toFixed(1)} ${this.ys[i].toFixed(1)}`;
        const el = document.createElementNS(NS, 'path');
        el.setAttribute('d', d);
        el.setAttribute('class', 'hot');
        const len = this.Ls[z] - this.Ls[a];
        el.style.strokeDasharray = `${len + 2} ${len + 4}`;
        el.style.strokeDashoffset = this.reduced ? '0' : String(len + 2);
        this.gEl.appendChild(el);
        this.chunks.push({ el, L0: this.Ls[a], len, last: this.reduced ? len : -1 });
      });
    });

    // ---- the action potential: when the outlet cell fires, a pink spike runs out along its axon ----
    {
      const iEnd = primEnd[introEndIdx - 1] ?? 0;
      let d = `M${this.xs[0].toFixed(1)} ${this.ys[0].toFixed(1)}`;
      for (let i = 1; i <= iEnd; i++) d += `L${this.xs[i].toFixed(1)} ${this.ys[i].toFixed(1)}`;
      const el = document.createElementNS(NS, 'path');
      el.setAttribute('d', d);
      el.setAttribute('class', 'spike');
      const len = this.Ls[iEnd];
      el.style.setProperty('--len', String(len));
      el.style.strokeDasharray = `56 ${len + 120}`;
      el.style.strokeDashoffset = '56';
      this.gEl.appendChild(el);
      this.spike = el;
    }

    // ---- labels ----
    this.labelsG.textContent = '';
    this.labels = [];
    for (const fl of featLabels) {
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('x', fl.x.toFixed(1));
      t.setAttribute('y', fl.y.toFixed(1));
      if (fl.anchorEnd) t.setAttribute('text-anchor', 'end');
      t.textContent = fl.text;
      this.labelsG.appendChild(t);
      this.labels.push({ L: this.Ls[fl.i], el: t, on: false });
    }
    // start and end marks
    const dot = (x: number, y: number, r: number) => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', x.toFixed(1));
      c.setAttribute('cy', y.toFixed(1));
      c.setAttribute('r', String(r));
      c.setAttribute('class', 'tl-dot');
      this.labelsG.appendChild(c);
      return c;
    };

    // the electrode the recording starts from
    {
      const sd = dot(this.xs[0], this.ys[0], mobile ? 3.4 : 4.2);
      sd.setAttribute('class', 'tl-start');
    }
    const endDot = dot(this.xs[N - 1], this.ys[N - 1], 4);
    endDot.classList.add('tl-end');
    // nodes at each chapter: light up as the impulse passes
    for (const nd of nodes) {
      let best = 0;
      let bd = Infinity;
      for (let i = 0; i < N; i += 2) {
        const d = (this.xs[i] - nd.x) ** 2 + (this.ys[i] - nd.y) ** 2;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      const c = dot(this.xs[best], this.ys[best], mobile ? 3 : 3.6);
      c.setAttribute('class', 'tl-node');
      this.labels.push({ L: this.Ls[best], el: c as unknown as SVGTextElement, on: false, extra: nd.head });
    }
    // the end of the recording
    {
      const endT = document.createElementNS(NS, 'text');
      const endLeft = this.xs[N - 1] < W / 2;
      endT.setAttribute('x', String(this.xs[N - 1]));
      endT.setAttribute('y', String(fy - footA - 18));
      if (!endLeft) endT.setAttribute('text-anchor', 'end');
      endT.textContent = 'End of recording';
      this.labelsG.appendChild(endT);
      this.labels.push({ L: this.total - 1, el: endT, on: false });
    }
    this.labels.push({ L: this.total - 1, el: endDot as unknown as SVGTextElement, on: false });

    // the wake behind the impulse: a short path, re-cut to the last WAKE px on every render
    // (a dash slid along one page-long path would repaint the whole page-tall SVG each frame)
    {
      const el = document.createElementNS(NS, 'path');
      el.setAttribute('class', 'wake');
      this.gEl.appendChild(el);
      this.wake = el;
    }

    this.built = true;
    this.lastL = -1;
    if (this.reduced) {
      this.labels.forEach((l) => {
        l.el.classList.add('on');
        l.extra?.classList.add('lit');
      });
    }
  }

  /** The outlet cell fired: send a spike along the part of its axon that is drawn. */
  fire() {
    const el = this.spike;
    if (!el || this.reduced || Math.max(this.lastL, this.introL) < this.introEndL - 1) return;
    el.classList.remove('go');
    void el.getBoundingClientRect();
    el.classList.add('go');
  }

  /** index of the last point at or before arc length L */
  indexAt(L: number) {
    const Ls = this.Ls;
    let lo = 0;
    let hi = Ls.length - 1;
    if (hi < 1) return 0;
    if (L >= Ls[hi]) return hi - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (Ls[mid] <= L) lo = mid;
      else hi = mid;
    }
    return lo;
  }

  /** Arc length drawn for the current scroll position. */
  lengthFor(scrollY: number) {
    const vh = window.innerHeight;
    const max = Math.max(1, document.documentElement.scrollHeight - vh);
    if (scrollY >= max - 1) return this.total;
    const tip = scrollY + this.anchorPx;
    const ts = this.ts;
    const N = ts.length;
    if (!N) return 0;
    if (tip <= ts[0]) return 0;
    if (tip >= ts[N - 1]) return this.total;
    let lo = 0;
    let hi = N - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (ts[mid] <= tip) lo = mid;
      else hi = mid;
    }
    const span = ts[hi] - ts[lo] || 1;
    const f = (tip - ts[lo]) / span;
    return this.Ls[lo] + (this.Ls[hi] - this.Ls[lo]) * f;
  }

  /** x of the pen after `L` px of arc (used to sync the hero highlighter with the intro). */
  xAt(L: number) {
    const Ls = this.Ls;
    const N = Ls.length;
    if (!N) return 0;
    if (L <= 0) return this.xs[0];
    if (L >= Ls[N - 1]) return this.xs[N - 1];
    let lo = 0;
    let hi = N - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (Ls[mid] <= L) lo = mid;
      else hi = mid;
    }
    const f = (L - Ls[lo]) / (Ls[hi] - Ls[lo] || 1);
    return this.xs[lo] + (this.xs[hi] - this.xs[lo]) * f;
  }

  render(scrollY: number) {
    if (!this.built || this.reduced) return;
    const L = Math.max(this.lengthFor(scrollY), this.introL);
    if (Math.abs(L - this.lastL) < 0.25) return;
    this.lastL = L;
    for (const c of this.chunks) {
      const drawn = Math.min(c.len, Math.max(0, L - c.L0));
      if (drawn === c.last) continue;
      c.last = drawn;
      c.el.style.strokeDashoffset = String(c.len + 2 - drawn);
    }
    for (const lb of this.labels) {
      const on = L >= lb.L;
      if (on !== lb.on) {
        lb.on = on;
        lb.el.classList.toggle('on', on);
        lb.extra?.classList.toggle('lit', on);
      }
    }
    // pen at the tip
    const Ls = this.Ls;
    const N = Ls.length;
    const lo = this.indexAt(L);
    const hi = Math.min(N - 1, lo + 1);
    const f = (L - Ls[lo]) / (Ls[hi] - Ls[lo] || 1);
    const x = this.xs[lo] + (this.xs[hi] - this.xs[lo]) * f;
    const y = this.ys[lo] + (this.ys[hi] - this.ys[lo]) * f;
    if (this.wake) {
      const L0 = L - WAKE;
      if (L <= 1 || L0 >= this.total) this.wake.setAttribute('d', '');
      else {
        const a = this.indexAt(Math.max(0, L0));
        const b = Math.min(N - 1, a + 1);
        const fa = (Math.max(0, L0) - Ls[a]) / (Ls[b] - Ls[a] || 1);
        let d = `M${(this.xs[a] + (this.xs[b] - this.xs[a]) * fa).toFixed(1)} ${(this.ys[a] + (this.ys[b] - this.ys[a]) * fa).toFixed(1)}`;
        for (let i = a + 1; i <= lo; i++) d += `L${this.xs[i].toFixed(1)} ${this.ys[i].toFixed(1)}`;
        d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
        this.wake.setAttribute('d', d);
      }
    }
    if (L <= 1 || L >= this.total - 1) {
      this.pen.classList.remove('on');
      return;
    }
    this.pen.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    this.pen.classList.add('on');
  }
}
