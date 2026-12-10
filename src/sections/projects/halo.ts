import { defineProject } from '../project';
import { FLOW, NEUTRAL, TAU, full, onSphere, type Gen } from '../../shapes/core';

// Halo: a glowing tilted ring, with two silk ribbons, one blue and one gold,
// twisting up from below and winding into it. Light runs up the ribbons and
// round the ring.

type V3 = [number, number, number];
const SCALE = 0.9;
const RING = { x: 0.25, y: 0.95, r: 1.05, squash: 0.55, roll: -0.22 };
const ringAt = (a: number, r = RING.r): V3 => {
  // A circle seen from a little above, then rolled so it sits at a slant.
  const x = Math.cos(a) * r, y = Math.sin(a) * r * RING.squash;
  const c = Math.cos(RING.roll), s = Math.sin(RING.roll);
  return [RING.x + x * c - y * s, RING.y + x * s + y * c, Math.sin(a) * r * 0.8];
};

// A smooth curve through control points (Catmull-Rom).
function spline(pts: V3[], t: number): V3 {
  const n = pts.length - 1;
  const f = Math.min(n - 1e-6, Math.max(0, t * n));
  const i = Math.floor(f), u = f - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  const out: V3 = [0, 0, 0];
  for (let k = 0; k < 3; k++)
    out[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u * u * u);
  return out;
}

const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const RIBBONS = [
  { tone: 0, twist: 2.6, pts: [[-2.3, -1.9, 0.4], [-1.0, -1.5, 0.7], [0.5, -1.0, -0.2], [-0.6, -0.25, -0.6], ringAt(Math.PI + 0.35), ringAt(Math.PI + 1.3)] as V3[] },
  { tone: 1, twist: -2.2, pts: [[1.6, -2.0, -0.4], [0.1, -1.55, 0.3], [-1.0, -0.75, 0.45], [0.95, -0.05, 0.4], ringAt(-0.15), ringAt(0.85)] as V3[] },
];

const halo: Gen = (n, rnd, putRaw) => {
  const put: typeof putRaw = (x, y, z, ...rest) => putRaw(x * SCALE, y * SCALE, z * SCALE, ...rest);
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;

  // Dust far around.
  const nFar = Math.floor(n * 0.05);
  for (let i = 0; i < nFar; i++) put(...onSphere(rnd, 2.8 + rnd() * 1.5), NEUTRAL);

  // The ring: a bright core, a softer band round it and a faint haze.
  const nRing = Math.floor(n * 0.28);
  for (let i = 0; i < nRing; i++) {
    const a = rnd() * TAU;
    const band = rnd();
    const spread = band < 0.55 ? 0.025 : band < 0.9 ? 0.07 : 0.17;
    const [x, y, z] = ringAt(a, RING.r + gauss() * spread);
    put(x, y + gauss() * spread * 0.6, z + gauss() * spread, band < 0.55 ? 0.7 : 0.45, FLOW, a / TAU);
  }

  // The ribbons: silk sheets that twist as they rise, drawn as fine fibres.
  const FIBRES = 9;
  for (;;) {
    const rb = RIBBONS[rnd() < 0.5 ? 0 : 1];
    const t = rnd() ** 0.85;
    const c = spline(rb.pts, t);
    const c2 = spline(rb.pts, Math.min(1, t + 0.01));
    const tan = norm([c2[0] - c[0], c2[1] - c[1], c2[2] - c[2]]);
    const n1 = norm(cross(tan, [0, 0, 1]));
    const n2 = cross(tan, n1);
    const ang = t * rb.twist * Math.PI;
    const dir: V3 = [n1[0] * Math.cos(ang) + n2[0] * Math.sin(ang), n1[1] * Math.cos(ang) + n2[1] * Math.sin(ang), n1[2] * Math.cos(ang) + n2[2] * Math.sin(ang)];
    // Wide at the bottom, narrowing as it winds into the ring.
    const width = 0.42 * (1 - t) ** 0.8 + 0.05;
    const fibre = Math.round((rnd() * 2 - 1) * FIBRES) / FIBRES;
    const s = (fibre + gauss() * 0.04) * width;
    const j = 0.012 + (1 - t) * 0.02;
    put(c[0] + dir[0] * s + gauss() * j, c[1] + dir[1] * s + gauss() * j, c[2] + dir[2] * s + gauss() * j,
      rb.tone + (rnd() - 0.5) * 0.12, FLOW, t * 1.4);
    if (full()) break;
  }
};

export default defineProject({
  id: 'halo',
  title: 'Halo',
  badge: 'Vision LLM',
  meta: 'Rust + React, 2026',
  summary:
    'Circle to Search for the desktop. Press a hotkey, drag over anything on screen, and Gemini’s answer streams in beside it, with follow-ups.',
  facts: [
    ['One gesture', 'hotkey, then drag over part of the screen'],
    ['Streamed', 'answers arrive over server-sent events'],
    ['Keyring', 'holds the API key, not a config file'],
  ],
  how: [
    'A Tauri 2 app with a React 19 interface and a Rust core.',
    'The selection goes to Gemini and the answer streams back as it is written.',
    'You can ask follow-up questions about the same selection.',
  ],
  result: 'Verified end to end on Linux, with Windows builds in progress. The clip shows it explaining a class in a code editor.',
  tags: ['Rust', 'Tauri', 'React', 'Gemini'],
  repo: 'https://github.com/aniyow07/Halo',
  media: {
    kind: 'video',
    src: './media/halo.mp4',
    poster: './media/halo-poster.jpg',
    alt: 'Halo explaining a piece of code selected on screen',
    ratio: '1280 / 800',
  },
  look: { bg: '#0a1a3c', c1: '#6fa8ff', c2: '#ffd66b', sway: 0.4 },
  shape: { gen: halo },
});
