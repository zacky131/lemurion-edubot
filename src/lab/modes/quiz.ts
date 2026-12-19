/**
 * Mode 10 — Quiz (Kuis). 12 questions; each answer explains itself, lights up the part on the current
 * machine and offers a "try it" jump into the mode where the idea can be touched. Progress lives at
 * module level, so jumping to another mode or machine and back keeps the quiz where it was.
 */
import type { LabApp, LabMode } from '../app';
import { QUIZ } from '../data/quiz';
import { sound } from '../sound';
import { el, setSubTab, tr } from './ui';

const state = { idx: 0, answers: [] as (number | null)[], done: false };
const BEST = 'lab-quiz-best';
function readBest() { try { return Number(localStorage.getItem(BEST)) || 0; } catch { return 0; } }
function reset() { state.idx = 0; state.answers = QUIZ.map(() => null); state.done = false; }
reset();

export function quizMode(): LabMode {
  let app: LabApp;
  let box: HTMLElement;

  const L = (p: [string, string]) => tr(app.lang, p);
  const correct = () => state.answers.filter((a, i) => a === QUIZ[i].answer).length;

  function flash(i: number) {
    const p = QUIZ[i].part?.[app.machine.id];
    if (p) app.scene.highlight(p, 1800);
  }

  function render() {
    if (state.done) { results(); return; }
    const t = app.t.quiz;
    const i = state.idx, q = QUIZ[i], picked = state.answers[i];
    const bar = el('div', { class: 'lab-progress' }, el('i'));
    (bar.firstElementChild as HTMLElement).style.width = `${(state.answers.filter((a) => a !== null).length / QUIZ.length) * 100}%`;
    const opts = el('div', { class: 'quiz-opts', role: 'group', 'aria-label': t.options });
    q.options.forEach((o, k) => {
      const b = el('button', { type: 'button', class: 'quiz-opt' }, el('span', { class: 'mono', text: 'ABCD'[k] }), L(o)) as HTMLButtonElement;
      if (picked !== null) {
        b.disabled = true;
        if (k === q.answer) b.classList.add('is-right');
        else if (k === picked) b.classList.add('is-wrong');
      }
      b.addEventListener('click', () => answer(k));
      opts.append(b);
    });
    const nav = el('div', { class: 'lab-presets' });
    const prev = el('button', { type: 'button', class: 'lab-btn', text: t.prev }) as HTMLButtonElement;
    prev.disabled = i === 0;
    prev.addEventListener('click', () => { state.idx--; sound.tick(); render(); });
    nav.append(prev);
    if (picked !== null) {
      const open = state.answers.findIndex((a) => a === null);
      const next = el('button', { type: 'button', class: 'lab-btn lab-btn-main', text: open < 0 ? t.finish : t.next });
      next.addEventListener('click', () => {
        if (open < 0) state.done = true;                               // everything answered
        else state.idx = i === QUIZ.length - 1 ? open : i + 1;         // wrap to the first open question
        sound.tick();
        render();
      });
      nav.append(next);
    }
    box.replaceChildren(
      el('p', { class: 'lab-step', text: t.progress(i + 1, QUIZ.length, correct()) }),
      bar,
      el('h4', { class: 'quiz-q', text: L(q.q) }),
      opts);
    if (picked !== null) {
      const ok = picked === q.answer;
      const tryBtn = el('button', { type: 'button', class: 'lab-btn', text: t.tryIt(app.t.modes[q.try.mode]) });
      tryBtn.addEventListener('click', () => {
        if (q.try.tab) setSubTab(q.try.tab[0], q.try.tab[1]);
        app.goTo(q.try.machine ?? app.machineId, q.try.mode);
      });
      box.append(el('div', { class: 'quiz-why', 'data-level': ok ? 'ok' : 'bad' },
        el('b', { text: ok ? t.right : t.wrong }), ' ', L(q.why), el('div', { class: 'lab-presets' }, tryBtn)));
    }
    box.append(nav);
  }

  function answer(k: number) {
    const i = state.idx;
    if (state.answers[i] !== null) return;
    state.answers[i] = k;
    if (k === QUIZ[i].answer) sound.ok(); else sound.bad();
    flash(i);
    render();
  }

  function results() {
    const t = app.t.quiz;
    const n = correct();
    const best = readBest();
    if (n > best) { try { localStorage.setItem(BEST, String(n)); } catch { /* storage blocked */ } }
    const band = n >= 11 ? t.bands.top : n >= 8 ? t.bands.good : n >= 5 ? t.bands.ok : t.bands.low;
    const list = el('ol', { class: 'quiz-review' });
    QUIZ.forEach((q, i) => {
      const ok = state.answers[i] === q.answer;
      const b = el('button', { type: 'button', text: L(q.q) });
      b.addEventListener('click', () => { state.done = false; state.idx = i; render(); });
      list.append(el('li', { class: ok ? 'is-right' : 'is-wrong' }, el('span', { 'aria-label': ok ? t.right : t.wrong, text: ok ? '✓' : '✗' }), b));
    });
    const again = el('button', { type: 'button', class: 'lab-btn lab-btn-main', text: t.again });
    again.addEventListener('click', () => { reset(); sound.tick(); render(); });
    box.replaceChildren(
      el('p', { class: 'find-big mono', text: `${n} / ${QUIZ.length}` }),
      el('p', { text: band }),
      el('p', { class: n > best ? 'lab-done' : 'lab-hint', text: n > best ? t.newBest : t.best(Math.max(best, n), QUIZ.length) }),
      el('h4', { class: 'lab-h4', text: t.review }),
      list,
      el('div', { class: 'lab-presets' }, again));
    sound.ok();
  }

  return {
    id: 'quiz',
    enter(a, panel) {
      app = a;
      const t = app.t.quiz;
      panel.replaceChildren();
      panel.append(el('header', { class: 'lab-panel-head' }, el('h2', { text: t.title }), el('p', { text: t.intro })));
      box = el('section', { class: 'lab-sec quiz', 'aria-live': 'polite' });
      panel.append(box);
      render();
    },
    exit() { /* progress is kept at module level on purpose */ },
  };
}
