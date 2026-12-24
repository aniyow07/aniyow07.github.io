import type { ShapeDef } from '../shapes/core';

export type Media =
  | {
      kind: 'video'; src: string; poster: string; alt: string; ratio: string; portrait?: boolean;
      /** Extra contrast on the floating screen, for a clip that looks washed out there. */
      contrast?: number;
    }
  | { kind: 'pair'; src: string; src2: string; alt: string; labels: [string, string] }
  | { kind: 'chart'; caption: string; series: [string, string]; rows: [string, number, number][] };

/** Colours and placement for a section's part of the scroll. */
export interface Look {
  bg: string;
  /** The two colours the particles mix between. c2 is also the text accent. */
  c1: string;
  c2: string;
  /** How far the shape sways, in radians. */
  sway: number;
  /** Where the shape sits on wide screens. Left out, sections alternate. */
  side?: 'left' | 'right' | 'center';
}

export interface Project {
  id: string;
  title: string;
  badge: string;
  meta: string;
  summary: string;
  /** Up to three real numbers worth reading. Leave empty when there aren't any. */
  facts: [string, string][];
  how: string[];
  result: string;
  tags: string[];
  repo: string;
  /** The project’s own website, shown as a button before the repo link. */
  site?: string;
  /** Text for the link button. Left out, it reads "View on GitHub". */
  linkLabel?: string;
  media: Media;
  /**
   * 'flagship' gets the full staged treatment: a tall section with big type.
   * 'compact' is a shorter section with smaller type. Default 'flagship'.
   */
  size?: 'flagship' | 'compact';
  /** A small line above the project, to open a group (e.g. "Other things I built"). */
  lead?: string;
}

export interface RenderContext {
  /** Wide screen with full effects: clips play on floating 3D screens. */
  rich: boolean;
  reduced: boolean;
}

/** Everything one section of the page needs. */
export interface SectionDef {
  id: string;
  /** Name shown in the section rail. */
  label: string;
  look: Look;
  shape: ShapeDef;
  render(ctx: RenderContext): string;
  /** Set for project sections; gives them a floating screen on wide screens. */
  project?: Project;
  /** Runs once after the section's markup is on the page. */
  mount?(): void;
}
