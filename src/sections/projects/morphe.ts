import { defineProject } from '../project';
import { FLOW, REVEAL, BALL, NEUTRAL, TAU, PATH_SAMPLES, full, onSphere, type Gen } from '../../shapes/core';

// Side-by-side diff; the lines land one by one

const diff: Gen = (n, rnd, put) => {
  const rows = 18;
  type Kind = 'ctx' | 'del' | 'add' | 'mod';
  const kinds: Kind[] = ['ctx', 'ctx', 'del', 'mod', 'ctx', 'add', 'add', 'ctx', 'ctx', 'mod', 'ctx', 'del', 'add', 'ctx', 'ctx', 'add', 'mod', 'ctx'];
  const list = kinds.map((kind) => ({ kind, indent: Math.floor(rnd() * 3) * 0.14, len: 0.5 + rnd() * 1.0 }));
  const fold = (x: number, x0: number, side: number) => side * (x - x0 - 0.9) * -0.18; // like an open book
  const nFrame = Math.floor(n * 0.12);
  for (let i = 0; i < nFrame; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    const x0 = side === -1 ? -2.0 : 0.1;
    const t = rnd() * 2 - 1;
    const e = Math.floor(rnd() * 4);
    const x = x0 + (e === 0 ? 0 : e === 1 ? 1.9 : (t * 0.5 + 0.5) * 1.9);
    const y = e < 2 ? t * 1.65 : e === 2 ? 1.65 : -1.65;
    put(x, y, fold(x, x0, side), NEUTRAL);
  }
  for (;;) {
    const side = rnd() < 0.5 ? -1 : 1;
    const x0 = side === -1 ? -2.0 : 0.1;
    const k = Math.floor(rnd() * rows);
    const row = list[k];
    const shown = row.kind === 'ctx' || row.kind === 'mod' || (side === -1 ? row.kind === 'del' : row.kind === 'add');
    if (!shown) continue;
    const u = rnd();
    const x = x0 + 0.1 + row.indent + u * row.len;
    const y = 1.45 - (k / (rows - 1)) * 2.9;
    put(x, y + (rnd() - 0.5) * 0.04, fold(x, x0, side), row.kind === 'ctx' ? NEUTRAL : side === -1 ? 0 : 1,
      REVEAL, ((k + u * 0.8) / rows) * 0.95);
    if (full()) break;
  }
};

export default defineProject({
  id: 'morphe',
  title: 'Morphe',
  badge: 'Live diffs',
  meta: 'Rust + TypeScript, 2026',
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
  tags: ['Rust', 'Tauri', 'libgit2', 'TypeScript'],
  repo: 'https://github.com/aniyow07/Morphe',
  media: {
    kind: 'video',
    src: './media/morphe.mp4',
    poster: './media/morphe-poster.jpg',
    alt: 'Morphe opening a repository and stepping through diffs in its history',
    ratio: '1280 / 800',
  },
  look: { bg: '#0c2219', c1: '#ff6b6b', c2: '#5dea9a', sway: 0.3 },
  shape: { gen: diff },
});
