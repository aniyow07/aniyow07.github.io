import { defineProject } from '../project';
import { FLOW, REVEAL, BALL, NEUTRAL, TAU, PATH_SAMPLES, full, onSphere, type Gen } from '../../shapes/core';

// Ulam spiral: one point per prime, drawn outward from 2

const ulam: Gen = (total, _rnd, put) => {
  // Few enough primes that the diagonals stay readable; spare points double up.
  const n = total < 30000 ? 4500 : 10000;
  const limit = Math.ceil(n * (Math.log(n) + Math.log(Math.log(n))) * 1.05) + 100;
  const sieve = new Uint8Array(limit + 1);
  for (let i = 2; i * i <= limit; i++) if (!sieve[i]) for (let j = i * i; j <= limit; j += i) sieve[j] = 1;
  const scale = 2.0 / (Math.sqrt(limit) / 2);
  let x = 0, y = 0, dx = 1, dy = 0, run = 1, step = 0, turns = 0, last = 2, placed = 0;
  for (let k = 1; k <= limit; k++) {
    if (k > 1 && !sieve[k]) {
      const gap = k - last;
      last = k;
      put(x * scale, y * scale, 0, Math.max(0, 1 - gap / 14), REVEAL, Math.sqrt(placed / n) * 0.95);
      if (++placed >= n) break;
    }
    x += dx; y += dy; step++;
    if (step === run) {
      step = 0;
      [dx, dy] = [-dy, dx];
      if (++turns % 2 === 0) run++;
    }
  }
};

export default defineProject({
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
  look: { bg: '#171405', c1: '#c9a227', c2: '#fff3b0', sway: 0.22 },
  shape: { gen: ulam, tiltX: -0.2 },
});
