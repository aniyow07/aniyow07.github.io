// Small pointer helpers shared by the scene and the page's interactive bits.

/**
 * Runs `fn` when the pointer leaves the browser window, or the window loses
 * focus. ('pointerleave' isn't fired at window or document, so listening for
 * it there never runs. A 'pointerout' with nothing to go to means the pointer
 * left the page.)
 */
export function onPointerLeavesWindow(fn: () => void) {
  document.addEventListener('pointerout', (e) => {
    if (!e.relatedTarget) fn();
  });
  window.addEventListener('blur', fn);
}

/** True for links, buttons and the text column, where a click or hover belongs to the page, not the 3D scene. */
export const isControl = (t: EventTarget | null) =>
  t instanceof Element && !!t.closest('a, button, input, summary, details, .col');
