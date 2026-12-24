import { defineProject } from '../project';
import { FLOW, REVEAL, BALL, NEUTRAL, TAU, PATH_SAMPLES, full, onSphere, type Gen } from '../../shapes/core';

// Image blocks: noise on the left, rebuilt left to right

const picture = (u: number, v: number) => {
  const sun = Math.exp(-((u - 0.62) ** 2 + (v - 0.68) ** 2) / 0.012);
  const hills = v < 0.34 + 0.12 * Math.sin(u * 7.0) + 0.05 * Math.sin(u * 17.0) ? 0.55 : 0;
  const sky = 0.18 + 0.25 * v;
  return Math.min(1, Math.max(sun, hills, sky * (hills ? 0 : 1)));
};

const blocks: Gen = (n, rnd, put) => {
  const cols = 12, rowsN = 8, W = 3.9, H = 2.6;
  for (;;) {
    const u = rnd(), v = rnd();
    const bu = (u * cols) % 1, bv = (v * rowsN) % 1;
    if (bu < 0.07 || bu > 0.93 || bv < 0.07 || bv > 0.93) continue;
    const lum = picture(u, v);
    if (rnd() > 0.25 + lum * 0.75) continue;
    const noise = (1 - u) ** 2.2;
    put(
      (u - 0.5) * W + (rnd() - 0.5) * noise * 0.3,
      (v - 0.5) * H + (rnd() - 0.5) * noise * 0.3,
      lum * 0.45 + (rnd() - 0.5) * noise * 1.6,
      lum, REVEAL, (Math.floor(u * cols) / cols) * 0.9 + rnd() * 0.05,
    );
    if (full()) break;
  }
};

export default defineProject({
  id: 'compressivevision',
  size: 'compact',
  title: 'CompressiveVision',
  badge: 'Research',
  meta: 'Python',
  summary:
    'Rebuilding a picture from half the data. The image is sampled at a 50% rate, a GAN fills in the rest, and a denoiser cleans it up. The samples are encrypted on the way, over a simulated channel.',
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
  tags: ['GANs', 'Compressive sensing'],
  repo: 'https://github.com/Aniyow/CompressiveVision',
  media: {
    kind: 'pair',
    src: './media/cv-original.png',
    src2: './media/cv-reconstructed.png',
    alt: 'Original image next to the reconstructed image',
    labels: ['Original', 'Reconstructed'],
  },
  look: { bg: '#24160a', c1: '#ff8f3d', c2: '#fff0c9', sway: 0.4 },
  shape: { gen: blocks, tiltX: -0.35 },
});
