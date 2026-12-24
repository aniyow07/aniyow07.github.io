import { defineProject } from '../project';
import { FLOW, NEUTRAL, LILAC, TAU, full, onSphere, type Gen } from '../../shapes/core';

// Morphe's logo: a red line and a green line run together into one lilac bar,
// with light flowing along both into it, like edits landing live.

type P2 = [number, number];
const bezier = (p0: P2, p1: P2, p2: P2, p3: P2, t: number): P2 => {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
};

const logo: Gen = (n, rnd, put) => {
  const R = 0.26; // stroke radius, as thick as the icon's
  const JOIN: P2 = [0.75, 0];
  const BAR_END = 1.75;
  // The two strokes mirror each other; the red one is on top.
  const stroke = (side: 1 | -1, t: number) =>
    bezier([-1.95, 1.15 * side], [-0.7, 1.18 * side], [-0.35, 0], JOIN, t);
  // A point inside a round tube around a centre line.
  const tube = (r: number): [number, number] => {
    const a = rnd() * TAU, d = r * Math.sqrt(rnd());
    return [Math.cos(a) * d, Math.sin(a) * d];
  };

  // Faint dust far around, so the logo floats in something.
  const nFar = Math.floor(n * 0.05);
  for (let i = 0; i < nFar; i++) put(...onSphere(rnd, 2.8 + rnd() * 1.4), NEUTRAL);

  // The bar: a capsule from the join to the right.
  const nBar = Math.floor(n * 0.12);
  for (let i = 0; i < nBar; i++) {
    const t = rnd();
    let x = JOIN[0] + t * (BAR_END - JOIN[0]);
    let [dy, dz] = tube(R);
    // Round the right end.
    if (x > BAR_END - R) {
      const over = x - (BAR_END - R);
      const k = Math.sqrt(Math.max(0, 1 - (over / R) ** 2));
      dy *= k;
      dz *= k;
    }
    put(x, dy, dz, LILAC, FLOW, 1 + t * 0.5);
  }

  for (;;) {
    const side = rnd() < 0.5 ? 1 : -1;
    const t = rnd();
    const [x, y] = stroke(side, t);
    const [x2, y2] = stroke(side, Math.min(1, t + 0.01));
    // Offset across the line, using its normal, and in depth.
    const len = Math.hypot(x2 - x, y2 - y) || 1;
    const nx = -(y2 - y) / len, ny = (x2 - x) / len;
    let [d, dz] = tube(R);
    // Round the left end.
    if (t < 0.04) {
      const k = Math.sqrt(Math.max(0, 1 - ((0.04 - t) / 0.04) ** 2));
      d *= k;
      dz *= k;
    }
    // Red on top, green below; both blend towards lilac just before the join.
    const tone = t > 0.82 && rnd() < (t - 0.82) / 0.18 ? LILAC : side === 1 ? 0 : 1;
    put(x + nx * d, y + ny * d, dz, tone, FLOW, t);
    if (full()) break;
  }
};

export default defineProject({
  id: 'morphe',
  size: 'compact',
  lead: 'Other things I built',
  title: 'Morphe',
  badge: 'Developer tool',
  meta: 'Rust + TypeScript',
  summary:
    'A desktop app that shows every change in a git repository the moment a file is saved. Keep it open beside your editor or a coding agent and watch each edit land as a diff.',
  facts: [
    ['150 ms', 'debounce on a single file watcher'],
    ['0', 'network requests, and no calls to the git CLI'],
    ['20,000', 'line diffs stay light, rendered in chunks'],
  ],
  how: [
    'A Tauri 2 app with a Rust backend that does all git work through libgit2.',
    'A saved file rescans only that path, and a commit or branch switch rescans only files whose fingerprint changed.',
    'It applies git’s own ignore rules and filters, so line-ending settings don’t make every file look changed.',
    'The frontend is plain TypeScript with no framework.',
    'Unified or side-by-side diffs with word-level highlights, a history timeline, a file tree at any commit, and eight themes.',
  ],
  result:
    'Files can be ticked as viewed, and the tick resets when the file changes again, so it works as a live review queue. Runs on Windows, macOS and Linux.',
  tags: ['Tauri', 'libgit2'],
  site: 'https://aniyow07.github.io/Morphe/',
  repo: 'https://github.com/aniyow07/Morphe',
  media: {
    kind: 'video',
    src: './media/morphe.mp4',
    poster: './media/morphe-poster.jpg',
    alt: 'Morphe opening a repository and stepping through diffs in its history',
    ratio: '1280 / 800',
    contrast: 1.22,
  },
  look: { bg: '#0c2219', c1: '#ff6b6b', c2: '#5dea9a', sway: 0.3 },
  shape: { gen: logo },
});
