import type { ShapeDef } from '../shapes/core';
import { projectSection } from './markup';
import type { Look, Project, SectionDef } from './types';

/** Turns a project's facts, colours and particle shape into a page section. */
export function defineProject(def: Project & { look: Look; shape: ShapeDef }): SectionDef {
  const { look, shape, ...project } = def;
  return {
    id: project.id,
    label: project.title,
    look,
    shape,
    project,
    render: (ctx) => projectSection(project, ctx),
  };
}
