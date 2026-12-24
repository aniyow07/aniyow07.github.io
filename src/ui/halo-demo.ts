// A small taste of Halo in its own section: draw a loop round anything on
// the page and an answer card streams in beside it. The answers are written
// from the page's own text, not from Gemini, and the card says so.
import { sections } from '../sections';
import { site } from '../site';
import { esc } from '../sections/markup';

const firstSentence = (s: string) => (s.match(/^.*?[.!?](\s|$)/)?.[0] ?? s).trim();

function answerFor(el: Element | null, circled: string): string {
  const sec = el?.closest('section');
  const def = sections.find((s) => s.id === sec?.id);
  if (def?.project) {
    const p = def.project;
    return `That’s ${p.title}, one of Sai’s projects. ${firstSentence(p.summary)} ${p.facts[0] ? `One number from it: ${p.facts[0][0]}, ${p.facts[0][1]}.` : ''}`.trim();
  }
  if (sec?.id === 'top') return `That’s ${site.name}, an AI/ML engineer and a B.Tech student, class of 2027, looking for AI/ML internships.`;
  if (sec?.id === 'about') return `This is the About section. ${firstSentence(site.bio)}`;
  if (sec?.id === 'open-source') return 'These are pull requests Sai has made to other people’s projects, including PyTorch and pandas. The list is pulled from GitHub.';
  if (sec?.id === 'contact') return `Email is the fastest way to reach Sai: ${site.links.email}.`;
  return circled ? `You circled “${circled}”. In the real app, Gemini would explain it here.` : 'Nothing much there. Try circling a heading or a number.';
}

export function initHaloDemo() {
  const actions = document.querySelector('#halo .actions');
  if (!actions) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'expand try-halo';
  btn.textContent = 'Try it on this page';
  actions.querySelector('.tags')?.before(btn);

  let layer: HTMLDivElement | null = null;
  let card: HTMLDivElement | null = null;
  let shownY = 0;

  const closeCard = () => {
    card?.remove();
    card = null;
  };
  const stop = () => {
    layer?.remove();
    layer = null;
    document.documentElement.classList.remove('halo-drawing');
  };

  btn.addEventListener('click', () => {
    closeCard();
    stop();
    document.documentElement.classList.add('halo-drawing');
    layer = document.createElement('div');
    layer.className = 'halo-layer';
    layer.innerHTML = `<canvas></canvas><p class="halo-note">Draw a loop round anything on the page. <kbd>Esc</kbd> to cancel.</p>`;
    document.body.append(layer);
    const canvas = layer.querySelector('canvas')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    const g = canvas.getContext('2d')!;
    g.scale(dpr, dpr);
    const pts: [number, number][] = [];
    let drawing = false;

    canvas.addEventListener('pointerdown', (e) => {
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      drawing = true;
      pts.length = 0;
      pts.push([e.clientX, e.clientY]);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      pts.push([e.clientX, e.clientY]);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.lineWidth = 4;
      g.lineCap = g.lineJoin = 'round';
      g.strokeStyle = '#ffd66b';
      g.shadowColor = '#ffd66b';
      g.shadowBlur = 16;
      g.beginPath();
      pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    });
    canvas.addEventListener('pointerup', () => {
      drawing = false;
      if (pts.length < 6) return;
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const box = new DOMRect(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      stop();
      // What's under the middle of the loop, and the text inside it.
      const el = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      const circled = (el?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 70);
      showCard(box, answerFor(el, circled));
    });
  });

  function showCard(box: DOMRect, text: string) {
    shownY = window.scrollY;
    card = document.createElement('div');
    card.className = 'halo-card';
    card.setAttribute('role', 'status');
    card.innerHTML = `<p class="halo-head"><b>Halo</b><span>Demo: written from this page, not by Gemini</span>
      <button type="button" aria-label="Close">✕</button></p><p class="halo-text"></p>`;
    document.body.append(card);
    const w = Math.min(340, window.innerWidth - 32);
    const right = box.right + 16 + w < window.innerWidth;
    card.style.width = `${w}px`;
    card.style.left = `${right ? box.right + 16 : Math.max(16, box.left - 16 - w)}px`;
    card.style.top = `${Math.min(window.innerHeight - 200, Math.max(16, box.top))}px`;
    card.querySelector('button')!.addEventListener('click', closeCard);
    const out = card.querySelector('.halo-text')!;
    // Stream it in a few characters at a time, like the real thing.
    let i = 0;
    const tick = () => {
      if (!card) return;
      i = Math.min(text.length, i + 3);
      out.innerHTML = esc(text.slice(0, i)) + (i < text.length ? '<i class="caret"></i>' : '');
      if (i < text.length) setTimeout(tick, 18);
    };
    setTimeout(tick, 250);
  }

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    stop();
    closeCard();
  });
  window.addEventListener('scroll', () => {
    // The card is pinned to the window, so it goes once its text has scrolled away.
    if (card && Math.abs(window.scrollY - shownY) > 160) closeCard();
  }, { passive: true });
}
