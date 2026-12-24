import { defineProject } from '../project';
import { FLOW, REVEAL, SWAY, NEUTRAL, TAU, full, onSphere, type Gen } from '../../shapes/core';

// Looking down the aisle of a Mumbai local at midnight, in one-point
// perspective, drawn in clean lines of light. The coach is built in bays: each
// has a window on both walls, a rib across the curved roof, a warm tube light
// and a ring handle on each rail, and the handles sway with the train. Seats
// run along both walls, and on the left is the open doorway with its pole,
// rain falling past it. Further back the lines thin out into the dark, and only
// the lights carry on. When the section comes into view the coach forms out of
// noise, near end first.

/** A point in the coach: x across, y up (eye level is 0), d into the distance (0 to 1). */
type P3 = [number, number, number];
interface Seg {
  a: P3;
  b: P3;
  /** How many points it gets for its size on screen: its brightness. */
  bright: number;
  tone: number;
  /** For a handle: the height of the rail it swings from. */
  pivot?: number;
}

const SCALE = 2.1; // the whole drawing, relative to its natural size
const PERSP = 4.8; // how fast things shrink with distance
// A little real depth, so it turns slightly as it sways. Much more, and the
// perspective leans whenever the shape is seen from the side.
const DEPTH_Z = 0.18;
const W = 1; // half the coach's width
const FLOOR = -1.25, SEAT = -0.7, SILL = -0.1, WIN_MID = 0.2, WIN_TOP = 0.46, WALL_TOP = 0.56, CEIL = 0.88;
const BAY = 0.1; // windows, roof ribs, lights and handles repeat every bay
const NEAR = 0, FAR = 1; // where lines down the coach start and end: the near end is the first rib
const SEAT_X = W - 0.26, SEAT_LOW = SEAT - 0.24; // the front of the seats along the walls
const RAIL = { x: 0.44, y: 0.74 }; // the two handle rails
const STRAP = 0.14, RING = 0.05;
const SWING = 0.12; // how far the handles swing
const FLICKER = 3; // which tube light flickers, counting from the near end
const DOOR = { d0: 0, d1: 0.15 }; // the open doorway on the left wall, at the near end, floor to window top

// Tones: 0 is the cold white-blue of the coach, 1 the warm tube lights.
const T = { line: 0.05, door: 0.1, light: 1 };

const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const scaleAt = (d: number) => 1 / (1 + PERSP * d);
const project = (x: number, y: number, d: number): P3 => {
  const s = scaleAt(d);
  return [x * s, y * s, -d * DEPTH_Z];
};
// How much of the coach is left at a depth: it dims gently, then fades out.
const keepAt = (d: number) => (1 - 0.4 * smooth(0, 0.5, d)) * (1 - 0.92 * smooth(0.45, 0.95, d));
// Pieces across the coach (posts, ribs, handles, seat dividers) dim a little with distance too.
const fadeAt = (d: number) => 1 - 0.5 * smooth(0.1, 0.6, d);
// How far a point lands from the middle of the drawing; the drawing fades out past ~0.85.
const edge = (px: number, py: number) => Math.hypot(px, (py + 0.12) / 1.05);

const localwm: Gen = (n, rnd, putRaw) => {
  const put: typeof putRaw = (x, y, z, ...rest) => putRaw(x * SCALE, y * SCALE, z * SCALE, ...rest);
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const segs: Seg[] = [];
  const seg = (a: P3, b: P3, bright: number, tone = T.line, pivot?: number) => segs.push({ a, b, bright, tone, pivot });
  const inDoor = (d: number) => d > DOOR.d0 - 0.015 && d < DOOR.d1 + 0.015;

  // ---- The coach, as straight pieces ----

  // Down both walls: the floor's edge, the window band with its middle bar, and
  // where the roof starts. On the left the sill and the bar stop at the doorway;
  // the window top carries on as the top of the door.
  for (const x of [-W, W]) {
    seg([x, FLOOR, NEAR], [x, FLOOR, FAR], 1);
    seg([x, WIN_TOP, NEAR], [x, WIN_TOP, FAR], 0.8);
    seg([x, WALL_TOP, NEAR], [x, WALL_TOP, FAR], 0.55);
    for (const [y, b] of [[SILL, 0.8], [WIN_MID, 0.3]] as const) {
      if (x < 0) {
        if (DOOR.d0 > NEAR) seg([x, y, NEAR], [x, y, DOOR.d0], b);
        seg([x, y, DOOR.d1], [x, y, FAR], b);
      } else seg([x, y, NEAR], [x, y, FAR], b);
    }
  }
  // A window post at the end of every bay, as far as the windows can still be told apart.
  for (let k = 0; k * BAY <= 0.5 + 1e-6; k++) {
    const d = k * BAY;
    for (const x of [-W, W]) if (x > 0 || !inDoor(d)) seg([x, SILL, d], [x, WIN_TOP, d], 0.6 * fadeAt(d));
  }
  // A rib across the curved roof at the end of every bay.
  for (let k = 0; k * BAY <= 0.5 + 1e-6; k++) {
    const d = k * BAY, steps = 20;
    for (let j = 0; j < steps; j++) {
      const a0 = (j / steps) * Math.PI, a1 = ((j + 1) / steps) * Math.PI;
      const p0: P3 = [-W * Math.cos(a0), WALL_TOP + (CEIL - WALL_TOP) * Math.sin(a0), d];
      const p1: P3 = [-W * Math.cos(a1), WALL_TOP + (CEIL - WALL_TOP) * Math.sin(a1), d];
      seg(p0, p1, 0.45 * fadeAt(d));
    }
  }
  // The doorway's two sides, and the pole in the middle of it that people hold on to.
  seg([-W, FLOOR, DOOR.d0], [-W, WIN_TOP, DOOR.d0], 1.3, T.door);
  seg([-W, FLOOR, DOOR.d1], [-W, WIN_TOP, DOOR.d1], 1.3, T.door);
  seg([-W + 0.04, FLOOR, (DOOR.d0 + DOOR.d1) / 2], [-W + 0.04, WIN_TOP, (DOOR.d0 + DOOR.d1) / 2], 0.8, T.door);

  // Seats along both walls, in outline: the front edge, the bottom of the front,
  // and a divider at the end of every bay. On the left they start after the doorway.
  for (const sx of [-1, 1]) {
    const x = sx * SEAT_X, d0 = sx < 0 ? DOOR.d1 + 0.05 : 0;
    seg([x, SEAT, d0], [x, SEAT, FAR], 0.75);
    seg([x, SEAT_LOW, d0], [x, SEAT_LOW, FAR], 0.4);
    if (d0 > 0) {
      seg([x, SEAT, d0], [x, SEAT_LOW, d0], 0.6);
      seg([x, SEAT, d0], [sx * W, SEAT, d0], 0.6);
    }
    for (let k = 0; k * BAY <= 0.5 + 1e-6; k++) {
      const d = k * BAY;
      if (d > d0 + 0.02) seg([x, SEAT, d], [x, SEAT_LOW, d], 0.5 * fadeAt(d));
    }
  }

  // The handle rails, and a strap with a ring in the middle of every bay.
  for (const x of [-RAIL.x, RAIL.x]) {
    seg([x, RAIL.y, NEAR], [x, RAIL.y, 0.9], 0.5);
    for (let k = 0; k * BAY + BAY / 2 <= 0.6; k++) {
      const d = k * BAY + BAY / 2, f = fadeAt(d), top = RAIL.y - STRAP, cy = top - RING, steps = 16;
      seg([x, RAIL.y, d], [x, top, d], 0.5 * f, T.line, RAIL.y);
      for (let j = 0; j < steps; j++) {
        const a0 = (j / steps) * TAU, a1 = ((j + 1) / steps) * TAU;
        seg([x + Math.sin(a0) * RING, cy + Math.cos(a0) * RING, d], [x + Math.sin(a1) * RING, cy + Math.cos(a1) * RING, d], 1.1 * f, T.line, RAIL.y);
      }
    }
  }

  // Each piece gets points for its size on screen, so far pieces do not pile up.
  const cum: number[] = [];
  let total = 0;
  for (const g of segs) {
    const pa = project(...g.a), pb = project(...g.b);
    total += (Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) + 0.002) * g.bright;
    cum.push(total);
  }
  const pick = () => {
    const r = rnd() * total;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    return segs[lo];
  };

  // ---- Around the coach ----

  // Dust far around.
  const nFar = Math.floor(n * 0.02);
  for (let i = 0; i < nFar; i++) put(...onSphere(rnd, 2.8 + rnd() * 1.5), NEUTRAL);

  // Warm tube lights down the middle of the ceiling, one a bay, carrying on into
  // the dark. They burn steadily, except one that flickers.
  const lights: { s0: number; s1: number; w: number; flicker: boolean }[] = [];
  let lightTotal = 0;
  for (let k = 0; k * BAY + 0.07 <= 1; k++) {
    const s0 = scaleAt(k * BAY + 0.03), s1 = scaleAt(k * BAY + 0.07);
    const w = Math.pow((s0 + s1) / 2, 1.5);
    lights.push({ s0, s1, w, flicker: k === FLICKER });
    lightTotal += w;
  }
  const nLights = Math.floor(n * 0.07);
  for (let i = 0; i < nLights; i++) {
    let r = rnd() * lightTotal, L = lights[0];
    for (const l of lights) if ((r -= l.w) <= 0) { L = l; break; }
    const s = L.s0 + (L.s1 - L.s0) * rnd(), d = (1 / s - 1) / PERSP;
    const [px, py, pz] = project((rnd() - 0.5) * 0.06, CEIL - 0.02, d);
    if (L.flicker) put(px, py, pz, T.light, FLOW, 0); // the whole tube pulses at once
    else put(px, py, pz, T.light, REVEAL, 0.04 + 0.3 * rnd() + 0.4 * d);
  }

  // Rain falling past the doorway, in thin slanted streaks.
  const streaks = Array.from({ length: 22 }, () => ({
    x: -W - 0.04 - rnd() * 0.45,
    y: FLOOR + 0.15 + rnd() * (WIN_TOP + 0.2 - FLOOR),
    d: DOOR.d0 - 0.03 + rnd() * (DOOR.d1 - DOOR.d0 + 0.06),
    len: 0.2 + rnd() * 0.2,
    phase: rnd() * 4,
  }));
  const nRain = Math.floor(n * 0.04);
  for (let i = 0; i < nRain; i++) {
    const k = streaks[Math.floor(rnd() * streaks.length)], t = rnd();
    const [px, py, pz] = project(k.x - t * k.len * 0.35, k.y - t * k.len, k.d);
    if (rnd() < smooth(0.85, 1.25, edge(px, py))) continue;
    put(px + gauss() * 0.001, py + gauss() * 0.001, pz, T.door, FLOW, t * 1.5 + k.phase);
  }

  // ---- The coach's lines ----

  for (;;) {
    const g = pick();
    // Pick t so points spread evenly on screen, not evenly in depth.
    let t = rnd();
    if (g.a[2] !== g.b[2]) {
      const sa = scaleAt(g.a[2]), sb = scaleAt(g.b[2]);
      const s = sa + (sb - sa) * rnd();
      t = Math.max(0, Math.min(1, ((1 / s - 1) / PERSP - g.a[2]) / (g.b[2] - g.a[2])));
    }
    const x = g.a[0] + (g.b[0] - g.a[0]) * t;
    const y = g.a[1] + (g.b[1] - g.a[1]) * t;
    const d = g.a[2] + (g.b[2] - g.a[2]) * t;
    if (rnd() > keepAt(d)) continue;
    const [px, py, pz] = project(x, y, d);
    // The drawing fades out towards its edges, so it has no hard frame.
    if (rnd() < smooth(0.85, 1.25, edge(px, py))) continue;
    if (g.pivot !== undefined) {
      // A handle: the swing grows with the distance below the rail.
      put(px, py, pz, g.tone, SWAY, SWING * (g.pivot - y) * scaleAt(d) * SCALE);
    } else {
      // Drawn in near end first, with some noise in the order.
      put(px + gauss() * 0.0008, py + gauss() * 0.0008, pz, g.tone, REVEAL, 0.04 + 0.3 * rnd() + 0.4 * Math.max(0, Math.min(1, d)));
    }
    if (full()) break;
  }
};

export default defineProject({
  id: 'localwm',
  title: 'LocalWM',
  badge: 'World model',
  meta: 'Python',
  summary:
    'I trained a 27M-parameter diffusion model to be the graphics engine for a horror game set on a Mumbai local train at midnight. The game logic is ordinary code, but every frame you see is drawn by the model, at 15 FPS on my laptop.',
  facts: [
    ['15 FPS', 'on my laptop’s 8 GB RTX 5050, about 40 ms a frame'],
    ['19–21 dB', 'PSNR from second 2 to 10, on scenes it never saw in training'],
  ],
  how: [
    'The model draws each 256x144 frame in 8 denoising steps, working from the last 23 frames, up to 8 views it saved from earlier, the player’s movement and the game state. The design is based on noclip, which is open source.',
    'None of the training data is real footage. All 336,600 frames, about 6 hours of play, came from a 3D simulator I built in Python and OpenGL, with separate scenes kept back for validation and testing.',
    'I trained it in PyTorch on one rented L4 on Google Cloud. Short test runs had to hit a target before I paid for a long one.',
    'CUDA graphs and attention caching are what got it to 15 FPS. The graphs alone made an early test about 3x faster, from 65–74 ms a frame down to 22 ms.',
  ],
  result:
    'Early on, the model lost track of which way the player was facing after 1 to 3 seconds. To fix it, I gave it the camera pose, where people are and how bright the lamps are, and trained it on past frames that had drifted or faded. Now it holds 19.2 to 21.0 dB PSNR from second 2 to 10 on new scenes. Faces still smear, though, and passengers sometimes change or vanish.',
  tags: ['PyTorch', 'Diffusion models', 'World models'],
  repo: 'https://github.com/aniyow07/LocalWM',
  media: {
    kind: 'video',
    src: './media/localwm.mp4',
    poster: './media/localwm-poster.jpg',
    alt: 'A clip from the game: a dark train coach, a blackout, and a man in a white shirt walking up the aisle, all drawn by the model',
    ratio: '960 / 540',
  },
  // A fixed side, so LocalWM doesn't flip the projects after it (each shape is
  // tuned for its own side).
  look: { side: 'right', bg: '#070b16', c1: '#a9c4f5', c2: '#ffc47e', sway: 0.1 },
  shape: { gen: localwm },
});
