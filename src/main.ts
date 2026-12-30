import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource-variable/instrument-sans/wght.css';
import 'lenis/dist/lenis.css';
import './style.css';
import Lenis from 'lenis';
import { useScroller } from './ui/scroll';
import { sections } from './sections';
import { esc } from './sections/markup';
import { buildStages } from './stages';
import { createScene } from './scene';
import { isSoftwareGL } from './scene/quality';
import { makeScreens } from './ui/screens';
import { initName } from './ui/name';
import { initPRNodes } from './ui/prs';
import { initExpand } from './ui/expand';
import { initNameDust } from './ui/namedust';
import { initHaloDemo } from './ui/halo-demo';

// ---- What this device gets -------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = window.matchMedia('(pointer: fine)').matches;
const phone = !fine || Math.min(window.innerWidth, window.innerHeight) < 700;
// 'software' means WebGL is drawn on the CPU: graphics acceleration is off,
// or there is no usable GPU driver.
const gl = (() => {
  try {
    const g = document.createElement('canvas').getContext('webgl2');
    if (!g) return 'none';
    const kind = isSoftwareGL(g) ? 'software' : 'gpu';
    g.getExtension('WEBGL_lose_context')?.loseContext(); // only a test; free it
    return kind;
  } catch {
    return 'none';
  }
})();
const hasGL = gl !== 'none';
// Without a GPU the page itself is drawn on the CPU too, so its costliest
// touches (the film grain, blurred backdrops) are left out (see .lowfx in the styles).
document.documentElement.classList.toggle('lowfx', gl !== 'gpu');
// The full treatment: clips on floating 3D screens, bloom, assembling titles.
const rich = hasGL && !reduced && !phone;

// ---- Markup ----------------------------------------------------------------

const ctx = { rich, reduced };
document.getElementById('app')!.innerHTML = sections.map((s) => s.render(ctx)).join('');
document.body.classList.toggle('rich', rich);

const firstProject = sections.find((s) => s.project);
document.getElementById('bar')!.innerHTML = `
  <nav aria-label="Main">
    <a href="#open-source">Open source</a>
    ${firstProject ? `<a href="#${firstProject.id}">Work</a>` : ''}
    <a href="#contact">Contact</a>
  </nav>`;

const rail = document.getElementById('rail')!;
rail.innerHTML = sections.map((s) => `<a href="#${s.id}"><span>${esc(s.label)}</span></a>`).join('');
// Back to the top, for screens without the rail. It shows once you're past the hero.
document.body.insertAdjacentHTML('beforeend', '<a class="to-top" href="#top" aria-label="Back to the top"><span aria-hidden="true">↑</span></a>');
const railLinks = [...rail.querySelectorAll('a')];

for (const s of sections) s.mount?.();

// ---- Scroll ----------------------------------------------------------------

// Smooth scrolling moves the page from the main thread, so it can only move
// as often as frames are drawn. Without a GPU, frames are slow, and the
// browser's own scrolling (which runs apart from them) feels smoother.
const lenis = fine && !reduced && gl === 'gpu' ? new Lenis({ autoRaf: false, anchors: true, lerp: 0.11 }) : null;
useScroller(lenis);

const stages = buildStages(sections, rich);
const sectionEls = sections.map((s) => document.getElementById(s.id)!);
stages.forEach((st) => (sectionEls[st.section].dataset.side = st.side));
const pins = [...document.querySelectorAll<HTMLElement>('.pin')];
let tops: number[] = [];
let vh = window.innerHeight;

function measure() {
  vh = window.innerHeight;
  // A pinned column taller than the screen sticks by its bottom edge instead,
  // so everything in it can still be scrolled into view.
  for (const pin of pins) pin.style.top = `${Math.min(0, vh - pin.offsetHeight)}px`;
  const secTop = sectionEls.map((el) => el.getBoundingClientRect().top + window.scrollY);
  // A project's screen stage begins partway down its section (stage.at).
  tops = stages.map((st) => secTop[st.section] + vh * st.at);
}
measure();
new ResizeObserver(measure).observe(document.getElementById('app')!);
document.addEventListener('toggle', measure, true);

// A stage starts forming as its start line enters the viewport and is
// complete once that line nears the top of the screen.
function progress(y: number) {
  let s = 0;
  for (let j = 1; j < tops.length; j++) {
    s += Math.min(1, Math.max(0, (y + vh * 0.85 - tops[j]) / (vh * stages[j].span)));
  }
  return s;
}

const root = document.documentElement;
const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!;
let active = -1;
function setActive(i: number) {
  if (i === active) return;
  active = i;
  const look = sections[i].look;
  root.style.setProperty('--bg', look.bg);
  root.style.setProperty('--accent', look.c2);
  root.style.setProperty('--accent-2', look.c1);
  themeMeta.content = look.bg;
  railLinks.forEach((a, k) => {
    a.classList.toggle('on', k === i);
    if (k === i) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
  sectionEls.forEach((el, k) => el.classList.toggle('in', k === i));
  document.body.classList.toggle('past-hero', i > 0);
}

// ---- Start-up --------------------------------------------------------------

// The hero is plain HTML, so it shows straight away; the scene fades in behind it.
requestAnimationFrame(() => document.body.classList.add('ready'));

const canvas = document.getElementById('stage') as HTMLCanvasElement;

async function start() {
  // Wait for the typefaces and the screens' pictures, but never for long.
  const ready = Promise.all([document.fonts.ready, rich ? makeScreens(stages) : new Map()]);
  const timeout = new Promise<null>((done) => setTimeout(() => done(null), 1500));
  const result = await Promise.race([ready, timeout]);
  const screens = result ? result[1] : new Map();

  const scene = hasGL ? createScene(canvas, { reduced, light: phone, software: gl === 'software', stages, screens }) : null;
  if (!scene) document.body.classList.add('no-gl');

  window.addEventListener('resize', () => {
    measure();
    scene?.resize();
  });

  let lastY = window.scrollY, lastT = performance.now(), velocity = 0;
  function tick(now: number) {
    lenis?.raf(now);
    const y = window.scrollY;
    const dt = Math.max(1, now - lastT) / 1000;
    velocity += ((y - lastY) / dt - velocity) * 0.2;
    lastY = y;
    lastT = now;

    const s = progress(y);
    const stage = Math.min(stages.length - 1, Math.round(s));
    const sec = stages[stage].section;
    setActive(sec);

    // On tall, narrow screens the text scrolls over the shape, so dim it there.
    let dim = 0;
    if (window.innerWidth / vh < 0.9 && sec > 0) {
      const covered = Math.min(1, Math.max(0, (y - tops[stage] + vh * 0.05) / (vh * 0.4)));
      const next = stage + 1 < tops.length ? Math.min(1, Math.max(0, (y + vh * 0.9 - tops[stage + 1]) / (vh * 0.3))) : 0;
      dim = 0.68 * covered * (1 - next);
    }

    scene?.frame({ s, dim, velocity, ball: Math.min(1, Math.max(0, y / (vh * 0.6))), scroll: y / vh });
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  requestAnimationFrame(() => {
    scene?.start();
    document.body.classList.add('scene-on');
  });

  // The extras that need the scene: only with the full treatment.
  if (scene && rich) {
    const oss = stages.findIndex((st) => st.id === 'open-source');
    if (oss >= 0) initPRNodes(scene, oss);
    initExpand(scene, stages, screens, lenis);
  }
}
start();

// ---- Extras ----------------------------------------------------------------

if (fine && !reduced) initName();
// The name breaking into dots redraws thousands of them a frame: GPU only.
if (rich && gl === 'gpu') initNameDust();
if (fine && !reduced) initHaloDemo();

// Clips in the page itself (phones, reduced motion) play only while on screen.
if (!reduced) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const v = e.target as HTMLVideoElement;
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      }
    },
    { threshold: 0.35 },
  );
  document.querySelectorAll('video').forEach((v) => io.observe(v));
}
