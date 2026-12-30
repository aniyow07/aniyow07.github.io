// How much the scene draws, for machines without a GPU. Level 0 is the full
// look, and the only one used with a GPU. With WebGL drawn on the CPU the
// scene starts at level 1, and steps down to 2 only if even that crawls.
// Most of the CPU's time goes on the canvas's size, not the particle count,
// so the lighter levels keep the glow and most of the points and lower the
// resolution instead.

export interface Quality {
  /** Share of the particles drawn, 0..1. */
  keep: number;
  /** Highest pixel ratio for the canvas, and for the glowing particles. */
  dpr: number;
  fxDpr: number;
  bloom: boolean;
  /** Depth-of-field blur, as a share of the full amount. Big blurred points are slow to fill. */
  dof: number;
  dust: boolean;
}

export const LEVELS: Quality[] = [
  { keep: 1, dpr: Infinity, fxDpr: Infinity, bloom: true, dof: 1, dust: true },
  { keep: 0.6, dpr: 0.5, fxDpr: 0.5, bloom: true, dof: 0.3, dust: true },
  { keep: 0.3, dpr: 0.5, fxDpr: 0.5, bloom: false, dof: 0, dust: false },
];

/**
 * True when WebGL is drawn on the CPU (graphics acceleration off, or no
 * usable GPU driver). The full scene runs at a few frames a second there.
 */
export function isSoftwareGL(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|basic render|llvmpipe|softpipe|software|warp/i.test(name);
}

/**
 * Watches how long frames take and says when to step down a level. Frames are
 * judged over one-second windows by their median, so one slow frame (a clip
 * loading, a tab switch) doesn't count. The bar is about 12 fps: on the CPU,
 * level 1 runs near 18, and only a much slower machine needs level 2.
 */
export function frameWatcher() {
  const gaps: number[] = [];
  let windowStart = 0;
  return (gapMs: number, now: number): boolean => {
    if (gapMs > 250) return false; // a hidden tab or a pause, not a slow frame
    if (!gaps.length) windowStart = now;
    gaps.push(gapMs);
    if (now - windowStart < 1000) return false;
    gaps.sort((a, b) => a - b);
    const median = gaps[gaps.length >> 1];
    gaps.length = 0;
    return median > 80;
  };
}
