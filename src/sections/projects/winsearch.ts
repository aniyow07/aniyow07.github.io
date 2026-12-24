import { defineProject } from '../project';
import { FLOW, STILL, NEUTRAL, TAU, full, onSphere, type Gen } from '../../shapes/core';

// A file explorer mid-search: a search bar on top, one folder tree below
// it, and the matching file's row lit up. Light runs down the connectors.

interface Seg { x0: number; y0: number; x1: number; y1: number; z: number; w: number; tone: number; kind: number; p0: number; p1: number }
interface Node { folder: boolean; kids: Node[] }

const SCALE = 1.05; // the whole shape, relative to its natural size
const GAP = 0.17, INDENT = 0.26, MAX_ROWS = 15;
const LEFT = -1.3, RIGHT = 1.4, TOP = 1.1;

const explorer: Gen = (n, rnd, putRaw) => {
  const put: typeof putRaw = (x, y, z, ...rest) => putRaw(x * SCALE, y * SCALE, z * SCALE, ...rest);
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const segs: Seg[] = [];
  const line = (x0: number, y0: number, x1: number, y1: number, tone: number, w = 0.008, kind = STILL, p0 = 0, p1 = 0, z = 0) =>
    segs.push({ x0, y0, x1, y1, z, w, tone, kind, p0, p1 });
  // A rounded rectangle's outline, as short straight pieces.
  const roundRect = (cx: number, cy: number, w: number, h: number, r: number, tone: number) => {
    const pts: [number, number][] = [];
    const corners: [number, number, number][] = [
      [cx + w / 2 - r, cy + h / 2 - r, 0], [cx - w / 2 + r, cy + h / 2 - r, Math.PI / 2],
      [cx - w / 2 + r, cy - h / 2 + r, Math.PI], [cx + w / 2 - r, cy - h / 2 + r, (3 * Math.PI) / 2],
    ];
    for (const [ox, oy, a0] of corners)
      for (let k = 0; k <= 6; k++) pts.push([ox + Math.cos(a0 + (k / 6) * (Math.PI / 2)) * r, oy + Math.sin(a0 + (k / 6) * (Math.PI / 2)) * r]);
    for (let k = 0; k < pts.length; k++) {
      const [x0, y0] = pts[k], [x1, y1] = pts[(k + 1) % pts.length];
      line(x0, y0, x1, y1, tone, 0.008);
    }
  };

  // The search bar: a rounded box, a small magnifier and the typed query.
  const SB = TOP + 0.4;
  roundRect(0.05, SB, RIGHT - LEFT, 0.3, 0.15, 0.25);
  const mx = LEFT + 0.2, my = SB + 0.01;
  for (let k = 0; k < 12; k++) {
    const a0 = (k / 12) * TAU, a1 = ((k + 1) / 12) * TAU;
    line(mx + Math.cos(a0) * 0.055, my + Math.sin(a0) * 0.055, mx + Math.cos(a1) * 0.055, my + Math.sin(a1) * 0.055, 0.6);
  }
  line(mx + 0.04, my - 0.04, mx + 0.09, my - 0.09, 0.6, 0.01);
  line(mx + 0.17, SB, mx + 0.75, SB, 1, 0.014); // the query
  line(mx + 0.82, SB + 0.07, mx + 0.82, SB - 0.07, 1, 0.006); // the caret

  // The tree: a root folder whose first folders are open.
  const makeDir = (depth: number, count: number): Node[] =>
    Array.from({ length: count }, (_, i) => {
      const folder = depth > 0 && (i === 0 || rnd() < 0.4);
      return { folder, kids: folder ? makeDir(depth - 1, 2 + Math.floor(rnd() * 2)) : [] };
    });
  interface Row { node: Node; depth: number; parent: number }
  const rows: Row[] = [];
  const flatten = (nodes: Node[], depth: number, parent: number) => {
    for (const node of nodes) {
      if (rows.length >= MAX_ROWS) return;
      rows.push({ node, depth, parent });
      flatten(node.kids, depth + 1, rows.length - 1);
    }
  };
  flatten([{ folder: true, kids: makeDir(3, 4) }], 0, -1);
  const rowX = (r: Row) => LEFT + 0.1 + r.depth * INDENT;
  const rowY = (i: number) => TOP - i * GAP;
  // The match: a file a few levels down, in the lower half.
  let match = rows.findIndex((r, i) => i >= rows.length * 0.5 && !r.node.folder && r.depth >= 2);
  if (match < 0) match = rows.map((r) => !r.node.folder).lastIndexOf(true);
  const onPath = new Set<number>();
  for (let i = match; i >= 0; i = rows[i].parent) onPath.add(i);

  rows.forEach((r, i) => {
    const x = rowX(r), y = rowY(i);
    const lit = i === match;
    if (r.parent >= 0) {
      // Connector: down from under the parent's icon, then across to this one.
      const px = rowX(rows[r.parent]), py = rowY(r.parent) - 0.08;
      const hot = onPath.has(i);
      const down = py - y, p = r.parent * 0.3;
      line(px, py, px, y, hot ? 0.55 : 0.05, hot ? 0.011 : 0.007, FLOW, p, p + down * 0.6);
      line(px, y, x - 0.1, y, hot ? 0.55 : 0.05, hot ? 0.011 : 0.007, FLOW, p + down * 0.6, p + down * 0.6 + 0.1);
    }
    // The icon.
    const it = lit ? 1 : r.node.folder ? 0.35 : 0.12;
    if (r.node.folder) {
      const l = x - 0.1, rr = x + 0.1, b = y - 0.06, t = y + 0.05;
      line(l, b, rr, b, it); line(l, b, l, t + 0.025, it); line(rr, b, rr, t, it);
      line(l, t + 0.025, l + 0.08, t + 0.025, it); line(l + 0.08, t + 0.025, l + 0.1, t, it); line(l + 0.1, t, rr, t, it);
    } else {
      const l = x - 0.065, rr = x + 0.065, b = y - 0.08, t = y + 0.08, c = 0.04;
      line(l, b, rr, b, it); line(l, b, l, t, it); line(rr, b, rr, t - c, it);
      line(l, t, rr - c, t, it); line(rr - c, t, rr, t - c, it);
    }
    // The name, as a dash of text; folders' names a touch brighter.
    const len = 0.25 + rnd() * 0.55;
    line(x + 0.16, y, Math.min(RIGHT - 0.1, x + 0.16 + len), y, lit ? 1 : r.node.folder ? 0.2 : NEUTRAL, lit ? 0.016 : 0.012);
  });

  const weight = segs.map((g) => Math.hypot(g.x1 - g.x0, g.y1 - g.y0) + 0.004);
  const total = weight.reduce((a, b) => a + b, 0);
  const pick = () => {
    let r = rnd() * total;
    for (let i = 0; i < segs.length; i++) if ((r -= weight[i]) <= 0) return segs[i];
    return segs[segs.length - 1];
  };

  // Dust far around.
  const nFar = Math.floor(n * 0.04);
  for (let i = 0; i < nFar; i++) put(...onSphere(rnd, 2.8 + rnd() * 1.5), NEUTRAL);

  // The highlight behind the matching row, softly filled and slightly behind.
  const hy = rowY(match), hx0 = rowX(rows[match]) - 0.16;
  const nHi = Math.floor(n * 0.09);
  for (let i = 0; i < nHi; i++) {
    const x = hx0 + rnd() * (RIGHT - hx0), y = hy + (rnd() - 0.5) * 0.19;
    put(x, y, -0.04 + (rnd() - 0.5) * 0.02, 0.5, FLOW, 6 + x * 0.3);
  }

  for (;;) {
    const g = pick();
    const t = rnd();
    put(g.x0 + (g.x1 - g.x0) * t + gauss() * g.w, g.y0 + (g.y1 - g.y0) * t + gauss() * g.w, g.z + gauss() * g.w,
      g.tone, g.kind, g.p0 + (g.p1 - g.p0) * t);
    if (full()) break;
  }
};

export default defineProject({
  id: 'winsearch',
  size: 'compact',
  title: 'Winsearch',
  badge: 'Search',
  meta: 'Rust',
  summary:
    'Filename search for Windows that indexes once instead of scanning the disk on every search. Finds anything across 1.6 million files in milliseconds, with a preview pane for PDFs, Office files and code.',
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
  tags: ['SQLite', 'Trigram search'],
  repo: 'https://github.com/aniyow07/Winsearch',
  media: {
    kind: 'video',
    src: './media/winsearch.mp4',
    poster: './media/winsearch-poster.jpg',
    alt: 'Winsearch finding files as you type',
    ratio: '1280 / 800',
  },
  look: { bg: '#06262c', c1: '#3fd6c6', c2: '#f1ffd6', sway: 0.35 },
  shape: { gen: explorer, tiltX: -0.08 },
});
