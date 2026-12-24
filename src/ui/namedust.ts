// As you scroll out of the hero, the name comes apart into dots that pour
// towards where the About shape forms. It is tied to the scroll position, so
// scrolling back up puts the name together again.

const STEP = 3; // sample every few pixels of the letters
const MAX = 7000;

interface Dot { hx: number; hy: number; tx: number; ty: number; d: number; w: number; s: number }

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function initNameDust() {
  const name = document.querySelector<HTMLElement>('.name');
  if (!name) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'name-dust';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const g = canvas.getContext('2d')!;
  let dots: Dot[] = [];
  let dpr = 1, last = -1;

  function sample() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    const box = name!.getBoundingClientRect();
    const off = document.createElement('canvas');
    off.width = Math.ceil(box.width);
    off.height = Math.ceil(box.height);
    const o = off.getContext('2d', { willReadFrequently: true })!;
    o.fillStyle = '#fff';
    o.textBaseline = 'alphabetic';
    // Draw each letter where it sits, squeezed to its box (the CSS uses a narrow width axis).
    for (const el of name!.querySelectorAll<HTMLElement>('.nl')) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      o.font = `800 ${cs.fontSize} ${cs.fontFamily}`;
      const m = o.measureText(el.textContent ?? '');
      const sx = m.width ? r.width / m.width : 1;
      o.save();
      o.translate(r.left - box.left, r.top - box.top + r.height * 0.8);
      o.scale(sx, 1);
      o.fillText(el.textContent ?? '', 0, 0);
      o.restore();
    }
    const data = o.getImageData(0, 0, off.width, off.height).data;
    const pts: [number, number][] = [];
    for (let y = 0; y < off.height; y += STEP)
      for (let x = 0; x < off.width; x += STEP) if (data[(y * off.width + x) * 4 + 3] > 128) pts.push([x, y]);
    // Thin out evenly if there are too many.
    const keep = Math.min(1, MAX / Math.max(1, pts.length));
    const W = window.innerWidth, H = window.innerHeight;
    dots = pts
      .filter(() => Math.random() < keep)
      .map(([hx, hy]) => ({
        hx,
        hy,
        // Where the About shape forms: right of centre, a little low.
        tx: W * (0.62 + Math.random() * 0.22),
        ty: H * (0.35 + Math.random() * 0.45),
        d: Math.random() * 0.35, // each dot leaves on its own schedule
        w: (Math.random() - 0.5) * 2,
        s: 0.8 + Math.random() * 1.2,
      }));
    last = -1;
  }

  function draw() {
    const vh = window.innerHeight;
    const p = smooth(vh * 0.3, vh * 1.0, window.scrollY);
    if (p !== last) {
      last = p;
      // The letters themselves go as the dots appear.
      name!.style.opacity = String(1 - smooth(0, 0.08, p));
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      if (p > 0 && p < 1) {
        const box = name!.getBoundingClientRect();
        g.globalCompositeOperation = 'lighter';
        const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ffd9a0';
        g.fillStyle = accent;
        for (const d of dots) {
          const t = smooth(d.d, d.d + 0.65, p);
          const hx = box.left + d.hx, hy = box.top + d.hy;
          // A curved path: out and down, with a sideways drift that dies away.
          const x = hx + (d.tx - hx) * t + Math.sin(t * Math.PI) * d.w * 120;
          const y = hy + (d.ty - hy) * t * t + Math.sin(t * Math.PI) * 40;
          const a = smooth(0, 0.06, p) * (1 - smooth(0.7, 1, t)) * 0.75;
          if (a <= 0.01) continue;
          g.globalAlpha = a;
          const r = d.s * (1 - 0.4 * t);
          g.fillRect(x - r / 2, y - r / 2, r, r);
        }
        g.globalAlpha = 1;
      }
    }
    requestAnimationFrame(draw);
  }

  document.fonts.ready.then(() => {
    // Wait for the name's own letter animation to finish before sampling it.
    setTimeout(() => {
      sample();
      requestAnimationFrame(draw);
    }, 1800);
  });
  let timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = window.setTimeout(sample, 200);
  });
}
