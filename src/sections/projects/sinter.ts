import { defineProject } from '../project';
import { FLOW, STILL, NEUTRAL, TAU, full, onSphere, type Gen } from '../../shapes/core';

// A song splitting into stems: the mixed song as waveform bars on the left
// forks into four stem lines (vocals, drums, bass, other), each with its own
// rhythm, and each stem runs into its row of sampler pads on the right, some
// of them lit. Everything is thin lines, so the shape stays sharp; light runs
// left to right, from the song into the pads.

interface Seg { x0: number; y0: number; x1: number; y1: number; tone: number; kind: number; p0: number; p1: number; w: number; bright: number }

const SCALE = 1.0; // the whole shape, relative to its natural size
// The mixed song. Bars sit well apart: a particle is about 0.03 wide, so
// closer bars merge into one blur.
const SONG_X0 = -1.95, SONG_X1 = -1.05, BARS = 11;
const FORK_X = -0.88; // where the song splits
const STEM_X1 = 0.14; // where the stems reach the pads
const PAD_X0 = 0.26, PAD_W = 0.46, PAD_H = 0.44, PAD_GAP = 0.1, COLS = 3, PAD_R = 0.055;
const ROWS_Y = [0.9, 0.3, -0.3, -0.9]; // vocals, drums, bass, other
const STEM_TONE = [1, 0.72, 0.45, 0.2];
// Which pads are lit, per row: a mashup in progress.
const LIT = [[1, 0, 0], [0, 1, 0], [0, 1, 0], [0, 0, 1]];

const sinter: Gen = (n, rnd, putRaw) => {
  const put: typeof putRaw = (x, y, z, ...rest) => putRaw(x * SCALE, y * SCALE, z * SCALE, ...rest);
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const segs: Seg[] = [];
  const line = (x0: number, y0: number, x1: number, y1: number, tone: number, o: Partial<Seg> = {}) =>
    segs.push({ x0, y0, x1, y1, tone, kind: STILL, p0: 0, p1: 0, w: 0.006, bright: 1, ...o });
  const flowLine = (x0: number, y0: number, x1: number, y1: number, tone: number, o: Partial<Seg> = {}) =>
    line(x0, y0, x1, y1, tone, { kind: FLOW, p0: x0, p1: x1, ...o });

  // The song: waveform bars, phrases with a beat on top.
  for (let i = 0; i < BARS; i++) {
    const u = i / (BARS - 1);
    const x = SONG_X0 + u * (SONG_X1 - SONG_X0);
    const phrase = 0.55 + 0.45 * Math.sin(u * TAU * 1.5 + 0.6) ** 2;
    const beat = 0.55 + 0.45 * Math.abs(Math.sin(u * TAU * 4.5));
    const a = Math.max(0.03, 0.62 * phrase * beat * Math.min(1, u * 5 + 0.15, (1 - u) * 5 + 0.35));
    flowLine(x, -a, x, a, 0.5 + a * 0.6, { p0: x, p1: x, w: 0.004, bright: 0.32 });
  }
  // The song's line into the fork, and a small ring where it splits.
  flowLine(SONG_X1 + 0.03, 0, FORK_X - 0.07, 0, 0.6, { bright: 1.5 });
  for (let k = 0; k < 16; k++) {
    const a0 = (k / 16) * TAU, a1 = ((k + 1) / 16) * TAU;
    line(FORK_X + Math.cos(a0) * 0.07, Math.sin(a0) * 0.07, FORK_X + Math.cos(a1) * 0.07, Math.sin(a1) * 0.07, 1, { w: 0.005, bright: 1.3 });
  }

  // The stems: one line each, easing out to its row and taking on its own rhythm.
  const wave = (s: number, u: number) => {
    if (s === 0) return 0.06 * Math.sin(u * TAU * 3.2) * (0.6 + 0.4 * Math.sin(u * TAU * 1.1)); // vocals: smooth
    if (s === 1) { const f = (u * 7) % 1; return 0.09 * Math.exp(-f * 9) * Math.sin(f * TAU * 4); } // drums: hits
    if (s === 2) return 0.07 * Math.sin(u * TAU * 1.6); // bass: slow and wide
    return 0.035 * (Math.sin(u * TAU * 9) + 0.6 * Math.sin(u * TAU * 5.3)); // other: busy
  };
  const STEPS = 160;
  for (let s = 0; s < 4; s++) {
    let px = 0, py = 0;
    for (let k = 0; k <= STEPS; k++) {
      const u = k / STEPS;
      const x = FORK_X + 0.07 + u * (STEM_X1 - FORK_X - 0.07);
      const bend = Math.min(1, u / 0.45);
      const y = ROWS_Y[s] * (bend * bend * (3 - 2 * bend)) + wave(s, u) * Math.min(1, Math.max(0, (u - 0.3) / 0.25));
      if (k > 0) flowLine(px, py, x, y, STEM_TONE[s], { w: 0.0055, bright: 1.8 });
      px = x; py = y;
    }
  }

  // The pads: a rounded outline each; lit ones brighter, with a waveform and a playhead.
  const padX = (c: number) => PAD_X0 + c * (PAD_W + PAD_GAP);
  const roundRect = (x0: number, y0: number, w: number, h: number, r: number, tone: number, bright: number) => {
    const pts: [number, number][] = [];
    const corners: [number, number, number][] = [
      [x0 + w - r, y0 + h - r, 0], [x0 + r, y0 + h - r, Math.PI / 2],
      [x0 + r, y0 + r, Math.PI], [x0 + w - r, y0 + r, (3 * Math.PI) / 2],
    ];
    for (const [ox, oy, a0] of corners)
      for (let k = 0; k <= 5; k++) pts.push([ox + Math.cos(a0 + (k / 5) * (Math.PI / 2)) * r, oy + Math.sin(a0 + (k / 5) * (Math.PI / 2)) * r]);
    for (let k = 0; k < pts.length; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[(k + 1) % pts.length];
      line(ax, ay, bx, by, tone, { bright, w: 0.005 });
    }
  };
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < COLS; c++) {
      const x0 = padX(c), y0 = ROWS_Y[r] - PAD_H / 2;
      const lit = LIT[r][c] === 1;
      roundRect(x0, y0, PAD_W, PAD_H, PAD_R, lit ? 0.95 : STEM_TONE[r] * 0.5, lit ? 0.8 : 0.28);
      // Lit pads show a few waveform bars, spaced so they stay apart.
      const bars = lit ? 5 : 0;
      for (let b = 0; b < bars; b++) {
        const u = (b + 0.5) / bars;
        const x = x0 + 0.05 + u * (PAD_W - 0.1);
        const a = 0.025 + Math.abs(wave(r, u * 0.9 + c * 0.13)) * 0.9 + 0.03 * Math.abs(Math.sin(u * 17 + c));
        const h = Math.min(PAD_H * 0.32, a);
        const cy = ROWS_Y[r] + 0.02;
        flowLine(x, cy - h, x, cy + h, 1, { p0: x, p1: x, w: 0.004, bright: 0.55 });
      }
      if (lit) {
        // The playhead bar along the bottom, partway through.
        const by = y0 + 0.055, played = 0.25 + 0.5 * ((r * 7 + c * 3) % 5) / 5;
        line(x0 + 0.05, by, x0 + PAD_W - 0.05, by, NEUTRAL, { bright: 0.25, w: 0.004 });
        line(x0 + 0.05, by, x0 + 0.05 + played * (PAD_W - 0.1), by, 1, { w: 0.006 });
        line(x0 + 0.05 + played * (PAD_W - 0.1), by - 0.03, x0 + 0.05 + played * (PAD_W - 0.1), by + 0.03, 1, { w: 0.006 });
      }
    }

  const weight = segs.map((g) => (Math.hypot(g.x1 - g.x0, g.y1 - g.y0) + 0.004) * g.bright);
  const total = weight.reduce((a, b) => a + b, 0);
  const pick = () => {
    let r = rnd() * total;
    for (let i = 0; i < segs.length; i++) if ((r -= weight[i]) <= 0) return segs[i];
    return segs[segs.length - 1];
  };

  // Dust far around.
  const nFar = Math.floor(n * 0.04);
  for (let i = 0; i < nFar; i++) put(...onSphere(rnd, 2.8 + rnd() * 1.5), NEUTRAL);

  for (;;) {
    const g = pick();
    const t = rnd();
    put(g.x0 + (g.x1 - g.x0) * t + gauss() * g.w, g.y0 + (g.y1 - g.y0) * t + gauss() * g.w, gauss() * g.w,
      g.tone, g.kind, g.p0 + (g.p1 - g.p0) * t);
    if (full()) break;
  }
};

export default defineProject({
  id: 'sinter',
  title: 'Sinter',
  badge: 'Audio ML',
  meta: 'C++20, 2026',
  summary:
    'Runs Mel-RoFormer and Demucs source-separation models on the GPU through ONNX Runtime to split any song into vocals, drums, bass and other stems, then lets you mash songs together live on a sampler pad grid.',
  facts: [
    ['~3 min', 'to split a full song on an RTX 5050'],
    ['~20%', 'faster splits after A/B testing two models'],
    ['10 min', 'jam tests with no audio dropouts'],
  ],
  how: [
    'Stem separation runs in C++ on ONNX Runtime with CUDA. Mel-RoFormer pulls the vocals, Demucs splits the instrumental, and leftover voice gets folded back into the vocal stem.',
    'Music analysis finds tempo, beats, key and song sections, which drive automatic key matching, half or double time sync, and which song leads.',
    'A real-time engine mixes 8 slots with beat-locked stutter, rolls, scene switching and vocal crossfades.',
  ],
  result:
    'Switching from BS-RoFormer to Mel-RoFormer after A/B listening tests cut split time by about 20% with no loss in quality.',
  tags: ['C++20', 'ONNX Runtime', 'CUDA', 'Mel-RoFormer', 'Demucs', 'Audio DSP'],
  repo: 'https://aniyow07.github.io/Sinter-site/',
  linkLabel: 'Sinter’s website',
  media: {
    kind: 'video',
    src: './media/sinter.mp4',
    poster: './media/sinter-poster.jpg',
    alt: 'Sinter mashing up stems from three songs live on its pad grid',
    ratio: '1280 / 800',
  },
  look: { bg: '#1f1208', c1: '#ff5a1f', c2: '#ffd9a8', sway: 0.3 },
  shape: { gen: sinter, tiltX: -0.06 },
});
