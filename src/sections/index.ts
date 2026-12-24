// The page, top to bottom. This list is the one place that decides which
// sections exist and in what order.
//
// To add a project: copy a file in ./projects, change its details, colours
// and shape, then import it here and put it in the list.
// To remove one: delete its line here (and its file, if you like).
// Open source comes right after About, before the projects (Ani's choice, 2026-12-10).
import type { SectionDef } from './types';
import hero from './hero';
import about from './about';
import archon from './projects/archon';
import agentreel from './projects/agentreel';
import sinter from './projects/sinter';
import winsearch from './projects/winsearch';
import localwm from './projects/localwm';
import morphe from './projects/morphe';
import halo from './projects/halo';
import compressivevision from './projects/compressivevision';
import icebreaker from './projects/icebreaker';
import openSource from './open-source';
import contact from './contact';

export const sections: SectionDef[] = [
  hero,
  about,
  openSource,
  // The ML work leads: Archon, Sinter, AgentReel (also featured in the hero).
  archon,
  sinter,
  agentreel,
  // Sides alternate down this list and each shape is tuned for its side, so a
  // project added in the middle sets look.side (as LocalWM does) to keep the
  // ones after it where they were.
  localwm,
  morphe,
  winsearch,
  halo,
  compressivevision,
  icebreaker,
  contact,
];
