// Point-cloud shapes, one per section. Each generator fills `n` points.
// tone: 0..1 mixes the section's two colours, 2 means neutral grey.

export interface Shape {
  pos: Float32Array;
  tone: Float32Array;
}

type Put = (x: number, y: number, z: number, tone: number) => void;
type Gen = (n: number, rnd: () => number, put: Put) => void;

const TAU = Math.PI * 2;
const NEUTRAL = 2;

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function build(n: number, seed: number, gen: Gen, tiltX = 0, tiltZ = 0): Shape {
  const pos = new Float32Array(n * 3);
  const tone = new Float32Array(n);
  const rnd = mulberry(seed);
  const cx = Math.cos(tiltX), sx = Math.sin(tiltX);
  const cz = Math.cos(tiltZ), sz = Math.sin(tiltZ);
  let i = 0;
  const put: Put = (x, y, z, t) => {
    if (i >= n) return;
    const y1 = y * cx - z * sx;
    const z1 = y * sx + z * cx;
    const x2 = x * cz - y1 * sz;
    const y2 = x * sz + y1 * cz;
    pos[i * 3] = x2;
    pos[i * 3 + 1] = y2;
    pos[i * 3 + 2] = z1;
    tone[i] = t;
    i++;
  };
  gen(n, rnd, put);
  // Any slots a generator left over get a copy of an earlier point.
  for (let j = i; j < n; j++) {
    const k = Math.floor(rnd() * Math.max(i, 1));
    pos.set(pos.subarray(k * 3, k * 3 + 3), j * 3);
    tone[j] = tone[k];
  }
  return { pos, tone };
}

function onSphere(rnd: () => number, r: number): [number, number, number] {
  const u = rnd() * 2 - 1;
  const a = rnd() * TAU;
  const s = Math.sqrt(1 - u * u);
  return [r * s * Math.cos(a), r * u, r * s * Math.sin(a)];
}

// ---- Loss landscape with a gradient-descent path -------------------------

const loss = (x: number, z: number) =>
  0.45 * Math.sin(1.3 * x + 0.5) * Math.cos(1.1 * z) +
  0.25 * Math.sin(1.6 * x + 1.7 * z) -
  1.7 * Math.exp(-((x - 0.5) ** 2 + (z + 0.2) ** 2) / 1.1);

const landscape: Gen = (n, rnd, put) => {
  const R = 2.4;
  const lines = 44;
  const lift = (x: number, z: number) => loss(x, z) * 0.8 + 0.35;
  // Gradient descent with momentum, from a ridge down to the minimum.
  const path: [number, number][] = [];
  let px = -2.0, pz = 1.7, vx = 0, vz = 0;
  for (let s = 0; s < 420; s++) {
    const h = 0.01;
    const gx = (loss(px + h, pz) - loss(px - h, pz)) / (2 * h);
    const gz = (loss(px, pz + h) - loss(px, pz - h)) / (2 * h);
    vx = 0.93 * vx - 0.006 * gx;
    vz = 0.93 * vz - 0.006 * gz;
    px += vx;
    pz += vz;
    path.push([px, pz]);
  }
  // Spread points evenly along the path's length, not its step count.
  const cum = [0];
  for (let k = 1; k < path.length; k++)
    cum.push(cum[k - 1] + Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]));
  const nPath = Math.floor(n * 0.05);
  for (let i = 0; i < nPath; i++) {
    const target = rnd() * cum[cum.length - 1];
    let k = 1;
    while (k < cum.length - 1 && cum[k] < target) k++;
    const t = (target - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]);
    const x = path[k - 1][0] + (path[k][0] - path[k - 1][0]) * t;
    const z = path[k - 1][1] + (path[k][1] - path[k - 1][1]) * t;
    const j = 0.022;
    put(x + (rnd() - 0.5) * j, lift(x, z) + 0.03 + rnd() * 0.02, z + (rnd() - 0.5) * j, 1);
  }
  // The ball resting at the end of the path.
  const [bx, bz] = path[path.length - 1];
  for (let i = 0; i < n * 0.02; i++) {
    const [sx, sy, sz] = onSphere(rnd, 0.075);
    put(bx + sx, lift(bx, bz) + 0.1 + sy, bz + sz, 1);
  }
  // Wireframe surface: points along lines of constant x or z, fading at the rim.
  for (;;) {
    const along = (rnd() * 2 - 1) * R;
    const fixed = (Math.floor(rnd() * lines) / (lines - 1)) * 2 * R - R;
    const [x, z] = rnd() < 0.5 ? [along, fixed] : [fixed, along];
    const fade = Math.hypot(x, z) / (R * 1.3);
    if (rnd() < fade ** 3) continue;
    const depth = Math.min(1, Math.max(0, (0.3 - loss(x, z)) / 1.6));
    put(x, lift(x, z), z, 0.02 + 0.5 * depth * depth);
    if (done(put)) break;
  }
};

// Generators loop "until full"; this asks the builder whether it is.
let remaining = 0;
const done = (_: Put) => remaining <= 0;

// ---- Neural network -------------------------------------------------------

const network: Gen = (n, rnd, put) => {
  const sizes = [5, 8, 8, 4];
  const layers = sizes.map((count, li) => {
    const x = -1.8 + (3.6 * li) / (sizes.length - 1);
    const r = 0.45 + count * 0.085;
    return Array.from({ length: count }, (_, k) => {
      const a = (k / count) * TAU + li * 0.6;
      return [x, Math.cos(a) * r, Math.sin(a) * r] as const;
    });
  });
  const nodes = layers.flat();
  const nNodes = Math.floor(n * 0.3);
  for (let i = 0; i < nNodes; i++) {
    const c = nodes[Math.floor(rnd() * nodes.length)];
    const [sx, sy, sz] = onSphere(rnd, 0.085);
    put(c[0] + sx, c[1] + sy, c[2] + sz, 1);
  }
  for (;;) {
    const li = Math.floor(rnd() * (layers.length - 1));
    const a = layers[li][Math.floor(rnd() * layers[li].length)];
    const b = layers[li + 1][Math.floor(rnd() * layers[li + 1].length)];
    const t = rnd();
    put(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 0.05 + 0.3 * Math.sin(t * Math.PI));
    if (done(put)) break;
  }
};

// ---- Distillation: a big teacher shell and a small dense student ----------

const distill: Gen = (n, rnd, put) => {
  const nOuter = Math.floor(n * 0.3);
  const nInner = Math.floor(n * 0.36);
  for (let i = 0; i < nOuter; i++) put(...onSphere(rnd, 1.75), 0.08);
  for (let i = 0; i < nInner; i++) put(...onSphere(rnd, 0.6 + (rnd() - 0.5) * 0.03), 1);
  // Streams running from the shell into the core.
  const spokes = Array.from({ length: 90 }, () => onSphere(rnd, 1));
  for (;;) {
    const d = spokes[Math.floor(rnd() * spokes.length)];
    const t = Math.pow(rnd(), 0.7);
    const r = 0.62 + (1.75 - 0.62) * t;
    put(d[0] * r, d[1] * r, d[2] * r, 0.85 * (1 - t));
    if (done(put)) break;
  }
};

// ---- Seven agents on a reel, with a play mark in the middle ---------------

const reel: Gen = (n, rnd, put) => {
  const R = 1.5;
  const nNodes = Math.floor(n * 0.6);
  for (let i = 0; i < nNodes; i++) {
    const k = Math.floor(rnd() * 7);
    const a = (k / 7) * TAU + Math.PI / 2;
    const [sx, sy, sz] = onSphere(rnd, 0.24);
    put(Math.cos(a) * R + sx, Math.sin(a) * R + sy, sz, k / 6 * 0.5);
  }
  const nRing = Math.floor(n * 0.14);
  for (let i = 0; i < nRing; i++) {
    const a = rnd() * TAU;
    const w = (rnd() - 0.5) * 0.03;
    put(Math.cos(a) * (R + w), Math.sin(a) * (R + w), (rnd() - 0.5) * 0.03, NEUTRAL);
  }
  // Filled triangle.
  const A = [-0.36, 0.52], B = [-0.36, -0.52], C = [0.6, 0];
  for (;;) {
    let u = rnd(), v = rnd();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    put(A[0] + (B[0] - A[0]) * u + (C[0] - A[0]) * v, A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v, (rnd() - 0.5) * 0.12, 1);
    if (done(put)) break;
  }
};

// ---- Magnifier over rows of filenames -------------------------------------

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
  // Rows inside the lens; a few of them are the matches.
  const rows = 15;
  const lengths = Array.from({ length: rows }, () => 0.35 + rnd() * 0.65);
  const hit = new Set([3, 4, 8, 12]);
  for (;;) {
    const k = Math.floor(rnd() * rows);
    const y = cy + R * 0.82 - (k / (rows - 1)) * R * 1.64;
    const half = Math.sqrt(Math.max(0, (R * 0.9) ** 2 - (y - cy) ** 2));
    const x = cx - half + rnd() * 2 * half * lengths[k];
    put(x, y + (rnd() - 0.5) * 0.035, -0.12 + (rnd() - 0.5) * 0.02, hit.has(k) ? 1 : NEUTRAL);
    if (done(put)) break;
  }
};

// ---- Side-by-side diff ----------------------------------------------------

const diff: Gen = (n, rnd, put) => {
  const rows = 18;
  type Row = { kind: 'ctx' | 'del' | 'add' | 'mod'; indent: number; len: number };
  const kinds: Row['kind'][] = ['ctx', 'ctx', 'del', 'mod', 'ctx', 'add', 'add', 'ctx', 'ctx', 'mod', 'ctx', 'del', 'add', 'ctx', 'ctx', 'add', 'mod', 'ctx'];
  const list: Row[] = kinds.map((kind) => ({ kind, indent: Math.floor(rnd() * 3) * 0.14, len: 0.5 + rnd() * 1.0 }));
  const panel = (x0: number, side: -1 | 1) => {
    const k = Math.floor(rnd() * rows);
    const row = list[k];
    const y = 1.45 - (k / (rows - 1)) * 2.9;
    const shown = row.kind === 'ctx' || row.kind === 'mod' || (side === -1 ? row.kind === 'del' : row.kind === 'add');
    if (!shown) return false;
    const x = x0 + 0.1 + row.indent + rnd() * row.len;
    const z = side * (x - x0 - 0.9) * -0.18; // panels angled like an open book
    const tone = row.kind === 'ctx' ? NEUTRAL : side === -1 ? 0 : 1;
    put(x, y + (rnd() - 0.5) * 0.04, z, tone);
    return true;
  };
  // Panel outlines.
  const nFrame = Math.floor(n * 0.12);
  for (let i = 0; i < nFrame; i++) {
    const side = rnd() < 0.5 ? -1 : 1;
    const x0 = side === -1 ? -2.0 : 0.1;
    const t = rnd() * 2 - 1;
    const e = Math.floor(rnd() * 4);
    const x = x0 + (e === 0 ? 0 : e === 1 ? 1.9 : (t * 0.5 + 0.5) * 1.9);
    const y = e < 2 ? t * 1.65 : e === 2 ? 1.65 : -1.65;
    put(x, y, side * (x - x0 - 0.9) * -0.18, NEUTRAL);
  }
  for (;;) {
    const side = rnd() < 0.5 ? -1 : 1;
    if (!panel(side === -1 ? -2.0 : 0.1, side)) continue;
    if (done(put)) break;
  }
};

// ---- Halo ring over a dragged selection -----------------------------------

const halo: Gen = (n, rnd, put) => {
  const nRing = Math.floor(n * 0.42);
  const cr = Math.cos(1.25), sr = Math.sin(1.25);
  for (let i = 0; i < nRing; i++) {
    const a = rnd() * TAU, b = rnd() * TAU, r = 0.055 * Math.sqrt(rnd());
    const x = Math.cos(a) * (1.35 + r * Math.cos(b));
    const y0 = r * Math.sin(b);
    const z0 = Math.sin(a) * (1.35 + r * Math.cos(b));
    put(x, 0.95 + y0 * cr - z0 * sr * 0.32, y0 * sr + z0 * cr, 1);
  }
  // Dashed selection rectangle.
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
  // What was selected: a few lines of text.
  const lines = [0.9, 0.6, 0.75, 0.4, 0.82, 0.5];
  for (;;) {
    const k = Math.floor(rnd() * lines.length);
    put(-W + 0.18 + rnd() * (2 * W - 0.36) * lines[k], cy + H - 0.2 - k * 0.22 + (rnd() - 0.5) * 0.03, -0.05, NEUTRAL);
    if (done(put)) break;
  }
};

// ---- Image blocks: noise on the left resolving into a picture -------------

const picture = (u: number, v: number) => {
  const sun = Math.exp(-((u - 0.62) ** 2 + (v - 0.68) ** 2) / 0.012);
  const hills = v < 0.34 + 0.12 * Math.sin(u * 7.0) + 0.05 * Math.sin(u * 17.0) ? 0.55 : 0;
  const sky = 0.18 + 0.25 * v;
  return Math.min(1, Math.max(sun, hills, sky * (hills ? 0 : 1)));
};

const blocks: Gen = (n, rnd, put) => {
  const cols = 12, rowsN = 8, W = 3.9, H = 2.6;
  for (;;) {
    const u = rnd(), v = rnd();
    const bu = (u * cols) % 1, bv = (v * rowsN) % 1;
    if (bu < 0.07 || bu > 0.93 || bv < 0.07 || bv > 0.93) continue; // gaps between blocks
    const lum = picture(u, v);
    if (rnd() > 0.25 + lum * 0.75) continue;
    const noise = (1 - u) ** 2.2;
    put(
      (u - 0.5) * W + (rnd() - 0.5) * noise * 0.3,
      (v - 0.5) * H + (rnd() - 0.5) * noise * 0.3,
      lum * 0.45 + (rnd() - 0.5) * noise * 1.6,
      lum,
    );
    if (done(put)) break;
  }
};

// ---- Snowflake ------------------------------------------------------------

const snowflake: Gen = (n, rnd, put) => {
  const L = 1.85;
  const twigs: [number, number][] = [[0.3, 0.55], [0.52, 0.5], [0.72, 0.36], [0.88, 0.2]];
  const total = L + twigs.reduce((s, [, len]) => s + 2 * len * L * 0.5, 0) + 0.5;
  for (;;) {
    const arm = Math.floor(rnd() * 6) * (TAU / 6) + Math.PI / 6;
    let pick = rnd() * total;
    let x = 0, y = 0;
    if (pick < L) {
      x = pick;
    } else if (pick < L + 0.5) {
      // Hexagon near the centre.
      const t = (pick - L) / 0.5;
      const r = 0.42;
      x = r * (1 - t * 0.5);
      y = r * t * 0.866;
    } else {
      pick -= L + 0.5;
      for (const [at, len] of twigs) {
        const span = 2 * len * L * 0.5;
        if (pick < span) {
          const side = pick < span / 2 ? 1 : -1;
          const t = (pick % (span / 2)) / (span / 2);
          const d = t * len * L * 0.5;
          x = at * L + d * 0.5;
          y = side * d * 0.866;
          break;
        }
        pick -= span;
      }
    }
    const j = 0.022;
    x += (rnd() - 0.5) * j;
    y += (rnd() - 0.5) * j;
    const ca = Math.cos(arm), sa = Math.sin(arm);
    put(x * ca - y * sa, x * sa + y * ca, (rnd() - 0.5) * 0.1, Math.min(1, Math.hypot(x, y) / L));
    if (done(put)) break;
  }
};

// ---- Ulam spiral: one point per prime -------------------------------------

const ulam: Gen = (total, _rnd, put) => {
  // Few enough primes that the diagonals stay readable; spare points double up.
  const n = total < 30000 ? 4500 : 10000;
  let placed = 0;
  const limit = Math.ceil(n * (Math.log(n) + Math.log(Math.log(n))) * 1.05) + 100;
  const sieve = new Uint8Array(limit + 1);
  for (let i = 2; i * i <= limit; i++) if (!sieve[i]) for (let j = i * i; j <= limit; j += i) sieve[j] = 1;
  const half = Math.sqrt(limit) / 2;
  const scale = 2.0 / half;
  let x = 0, y = 0, dx = 1, dy = 0, run = 1, step = 0, turns = 0, last = 2;
  for (let k = 1; k <= limit; k++) {
    if (k > 1 && !sieve[k]) {
      const gap = k - last;
      last = k;
      put(x * scale, y * scale, 0, Math.max(0, 1 - gap / 14));
      if (++placed >= n) break;
    }
    x += dx; y += dy; step++;
    if (step === run) {
      step = 0;
      [dx, dy] = [-dy, dx];
      if (++turns % 2 === 0) run++;
    }
  }
};

// ---- Branches forking from a trunk; merged ones come back -----------------

const merge: Gen = (n, rnd, put) => {
  const branches = [
    { y0: -1.7, y1: -0.7, x: 0.9, merged: true },
    { y0: -1.3, y1: 0.0, x: -1.0, merged: true },
    { y0: -0.5, y1: 0.5, x: 1.3, merged: true },
    { y0: -0.1, y1: 1.0, x: -0.7, merged: true },
    { y0: 0.4, y1: 1.5, x: 0.7, merged: true },
    { y0: 0.2, y1: 1.6, x: -1.5, merged: false },
    { y0: 0.9, y1: 1.9, x: 1.5, merged: false },
    { y0: 1.1, y1: 1.9, x: -1.0, merged: false },
    { y0: 1.4, y1: 2.0, x: 1.0, merged: false },
  ];
  const ease = (t: number) => t * t * (3 - 2 * t);
  const at = (b: (typeof branches)[number], t: number): [number, number] => {
    const y = b.y0 + (b.y1 - b.y0) * t;
    const out = ease(Math.min(1, t / 0.28));
    const back = b.merged ? ease(Math.min(1, (1 - t) / 0.28)) : 1;
    return [b.x * out * back, y];
  };
  const nTrunk = Math.floor(n * 0.2);
  for (let i = 0; i < nTrunk; i++) put((rnd() - 0.5) * 0.03, -2 + rnd() * 4, (rnd() - 0.5) * 0.03, NEUTRAL);
  const nNodes = Math.floor(n * 0.28);
  for (let i = 0; i < nNodes; i++) {
    const b = branches[Math.floor(rnd() * branches.length)];
    const stops = b.merged ? [0, 0.5, 1] : [0, 0.45, 1];
    const [x, y] = at(b, stops[Math.floor(rnd() * stops.length)]);
    const [sx, sy, sz] = onSphere(rnd, 0.075);
    put(x + sx, y + sy, sz, b.merged ? 0 : 1);
  }
  for (;;) {
    const b = branches[Math.floor(rnd() * branches.length)];
    const [x, y] = at(b, rnd());
    put(x + (rnd() - 0.5) * 0.025, y + (rnd() - 0.5) * 0.025, (rnd() - 0.5) * 0.025, b.merged ? 0.12 : 0.9);
    if (done(put)) break;
  }
};

// ---- Bowl: the descent has converged --------------------------------------

const bowl: Gen = (n, rnd, put) => {
  const h = (r: number) => 0.34 * r * r - 1.0;
  // The path spiralling in, and the ball at the bottom.
  const nPath = Math.floor(n * 0.1);
  for (let i = 0; i < nPath; i++) {
    const t = rnd();
    const r = 2.1 * (1 - t) ** 1.6;
    const a = t * TAU * 2.6;
    put(Math.cos(a) * r + (rnd() - 0.5) * 0.02, h(r) + 0.03, Math.sin(a) * r + (rnd() - 0.5) * 0.02, 1);
  }
  for (let i = 0; i < n * 0.04; i++) {
    const [sx, sy, sz] = onSphere(rnd, 0.09);
    put(sx, h(0) + 0.1 + sy, sz, 1);
  }
  const rings = 15, spokes = 30;
  for (;;) {
    let r: number, a: number;
    if (rnd() < 0.55) {
      r = ((Math.floor(rnd() * rings) + 1) / rings) * 2.2;
      a = rnd() * TAU;
    } else {
      r = Math.sqrt(rnd()) * 2.2;
      a = (Math.floor(rnd() * spokes) / spokes) * TAU;
    }
    put(Math.cos(a) * r, h(r), Math.sin(a) * r, 0.05 + 0.35 * (r / 2.2));
    if (done(put)) break;
  }
};

const table: Record<string, { gen: Gen; tiltX?: number; tiltZ?: number }> = {
  landscape: { gen: landscape, tiltX: 0.52 },
  network: { gen: network, tiltX: 0.25 },
  distill: { gen: distill },
  reel: { gen: reel, tiltX: -0.15 },
  lens: { gen: lens },
  diff: { gen: diff },
  halo: { gen: halo, tiltX: 0.1 },
  blocks: { gen: blocks, tiltX: -0.35 },
  snowflake: { gen: snowflake, tiltX: -0.3, tiltZ: 0.1 },
  ulam: { gen: ulam, tiltX: -0.2 },
  merge: { gen: merge },
  bowl: { gen: bowl, tiltX: 0.6 },
};

export function makeShape(name: string, n: number, seed: number): Shape {
  const entry = table[name];
  if (!entry) throw new Error(`Unknown shape: ${name}`);
  remaining = n;
  // Count every point placed, so the fill loops know when the shape is full.
  const counted: Gen = (count, rnd, put) =>
    entry.gen(count, rnd, (x, y, z, t) => {
      put(x, y, z, t);
      remaining--;
    });
  return build(n, seed, counted, entry.tiltX, entry.tiltZ);
}
