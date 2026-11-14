import { defineProject } from '../project';
import { FLOW, REVEAL, BALL, NEUTRAL, TAU, PATH_SAMPLES, full, onSphere, type Gen } from '../../shapes/core';

// Seven agents on a reel; the hand-off travels round the ring

const reel: Gen = (n, rnd, put) => {
  const R = 1.5;
  const nNodes = Math.floor(n * 0.6);
  for (let i = 0; i < nNodes; i++) {
    const k = Math.floor(rnd() * 7);
    const a = Math.PI / 2 - (k / 7) * TAU;
    const [sx, sy, sz] = onSphere(rnd, 0.24);
    put(Math.cos(a) * R + sx, Math.sin(a) * R + sy, sz, (k / 6) * 0.5, FLOW, k / 7);
  }
  const nRing = Math.floor(n * 0.14);
  for (let i = 0; i < nRing; i++) {
    const u = rnd();
    const a = Math.PI / 2 - u * TAU;
    const w = (rnd() - 0.5) * 0.03;
    put(Math.cos(a) * (R + w), Math.sin(a) * (R + w), (rnd() - 0.5) * 0.03, NEUTRAL, FLOW, u);
  }
  const A = [-0.36, 0.52], B = [-0.36, -0.52], C = [0.6, 0];
  for (;;) {
    let u = rnd(), v = rnd();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    put(A[0] + (B[0] - A[0]) * u + (C[0] - A[0]) * v, A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v, (rnd() - 0.5) * 0.12, 1);
    if (full()) break;
  }
};

export default defineProject({
  id: 'agentreel',
  title: 'AgentReel',
  badge: '7 agents',
  meta: 'Python, 2026',
  summary:
    'Seven AI agents turn any topic or brief into a finished, narrated short video. Every claim is grounded in your sources, and about 30 automatic checks catch mistakes.',
  facts: [
    ['7', 'agents handing work to each other'],
    ['About 30', 'automatic checks before a video is done'],
    ['46', 'Manim templates for diagrams'],
  ],
  how: [
    'Planner, Researcher, Scriptwriter, Storyboarder, Asset Generator, Editor and a Critic that does QA.',
    'Every hand-off is checked against a schema, so one agent’s bad output doesn’t quietly break the next step.',
    'The Researcher uses retrieval over your sources, so the script’s claims point back to them.',
    'Video is rendered with Remotion, Manim and FFmpeg. Narration comes from Chatterbox-Turbo.',
    'A local-only mode runs without cloud models.',
  ],
  result: 'The clip here was made end to end by the pipeline.',
  tags: ['Python', 'Multi-agent', 'RAG', 'Remotion', 'Manim'],
  repo: 'https://github.com/aniyow07/AgenticReel',
  media: {
    kind: 'video',
    src: './media/agentreel-loop.mp4',
    poster: './media/agentreel-poster.jpg',
    alt: 'A short video made by AgentReel',
    ratio: '540 / 960',
    portrait: true,
  },
  look: { bg: '#2c0b1f', c1: '#ff5d7a', c2: '#ffc46b', sway: 0.4 },
  shape: { gen: reel, tiltX: -0.15 },
});
