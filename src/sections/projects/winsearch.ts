import { defineProject } from '../project';
import { FLOW, REVEAL, BALL, NEUTRAL, TAU, PATH_SAMPLES, full, onSphere, type Gen } from '../../shapes/core';

// Magnifier; the rows of filenames type themselves in

const lens: Gen = (n, rnd, put) => {
  const cx = -0.25, cy = 0.3, R = 1.2;
  const nRing = Math.floor(n * 0.3);
  for (let i = 0; i < nRing; i++) {
    const a = rnd() * TAU, b = rnd() * TAU, r = 0.06 * Math.sqrt(rnd());
    put(cx + Math.cos(a) * (R + r * Math.cos(b)), cy + Math.sin(a) * (R + r * Math.cos(b)), r * Math.sin(b), 0.1);
  }
  const nHandle = Math.floor(n * 0.14);
  for (let i = 0; i < nHandle; i++) {
    const t = R + 0.08 + rnd() * 1.15;
    const a = rnd() * TAU, r = 0.085 * Math.sqrt(rnd());
    const d = Math.SQRT1_2;
    put(cx + d * t + Math.cos(a) * r * d, cy - d * t + Math.cos(a) * r * d, Math.sin(a) * r, 0.1);
  }
  const rows = 15;
  const lengths = Array.from({ length: rows }, () => 0.35 + rnd() * 0.65);
  const hit = new Set([3, 4, 8, 12]);
  for (;;) {
    const k = Math.floor(rnd() * rows);
    const u = rnd();
    const y = cy + R * 0.82 - (k / (rows - 1)) * R * 1.64;
    const half = Math.sqrt(Math.max(0, (R * 0.9) ** 2 - (y - cy) ** 2));
    put(cx - half + u * 2 * half * lengths[k], y + (rnd() - 0.5) * 0.035, -0.12 + (rnd() - 0.5) * 0.02,
      hit.has(k) ? 1 : NEUTRAL, REVEAL, ((k + u) / rows) * 0.95);
    if (full()) break;
  }
};

export default defineProject({
  id: 'winsearch',
  title: 'Winsearch',
  badge: '1–30 ms',
  meta: 'Rust, 2026',
  summary:
    'Filename search for Windows that never scans the disk. Finds anything across 1.6 million files in milliseconds, with a preview pane for PDFs, Office files and code.',
  facts: [
    ['1–30 ms', 'per query'],
    ['1,607,977', 'entries in the benchmark index'],
    ['44.2 s', 'to build the first full index'],
  ],
  how: [
    'Written in Rust, with the index stored in SQLite and searched with trigrams, so any part of a filename matches.',
    'It builds the index once, then answers from it instead of scanning the disk on every query.',
    'Runs entirely on your machine, without admin rights.',
  ],
  result: 'The index for 1.6 million entries is 796 MB on disk and queries come back in 1 to 30 ms.',
  tags: ['Rust', 'SQLite', 'Search'],
  repo: 'https://github.com/aniyow07/Winsearch',
  media: {
    kind: 'video',
    src: './media/winsearch.mp4',
    poster: './media/winsearch-poster.jpg',
    alt: 'Winsearch finding files as you type',
    ratio: '1280 / 800',
  },
  look: { bg: '#06262c', c1: '#3fd6c6', c2: '#f1ffd6', sway: 0.35 },
  shape: { gen: lens },
});
