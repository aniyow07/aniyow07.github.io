import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { makeShape, PATH_SAMPLES, type Shape } from './shapes/core';
import { ballPath } from './sections/hero';
import type { RunStage } from './stages';

const NOISE = /* glsl */ `
// Simplex noise by Ian McEwan and Stefan Gustavson (MIT licence).
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
`;

const VERT = /* glsl */ `
${NOISE}
attribute vec3 aA;
attribute vec3 aB;
attribute float aToneA;
attribute float aToneB;
attribute vec2 aFxA;
attribute vec2 aFxB;
attribute vec4 aRand;
uniform float uMix;
uniform float uIntro;
uniform float uTime;
uniform float uTurb;
uniform float uPx;
uniform float uSize;
uniform float uFocus;
uniform float uAperture;
uniform float uFx;
uniform float uRevA;
uniform float uRevB;
uniform float uBall;
uniform float uBurst;
uniform vec3 uPath[${PATH_SAMPLES}];
uniform vec2 uPointer;
uniform float uPointerOn;
uniform vec3 uA1; uniform vec3 uA2; uniform vec3 uB1; uniform vec3 uB2;
varying vec3 vColor;
varying float vAlpha;

vec3 tint(float tone, vec3 c1, vec3 c2){
  vec3 neutral = vec3(0.62, 0.66, 0.78) * 0.5;
  // Tone 3 is a fixed lilac, for shapes that need a third colour (Morphe's logo).
  return tone > 2.5 ? vec3(0.48, 0.45, 0.98) : tone > 1.5 ? neutral : mix(c1, c2, tone);
}

vec3 pathAt(float t){
  float f = clamp(t, 0.0, 1.0) * float(${PATH_SAMPLES - 1});
  int i = int(floor(f));
  int j = min(i + 1, ${PATH_SAMPLES - 1});
  return mix(uPath[i], uPath[j], fract(f));
}

// Kinds that move by themselves, in one shape's own space:
//   BALL  rides the hero's descent path
//   SWAY  swings side to side like a hanging handle; fx.y is how far
//         (larger further below the pivot), and handles at different
//         depths swing slightly out of step
//   DROP  falls in from above and bounces to rest as the stage reveals
vec3 moveBy(vec3 p, vec2 fx, float rev){
  if (fx.x > 2.5 && fx.x < 3.5) return p + pathAt(uBall);
  if (fx.x > 4.5 && fx.x < 5.5) {
    float t = clamp(rev, 0.0, 1.0);
    return p + vec3(0.0, 3.2 * pow(1.0 - t, 2.0) * abs(cos(t * 8.5)) * uFx, 0.0);
  }
  if (fx.x > 3.5 && fx.x < 4.5) {
    float sw = 0.7 * sin(uTime * 1.3 + p.z * 0.9) + 0.3 * sin(uTime * 0.47 + p.z * 0.4 + 1.3);
    return p + vec3(sw * fx.y * uFx, 0.0, 0.0);
  }
  return p;
}

// x: brightness, y: visibility, for one point in one shape.
vec2 behave(vec2 fx, float rev){
  float kind = fx.x;
  if (kind > 0.5 && kind < 1.5) {
    float w = 0.5 + 0.5 * sin(6.28318 * (fx.y - uTime * 0.22));
    return vec2(mix(1.0, 0.45 + 2.4 * pow(w, 7.0), uFx), 1.0);
  }
  if (kind > 1.5 && kind < 2.5) {
    float seen = smoothstep(fx.y - 0.015, fx.y + 0.015, rev);
    // The newest points are the brightest: a drawing edge.
    float fresh = seen * (1.0 - smoothstep(fx.y, fx.y + 0.12, rev));
    return vec2(1.0 + 1.6 * fresh * uFx, mix(1.0, seen, uFx));
  }
  return vec2(1.0, 1.0);
}

void main(){
  // Each point leaves and arrives on its own schedule.
  float e = clamp(uMix * 1.6 - aRand.x * 0.6, 0.0, 1.0);
  e = e * e * (3.0 - 2.0 * e);
  vec3 a = moveBy(aA, aFxA, uRevA);
  vec3 b = moveBy(aB, aFxB, uRevB);
  vec3 p = mix(a, b, e);

  // A clip opened full size: the shape blows apart around it, then comes back.
  if (uBurst > 0.0) {
    vec3 dir = normalize(aRand.yzw - 0.5 + p * 0.15);
    p += dir * uBurst * (1.6 + aRand.x * 3.4);
  }

  // Mid-flight, points are carried along a noise field.
  float fly = sin(e * 3.14159);
  if (fly > 0.001 && uTurb > 0.0) {
    vec3 q = p * 0.55 + aRand.yzw * 0.6 + uTime * 0.05;
    vec3 flow = vec3(snoise(q), snoise(q + 31.7), snoise(q + 74.3));
    p += flow * fly * uTurb;
  }

  // Gentle breathing so a resting shape is never frozen.
  p += 0.012 * uFx * vec3(
    sin(uTime * 0.9 + aRand.y * 6.283),
    sin(uTime * 0.7 + aRand.z * 6.283),
    sin(uTime * 0.8 + aRand.w * 6.283));

  // First load: assemble from a wide scatter.
  float it = clamp(uIntro * 1.5 - aRand.z * 0.5, 0.0, 1.0);
  it = 1.0 - pow(1.0 - it, 3.0);
  vec3 scatter = normalize(aRand.yzw - 0.5) * (4.0 + aRand.x * 6.0);
  p = mix(scatter, p, it);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);

  // Points step aside for the pointer.
  vec2 d = mv.xy - uPointer;
  float push = exp(-dot(d, d) / 0.22) * uPointerOn;
  mv.xy += normalize(d + 0.0001) * push * 0.42;
  mv.z += push * 0.5;

  gl_Position = projectionMatrix * mv;

  vec2 fa = behave(aFxA, uRevA);
  vec2 fb = behave(aFxB, uRevB);
  float glow = mix(fa.x, fb.x, e);
  float seen = mix(fa.y, fb.y, e);

  // Depth of field: points away from the focal plane grow and thin out.
  float base = uSize * (0.55 + aRand.w * 0.9) * (1.0 + push * 1.5) * (0.85 + 0.15 * glow);
  float coc = abs(-mv.z - uFocus) * uAperture;
  float size = base + coc;
  gl_PointSize = max(1.0, size * uPx / -mv.z);
  float thin = max(0.05, (base * base) / (size * size));

  vColor = mix(tint(aToneA, uA1, uA2), tint(aToneB, uB1, uB2), e) * glow;
  vAlpha = thin * seen * (0.25 + 0.75 * it);
}
`;

const FRAG = /* glsl */ `
precision mediump float;
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.08, d);
  gl_FragColor = vec4(vColor * a * vAlpha * uOpacity, 1.0);
}
`;

// Out-of-focus dust drifting through the whole space.
const DUST_VERT = /* glsl */ `
attribute vec4 aRand;
uniform float uTime;
uniform float uScroll;
uniform float uPx;
uniform float uFocus;
uniform float uAperture;
varying float vAlpha;
varying float vSeed;
void main(){
  vec3 p = position;
  p.y = mod(p.y + uScroll * (0.6 + aRand.x) + uTime * 0.05 * (aRand.y - 0.3) + 8.0, 16.0) - 8.0;
  p.x += sin(uTime * 0.1 + aRand.z * 6.283) * 0.4;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float base = 0.02;
  float size = base + abs(-mv.z - uFocus) * uAperture * 1.6;
  gl_PointSize = clamp(size * uPx / -mv.z, 1.0, 120.0);
  vAlpha = max(0.012, (base * base) / (size * size)) * (0.4 + aRand.w);
  vSeed = aRand.z;
}
`;
const DUST_FRAG = /* glsl */ `
precision mediump float;
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
varying float vSeed;
void main(){
  float d = length(gl_PointCoord - 0.5);
  // A soft disc with a slightly brighter rim, like a lens highlight.
  float a = smoothstep(0.5, 0.44, d) * (0.55 + 0.45 * smoothstep(0.2, 0.48, d));
  vec3 c = mix(uColor, vec3(1.0, 0.95, 0.9), step(0.8, vSeed) * 0.6);
  gl_FragColor = vec4(c * a * vAlpha * uOpacity, 1.0);
}
`;

const GLOW_FRAG = /* glsl */ `
precision mediump float;
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
void main(){
  float d = length(vUv - 0.5) * 2.0;
  float a = pow(max(0.0, 1.0 - d), 2.2);
  gl_FragColor = vec4(uColor * a * uOpacity, 1.0);
}
`;

// Last pass: a soft shoulder so dense areas keep their colour instead of
// clipping to white, then conversion for the display.
const EXPOSURE = 1.25;
const FinalShader = {
  uniforms: { tDiffuse: { value: null }, uBg: { value: new THREE.Color() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uBg;
    varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c = 1.0 - exp(-c * ${EXPOSURE.toFixed(2)});
      // Lay the light over the section's background colour.
      c = 1.0 - (1.0 - uBg) * (1.0 - c);
      c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      gl_FragColor = vec4(c, 1.0);
    }`,
};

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
}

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

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
  const DIST = 7.2;
  camera.position.z = DIST;

  const shapes: Shape[] = stages.map((st, i) => makeShape(st.shape, count, 1000 + i * 77));
  const pal = stages.map((st) => ({
    bg: new THREE.Color(st.bg),
    c1: new THREE.Color(st.c1),
    c2: new THREE.Color(st.c2),
  }));
  // Camera angle per stage: it looks at the shape slightly from the open side.
  const view = stages.map((st, i) => {
    const sign = st.side === 'right' ? -1 : st.side === 'left' ? 1 : 0;
    return {
      az: sign * (st.screen ? -0.04 : 0.24) + (st.side === 'center' ? 0.1 * Math.sin(i * 2.1) : 0),
      el: (0.1 * Math.sin(i * 1.3 + 0.5)) * (st.screen ? 0.2 : 1),
    };
  });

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
    uSize: { value: light ? 0.027 : 0.021 },
    uFocus: { value: DIST },
    uAperture: { value: reduced ? 0 : light ? 0.008 : 0.012 },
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
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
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

  const overlay = new THREE.Scene();
  const screenRig = new THREE.Group();
  overlay.add(screenRig);
  const screens = new Map<number, { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; el: HTMLVideoElement | HTMLCanvasElement }>();
  for (const [i, el] of opts.screens) {
    const size = stages[i].screen!;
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
      mat.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>\n diffuseColor.rgb = clamp((diffuseColor.rgb - 0.18) * ${contrast.toFixed(2)} + 0.18, 0.0, 1.0);`,
        );
      };
    }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size.w, size.h), mat);
    mesh.visible = false;
    screenRig.add(mesh);
    screens.set(i, { mesh, mat, el });
  }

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

  // Where the shape sits for a given stage: x, y in world units, z = scale.
  let viewW = 1, viewH = 1, portrait = false;
  const place = (i: number, out: THREE.Vector3) => {
    const side = stages[i].side;
    if (portrait) {
      const s = Math.min(1, viewW / 4.9);
      // The hero's slope sits between the name and the intro, behind the text.
      return i === 0 ? out.set(0, viewH * 0.09, s * 0.8) : out.set(0, viewH * 0.2, s);
    }
    const s = Math.min(1.08, (viewW * 0.5) / 4.4, viewH / 4.6);
    // The contact bowl sits well to the right, clear of the text on the left.
    if (stages[i].id === 'contact') return out.set(viewW * 0.22, -viewH * 0.08, s * 0.86);
    if (side === 'center') return out.set(viewW * 0.16, -viewH * 0.06, s * 1.12);
    const dir = side === 'right' ? 1 : -1;
    const sc = stages[i].screen;
    if (sc) {
      // Fit the screen, and the particle frame around it, into the space beside
      // the text column, using the same sizes as the CSS (.col, --gut).
      const W = window.innerWidth, toWorld = viewW / W;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const gut = Math.min(Math.max(1.25 * rem, 0.05 * W), 5.5 * rem);
      const col = Math.min(35 * rem, 0.44 * W) + Math.min(3 * rem, 0.03 * W);
      const free = W - 2 * gut - col - 2.5 * rem; // pixels left for the screen
      const fit = (free * 0.86 * toWorld) / sc.w; // leave room for the frame's glow
      const k = Math.min(s, fit);
      const cx = -viewW / 2 + (gut + free / 2) * toWorld;
      return out.set(dir * -cx, 0, k);
    }
    return out.set(dir * viewW * 0.24, 0, s);
  };

  function resize() {
    // The canvas is sized in CSS (large viewport height), so a phone's
    // address bar sliding away does not resize the scene.
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio, dprCap);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    const fxDpr = Math.min(dpr, fxCap);
    composer.setPixelRatio(fxDpr);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    viewH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * DIST;
    viewW = viewH * camera.aspect;
    portrait = camera.aspect < 0.9;
    uniforms.uPx.value = ((h * fxDpr) / viewH) * DIST;
  }
  resize();

  // Pointer, in view-space units at the shape's depth.
  const pointer = new THREE.Vector2(0, 0);
  let pointerActive = 0;
  window.addEventListener('pointermove', (e) => {
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
    pointerActive = 1;
  }, { passive: true });
  window.addEventListener('pointerleave', () => (pointerActive = 0));
  window.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') pointerActive = 0; });
  window.addEventListener('pointercancel', () => (pointerActive = 0));

  const bg = new THREE.Color();
  const pa = new THREE.Vector3(), pb = new THREE.Vector3();
  const reveal = new Float32Array(stages.length).fill(reduced ? 2 : 0);
  let spin = 0, tiltX = 0, tiltY = 0, dolly = 0, first = true;
  let bursting = false;
  let lifted = -1;
  const fades = new Map<number, number>();
  let curS = 0;
  let last = performance.now(), time = 0, introAt = reduced ? 0 : Infinity;

  function frame({ s, dim, velocity, ball, scroll }: FrameState) {
    const now = performance.now();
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
      const az = view[i].az + (view[i + 1].az - view[i].az) * m;
      const el = view[i].el + (view[i + 1].el - view[i].el) * m;
      const travel = Math.sin(Math.PI * f);
      const r = DIST * (1 + 0.2 * travel + 0.08 * dolly) * (1.25 - 0.25 * uniforms.uIntro.value);
      camera.position.set(Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r + travel * 0.5, Math.cos(az) * Math.cos(el) * r);
      camera.lookAt(0, 0, 0);
      camera.rotation.z += az * 0.12 + travel * 0.05 * (i % 2 ? 1 : -1);
      uniforms.uFocus.value = r;
    }
    dustUniforms.uScroll.value = scroll * 1.6;

    const half = viewH / 2;
    uniforms.uPointer.value.set(pointer.x * half * camera.aspect, pointer.y * half);
    uniforms.uPointerOn.value += ((reduced ? 0 : pointerActive) - uniforms.uPointerOn.value) * k;

    // Fewer points on phones, so each one is brighter there.
    // Screen stages are dimmer still, so the frame does not outshine the clip.
    const opacity = (light ? 0.62 : 0.36) * (1 - 0.7 * framed) * (1 - dim);
    uniforms.uOpacity.value += (opacity - uniforms.uOpacity.value) * k;
    glowUniforms.uOpacity.value = 0.12 * (1 - dim * 0.6);
    dustUniforms.uOpacity.value = 0.55 * (1 - dim * 0.5);

    // Screens fade in once the particles have nearly formed their frame.
    screenRig.position.copy(rig.position);
    screenRig.scale.copy(rig.scale);
    screenRig.rotation.copy(rig.rotation);
    for (const [idx, sc2] of screens) {
      const near = Math.max(0, 1 - Math.abs(s - idx));
      // Fade in as the frame forms; fade out quickly on the way to the next
      // section, so the screen never slides across that section's text.
      // Both fades are short: a half-faded clip reads as a dark sheet over the
      // particles, so the screen should spend as little time in between as it can.
      const o = s <= idx ? THREE.MathUtils.smoothstep(near, 0.82, 0.97) : 1 - THREE.MathUtils.smoothstep(s - idx, 0.02, 0.1);
      fades.set(idx, o);
      // While its clip is open full size the screen steps aside, so no dimmed
      // copy of it sits behind the player.
      sc2.mat.opacity = idx === lifted ? 0 : o;
      sc2.mesh.visible = idx !== lifted && o > 0.01;
      sc2.mesh.scale.setScalar(0.94 + 0.06 * o);
      if (sc2.el instanceof HTMLVideoElement) {
        // Start fetching a clip one stage ahead, so it is ready when its screen forms.
        if (Math.abs(s - idx) < 1.6 && sc2.el.preload === 'none') {
          sc2.el.preload = 'auto';
          sc2.el.load();
        }
        if (near > 0.3 && sc2.el.paused) sc2.el.play().catch(() => {});
        else if (near <= 0.05 && !sc2.el.paused) sc2.el.pause();
      }
    }

    first = false;
    composer.render();
    if (screens.size) {
      renderer.autoClear = false;
      renderer.render(overlay, camera);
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

  function screenRect(stage: number) {
    const sc = screens.get(stage);
    if (!sc || (fades.get(stage) ?? 0) < 0.9) return null;
    sc.mesh.updateMatrixWorld();
    const { w, h } = stages[stage].screen!;
    const pts = [[-w / 2, h / 2], [w / 2, h / 2], [w / 2, -h / 2], [-w / 2, -h / 2]].map(([px, py]) =>
      cssPoint(sc.mesh.localToWorld(v.set(px, py, 0))),
    );
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
    const left = Math.min(...xs), top = Math.min(...ys);
    return new DOMRect(left, top, Math.max(...xs) - left, Math.max(...ys) - top);
  }

  return {
    frame,
    resize,
    start: () => { if (!reduced) introAt = performance.now(); },
    toScreen,
    screenRect,
    burst: (on: boolean) => { bursting = on && !reduced; },
    lift: (stage: number) => { lifted = stage; },
  };
}
