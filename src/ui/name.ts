// The big name in the hero: letters near the pointer swell wider and lighter,
// using the typeface's width and weight axes.
export function initName() {
  const letters = [...document.querySelectorAll<HTMLElement>('.name .nl')];
  if (!letters.length) return;
  const amount = letters.map(() => 0);
  let px = -9999, py = -9999, live = false;

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX;
    py = e.clientY;
    live = true;
  }, { passive: true });
  document.addEventListener('pointerleave', () => (live = false));

  const step = () => {
    // Skip the work once the hero has scrolled away.
    const visible = window.scrollY < window.innerHeight * 1.6;
    letters.forEach((el, i) => {
      let want = 0;
      if (live && visible) {
        const r = el.getBoundingClientRect();
        const d = Math.hypot(px - (r.left + r.width / 2), py - (r.top + r.height / 2));
        const reach = r.height * 0.9;
        want = Math.exp(-(d * d) / (2 * reach * reach));
      }
      const next = amount[i] + (want - amount[i]) * 0.14;
      if (Math.abs(next - amount[i]) > 0.002 || (want === 0 && amount[i] !== 0)) {
        amount[i] = next < 0.003 ? 0 : next;
        el.style.fontVariationSettings = amount[i]
          ? `'wdth' ${(76 + 24 * amount[i]).toFixed(1)}, 'wght' ${(800 - 380 * amount[i]).toFixed(0)}, 'opsz' 96`
          : '';
      }
    });
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
