import { FLOW, REVEAL, BALL, NEUTRAL, TAU, PATH_SAMPLES, full, onSphere, type Gen } from '../shapes/core';
import { site } from '../site';
import { esc, ext } from './markup';
import type { SectionDef } from './types';

// Loss landscape with a gradient-descent path

const LAND_TILT = 0.52;
const loss = (x: number, z: number) =>
  0.45 * Math.sin(1.3 * x + 0.5) * Math.cos(1.1 * z) +
  0.25 * Math.sin(1.6 * x + 1.7 * z) -
  1.7 * Math.exp(-((x - 0.5) ** 2 + (z + 0.2) ** 2) / 1.1);
const lift = (x: number, z: number) => loss(x, z) * 0.8 + 0.35;

// Gradient descent with momentum from a ridge to the minimum, resampled so
// the samples are evenly spaced along the path's length.
function descent(): [number, number][] {
  const raw: [number, number][] = [];
  let px = -2.0, pz = 1.7, vx = 0, vz = 0;
  for (let s = 0; s < 420; s++) {
    const h = 0.01;
    const gx = (loss(px + h, pz) - loss(px - h, pz)) / (2 * h);
    const gz = (loss(px, pz + h) - loss(px, pz - h)) / (2 * h);
    vx = 0.93 * vx - 0.006 * gx;
    vz = 0.93 * vz - 0.006 * gz;
    px += vx;
    pz += vz;
    raw.push([px, pz]);
  }
  const cum = [0];
  for (let k = 1; k < raw.length; k++)
    cum.push(cum[k - 1] + Math.hypot(raw[k][0] - raw[k - 1][0], raw[k][1] - raw[k - 1][1]));
  const total = cum[cum.length - 1];
  const out: [number, number][] = [];
  const steps = 200;
  let k = 1;
  for (let s = 0; s <= steps; s++) {
    const target = (s / steps) * total;
    while (k < cum.length - 1 && cum[k] < target) k++;
    const t = (target - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]);
    out.push([raw[k - 1][0] + (raw[k][0] - raw[k - 1][0]) * t, raw[k - 1][1] + (raw[k][1] - raw[k - 1][1]) * t]);
  }
  return out;
}
const PATH = descent();

/** The ball's route, tilted the same way as the landscape. */
export function ballPath(): Float32Array {
  const out = new Float32Array(PATH_SAMPLES * 3);
  const c = Math.cos(LAND_TILT), s = Math.sin(LAND_TILT);
  for (let i = 0; i < PATH_SAMPLES; i++) {
    const [x, z] = PATH[Math.round((i / (PATH_SAMPLES - 1)) * (PATH.length - 1))];
    const y = lift(x, z) + 0.1;
    out[i * 3] = x;
    out[i * 3 + 1] = y * c - z * s;
    out[i * 3 + 2] = y * s + z * c;
  }
  return out;
}

const landscape: Gen = (n, rnd, put) => {
  const R = 2.4;
  const lines = 44;
  const nPath = Math.floor(n * 0.05);
  for (let i = 0; i < nPath; i++) {
    const t = rnd();
    const f = t * (PATH.length - 1);
    const a = PATH[Math.floor(f)], b = PATH[Math.min(PATH.length - 1, Math.floor(f) + 1)];
    const x = a[0] + (b[0] - a[0]) * (f % 1), z = a[1] + (b[1] - a[1]) * (f % 1);
    const j = 0.022;
    put(x + (rnd() - 0.5) * j, lift(x, z) + 0.03 + rnd() * 0.02, z + (rnd() - 0.5) * j, 1, REVEAL, t);
  }
  // The ball: offsets around the origin; the shader carries it along the path.
  for (let i = 0; i < n * 0.02; i++) put(...onSphere(rnd, 0.08), 1, BALL);
  // Wireframe surface: points along lines of constant x or z, fading at the rim.
  for (;;) {
    const along = (rnd() * 2 - 1) * R;
    const fixed = (Math.floor(rnd() * lines) / (lines - 1)) * 2 * R - R;
    const [x, z] = rnd() < 0.5 ? [along, fixed] : [fixed, along];
    const fade = Math.hypot(x, z) / (R * 1.3);
    if (rnd() < fade ** 3) continue;
    const depth = Math.min(1, Math.max(0, (0.3 - loss(x, z)) / 1.6));
    put(x, lift(x, z), z, 0.02 + 0.5 * depth * depth);
    if (full()) break;
  }
};

const section: SectionDef = {
  id: 'top',
  label: 'Hello',
  look: { side: 'center', bg: '#0b1030', c1: '#5b7cff', c2: '#ffd9a0', sway: 0.45 },
  shape: { gen: landscape, tiltX: LAND_TILT },
  render() {
    // Each letter of the name assembles on its own (see .nl in the styles);
    // nothing else on the page does this, so it stays a moment.
    let i = 0;
    const letters = (word: string) =>
      [...word]
        .map((ch) => {
          const dx = (Math.random() * 2 - 1) * 0.5, dy = 0.35 + Math.random() * 0.5, r = (Math.random() * 2 - 1) * 18;
          return `<span class="nl" style="--i:${i++};--dx:${dx.toFixed(2)}em;--dy:${dy.toFixed(2)}em;--r:${r.toFixed(0)}deg">${esc(ch)}</span>`;
        })
        .join('');
    const [first, ...rest] = site.name.split(' ');
    const { intro, links } = site;
    // The section is taller than the screen and its content stays pinned, so
    // there is room to scroll the ball down the slope before the next section.
    // The text is plain HTML and shows straight away; the scene fades in behind it.
    return `<section class="sec hero" id="top">
      <div class="hero-pin">
        <div class="hero-head">
          <h1 class="name" aria-label="${esc(site.name)}">
            <span class="ln" aria-hidden="true"><span>${letters(first)}</span></span>
            <span class="ln" aria-hidden="true"><span>${letters(rest.join(' '))}</span></span>
          </h1>
          <p class="role">${esc(site.role)}</p>
        </div>
        <div class="hero-foot">
          <p class="intro">${esc(intro.before)}<a href="${intro.link.href}">${esc(intro.link.text)}</a>${esc(intro.after)}</p>
          <p class="proof">${site.proof.map((p) => `<span>${esc(p)}</span>`).join('')}</p>
          <p class="status">${esc(site.status)}</p>
          <div class="links">
            <a class="btn solid" href="${links.resume}" ${ext}>Resume</a>
            <a class="btn" href="mailto:${links.email}">Email</a>
            <span class="minor"><a href="${links.github}" ${ext}>GitHub</a><a href="${links.linkedin}" ${ext}>LinkedIn</a></span>
          </div>
        </div>
      </div>
    </section>`;
  },
};
export default section;
