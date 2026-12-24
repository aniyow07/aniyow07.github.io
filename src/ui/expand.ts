// Click a project's floating screen (or its "Play full size" button) and the
// clip flies forward to fill the window while the particles scatter round it.
// Esc, the close button or a click outside puts it back.
import type Lenis from 'lenis';
import type { SceneApi } from '../scene';
import type { RunStage } from '../stages';

const MS = 520;

export function initExpand(
  scene: SceneApi,
  stages: RunStage[],
  screens: Map<number, HTMLVideoElement | HTMLCanvasElement>,
  lenis: Lenis | null,
) {
  const screenStages = [...screens.keys()];
  const stageOf = (id: string) => stages.findIndex((st) => st.id === `${id}-screen`);
  let open: { stage: number; box: HTMLElement; view: HTMLElement; back: HTMLElement | null } | null = null;

  // The screen fully formed under a point, if any.
  const screenAt = (x: number, y: number) => {
    for (const i of screenStages) {
      const r = scene.screenRect(i);
      if (r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return i;
    }
    return -1;
  };
  const isControl = (t: EventTarget | null) => t instanceof Element && !!t.closest('a, button, input, summary, details, .col');

  window.addEventListener('pointermove', (e) => {
    if (open || e.pointerType === 'touch') return;
    document.body.classList.toggle('screen-over', !isControl(e.target) && screenAt(e.clientX, e.clientY) >= 0);
  }, { passive: true });

  window.addEventListener('click', (e) => {
    if (open || isControl(e.target)) return;
    const i = screenAt(e.clientX, e.clientY);
    if (i >= 0) show(i);
  });

  document.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('[data-expand]') : null;
    if (!btn) return;
    const i = stageOf(btn.dataset.expand!);
    if (i >= 0) show(i, btn);
  });

  function fit(ratio: number) {
    const W = window.innerWidth * 0.9, H = window.innerHeight * 0.84;
    const w = Math.min(W, H * ratio), h = w / ratio;
    return new DOMRect((window.innerWidth - w) / 2, (window.innerHeight - h) / 2, w, h);
  }
  // A transform that makes `to` look like it sits at `from`.
  const flip = (from: DOMRect, to: DOMRect) =>
    `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;

  function show(stage: number, back: HTMLElement | null = null) {
    const el = screens.get(stage);
    const sc = stages[stage].screen;
    if (!el || !sc) return;
    const ratio = sc.w / sc.h;

    let media: HTMLElement;
    if (el instanceof HTMLVideoElement) {
      const v = document.createElement('video');
      v.src = el.currentSrc || el.src;
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.controls = true;
      v.currentTime = el.currentTime || 0;
      v.play().catch(() => {});
      media = v;
    } else {
      const img = document.createElement('img');
      img.src = el.toDataURL('image/png');
      img.alt = '';
      media = img;
    }
    media.setAttribute('aria-label', sc.project.title);

    const view = document.createElement('div');
    view.className = 'expand-view';
    view.setAttribute('role', 'dialog');
    view.setAttribute('aria-modal', 'true');
    view.setAttribute('aria-label', `${sc.project.title}, full size`);
    view.innerHTML = `<button class="expand-close" type="button" aria-label="Close">Close <span aria-hidden="true">✕</span></button>`;
    const box = document.createElement('div');
    box.className = 'expand-box';
    box.append(media);
    view.append(box);
    document.body.append(view);

    const to = fit(ratio);
    Object.assign(box.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
    const from = scene.screenRect(stage) ?? new DOMRect(to.left + to.width * 0.3, to.top + to.height * 0.3, to.width * 0.4, to.height * 0.4);
    box.style.transform = flip(from, to);
    box.getBoundingClientRect(); // start from there
    requestAnimationFrame(() => {
      view.classList.add('on');
      box.style.transform = '';
    });

    open = { stage, box, view, back };
    scene.burst(true);
    lenis?.stop();
    document.documentElement.classList.add('expanded');
    view.querySelector<HTMLButtonElement>('.expand-close')!.focus({ preventScroll: true });
    view.addEventListener('click', (e) => {
      if (e.target === view || (e.target as Element).closest('.expand-close')) hide();
    });
  }

  function hide() {
    if (!open) return;
    const { stage, box, view, back } = open;
    open = null;
    scene.burst(false);
    lenis?.start();
    document.documentElement.classList.remove('expanded');
    const to = box.getBoundingClientRect();
    const home = scene.screenRect(stage);
    view.classList.remove('on');
    if (home) box.style.transform = flip(home, to);
    else box.style.opacity = '0';
    setTimeout(() => view.remove(), MS);
    (back ?? document.body).focus?.({ preventScroll: true });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
    // Keep focus inside while it's open: the close button is the only control besides the clip.
    if (e.key === 'Tab' && open) {
      const items = [...open.view.querySelectorAll<HTMLElement>('button, video')];
      const i = items.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      items[(i + (e.shiftKey ? items.length - 1 : 1)) % items.length]?.focus();
    }
  });
}
