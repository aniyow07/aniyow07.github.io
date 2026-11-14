// The page, top to bottom. This list is the one place that decides which
// sections exist and in what order.
//
// To add a project: copy a file in ./projects, change its details, colours
// and shape, then import it here and put it in the list.
// To remove one: delete its line here (and its file, if you like).
import type { SectionDef } from './types';
import hero from './hero';
import about from './about';
import archon from './projects/archon';
import agentreel from './projects/agentreel';
import winsearch from './projects/winsearch';
import morphe from './projects/morphe';
import halo from './projects/halo';
import compressivevision from './projects/compressivevision';
import icebreaker from './projects/icebreaker';
import prime from './projects/prime';
import openSource from './open-source';
import contact from './contact';

export const sections: SectionDef[] = [
  hero,
  about,
  archon,
  agentreel,
  winsearch,
  morphe,
  halo,
  compressivevision,
  icebreaker,
  prime,
  openSource,
  contact,
];
