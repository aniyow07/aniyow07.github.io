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
  /** Where the stage starts, in screen heights below its section's top. */
  at: number;
  /** How much scrolling, in screen heights, it takes the stage to form. */
  span: number;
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
    out.push({ ...base, id: sec.id, shape: sec.shape, sway: sec.look.sway, at: 0, span: 0.55 });
    if (!rich || !sec.project) return;
    const r = mediaRatio(sec.project);
    let w = r >= 1 ? 4.0 : 3.3 * r;
    let h = w / r;
    if (h > 2.8 && r >= 1) { h = 2.8; w = h * r; }
    // Screens form quickly, so each clip has a long stretch where it reads clearly.
    // Compact projects are shorter sections, so their screen comes sooner.
    const at = sec.project.size === 'compact' ? 0.4 : 0.6;
    out.push({ ...base, id: `${sec.id}-screen`, shape: { gen: frame(w, h) }, sway: 0.05, screen: { w, h, project: sec.project }, at, span: 0.35 });
  });
  return out;
}
