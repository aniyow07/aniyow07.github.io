import { FLOW, REVEAL, BALL, NEUTRAL, TAU, PATH_SAMPLES, full, onSphere, type Gen } from '../shapes/core';
import snapshot from '../contributions.json';
import { esc, ext, heading } from './markup';
import type { SectionDef } from './types';

// Branches grow up from the trunk; merged ones come back

const merge: Gen = (n, rnd, put) => {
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

interface PR { title: string; url: string; state: 'merged' | 'open'; date: string }
interface RepoGroup { repo: string; url: string; stars: number; merged: number; open: number; prs: PR[] }

// Both of Ani's accounts: PRs into repos owned by either one are not outside contributions.
const AUTHOR = 'aniyow07';
const OWN_ACCOUNTS = ['aniyow07', 'Aniyow'];
// Open PRs with no activity for this long are left out.
const STALE_DAYS = 60;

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

function list(groups: RepoGroup[]) {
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

// Replace the built-in list with what GitHub says right now. Any failure
// (offline, rate limit) quietly keeps the built-in list.
async function refresh() {
  const q = [`author:${AUTHOR}`, 'type:pr', ...OWN_ACCOUNTS.map((u) => `-user:${u}`)].join(' ');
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
    const cutoff = Date.now() - STALE_DAYS * 864e5;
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
    document.getElementById('oss-list')!.innerHTML = list(groups);
  } catch {
    // Keep the built-in list.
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
      <div id="oss-list">${list(snapshot as RepoGroup[])}</div>
    </div>
  </section>`,
  mount: refresh,
};
export default section;
