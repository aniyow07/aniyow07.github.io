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
    // A click on the open player's backdrop closes it; it must not then reopen
    // the clip whose screen happens to sit under that spot.
    if (open || isControl(e.target) || (e.target instanceof Element && e.target.closest('.expand-view'))) return;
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

    // The flight needs a picture from its very first frame, and a new video
    // only has one once it decodes. So a still of the frame on screen flies out
    // first, and the player fades in over it as soon as it can play. The scene's
    // own video stays where it is: moving it into the page can leave the 3D
    // screen drawing black in Chrome.
    const still = document.createElement('canvas');
    still.className = 'still';
    still.width = el instanceof HTMLVideoElement ? el.videoWidth || 2 : el.width;
    still.height = el instanceof HTMLVideoElement ? el.videoHeight || 2 : el.height;
    try { still.getContext('2d')!.drawImage(el, 0, 0, still.width, still.height); } catch { /* not ready yet */ }
    const media: HTMLElement[] = [still];
    if (el instanceof HTMLVideoElement) {
      const v = document.createElement('video');
      v.src = el.currentSrc || el.src;
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.controls = true;
      v.currentTime = el.currentTime || 0;
      v.setAttribute('aria-label', sc.project.title);
      v.addEventListener('playing', () => v.classList.add('ready'), { once: true });
      v.play().catch(() => {});
      media.push(v);
    } else {
      still.setAttribute('aria-label', sc.project.title);
      still.setAttribute('role', 'img');
    }

    const view = document.createElement('div');
    view.className = 'expand-view';
    view.setAttribute('role', 'dialog');
    view.setAttribute('aria-modal', 'true');
    view.setAttribute('aria-label', `${sc.project.title}, full size`);
    // The page mustn't scroll underneath. Hiding its scrollbar (overflow hidden,
    // or Lenis's stop) would change the page's width mid-flight and jolt the
    // scene, so scrolling input is simply swallowed while this is open.
    view.dataset.lenisPrevent = '';
    view.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
    view.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    view.innerHTML = `<button class="expand-close" type="button" aria-label="Close">Close <span aria-hidden="true">✕</span></button>`;
    const box = document.createElement('div');
    box.className = 'expand-box';
    box.append(...media);
    view.append(box);
    document.body.append(view);

    const to = fit(ratio);
    Object.assign(box.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
    const from = scene.screenRect(stage) ?? new DOMRect(to.left + to.width * 0.3, to.top + to.height * 0.3, to.width * 0.4, to.height * 0.4);
    box.style.transform = flip(from, to);
    box.getBoundingClientRect(); // start from there
    // Two frames, so the browser has drawn the start before the flight begins.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      view.classList.add('on');
      box.style.transform = '';
    }));

    open = { stage, box, view, back };
    scene.burst(true);
    scene.lift(stage);
    // Stop any smooth-scroll glide that was still running, so the page holds still.
    lenis?.scrollTo(window.scrollY, { immediate: true, force: true });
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
    const to = box.getBoundingClientRect();
    const home = scene.screenRect(stage);
    view.classList.remove('on');
    if (home) box.style.transform = flip(home, to);
    else box.style.opacity = '0';
    setTimeout(() => {
      // The box has landed on the screen's spot: show the screen again.
      if (!open) scene.lift(-1);
      view.remove();
    }, MS);
    (back ?? document.body).focus?.({ preventScroll: true });
  }

  const SCROLL_KEYS = new Set([' ', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown']);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
    if (open && SCROLL_KEYS.has(e.key) && !(e.target instanceof HTMLVideoElement)) e.preventDefault();
    // Keep focus inside while it's open: the close button is the only control besides the clip.
    if (e.key === 'Tab' && open) {
      const items = [...open.view.querySelectorAll<HTMLElement>('button, video')];
      const i = items.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      items[(i + (e.shiftKey ? items.length - 1 : 1)) % items.length]?.focus();
    }
  });
}
