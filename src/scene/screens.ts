// The floating screens: each project's clip (or chart, or pictures) on a
// rounded plane that the particles frame. They are drawn in their own pass,
// crisp, on top of the blurred and glowing particles.
import * as THREE from 'three';
import type { RunStage } from '../stages';
import type { ScreenPoint } from './index';

type ScreenElement = HTMLVideoElement | HTMLCanvasElement;
interface Screen { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; el: ScreenElement }

/** A white rounded rectangle on black, used to round the screen's corners. */
function roundedMask(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = Math.round((512 * h) / w);
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.beginPath();
  g.roundRect(0, 0, c.width, c.height, (512 * 0.07) / w);
  g.fill();
  return new THREE.CanvasTexture(c);
}

function makeScreen(stage: RunStage, el: ScreenElement, renderer: THREE.WebGLRenderer): Screen {
  const size = stage.screen!;
  const tex = el instanceof HTMLVideoElement ? new THREE.VideoTexture(el) : new THREE.CanvasTexture(el);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaMap: roundedMask(size.w, size.h), transparent: true, opacity: 0, depthTest: false, toneMapped: false });
  const m = size.project.media;
  const contrast = m.kind === 'video' ? m.contrast ?? 1 : 1;
  if (contrast !== 1) {
    // Stretch the clip's tones around mid-grey, for clips that look washed out.
    mat.customProgramCacheKey = () => `contrast-${contrast}`;
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n diffuseColor.rgb = clamp((diffuseColor.rgb - 0.18) * ${contrast.toFixed(2)} + 0.18, 0.0, 1.0);`,
      );
    };
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size.w, size.h), mat);
  mesh.visible = false;
  return { mesh, mat, el };
}

/** The screens for every screen stage, keyed by stage index. */
export function createScreens(stages: RunStage[], elements: Map<number, ScreenElement>, renderer: THREE.WebGLRenderer) {
  const overlay = new THREE.Scene();
  const rig = new THREE.Group();
  overlay.add(rig);
  const screens = new Map<number, Screen>();
  for (const [i, el] of elements) {
    const screen = makeScreen(stages[i], el, renderer);
    rig.add(screen.mesh);
    screens.set(i, screen);
  }
  // How far each screen has faded in, before any lift.
  const fades = new Map<number, number>();
  let lifted = -1;
  const v = new THREE.Vector3();

  /**
   * Moves the screens with the particle rig, fades them in and out with the
   * scroll position `s`, and plays each clip only while it is near.
   */
  function update(s: number, follow: THREE.Object3D) {
    rig.position.copy(follow.position);
    rig.scale.copy(follow.scale);
    rig.rotation.copy(follow.rotation);
    for (const [idx, sc] of screens) {
      const near = Math.max(0, 1 - Math.abs(s - idx));
      // Fade in as the frame forms; fade out quickly on the way to the next
      // section, so the screen never slides across that section's text.
      // Both fades are short: a half-faded clip reads as a dark sheet over the
      // particles, so the screen should spend as little time in between as it can.
      const o = s <= idx ? THREE.MathUtils.smoothstep(near, 0.82, 0.97) : 1 - THREE.MathUtils.smoothstep(s - idx, 0.02, 0.1);
      fades.set(idx, o);
      // While its clip is open full size the screen steps aside, so no dimmed
      // copy of it sits behind the player.
      sc.mat.opacity = idx === lifted ? 0 : o;
      sc.mesh.visible = idx !== lifted && o > 0.01;
      sc.mesh.scale.setScalar(0.94 + 0.06 * o);
      if (sc.el instanceof HTMLVideoElement) {
        // Start fetching a clip one stage ahead, so it is ready when its screen forms.
        if (Math.abs(s - idx) < 1.6 && sc.el.preload === 'none') {
          sc.el.preload = 'auto';
          sc.el.load();
        }
        if (near > 0.3 && sc.el.paused) sc.el.play().catch(() => {});
        else if (near <= 0.05 && !sc.el.paused) sc.el.pause();
      }
    }
  }

  /** A screen's rectangle on the page, once it has fully formed. */
  function rect(stage: number, toCss: (world: THREE.Vector3) => ScreenPoint) {
    const sc = screens.get(stage);
    if (!sc || (fades.get(stage) ?? 0) < 0.9) return null;
    sc.mesh.updateMatrixWorld();
    const { w, h } = stages[stage].screen!;
    const pts = [[-w / 2, h / 2], [w / 2, h / 2], [w / 2, -h / 2], [-w / 2, -h / 2]].map(([px, py]) =>
      toCss(sc.mesh.localToWorld(v.set(px, py, 0))),
    );
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
    const left = Math.min(...xs), top = Math.min(...ys);
    return new DOMRect(left, top, Math.max(...xs) - left, Math.max(...ys) - top);
  }

  /**
   * Gets the screens ready before they are needed: compiles their shader off
   * the main thread and uploads the drawn charts and pictures, one at a time
   * when the browser is idle. Done lazily, the first screen to appear froze
   * the page for about half a second.
   */
  async function warm(camera: THREE.Camera) {
    if (!screens.size) return;
    const shown = [...screens.values()].map((sc) => sc.mesh.visible);
    for (const sc of screens.values()) sc.mesh.visible = true;
    const compiled = renderer.compileAsync(overlay, camera);
    [...screens.values()].forEach((sc, k) => (sc.mesh.visible = shown[k]));
    await compiled;
    const idle = () => new Promise<void>((done) => ('requestIdleCallback' in window ? requestIdleCallback(() => done(), { timeout: 1000 }) : setTimeout(done, 50)));
    for (const sc of screens.values()) {
      if (!(sc.el instanceof HTMLCanvasElement) || !sc.mat.map) continue;
      await idle();
      renderer.initTexture(sc.mat.map);
    }
  }

  return {
    overlay,
    warm,
    size: screens.size,
    update,
    rect,
    /** Hide one screen while its clip is shown full size (-1 shows them all). */
    lift: (stage: number) => { lifted = stage; },
  };
}
