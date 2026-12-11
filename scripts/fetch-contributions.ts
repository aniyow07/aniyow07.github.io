// Runs before every build: asks GitHub for the current open source PRs and
// their repos' star counts, and saves them to src/contributions.json, which
// the page ships with. The deploy workflow rebuilds hourly, so new PRs and
// merges show up on their own. If GitHub can't be reached, the last saved
// file is kept. In CI, GITHUB_TOKEN lifts GitHub's rate limit.
import { readFile, writeFile } from 'node:fs/promises';
import { SEARCH_URL, group, parseSearch, rank, repoUrl, type RepoGroup } from '../src/oss/core.ts';

const SNAPSHOT = new URL('../src/contributions.json', import.meta.url);

const headers: Record<string, string> = { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-build' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function main() {
  let known = new Map<string, number>();
  try {
    known = new Map((JSON.parse(await readFile(SNAPSHOT, 'utf8')) as RepoGroup[]).map((g) => [g.repo, g.stars]));
  } catch {}

  const get = (url: string) => fetch(url, { headers });
  const res = await get(SEARCH_URL);
  if (!res.ok) throw new Error(`search returned ${res.status}`);
  const groups = group(await parseSearch((await res.json()).items, get));

  // Star counts; a failed lookup keeps the last known count.
  await Promise.all(groups.map(async (g) => {
    g.stars = known.get(g.repo) ?? 0;
    try {
      const r = await fetch(repoUrl(g.repo), { headers });
      if (r.ok) g.stars = (await r.json()).stargazers_count ?? g.stars;
    } catch {}
  }));

  rank(groups);
  await writeFile(SNAPSHOT, JSON.stringify(groups, null, 2) + '\n');
  const merged = groups.reduce((n, g) => n + g.merged, 0), open = groups.reduce((n, g) => n + g.open, 0);
  console.log(`contributions: ${groups.length} repos, ${merged} merged, ${open} open`);
}

main().catch((e) => console.warn(`contributions: kept the saved list (${e.message})`));
