/**
 * Mode 9 — Find the Part (Cari Part). A timed game on the 3D model: the panel names a part (or, in
 * the harder level, only says what it does) and the reader clicks it in 3D. Part names are hidden
 * from the tooltip and labels while the mode runs. Best score per machine + level in localStorage.
 */
import type { LabApp, LabMode } from '../app';
import { sound } from '../sound';
import { el, nf, seg } from './ui';

const ROUNDS = 8;
type Level = 'name' | 'clue';
let level: Level = 'name';

function shuffle<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
const bestKey = (machine: string, lv: Level) => `lab-find-${machine}-${lv}`;
function readBest(key: string) { try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; } }
function writeBest(key: string, v: number) { try { localStorage.setItem(key, String(v)); } catch { /* storage blocked */ } }

export function findMode(): LabMode {
  let app: LabApp;
  let order: string[] = [];
  let idx = 0, score = 0, misses = 0, hits = 0, clock = 0, roundStart = 0;
  let playing = false, waiting = false;
  let timer = 0;
  const ui: Record<string, HTMLElement> = {};

  const target = () => order[idx];
  const name = (pid: string) => app.t.parts[pid]?.[0] ?? pid;

  function start() {
    order = shuffle(app.machine.parts.map((p) => p.id)).slice(0, Math.min(ROUNDS, app.machine.parts.length));
    idx = 0; score = 0; hits = 0; clock = 0;
    playing = true;
    ui.setup.hidden = true;
    ui.result.hidden = true;
    ui.game.hidden = false;
    next(false);
  }

  function next(advance = true) {
    if (advance) idx++;
    misses = 0;
    waiting = false;
    if (idx >= order.length) { finish(); return; }
    roundStart = clock;
    const t = app.t.find;
    const pid = target();
    ui.round.textContent = t.round(idx + 1, order.length);
    ui.ask.textContent = level === 'name' ? name(pid) : app.t.parts[pid]?.[1] ?? pid;
    ui.askLabel.textContent = level === 'name' ? t.findName : t.findClue;
    ui.msg.textContent = '';
    ui.msg.dataset.level = '';
    (ui.bar.firstElementChild as HTMLElement).style.width = `${(idx / order.length) * 100}%`;
    paintScore();
  }

  function paintScore() { ui.score.textContent = app.t.find.score(score); }

  function finish() {
    playing = false;
    ui.game.hidden = true;
    ui.result.hidden = false;
    ui.setup.hidden = false;
    const t = app.t.find;
    const key = bestKey(app.machine.id, level);
    const best = readBest(key);
    const isBest = score > best;
    if (isBest) writeBest(key, score);
    ui.result.replaceChildren(
      el('p', { class: 'find-big mono', text: nf(app.lang, score) }),
      el('p', { text: t.summary(hits, order.length, nf(app.lang, clock, 0)) }),
      el('p', { class: isBest ? 'lab-done' : 'lab-hint', text: isBest ? t.newBest : t.best(nf(app.lang, Math.max(best, score))) }));
    ui.startBtn.textContent = t.again;
    (ui.bar.firstElementChild as HTMLElement).style.width = '100%';
    sound.ok();
  }

  function skip() {
    if (!playing || waiting) return;
    const pid = target();
    app.scene.highlight(pid, 1200);
    ui.msg.dataset.level = 'warn';
    ui.msg.textContent = app.t.find.skipped(name(pid));
    waiting = true;
    timer = window.setTimeout(() => next(), 1300);
  }

  return {
    id: 'find',
    hideNames: true,
    enter(a, panel) {
      app = a;
      playing = false;
      const t = app.t.find;
      panel.replaceChildren();
      panel.append(el('header', { class: 'lab-panel-head' }, el('h2', { text: t.title }), el('p', { text: t.intro })));

      ui.startBtn = el('button', { type: 'button', class: 'lab-btn lab-btn-main', text: t.start });
      ui.startBtn.addEventListener('click', start);
      const lv = seg(t.level, [['name', t.levels.name], ['clue', t.levels.clue]], level, (v) => { level = v; paintBest(); });
      ui.best = el('p', { class: 'lab-hint' });
      const paintBest = () => {
        const b = readBest(bestKey(app.machine.id, level));
        ui.best.textContent = b ? t.best(nf(app.lang, b)) : t.noBest;
      };
      paintBest();
      ui.result = el('div', { class: 'find-result', hidden: true });
      ui.setup = el('div', { class: 'lab-controls' }, lv, el('p', { class: 'lab-hint', text: t.tip }), ui.best, el('div', { class: 'lab-presets' }, ui.startBtn));

      ui.round = el('span', { class: 'lab-step' });
      ui.score = el('span', { class: 'mono find-score' });
      ui.time = el('span', { class: 'mono find-time' });
      ui.askLabel = el('p', { class: 'find-ask-label' });
      ui.ask = el('p', { class: 'find-ask' });
      ui.msg = el('p', { class: 'lab-verdict', 'aria-live': 'polite' });
      ui.bar = el('div', { class: 'lab-progress' }, el('i'));
      const skipBtn = el('button', { type: 'button', class: 'lab-btn', text: t.skip });
      skipBtn.addEventListener('click', skip);
      const stopBtn = el('button', { type: 'button', class: 'lab-btn', text: t.stop });
      stopBtn.addEventListener('click', () => { clearTimeout(timer); finish(); });
      ui.game = el('div', { class: 'find-game', hidden: true },
        el('div', { class: 'find-head' }, ui.round, ui.time, ui.score),
        ui.bar,
        el('div', { class: 'find-card' }, ui.askLabel, ui.ask),
        ui.msg,
        el('div', { class: 'lab-presets' }, skipBtn, stopBtn));

      panel.append(el('section', { class: 'lab-sec' }, ui.game, ui.result, ui.setup));
    },
    frame(dt) {
      if (!playing) return;
      clock += dt;
      ui.time.textContent = `${nf(app.lang, clock - roundStart, 1)} s`;
    },
    pick(pid) {
      if (!playing) return false;           // not in a round: the normal inspector card opens
      if (!pid || waiting) return true;
      const t = app.t.find;
      if (pid === target()) {
        const secs = clock - roundStart;
        const pts = Math.max(10, Math.round(100 - misses * 25 - secs * 4));
        score += pts;
        hits += misses === 0 ? 1 : 0;
        app.scene.highlight(pid, 900);
        sound.ok();
        ui.msg.dataset.level = 'ok';
        ui.msg.textContent = t.correct(name(pid), pts);
        paintScore();
        waiting = true;
        timer = window.setTimeout(() => next(), 900);
      } else {
        misses++;
        sound.bad();
        app.scene.highlight(pid, 500);
        ui.msg.dataset.level = 'bad';
        ui.msg.textContent = t.wrong(name(pid));
        if (misses >= 2) {
          app.scene.highlight(target(), 1500);
          ui.msg.textContent += ` ${t.hint}`;
        }
      }
      return true;
    },
    exit() { clearTimeout(timer); playing = false; },
  };
}
