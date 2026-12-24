// Shared tools for the particle shapes. Each section file defines its own
// generator with these; a generator fills `n` points.
// tone: 0..1 mixes the stage's two colours, 2 means neutral grey, 3 a fixed lilac.
// fx: how a point behaves once the shape has formed.
//   FLOW   a pulse of light travels towards larger `param`
//   REVEAL the point appears once the stage's reveal passes `param`
//   BALL   the point rides along the descent path
//   SWAY   the point swings side to side by up to `param` (a hanging handle:
//          give points further below the pivot a larger param)
//   DROP   the point falls in from above and bounces to rest as the stage
//          reveals (the hero's ball landing in the contact bowl)

export interface Shape {
  pos: Float32Array;
  tone: Float32Array;
  fx: Float32Array;
}

export const STILL = 0, FLOW = 1, REVEAL = 2, BALL = 3, SWAY = 4, DROP = 5;
export const PATH_SAMPLES = 32;

export type Put = (x: number, y: number, z: number, tone: number, kind?: number, param?: number) => void;
export type Gen = (n: number, rnd: () => number, put: Put) => void;

export const TAU = Math.PI * 2;
export const NEUTRAL = 2;
export const LILAC = 3;

/** A section's particle shape: a generator and how far to tilt the result. */
export interface ShapeDef {
  gen: Gen;
  tiltX?: number;
  tiltZ?: number;
}

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Generators loop "until full"; the builder keeps this count current.
let remaining = 0;
export const full = () => remaining <= 0;

function build(n: number, seed: number, gen: Gen, tiltX = 0, tiltZ = 0): Shape {
  const pos = new Float32Array(n * 3);
  const tone = new Float32Array(n);
  const fx = new Float32Array(n * 2);
  const rnd = mulberry(seed);
  const cx = Math.cos(tiltX), sx = Math.sin(tiltX);
  const cz = Math.cos(tiltZ), sz = Math.sin(tiltZ);
  let i = 0;
  remaining = n;
  const put: Put = (x, y, z, t, kind = STILL, param = 0) => {
    if (i >= n) return;
    const y1 = y * cx - z * sx;
    const z1 = y * sx + z * cx;
    pos[i * 3] = x * cz - y1 * sz;
    pos[i * 3 + 1] = x * sz + y1 * cz;
    pos[i * 3 + 2] = z1;
    tone[i] = t;
    fx[i * 2] = kind;
    fx[i * 2 + 1] = param;
    i++;
    remaining--;
  };
  gen(n, rnd, put);
  // Any slots a generator left over get a copy of an earlier point.
  for (let j = i; j < n; j++) {
    const k = Math.floor(rnd() * Math.max(i, 1));
    pos.set(pos.subarray(k * 3, k * 3 + 3), j * 3);
    tone[j] = tone[k];
    fx[j * 2] = fx[k * 2];
    fx[j * 2 + 1] = fx[k * 2 + 1];
  }
  return { pos, tone, fx };
}

export function onSphere(rnd: () => number, r: number): [number, number, number] {
  const u = rnd() * 2 - 1;
  const a = rnd() * TAU;
  const s = Math.sqrt(1 - u * u);
  return [r * s * Math.cos(a), r * u, r * s * Math.sin(a)];
}

// Frame: particles gathered round a floating screen

export const frame = (w: number, h: number): Gen => (n, rnd, put) => {
  const per = 2 * (w + h);
  const edge = (u: number): [number, number] => {
    let d = u * per;
    if (d < w) return [-w / 2 + d, h / 2];
    d -= w;
    if (d < h) return [w / 2, h / 2 - d];
    d -= h;
    if (d < w) return [w / 2 - d, -h / 2];
    return [-w / 2, -h / 2 + (d - w)];
  };
  const nEdge = Math.floor(n * 0.2);
  for (let i = 0; i < nEdge; i++) {
    const u = rnd();
    const [x, y] = edge(u);
    put(x + (rnd() - 0.5) * 0.02, y + (rnd() - 0.5) * 0.02, (rnd() - 0.5) * 0.02, 1, FLOW, u * 2);
  }
  const nFar = Math.floor(n * 0.06);
  for (let i = 0; i < nFar; i++) put(...onSphere(rnd, 2.6 + rnd() * 1.6), 0.1);
  for (;;) {
    const u = rnd();
    const [x, y] = edge(u);
    // Push outward from the edge; most points stay close to it.
    const nx = Math.sign(x) * Math.abs(x / (w / 2)) ** 4, ny = Math.sign(y) * Math.abs(y / (h / 2)) ** 4;
    const len = Math.hypot(nx, ny) || 1;
    const d = -Math.log(1 - rnd() * 0.98) * 0.24;
    put(x + (nx / len) * d, y + (ny / len) * d, (rnd() - 0.5) * (0.1 + d * 2.4), Math.max(0, 0.7 - d), FLOW, u * 2 + d * 0.4);
    if (full()) break;
  }
};


export const makeShape = (def: ShapeDef, n: number, seed: number): Shape =>
  build(n, seed, def.gen, def.tiltX, def.tiltZ);
