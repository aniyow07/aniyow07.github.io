// Open source PRs: the rules shared by the build script
// (scripts/fetch-contributions.ts) and the page's live refresh
// (sections/open-source.ts), so both filter and rank PRs the same way.
// Same rules as the original Astro site.

export interface PR { title: string; url: string; state: 'merged' | 'open'; date: string }
export interface RepoGroup { repo: string; url: string; stars: number; merged: number; open: number; prs: PR[] }
type RepoPR = PR & { repo: string };

// Both of Ani's accounts: PRs into repos owned by either one are not outside contributions.
const AUTHOR = 'aniyow07';
const OWN_ACCOUNTS = ['aniyow07', 'Aniyow'];
// Open PRs with no activity for this long are left out.
const STALE_DAYS = 60;

const query = [`author:${AUTHOR}`, 'type:pr', ...OWN_ACCOUNTS.map((u) => `-user:${u}`)].join(' ');
export const SEARCH_URL = `https://api.github.com/search/issues?q=${encodeURIComponent(query)}&per_page=100`;
export const repoUrl = (repo: string) => `https://api.github.com/repos/${repo}`;

type Get = (url: string) => Promise<Response>;
const repoOf = (i: any) => String(i.repository_url).replace('https://api.github.com/repos/', '');

// Some projects (PyTorch, for one) land PRs with a bot: it pushes the commit to
// the default branch itself and then closes the PR, so GitHub reports the PR as
// closed, not merged. Such a PR still counts as merged when its last "closed"
// event points at a commit written by Ani. A commit from someone else (say a
// PR that replaced this one) doesn't count. If the events can't be read, a
// "Merged" label, which these bots add, is the fallback. Returns the landing
// date, or null when the PR really was closed without landing.
async function landedDate(i: any, get: Get): Promise<string | null> {
  try {
    const events = `${repoUrl(repoOf(i))}/issues/${i.number}/events?per_page=100`;
    let res = await get(events);
    if (!res.ok) throw new Error();
    // The close comes near the end, so read the last page of events.
    const last = res.headers.get('link')?.match(/<([^>]+)>;\s*rel="last"/)?.[1];
    if (last) res = await get(last);
    if (!res.ok) throw new Error();
    const closed = (await res.json()).findLast((e: any) => e.event === 'closed');
    if (closed) {
      if (!closed.commit_id) return null;
      const c = await get(`${repoUrl(repoOf(i))}/commits/${closed.commit_id}`);
      if (!c.ok) throw new Error();
      const commit = await c.json();
      if (commit.author?.login?.toLowerCase() !== AUTHOR) return null;
      return String(commit.commit?.committer?.date ?? closed.created_at).slice(0, 10);
    }
  } catch {}
  return i.labels?.some((l: any) => l.name === 'Merged') ? String(i.closed_at).slice(0, 10) : null;
}

// Turn GitHub search results into merged PRs plus fresh, non-draft open ones.
// `get` fetches from the GitHub API (with a token in the build).
export async function parseSearch(items: any[], get: Get, now = Date.now()): Promise<RepoPR[]> {
  const cutoff = now - STALE_DAYS * 864e5;
  const prs = await Promise.all(items.map(async (i): Promise<RepoPR | null> => {
    let mergedAt: string | null = i.pull_request?.merged_at ?? null;
    const open = i.state === 'open' && !i.draft && Date.parse(i.updated_at) >= cutoff;
    if (!mergedAt && i.state === 'closed') mergedAt = await landedDate(i, get);
    if (!mergedAt && !open) return null; // closed without landing, draft, or stale
    return {
      repo: repoOf(i),
      title: i.title,
      url: i.html_url,
      state: mergedAt ? 'merged' : 'open',
      date: String(mergedAt ?? i.created_at).slice(0, 10),
    };
  }));
  return prs.filter((p): p is RepoPR => p !== null);
}

export function group(prs: RepoPR[]): RepoGroup[] {
  const byRepo = new Map<string, RepoGroup>();
  for (const { repo, ...pr } of prs) {
    if (!byRepo.has(repo)) byRepo.set(repo, { repo, url: `https://github.com/${repo}`, stars: 0, merged: 0, open: 0, prs: [] });
    const g = byRepo.get(repo)!;
    g.prs.push(pr);
    g[pr.state]++;
  }
  const groups = [...byRepo.values()];
  // Within a repo: open PRs first, then newest first.
  for (const g of groups) g.prs.sort((a, b) => (a.state === b.state ? b.date.localeCompare(a.date) : a.state === 'open' ? -1 : 1));
  return groups;
}

// ML and AI repos, shown ahead of the rest so the top of the list matches the
// site's focus. Add a repo here to move it up.
const ML_REPOS = new Set([
  'usestrix/strix',
  'pandas-dev/pandas',
  'numpy/numpy',
  'statsmodels/statsmodels',
  'pytorch/pytorch',
  'NousResearch/hermes-agent',
]);
const isML = (g: RepoGroup) => Number(ML_REPOS.has(g.repo));

// Repos with merged PRs come first; within each part ML repos lead, then by stars.
export function rank(groups: RepoGroup[]): RepoGroup[] {
  return groups.sort(
    (a, b) => Number(b.merged > 0) - Number(a.merged > 0) || isML(b) - isML(a) || b.stars - a.stars,
  );
}

// Repos under this many stars aren't shown on the page (Ani's choice,
// 2026-12-24). The saved list keeps them, so their star counts stay known.
export const MIN_STARS = 1000;
export const shown = (groups: RepoGroup[]) => groups.filter((g) => g.stars >= MIN_STARS);

// What the visitor would see; used to skip re-rendering when nothing changed.
export const signature = (groups: RepoGroup[]) =>
  JSON.stringify(groups.map((g) => [g.repo, g.stars, g.prs.map((p) => [p.url, p.state, p.title])]));
