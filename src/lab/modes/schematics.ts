/**
 * Mode 6 — Schematics (Skema). Seven interactive diagrams: system block diagram, H-bridge,
 * sensor wiring (voltage divider + I²C), power distribution, Arduino Nano pinout, PID speed loop
 * (the RTL Rover firmware's own law), and 2-link inverse kinematics (drives the 3D arm).
 */
import type { LabApp, LabMode } from '../app';
import { BLOCKS, NANO_CAPS, NANO_LEFT, NANO_RIGHT, PINMAPS, POWER, type BNode, type PNode } from '../data/schematics';
import { sound } from '../sound';
import { el, plot, slider, subTabs, svg, tr } from './ui';

const DEG = Math.PI / 180;
const hb = { s: [false, false, false, false] };
const div = { vin: 5, r1: 1, r2: 2, limit: 3.3 };
const pwr = { load: 1 };
const pid = { kf: 14, kp: 10, ki: 60, kd: 0, sp: 9, dist: true };
const ik = { x: 120, y: 60, level: true };
let pinMap: 'rtl-rover' | 'rover-arm' = 'rtl-rover';

export function schematicsMode(): LabMode {
  let app: LabApp;
  let ac = new AbortController();
  let body: HTMLElement;

  const on = <K extends keyof HTMLElementEventMap>(t: EventTarget, ev: K | string, fn: (e: Event) => void) =>
    t.addEventListener(ev, fn as EventListener, { signal: ac.signal });
  const btn = (text: string, cls = 'lab-btn') => el('button', { type: 'button', class: cls, text }) as HTMLButtonElement;

  function show(id: string) {
    ac.abort();
    ac = new AbortController();
    app.motion.v = app.motion.w = 0;
    body.replaceChildren();
    ({ blocks, hbridge, wiring, power, pinout, pid: pidView, ik: ikView } as Record<string, () => void>)[id]?.();
    sound.tick();
  }

  // ------------------------------------------------------------------ 1. block diagram
  function blocks() {
    const t = app.t.schem, d = BLOCKS[app.machine.id];
    const W = 140, H = 36, X = [8, 190, 372], Y = (r: number) => 10 + r * 56;
    const rows = Math.max(...d.nodes.map((n) => n.row)) + 1;
    const s = svg('svg', { viewBox: `0 0 520 ${rows * 56 + 6}`, class: 'sch' });
    s.append(svg('defs', {}, svg('marker', { id: 'sch-arr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' },
      svg('path', { d: 'M0 0L10 5L0 10z', class: 'sch-arrow' }))));
    const byId = new Map(d.nodes.map((n) => [n.id, n]));
    const anchor = (n: BNode, side: 'l' | 'r' | 't' | 'b') => {
      const x = X[n.col], y = Y(n.row);
      return side === 'l' ? [x, y + H / 2] : side === 'r' ? [x + W, y + H / 2] : side === 't' ? [x + W / 2, y] : [x + W / 2, y + H];
    };
    for (const e of d.edges) {
      const a = byId.get(e.a)!, b = byId.get(e.b)!;
      let p0: number[], p3: number[], c1: number[], c2: number[];
      if (a.col !== b.col) {
        const fwd = a.col < b.col;
        p0 = anchor(a, fwd ? 'r' : 'l'); p3 = anchor(b, fwd ? 'l' : 'r');
        const k = (p3[0] - p0[0]) * 0.45;
        c1 = [p0[0] + k, p0[1]]; c2 = [p3[0] - k, p3[1]];
      } else {
        const down = a.row < b.row;
        p0 = anchor(a, down ? 'b' : 't'); p3 = anchor(b, down ? 't' : 'b');
        c1 = [p0[0], (p0[1] + p3[1]) / 2]; c2 = [p3[0], (p0[1] + p3[1]) / 2];
      }
      s.append(svg('path', { d: `M${p0} C${c1} ${c2} ${p3}`, class: 'sch-edge', 'marker-end': 'url(#sch-arr)' }));
      const label = tr(app.lang, e.label), lw = label.length * 5.6 + 8;
      const mx = (p0[0] + 3 * c1[0] + 3 * c2[0] + p3[0]) / 8;
      let my = (p0[1] + 3 * c1[1] + 3 * c2[1] + p3[1]) / 8;
      // a short, flat edge has no room for its label: lift it above the line
      if (a.col !== b.col && Math.abs(p3[1] - p0[1]) < 4 && Math.abs(p3[0] - p0[0]) < lw + 6) my -= 13;
      s.append(svg('rect', { x: mx - lw / 2, y: my - 7, width: lw, height: 14, rx: 3, class: 'sch-lbg' }),
        svg('text', { x: mx, y: my + 3.5, 'text-anchor': 'middle', class: 'sch-elabel', text: label }));
    }
    for (const n of d.nodes) {
      const g = svg('g', { class: `sch-node k-${n.kind}${n.part ? ' has-part' : ''}`, tabindex: n.part ? 0 : -1 },
        svg('rect', { x: X[n.col], y: Y(n.row), width: W, height: H, rx: 8 }),
        svg('text', { x: X[n.col] + W / 2, y: Y(n.row) + H / 2 + 4, 'text-anchor': 'middle', text: tr(app.lang, n.name) }));
      if (n.part) {
        const part = n.part;
        on(g, 'pointerenter', () => app.scene.highlight(part));
        on(g, 'pointerleave', () => app.scene.unhighlight(part));
        on(g, 'click', () => app.inspect(part));
        on(g, 'keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') app.inspect(part); });
      }
      s.append(g);
    }
    const legend = el('ul', { class: 'wb-legend' }, ...(['sense', 'brain', 'actuator', 'power'] as const).map((k) =>
      el('li', { 'data-bk': k }, el('i'), t.blockKinds[k])));
    body.append(el('p', { class: 'lab-hint', text: t.blocksHint }), el('div', { class: 'wb-wrap' }, s), legend, el('p', { class: 'lab-hint', text: t.blocksExplain }));
  }

  // ------------------------------------------------------------------ 2. H-bridge
  function hbridge() {
    const t = app.t.schem.hb;
    const s = svg('svg', { viewBox: '0 0 520 300', class: 'sch hb' });
    const LX = 160, RX = 360, TOP = 30, BOT = 270, MID = 150, MX = 260;
    const flow = svg('path', { class: 'hb-flow', d: '' });
    const wire = (d: string) => svg('path', { d, class: 'hb-wire' });
    s.append(
      wire(`M60 ${TOP}H${RX}M60 ${BOT}H${RX}`),
      wire(`M60 ${TOP}V${MID - 18}M60 ${MID + 18}V${BOT}`),
      svg('path', { d: `M44 ${MID - 18}h32M52 ${MID - 6}h16M44 ${MID + 6}h32M52 ${MID + 18}h16`, class: 'hb-wire' }),
      svg('text', { x: 84, y: MID - 8, class: 'hb-t', text: '+' }), svg('text', { x: 84, y: MID + 22, class: 'hb-t', text: '−' }),
      svg('text', { x: 20, y: 22, class: 'hb-t', text: 'V+' }), svg('text', { x: 20, y: BOT + 18, class: 'hb-t', text: 'GND' }),
      wire(`M${LX} ${TOP}V60M${LX} 100V${MID}V200M${LX} 240V${BOT}`),
      wire(`M${RX} ${TOP}V60M${RX} 100V${MID}V200M${RX} 240V${BOT}`),
      wire(`M${LX} ${MID}H${MX - 30}M${MX + 30} ${MID}H${RX}`),
      flow,
    );
    const motor = svg('g', { class: 'hb-motor' },
      svg('circle', { cx: MX, cy: MID, r: 30 }),
      svg('text', { x: MX, y: MID + 6, 'text-anchor': 'middle', text: 'M' }),
      svg('g', { class: 'hb-spin', style: `transform-origin:${MX}px ${MID}px` },
        svg('path', { d: `M${MX + 20} ${MID - 8}A22 22 0 0 0 ${MX - 8} ${MID - 20}`, class: 'hb-arc' }),
        svg('path', { d: `M${MX - 8} ${MID - 26}l-7 6 9 3z`, class: 'hb-arrowhead' })));
    s.append(motor);
    const sw: SVGGElement[] = [];
    const pos = [[LX, 60, 'S1'], [LX, 200, 'S2'], [RX, 60, 'S3'], [RX, 200, 'S4']] as const;
    pos.forEach(([x, y, name], i) => {
      const lever = svg('path', { class: 'hb-lever', d: '' });
      const g = svg('g', { class: 'hb-sw', tabindex: 0, role: 'switch', 'aria-label': name },
        svg('rect', { x: x - 26, y: y - 6, width: 52, height: 52, class: 'wb-hit' }),
        svg('circle', { cx: x, cy: y, r: 3.5, class: 'hb-dot' }), svg('circle', { cx: x, cy: y + 40, r: 3.5, class: 'hb-dot' }), lever,
        svg('text', { x: x + (x === LX ? -34 : 30), y: y + 24, class: 'hb-t', text: name })) as SVGGElement;
      on(g, 'click', () => { hb.s[i] = !hb.s[i]; paint(); });
      on(g, 'keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') { e.preventDefault(); hb.s[i] = !hb.s[i]; paint(); } });
      sw.push(g);
      s.append(g);
    });

    const status = el('p', { class: 'wb-msg', 'aria-live': 'polite' });
    const table = el('table', { class: 'lab-table mono' },
      el('thead', {}, el('tr', {}, ...['IN1', 'IN2', t.result].map((h) => el('th', { text: h })))),
      el('tbody', {}, ...([['H', 'L', t.fwd, 'fwd'], ['L', 'H', t.rev, 'rev'], ['H', 'H', t.brake, 'brake'], ['L', 'L', t.coast, 'coast']] as const)
        .map(([a, b, r, k]) => el('tr', { 'data-row': k }, el('td', { text: a }), el('td', { text: b }), el('td', { text: r })))));

    function paint() {
      const [s1, s2, s3, s4] = hb.s;
      sw.forEach((g, i) => {
        const [x, y] = pos[i];
        g.classList.toggle('is-on', hb.s[i]);
        g.setAttribute('aria-checked', String(hb.s[i]));
        g.querySelector('.hb-lever')!.setAttribute('d', hb.s[i] ? `M${x} ${y}L${x} ${y + 40}` : `M${x} ${y}L${x + 22} ${y + 34}`);
      });
      let state: 'fwd' | 'rev' | 'brake' | 'coast' | 'short' = 'coast', d = '';
      if ((s1 && s2) || (s3 && s4)) {
        state = 'short';
        d = (s1 && s2 ? `M60 ${TOP}H${LX}V${BOT}H60` : '') + (s3 && s4 ? `M60 ${TOP}H${RX}V${BOT}H60` : '');
      } else if (s1 && s4) { state = 'fwd'; d = `M60 ${TOP}H${LX}V${MID}H${RX}V${BOT}H60`; }
      else if (s3 && s2) { state = 'rev'; d = `M60 ${TOP}H${RX}V${MID}H${LX}V${BOT}H60`; }
      else if ((s2 && s4) || (s1 && s3)) state = 'brake';
      flow.setAttribute('d', d);
      flow.classList.toggle('is-short', state === 'short');
      motor.classList.toggle('cw', state === 'fwd');
      motor.classList.toggle('ccw', state === 'rev');
      s.classList.toggle('is-short', state === 'short');
      status.textContent = t.state[state];
      status.dataset.tone = state === 'short' ? 'bad' : state === 'fwd' || state === 'rev' ? 'ok' : '';
      table.querySelectorAll('tr[data-row]').forEach((r) => r.classList.toggle('is-cur', (r as HTMLElement).dataset.row === state));
      if (state === 'short') sound.bad();
      // spin the 3D wheels (the robot stays in place in this mode)
      if (app.machine.drive) app.motion.v = state === 'fwd' ? 0.15 : state === 'rev' ? -0.15 : 0;
    }
    const preset = (label: string, v: boolean[]) => { const b = btn(label); on(b, 'click', () => { hb.s = [...v]; paint(); }); return b; };
    body.append(
      el('p', { class: 'lab-hint', text: t.hint }),
      el('div', { class: 'wb-wrap' }, s), status,
      el('div', { class: 'lab-presets' }, preset(t.fwd, [true, false, false, true]), preset(t.rev, [false, true, true, false]),
        preset(t.brake, [false, true, false, true]), preset(t.coast, [false, false, false, false])),
      el('h4', { class: 'lab-h4', text: t.tableTitle }), table,
      el('p', { class: 'lab-hint', text: t.explain }),
    );
    paint();
  }

  // ------------------------------------------------------------------ 3. sensor wiring
  function wiring() {
    const t = app.t.schem.wiring;
    const s = svg('svg', { viewBox: '0 0 520 270', class: 'sch' });
    const zig = (x: number, y0: number, y1: number) => {
      const n = 6, h = (y1 - y0 - 20) / n;
      let d = `M${x} ${y0}V${y0 + 10}`;
      for (let i = 0; i < n; i++) d += `L${x + (i % 2 ? -9 : 9)} ${y0 + 10 + h * (i + 0.5)}`;
      return d + `L${x} ${y1 - 10}V${y1}`;
    };
    const txt = (x: number, y: number, cls = 'hb-t', anchor = 'start') => svg('text', { x, y, class: cls, 'text-anchor': anchor });
    const tVin = txt(132, 22), tR1 = txt(140, 80), tR2 = txt(140, 190), tOut = txt(250, 132, 'sch-big'), tI = txt(140, 262);
    s.append(
      svg('circle', { cx: 120, cy: 16, r: 4, class: 'hb-dot' }),
      svg('path', { d: zig(120, 20, 120) + 'M120 120V130' + zig(120, 130, 230) + 'M120 230V240M104 240h32M110 246h20M116 252h8', class: 'hb-wire' }),
      svg('path', { d: 'M120 125H240', class: 'hb-wire hot' }),
      svg('circle', { cx: 120, cy: 125, r: 3.5, class: 'hb-dot' }), svg('circle', { cx: 240, cy: 125, r: 4, class: 'hb-dot' }),
      tVin, tR1, tR2, tOut, tI,
    );
    // I²C bus
    const i2c = svg('svg', { viewBox: '0 0 520 170', class: 'sch' });
    const dev = [[40, 'MCU', 'master'], [160, 'MPU6050', '0x68'], [280, 'OLED', '0x3C'], [400, 'VL53L0X', '0x29']] as const;
    i2c.append(
      svg('path', { d: 'M20 20H500', class: 'hb-wire hot' }), svg('text', { x: 24, y: 14, class: 'hb-t', text: '3V3' }),
      svg('path', { d: 'M20 70H500', class: 'hb-wire sda' }), svg('text', { x: 476, y: 64, class: 'hb-t', text: 'SDA' }),
      svg('path', { d: 'M20 95H500', class: 'hb-wire scl' }), svg('text', { x: 476, y: 89, class: 'hb-t', text: 'SCL' }),
      svg('path', { d: zig(110, 20, 70), class: 'hb-wire' }), svg('path', { d: zig(140, 20, 95), class: 'hb-wire' }),
      svg('text', { x: 72, y: 50, class: 'hb-t', text: '4k7' }),
      ...dev.flatMap(([x, name, addr]) => [
        svg('path', { d: `M${x + 30} 70V120M${x + 50} 95V120`, class: 'hb-wire' }),
        svg('rect', { x, y: 120, width: 80, height: 40, rx: 6, class: 'sch-box' }),
        svg('text', { x: x + 40, y: 137, 'text-anchor': 'middle', class: 'sch-boxt', text: name }),
        svg('text', { x: x + 40, y: 152, 'text-anchor': 'middle', class: 'hb-t', text: addr }),
      ]),
    );

    const read = el('div', { class: 'lab-readout mono' });
    const warn = el('p', { class: 'lab-crash', hidden: true });
    const sVin = slider(t.vin, 0, 15, 0.1, div.vin, (v) => `${v.toFixed(1)} V`, (v) => { div.vin = v; paint(); }, ac.signal);
    const sR1 = slider('R1', 0.5, 47, 0.1, div.r1, (v) => `${v.toFixed(1)} kΩ`, (v) => { div.r1 = v; paint(); }, ac.signal);
    const sR2 = slider('R2', 0.5, 47, 0.1, div.r2, (v) => `${v.toFixed(1)} kΩ`, (v) => { div.r2 = v; paint(); }, ac.signal);
    function paint() {
      const out = (div.vin * div.r2) / (div.r1 + div.r2), ua = (div.vin / (div.r1 + div.r2)) * 1000;
      tVin.textContent = `Vin ${div.vin.toFixed(1)} V`;
      tR1.textContent = `R1 ${div.r1.toFixed(1)} kΩ`;
      tR2.textContent = `R2 ${div.r2.toFixed(1)} kΩ`;
      tOut.textContent = `Vout ${out.toFixed(2)} V`;
      tI.textContent = `I = ${ua.toFixed(0)} µA`;
      read.innerHTML = `Vout = Vin × R2 / (R1 + R2) = ${div.vin.toFixed(1)} × ${div.r2.toFixed(1)} / ${(div.r1 + div.r2).toFixed(1)} = <b>${out.toFixed(2)} V</b>`
        + `<br>${t.limit} ${div.limit.toFixed(1)} V · ${t.current} ${ua.toFixed(0)} µA`;
      warn.hidden = out <= div.limit + 1e-9;
      warn.textContent = t.over(div.limit.toFixed(1));
    }
    const preset = (label: string, v: typeof div) => {
      const b = btn(label);
      on(b, 'click', () => { Object.assign(div, v); sVin.set(v.vin); sR1.set(v.r1); sR2.set(v.r2); paint(); });
      return b;
    };
    body.append(
      el('h4', { class: 'lab-h4', text: t.divTitle }), el('p', { class: 'lab-hint', text: t.divHint }),
      el('div', { class: 'wb-wrap' }, s), read, warn,
      el('div', { class: 'lab-presets' },
        preset(t.presetEcho, { vin: 5, r1: 1, r2: 2, limit: 3.3 }),
        preset(t.presetBatt, { vin: 12.6, r1: 10, r2: 3.3, limit: 5 })),
      el('div', { class: 'lab-controls' }, sVin, sR1, sR2),
      el('h4', { class: 'lab-h4', text: t.i2cTitle }), el('div', { class: 'wb-wrap' }, i2c), el('p', { class: 'lab-hint', text: t.i2cExplain }),
    );
    paint();
  }

  // ------------------------------------------------------------------ 4. power distribution
  function power() {
    const t = app.t.schem.power;
    const tree = POWER[app.machine.id];
    const host = el('div', { class: 'pw-tree' });
    const sum = el('div', { class: 'lab-readout mono' });
    const warn = el('p', { class: 'lab-crash', hidden: true });

    // current drawn at a node's own voltage, following the tree upwards
    const draw = (n: PNode): number => {
      if (n.kind === 'load') return (n.a ?? 0) * (n.motor ? pwr.load : 1);
      // every child's current is at this node's output voltage (a converter child reports its input current)
      const kidsA = (n.kids ?? []).reduce((acc, k) => acc + draw(k), 0);
      if (n.kind === 'conv') return (kidsA * n.v) / (n.eff ?? 1) / parentV.get(n)!;
      return kidsA;
    };
    const parentV = new Map<PNode, number>();
    const walk = (n: PNode, pv: number) => { parentV.set(n, pv); (n.kids ?? []).forEach((k) => walk(k, n.v)); };
    walk(tree, tree.v);

    function paint() {
      host.replaceChildren();
      let blown = '';
      const row = (n: PNode): HTMLElement => {
        const a = draw(n);
        const name = tr(app.lang, n.name);
        let info = '';
        if (n.kind === 'conv') info = `${t.in} ${a.toFixed(2)} A → ${n.v} V · η ${Math.round((n.eff ?? 1) * 100)} %`;
        else if (n.kind === 'src' && n.phases) { const p = a * n.v; info = `${(p / 1000).toFixed(2)} kW · ${(p / (Math.sqrt(3) * n.v)).toFixed(2)} A/${t.phase}`; }
        else info = `${n.v} V · ${a.toFixed(2)} A · ${(a * n.v).toFixed(1)} W`;
        if (n.rating) {
          const ok = a <= n.rating;
          info += ` · ${ok ? '✓' : '✗'} ${n.rating} A`;
          if (!ok) blown = name;
        }
        const li = el('li', { class: `pw-${n.kind}${n.rating && a > n.rating ? ' is-bad' : ''}` },
          el('span', { class: 'pw-name', text: name }), el('span', { class: 'pw-info mono', text: info }));
        if (n.part) {
          const part = n.part;
          li.classList.add('has-part');
          on(li, 'pointerenter', () => app.scene.highlight(part));
          on(li, 'pointerleave', () => app.scene.unhighlight(part));
          on(li, 'click', (e) => { e.stopPropagation(); app.inspect(part); });
        }
        if (n.kids?.length) li.append(el('ul', {}, ...n.kids.map(row)));
        return li;
      };
      host.append(el('ul', {}, row(tree)));
      const total = draw(tree), watts = total * tree.v;
      sum.innerHTML = `${t.total} <b>${(tree.phases ? watts / 1000 : watts).toFixed(tree.phases ? 2 : 1)} ${tree.phases ? 'kW' : 'W'}</b>`
        + (tree.ah ? ` · ${total.toFixed(2)} A ${t.from} ${tree.v} V<br>${t.runtime} ≈ <b>${((tree.ah * 0.85) / total * 60).toFixed(0)} min</b> (${t.usable})` : '');
      warn.hidden = !blown;
      warn.textContent = t.blown(blown);
      if (blown) sound.bad();
    }
    body.append(
      el('p', { class: 'lab-hint', text: t.hint }), host, sum, warn,
      el('div', { class: 'lab-controls' }, slider(t.load, 0.2, 3.5, 0.1, pwr.load, (v) => `× ${v.toFixed(1)} ${v < 0.5 ? t.idle : v > 2.4 ? t.stall : ''}`, (v) => { pwr.load = v; paint(); }, ac.signal)),
      el('p', { class: 'lab-hint', text: t.explain }),
    );
    paint();
  }

  // ------------------------------------------------------------------ 5. Nano pinout
  function pinout() {
    const t = app.t.schem.pins;
    if (app.machine.id === 'rover-arm') pinMap = 'rover-arm';
    else if (app.machine.id === 'rtl-rover') pinMap = 'rtl-rover';
    const read = el('div', { class: 'lab-readout mono', text: t.pick });
    const host = el('div', { class: 'wb-wrap' });

    function draw() {
      const map = PINMAPS[pinMap];
      const P = 22, top = 46, BX = 205, BW = 110;
      const s = svg('svg', { viewBox: `0 0 520 ${top + 15 * P + 16}`, class: 'sch nano' });
      s.append(svg('rect', { x: BX, y: 14, width: BW, height: top + 15 * P - 10, rx: 8, class: 'nano-pcb' }),
        svg('rect', { x: BX + 37, y: 6, width: 36, height: 22, rx: 3, class: 'nano-usb' }),
        svg('rect', { x: BX + 43, y: top + 120, width: 24, height: 44, rx: 2, class: 'nano-chip' }));
      const short = (s: string) => (s.length > 23 ? s.slice(0, 22) + '…' : s);
      const pin = (name: string, i: number, side: 'l' | 'r') => {
        const x = side === 'l' ? BX + 10 : BX + BW - 10, y = top + i * P;
        const use = map[name], cap = NANO_CAPS[name];
        const kind = use ? 'used' : ['5V', '3V3', 'VIN'].includes(name) ? 'pwr' : name === 'GND' ? 'gnd' : 'free';
        const g = svg('g', { class: `nano-pin k-${kind}`, tabindex: 0, role: 'button', 'aria-label': `${name}${use ? ': ' + tr(app.lang, use) : ''}` },
          svg('rect', { x: side === 'l' ? 0 : BX + BW / 2, y: y - P / 2, width: BX + BW / 2, height: P, class: 'wb-hit' }),
          svg('circle', { cx: x, cy: y, r: 5.5 }),
          svg('text', { x: side === 'l' ? x + 11 : x - 11, y: y + 4, 'text-anchor': side === 'l' ? 'start' : 'end', class: 'nano-lbl', text: name }),
          use ? svg('text', { x: side === 'l' ? BX - 8 : BX + BW + 8, y: y + 4, 'text-anchor': side === 'l' ? 'end' : 'start', class: 'nano-use', text: short(tr(app.lang, use)) }) : null,
          !use && cap ? svg('text', { x: side === 'l' ? BX - 8 : BX + BW + 8, y: y + 4, 'text-anchor': side === 'l' ? 'end' : 'start', class: 'nano-cap', text: cap }) : null);
        const pick = () => {
          s.querySelectorAll('.is-sel').forEach((e) => e.classList.remove('is-sel'));
          g.classList.add('is-sel');
          read.innerHTML = `<b>${name}</b>${cap ? ` · ${cap}` : ''}<br>${use ? tr(app.lang, use) : t.unused}`;
        };
        on(g, 'click', pick);
        on(g, 'pointerenter', pick);
        on(g, 'focus', pick);
        return g;
      };
      NANO_LEFT.forEach((n, i) => s.append(pin(n, i, 'l')));
      NANO_RIGHT.forEach((n, i) => s.append(pin(n, i, 'r')));
      host.replaceChildren(s);
    }
    const seg = el('div', { class: 'lab-seg', role: 'group', 'aria-label': t.map });
    const opts = [['rtl-rover', app.t.machines['rtl-rover'].name], ['rover-arm', app.t.machines['rover-arm'].name]] as const;
    const bs = opts.map(([k, label]) => {
      const b = el('button', { type: 'button', text: label });
      on(b, 'click', () => { pinMap = k; bs.forEach((x, i) => x.setAttribute('aria-pressed', String(opts[i][0] === k))); draw(); });
      b.setAttribute('aria-pressed', String(k === pinMap));
      return b;
    });
    seg.append(...bs);
    const other = !['rtl-rover', 'rover-arm'].includes(app.machine.id);
    body.append(el('div', { class: 'lab-field' }, el('span', { class: 'lab-field-label', text: t.map }), seg));
    if (other) body.append(el('p', { class: 'lab-hint', text: t.otherMachine }));
    body.append(
      host, read,
      el('ul', { class: 'wb-legend' }, ...(['used', 'pwr', 'gnd', 'free'] as const).map((k) => el('li', { 'data-pk': k }, el('i'), t.legend[k]))),
      el('p', { class: 'lab-hint', text: t.explain }),
    );
    draw();
  }

  // ------------------------------------------------------------------ 6. PID speed loop
  function pidView() {
    const t = app.t.schem.pid;
    const read = el('div', { class: 'lab-readout mono' });
    const DT = 0.02, TEND = 3, TAU = 0.12, KPLANT = 1 / 15, I_MAX = 120, PWM_MAX = 255, T_DIST = 1.8;

    function simulate() {
      // the rtl_nano firmware law: u = kf*target + kp*e + integral + kd*de/dt  (50 Hz), clamped to ±255
      let w = 0, integ = 0, ePrev = 0, seed = 7;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
      const out: { t: number; sp: number; w: number; u: number }[] = [];
      let sat = false;
      for (let k = 0; k * DT <= TEND; k++) {
        const tt = k * DT, sp = tt >= 0.2 ? pid.sp : 0;
        const meas = w + rnd() * 0.3;                         // encoder speed estimate is noisy
        let u = 0;
        if (sp !== 0) {
          const e = sp - meas;
          integ = Math.max(-I_MAX, Math.min(I_MAX, integ + pid.ki * e * DT));
          const der = (e - ePrev) / DT;
          ePrev = e;
          u = pid.kf * sp + pid.kp * e + integ + pid.kd * der;
          if (Math.abs(u) > PWM_MAX) sat = true;
          u = Math.max(-PWM_MAX, Math.min(PWM_MAX, u));
        } else { integ = 0; ePrev = 0; }
        const load = pid.dist && tt >= T_DIST ? 2.5 : 0;      // e.g. the robot drives onto a carpet
        for (let j = 0; j < 10; j++) w += ((KPLANT * u - load - w) / TAU) * (DT / 10);
        if (u === 0 && w < 0) w = 0;
        out.push({ t: tt, sp, w, u });
      }
      return { out, sat };
    }

    function metrics(out: { t: number; sp: number; w: number }[]) {
      const sp = pid.sp, seg = out.filter((p) => p.t >= 0.2 && p.t < T_DIST);
      const t10 = seg.find((p) => p.w >= 0.1 * sp)?.t, t90 = seg.find((p) => p.w >= 0.9 * sp)?.t;
      const peak = Math.max(...seg.map((p) => p.w));
      let settle = 0.2;
      for (const p of seg) if (Math.abs(p.w - sp) > 0.05 * sp) settle = p.t;
      const ss = sp - seg[seg.length - 1].w;
      return { rise: t10 !== undefined && t90 !== undefined ? t90 - t10 : NaN, over: Math.max(0, ((peak - sp) / sp) * 100), settle: settle - 0.2, ss };
    }

    const p = plot(body, 0.55, (ctx, w, h, c) => {
      const { out } = simulate();
      const L = 34, R = 34, B = 20, Wd = w - L - R, Hd = h - B - 10, WMAX = Math.max(15, pid.sp * 1.6);
      const X = (s: number) => L + (s / TEND) * Wd, Y = (v: number) => 10 + (1 - v / WMAX) * Hd, YU = (u: number) => 10 + (1 - (u + 0) / 255) * Hd;
      ctx.strokeStyle = c['--line']; ctx.lineWidth = 1; ctx.fillStyle = c['--ink-3']; ctx.font = `10px ${c['--font-mono']}`;
      for (let i = 0; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(X(i), 10); ctx.lineTo(X(i), 10 + Hd); ctx.stroke(); ctx.fillText(`${i} s`, X(i) - 6, h - 5); }
      for (let v = 0; v <= WMAX; v += 5) { ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(L + Wd, Y(v)); ctx.stroke(); ctx.fillText(String(v), 4, Y(v) + 3); }
      ctx.fillText('rad/s', 2, 8);
      ctx.textAlign = 'right'; ctx.fillText('PWM', w - 2, 8); ctx.fillText('255', w - 2, YU(255) + 10); ctx.fillText('0', w - 2, YU(0)); ctx.textAlign = 'left';
      if (pid.dist) { ctx.fillStyle = c['--c-pub']; ctx.globalAlpha = 0.07; ctx.fillRect(X(T_DIST), 10, X(TEND) - X(T_DIST), Hd); ctx.globalAlpha = 1; ctx.fillText(t.load, X(T_DIST) + 4, 22); }
      const line = (pts: [number, number][], col: string, wd: number, dash: number[] = []) => {
        ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.setLineDash(dash); ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.setLineDash([]);
      };
      line(out.map((q) => [X(q.t), YU(q.u)]), c['--accent-bright'], 1.2);
      line(out.map((q) => [X(q.t), Y(q.sp)]), c['--ink-3'], 1.5, [5, 4]);
      line(out.map((q) => [X(q.t), Y(q.w)]), c['--brand'], 2.5);
    }, ac.signal, t.canvas);

    function refresh() {
      const { out, sat } = simulate(), m = metrics(out);
      read.innerHTML = `${t.rise} ${Number.isFinite(m.rise) ? (m.rise * 1000).toFixed(0) + ' ms' : '–'} · ${t.overshoot} ${m.over.toFixed(0)} % · ${t.settle} ${(m.settle * 1000).toFixed(0)} ms<br>`
        + `${t.sserr} ${m.ss.toFixed(2)} rad/s${sat ? ` · <b>${t.saturated}</b>` : ''}<br>`
        + `${t.firmware}: <b>G ${pid.kf} ${pid.kp} ${pid.ki} ${pid.kd}</b>`;
      p.redraw();
    }
    const sliders = {
      kf: slider('KF (feed-forward)', 0, 25, 1, pid.kf, (v) => String(v), (v) => { pid.kf = v; refresh(); }, ac.signal),
      kp: slider('KP', 0, 60, 1, pid.kp, (v) => String(v), (v) => { pid.kp = v; refresh(); }, ac.signal),
      ki: slider('KI', 0, 400, 5, pid.ki, (v) => String(v), (v) => { pid.ki = v; refresh(); }, ac.signal),
      kd: slider('KD', 0, 2, 0.05, pid.kd, (v) => v.toFixed(2), (v) => { pid.kd = v; refresh(); }, ac.signal),
      sp: slider(t.setpoint, 2, 15, 0.5, pid.sp, (v) => `${v} rad/s ≈ ${(v * 0.0325).toFixed(2)} m/s`, (v) => { pid.sp = v; refresh(); }, ac.signal),
    };
    const preset = (label: string, v: Partial<typeof pid>) => {
      const b = btn(label);
      on(b, 'click', () => {
        Object.assign(pid, v);
        (['kf', 'kp', 'ki', 'kd'] as const).forEach((k) => sliders[k].set(pid[k]));
        refresh();
      });
      return b;
    };
    const dist = el('input', { type: 'checkbox', checked: pid.dist }) as HTMLInputElement;
    on(dist, 'change', () => { pid.dist = dist.checked; refresh(); });
    body.append(el('p', { class: 'lab-hint', text: t.hint }));
    body.append(p.cv);
    body.append(read,
      el('ul', { class: 'wb-legend' }, el('li', { 'data-line': 'sp' }, el('i'), t.legendSp), el('li', { 'data-line': 'w' }, el('i'), t.legendW), el('li', { 'data-line': 'u' }, el('i'), t.legendU)),
      el('div', { class: 'lab-presets' },
        preset(t.presetFw, { kf: 14, kp: 10, ki: 60, kd: 0 }), preset(t.presetP, { kf: 0, kp: 10, ki: 0, kd: 0 }),
        preset(t.presetNoFf, { kf: 0, kp: 10, ki: 60, kd: 0 }), preset(t.presetWild, { kf: 14, kp: 45, ki: 380, kd: 0.6 })),
      el('div', { class: 'lab-controls' }, sliders.kf, sliders.kp, sliders.ki, sliders.kd, sliders.sp, el('label', { class: 'lab-check' }, dist, ` ${t.disturb}`)),
      el('p', { class: 'lab-hint', text: t.explain }),
    );
    refresh();
  }

  // ------------------------------------------------------------------ 7. 2-link IK
  function ikView() {
    const t = app.t.schem.ik;
    const L1 = 105, L2 = 90, isArm = app.machine.id === 'rover-arm';
    const read = el('div', { class: 'lab-readout mono' });
    let drag = false;

    function solve(x: number, y: number) {
      const d = Math.hypot(x, y);
      const reach = Math.min(Math.max(d, Math.abs(L1 - L2) + 0.01), L1 + L2 - 0.01);
      const k = reach / (d || 1), tx = x * k, ty = y * k;
      const c2 = (tx * tx + ty * ty - L1 * L1 - L2 * L2) / (2 * L1 * L2);
      const sols = [-1, 1].map((sgn) => {
        const q2 = sgn * Math.acos(Math.max(-1, Math.min(1, c2)));
        const q1 = Math.atan2(ty, tx) - Math.atan2(L2 * Math.sin(q2), L1 + L2 * Math.cos(q2));
        const shoulder = q1 / DEG, elbow = 180 + q2 / DEG;
        return { q1, q2, shoulder, elbow, ok: shoulder >= 0 && shoulder <= 180 && elbow >= 0 && elbow <= 180 };
      });
      return { reachable: Math.abs(d - reach) < 0.5, d, tx, ty, up: sols[0], down: sols[1] };
    }

    const p = plot(body, 0.72, (ctx, w, h, c) => {
      const s = solve(ik.x, ik.y), sc = (w * 0.62) / (L1 + L2), ox = w * 0.3, oy = h * 0.78;
      const X = (x: number) => ox + x * sc, Y = (y: number) => oy - y * sc;
      ctx.strokeStyle = c['--line']; ctx.lineWidth = 1; ctx.fillStyle = c['--ink-3']; ctx.font = `10px ${c['--font-mono']}`;
      for (let g = -100; g <= 200; g += 50) {
        ctx.beginPath(); ctx.moveTo(X(g), 0); ctx.lineTo(X(g), h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, Y(g)); ctx.lineTo(w, Y(g)); ctx.stroke();
      }
      ctx.fillText('50 mm', X(50) + 3, Y(0) + 12);
      // workspace annulus
      ctx.fillStyle = c['--brand']; ctx.globalAlpha = 0.07; ctx.beginPath();
      ctx.arc(X(0), Y(0), (L1 + L2) * sc, 0, Math.PI * 2); ctx.arc(X(0), Y(0), Math.abs(L1 - L2) * sc, 0, Math.PI * 2, true); ctx.fill(); ctx.globalAlpha = 1;
      // ground / chassis line
      ctx.strokeStyle = c['--ink-3']; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(-110), Y(-30)); ctx.lineTo(X(110), Y(-30)); ctx.stroke();
      const arm = (q: { q1: number; q2: number }, col: string, wd: number, dash: number[]) => {
        const ex = L1 * Math.cos(q.q1), ey = L1 * Math.sin(q.q1);
        const hx = ex + L2 * Math.cos(q.q1 + q.q2), hy = ey + L2 * Math.sin(q.q1 + q.q2);
        ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.setLineDash(dash); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(ex), Y(ey)); ctx.lineTo(X(hx), Y(hy)); ctx.stroke();
        ctx.setLineDash([]); ctx.lineCap = 'butt';
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(ex), Y(ey), wd * 0.9, 0, 7); ctx.fill();
      };
      arm(s.down, c['--ink-3'], 3, [6, 5]);
      arm(s.up, c['--brand'], 7, []);
      ctx.fillStyle = c['--ink']; ctx.beginPath(); ctx.arc(X(0), Y(0), 6, 0, 7); ctx.fill();
      // target
      ctx.strokeStyle = s.reachable ? c['--c-pub'] : c['--ink-3']; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X(ik.x), Y(ik.y), 9, 0, 7); ctx.moveTo(X(ik.x) - 13, Y(ik.y)); ctx.lineTo(X(ik.x) + 13, Y(ik.y));
      ctx.moveTo(X(ik.x), Y(ik.y) - 13); ctx.lineTo(X(ik.x), Y(ik.y) + 13); ctx.stroke();
      ctx.fillStyle = c['--ink-2']; ctx.fillText(`(${ik.x.toFixed(0)}, ${ik.y.toFixed(0)}) mm`, X(ik.x) + 12, Y(ik.y) - 12);
    }, ac.signal, t.canvas);
    p.cv.classList.add('is-drag');

    function apply() {
      const s = solve(ik.x, ik.y), u = s.up;
      const wrist = Math.max(0, Math.min(180, 90 - (u.q1 + u.q2) / DEG));
      read.innerHTML = `θ1 ${(u.q1 / DEG).toFixed(1)}° · θ2 ${(u.q2 / DEG).toFixed(1)}° · ${t.dist} ${s.d.toFixed(0)} mm<br>`
        + `servo: shoulder ${u.shoulder.toFixed(0)}° · elbow ${u.elbow.toFixed(0)}°${ik.level ? ` · wrist ${wrist.toFixed(0)}°` : ''}<br>`
        + (!s.reachable ? `<b>${t.unreachable}</b>` : !u.ok ? `<b>${t.limits}</b>` : t.ok);
      if (isArm && u.ok) {
        app.state.shoulder = Math.round(u.shoulder);
        app.state.elbow = Math.round(u.elbow);
        if (ik.level) app.state.wrist = Math.round(wrist);
      }
      p.redraw();
    }
    const toWorld = (e: PointerEvent) => {
      const q = p.at(e), sc = (p.w * 0.62) / (L1 + L2);
      return [(q.x - p.w * 0.3) / sc, (p.h * 0.78 - q.y) / sc] as const;
    };
    on(p.cv, 'pointerdown', (e) => { drag = true; p.cv.setPointerCapture((e as PointerEvent).pointerId); e.preventDefault(); move(e as PointerEvent); });
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const [x, y] = toWorld(e);
      ik.x = Math.max(-120, Math.min(210, x)); ik.y = Math.max(-25, Math.min(210, y));
      apply();
    };
    on(p.cv, 'pointermove', (e) => move(e as PointerEvent));
    on(p.cv, 'pointerup', () => { drag = false; });
    const lvl = el('input', { type: 'checkbox', checked: ik.level }) as HTMLInputElement;
    on(lvl, 'change', () => { ik.level = lvl.checked; apply(); });
    const extra: (Node | null)[] = [];
    if (!isArm) {
      const go = btn(t.tryArm);
      on(go, 'click', () => app.setMachine('rover-arm'));
      extra.push(el('p', { class: 'lab-hint', text: t.notArm }), go);
    }
    body.append(el('p', { class: 'lab-hint', text: t.hint }));
    body.append(p.cv);
    body.append(read, el('label', { class: 'lab-check' }, lvl, ` ${t.level}`), ...extra.filter(Boolean) as Node[],
      el('pre', { class: 'lab-code mono', text: 'c2 = (x² + y² − L1² − L2²) / (2·L1·L2)\nθ2 = −acos(c2)            # elbow up\nθ1 = atan2(y, x) − atan2(L2·sin θ2, L1 + L2·cos θ2)' }),
      el('p', { class: 'lab-hint', text: t.explain }));
    apply();
  }

  return {
    id: 'schematics',
    enter(a, panel) {
      app = a;
      const t = app.t.schem;
      panel.replaceChildren();
      panel.append(el('header', { class: 'lab-panel-head' }, el('h2', { text: t.title }), el('p', { text: t.intro })));
      body = el('div', { class: 'lab-sec lab-sensor' });
      panel.append(subTabs('schem', Object.entries(t.tabs) as [string, string][], show), body);
    },
    exit() { ac.abort(); if (app) app.motion.v = app.motion.w = 0; },
  };
}
