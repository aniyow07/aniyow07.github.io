// Where each stage's shape sits on screen, and the angle the camera sees it
// from. Pure functions of the stage and the view size.
import type * as THREE from 'three';
import type { RunStage } from '../stages';

/** The visible area at the shape's depth, in world units, plus the CSS sizes it is fitted to. */
export interface View {
  w: number;
  h: number;
  /** Tall, narrow screens stack the shape above the text instead of beside it. */
  portrait: boolean;
  /** The window's width in CSS pixels, and the root font size, for matching the CSS layout. */
  cssW: number;
  rem: number;
}

/** Camera angle per stage: it looks at the shape slightly from the open side. */
export function cameraAngles(stages: RunStage[]) {
  return stages.map((st, i) => {
    const sign = st.side === 'right' ? -1 : st.side === 'left' ? 1 : 0;
    return {
      /** Azimuth: how far round the camera swings, in radians. */
      az: sign * (st.screen ? -0.04 : 0.24) + (st.side === 'center' ? 0.1 * Math.sin(i * 2.1) : 0),
      /** Elevation: how far above or below the shape it looks from. */
      el: (0.1 * Math.sin(i * 1.3 + 0.5)) * (st.screen ? 0.2 : 1),
    };
  });
}

/** Where the shape sits for stage `i`: out.x, out.y in world units, out.z = scale. */
export function placeStage(stage: RunStage, i: number, view: View, out: THREE.Vector3) {
  const { w: viewW, h: viewH } = view;
  if (view.portrait) {
    const s = Math.min(1, viewW / 4.9);
    // The hero's slope sits between the name and the intro, behind the text.
    return i === 0 ? out.set(0, viewH * 0.09, s * 0.8) : out.set(0, viewH * 0.2, s);
  }
  const s = Math.min(1.08, (viewW * 0.5) / 4.4, viewH / 4.6);
  // The contact bowl sits well to the right, clear of the text on the left.
  if (stage.id === 'contact') return out.set(viewW * 0.22, -viewH * 0.08, s * 0.86);
  if (stage.side === 'center') return out.set(viewW * 0.16, -viewH * 0.06, s * 1.12);
  const dir = stage.side === 'right' ? 1 : -1;
  const sc = stage.screen;
  if (sc) {
    // Fit the screen, and the particle frame around it, into the space beside
    // the text column, using the same sizes as the CSS (.col, --gut).
    const { cssW: W, rem } = view;
    const toWorld = viewW / W;
    const gut = Math.min(Math.max(1.25 * rem, 0.05 * W), 5.5 * rem);
    const col = Math.min(35 * rem, 0.44 * W) + Math.min(3 * rem, 0.03 * W);
    const free = W - 2 * gut - col - 2.5 * rem; // pixels left for the screen
    const fit = (free * 0.86 * toWorld) / sc.w; // leave room for the frame's glow
    const k = Math.min(s, fit);
    const cx = -viewW / 2 + (gut + free / 2) * toWorld;
    return out.set(dir * -cx, 0, k);
  }
  return out.set(dir * viewW * 0.24, 0, s);
}
