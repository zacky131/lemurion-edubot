/**
 * Mode 3 — Wire It (Kabel). Connect pins on a wiring board: drag (or click, then click) from one
 * pin to another. Correct wires stay and explain why; wrong ones flash red with the reason.
 * Hovering a block highlights the matching part in 3D.
 */
import type { LabApp, LabMode } from '../app';
import { BOARDS, BLOCK_W, HEAD, PITCH, type Block, type Board, type Kind, type Pin } from '../data/wiring';
import { sound } from '../sound';
import { el, section, svg, tr } from './ui';

const SIG_COLORS = ['#2a8fc9', '#d9952b', '#2f9e5b', '#b0569e', '#c25a3a'];
const key = (a: string, b: string) => [a, b].sort().join('|');

export function wireMode(): LabMode {
  let app: LabApp;
  let board: Board;
  const ac = new AbortController();
  const done = new Set<number>();
  let sel: string | null = null;
  let dragging = false;
  let target = new Map<string, number>();
  const ui: Record<string, HTMLElement> = {};
  let root: SVGSVGElement, wiresG: SVGGElement, rubber: SVGPathElement;
  const pinInfo = new Map<string, { block: Block; pin: Pin; x: number; y: number; g: SVGGElement }>();

  const blockName = (b: Block) => tr(app.lang, b.name);
  const pinLabel = (ref: string) => { const p = pinInfo.get(ref)!; return `${blockName(p.block)} ${p.pin.id}`; };

  function layout(b: Block) {
    const w = b.w ?? BLOCK_W;
    const nl = b.pins.filter((p) => p.side === 'l').length, nr = b.pins.length - nl;
    return { w, h: HEAD + Math.max(nl, nr, 1) * PITCH + 8 };
  }

  function path(a: string, b: string) {
    const p = pinInfo.get(a)!, q = pinInfo.get(b)!;
    const d1 = p.pin.side === 'l' ? -46 : 46, d2 = q.pin.side === 'l' ? -46 : 46;
    return `M${p.x} ${p.y} C${p.x + d1} ${p.y} ${q.x + d2} ${q.y} ${q.x} ${q.y}`;
  }

  function color(kind: Kind, i: number) {
    return kind === 'sig' ? SIG_COLORS[i % SIG_COLORS.length] : '';
  }

  function drawBoard(host: HTMLElement) {
    pinInfo.clear();
    root = svg('svg', { viewBox: `0 0 520 ${board.h}`, class: 'wb', role: 'group', 'aria-label': app.t.wire.boardLabel }) as SVGSVGElement;
    wiresG = svg('g', { class: 'wb-wires' }) as SVGGElement;
    rubber = svg('path', { class: 'wb-rubber', d: '' }) as SVGPathElement;
    const blocksG = svg('g');
    for (const b of board.blocks) {
      const { w, h } = layout(b);
      const g = svg('g', { class: 'wb-block' + (b.part ? ' has-part' : '') });
      const head = svg('g', { class: 'wb-head' },
        svg('rect', { x: b.x, y: b.y, width: w, height: h, rx: 7, class: 'wb-body' }),
        svg('path', { d: `M${b.x} ${b.y + 7}a7 7 0 0 1 7-7h${w - 14}a7 7 0 0 1 7 7v${HEAD - 7}h-${w}z`, class: 'wb-top' }),
        svg('text', { x: b.x + w / 2, y: b.y + 17, 'text-anchor': 'middle', class: 'wb-name', text: blockName(b) }));
      g.append(head);
      if (b.part) {
        const part = b.part;
        g.addEventListener('pointerenter', () => app.scene.highlight(part), { signal: ac.signal });
        g.addEventListener('pointerleave', () => app.scene.unhighlight(part), { signal: ac.signal });
        head.addEventListener('click', () => app.inspect(part), { signal: ac.signal });
      }
      const idx = { l: 0, r: 0 };
      for (const pin of b.pins) {
        const i = idx[pin.side]++;
        const x = pin.side === 'l' ? b.x : b.x + w, y = b.y + HEAD + 10 + i * PITCH;
        const ref = `${b.id}.${pin.id}`;
        const pg = svg('g', { class: 'wb-pin', 'data-pin': ref, 'data-kind': pin.kind, tabindex: 0, role: 'button', 'aria-label': `${blockName(b)} ${pin.id}` },
          svg('circle', { cx: x, cy: y, r: 12, class: 'wb-hit' }),
          svg('circle', { cx: x, cy: y, r: 5.5, class: 'wb-dot' }),
          svg('text', { x: pin.side === 'l' ? x + 10 : x - 10, y: y + 3.5, 'text-anchor': pin.side === 'l' ? 'start' : 'end', class: 'wb-pinlabel', text: pin.id })) as SVGGElement;
        pinInfo.set(ref, { block: b, pin, x, y, g: pg });
        g.append(pg);
      }
      blocksG.append(g);
    }
    root.append(wiresG, blocksG, rubber);
    host.append(root);
    bindPointer();
  }

  function drawWires(flash?: number) {
    wiresG.replaceChildren();
    board.wires.forEach((w, i) => {
      if (!done.has(i)) return;
      const p = svg('path', { d: path(w.a, w.b), class: 'wb-wire' + (i === flash ? ' is-new' : ''), 'data-kind': w.kind });
      const c = color(w.kind, i);
      if (c) p.setAttribute('style', `stroke:${c}`);
      wiresG.append(p);
    });
    pinInfo.forEach((p, ref) => p.g.classList.toggle('is-on', board.wires.some((w, i) => done.has(i) && (w.a === ref || w.b === ref))));
  }

  function select(ref: string | null) {
    if (sel) pinInfo.get(sel)?.g.classList.remove('is-sel');
    sel = ref;
    if (sel) pinInfo.get(sel)?.g.classList.add('is-sel');
    else rubber.setAttribute('d', '');
  }

  function say(text: string, tone: 'ok' | 'bad' | '' = '') {
    ui.msg.textContent = text;
    ui.msg.dataset.tone = tone;
  }

  function reason(a: string, b: string) {
    const t = app.t.wire, p = pinInfo.get(a)!, q = pinInfo.get(b)!;
    if (p.block.id === q.block.id) return t.sameBlock;
    const kinds = new Set([p.pin.kind, q.pin.kind]);
    if (kinds.has('pwr') && kinds.has('gnd')) return t.short;
    if (kinds.has('pwr') && (kinds.has('sig') || kinds.has('bus'))) return t.powerToSignal;
    if (kinds.has('motor') && kinds.size > 1) return t.motorOnly;
    return t.wrong;
  }

  function connect(a: string, b: string) {
    if (a === b) return;
    const i = target.get(key(a, b));
    if (i === undefined) {
      const bad = svg('path', { d: path(a, b), class: 'wb-wire is-bad' });
      wiresG.append(bad);
      setTimeout(() => bad.remove(), 900);
      say(`${pinLabel(a)} → ${pinLabel(b)}: ${reason(a, b)}`, 'bad');
      sound.bad();
      return;
    }
    if (done.has(i)) { say(app.t.wire.already, ''); return; }
    done.add(i);
    drawWires(i);
    const w = board.wires[i];
    const note = tr(app.lang, w.note);
    say(`✓ ${pinLabel(w.a)} → ${pinLabel(w.b)}. ${note}`, 'ok');
    ui.log.prepend(el('li', {}, el('b', { text: `${pinLabel(w.a)} → ${pinLabel(w.b)}` }), ' ', note));
    for (const ref of [w.a, w.b]) { const part = pinInfo.get(ref)!.block.part; if (part) app.scene.highlight(part, 700); }
    sound.snap();
    progress();
    if (done.size === board.wires.length) finish();
  }

  function finish() {
    say(app.t.wire.done, 'ok');
    sound.ok();
    new Set(board.blocks.map((b) => b.part).filter(Boolean) as string[]).forEach((p) => app.scene.highlight(p, 1400));
  }

  function progress() {
    const n = board.wires.length;
    ui.count.textContent = app.t.wire.count(done.size, n);
    (ui.bar.firstElementChild as HTMLElement).style.width = `${(done.size / n) * 100}%`;
  }

  function hint() {
    const i = board.wires.findIndex((_, k) => !done.has(k));
    if (i < 0) return;
    const w = board.wires[i];
    for (const ref of [w.a, w.b]) {
      const g = pinInfo.get(ref)!.g;
      g.classList.add('is-hint');
      setTimeout(() => g.classList.remove('is-hint'), 2200);
    }
    say(app.t.wire.hintText(pinLabel(w.a), pinLabel(w.b)), '');
    sound.tick();
  }

  function toSvg(e: PointerEvent) {
    const m = root.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }

  function pinAt(e: PointerEvent) {
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<SVGGElement>('.wb-pin');
    return hit?.dataset.pin ?? null;
  }

  function bindPointer() {
    const sig = { signal: ac.signal };
    root.addEventListener('pointerdown', (e) => {
      const ref = (e.target as Element).closest<SVGGElement>('.wb-pin')?.dataset.pin ?? null;
      if (!ref) { select(null); return; }
      e.preventDefault();
      if (sel && sel !== ref) { const a = sel; select(null); connect(a, ref); return; }
      select(ref);
      dragging = true;
      sound.tick();
    }, sig);
    root.addEventListener('pointermove', (e) => {
      if (!sel) return;
      const p = pinInfo.get(sel)!, q = toSvg(e);
      const d = p.pin.side === 'l' ? -46 : 46;
      rubber.setAttribute('d', `M${p.x} ${p.y} C${p.x + d} ${p.y} ${q.x} ${q.y} ${q.x} ${q.y}`);
    }, sig);
    addEventListener('pointerup', (e) => {
      if (!dragging) return;
      dragging = false;
      const ref = pinAt(e);
      if (sel && ref && ref !== sel) { const a = sel; select(null); connect(a, ref); }
    }, sig);
    root.addEventListener('keydown', (e) => {
      const ref = (e.target as Element).closest<SVGGElement>('.wb-pin')?.dataset.pin;
      if (e.key === 'Escape') { select(null); return; }
      if (!ref || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      if (sel && sel !== ref) { const a = sel; select(null); connect(a, ref); } else select(sel === ref ? null : ref);
    }, sig);
  }

  return {
    id: 'wire',
    enter(a, panel) {
      app = a;
      const t = app.t.wire;
      board = BOARDS[app.machine.id];
      target = new Map(board.wires.map((w, i) => [key(w.a, w.b), i]));
      panel.replaceChildren();
      const info = app.t.machines[app.machine.id];
      panel.append(el('header', { class: 'lab-panel-head' }, el('h2', { text: `${t.title}: ${info.long}` }), el('p', { text: t.intro })));

      ui.count = el('p', { class: 'lab-step mono', 'aria-live': 'polite' });
      ui.bar = el('div', { class: 'lab-progress' }, el('i'));
      const hintB = el('button', { type: 'button', class: 'lab-btn', text: t.hint });
      const solveB = el('button', { type: 'button', class: 'lab-btn', text: t.solve });
      const resetB = el('button', { type: 'button', class: 'lab-btn', text: t.reset });
      hintB.addEventListener('click', hint, { signal: ac.signal });
      solveB.addEventListener('click', () => {
        board.wires.forEach((_, i) => done.add(i));
        drawWires(); progress(); say(t.solved, ''); select(null);
      }, { signal: ac.signal });
      resetB.addEventListener('click', () => {
        done.clear(); drawWires(); progress(); ui.log.replaceChildren(); say(t.start, ''); select(null);
      }, { signal: ac.signal });

      const boardHost = el('div', { class: 'wb-wrap' });
      ui.msg = el('p', { class: 'wb-msg', 'aria-live': 'polite', text: t.start });
      const legend = el('ul', { class: 'wb-legend' },
        ...(['pwr', 'gnd', 'sig', 'bus', 'motor'] as Kind[]).map((k) => el('li', { 'data-kind': k }, el('i'), t.kinds[k])));
      ui.log = el('ol', { class: 'wb-log' });

      panel.append(
        section(undefined, ui.count, ui.bar, el('div', { class: 'lab-presets' }, hintB, solveB, resetB)),
        el('div', { class: 'lab-sec' }, boardHost, legend, ui.msg, el('p', { class: 'lab-hint', text: tr(app.lang, board.note) })),
        section(t.log, ui.log),
      );
      drawBoard(boardHost);
      progress();
    },
    exit() { ac.abort(); },
  };
}
