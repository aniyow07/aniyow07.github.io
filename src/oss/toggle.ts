import { jumpBy } from '../ui/scroll';

// The open source list's "See all / Show fewer" button. The extra repos open
// and close smoothly, and the button sits under them, so on closing it stays
// where it is on screen and the list folds up into it, instead of the page
// jumping to the next section.

const MS = 420;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

let running = false;

function animate(rest: HTMLElement, from: number, to: number, onStep: (h: number, prev: number) => void, done: () => void) {
  if (reduced) {
    onStep(to, from);
    done();
    return;
  }
  running = true;
  const root = document.documentElement;
  root.style.overflowAnchor = 'none'; // the browser's own scroll correction would double ours
  const t0 = performance.now();
  let prev = from;
  const frame = (now: number) => {
    const t = Math.min(1, (now - t0) / MS);
    const h = from + (to - from) * ease(t);
    rest.style.height = `${h}px`;
    rest.style.opacity = String(to > from ? Math.min(1, t * 1.6) : Math.max(0, 1 - t * 1.6));
    onStep(h, prev);
    prev = h;
    if (t < 1) return requestAnimationFrame(frame);
    root.style.overflowAnchor = '';
    running = false;
    done();
  };
  requestAnimationFrame(frame);
}

function toggle(btn: HTMLButtonElement) {
  const rest = document.getElementById(btn.getAttribute('aria-controls')!);
  if (!rest || running) return;
  const opening = btn.getAttribute('aria-expanded') !== 'true';
  btn.setAttribute('aria-expanded', String(opening));
  rest.style.overflow = 'hidden';
  const finish = () => {
    rest.style.height = rest.style.opacity = rest.style.overflow = '';
    if (!opening) rest.hidden = true;
  };
  if (opening) {
    rest.hidden = false;
    animate(rest, 0, rest.scrollHeight, () => {}, finish);
  } else {
    // Scroll up by as much as the list shrinks, so the button holds still.
    animate(rest, rest.offsetHeight, 0, (h, prev) => jumpBy(h - prev), finish);
  }
}

/** Listens on the list's container, so it keeps working when the list is re-rendered. */
export function initToggle(container: HTMLElement) {
  container.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('.oss-toggle');
    if (btn) toggle(btn);
  });
}
