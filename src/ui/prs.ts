// The glowing nodes in the Open source shape are real pull requests: point
// at one to see which, click to open it on GitHub. The list in the section
// has the same links for keyboards and screen readers.
import type { SceneApi } from '../scene';
import { onPRsChange, prSpots, type PRSpot } from '../sections/open-source';
import { esc } from '../sections/markup';
import { isControl } from './pointer';

const PICK = 28, KEEP = 56; // px: how close picks a node, and how far before it lets go

export function initPRNodes(scene: SceneApi, stage: number) {
  const layer = document.createElement('div');
  layer.className = 'pr-nodes';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);

  let current: PRSpot[] = [];
  let nodes: HTMLElement[] = [];
  let where: ({ x: number; y: number } | null)[] = [];
  let active = -1;
  let px = -1e4, py = -1e4;
  const build = () => {
    current = prSpots();
    layer.innerHTML = current
      .map((s) => `<span class="pr-node ${s.state}">
        <span class="pr-tip"><b>${esc(s.repo)}</b>${esc(s.title)}<i>${s.state === 'merged' ? 'Merged' : 'Open'}, click to open</i></span>
      </span>`)
      .join('');
    nodes = [...layer.querySelectorAll<HTMLElement>('.pr-node')];
    active = -1;
  };
  build();
  // The live refresh can swap in a different list after the page loads.
  onPRsChange(build);

  // The nodes drift with the shape, so they're found by distance rather than
  // by hovering an element: one stays picked until the pointer moves well away.
  const pick = () => {
    const d = (k: number) => (where[k] ? Math.hypot(where[k]!.x - px, where[k]!.y - py) : Infinity);
    if (active >= 0 && d(active) < KEEP) return;
    active = -1;
    let best = PICK;
    where.forEach((_, k) => {
      if (d(k) < best) { best = d(k); active = k; }
    });
  };

  window.addEventListener('pointermove', (e) => {
    px = e.clientX;
    py = e.clientY;
    if (isControl(e.target)) px = py = -1e4;
  }, { passive: true });
  window.addEventListener('click', (e) => {
    if (active < 0 || isControl(e.target)) return;
    window.open(current[active].url, '_blank', 'noopener');
  });

  let wasShowing = false;
  const step = () => {
    requestAnimationFrame(step);
    // Only the Open source stage has nodes. Elsewhere, hide them once and skip the work.
    if (!scene.showing(stage)) {
      if (wasShowing) {
        wasShowing = false;
        where = [];
        active = -1;
        for (const n of nodes) n.classList.remove('live', 'show');
        layer.classList.remove('on');
        document.body.classList.remove('pr-over');
      }
      return;
    }
    wasShowing = true;
    where = current.map((s) => scene.toScreen(stage, s.p));
    pick();
    let any = false;
    // Tips open away from the section's text, when there's room on that side.
    const col = document.querySelector('#open-source .col')?.getBoundingClientRect();
    current.forEach((_, k) => {
      const q = where[k], n = nodes[k];
      n.classList.toggle('live', !!q);
      n.classList.toggle('show', k === active);
      if (!q) return;
      any = true;
      n.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`;
      const hitsText = col ? q.x < col.left ? q.x + 350 > col.left : q.x - 350 < col.right : false;
      const right = q.x + 350 < window.innerWidth && !(hitsText && col && q.x < col.left);
      n.classList.toggle('flip', !right && q.x > 350);
    });
    layer.classList.toggle('on', any);
    document.body.classList.toggle('pr-over', active >= 0);
  };
  requestAnimationFrame(step);
}
