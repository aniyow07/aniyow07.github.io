// Turns the list of sections into the stages the 3D scene runs through.
import { frame, type ShapeDef } from './shapes/core';
import type { Project, SectionDef } from './sections/types';

export interface RunStage {
  id: string;
  /** Index of the section this stage belongs to. */
  section: number;
  shape: ShapeDef;
  side: 'left' | 'right' | 'center';
  bg: string;
  c1: string;
  c2: string;
  sway: number;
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

/**
 * One stage per section. On wide screens (`rich`) each project gets a second
 * stage, where the particles reform as a frame around a screen playing its clip.
 */
export function buildStages(sections: SectionDef[], rich: boolean): RunStage[] {
  const out: RunStage[] = [];
  let flip = 0;
  sections.forEach((sec, section) => {
    // Sections without a set side alternate, so adding or removing one keeps the rhythm.
    const side = sec.look.side ?? (flip++ % 2 ? 'left' : 'right');
    const base = { section, side, bg: sec.look.bg, c1: sec.look.c1, c2: sec.look.c2 };
    out.push({ ...base, id: sec.id, shape: sec.shape, sway: sec.look.sway });
    if (!rich || !sec.project) return;
    const r = mediaRatio(sec.project);
    let w = r >= 1 ? 3.5 : 3.2 * r;
    let h = w / r;
    if (h > 2.5 && r >= 1) { h = 2.5; w = h * r; }
    out.push({ ...base, id: `${sec.id}-screen`, shape: { gen: frame(w, h) }, sway: 0.16, screen: { w, h, project: sec.project } });
  });
  return out;
}
