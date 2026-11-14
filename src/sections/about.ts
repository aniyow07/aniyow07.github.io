import { FLOW, REVEAL, BALL, NEUTRAL, TAU, PATH_SAMPLES, full, onSphere, type Gen } from '../shapes/core';
import { site } from '../site';
import { esc } from './markup';
import type { SectionDef } from './types';

// Neural network: signals run left to right

const network: Gen = (n, rnd, put) => {
  const sizes = [5, 8, 8, 4];
  const last = sizes.length - 1;
  const layers = sizes.map((count, li) => {
    const x = -1.8 + (3.6 * li) / last;
    const r = 0.45 + count * 0.085;
    return Array.from({ length: count }, (_, k) => {
      const a = (k / count) * TAU + li * 0.6;
      return [x, Math.cos(a) * r, Math.sin(a) * r] as const;
    });
  });
  const nNodes = Math.floor(n * 0.3);
  for (let i = 0; i < nNodes; i++) {
    const li = Math.floor(rnd() * layers.length);
    const c = layers[li][Math.floor(rnd() * layers[li].length)];
    const [sx, sy, sz] = onSphere(rnd, 0.085);
    put(c[0] + sx, c[1] + sy, c[2] + sz, 1, FLOW, li / last);
  }
  for (;;) {
    const li = Math.floor(rnd() * last);
    const a = layers[li][Math.floor(rnd() * layers[li].length)];
    const b = layers[li + 1][Math.floor(rnd() * layers[li + 1].length)];
    const t = rnd();
    put(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t,
      0.05 + 0.3 * Math.sin(t * Math.PI), FLOW, (li + t) / last);
    if (full()) break;
  }
};

const section: SectionDef = {
  id: 'about',
  label: 'About',
  look: { bg: '#101238', c1: '#7f8dff', c2: '#ff9ec7', sway: 0.5 },
  shape: { gen: network, tiltX: 0.25 },
  render: () => `<section class="sec" id="about">
    <div class="col">
      <p class="statement">${esc(site.bio)}</p>
      <dl class="about-list">
        ${site.about.map((a) => `<div><dt>${esc(a.label)}</dt><dd>${esc(a.text)}</dd></div>`).join('')}
      </dl>
    </div>
  </section>`,
};
export default section;
