/**
 * Mode 2 — Assemble (Rakit). Builds the machine step by step: each new part flies in from its
 * exploded position, pulses on arrival and comes with a short "why it goes here".
 */
import type { LabApp, LabMode } from '../app';
import type { Part } from '../types';
import { sound } from '../sound';
import { el, section } from './ui';

const FLY = 0.75;     // seconds per fly-in
const AUTO_MS = 1700; // auto build pace

export function assembleMode(): LabMode {
  let app: LabApp;
  let steps: number[] = [];
  let cur = 0;                        // index of the last step shown; -1 = empty workbench
  const flying = new Map<string, number>(); // partId -> progress 0..1
  let auto = 0;
  const ui: Record<string, HTMLElement> = {};

  const ease = (t: number) => 1 - (1 - t) ** 3;
  const partsAt = (i: number) => app.machine.parts.filter((p) => p.step === steps[i]);

  function go(i: number, animate: boolean) {
    const prev = cur;
    cur = Math.max(-1, Math.min(steps.length - 1, i));
    flying.clear();
    if (animate && cur >= 0 && cur >= prev) partsAt(cur).forEach((p) => flying.set(p.id, 0));
    else if (animate) sound.tick();
    paint();
  }

  function stopAuto() {
    clearInterval(auto);
    auto = 0;
    if (ui.auto) ui.auto.textContent = app.t.assemble.auto;
  }

  function paint() {
    const t = app.t.assemble;
    const n = steps.length;
    ui.step.textContent = cur < 0 ? t.intro : t.step(cur + 1, n);
    (ui.bar.firstElementChild as HTMLElement).style.width = `${((cur + 1) / n) * 100}%`;
    ui.card.replaceChildren();
    if (cur >= 0) {
      for (const p of partsAt(cur)) {
        const [name, , why] = app.t.parts[p.id] ?? [p.id, '', ''];
        ui.card.append(el('h4', { text: name }), el('p', { text: why }), el('p', { class: 'lab-spec mono', text: p.spec }));
      }
      if (cur === n - 1) ui.card.append(el('p', { class: 'lab-done', text: t.done }));
    }
    (ui.back as HTMLButtonElement).disabled = cur < 0;
    (ui.next as HTMLButtonElement).disabled = cur >= n - 1;
    ui.list.querySelectorAll<HTMLElement>('li').forEach((li, i) => {
      li.classList.toggle('is-done', i < cur);
      li.classList.toggle('is-current', i === cur);
    });
  }

  return {
    id: 'assemble',
    partState(part: Part) {
      const i = steps.indexOf(part.step);
      const visible = i <= cur;
      const f = flying.get(part.id);
      return { visible, explode: f === undefined ? 0 : (1 - ease(f)) * 1.4 };
    },
    enter(a, panel) {
      app = a;
      const t = app.t.assemble;
      steps = [...new Set(app.machine.parts.map((p) => p.step))].sort((x, y) => x - y);
      cur = steps.length - 1; // open on the finished robot

      panel.replaceChildren();
      const info = app.t.machines[app.machine.id];
      panel.append(el('header', { class: 'lab-panel-head' }, el('h2', { text: info.long }), el('p', { text: info.desc })));

      ui.step = el('p', { class: 'lab-step mono', 'aria-live': 'polite' });
      ui.bar = el('div', { class: 'lab-progress' }, el('i'));
      ui.card = el('div', { class: 'lab-stepcard', 'aria-live': 'polite' });
      const btn = (text: string, cls = 'lab-btn') => el('button', { type: 'button', class: cls, text }) as HTMLButtonElement;
      const startB = btn(t.start, 'lab-btn lab-btn-main');
      ui.back = btn(t.back); ui.next = btn(t.next); ui.auto = btn(t.auto);
      const finB = btn(t.finished);
      startB.addEventListener('click', () => { stopAuto(); go(-1, true); });
      ui.back.addEventListener('click', () => { stopAuto(); go(cur - 1, true); });
      ui.next.addEventListener('click', () => { stopAuto(); go(cur + 1, true); });
      finB.addEventListener('click', () => { stopAuto(); go(steps.length - 1, false); });
      ui.auto.addEventListener('click', () => {
        if (auto) { stopAuto(); return; }
        if (cur >= steps.length - 1) go(-1, false);
        ui.auto.textContent = t.pause;
        go(cur + 1, true);
        auto = window.setInterval(() => {
          if (cur >= steps.length - 1) { stopAuto(); return; }
          go(cur + 1, true);
        }, AUTO_MS);
      });

      ui.list = el('ol', { class: 'lab-checklist' });
      steps.forEach((s, i) => {
        const names = app.machine.parts.filter((p) => p.step === s).map((p) => app.partName(p.id)).join(' + ');
        const b = el('button', { type: 'button', text: names });
        b.addEventListener('click', () => { stopAuto(); go(i, true); });
        ui.list.append(el('li', {}, b));
      });

      panel.append(
        section(undefined, ui.step, ui.bar, el('div', { class: 'lab-presets' }, startB, ui.back, ui.next, ui.auto, finB), ui.card),
        section(t.checklist, ui.list),
      );
      paint();
    },
    frame(dt) {
      for (const [id, f] of flying) {
        const nf = Math.min(1, f + dt / FLY);
        flying.set(id, nf);
        if (nf >= 1) {
          flying.delete(id);
          app.scene.highlight(id, 650);
          sound.snap();
        }
      }
    },
    exit() { stopAuto(); flying.clear(); },
  };
}
