// Big display type (the hero name and every section title): letters near the
// pointer swell wider and lighter, using the typeface's width and weight axes.
import { onPointerLeavesWindow } from './pointer';

interface Group {
  selector: string;
  /** Resting width and weight, matching the CSS for that text. */
  wdth: number;
  wght: number;
  /** How much wider and lighter a letter gets right under the pointer. */
  dWdth: number;
  dWght: number;
}

const GROUPS: Group[] = [
  { selector: '.name .nl', wdth: 76, wght: 800, dWdth: 24, dWght: 380 },
  // Section titles sit in a fixed-width column, so they swell a little less.
  { selector: '.col h2 .ch', wdth: 78, wght: 760, dWdth: 16, dWght: 320 },
];

export function initName() {
  const letters = GROUPS.flatMap((g) =>
    [...document.querySelectorAll<HTMLElement>(g.selector)].map((el) => ({ el, g, amount: 0 })),
  );
  if (!letters.length) return;
  let px = -9999, py = -9999, live = false, settled = true;

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX;
    py = e.clientY;
    live = true;
    settled = false;
  }, { passive: true });
  onPointerLeavesWindow(() => {
    live = false;
    settled = false;
  });

  const want = new Float32Array(letters.length);
  const step = () => {
    // Nothing to do while the pointer is still and every letter is at rest.
    if (!settled) {
      // Read every letter's position first, then write all the styles. Reading
      // right after a write makes the browser redo the layout, which would
      // happen once per letter.
      const vh = window.innerHeight;
      letters.forEach((l, k) => {
        want[k] = 0;
        if (!live) return;
        const r = l.el.getBoundingClientRect();
        if (r.bottom > 0 && r.top < vh) {
          const d = Math.hypot(px - (r.left + r.width / 2), py - (r.top + r.height / 2));
          const reach = r.height * 0.9;
          want[k] = Math.exp(-(d * d) / (2 * reach * reach));
        }
      });
      let moving = false;
      letters.forEach((l, k) => {
        const next = l.amount + (want[k] - l.amount) * 0.14;
        if (Math.abs(next - l.amount) > 0.002 || (want[k] === 0 && l.amount !== 0)) {
          l.amount = next < 0.003 ? 0 : next;
          const { g } = l;
          l.el.style.fontVariationSettings = l.amount
            ? `'wdth' ${(g.wdth + g.dWdth * l.amount).toFixed(1)}, 'wght' ${(g.wght - g.dWght * l.amount).toFixed(0)}, 'opsz' 96`
            : '';
          moving = true;
        }
      });
      // Keep stepping while letters ease; stop once all rest and the pointer is still.
      if (!moving && !live) settled = true;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
