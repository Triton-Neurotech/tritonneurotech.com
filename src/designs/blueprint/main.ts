import Lenis from 'lenis';
import { gsap } from 'gsap';
import { Trace } from './trace';
import { createNetwork } from './network';
import { measureHero } from './layout';


const root = document.documentElement;
root.classList.add('js');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends Element = HTMLElement>(s: string, c: ParentNode = document) => c.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, c: ParentNode = document) => [...c.querySelectorAll<T>(s)];

/* ---------- split text (own splitter, CSS transitions) ---------- */
function splitWords(el: HTMLElement) {
  let i = 0;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) {
    const frag = document.createDocumentFragment();
    for (const part of (node.textContent ?? '').split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        frag.appendChild(document.createTextNode(' '));
        continue;
      }
      const w = document.createElement('span');
      w.className = 'w';
      const wi = document.createElement('span');
      wi.className = 'wi';
      wi.style.setProperty('--i', String(i++));
      wi.textContent = part;
      w.appendChild(wi);
      frag.appendChild(w);
    }
    node.replaceWith(frag);
  }
}
let ci = 0;
function splitChars(el: HTMLElement) {
  const text = el.textContent ?? '';
  el.textContent = '';
  for (const ch of text) {
    const c = document.createElement('span');
    c.className = 'c';
    c.setAttribute('aria-hidden', 'true');
    c.style.setProperty('--i', String(ci++));
    c.textContent = ch;
    el.appendChild(c);
  }
}
$$('[data-split], [data-split-lines]').forEach(splitWords);
$$('[data-split-chars]').forEach(splitChars);


// stagger siblings that reveal together
$$('[data-reveal]').forEach((el) => {
  const sibs = el.parentElement ? [...el.parentElement.children].filter((c) => c.hasAttribute('data-reveal')) : [];
  el.style.setProperty('--d', String(Math.min(6, sibs.indexOf(el))));
});

/* ---------- reveal on view ---------- */
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    }
  },
  { rootMargin: '0px 0px 8% 0px', threshold: 0 },
);
$$('[data-reveal], [data-split], [data-split-lines]').forEach((el) => io.observe(el));

/* ---------- nav ---------- */
const navEl = $('[data-nav]')!;
const menuBtn = $<HTMLButtonElement>('[data-menu-btn]');
menuBtn?.addEventListener('click', () => {
  const open = navEl.classList.toggle('menu-open');
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.textContent = open ? 'Close' : 'Menu';
});
$$('[data-menu] a').forEach((a) =>
  a.addEventListener('click', () => {
    navEl.classList.remove('menu-open');
    menuBtn?.setAttribute('aria-expanded', 'false');
    if (menuBtn) menuBtn.textContent = 'Menu';
  }),
);

/* ---------- smooth scroll ---------- */
let lenis: Lenis | null = null;
if (!reduced && !root.classList.contains('is-frame')) {
  lenis = new Lenis({ lerp: 0.12, smoothWheel: true, wheelMultiplier: 1 });
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
$$<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
  a.addEventListener('click', (ev) => {
    const id = a.getAttribute('href')!;
    const target = id === '#main' && a.hasAttribute('data-top') ? 0 : $(id);
    if (lenis && target !== null) {
      ev.preventDefault();
      lenis.scrollTo(target as HTMLElement | number, { duration: 1.6 });
    }
  }),
);

/* ---------- the trace ---------- */
const trace = new Trace($('[data-trace]')!, reduced);

/* ---------- hero culture (Living Network's plate) ---------- */
const culture = $('[data-culture]');
const cursor = $('[data-cursor]');
const fine = window.matchMedia('(pointer: fine)').matches;
const figCap = $('[data-fig]');
function startCulture() {
  if (!culture || !cursor) return;
  createNetwork({
    root: culture,
    // Fig. 1 hangs under the temporal lobe, left of the brainstem; no room when the brain sits above the copy
    onLayout: (l) => {
      if (!figCap) return;
      const f = (l as ReturnType<typeof measureHero>).fig;
      figCap.hidden = !f;
      if (!f) return;
      figCap.style.left = `${Math.round(f.x)}px`;
      figCap.style.top = `${Math.round(f.y)}px`;
      figCap.style.maxWidth = `${Math.round(f.w)}px`;
    },
    onPointer: (x, y, inside) => {
      if (!fine) return;
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      cursor.classList.toggle('is-on', inside);
    },
  });
}
let lastY = -1;
let introActive = false;
function tick() {
  const y = window.scrollY;
  if (y !== lastY || introActive) {
    lastY = y;
    trace.render(y);
    navEl.classList.toggle('is-scrolled', y > 8);
  }
}
gsap.ticker.add(tick);

/* ---------- build + refresh ---------- */
function rebuild() {
  trace.build();
  lastY = -1;
  tick();
}
// The trace is re-routed only when the layout really changes: the page height (late fonts, a
// photo, an accordion) or the viewport width. No ScrollTrigger: its refresh() resets and restores
// the scroll position to measure, which made the page catch mid-scroll (it auto-fires on `load`,
// right as the intro signal comes in).
let lastH = 0;
let lastW = 0;
let rt = 0;
function scheduleRebuild() {
  clearTimeout(rt);
  rt = window.setTimeout(() => {
    lenis?.resize();
    rebuild();
  }, 200);
}
function watchLayout() {
  new ResizeObserver(() => {
    const h = document.body.scrollHeight;
    if (Math.abs(h - lastH) < 2) return;
    lastH = h;
    scheduleRebuild();
  }).observe(document.body);
  window.addEventListener('resize', () => {
    // phones resize the viewport height as the URL bar slides; only a width change re-routes
    if (Math.abs(window.innerWidth - lastW) < 2) return;
    lastW = window.innerWidth;
    hlBox = null;
    scheduleRebuild();
  });
}

function start() {
  startCulture(); // after the fonts, so the copy (and so the layout) has its final size
  rebuild();
  lastH = document.body.scrollHeight;
  lastW = window.innerWidth;
  watchLayout();
  // the outlet's axon grows out of the culture on load, as the cells finish growing
  if (!reduced) {
    const st = { v: 0 };
    introActive = true;
    gsap.to(st, {
      v: 1,
      duration: culture ? 2.2 : 1.6,
      delay: culture ? 0.9 : 0.35,
      ease: 'power2.inOut',
      onUpdate: () => {
        trace.introL = st.v * trace.introEndL;
        syncHighlight(trace.xAt(trace.introL));
      },
      onComplete: () => {
        introActive = false;
        syncHighlight(Infinity);
      },
    });
  }
}

/* ---------- the hero highlighter is inked by the pen ----------
   With ?title=highlight, the pink marker behind "NeuroTech" fills from the left exactly where
   the pen is as it draws along the underline below, at the same speed. */
const hl = $('.ht[data-title="highlight"] .ht-l2');
let hlBox: { l: number; w: number } | null = null;
function syncHighlight(penX: number) {
  if (!hl) return;
  if (!hlBox) {
    const r = hl.getBoundingClientRect();
    hlBox = { l: r.left + window.scrollX, w: r.width || 1 };
  }
  const p = penX === Infinity ? 1 : Math.max(0, Math.min(1, (penX - hlBox.l) / hlBox.w));
  hl.style.setProperty('--hl', p.toFixed(4));
}
if (reduced) syncHighlight(Infinity);

const fontsReady = (document as any).fonts?.ready ?? Promise.resolve();
Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1500))]).then(start);
