/**
 * Mode 11 — Compare (Bandingkan). Motors, sensors and boards side by side: pick up to three, read
 * the numbers as log-scale bars (a 9 g servo and a 2.5 kg industrial drive on one axis), and jump to
 * the lab machine that carries an item, with its part lit up in 3D.
 */
import type { LabApp, LabMode } from '../app';
import type { MachineId } from '../types';
import { COMPARE, type Cell, type Item, type Row } from '../data/compare';
import { MACHINE_ORDER } from '../catalog';
import { sound } from '../sound';
import { el, nf, subTabs, tr, type Pair } from './ui';

type Cat = keyof typeof COMPARE;
const MAX = 3;
const picks = new Map<Cat, string[]>();
let pendingPart: string | null = null;

export function compareMode(): LabMode {
  let app: LabApp;
  let body: HTMLElement;
  let cat: Cat = 'motors';

  const L = (p: Pair | string) => tr(app.lang, p);
  const partOn = (it: Item) => it.used?.[app.machine.id];

  function defaults(c: Cat) {
    const items = COMPARE[c].items;
    const mine = items.filter((it) => it.used && app.machine.id in it.used).map((it) => it.id);
    const rest = items.map((it) => it.id).filter((id) => !mine.includes(id));
    return [...mine, ...rest].slice(0, MAX);
  }

  function fmtNum(r: Row, v: number) {
    if (r.bytes) return v >= 1048576 ? `${nf(app.lang, v / 1048576)} GB` : v >= 1024 ? `${nf(app.lang, v / 1024)} MB` : `${nf(app.lang, v)} KB`;
    return `${nf(app.lang, v, v < 1 ? 2 : v < 10 && !Number.isInteger(v) ? 1 : 0)} ${r.unit ?? ''}`.trim();
  }

  function show(c: string) {
    cat = c as Cat;
    if (!picks.has(cat)) picks.set(cat, defaults(cat));
    paint();
    sound.tick();
  }

  function paint() {
    const t = app.t.compare;
    const data = COMPARE[cat];
    const sel = picks.get(cat)!;
    const chips = el('div', { class: 'cmp-chips', role: 'group', 'aria-label': t.pick });
    for (const it of data.items) {
      const on = sel.includes(it.id);
      const b = el('button', { type: 'button', 'aria-pressed': String(on), class: partOn(it) !== undefined ? 'is-mine' : '' }, L(it.name)) as HTMLButtonElement;
      b.title = L(it.kind);
      b.addEventListener('click', () => {
        const cur = picks.get(cat)!;
        if (cur.includes(it.id)) { if (cur.length > 1) cur.splice(cur.indexOf(it.id), 1); }
        else { cur.push(it.id); if (cur.length > MAX) cur.shift(); }
        sound.tick();
        paint();
      });
      chips.append(b);
    }

    const items = sel.map((id) => data.items.find((it) => it.id === id)!).filter(Boolean);
    const table = el('div', { class: 'cmp-table', role: 'table', 'aria-label': t.table, style: `--cols:${items.length}` });
    // header
    const head = el('div', { class: 'cmp-row cmp-head', role: 'row' }, el('span', { role: 'columnheader' }));
    for (const it of items) {
      const cell = el('div', { role: 'columnheader', class: 'cmp-cell' }, el('b', { text: L(it.name) }), el('small', { text: L(it.kind) }));
      const machines = MACHINE_ORDER.filter((m) => it.used && m in it.used);
      if (machines.length) {
        const row = el('div', { class: 'cmp-used' });
        for (const m of machines) {
          const here = m === app.machine.id;
          const b = el('button', { type: 'button', class: here ? 'is-here' : '', text: app.t.machines[m].name }) as HTMLButtonElement;
          b.title = here ? t.showHere : t.goTo(app.t.machines[m].name);
          b.addEventListener('click', () => goMachine(m, it.used![m] ?? ''));
          row.append(b);
        }
        cell.append(row);
      }
      head.append(cell);
    }
    table.append(head);
    // rows
    for (const r of data.rows) {
      const row = el('div', { class: 'cmp-row', role: 'row' }, el('span', { role: 'rowheader', class: 'cmp-label', text: L(r.label) }));
      let lo = Infinity, hi = -Infinity;
      if (r.num) for (const it of data.items) { const v = it.cells[r.key]; if (typeof v === 'number' && v > 0) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
      for (const it of items) row.append(cellEl(r, it.cells[r.key], lo, hi));
      table.append(row);
    }
    body.replaceChildren(
      el('p', { class: 'lab-hint', text: t.hint }),
      chips,
      el('div', { class: 'cmp-wrap' }, table),
      el('p', { class: 'lab-note', text: t.note }),
      el('p', { class: 'lab-hint', text: t.explain[cat] }));
  }

  function cellEl(r: Row, v: Cell | undefined, lo: number, hi: number) {
    const cell = el('div', { role: 'cell', class: 'cmp-cell' });
    if (v === null || v === undefined) { cell.append(el('span', { class: 'cmp-na', text: '—' })); return cell; }
    if (r.num && typeof v === 'number') {
      const f = hi > lo ? (Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)) : 1;
      const bar = el('i');
      bar.style.width = `${8 + f * 92}%`;
      cell.append(el('span', { class: 'mono', text: fmtNum(r, v) }), el('div', { class: 'cmp-bar', 'aria-hidden': 'true' }, bar));
      return cell;
    }
    cell.append(L(v as Pair | string));
    return cell;
  }

  function goMachine(m: MachineId, part: string) {
    if (m === app.machine.id) {
      const p = part && app.part(part);
      if (p) { app.scene.highlight(p.id, 2000); app.scene.zoomToPart(p); }
      sound.tick();
      return;
    }
    pendingPart = part || null;
    app.goTo(m, 'compare');
  }

  return {
    id: 'compare',
    enter(a, panel) {
      app = a;
      const t = app.t.compare;
      panel.replaceChildren();
      panel.append(el('header', { class: 'lab-panel-head' }, el('h2', { text: t.title }), el('p', { text: t.intro })));
      body = el('div', { class: 'lab-sec' });
      panel.append(subTabs('compare', Object.entries(t.tabs) as [string, string][], show), body);
      if (pendingPart) {
        const p = app.part(pendingPart);
        pendingPart = null;
        if (p) { app.scene.highlight(p.id, 2200); setTimeout(() => app.scene.zoomToPart(p), 300); }
      }
    },
    exit() { /* selections are kept per category */ },
  };
}
