/** Subtle UI sounds with the Web Audio API. Off by default; the choice is kept in localStorage. */
const KEY = 'lab-suara';
let ctx: AudioContext | null = null;
let on = false;
try { on = localStorage.getItem(KEY) === '1'; } catch { /* storage blocked */ }

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.05, slide = 0) {
  if (!on) return;
  ctx ??= new AudioContext();
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sound = {
  get on() { return on; },
  set(v: boolean) {
    on = v;
    try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* storage blocked */ }
    if (v) this.tick();
  },
  tick: () => tone(880, 0.05, 'triangle', 0.035),
  snap: () => { tone(320, 0.08, 'square', 0.025, 0.6); tone(1200, 0.06, 'triangle', 0.02); },
  ok: () => { tone(660, 0.09, 'sine', 0.05); setTimeout(() => tone(990, 0.12, 'sine', 0.05), 90); },
  bad: () => tone(180, 0.18, 'sawtooth', 0.03, 0.7),
};
