// Draw-on animations for TntMark (Web Animations API, no library). play() returns the total ms.
import type { LogoAnimation } from './config';

const IO = 'cubic-bezier(.65,0,.35,1)';
const OUT = 'cubic-bezier(.22,1,.36,1)';
type Geo = SVGGeometryElement;

function draw(el: Element, delay: number, duration: number, easing = IO, from = 1) {
  el.animate(
    [
      { strokeDasharray: '1 1', strokeDashoffset: from, opacity: 0 },
      { strokeDasharray: '1 1', opacity: 1, offset: 0.12 },
      { strokeDasharray: '1 1', strokeDashoffset: 0, opacity: 1 },
    ],
    { delay, duration, easing, fill: 'both' },
  );
}
function pop(el: Element, delay: number, duration = 320) {
  el.animate(
    [
      { transform: 'scale(0)', opacity: 0 },
      { transform: 'scale(1.25)', opacity: 1, offset: 0.6 },
      { transform: 'scale(1)', opacity: 1 },
    ],
    { delay, duration, easing: OUT, fill: 'both' },
  );
}
function tint(el: Element, from: string, to: string, delay: number, duration: number) {
  el.animate([{ stroke: from }, { stroke: to }], { delay, duration, easing: IO, fill: 'both' });
}

export function reset(svg: SVGSVGElement) {
  svg.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  svg.querySelector('.lm-ghost')?.remove();
  svg.querySelector('.lm-dot')?.remove();
}

export function play(svg: SVGSVGElement, id: LogoAnimation | string = 'build'): number {
  reset(svg);
  const $ = (s: string) => Array.from(svg.querySelectorAll(s));
  const outline = $('.outline path');
  const circuits = $('.circuits path');
  const stem = $('.stem path');
  const letters = $('.letters path');
  const lnodes = $('.node-letter, .node-soma');
  const cnodes = $('.node-circuit');
  const snode = $('.node-stem');
  const cs = getComputedStyle(svg);
  const frame = cs.getPropertyValue('--lm-outline').trim() || '#1b416c';
  const ink = cs.getPropertyValue('--lm-letter').trim() || frame;
  const lnodeInk = lnodes[0] ? getComputedStyle(lnodes[0]).stroke : ink;
  // badge / filled silhouette: settle in first
  $('.lm-badge, .lm-fill').forEach((el) =>
    el.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'scale(1)' }], {
      duration: id === 'quick' ? 300 : 520, easing: OUT, fill: 'both',
    }),
  );

  switch (id) {
    case 'pulse': {
      // a faint print of the mark, then a signal climbs the stem and lights everything it reaches
      const ghost = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      ghost.setAttribute('class', 'lm-ghost');
      $(':scope > g:not(.lm-inset)').forEach((g) => ghost.appendChild(g.cloneNode(true)));
      ghost.querySelectorAll('[clip-path]').forEach((g) => g.remove());
      svg.prepend(ghost);
      ghost.animate([{ opacity: 0 }, { opacity: 0.13 }], { duration: 200, fill: 'both' });
      pop(snode[0], 60, 280);
      stem.forEach((p) => draw(p, 160, 420, 'cubic-bezier(.5,0,.75,0)', -1));
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('class', 'lm-dot');
      dot.setAttribute('r', '30');
      dot.setAttribute('fill', '#ff48b0');
      svg.appendChild(dot);
      const sp = stem[0] as Geo;
      const len = sp.getTotalLength();
      const t0 = performance.now() + 160;
      const tick = (now: number) => {
        const k = Math.min(1, Math.max(0, (now - t0) / 420));
        const e = k * k * k; // matches the ease-in of the stem
        const pt = sp.getPointAtLength(len * (1 - e));
        dot.setAttribute('cx', String(pt.x));
        dot.setAttribute('cy', String(pt.y));
        if (k < 1 && dot.isConnected) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      dot.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(2.2)' }], {
        delay: 560, duration: 380, easing: OUT, fill: 'both',
      });
      dot.style.transformBox = 'fill-box';
      dot.style.transformOrigin = 'center';
      outline.forEach((p) => draw(p, 560, 620, OUT));
      circuits.forEach((p, i) => draw(p, 640 + i * 40, 360, OUT));
      cnodes.forEach((n, i) => pop(n, 860 + i * 60));
      letters.forEach((p, i) => draw(p, 880 + i * 110, 380, OUT));
      lnodes.forEach((n, i) => pop(n, 1020 + i * 60));
      return 1640;
    }
    case 'letters': {
      // T, N, T write themselves, then the brain closes around them
      letters.forEach((p, i) => draw(p, i * 140, 460));
      lnodes.forEach((n, i) => pop(n, 260 + i * 90));
      outline.forEach((p) => draw(p, 700, 640));
      stem.forEach((p) => draw(p, 860, 420));
      circuits.forEach((p, i) => draw(p, 980 + i * 50, 340));
      [...cnodes, ...snode].forEach((n, i) => pop(n, 1200 + i * 70));
      return 1620;
    }
    case 'constellation': {
      // the rings appear like a star map, then the traces connect them
      const all = [...lnodes, ...cnodes, ...snode].sort(
        (a, b) => +(a.getAttribute('cx') ?? 0) - +(b.getAttribute('cx') ?? 0),
      );
      all.forEach((n, i) => pop(n, i * 70, 380));
      [...outline, ...circuits, ...stem].forEach((p) => draw(p, 520, 640));
      letters.forEach((p) => {
        draw(p, 520, 640);
        tint(p, frame, ink, 1080, 360);
      });
      lnodes.forEach((n) => tint(n, frame, lnodeInk, 1080, 360));
      return 1460;
    }
    case 'quick': {
      svg.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }], {
        duration: 420, easing: OUT, fill: 'both',
      });
      letters.forEach((p) => {
        draw(p, 90, 420, OUT);
        tint(p, frame, ink, 260, 340);
      });
      return 620;
    }
    default: {
      // build: outline draws from the top, stem drops, circuits grow, rings pop, letters light up
      outline.forEach((p) => draw(p, 0, 680));
      stem.forEach((p) => draw(p, 360, 460));
      circuits.forEach((p, i) => draw(p, 480 + i * 55, 380));
      [...cnodes, ...snode].forEach((n, i) => pop(n, 760 + i * 60));
      letters.forEach((p, i) => {
        draw(p, 860 + i * 90, 420);
        tint(p, frame, ink, 1230, 380);
      });
      lnodes.forEach((n, i) => {
        pop(n, 1000 + i * 60);
        tint(n, frame, lnodeInk, 1230, 380);
      });
      return 1660;
    }
  }
}
