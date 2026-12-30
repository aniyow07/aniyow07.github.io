// The 3D scene behind the page: one cloud of particles that morphs from each
// section's shape into the next as you scroll, with drifting dust, a soft
// glow, and the floating project screens. The GLSL is in ./shaders, the
// screens in ./screens, and where each shape sits in ./placement.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { makeShape, PATH_SAMPLES, type Shape } from '../shapes/core';
import { ballPath } from '../sections/hero';
import type { RunStage } from '../stages';
import { cameraAngles, placeStage, type View } from './placement';
import { frameWatcher, LEVELS } from './quality';
import { createScreens } from './screens';
import { onPointerLeavesWindow } from '../ui/pointer';
import { DUST_FRAG, DUST_VERT, FinalShader, FRAG, GLOW_FRAG, QUAD_VERT, VERT } from './shaders';

export interface FrameState {
  /** Stage index plus progress into the next one. */
  s: number;
  /** 0..1 extra dimming, for when text scrolls over the shape. */
  dim: number;
  /** Scroll speed in px per second. */
  velocity: number;
  /** 0..1, how far the ball has rolled down the hero's descent path. */
  ball: number;
  /** Scroll position in viewport heights. */
  scroll: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface SceneApi {
  frame(state: FrameState): void;
  resize(): void;
  /** Begin the opening assembly. */
  start(): void;
  /**
   * Where a point in a stage's own shape is on screen, in CSS pixels, or null
   * when that stage isn't the one showing.
   */
  toScreen(stage: number, p: [number, number, number]): ScreenPoint | null;
  /** A project screen's rectangle on screen, in CSS pixels, once it has fully formed. */
  screenRect(stage: number): DOMRect | null;
  /** Whether a stage is the one on screen right now (not mid-way to another). */
  showing(stage: number): boolean;
  /** Scatter the particles (a clip opened full size), or bring them back. */
  burst(on: boolean): void;
  /** Hide one screen while its clip is shown full size (-1 shows them all). */
  lift(stage: number): void;
}

export interface SceneOptions {
  reduced: boolean;
  /** Fewer points and no bloom, for phones. */
  light: boolean;
  stages: RunStage[];
  /** A video or canvas for each screen stage, keyed by stage index. */
  screens: Map<number, HTMLVideoElement | HTMLCanvasElement>;
  /** WebGL is drawn on the CPU here, so start with a much lighter scene. */
  software: boolean;
}

/** 0..n-1 in a random order. */
function shuffled(n: number) {
  const out = new Uint32Array(n);
  for (let i = 0; i < n; i++) out[i] = i;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A shape with its points rearranged: point k of the result is point order[k]. */
function reorder(shape: Shape, order: Uint32Array): Shape {
  const pos = new Float32Array(shape.pos.length), tone = new Float32Array(shape.tone.length), fx = new Float32Array(shape.fx.length);
  order.forEach((from, k) => {
    pos[k * 3] = shape.pos[from * 3];
    pos[k * 3 + 1] = shape.pos[from * 3 + 1];
    pos[k * 3 + 2] = shape.pos[from * 3 + 2];
    tone[k] = shape.tone[from];
    fx[k * 2] = shape.fx[from * 2];
    fx[k * 2 + 1] = shape.fx[from * 2 + 1];
  });
  return { pos, tone, fx };
}

export function createScene(canvas: HTMLCanvasElement, opts: SceneOptions): SceneApi | null {
  const { reduced, light, stages } = opts;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }

  const count = light ? 20000 : 64000;
  // The canvas is as sharp as the display allows, so clips stay crisp; the
  // glowing particles are processed at a lower resolution, where it is not noticed.
  const dprCap = light ? 1.75 : 2.5;
  const fxCap = light ? 1.75 : 1.5;

  // With a GPU the scene is always drawn in full. With graphics drawn on the
  // CPU it starts lighter (see ./quality).
  let level = opts.software ? 1 : 0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
  const DIST = 7.2;
  camera.position.z = DIST;

  // Every shape is put in the same random order, so point i still travels to
  // point i of the next shape, and the first n points are an even sample of
  // each one: drawing fewer points on a slow machine is just a shorter range.
  const order = shuffled(count);
  const shapes: Shape[] = stages.map((st, i) => reorder(makeShape(st.shape, count, 1000 + i * 77), order));
  const pal = stages.map((st) => ({
    bg: new THREE.Color(st.bg),
    c1: new THREE.Color(st.c1),
    c2: new THREE.Color(st.c2),
  }));
  const angles = cameraAngles(stages);

  // ---- Particles ----

  const geo = new THREE.BufferGeometry();
  const attr = (size: number) => new THREE.BufferAttribute(new Float32Array(count * size), size);
  const aA = attr(3), aB = attr(3), tA = attr(1), tB = attr(1), fA = attr(2), fB = attr(2);
  const rand = new Float32Array(count * 4);
  for (let i = 0; i < rand.length; i++) rand[i] = Math.random();
  geo.setAttribute('position', attr(3));
  geo.setAttribute('aA', aA);
  geo.setAttribute('aB', aB);
  geo.setAttribute('aToneA', tA);
  geo.setAttribute('aToneB', tB);
  geo.setAttribute('aFxA', fA);
  geo.setAttribute('aFxB', fB);
  geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));

  const path = ballPath();
  const uniforms = {
    uMix: { value: 0 },
    uIntro: { value: reduced ? 1 : 0 },
    uTime: { value: 0 },
    uTurb: { value: reduced ? 0 : 0.9 },
    uPx: { value: 1 },
    uSize: { value: 1 },
    uFocus: { value: DIST },
    uAperture: { value: 0 },
    uFx: { value: reduced ? 0 : 1 },
    uRevA: { value: 1 },
    uRevB: { value: 1 },
    uBall: { value: 0 },
    uBurst: { value: 0 },
    uPath: { value: Array.from({ length: PATH_SAMPLES }, (_, i) => new THREE.Vector3(path[i * 3], path[i * 3 + 1], path[i * 3 + 2])) },
    uOpacity: { value: 0.5 },
    uPointer: { value: new THREE.Vector2(99, 99) },
    uPointerOn: { value: 0 },
    uA1: { value: new THREE.Color() },
    uA2: { value: new THREE.Color() },
    uB1: { value: new THREE.Color() },
    uB2: { value: new THREE.Color() },
  };
  const additive = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending };

  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, ...additive }));
  points.frustumCulled = false;

  const glowUniforms = { uColor: { value: new THREE.Color() }, uOpacity: { value: 0.12 } };
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 9),
    new THREE.ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: GLOW_FRAG,
      uniforms: glowUniforms,
      ...additive,
    }),
  );

  // ---- Dust ----

  const dustCount = reduced ? 0 : light ? 160 : 520;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustRand = new Float32Array(dustCount * 4);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 22;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 16;
    dustPos[i * 3 + 2] = -7 + Math.random() * 12.5;
    for (let k = 0; k < 4; k++) dustRand[i * 4 + k] = Math.random();
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aRand', new THREE.BufferAttribute(dustRand, 4));
  const dustUniforms = {
    uTime: uniforms.uTime,
    uScroll: { value: 0 },
    uPx: uniforms.uPx,
    uFocus: uniforms.uFocus,
    uAperture: { value: 0.03 },
    uColor: glowUniforms.uColor,
    uOpacity: { value: 0.55 },
  };
  const dust = new THREE.Points(dustGeo, new THREE.ShaderMaterial({ vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, uniforms: dustUniforms, ...additive }));
  dust.frustumCulled = false;

  const rig = new THREE.Group();
  rig.add(points);
  scene.add(glow, dust, rig);

  // ---- Floating screens, drawn crisp on top of the processed particles ----

  const screens = createScreens(stages, opts.screens, renderer);

  // ---- Post-processing ----

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = light ? null : new UnrealBloomPass(new THREE.Vector2(1, 1), 0.15, 0.5, 0.55);
  if (bloom) composer.addPass(bloom);
  const finalPass = new ShaderPass(FinalShader);
  composer.addPass(finalPass);
  renderer.setClearColor(0x000000, 1);

  let loaded = -1;
  function load(i: number) {
    if (i === loaded) return;
    const j = Math.min(i + 1, shapes.length - 1);
    (aA.array as Float32Array).set(shapes[i].pos);
    (aB.array as Float32Array).set(shapes[j].pos);
    (tA.array as Float32Array).set(shapes[i].tone);
    (tB.array as Float32Array).set(shapes[j].tone);
    (fA.array as Float32Array).set(shapes[i].fx);
    (fB.array as Float32Array).set(shapes[j].fx);
    for (const a of [aA, aB, tA, tB, fA, fB]) a.needsUpdate = true;
    uniforms.uA1.value.copy(pal[i].c1);
    uniforms.uA2.value.copy(pal[i].c2);
    uniforms.uB1.value.copy(pal[j].c1);
    uniforms.uB2.value.copy(pal[j].c2);
    loaded = i;
  }

  const view: View = { w: 1, h: 1, portrait: false, cssW: window.innerWidth, rem: 16 };
  const place = (i: number, out: THREE.Vector3) => placeStage(stages[i], i, view, out);

  function resize() {
    // The canvas is sized in CSS (large viewport height), so a phone's
    // address bar sliding away does not resize the scene.
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    const q = LEVELS[level];
    const dpr = Math.min(window.devicePixelRatio, dprCap, q.dpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    const fxDpr = Math.min(dpr, fxCap, q.fxDpr);
    composer.setPixelRatio(fxDpr);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    view.h = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * DIST;
    view.w = view.h * camera.aspect;
    view.portrait = camera.aspect < 0.9;
    view.cssW = window.innerWidth;
    view.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    uniforms.uPx.value = ((h * fxDpr) / view.h) * DIST;
  }

  // Settings that follow the quality level. With fewer points drawn, each is a
  // little brighter, so the shapes keep their weight.
  let pointBoost = 1;
  function applyQuality() {
    const q = LEVELS[level];
    geo.setDrawRange(0, Math.round(count * q.keep));
    uniforms.uSize.value = light ? 0.027 : 0.021;
    uniforms.uAperture.value = reduced ? 0 : (light ? 0.008 : 0.012) * q.dof;
    pointBoost = q.keep ** -0.4;
    if (bloom) bloom.enabled = q.bloom;
    dust.visible = q.dust;
    document.documentElement.dataset.quality = String(level);
    resize();
  }
  applyQuality();
  const tooSlow = frameWatcher();
  const createdAt = performance.now();

  // Pointer, in view-space units at the shape's depth.
  const pointer = new THREE.Vector2(0, 0);
  let pointerActive = 0;
  window.addEventListener('pointermove', (e) => {
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
    pointerActive = 1;
  }, { passive: true });
  onPointerLeavesWindow(() => (pointerActive = 0));
  window.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') pointerActive = 0; });
  window.addEventListener('pointercancel', () => (pointerActive = 0));

  const bg = new THREE.Color();
  const pa = new THREE.Vector3(), pb = new THREE.Vector3();
  const reveal = new Float32Array(stages.length).fill(reduced ? 2 : 0);
  let spin = 0, tiltX = 0, tiltY = 0, dolly = 0, first = true;
  let bursting = false;
  let curS = 0;
  let last = performance.now(), time = 0, introAt = reduced ? 0 : Infinity;

  function frame({ s, dim, velocity, ball, scroll }: FrameState) {
    const now = performance.now();
    // The first moments are busy (shaders compiling, pictures loading), so
    // frame times only count after that.
    if (opts.software && now - createdAt > 2500 && level < LEVELS.length - 1 && tooSlow(now - last, now)) {
      level++;
      applyQuality();
    }
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    const max = stages.length - 1;
    s = Math.min(Math.max(s, 0), max);
    const i = Math.min(Math.floor(s), max - 1);
    const f = s - i;
    const m = f * f * (3 - 2 * f);
    load(i);

    uniforms.uMix.value = f;
    uniforms.uTime.value = time;
    curS = s;
    uniforms.uBall.value = ball;
    uniforms.uBurst.value += ((bursting ? 1 : 0) - uniforms.uBurst.value) * (1 - Math.exp(-dt * 3)); // the same pace out and back
    if (!reduced) uniforms.uIntro.value = Math.min(1, Math.max(0, (now - introAt) / 2600));

    // Reveals: a stage draws itself in once it is the current one.
    if (!reduced) {
      const current = Math.round(s);
      for (let k = 0; k < reveal.length; k++) {
        if (k === current) reveal[k] = Math.min(1.2, reveal[k] + dt / 2.4);
        else if (Math.abs(s - k) > 0.95) reveal[k] = 0;
      }
      reveal[0] = ball * 1.02; // the hero's trail follows the ball
    }
    uniforms.uRevA.value = reveal[i];
    uniforms.uRevB.value = reveal[i + 1];

    bg.copy(pal[i].bg).lerp(pal[i + 1].bg, m);
    finalPass.uniforms.uBg.value.copy(bg);

    place(i, pa);
    place(i + 1, pb);
    const x = pa.x + (pb.x - pa.x) * m, y = pa.y + (pb.y - pa.y) * m, sc = pa.z + (pb.z - pa.z) * m;
    rig.position.set(x, y, 0);
    rig.scale.setScalar(sc);
    glow.position.set(x, y, -1.5);
    glow.scale.setScalar(sc);
    glowUniforms.uColor.value.copy(pal[i].c1).lerp(pal[i + 1].c1, m);

    // Scrolling spins the shape a little; it settles back when you stop.
    const sway = stages[i].sway + (stages[i + 1].sway - stages[i].sway) * m;
    const k = first ? 1 : 1 - Math.exp(-dt * 4);
    spin += (THREE.MathUtils.clamp(velocity * 0.00035, -0.5, 0.5) - spin) * k;
    tiltX += (-pointer.y * 0.16 * pointerActive - tiltX) * k;
    tiltY += (pointer.x * 0.28 * pointerActive - tiltY) * k;
    // While a screen is up the rig holds nearly still, so the clip reads clearly.
    const framed = (stages[i].screen ? 1 - m : 0) + (stages[i + 1].screen ? m : 0);
    const loose = 1 - 0.8 * framed;
    rig.rotation.y = (reduced ? 0 : Math.sin(time * 0.22) * sway) + (tiltY + spin) * loose;
    rig.rotation.x = (tiltX + (reduced ? 0 : Math.sin(time * 0.17) * 0.05)) * loose;

    // Camera: each stage has its own angle; between stages it pulls back and
    // swings round, and fast scrolling pushes it a little further out.
    if (!reduced) {
      dolly += (Math.min(1, Math.abs(velocity) / 3500) - dolly) * k;
      const az = angles[i].az + (angles[i + 1].az - angles[i].az) * m;
      const el = angles[i].el + (angles[i + 1].el - angles[i].el) * m;
      const travel = Math.sin(Math.PI * f);
      const r = DIST * (1 + 0.2 * travel + 0.08 * dolly) * (1.25 - 0.25 * uniforms.uIntro.value);
      camera.position.set(Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r + travel * 0.5, Math.cos(az) * Math.cos(el) * r);
      camera.lookAt(0, 0, 0);
      camera.rotation.z += az * 0.12 + travel * 0.05 * (i % 2 ? 1 : -1);
      uniforms.uFocus.value = r;
    }
    dustUniforms.uScroll.value = scroll * 1.6;

    const half = view.h / 2;
    uniforms.uPointer.value.set(pointer.x * half * camera.aspect, pointer.y * half);
    uniforms.uPointerOn.value += ((reduced ? 0 : pointerActive) - uniforms.uPointerOn.value) * k;

    // Fewer points on phones, so each one is brighter there.
    // Screen stages are dimmer still, so the frame does not outshine the clip.
    const opacity = (light ? 0.62 : 0.36) * pointBoost * (1 - 0.7 * framed) * (1 - dim);
    uniforms.uOpacity.value += (opacity - uniforms.uOpacity.value) * k;
    glowUniforms.uOpacity.value = 0.12 * (1 - dim * 0.6);
    dustUniforms.uOpacity.value = 0.55 * (1 - dim * 0.5);

    // Screens fade in once the particles have nearly formed their frame.
    screens.update(s, rig);

    first = false;
    composer.render();
    if (screens.size) {
      renderer.autoClear = false;
      renderer.render(screens.overlay, camera);
      renderer.autoClear = true;
    }
  }

  // ---- Screen positions, for the page's interactive bits ----

  const v = new THREE.Vector3();
  const cssPoint = (world: THREE.Vector3): ScreenPoint => {
    world.project(camera);
    const r = canvas.getBoundingClientRect();
    return { x: r.left + ((world.x + 1) / 2) * r.width, y: r.top + ((1 - world.y) / 2) * r.height };
  };
  const showing = (stage: number) => Math.abs(curS - stage) < 0.18;

  function toScreen(stage: number, p: [number, number, number]) {
    if (!showing(stage)) return null;
    rig.updateMatrixWorld();
    return cssPoint(rig.localToWorld(v.set(p[0], p[1], p[2])));
  }

  return {
    frame,
    resize,
    start: () => {
      if (!reduced) introAt = performance.now();
      screens.warm(camera).catch(() => {});
    },
    toScreen,
    screenRect: (stage: number) => screens.rect(stage, cssPoint),
    showing,
    burst: (on: boolean) => { bursting = on && !reduced; },
    lift: screens.lift,
  };
}
