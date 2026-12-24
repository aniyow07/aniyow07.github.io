// Small HTML helpers shared by the sections.
import { site } from '../site';
import type { Media, Project, RenderContext } from './types';

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const ext = 'target="_blank" rel="noopener"';

export function contactLinks({ email = true } = {}) {
  return `<a class="btn solid" href="${site.links.resume}" ${ext}>Resume</a>
    <a class="btn" href="${site.links.github}" ${ext}>GitHub</a>
    <a class="btn" href="${site.links.linkedin}" ${ext}>LinkedIn</a>
    ${email ? `<a class="btn" href="mailto:${site.links.email}">Email</a>` : ''}`;
}

/** Link to the solar-system version of the portfolio. */
export function solarLink() {
  return `<a class="solar" href="${site.links.solarSystem}" ${ext}>Explore my projects as a solar system<span aria-hidden="true"> ↗</span></a>`;
}

/**
 * A section heading. On wide screens its letters are wrapped so they can swell
 * under the pointer (see ui/name.ts); it simply fades in. Only the hero name
 * assembles letter by letter.
 */
export function heading(text: string, ctx: RenderContext) {
  const len = `style="--len:${text.length}"`;
  if (!ctx.rich) return `<h2 ${len}>${esc(text)}</h2>`;
  const words = text.split(' ').map((word) => `<span class="word">${[...word].map((ch) => `<span class="ch">${esc(ch)}</span>`).join('')}</span>`);
  return `<h2 class="fade" ${len} aria-label="${esc(text)}"><span aria-hidden="true">${words.join(' ')}</span></h2>`;
}

/** What a clip, chart or picture shows, in words. */
export function mediaText(m: Media) {
  if (m.kind !== 'chart') return m.alt;
  return `${m.caption}, ${m.series[0]} against ${m.series[1]}: ` + m.rows.map(([n, a, b]) => `${n} ${a} and ${b}`).join(', ');
}

function chart(m: Extract<Media, { kind: 'chart' }>) {
  const rows = m.rows
    .map(
      ([name, a, b]) => `<div class="chart-row">
        <span class="chart-name">${esc(name)}</span>
        <span class="chart-bars">
          <span class="bar-base" style="--v:${a}"><b>${a.toFixed(1)}</b></span>
          <span class="bar-archon" style="--v:${b}"><b>${b.toFixed(1)}</b></span>
        </span>
      </div>`,
    )
    .join('');
  return `<figure class="media chart" role="img" aria-label="${esc(mediaText(m))}">
    <figcaption>${esc(m.caption)}
      <span class="legend"><i class="k-base"></i>${esc(m.series[0])} <i class="k-archon"></i>${esc(m.series[1])}</span>
    </figcaption>
    ${rows}
  </figure>`;
}

function media(m: Media, ctx: RenderContext) {
  if (m.kind === 'chart') return chart(m);
  if (m.kind === 'pair')
    return `<div class="media pair">
      <figure><img src="${m.src}" alt="${esc(m.alt)}" loading="lazy" width="384" height="208" /><figcaption>${esc(m.labels[0])}</figcaption></figure>
      <figure><img src="${m.src2}" alt="" loading="lazy" width="384" height="208" /><figcaption>${esc(m.labels[1])}</figcaption></figure>
    </div>`;
  return `<div class="media${m.portrait ? ' portrait' : ''}">
    <video src="${m.src}" poster="${m.poster}" style="aspect-ratio:${m.ratio}" muted loop playsinline preload="none"
      aria-label="${esc(m.alt)}"${ctx.reduced ? ' controls' : ''}></video>
  </div>`;
}

/** The standard project section. On wide screens the clip lives in the 3D scene instead. */
export function projectSection(p: Project, ctx: RenderContext) {
  const compact = p.size === 'compact';
  const facts = p.facts.length
    ? `<dl class="facts">${p.facts.map(([v, l]) => `<div><dt>${esc(v)}</dt><dd>${esc(l)}</dd></div>`).join('')}</dl>`
    : '';
  const expandLabel = p.media.kind === 'video' ? 'Play full size' : 'View full size';
  const body = `<article class="col">
      ${p.lead ? `<p class="lead-in">${esc(p.lead)}</p>` : ''}
      <p class="kicker"><span class="badge">${esc(p.badge)}</span><span class="meta">${esc(p.meta)}</span></p>
      ${heading(p.title, ctx)}
      <p class="summary">${esc(p.summary)}</p>
      ${facts}
      ${ctx.rich ? `<p class="sr">On screen beside this text: ${esc(mediaText(p.media))}</p>` : media(p.media, ctx)}
      <details class="how">
        <summary>How it works</summary>
        <ul>${p.how.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
        <p>${esc(p.result)}</p>
      </details>
      <div class="actions">
        ${p.site ? `<a class="btn solid" href="${p.site}" ${ext}>Website</a>` : ''}
        <a class="btn" href="${p.repo}" ${ext}>${esc(p.linkLabel ?? 'View on GitHub')}</a>
        ${ctx.rich ? `<button class="expand" type="button" data-expand="${p.id}">${expandLabel}</button>` : ''}
        ${p.tags.length ? `<span class="tags">${p.tags.map(esc).join(', ')}</span>` : ''}
      </div>
    </article>`;
  const cls = `sec project${compact ? ' compact' : ' flagship'}`;
  return ctx.rich
    ? `<section class="${cls} staged" id="${p.id}"><div class="pin">${body}</div></section>`
    : `<section class="${cls}" id="${p.id}">${body}</section>`;
}
