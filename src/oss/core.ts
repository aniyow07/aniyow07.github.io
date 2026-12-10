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

// Turn GitHub search results into merged PRs plus fresh, non-draft open ones.
export function parseSearch(items: any[], now = Date.now()): RepoPR[] {
  const cutoff = now - STALE_DAYS * 864e5;
  const prs: RepoPR[] = [];
  for (const i of items) {
    const mergedAt = i.pull_request?.merged_at;
    const open = i.state === 'open' && !i.draft && Date.parse(i.updated_at) >= cutoff;
    if (!mergedAt && !open) continue; // closed without merging, draft, or stale
    prs.push({
      repo: String(i.repository_url).replace('https://api.github.com/repos/', ''),
      title: i.title,
      url: i.html_url,
      state: mergedAt ? 'merged' : 'open',
      date: String(mergedAt ?? i.created_at).slice(0, 10),
    });
  }
  return prs;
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

// What the visitor would see; used to skip re-rendering when nothing changed.
export const signature = (groups: RepoGroup[]) =>
  JSON.stringify(groups.map((g) => [g.repo, g.stars, g.prs.map((p) => [p.url, p.state, p.title])]));
