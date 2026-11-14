// Everything the site says. Facts match the repo READMEs.

export const site = {
  name: 'Sai Anirudh',
  intro: 'I work on LLMs and agents, and build tools in Python and Rust.',
  bio: 'I take ML ideas all the way to something that runs: fine-tunes with real evals, agent pipelines, and tools people use every day.',
  about: [
    { label: 'Studying', text: 'B.Tech in AI & Data Science, KJ Somaiya School of Engineering, class of 2027' },
    { label: 'Looking for', text: 'AI/ML and GenAI internships' },
    { label: 'Works in', text: 'Python, Rust, C++ and TypeScript' },
  ],
  links: {
    github: 'https://github.com/aniyow07',
    linkedin: 'https://www.linkedin.com/in/anirudh07/',
    email: 'anirudhsai2005@gmail.com',
    resume: './resume.pdf',
  },
};

export type Media =
  | { kind: 'video'; src: string; poster: string; alt: string; ratio: string; portrait?: boolean }
  | { kind: 'pair'; src: string; src2: string; alt: string }
  | { kind: 'chart' };

export interface Project {
  id: string;
  title: string;
  badge: string;
  meta: string;
  summary: string;
  facts: [string, string][];
  how: string[];
  result: string;
  tags: string[];
  repo: string;
  media: Media;
}

export const projects: Project[] = [
  {
    id: 'archon',
    title: 'Archon',
    badge: 'Knowledge distilled',
    meta: 'Python, 2026',
    summary:
      'A design-review sparring partner distilled into Qwen3-8B with QLoRA, small enough to run on an 8 GB laptop GPU. Judged blind against the base model and on benchmarks, with the honest result that it learned the style but lost accuracy.',
    facts: [
      ['186', 'chats judged blind against the base model'],
      ['42 tok/s', 'on an 8 GB laptop GPU'],
      ['3x', 'shorter answers than the base model'],
    ],
    how: [
      'A larger Qwen 32B teacher wrote step-by-step reasoning for each answer in the training chats, and the smaller student learned from it.',
      'The Qwen3-8B student was fine-tuned with QLoRA on a 24 GB NVIDIA L4. The quantized Q4_K_M build runs on an 8 GB laptop GPU.',
      'A judge compared it with the base model in blind pairwise chats, without knowing which answer came from which model.',
      'Both models ran MMLU, ARC-Challenge, GSM8K and IFEval.',
    ],
    result:
      'Over 186 blind chats Archon won 38, the base model won 125 and 23 were ties. It picked up the reviewer’s style and answers much faster, but lost accuracy, and the evaluation is set up so that shows clearly.',
    tags: ['Python', 'Knowledge distillation', 'QLoRA', 'Qwen3-8B', 'LLM evaluation'],
    repo: 'https://github.com/aniyow07/Archonn',
    media: { kind: 'chart' },
  },
  {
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
  },
  {
    id: 'winsearch',
    title: 'Winsearch',
    badge: '1–30 ms',
    meta: 'Rust, 2026',
    summary:
      'Filename search for Windows that never scans the disk. Finds anything across 1.6 million files in milliseconds, with a preview pane for PDFs, Office files and code.',
    facts: [
      ['1–30 ms', 'per query'],
      ['1,607,977', 'entries in the benchmark index'],
      ['44.2 s', 'to build the first full index'],
    ],
    how: [
      'Written in Rust, with the index stored in SQLite and searched with trigrams, so any part of a filename matches.',
      'It builds the index once, then answers from it instead of scanning the disk on every query.',
      'Runs entirely on your machine, without admin rights.',
    ],
    result: 'The index for 1.6 million entries is 796 MB on disk and queries come back in 1 to 30 ms.',
    tags: ['Rust', 'SQLite', 'Search'],
    repo: 'https://github.com/aniyow07/Winsearch',
    media: {
      kind: 'video',
      src: './media/winsearch.mp4',
      poster: './media/winsearch-poster.jpg',
      alt: 'Winsearch finding files as you type',
      ratio: '1280 / 800',
    },
  },
  {
    id: 'morphe',
    title: 'Morphe',
    badge: 'Live diffs',
    meta: 'Rust + TypeScript, 2026',
    summary:
      'A desktop app that shows every change in a git repository the moment a file is saved. Keep it open beside your editor or a coding agent and watch each edit land as a diff.',
    facts: [
      ['150 ms', 'debounce on a single file watcher'],
      ['0', 'network requests, and no calls to the git CLI'],
      ['20,000', 'line diffs stay light, rendered in chunks'],
    ],
    how: [
      'A Tauri 2 app with a Rust backend that does all git work through libgit2.',
      'A saved file rescans only that path, and a commit or branch switch rescans only files whose fingerprint changed.',
      'It applies git’s own ignore rules and filters, so line-ending settings don’t make every file look changed.',
      'The frontend is plain TypeScript with no framework.',
      'Unified or side-by-side diffs with word-level highlights, a history timeline, a file tree at any commit, and eight themes.',
    ],
    result:
      'Files can be ticked as viewed, and the tick resets when the file changes again, so it works as a live review queue. Runs on Windows, macOS and Linux.',
    tags: ['Rust', 'Tauri', 'libgit2', 'TypeScript'],
    repo: 'https://github.com/aniyow07/Morphe',
    media: {
      kind: 'video',
      src: './media/morphe.mp4',
      poster: './media/morphe-poster.jpg',
      alt: 'Morphe opening a repository and stepping through diffs in its history',
      ratio: '1280 / 800',
    },
  },
  {
    id: 'halo',
    title: 'Halo',
    badge: 'Gemini',
    meta: 'Rust + React, 2026',
    summary:
      'Circle to Search for the desktop. Press a hotkey, drag over anything on screen, and Gemini’s answer streams in beside it, with follow-ups.',
    facts: [
      ['One gesture', 'hotkey, then drag over part of the screen'],
      ['Streamed', 'answers arrive over server-sent events'],
      ['Keyring', 'holds the API key, not a config file'],
    ],
    how: [
      'A Tauri 2 app with a React 19 interface and a Rust core.',
      'The selection goes to Gemini and the answer streams back as it is written.',
      'You can ask follow-up questions about the same selection.',
    ],
    result: 'The first phase works end to end. The clip shows it explaining a class in a code editor.',
    tags: ['Rust', 'Tauri', 'React', 'Gemini'],
    repo: 'https://github.com/aniyow07/Halo',
    media: {
      kind: 'video',
      src: './media/halo.mp4',
      poster: './media/halo-poster.jpg',
      alt: 'Halo explaining a piece of code selected on screen',
      ratio: '1280 / 800',
    },
  },
  {
    id: 'compressivevision',
    title: 'CompressiveVision',
    badge: 'Research',
    meta: 'Python, 2026',
    summary:
      'Rebuilds images from compressed measurements with WGAN-GP, CBAM attention and DnCNN refinement, and encrypts the measurements over a simulated channel.',
    facts: [
      ['24.17 dB', 'PSNR, up from 23.38 for the baseline'],
      ['0.765', 'SSIM, up from 0.739'],
      ['50%', 'measurement rate on 16×16 blocks'],
    ],
    how: [
      'Images are split into 16×16 blocks and sampled at a 50% measurement rate.',
      'A WGAN-GP generator with CBAM attention rebuilds the image, and a DnCNN pass removes leftover noise.',
      'The measurements are encrypted over a simulated transmission channel.',
    ],
    result: 'The pictures show an original image beside its reconstruction.',
    tags: ['Python', 'Deep learning', 'Compressive sensing'],
    repo: 'https://github.com/Aniyow/CompressiveVision',
    media: {
      kind: 'pair',
      src: './media/cv-original.png',
      src2: './media/cv-reconstructed.png',
      alt: 'Original image next to the reconstructed image',
    },
  },
  {
    id: 'icebreaker',
    title: 'IceBreaker',
    badge: 'Preservation',
    meta: 'C++, 2026',
    summary:
      'Makes a 2013 Android game run on modern 64-bit phones without changing its code, by running the original 32-bit libraries inside an ARM to AArch64 JIT with 267 imports reimplemented.',
    facts: [
      ['267', 'imported functions reimplemented'],
      ['32 to 64', 'bit, through the dynarmic JIT'],
      ['0', 'game files in the repo'],
    ],
    how: [
      'The game’s original ARMv5 libgame.so runs unchanged inside dynarmic, a JIT that translates ARM code to AArch64.',
      'The imports (libc, pthreads, zlib, OpenGL ES 1.1 and more) are reimplemented on the 64-bit side, and JNI calls are bridged both ways.',
      'Tested on a Samsung Galaxy S23 with Android 16, the one device tried so far.',
    ],
    result:
      'Icebreaker: A Viking Voyage is © Nitrome. Footage is shown only to demonstrate the compatibility layer.',
    tags: ['C++', 'Emulation', 'Android', 'JIT'],
    repo: 'https://github.com/aniyow07/IceBreaker',
    media: {
      kind: 'video',
      src: './media/icebreaker.mp4',
      poster: './media/icebreaker-poster.jpg',
      alt: 'Icebreaker: A Viking Voyage running on a 64-bit phone',
      ratio: '960 / 460',
    },
  },
  {
    id: 'prime',
    title: 'Prime gaps',
    badge: 'Experiment',
    meta: 'C++ + Python, 2026',
    summary:
      'A C++ sieve generates 148,933 primes and their gaps, and an eight-page Streamlit dashboard explores them, from the Prime Number Theorem and gap statistics to the AKS test and Mersenne primes.',
    facts: [
      ['148,933', 'primes below 2,000,000'],
      ['12.24', 'mean gap across the first 50,000'],
      ['6', 'is the most common gap'],
    ],
    how: [
      'A Sieve of Eratosthenes in C++ writes each prime with its gap from the previous one.',
      'The dashboard covers the prime count, the Prime Number Theorem, gap distributions, an animated Ulam spiral, the AKS test, last digits, a regression of gap against prime, and Mersenne primes.',
      'The gaps are right-skewed (skewness 1.8) and correlate only weakly with the size of the prime (r = 0.16).',
    ],
    result: 'The shape behind this section is a real Ulam spiral, computed in your browser. The clip is the dashboard’s own.',
    tags: ['C++', 'Python', 'Streamlit', 'Plotly', 'scikit-learn'],
    repo: 'https://github.com/Aniyow/Prime',
    media: {
      kind: 'video',
      src: './media/prime-dark.mp4',
      poster: './media/prime-dark-poster.jpg',
      alt: 'Primes drawn on an Ulam spiral',
      ratio: '900 / 584',
    },
  },
];

// Benchmark accuracy from the Archon README: [benchmark, base model, Archon].
export const archonChart: [string, number, number][] = [
  ['MMLU', 73.0, 73.0],
  ['ARC-Challenge', 56.7, 56.9],
  ['GSM8K', 88.7, 81.7],
  ['IFEval', 85.2, 76.9],
];

// One entry per scroll section, in page order. `side` is where the particle
// shape sits on wide screens; the text takes the other side.
export interface Stage {
  id: string;
  label: string;
  shape: string;
  side: 'left' | 'right' | 'center';
  bg: string;
  c1: string;
  c2: string;
  sway: number;
}

export const stages: Stage[] = [
  { id: 'top', label: 'Hello', shape: 'landscape', side: 'center', bg: '#0b1030', c1: '#5b7cff', c2: '#ffd9a0', sway: 0.45 },
  { id: 'about', label: 'About', shape: 'network', side: 'right', bg: '#101238', c1: '#7f8dff', c2: '#ff9ec7', sway: 0.5 },
  { id: 'archon', label: 'Archon', shape: 'distill', side: 'left', bg: '#1a0c36', c1: '#8f6bff', c2: '#ffcf6b', sway: 0.6 },
  { id: 'agentreel', label: 'AgentReel', shape: 'reel', side: 'right', bg: '#2c0b1f', c1: '#ff5d7a', c2: '#ffc46b', sway: 0.4 },
  { id: 'winsearch', label: 'Winsearch', shape: 'lens', side: 'left', bg: '#06262c', c1: '#3fd6c6', c2: '#f1ffd6', sway: 0.35 },
  { id: 'morphe', label: 'Morphe', shape: 'diff', side: 'right', bg: '#0c2219', c1: '#ff6b6b', c2: '#5dea9a', sway: 0.3 },
  { id: 'halo', label: 'Halo', shape: 'halo', side: 'left', bg: '#0a1a3c', c1: '#6fa8ff', c2: '#ffd66b', sway: 0.4 },
  { id: 'compressivevision', label: 'CompressiveVision', shape: 'blocks', side: 'right', bg: '#24160a', c1: '#ff8f3d', c2: '#fff0c9', sway: 0.4 },
  { id: 'icebreaker', label: 'IceBreaker', shape: 'snowflake', side: 'left', bg: '#07203c', c1: '#6ec8ff', c2: '#ffffff', sway: 0.5 },
  { id: 'prime', label: 'Prime gaps', shape: 'ulam', side: 'right', bg: '#171405', c1: '#c9a227', c2: '#fff3b0', sway: 0.22 },
  { id: 'open-source', label: 'Open source', shape: 'merge', side: 'left', bg: '#1b1034', c1: '#a78bfa', c2: '#56d364', sway: 0.35 },
  { id: 'contact', label: 'Contact', shape: 'bowl', side: 'center', bg: '#0b1030', c1: '#5b7cff', c2: '#ffd9a0', sway: 0.5 },
];

// The stages the scene actually runs through. On capable screens every
// project gets a second stage where the particles reform as a frame around
// a floating screen that plays its clip.
export interface RunStage extends Stage {
  section: string;
  /** Size of the floating screen in world units, for screen stages. */
  screen?: { w: number; h: number; project: Project };
}

export const mediaRatio = (p: Project): number => {
  const m = p.media;
  if (m.kind === 'video') {
    const [a, b] = m.ratio.split('/').map(Number);
    return a / b;
  }
  return m.kind === 'chart' ? 1.6 : 0.82;
};

export function buildStages(rich: boolean): RunStage[] {
  const out: RunStage[] = [];
  for (const st of stages) {
    out.push({ ...st, section: st.id });
    const project = projects.find((p) => p.id === st.id);
    if (!rich || !project) continue;
    const r = mediaRatio(project);
    let w = r >= 1 ? 3.5 : 3.2 * r;
    let h = w / r;
    if (h > 2.5 && r >= 1) { h = 2.5; w = h * r; }
    out.push({
      ...st,
      id: `${st.id}-screen`,
      section: st.id,
      shape: `frame:${w.toFixed(3)}x${h.toFixed(3)}`,
      sway: 0.16,
      screen: { w, h, project },
    });
  }
  return out;
}
