import { REVEAL, NEUTRAL, full, onSphere, type Gen } from '../shapes/core';
import snapshot from '../contributions.json';
import { SEARCH_URL, group, parseSearch, rank, repoUrl, shown, signature, type PR, type RepoGroup } from '../oss/core';
import { initToggle } from '../oss/toggle';
import { esc, ext, heading } from './markup';
import type { SectionDef } from './types';

// Branches grow up from the trunk; merged ones come back

const branches = [
  { y0: -1.7, y1: -0.7, x: 0.9, merged: true },
  { y0: -1.3, y1: 0.0, x: -1.0, merged: true },
  { y0: -0.5, y1: 0.5, x: 1.3, merged: true },
  { y0: -0.1, y1: 1.0, x: -0.7, merged: true },
  { y0: 0.4, y1: 1.5, x: 0.7, merged: true },
  { y0: 0.2, y1: 1.6, x: -1.5, merged: false },
  { y0: 0.9, y1: 1.9, x: 1.5, merged: false },
  { y0: 1.1, y1: 1.9, x: -1.0, merged: false },
  { y0: 1.4, y1: 2.0, x: 1.0, merged: false },
];
const ease = (t: number) => t * t * (3 - 2 * t);
const at = (b: (typeof branches)[number], t: number): [number, number] => {
  const out = ease(Math.min(1, t / 0.28));
  const back = b.merged ? ease(Math.min(1, (1 - t) / 0.28)) : 1;
  return [b.x * out * back, b.y0 + (b.y1 - b.y0) * t];
};

const merge: Gen = (n, rnd, put) => {
  const when = (y: number) => ((y + 2) / 4.1) * 0.95;
  const nTrunk = Math.floor(n * 0.2);
  for (let i = 0; i < nTrunk; i++) {
    const y = -2 + rnd() * 4;
    put((rnd() - 0.5) * 0.03, y, (rnd() - 0.5) * 0.03, NEUTRAL, REVEAL, when(y));
  }
  const nNodes = Math.floor(n * 0.28);
  for (let i = 0; i < nNodes; i++) {
    const b = branches[Math.floor(rnd() * branches.length)];
    const stops = b.merged ? [0, 0.5, 1] : [0, 0.45, 1];
    const [x, y] = at(b, stops[Math.floor(rnd() * stops.length)]);
    const [sx, sy, sz] = onSphere(rnd, 0.075);
    put(x + sx, y + sy, sz, b.merged ? 0 : 1, REVEAL, when(y));
  }
  for (;;) {
    const b = branches[Math.floor(rnd() * branches.length)];
    const [x, y] = at(b, rnd());
    put(x + (rnd() - 0.5) * 0.025, y + (rnd() - 0.5) * 0.025, (rnd() - 0.5) * 0.025, b.merged ? 0.12 : 0.9, REVEAL, when(y));
    if (full()) break;
  }
};

// Filtering and ranking live in ../oss/core, shared with the build script.
const ICON = {
  // GitHub's pull request status icons (Octicons, MIT licence).
  merged: 'M5.45 5.154A4.25 4.25 0 0 0 9.25 7.5h1.378a2.251 2.251 0 1 1 0 1.5H9.25A5.734 5.734 0 0 1 5 7.123v3.505a2.25 2.25 0 1 1-1.5 0V5.372a2.25 2.25 0 1 1 1.95-.218ZM4.25 13.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm8.5-4.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5ZM5 3.25a.75.75 0 1 0 0 .001V3.25Z',
  open: 'M1.5 3.25a2.25 2.25 0 1 1 3 2.122v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.25 2.25 0 0 1 1.5 3.25Zm5.677-.177L9.573.677A.25.25 0 0 1 10 .854V2.5h1A2.5 2.5 0 0 1 13.5 5v5.628a2.251 2.251 0 1 1-1.5 0V5a1 1 0 0 0-1-1h-1v1.646a.25.25 0 0 1-.427.177L7.177 3.427a.25.25 0 0 1 0-.354ZM3.75 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0 9.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm8.25.75a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Z',
};
const icon = (state: PR['state']) =>
  `<svg class="pr-icon ${state}" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="${ICON[state]}"/></svg>`;
const stars = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k stars` : n > 0 ? `${n} stars` : '');
const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// Repos shown before the "see all" toggle, so the list stays short.
const TOP = 3;

function repo(g: RepoGroup) {
  const [owner, name] = g.repo.split('/');
  return `<div class="repo">
    <h3><a href="${esc(g.url)}" ${ext}>${esc(name)}</a>${g.stars ? `<b class="stars">${stars(g.stars)}</b>` : ''}
      <span>${esc(owner)}</span></h3>
    <ul>${[...g.prs]
      // Merged first (the stronger signal), newest first within each.
      .sort((a, b) => (a.state === b.state ? b.date.localeCompare(a.date) : a.state === 'merged' ? -1 : 1))
      .map(
        (p) => `<li><a href="${esc(p.url)}" ${ext}>${icon(p.state)}<span class="pr-title">${esc(p.title)}</span>
          <time datetime="${p.date}">${p.state === 'merged' ? 'Merged' : 'Opened'} ${fmtDate(p.date)}</time></a></li>`,
      )
      .join('')}</ul>
  </div>`;
}

function list(all: RepoGroup[], showAll = false) {
  const groups = shown(all);
  const merged = groups.reduce((n, g) => n + g.merged, 0);
  const open = groups.reduce((n, g) => n + g.open, 0);
  const rest = groups.slice(TOP);
  return `<p class="oss-counts">
      <span>${icon('merged')}${merged} merged</span><span>${icon('open')}${open} open</span>
    </p>
    ${groups.slice(0, TOP).map(repo).join('')}
    ${rest.length
      ? `<div class="oss-rest" id="oss-rest"${showAll ? '' : ' hidden'}>${rest.map(repo).join('')}</div>
        <button class="oss-toggle" type="button" aria-expanded="${showAll}" aria-controls="oss-rest">
          <span class="more-closed">See all ${groups.length} projects</span><span class="more-open">Show fewer</span>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>`
      : ''}`;
}

// The page ships with the list saved at build time (rebuilt hourly). This asks
// GitHub for the current one in the visitor's browser and swaps it in only if
// something changed. Stars come from the build; only a repo that's new since
// then needs a lookup, which keeps visitors well inside GitHub's rate limit.
// Any failure (offline, rate limit) leaves the built list in place.
const CACHE_KEY = 'oss-live-v5';
const CACHE_MS = 10 * 60 * 1000;
const built = snapshot as RepoGroup[];
let current = built;

/** A glowing node in the shape for each shown PR: merged ones on merged branches, open ones on open branches. */
export interface PRSpot { p: [number, number, number]; title: string; repo: string; url: string; state: PR['state'] }
export function prSpots(): PRSpot[] {
  const prs = shown(current).flatMap((g) => g.prs.map((pr) => ({ ...pr, repo: g.repo })));
  const out: PRSpot[] = [];
  for (const state of ['merged', 'open'] as const) {
    const mine = prs.filter((pr) => pr.state === state);
    // Merged branches' nodes sit at their tips (t = 0.5); open ones at their ends.
    branches.filter((b) => b.merged === (state === 'merged')).forEach((b, k) => {
      const pr = mine[k];
      if (!pr) return;
      const [x, y] = at(b, state === 'merged' ? 0.5 : 1);
      out.push({ p: [x, y, 0], title: pr.title, repo: pr.repo, url: pr.url, state });
    });
  }
  return out;
}

// Whoever needs to know when the live refresh swaps in a new list (the PR nodes).
const listeners: (() => void)[] = [];
/** Calls `fn` each time the live refresh changes which PRs are shown. */
export function onPRsChange(fn: () => void) {
  listeners.push(fn);
}

async function fetchLive(): Promise<RepoGroup[] | null> {
  const get = (url: string) => fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
  const res = await get(SEARCH_URL);
  if (!res.ok) return null;
  const groups = group(await parseSearch((await res.json()).items, get));
  const stars = new Map(built.map((g) => [g.repo, g.stars]));
  await Promise.all(groups.map(async (g) => {
    g.stars = stars.get(g.repo) ?? 0;
    if (stars.has(g.repo)) return;
    try {
      const r = await fetch(repoUrl(g.repo));
      if (r.ok) g.stars = (await r.json()).stargazers_count ?? 0;
    } catch {}
  }));
  return rank(groups);
}

// Kept across visits, and a failed fetch (GitHub's rate limit answers 403) is
// remembered too, so a visitor doesn't hit the API again for ten minutes.
async function refresh() {
  try {
    let groups: RepoGroup[] | null = null;
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    if (cached && Date.now() - cached.at < CACHE_MS) {
      if (!cached.groups) return;
      groups = cached.groups;
    }
    groups ??= await fetchLive();
    localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), groups: groups?.length ? groups : null }));
    if (!groups?.length) return;
    if (signature(shown(groups)) === signature(shown(current))) return;
    current = groups;
    for (const fn of listeners) fn();
    // Keep the "see all" toggle as the visitor left it.
    const el = document.getElementById('oss-list')!;
    el.innerHTML = list(groups, el.querySelector('.oss-toggle')?.getAttribute('aria-expanded') === 'true');
  } catch {
    // Keep the built list.
  }
}

const section: SectionDef = {
  id: 'open-source',
  label: 'Open source',
  look: { bg: '#1b1034', c1: '#a78bfa', c2: '#56d364', sway: 0.35 },
  shape: { gen: merge },
  render: (ctx) => `<section class="sec" id="open-source">
    <div class="col">
      ${heading('Open source', ctx)}
      <p class="summary">Pull requests I’ve made to other people’s projects, pulled live from GitHub.</p>
      <div id="oss-list">${list(built)}</div>
    </div>
  </section>`,
  mount: () => {
    initToggle(document.getElementById('oss-list')!);
    refresh();
  },
};
export default section;
