import { FLOW, REVEAL, BALL, NEUTRAL, TAU, PATH_SAMPLES, full, onSphere, type Gen } from '../shapes/core';
import { site } from '../site';
import { esc } from './markup';
import type { SectionDef } from './types';

// One bright line: a descent with momentum, spiralling down and overshooting
// less each turn until it settles. Faint level rings sit around it, and light
// runs along the line from the start to the minimum.

const curve = (t: number): [number, number, number] => {
  const r = (1.85 * (1 - t) ** 1.25 + 0.04) * (1 + 0.16 * Math.sin(t * 34) * (1 - t));
  const a = t * TAU * 2.3 + 0.6;
  return [Math.cos(a) * r, 1.35 - 2.5 * t ** 0.75, Math.sin(a) * r];
};

const trajectory: Gen = (n, rnd, put) => {
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  // Dust far around.
  for (let i = 0; i < n * 0.04; i++) put(...onSphere(rnd, 2.8 + rnd() * 1.4), NEUTRAL);
  // The minimum: a small bright point where the line ends.
  const [ex, ey, ez] = curve(1);
  for (let i = 0; i < n * 0.06; i++) {
    const [sx, sy, sz] = onSphere(rnd, 0.06 + rnd() * 0.05);
    put(ex + sx, ey + sy, ez + sz, 1, FLOW, 3);
  }
  // Level rings: wide and faint near the top, small near the bottom.
  const nRings = Math.floor(n * 0.22);
  for (let i = 0; i < nRings; i++) {
    const k = Math.floor(rnd() * 7) / 6;
    const [, y] = curve(k * 0.92);
    const r = 0.25 + 1.9 * (1 - k) ** 1.2;
    const a = rnd() * TAU;
    put(Math.cos(a) * r + gauss() * 0.01, y - 0.05 + gauss() * 0.01, Math.sin(a) * r + gauss() * 0.01, 0.1 + 0.3 * k);
  }
  // The line itself.
  for (;;) {
    const t = rnd() ** 0.9;
    const [x, y, z] = curve(t);
    const j = 0.01 + 0.012 * (1 - t);
    put(x + gauss() * j, y + gauss() * j, z + gauss() * j, 0.15 + 0.85 * t, FLOW, t * 3);
    if (full()) break;
  }
};

const section: SectionDef = {
  id: 'about',
  label: 'About',
  look: { bg: '#101238', c1: '#7f8dff', c2: '#ff9ec7', sway: 0.5 },
  shape: { gen: trajectory, tiltX: 0.32 },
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
