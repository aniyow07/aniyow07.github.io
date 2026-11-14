import * as THREE from 'three';
import { makeShape, type Shape } from './shapes';
import { stages } from './content';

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
attribute vec4 aRand;
uniform float uMix;
uniform float uIntro;
uniform float uTime;
uniform float uTurb;
uniform float uPx;
uniform float uSize;
uniform vec2 uPointer;
uniform float uPointerOn;
uniform vec3 uA1; uniform vec3 uA2; uniform vec3 uB1; uniform vec3 uB2;
varying vec3 vColor;
varying float vAlpha;

vec3 tint(float tone, vec3 c1, vec3 c2){
  vec3 neutral = vec3(0.62, 0.66, 0.78) * 0.55;
  return tone > 1.5 ? neutral : mix(c1, c2, tone);
}

void main(){
  // Each point leaves and arrives on its own schedule.
  float e = clamp(uMix * 1.6 - aRand.x * 0.6, 0.0, 1.0);
  e = e * e * (3.0 - 2.0 * e);
  vec3 p = mix(aA, aB, e);

  // Mid-flight, points are carried along a noise field.
  float fly = sin(e * 3.14159);
  if (fly > 0.001 && uTurb > 0.0) {
    vec3 q = p * 0.55 + aRand.yzw * 0.6 + uTime * 0.05;
    vec3 flow = vec3(snoise(q), snoise(q + 31.7), snoise(q + 74.3));
    p += flow * fly * uTurb;
  }

  // Gentle breathing so a resting shape is never frozen.
  p += 0.012 * vec3(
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
  float size = uSize * (0.55 + aRand.w * 0.9) * (1.0 + push * 1.5);
  gl_PointSize = max(1.0, size * uPx / -mv.z);

  vColor = mix(tint(aToneA, uA1, uA2), tint(aToneB, uB1, uB2), e);
  float depth = smoothstep(12.0, 5.0, -mv.z);
  vAlpha = (0.35 + 0.65 * depth) * (0.25 + 0.75 * it);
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

export interface SceneApi {
  /** s: section index plus progress into the next one. dim: 0..1 extra dimming. */
  frame(s: number, dim: number, velocity: number): void;
  resize(): void;
  bg: THREE.Color;
}

export function createScene(canvas: HTMLCanvasElement, reduced: boolean): SceneApi | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }

  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const count = small || coarse ? 20000 : 64000;
  const dprCap = small || coarse ? 1.75 : 2;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  const DIST = 7.2;
  camera.position.z = DIST;

  const shapes: Shape[] = stages.map((st, i) => makeShape(st.shape, count, 1000 + i * 77));
  const pal = stages.map((st) => ({
    bg: new THREE.Color(st.bg),
    c1: new THREE.Color(st.c1),
    c2: new THREE.Color(st.c2),
  }));

  const geo = new THREE.BufferGeometry();
  const aA = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const aB = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const tA = new THREE.BufferAttribute(new Float32Array(count), 1);
  const tB = new THREE.BufferAttribute(new Float32Array(count), 1);
  const rand = new Float32Array(count * 4);
  for (let i = 0; i < rand.length; i++) rand[i] = Math.random();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aA', aA);
  geo.setAttribute('aB', aB);
  geo.setAttribute('aToneA', tA);
  geo.setAttribute('aToneB', tB);
  geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));

  const uniforms = {
    uMix: { value: 0 },
    uIntro: { value: reduced ? 1 : 0 },
    uTime: { value: 0 },
    uTurb: { value: reduced ? 0 : 0.9 },
    uPx: { value: 1 },
    uSize: { value: small || coarse ? 0.027 : 0.021 },
    uOpacity: { value: 0.8 },
    uPointer: { value: new THREE.Vector2(99, 99) },
    uPointerOn: { value: 0 },
    uA1: { value: new THREE.Color() },
    uA2: { value: new THREE.Color() },
    uB1: { value: new THREE.Color() },
    uB2: { value: new THREE.Color() },
  };

  const points = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  points.frustumCulled = false;

  const glowUniforms = { uColor: { value: new THREE.Color() }, uOpacity: { value: 0.22 } };
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 9),
    new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: GLOW_FRAG,
      uniforms: glowUniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  glow.position.z = -1.5;

  const rig = new THREE.Group();
  rig.add(points);
  scene.add(glow, rig);

  let loaded = -1;
  function load(i: number) {
    if (i === loaded) return;
    const j = Math.min(i + 1, shapes.length - 1);
    (aA.array as Float32Array).set(shapes[i].pos);
    (aB.array as Float32Array).set(shapes[j].pos);
    (tA.array as Float32Array).set(shapes[i].tone);
    (tB.array as Float32Array).set(shapes[j].tone);
    aA.needsUpdate = aB.needsUpdate = tA.needsUpdate = tB.needsUpdate = true;
    uniforms.uA1.value.copy(pal[i].c1);
    uniforms.uA2.value.copy(pal[i].c2);
    uniforms.uB1.value.copy(pal[j].c1);
    uniforms.uB2.value.copy(pal[j].c2);
    loaded = i;
  }

  // Layout: where the shape sits for a given stage, in world units.
  let viewW = 1, viewH = 1, portrait = false;
  const place = (i: number, out: THREE.Vector3) => {
    const side = stages[i].side;
    if (portrait) {
      const s = Math.min(1, viewW / 4.9);
      return out.set(0, i === 0 ? viewH * 0.02 : viewH * 0.2, s);
    }
    const s = Math.min(1.08, (viewW * 0.5) / 4.4, viewH / 4.6);
    if (side === 'center') return out.set(viewW * 0.16, -viewH * 0.06, s * 1.12);
    return out.set((side === 'right' ? 1 : -1) * viewW * 0.24, 0, s);
  };

  function resize() {
    // The canvas is sized in CSS (large viewport height), so a phone's
    // address bar sliding away does not resize the scene.
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, dprCap));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    viewH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * DIST;
    viewW = viewH * camera.aspect;
    portrait = camera.aspect < 0.9;
    uniforms.uPx.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y / viewH * DIST;
  }
  resize();

  // Pointer, in view-space units at the shape's depth.
  const pointer = new THREE.Vector2(0, 0);
  let pointerActive = 0;
  const onMove = (x: number, y: number) => {
    pointer.set((x / window.innerWidth) * 2 - 1, -((y / window.innerHeight) * 2 - 1));
    pointerActive = 1;
  };
  window.addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY), { passive: true });
  window.addEventListener('pointerleave', () => (pointerActive = 0));
  window.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') pointerActive = 0; });
  window.addEventListener('pointercancel', () => (pointerActive = 0));

  const bg = new THREE.Color(stages[0].bg);
  const pa = new THREE.Vector3(), pb = new THREE.Vector3();
  const glowColor = new THREE.Color();
  const clock = new THREE.Clock();
  let spin = 0, tiltX = 0, tiltY = 0, first = true;

  function frame(s: number, dim: number, velocity: number) {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const max = stages.length - 1;
    s = Math.min(Math.max(s, 0), max);
    const i = Math.min(Math.floor(s), max - 1);
    const f = s - i;
    load(i);

    uniforms.uMix.value = f;
    uniforms.uTime.value = t;
    if (!reduced) uniforms.uIntro.value = Math.min(1, t / 2.6);

    const m = f * f * (3 - 2 * f);
    bg.copy(pal[i].bg).lerp(pal[i + 1].bg, m);
    renderer.setClearColor(bg, 1);

    place(i, pa);
    place(i + 1, pb);
    const x = pa.x + (pb.x - pa.x) * m, y = pa.y + (pb.y - pa.y) * m, sc = pa.z + (pb.z - pa.z) * m;
    rig.position.set(x, y, 0);
    rig.scale.setScalar(sc);
    glow.position.set(x, y, -1.5);
    glow.scale.setScalar(sc);
    glowColor.copy(pal[i].c1).lerp(pal[i + 1].c1, m);
    glowUniforms.uColor.value.copy(glowColor);

    // Scrolling spins the shape a little; it settles back when you stop.
    const sway = stages[i].sway + (stages[i + 1].sway - stages[i].sway) * m;
    const k = first ? 1 : 1 - Math.exp(-dt * 4);
    spin += (THREE.MathUtils.clamp(velocity * 0.00035, -0.5, 0.5) - spin) * k;
    tiltX += (-pointer.y * 0.16 * pointerActive - tiltX) * k;
    tiltY += (pointer.x * 0.28 * pointerActive - tiltY) * k;
    rig.rotation.y = (reduced ? 0 : Math.sin(t * 0.22) * sway) + tiltY + spin;
    rig.rotation.x = tiltX + (reduced ? 0 : Math.sin(t * 0.17) * 0.05);

    const half = viewH / 2;
    uniforms.uPointer.value.set(pointer.x * half * camera.aspect, pointer.y * half);
    uniforms.uPointerOn.value += ((reduced ? 0 : pointerActive) - uniforms.uPointerOn.value) * k;

    // Fewer points on phones, so each one is brighter there.
    const opacity = (count < 30000 ? 0.7 : 0.55) * (1 - dim);
    uniforms.uOpacity.value += (opacity - uniforms.uOpacity.value) * k;
    glowUniforms.uOpacity.value = 0.2 * (1 - dim * 0.6);

    first = false;
    renderer.render(scene, camera);
  }

  return { frame, resize, bg };
}
