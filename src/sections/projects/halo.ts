import { defineProject } from '../project';
import { FLOW, REVEAL, BALL, NEUTRAL, TAU, PATH_SAMPLES, full, onSphere, type Gen } from '../../shapes/core';

// Halo: light circles the ring, the answer streams in below

const halo: Gen = (n, rnd, put) => {
  const nRing = Math.floor(n * 0.42);
  const cr = Math.cos(1.25), sr = Math.sin(1.25);
  for (let i = 0; i < nRing; i++) {
    const u = rnd();
    const a = u * TAU, b = rnd() * TAU, r = 0.055 * Math.sqrt(rnd());
    const x = Math.cos(a) * (1.35 + r * Math.cos(b));
    const y0 = r * Math.sin(b);
    const z0 = Math.sin(a) * (1.35 + r * Math.cos(b));
    put(x, 0.95 + y0 * cr - z0 * sr * 0.32, y0 * sr + z0 * cr, 1, FLOW, u);
  }
  const W = 1.25, H = 0.75, cy = -0.45;
  const nRect = Math.floor(n * 0.3);
  for (let i = 0; i < nRect; i++) {
    const per = rnd() * (4 * W + 4 * H);
    if (Math.floor(per / 0.11) % 2) { i--; continue; }
    let x: number, y: number;
    if (per < 2 * W) { x = -W + per; y = H; }
    else if (per < 2 * W + 2 * H) { x = W; y = H - (per - 2 * W); }
    else if (per < 4 * W + 2 * H) { x = W - (per - 2 * W - 2 * H); y = -H; }
    else { x = -W; y = -H + (per - 4 * W - 2 * H); }
    put(x + (rnd() - 0.5) * 0.015, cy + y + (rnd() - 0.5) * 0.015, 0, 0);
  }
  const lines = [0.9, 0.6, 0.75, 0.4, 0.82, 0.5];
  for (;;) {
    const k = Math.floor(rnd() * lines.length);
    const u = rnd();
    put(-W + 0.18 + u * (2 * W - 0.36) * lines[k], cy + H - 0.2 - k * 0.22 + (rnd() - 0.5) * 0.03, -0.05,
      NEUTRAL, REVEAL, ((k + u) / lines.length) * 0.95);
    if (full()) break;
  }
};

export default defineProject({
  id: 'halo',
  title: 'Halo',
  badge: 'Gemini',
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
  result: 'The first phase works end to end. The clip shows it explaining a class in a code editor.',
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
  shape: { gen: halo, tiltX: 0.1 },
});
