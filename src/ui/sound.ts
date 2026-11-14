// Optional interface sound, off until the visitor turns it on. Everything is
// synthesised, so there are no audio files to load.
const KEY = 'sound';
let ctx: AudioContext | null = null;
let on = false;

function context() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** A short, quiet blip for hovering something clickable. */
function tick() {
  if (!on) return;
  const a = context(), t = a.currentTime;
  const osc = a.createOscillator(), gain = a.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(920, t);
  osc.frequency.exponentialRampToValueAtTime(640, t + 0.06);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.035, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + 0.1);
}

/** A soft swell when the page moves to another section; pitch follows the section. */
export function whoosh(index: number) {
  if (!on) return;
  const a = context(), t = a.currentTime;
  const scale = [0, 3, 5, 7, 10, 12, 15];
  const freq = 174.6 * 2 ** (scale[index % scale.length] / 12);
  for (const [mult, level] of [[1, 0.045], [1.5, 0.02], [2, 0.012]]) {
    const osc = a.createOscillator(), gain = a.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq * mult;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level, t + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    osc.connect(gain).connect(a.destination);
    osc.start(t);
    osc.stop(t + 1.15);
  }
}

/** Wires up the toggle button and hover sounds. */
export function initSound(button: HTMLButtonElement) {
  const show = () => {
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? 'Sound on' : 'Sound off';
  };
  let wanted = false;
  try { wanted = localStorage.getItem(KEY) === '1'; } catch { /* private mode */ }
  // Browsers only allow sound after a click, so a saved "on" waits for one.
  if (wanted) window.addEventListener('pointerdown', () => { on = true; context(); show(); }, { once: true });

  button.addEventListener('click', () => {
    on = !on;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private mode */ }
    show();
    if (on) tick();
  });
  show();

  let last: Element | null = null;
  document.addEventListener('pointerover', (e) => {
    const el = (e.target as Element).closest?.('a, button, summary') ?? null;
    if (el && el !== last) tick();
    last = el;
  });
}
