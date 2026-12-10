import type Lenis from 'lenis';

// Lets a section move the page without fighting the smooth scroller: with
// Lenis running, a plain window.scrollBy would be undone on its next frame.

let lenis: Lenis | null = null;

export function useScroller(l: Lenis | null) {
  lenis = l;
}

/** Moves the page by dy pixels at once. */
export function jumpBy(dy: number) {
  if (!dy) return;
  if (lenis) lenis.scrollTo(lenis.scroll + dy, { immediate: true, force: true });
  else window.scrollBy(0, dy);
}
