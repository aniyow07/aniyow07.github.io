// A soft ring in the section's colour that trails the pointer and swells
// over anything clickable. The normal cursor stays visible.
export function initCursor() {
  const ring = document.createElement('div');
  ring.className = 'cursor';
  ring.setAttribute('aria-hidden', 'true');
  document.body.append(ring);

  let x = -100, y = -100, tx = -100, ty = -100, scale = 1, target = 1, seen = false;
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    tx = e.clientX;
    ty = e.clientY;
    if (!seen) { x = tx; y = ty; seen = true; ring.classList.add('on'); }
    target = (e.target as Element).closest?.('a, button, summary') ? 2.1 : 1;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { seen = false; ring.classList.remove('on'); });

  const step = () => {
    x += (tx - x) * 0.2;
    y += (ty - y) * 0.2;
    scale += (target - scale) * 0.18;
    ring.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
