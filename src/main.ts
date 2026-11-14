import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource-variable/instrument-sans/wght.css';
import 'lenis/dist/lenis.css';
import './style.css';
import Lenis from 'lenis';
import { site, projects, stages, archonChart, type Project } from './content';
import { createScene } from './scene';
import snapshot from './contributions.json';

interface PR { title: string; url: string; state: 'merged' | 'open'; date: string }
interface RepoGroup { repo: string; url: string; stars: number; merged: number; open: number; prs: PR[] }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const side = (id: string) => stages.find((s) => s.id === id)!.side;

// ---- Markup ----------------------------------------------------------------

const ICON = {
  // GitHub's pull request status icons (Octicons, MIT licence).
  merged: 'M5.45 5.154A4.25 4.25 0 0 0 9.25 7.5h1.378a2.251 2.251 0 1 1 0 1.5H9.25A5.734 5.734 0 0 1 5 7.123v3.505a2.25 2.25 0 1 1-1.5 0V5.372a2.25 2.25 0 1 1 1.95-.218ZM4.25 13.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm8.5-4.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5ZM5 3.25a.75.75 0 1 0 0 .001V3.25Z',
  open: 'M1.5 3.25a2.25 2.25 0 1 1 3 2.122v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.25 2.25 0 0 1 1.5 3.25Zm5.677-.177L9.573.677A.25.25 0 0 1 10 .854V2.5h1A2.5 2.5 0 0 1 13.5 5v5.628a2.251 2.251 0 1 1-1.5 0V5a1 1 0 0 0-1-1h-1v1.646a.25.25 0 0 1-.427.177L7.177 3.427a.25.25 0 0 1 0-.354ZM3.75 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0 9.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm8.25.75a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Z',
};
const icon = (state: PR['state']) =>
  `<svg class="pr-icon ${state}" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="${ICON[state]}"/></svg>`;

const ext = 'target="_blank" rel="noopener"';

function contactLinks() {
  return `<a class="btn solid" href="${site.links.resume}" ${ext}>Resume</a>
    <a class="btn" href="${site.links.github}" ${ext}>GitHub</a>
    <a class="btn" href="${site.links.linkedin}" ${ext}>LinkedIn</a>
    <a class="btn" href="mailto:${site.links.email}">Email</a>`;
}

function hero() {
  const [first, ...rest] = site.name.split(' ');
  return `<section class="sec hero" id="top">
    <h1 class="name" aria-label="${esc(site.name)}">
      <span class="ln" aria-hidden="true"><span>${esc(first)}</span></span>
      <span class="ln" aria-hidden="true"><span>${esc(rest.join(' '))}</span></span>
    </h1>
    <div class="hero-foot">
      <p class="intro">${esc(site.intro)} Looking for an AI/ML internship.</p>
      <div class="links">${contactLinks()}</div>
    </div>
  </section>`;
}

function about() {
  return `<section class="sec" id="about" data-side="${side('about')}">
    <div class="col">
      <p class="statement">${esc(site.bio)}</p>
      <dl class="about-list">
        ${site.about.map((a) => `<div><dt>${esc(a.label)}</dt><dd>${esc(a.text)}</dd></div>`).join('')}
      </dl>
    </div>
  </section>`;
}

function chart() {
  const rows = archonChart
    .map(
      ([name, base, archon]) => `<div class="chart-row">
        <span class="chart-name">${name}</span>
        <span class="chart-bars">
          <span class="bar-base" style="--v:${base}"><b>${base.toFixed(1)}</b></span>
          <span class="bar-archon" style="--v:${archon}"><b>${archon.toFixed(1)}</b></span>
        </span>
      </div>`,
    )
    .join('');
  const label = 'Benchmark accuracy, base Qwen3-8B against Archon: ' +
    archonChart.map(([n, b, a]) => `${n} ${b} and ${a}`).join(', ');
  return `<figure class="media chart" role="img" aria-label="${esc(label)}">
    <figcaption>Accuracy on full test sets, in percent
      <span class="legend"><i class="k-base"></i>Base Qwen3-8B <i class="k-archon"></i>Archon</span>
    </figcaption>
    ${rows}
  </figure>`;
}

function media(p: Project) {
  const m = p.media;
  if (m.kind === 'chart') return chart();
  if (m.kind === 'pair')
    return `<div class="media pair">
      <figure><img src="${m.src}" alt="${esc(m.alt)}" loading="lazy" width="384" height="208" /><figcaption>Original</figcaption></figure>
      <figure><img src="${m.src2}" alt="" loading="lazy" width="384" height="208" /><figcaption>Reconstructed</figcaption></figure>
    </div>`;
  return `<div class="media${m.portrait ? ' portrait' : ''}">
    <video src="${m.src}" poster="${m.poster}" style="aspect-ratio:${m.ratio}" muted loop playsinline preload="none"
      aria-label="${esc(m.alt)}"${reduced ? ' controls' : ''}></video>
  </div>`;
}

function project(p: Project) {
  return `<section class="sec project" id="${p.id}" data-side="${side(p.id)}">
    <article class="col">
      <p class="kicker"><span class="badge">${esc(p.badge)}</span><span class="meta">${esc(p.meta)}</span></p>
      <h2 style="--len:${p.title.length}">${esc(p.title)}</h2>
      <p class="summary">${esc(p.summary)}</p>
      <dl class="facts">
        ${p.facts.map(([v, l]) => `<div><dt>${esc(v)}</dt><dd>${esc(l)}</dd></div>`).join('')}
      </dl>
      ${media(p)}
      <details class="how">
        <summary>How it works</summary>
        <ul>${p.how.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
        <p>${esc(p.result)}</p>
      </details>
      <div class="actions">
        <a class="btn" href="${p.repo}" ${ext}>View on GitHub</a>
        <span class="tags">${p.tags.map(esc).join(', ')}</span>
      </div>
    </article>
  </section>`;
}

const stars = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k stars` : n > 0 ? `${n} stars` : '');
const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function ossList(groups: RepoGroup[]) {
  const merged = groups.reduce((n, g) => n + g.merged, 0);
  const open = groups.reduce((n, g) => n + g.open, 0);
  return `<p class="oss-counts">
      <span>${icon('merged')}${merged} merged</span><span>${icon('open')}${open} open</span>
    </p>
    ${groups
      .map((g) => {
        const [owner, name] = g.repo.split('/');
        return `<div class="repo">
          <h3><a href="${esc(g.url)}" ${ext}>${esc(name)}</a>
            <span>${esc(owner)}${g.stars ? `, ${stars(g.stars)}` : ''}</span></h3>
          <ul>${g.prs
            .map(
              (p) => `<li><a href="${esc(p.url)}" ${ext}>${icon(p.state)}<span class="pr-title">${esc(p.title)}</span>
                <time datetime="${p.date}">${p.state === 'merged' ? 'Merged' : 'Opened'} ${fmtDate(p.date)}</time></a></li>`,
            )
            .join('')}</ul>
        </div>`;
      })
      .join('')}`;
}

function oss() {
  return `<section class="sec" id="open-source" data-side="${side('open-source')}">
    <div class="col">
      <h2 style="--len:11">Open source</h2>
      <p class="summary">Pull requests I’ve made to other people’s projects, pulled live from GitHub.</p>
      <div id="oss-list">${ossList(snapshot as RepoGroup[])}</div>
    </div>
  </section>`;
}

function contact() {
  return `<section class="sec contact" id="contact" data-side="left-text">
    <div class="col">
      <h2 style="--len:12">Get in touch</h2>
      <p class="summary">I’m looking for an AI/ML or GenAI internship. Email is the fastest way to reach me.</p>
      <a class="mail" href="mailto:${site.links.email}">${site.links.email}</a>
      <div class="links">${contactLinks()}</div>
      <p class="fine">© 2026 ${esc(site.name)}</p>
    </div>
  </section>`;
}

document.getElementById('app')!.innerHTML =
  hero() + about() + projects.map(project).join('') + oss() + contact();

document.getElementById('bar')!.innerHTML = `
  <a class="bar-name" href="#top">${esc(site.name)}</a>
  <nav aria-label="Main">
    <a href="#archon">Work</a>
    <a href="#open-source">Open source</a>
    <a href="#contact">Contact</a>
    <a class="bar-resume" href="${site.links.resume}" ${ext}>Resume</a>
  </nav>`;

const rail = document.getElementById('rail')!;
rail.innerHTML = stages.map((s) => `<a href="#${s.id}"><span>${esc(s.label)}</span></a>`).join('');
const railLinks = [...rail.querySelectorAll('a')];

// ---- Scroll ----------------------------------------------------------------

const fine = window.matchMedia('(pointer: fine)').matches;
const lenis = fine && !reduced ? new Lenis({ autoRaf: false, anchors: true, lerp: 0.11 }) : null;

const sections = stages.map((s) => document.getElementById(s.id)!);
let tops: number[] = [];
let vh = window.innerHeight;
const measure = () => {
  vh = window.innerHeight;
  tops = sections.map((el) => el.getBoundingClientRect().top + window.scrollY);
};
measure();
new ResizeObserver(measure).observe(document.getElementById('app')!);

// A section's shape starts forming as its top enters the viewport and is
// complete once the top nears the top of the screen.
function progress(y: number) {
  let s = 0;
  for (let j = 1; j < tops.length; j++) {
    s += Math.min(1, Math.max(0, (y + vh * 0.85 - tops[j]) / (vh * 0.7)));
  }
  return s;
}

const root = document.documentElement;
const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!;
let active = -1;
function setActive(i: number) {
  if (i === active) return;
  active = i;
  const st = stages[i];
  root.style.setProperty('--bg', st.bg);
  root.style.setProperty('--accent', st.c2);
  root.style.setProperty('--accent-2', st.c1);
  themeMeta.content = st.bg;
  railLinks.forEach((a, k) => {
    a.classList.toggle('on', k === i);
    if (k === i) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
  document.body.classList.toggle('past-hero', i > 0);
}

// ---- Scene loop ------------------------------------------------------------

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const scene = createScene(canvas, reduced);
if (!scene) document.body.classList.add('no-gl');

let lastY = window.scrollY, lastT = performance.now(), velocity = 0;
let lastW = window.innerWidth;
window.addEventListener('resize', () => {
  measure();
  scene?.resize();
  lastW = window.innerWidth;
});
void lastW;

function tick(now: number) {
  lenis?.raf(now);
  const y = window.scrollY;
  const dt = Math.max(1, now - lastT) / 1000;
  velocity += ((y - lastY) / dt - velocity) * 0.2;
  lastY = y;
  lastT = now;

  const s = progress(y);
  const i = Math.round(s);
  setActive(i);

  // On tall, narrow screens the text scrolls over the shape, so dim it there.
  let dim = 0;
  if (window.innerWidth / vh < 0.9 && i > 0) {
    const covered = Math.min(1, Math.max(0, (y - tops[i] + vh * 0.05) / (vh * 0.4)));
    const next = i + 1 < tops.length ? Math.min(1, Math.max(0, (y + vh * 0.9 - tops[i + 1]) / (vh * 0.3))) : 0;
    dim = 0.68 * covered * (1 - next);
  }

  scene?.frame(s, dim, velocity);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
requestAnimationFrame(() => document.body.classList.add('ready'));

// ---- Clips play only while on screen --------------------------------------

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

// ---- Open source, refreshed from GitHub -----------------------------------

async function refreshOss() {
  const OWN = ['aniyow07', 'Aniyow'];
  const q = ['author:aniyow07', 'type:pr', ...OWN.map((u) => `-user:${u}`)].join(' ');
  const url = `https://api.github.com/search/issues?q=${encodeURIComponent(q)}&per_page=100`;
  const KEY = 'oss-v1';
  try {
    let items: any[] | null = null;
    const cached = sessionStorage.getItem(KEY);
    if (cached) {
      const { at, data } = JSON.parse(cached);
      if (Date.now() - at < 600_000) items = data;
    }
    if (!items) {
      const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) return;
      items = (await res.json()).items;
      sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data: items }));
    }
    if (!items?.length) return;

    const known = new Map((snapshot as RepoGroup[]).map((g) => [g.repo, g.stars]));
    const cutoff = Date.now() - 60 * 864e5;
    const byRepo = new Map<string, RepoGroup>();
    for (const it of items) {
      const mergedAt = it.pull_request?.merged_at;
      const open = it.state === 'open' && !it.draft && Date.parse(it.updated_at) >= cutoff;
      if (!mergedAt && !open) continue;
      const repo = String(it.repository_url).replace('https://api.github.com/repos/', '');
      if (!byRepo.has(repo))
        byRepo.set(repo, { repo, url: `https://github.com/${repo}`, stars: known.get(repo) ?? 0, merged: 0, open: 0, prs: [] });
      const g = byRepo.get(repo)!;
      const state = mergedAt ? 'merged' : 'open';
      g.prs.push({ title: it.title, url: it.html_url, state, date: String(mergedAt ?? it.created_at).slice(0, 10) });
      g[state]++;
    }
    const groups = [...byRepo.values()];
    if (!groups.length) return;
    for (const g of groups)
      g.prs.sort((a, b) => (a.state === b.state ? b.date.localeCompare(a.date) : a.state === 'open' ? -1 : 1));
    groups.sort((a, b) => Number(b.merged > 0) - Number(a.merged > 0) || b.stars - a.stars);
    document.getElementById('oss-list')!.innerHTML = ossList(groups);
  } catch {
    // Keep the built-in list.
  }
}
refreshOss();
