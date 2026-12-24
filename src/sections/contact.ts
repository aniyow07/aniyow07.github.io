import { FLOW, DROP, TAU, full, onSphere, type Gen } from '../shapes/core';
import { site } from '../site';
import { contactLinks, esc, ext, heading, solarLink } from './markup';
import type { SectionDef } from './types';

// Bowl: the descent has converged

const bowl: Gen = (n, rnd, put) => {
  const h = (r: number) => 0.34 * r * r - 1.0;
  const nPath = Math.floor(n * 0.1);
  for (let i = 0; i < nPath; i++) {
    const t = rnd();
    const r = 2.1 * (1 - t) ** 1.6;
    const a = t * TAU * 2.6;
    put(Math.cos(a) * r + (rnd() - 0.5) * 0.02, h(r) + 0.03, Math.sin(a) * r + (rnd() - 0.5) * 0.02, 1, FLOW, t * 2);
  }
  // The ball from the hero: it drops in from above and settles at the bottom.
  for (let i = 0; i < n * 0.04; i++) {
    const [sx, sy, sz] = onSphere(rnd, 0.09);
    put(sx, h(0) + 0.1 + sy, sz, 1, DROP);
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
    if (full()) break;
  }
};

const section: SectionDef = {
  id: 'contact',
  label: 'Contact',
  look: { side: 'center', bg: '#0b1030', c1: '#5b7cff', c2: '#ffd9a0', sway: 0.5 },
  shape: { gen: bowl, tiltX: 0.6 },
  render: (ctx) => `<section class="sec contact" id="contact">
    <div class="col">
      ${heading('Get in touch', ctx)}
      <p class="summary">I’m looking for an AI/ML or GenAI internship. Email is the fastest way to reach me.</p>
      <p class="mail-row">
        <a class="mail" href="mailto:${site.links.email}">${site.links.email}</a>
        <button class="copy" type="button" data-copy="${site.links.email}">Copy</button>
      </p>
      <div class="links">${contactLinks({ email: false })}</div>
      ${solarLink()}
      <p class="fine">© 2026 ${esc(site.name)} · <a href="${site.links.source}" ${ext}>Source on GitHub</a></p>
    </div>
  </section>`,
  mount: () => {
    const btn = document.querySelector<HTMLButtonElement>('#contact .copy');
    btn?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy!);
        btn.textContent = 'Copied';
      } catch {
        btn.textContent = 'Press Ctrl+C';
        getSelection()?.selectAllChildren(btn.previousElementSibling!);
      }
      setTimeout(() => (btn.textContent = 'Copy'), 1800);
    });
  },
};
export default section;
