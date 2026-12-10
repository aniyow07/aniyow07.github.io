// What plays on each project's floating screen: its clip, or a canvas drawn
// from its chart or pictures.
import type { RunStage } from '../stages';
import type { Media } from '../sections/types';

const BODY = "'Instrument Sans Variable', system-ui, sans-serif";
const DISPLAY = "'Bricolage Grotesque Variable', sans-serif";

function video(m: Extract<Media, { kind: 'video' }>) {
  const v = document.createElement('video');
  v.src = m.src;
  v.muted = true;
  v.loop = true;
  v.playsInline = true;
  // Nothing loads until the scene asks for it as its section comes near.
  v.preload = 'none';
  return v;
}

function chart(m: Extract<Media, { kind: 'chart' }>, accent: string) {
  const c = document.createElement('canvas');
  c.width = 1280;
  c.height = 800;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0d0a18';
  g.fillRect(0, 0, c.width, c.height);
  g.textBaseline = 'middle';

  g.fillStyle = 'rgba(245,243,255,0.92)';
  g.font = `650 46px ${DISPLAY}`;
  g.fillText(m.caption, 80, 96);

  // Legend
  g.font = `400 28px ${BODY}`;
  let x = 80;
  for (const [label, colour] of [[m.series[0], 'rgba(245,243,255,0.36)'], [m.series[1], accent]] as const) {
    g.fillStyle = colour;
    g.beginPath();
    g.roundRect(x, 150, 26, 26, 5);
    g.fill();
    g.fillStyle = 'rgba(245,243,255,0.7)';
    g.fillText(label, x + 40, 164);
    x += 40 + g.measureText(label).width + 50;
  }

  const left = 330, right = 1120, top = 250, rowH = (c.height - top - 70) / m.rows.length;
  m.rows.forEach(([name, a, b], i) => {
    const y = top + i * rowH + rowH / 2;
    g.fillStyle = 'rgba(245,243,255,0.82)';
    g.font = `500 32px ${BODY}`;
    g.fillText(name, 80, y);
    [[a, 'rgba(245,243,255,0.36)', -24], [b, accent, 24]].forEach(([value, colour, dy]) => {
      const w = ((right - left) * (value as number)) / 100;
      g.fillStyle = colour as string;
      g.beginPath();
      g.roundRect(left, y + (dy as number) - 18, w, 36, 6);
      g.fill();
      g.fillStyle = 'rgba(245,243,255,0.82)';
      g.font = `500 28px ${BODY}`;
      g.fillText((value as number).toFixed(1), left + w + 16, y + (dy as number));
    });
  });
  return c;
}

async function pair(m: Extract<Media, { kind: 'pair' }>) {
  const c = document.createElement('canvas');
  c.width = 900;
  c.height = 1098;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0d0a0a';
  g.fillRect(0, 0, c.width, c.height);
  const load = (src: string) =>
    new Promise<HTMLImageElement | null>((done) => {
      const img = new Image();
      img.onload = () => done(img);
      img.onerror = () => done(null);
      img.src = src;
    });
  const images = await Promise.all([load(m.src), load(m.src2)]);
  images.forEach((img, i) => {
    const y = i * 549;
    if (img) g.drawImage(img, 0, y, 900, 487);
    g.fillStyle = 'rgba(245,243,255,0.7)';
    g.font = `400 28px ${BODY}`;
    g.textBaseline = 'middle';
    g.fillText(m.labels[i], 28, y + 487 + 31);
  });
  return c;
}

/** One screen per screen stage, keyed by the stage's index. */
export async function makeScreens(stages: RunStage[]) {
  const out = new Map<number, HTMLVideoElement | HTMLCanvasElement>();
  await Promise.all(
    stages.map(async (st, i) => {
      if (!st.screen) return;
      const m = st.screen.project.media;
      out.set(i, m.kind === 'video' ? video(m) : m.kind === 'chart' ? chart(m, st.c2) : await pair(m));
    }),
  );
  return out;
}
