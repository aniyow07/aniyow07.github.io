# Portfolio (3D)

Sai Anirudh's main portfolio: a one-page site where a particle field reshapes
for each section as you scroll. Built with Vite, TypeScript and three.js.

The gamified version, with projects as planets, lives at
<https://aniyow07.github.io/portfolio-v3/> and is linked from the contact
section (`site.links.solarSystem`).

## Run

```
npm install
npm run dev      # http://localhost:5180
npm run build    # type-check, then build to dist/
```

## Where things live

| Path | What it is |
| --- | --- |
| `src/site.ts` | Name, intro, links (resume, GitHub, solar-system site) |
| `src/sections/index.ts` | The page's sections, top to bottom. Change the order here. |
| `src/sections/projects/*.ts` | One file per project: text, colours, particle shape, clip |
| `src/sections/open-source.ts` | Open source PRs: top 3 repos, the rest behind "See all" |
| `src/contributions.json` | PR list saved at build time, shown until the live GitHub fetch returns |
| `src/oss/core.ts`, `scripts/fetch-contributions.ts` | Open source rules and the build-time fetch |
| `src/scene/` | The 3D scene: `index.ts` runs it, `shaders.ts` holds the GLSL, `screens.ts` the floating project screens, `placement.ts` where each shape sits, `quality.ts` how it lightens itself on slow machines |
| `src/stages.ts` | How sections map to the scene's stages |
| `src/ui/*.ts` | Extras on wide screens: PR nodes, full-size clips, the name breaking into dots, the Halo demo |
| `public/404.html` | Sends links to the old site's `/work/<id>/` and `/open-source/` pages to the matching section |

Projects are `size: 'flagship'` (tall, big type: Archon, Sinter, AgentReel,
LocalWM) or `size: 'compact'` (shorter, smaller type). Open source hides repos
under 1,000 stars (`MIN_STARS` in `src/oss/core.ts`).

## Open source data

Works like the original site. Filtering and ranking rules live in
`src/oss/core.ts` and are shared by two places:

- `scripts/fetch-contributions.ts` runs before every build (`npm run build`, or
  `npm run contributions` on its own). It fetches the PRs and star counts from
  GitHub and saves them to `src/contributions.json`. If GitHub can't be reached,
  the saved file is kept.
- In the browser, `src/sections/open-source.ts` asks GitHub for the current PRs,
  reuses the built star counts (looking up only repos that are new since the
  build), caches the result for 10 minutes and redraws only if something changed.

The deploy workflow rebuilds every hour, so a new PR or a merge appears without
any manual step.

## Deploy

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every
push to `main` and every hour. `vite.config.ts` uses a relative base, so the same build works
at the root URL or under a sub-path.
