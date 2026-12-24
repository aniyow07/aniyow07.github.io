import { defineProject } from '../project';
import { FLOW, REVEAL, BALL, NEUTRAL, TAU, PATH_SAMPLES, full, onSphere, type Gen } from '../../shapes/core';

// Snowflake: grows outward from the centre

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
      const t = (pick - L) / 0.5;
      x = 0.42 * (1 - t * 0.5);
      y = 0.42 * t * 0.866;
    } else {
      pick -= L + 0.5;
      for (const [at, len] of twigs) {
        const span = 2 * len * L * 0.5;
        if (pick < span) {
          const side = pick < span / 2 ? 1 : -1;
          const d = ((pick % (span / 2)) / (span / 2)) * len * L * 0.5;
          x = at * L + d * 0.5;
          y = side * d * 0.866;
          break;
        }
        pick -= span;
      }
    }
    x += (rnd() - 0.5) * 0.022;
    y += (rnd() - 0.5) * 0.022;
    const ca = Math.cos(arm), sa = Math.sin(arm);
    const r = Math.min(1, Math.hypot(x, y) / L);
    put(x * ca - y * sa, x * sa + y * ca, (rnd() - 0.5) * 0.1, r, REVEAL, r * 0.92);
    if (full()) break;
  }
};

export default defineProject({
  id: 'icebreaker',
  size: 'compact',
  title: 'IceBreaker',
  badge: 'Preservation',
  meta: 'C++',
  summary:
    'An old 32-bit Android game, running on a new phone. The 2013 game’s original libraries run unchanged inside an ARM to AArch64 JIT, with the 267 functions they import rewritten for 64-bit.',
  facts: [
    ['267', 'imported functions reimplemented'],
    ['32 to 64', 'bit, through the dynarmic JIT'],
    ['Galaxy S23', 'on Android 16, where it was tested'],
  ],
  how: [
    'The game’s original ARMv5 libgame.so runs unchanged inside dynarmic, a JIT that translates ARM code to AArch64.',
    'The imports (libc, pthreads, zlib, OpenGL ES 1.1 and more) are reimplemented on the 64-bit side, and JNI calls are bridged both ways.',
    'Tested on a Samsung Galaxy S23 with Android 16, the one device tried so far.',
  ],
  result:
    'Icebreaker: A Viking Voyage is © Nitrome. Footage is shown only to demonstrate the compatibility layer.',
  tags: ['Emulation', 'JIT'],
  repo: 'https://github.com/aniyow07/IceBreaker',
  media: {
    kind: 'video',
    src: './media/icebreaker.mp4',
    poster: './media/icebreaker-poster.jpg',
    alt: 'Icebreaker: A Viking Voyage running on a 64-bit phone',
    ratio: '960 / 460',
  },
  look: { bg: '#07203c', c1: '#6ec8ff', c2: '#ffffff', sway: 0.5 },
  shape: { gen: snowflake, tiltX: -0.3, tiltZ: 0.1 },
});
