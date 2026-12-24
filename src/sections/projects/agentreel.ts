import { defineProject } from '../project';
import { FLOW, REVEAL, BALL, NEUTRAL, TAU, PATH_SAMPLES, full, onSphere, type Gen } from '../../shapes/core';

// A strip of film unspooling in a spiral. Seven of its frames are lit, one
// per agent, and light runs along the strip from the first to the last.

const reel: Gen = (n, rnd, put) => {
  const TURNS = 2.2, R = 1.25, HEIGHT = 3.0, WIDTH = 0.58, FRAMES = 28;
  const agents = new Map([2, 6, 10, 14, 18, 22, 26].map((frame, k) => [frame, k]));
  // A point on the strip: u runs along its length (0..1), v across it (-0.5..0.5).
  const at = (u: number, v: number): [number, number, number] => {
    const a = u * TAU * TURNS;
    return [Math.cos(a) * R, (u - 0.5) * HEIGHT + v * WIDTH, Math.sin(a) * R];
  };
  const wave = (u: number) => u * 2; // two pulses of light on the strip at a time
  const place = (u: number, v: number, tone: number, jitter = 0.008) => {
    const [x, y, z] = at(u, v);
    put(x + (rnd() - 0.5) * jitter, y + (rnd() - 0.5) * jitter, z + (rnd() - 0.5) * jitter, tone, FLOW, wave(u));
  };

  // The two long edges.
  const nEdge = Math.floor(n * 0.14);
  for (let i = 0; i < nEdge; i++) place(rnd(), rnd() < 0.5 ? -0.5 : 0.5, NEUTRAL);

  // Sprocket holes: four short dashes beside every frame, on both sides.
  const nHoles = Math.floor(n * 0.14);
  for (let i = 0; i < nHoles; i++) {
    const hole = Math.floor(rnd() * FRAMES * 4);
    place((hole + 0.3 + rnd() * 0.4) / (FRAMES * 4), (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.035), 0.15);
  }

  // The seven lit frames, filled in, shading from the first colour to the second.
  const nLit = Math.floor(n * 0.4);
  const lit = [...agents.keys()];
  for (let i = 0; i < nLit; i++) {
    const frame = lit[Math.floor(rnd() * lit.length)];
    place((frame + 0.1 + rnd() * 0.8) / FRAMES, (rnd() - 0.5) * 0.6, agents.get(frame)! / 6);
  }

  // Every other frame is just an outline.
  for (;;) {
    const frame = Math.floor(rnd() * FRAMES);
    if (!agents.has(frame)) {
      const t = rnd();
      const side = Math.floor(rnd() * 4);
      const fu = side === 0 ? 0.1 : side === 1 ? 0.9 : 0.1 + t * 0.8;
      const v = side < 2 ? (t - 0.5) * 0.6 : side === 2 ? -0.3 : 0.3;
      place((frame + fu) / FRAMES, v, 0.5);
    }
    if (full()) break;
  }
};

export default defineProject({
  id: 'agentreel',
  title: 'AgentReel',
  badge: 'Multi-agent LLM',
  meta: 'Python',
  summary:
    'Seven AI agents turn a one-line brief into a finished, narrated short video. Facts come from your own files and Wikipedia, and claims they don’t support are dropped before anything is rendered.',
  facts: [
    ['7', 'agents handing work to each other'],
    ['170', 'tests across the pipeline'],
    ['3.1\u00a0s', 'to encode a 10\u00a0s clip with NVENC, down from 10.3\u00a0s'],
  ],
  how: [
    'Planner, Researcher, Scriptwriter, Storyboarder, Asset Generator, Editor and a Critic that does QA.',
    'Every hand-off is checked against a schema, so one agent’s bad output doesn’t quietly break the next step.',
    'The Researcher uses retrieval over your sources, so the script’s claims point back to them.',
    'Video is rendered with Remotion, Manim (46 diagram templates) and FFmpeg, encoded on the GPU with NVENC. Narration comes from Chatterbox-Turbo, a local 350M model running at 3x real time.',
    'A local-only mode runs without cloud models.',
  ],
  result: 'The clip here was made end to end by the pipeline.',
  tags: ['Multi-agent', 'RAG', 'Video generation'],
  repo: 'https://github.com/aniyow07/AgenticReel',
  media: {
    kind: 'video',
    src: './media/agentreel-loop.mp4',
    poster: './media/agentreel-poster.jpg',
    alt: 'A short video made by AgentReel',
    ratio: '540 / 960',
    portrait: true,
  },
  look: { bg: '#2c0b1f', c1: '#ff5d7a', c2: '#ffc46b', sway: 0.6 },
  shape: { gen: reel, tiltX: 0.22, tiltZ: -0.28 },
});
