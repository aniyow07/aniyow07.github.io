// The GLSL for the scene: the particles, the drifting dust, the soft glow
// behind each shape, and the last pass that lays the light over the
// section's background colour.
import * as THREE from 'three';
import { BALL, DROP, FLOW, LILAC, NEUTRAL, PATH_SAMPLES, REVEAL, SWAY } from '../shapes/core';

// The point kinds and special tones, taken from shapes/core so the two sides
// can't drift apart. Kinds and tones are whole numbers stored in floats, so
// a kind matches when it is within half of its number.
const KINDS = /* glsl */ `
#define KIND_FLOW ${FLOW}.0
#define KIND_REVEAL ${REVEAL}.0
#define KIND_BALL ${BALL}.0
#define KIND_SWAY ${SWAY}.0
#define KIND_DROP ${DROP}.0
#define TONE_NEUTRAL ${NEUTRAL}.0
#define TONE_LILAC ${LILAC}.0
bool isKind(float kind, float k){ return abs(kind - k) < 0.5; }
`;

/** A plain full-quad vertex shader, for the glow and the last pass. */
export const QUAD_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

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

export const VERT = /* glsl */ `
${NOISE}
${KINDS}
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
  return tone > TONE_LILAC - 0.5 ? vec3(0.48, 0.45, 0.98) : tone > TONE_NEUTRAL - 0.5 ? neutral : mix(c1, c2, tone);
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
  if (isKind(fx.x, KIND_BALL)) return p + pathAt(uBall);
  if (isKind(fx.x, KIND_DROP)) {
    float t = clamp(rev, 0.0, 1.0);
    return p + vec3(0.0, 3.2 * pow(1.0 - t, 2.0) * abs(cos(t * 8.5)) * uFx, 0.0);
  }
  if (isKind(fx.x, KIND_SWAY)) {
    float sw = 0.7 * sin(uTime * 1.3 + p.z * 0.9) + 0.3 * sin(uTime * 0.47 + p.z * 0.4 + 1.3);
    return p + vec3(sw * fx.y * uFx, 0.0, 0.0);
  }
  return p;
}

// x: brightness, y: visibility, for one point in one shape.
vec2 behave(vec2 fx, float rev){
  float kind = fx.x;
  if (isKind(kind, KIND_FLOW)) {
    float w = 0.5 + 0.5 * sin(6.28318 * (fx.y - uTime * 0.22));
    return vec2(mix(1.0, 0.45 + 2.4 * pow(w, 7.0), uFx), 1.0);
  }
  if (isKind(kind, KIND_REVEAL)) {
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

export const FRAG = /* glsl */ `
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
export const DUST_VERT = /* glsl */ `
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
export const DUST_FRAG = /* glsl */ `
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

export const GLOW_FRAG = /* glsl */ `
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
export const FinalShader = {
  uniforms: { tDiffuse: { value: null }, uBg: { value: new THREE.Color() } },
  vertexShader: QUAD_VERT,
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
