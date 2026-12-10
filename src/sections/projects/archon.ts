import { defineProject } from '../project';
import { FLOW, REVEAL, BALL, NEUTRAL, TAU, PATH_SAMPLES, full, onSphere, type Gen } from '../../shapes/core';

// Distillation: streams run from the teacher shell into the student

const distill: Gen = (n, rnd, put) => {
  const nOuter = Math.floor(n * 0.3);
  const nInner = Math.floor(n * 0.34);
  for (let i = 0; i < nOuter; i++) put(...onSphere(rnd, 1.75), 0.08);
  for (let i = 0; i < nInner; i++) put(...onSphere(rnd, 0.6 + (rnd() - 0.5) * 0.03), 1);
  const spokes = Array.from({ length: 90 }, () => onSphere(rnd, 1));
  for (;;) {
    const d = spokes[Math.floor(rnd() * spokes.length)];
    const t = Math.pow(rnd(), 0.7);
    const r = 0.62 + (1.75 - 0.62) * t;
    put(d[0] * r, d[1] * r, d[2] * r, 0.85 * (1 - t), FLOW, 1 - t);
    if (full()) break;
  }
};

export default defineProject({
  id: 'archon',
  title: 'Archon',
  badge: 'LLM fine-tuning',
  meta: 'Python, 2026',
  summary:
    'I distilled a 32B teacher’s design-review reasoning into Qwen3-8B with QLoRA, quantized it to run on an 8 GB laptop GPU, and built a blind-judge and benchmark eval to test it. The finding: the reviewer’s style and speed carried over cheaply, while math and instruction-following accuracy did not.',
  facts: [
    ['42 tok/s', 'on an 8 GB laptop GPU, quantized to Q4_K_M'],
    ['3x', 'less thinking per answer, so replies come about 2x faster'],
    ['73.0%', 'MMLU, unchanged from the base model'],
  ],
  how: [
    'A larger 32B model wrote step-by-step reasoning for each answer in the training chats, and the smaller student learned from it.',
    'The Qwen3-8B student was fine-tuned with QLoRA on a 24 GB NVIDIA L4. The quantized Q4_K_M build runs on an 8 GB laptop GPU.',
    'A judge compared it with the base model in blind pairwise chats, without knowing which answer came from which model.',
    'Both models ran MMLU, ARC-Challenge, GSM8K and IFEval with lm-evaluation-harness on vLLM. Eval loss improved from 1.64 to 1.51.',
  ],
  result:
    'Over 186 blind chats the base model won 125, Archon 38, with 23 ties. MMLU and ARC held steady while GSM8K and IFEval dropped, so the eval separates what distillation transferred (style, length, speed) from what it cost (reasoning accuracy). The likely cause: nearly every training reply was 170 to 200 words, which made the model rigid.',
  tags: ['Python', 'Knowledge distillation', 'QLoRA', 'Qwen3-8B', 'LLM evaluation'],
  repo: 'https://github.com/aniyow07/Archonn',
  media: {
    kind: 'chart',
    caption: 'Accuracy on full test sets, in percent',
    series: ['Base Qwen3-8B', 'Archon'],
    // Benchmark accuracy from the README: [benchmark, base model, Archon].
    rows: [
      ['MMLU', 73.0, 73.0],
      ['ARC-Challenge', 56.7, 56.9],
      ['GSM8K', 88.7, 81.7],
      ['IFEval', 85.2, 76.9],
    ],
  },
  look: { bg: '#1a0c36', c1: '#8f6bff', c2: '#ffcf6b', sway: 0.6 },
  shape: { gen: distill },
});
