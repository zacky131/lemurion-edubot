/**
 * Mode 7 — Calculators (Kalkulator). Six sizing calculations an engineer does before buying parts:
 * wheel torque, gearbox, encoder resolution, power budget, arm servo load, drone thrust-to-weight.
 * Defaults come from the selected machine (the RTL Rover's real JGA25-370 / 748-count encoder, the
 * rover-arm's 105 + 90 mm links, the drone's 4S 5000 mAh pack); values survive tab switches.
 */
import type { LabApp, LabMode } from '../app';
import type { MachineId } from '../types';
import { sound } from '../sound';
import { el, meter, nf, plot, seg, slider, stats, subTabs, tr, type Pair, type Palette } from './ui';

const G = 9.81;
const DEG = Math.PI / 180;
const KGCM = 10.197;           // 1 N·m = 10.197 kgf·cm

type V = Record<string, number>;
const store = new Map<string, V>();

// ---------------------------------------------------------------- machine data
interface WheelDef { m: number; r: number; n: number; motor: string; rated: number; rpm: number; part: string }
const WHEEL: Partial<Record<MachineId, WheelDef>> = {
  'rtl-rover': { m: 1.6, r: 32.5, n: 2, motor: 'JGA25-370 1:34', rated: 1.2, rpm: 170, part: 'rtl.motors' },
  'rover-arm': { m: 1.3, r: 33, n: 4, motor: 'TT 1:48', rated: 0.8, rpm: 200, part: 'ra.motors' },
};
const GEAR: Partial<Record<MachineId, V>> = {
  'rtl-rover': { rpm: 5800, tq: 4.3, ratio: 34, eff: 90, d: 65 },
  'rover-arm': { rpm: 9600, tq: 2.2, ratio: 48, eff: 90, d: 66 },
};

interface Load { name: Pair; w: number; motor?: boolean; eff?: number; part?: string }
interface Budget { pack: string; v: number; ah: number; maxA: number; duty: number; target: number; loads: Load[] }
const BUDGET: Partial<Record<MachineId, Budget>> = {
  'rtl-rover': { pack: '3S 18650 · 2600 mAh', v: 11.1, ah: 2.6, maxA: 10, duty: 40, target: 60, loads: [
    { name: ['2 motor JGA25 (berjalan)', '2 JGA25 motors (driving)'], w: 13.3, motor: true, part: 'rtl.motors' },
    { name: ['Raspberry Pi (ROS 2)', 'Raspberry Pi (ROS 2)'], w: 6.6, eff: 0.9 },
    { name: ['LiDAR LD06', 'LD06 LiDAR'], w: 1.0, eff: 0.9, part: 'rtl.lidar' },
    { name: ['Kamera USB', 'USB camera'], w: 1.5, eff: 0.9, part: 'rtl.camera' },
    { name: ['Nano + IMU + sonar', 'Nano + IMU + sonars'], w: 0.8, eff: 0.9, part: 'rtl.nano' },
  ] },
  'rover-arm': { pack: '2S 18650 · 2600 mAh', v: 7.4, ah: 2.6, maxA: 10, duty: 40, target: 45, loads: [
    { name: ['4 motor TT (berjalan)', '4 TT motors (driving)'], w: 11.8, motor: true, part: 'ra.motors' },
    { name: ['5 servo lengan (bergerak)', '5 arm servos (moving)'], w: 9, motor: true, eff: 0.88, part: 'ra.servo-shoulder' },
    { name: ['Nano + sonar + IMU (regulator linear)', 'Nano + sonar + IMU (linear regulator)'], w: 0.4, eff: 0.68, part: 'ra.nano' },
  ] },
  'robot-dog': { pack: 'Li-ion 7S5P · 15 Ah', v: 25.2, ah: 15, maxA: 60, duty: 70, target: 90, loads: [
    { name: ['12 aktuator (trot)', '12 actuators (trot)'], w: 202, motor: true, part: 'dog.hip-pitch' },
    { name: ['Komputer onboard', 'Onboard computer'], w: 30, eff: 0.92, part: 'dog.compute' },
    { name: ['LiDAR 3D', '3D LiDAR'], w: 12, eff: 0.92, part: 'dog.lidar' },
    { name: ['Kamera depth + IMU', 'Depth camera + IMU'], w: 4, eff: 0.83, part: 'dog.depthcam' },
  ] },
  'px4-drone': { pack: 'LiPo 4S · 5000 mAh', v: 14.8, ah: 5, maxA: 250, duty: 100, target: 15, loads: [
    { name: ['ESC + 4 motor (melayang)', 'ESC + 4 motors (hover)'], w: 237, motor: true, part: 'dr.motors' },
    { name: ['Flight controller + GPS', 'Flight controller + GPS'], w: 2.1, eff: 0.85, part: 'dr.fc' },
    { name: ['Radio telemetri', 'Telemetry radio'], w: 0.8, eff: 0.85, part: 'dr.telemetry' },
    { name: ['Kamera', 'Camera'], w: 1.6, eff: 0.85, part: 'dr.camera' },
  ] },
};
const USABLE = 0.85;           // same assumption as the Schematics power tree

const SERVOS: [string, number][] = [['SG90', 1.8], ['MG90S', 2.2], ['MG996R', 11], ['DS3218', 20]];

/** Which part lights up for each calculator. */
const PART: Record<string, Partial<Record<MachineId, string>>> = {
  torque: { 'rtl-rover': 'rtl.wheels', 'rover-arm': 'ra.wheels' },
  gear: { 'rtl-rover': 'rtl.motors', 'rover-arm': 'ra.motors', 'industrial-arm': 'ia.gearbox' },
  encoder: { 'rtl-rover': 'rtl.motors' },
  power: { 'rtl-rover': 'rtl.battery', 'rover-arm': 'ra.battery', 'robot-dog': 'dog.battery', 'px4-drone': 'dr.battery' },
  servo: { 'rover-arm': 'ra.servo-shoulder' },
  thrust: { 'px4-drone': 'dr.props' },
};

// ---------------------------------------------------------------- drawing helpers
function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, label = '') {
  const a = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 2) return;
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - 9 * Math.cos(a - 0.4), y1 - 9 * Math.sin(a - 0.4));
  ctx.lineTo(x1 - 9 * Math.cos(a + 0.4), y1 - 9 * Math.sin(a + 0.4));
  ctx.fill();
  if (label) ctx.fillText(label, x1 + 6 * Math.cos(a) + 3, y1 + 6 * Math.sin(a) + 4);
}

function gearPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, z: number, mod: number, ang: number) {
  const r = (z * mod) / 2, ro = r + mod, rr = r - 1.25 * mod;
  ctx.beginPath();
  for (let i = 0; i < z; i++) {
    const a0 = ang + (i / z) * Math.PI * 2, w = (Math.PI * 2) / z;
    const pts: [number, number][] = [[rr, a0], [ro, a0 + w * 0.2], [ro, a0 + w * 0.45], [rr, a0 + w * 0.65]];
    for (const [rad, a] of pts) ctx.lineTo(cx + rad * Math.cos(a), cy + rad * Math.sin(a));
  }
  ctx.closePath();
}

export function calculatorsMode(): LabMode {
  let app: LabApp;
  let ac = new AbortController();
  let body: HTMLElement;
  let animate: ((dt: number) => void) | null = null;

  const lang = () => app.lang;
  const n = (v: number, d = 0) => nf(app.lang, v, d);

  function vals(calc: string, defaults: () => V): V {
    const key = `${app.machine.id}:${calc}`;
    if (!store.has(key)) store.set(key, defaults());
    return store.get(key)!;
  }
  function note(text: string) { body.append(el('p', { class: 'lab-note', text })); }
  function resetBtn(calc: string) {
    const b = el('button', { type: 'button', class: 'lab-btn', text: app.t.calc.reset });
    b.addEventListener('click', () => { store.delete(`${app.machine.id}:${calc}`); show(calc); }, { signal: ac.signal });
    return b;
  }
  function verdictEl() { return el('p', { class: 'lab-verdict', 'aria-live': 'polite' }); }
  function setVerdict(p: HTMLElement, level: 'ok' | 'warn' | 'bad', text: string) { p.dataset.level = level; p.textContent = text; }

  function show(id: string) {
    ac.abort();
    ac = new AbortController();
    animate = null;
    body.replaceChildren();
    ({ torque: torqueView, gear: gearView, encoder: encoderView, power: powerView, servo: servoView, thrust: thrustView } as Record<string, () => void>)[id]?.();
    const p = PART[id]?.[app.machine.id];
    if (p) app.scene.highlight(p, 1600);
    sound.tick();
  }

  // ------------------------------------------------------------ 1. wheel torque
  function torqueView() {
    const t = app.t.calc.torque;
    const def = WHEEL[app.machine.id] ?? WHEEL['rtl-rover']!;
    body.append(el('p', { class: 'lab-hint', text: t.hint }));
    if (!WHEEL[app.machine.id]) note(app.t.calc.fromRover);
    const v = vals('torque', () => ({ m: def.m, r: def.r, n: def.n, slope: 5, a: 0.5, v: 0.3, crr: 0.02 }));
    const cv = plot(body, 0.42, draw, ac.signal, t.canvas);
    const st = stats([['f', t.force], ['tq', t.perMotor], ['rpm', t.rpm], ['p', t.power], ['max', t.maxSlope]]);
    const mT = meter(t.vsMotor(def.motor));
    const mR = meter(t.vsRpm, 0.85, 1);
    const verdict = verdictEl();
    let F = 0, fG = 0, fR = 0, fA = 0;
    const s = ac.signal;
    body.append(
      st.el, mT, mR, verdict,
      slider(t.mass, 0.3, 6, 0.1, v.m, (x) => `${n(x, 1)} kg`, (x) => { v.m = x; refresh(); }, s),
      slider(t.radius, 15, 80, 0.5, v.r, (x) => `${n(x, 1)} mm`, (x) => { v.r = x; refresh(); }, s),
      seg(t.motors, [[2, '2'], [4, '4']], v.n, (x) => { v.n = x; refresh(); }),
      seg(t.surface, [[0.02, t.surfaces.tile], [0.06, t.surfaces.carpet], [0.15, t.surfaces.grass]], v.crr, (x) => { v.crr = x; refresh(); }),
      slider(t.slope, 0, 30, 1, v.slope, (x) => `${x}°`, (x) => { v.slope = x; refresh(); }, s),
      slider(t.accel, 0, 2, 0.05, v.a, (x) => `${n(x, 2)} m/s²`, (x) => { v.a = x; refresh(); }, s),
      slider(t.speed, 0.05, 1.5, 0.05, v.v, (x) => `${n(x, 2)} m/s`, (x) => { v.v = x; refresh(); }, s),
      el('p', { class: 'lab-hint', text: t.explain }),
      resetBtn('torque'));

    function refresh() {
      const th = v.slope * DEG, r = v.r / 1000;
      fG = v.m * G * Math.sin(th);
      fR = v.m * G * v.crr * Math.cos(th);
      fA = v.m * v.a;
      F = fG + fR + fA;
      const T = (F * r) / v.n, kgcm = T * KGCM;
      const rpm = (v.v / (2 * Math.PI * r)) * 60;
      const k = (v.n * def.rated) / KGCM / r / (v.m * G);   // available push ÷ weight
      const maxSlope = k - v.crr >= 1 ? 90 : Math.asin(Math.max(0, Math.min(1, k - v.crr))) / DEG;
      st.set('f', n(F, 2), 'N');
      st.set('tq', n(kgcm, 2), 'kg·cm', `${n(T, 3)} N·m`);
      st.set('rpm', n(rpm), 'rpm');
      st.set('p', n((F * v.v) / v.n, 2), 'W');
      st.set('max', n(maxSlope, 0), '°');
      const frac = kgcm / def.rated;
      mT.set(frac, `${n(kgcm, 2)} / ${n(def.rated, 1)} kg·cm`);
      mR.set(rpm / def.rpm, `${n(rpm)} / ${def.rpm} rpm`);
      const level = frac < 0.6 ? 'ok' : frac < 1 ? 'warn' : 'bad';
      setVerdict(verdict, level, t[level] + (rpm > def.rpm ? ` ${t.tooFast}` : ''));
      cv.redraw();
    }

    function draw(ctx: CanvasRenderingContext2D, w: number, h: number, c: Palette) {
      const th = v.slope * DEG;
      const x0 = 24, y0 = h - 22, len = w - 48;
      ctx.fillStyle = c['--paper-2'];
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + len, y0); ctx.lineTo(x0 + len, y0 - len * Math.tan(th)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c['--line-strong']; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + len, y0 - len * Math.tan(th)); ctx.stroke();
      ctx.font = `600 11px ${c['--font-mono']}`;
      ctx.fillStyle = c['--ink-3'];
      ctx.fillText(`${v.slope}°`, x0 + len - 34, y0 - 6);
      // robot on the slope
      const px = x0 + len * 0.42, py = y0 - len * 0.42 * Math.tan(th);
      ctx.save();
      ctx.translate(px, py); ctx.rotate(-th);
      const bw = Math.min(110, w * 0.22), bh = bw * 0.36, wr = Math.max(8, bw * 0.16);
      ctx.fillStyle = c['--brand'];
      ctx.fillRect(-bw / 2, -bh - wr * 1.4, bw, bh);
      ctx.fillStyle = c['--ink'];
      for (const sx of [-bw * 0.32, bw * 0.32]) { ctx.beginPath(); ctx.arc(sx, -wr, wr, 0, Math.PI * 2); ctx.fill(); }
      // forces along the slope (scaled to the total)
      const sc = Math.min(1.6, (w * 0.32) / Math.max(F, 0.1));
      const cy = -bh / 2 - wr * 1.4;
      ctx.font = `600 10.5px ${c['--font-mono']}`;
      arrow(ctx, bw / 2, cy, bw / 2 + F * sc, cy, c['--c-sub'], `F ${n(F, 2)} N`);
      if (fG > 0.01) arrow(ctx, -bw / 2, cy - 8, -bw / 2 - fG * sc, cy - 8, c['--c-pub'], '');
      if (fR > 0.01) arrow(ctx, -bw / 2, cy + 6, -bw / 2 - fR * sc, cy + 6, c['--accent'], '');
      ctx.restore();
      // legend
      ctx.font = `600 10.5px ${c['--font-sans']}`;
      const t = app.t.calc.torque;
      const leg: [string, string][] = [[c['--c-pub'], `${t.gravity} ${n(fG, 2)} N`], [c['--accent'], `${t.rolling} ${n(fR, 2)} N`], [c['--ink-3'], `${t.accelF} ${n(fA, 2)} N`]];
      leg.forEach(([col, txt], i) => { ctx.fillStyle = col; ctx.fillRect(10, 10 + i * 15, 9, 9); ctx.fillStyle = c['--ink-2']; ctx.fillText(txt, 24, 18 + i * 15); });
    }
    refresh();
  }

  // ------------------------------------------------------------ 2. gearbox
  function gearView() {
    const t = app.t.calc.gear;
    body.append(el('p', { class: 'lab-hint', text: t.hint }));
    if (!GEAR[app.machine.id]) note(app.t.calc.fromRover);
    const v = vals('gear', () => ({ ...(GEAR[app.machine.id] ?? GEAR['rtl-rover']!) }));
    let ang = 0, stages = 1, z1 = 10, z2 = 34;
    const cv = plot(body, 0.42, draw, ac.signal, t.canvas);
    const st = stats([['rpm', t.outRpm], ['tq', t.outTq], ['spd', t.speed], ['eff', t.totalEff]]);
    const s = ac.signal;
    body.append(st.el,
      slider(t.motorRpm, 1000, 20000, 100, v.rpm, (x) => `${n(x)} rpm`, (x) => { v.rpm = x; refresh(); }, s),
      slider(t.motorTq, 0.5, 50, 0.1, v.tq, (x) => `${n(x, 1)} mN·m`, (x) => { v.tq = x; refresh(); }, s),
      slider(t.ratio, 1, 300, 1, v.ratio, (x) => `${x} : 1`, (x) => { v.ratio = x; refresh(); }, s),
      slider(t.eff, 70, 98, 1, v.eff, (x) => `${x} %`, (x) => { v.eff = x; refresh(); }, s),
      slider(t.wheel, 20, 150, 1, v.d, (x) => `${x} mm`, (x) => { v.d = x; refresh(); }, s),
      el('p', { class: 'lab-hint', text: t.explain }),
      resetBtn('gear'));

    function refresh() {
      stages = v.ratio <= 1 ? 0 : Math.max(1, Math.ceil(Math.log(v.ratio) / Math.log(6)));
      const effTot = (v.eff / 100) ** stages;
      const outRpm = v.rpm / v.ratio;
      const outTq = (v.tq / 1000) * v.ratio * effTot;
      st.set('rpm', n(outRpm, outRpm < 10 ? 1 : 0), 'rpm');
      st.set('tq', n(outTq * KGCM, 2), 'kg·cm', `${n(outTq, 3)} N·m`);
      st.set('spd', n((outRpm / 60) * Math.PI * (v.d / 1000), 2), 'm/s');
      st.set('eff', n(effTot * 100), '%', t.stages(stages));
      const sr = stages ? v.ratio ** (1 / stages) : 1;
      z1 = 10;
      z2 = Math.max(10, Math.min(60, Math.round(z1 * sr)));
      cv.redraw();
    }
    function draw(ctx: CanvasRenderingContext2D, w: number, h: number, c: Palette) {
      const mod = Math.min((w - 140) / (z1 + z2 + 4), (h - 30) / (z2 + 2.5));
      const r1 = (z1 * mod) / 2, r2 = (z2 * mod) / 2;
      const cx2 = w / 2 + (r1 + mod) / 2 + 10, cy = h / 2;
      const cx1 = cx2 - r1 - r2;
      const a2 = -ang * (z1 / z2) + Math.PI / z2 + Math.PI;
      ctx.lineWidth = 1.5;
      ctx.fillStyle = c['--accent-bright']; ctx.strokeStyle = c['--ink'];
      gearPath(ctx, cx1, cy, z1, mod, ang); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c['--card'];
      gearPath(ctx, cx2, cy, z2, mod, a2); ctx.fill(); ctx.stroke();
      for (const [x, a, r] of [[cx1, ang, r1], [cx2, a2, r2]] as const) {
        ctx.strokeStyle = c['--brand']; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + r * 0.7 * Math.cos(a), cy + r * 0.7 * Math.sin(a)); ctx.stroke();
        ctx.fillStyle = c['--ink']; ctx.beginPath(); ctx.arc(x, cy, 3.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.font = `600 11px ${c['--font-mono']}`;
      ctx.fillStyle = c['--ink-2'];
      ctx.fillText(`${app.t.calc.gear.motorSide} · z=${z1}`, 10, 18);
      ctx.fillText(`${app.t.calc.gear.wheelSide} · z=${z2}`, 10, 34);
      ctx.fillStyle = c['--ink-3'];
      if (stages > 1) ctx.fillText(app.t.calc.gear.firstStage(stages), 10, 50);
    }
    animate = (dt) => { ang += dt * 2.4; cv.redraw(); };
    refresh();
  }

  // ------------------------------------------------------------ 3. encoder
  function encoderView() {
    const t = app.t.calc.encoder;
    body.append(el('p', { class: 'lab-hint', text: t.hint }));
    if (app.machine.id !== 'rtl-rover') note(t.onlyRtl);
    const v = vals('encoder', () => ({ ppr: 11, dec: 2, ratio: 34, d: 65, v: 0.5, hz: 50, isr: 6 }));
    const cv = plot(body, 0.3, draw, ac.signal, t.canvas);
    const st = stats([['cpr', t.cpr], ['mm', t.mmPerCount], ['rate', t.rate], ['per', t.perLoop], ['res', t.speedRes]]);
    const mCpu = meter(t.cpu, 0.3, 0.7);
    const verdict = verdictEl();
    const s = ac.signal;
    body.append(st.el, mCpu, verdict,
      slider(t.ppr, 1, 600, 1, v.ppr, (x) => `${x} PPR`, (x) => { v.ppr = x; refresh(); }, s),
      seg(t.decoding, [[1, '×1'], [2, '×2'], [4, '×4']], v.dec, (x) => { v.dec = x; refresh(); }),
      slider(t.ratio, 1, 300, 1, v.ratio, (x) => `${x} : 1`, (x) => { v.ratio = x; refresh(); }, s),
      slider(t.wheel, 20, 150, 1, v.d, (x) => `${x} mm`, (x) => { v.d = x; refresh(); }, s),
      slider(t.speed, 0.05, 1.5, 0.05, v.v, (x) => `${n(x, 2)} m/s`, (x) => { v.v = x; refresh(); }, s),
      slider(t.loop, 10, 200, 10, v.hz, (x) => `${x} Hz`, (x) => { v.hz = x; refresh(); }, s),
      el('p', { class: 'lab-hint', text: t.explain }),
      resetBtn('encoder'));

    function refresh() {
      const cpr = v.ppr * v.dec * v.ratio;
      const mm = (Math.PI * v.d) / cpr;
      const rate = (v.v * 1000) / mm;               // counts/s per wheel
      const irq = rate * 2;                          // one ISR per counted edge, two wheels
      const cpu = (irq * v.isr) / 1e6;
      const per = rate / v.hz;
      st.set('cpr', n(cpr), t.countsUnit);
      st.set('mm', n(mm, mm < 1 ? 3 : 2), 'mm');
      st.set('rate', n(rate), 'Hz');
      st.set('per', n(per, 1), t.countsUnit);
      st.set('res', n(mm * v.hz, 1), 'mm/s');
      mCpu.set(cpu, `${n(cpu * 100, 1)} % · ${n(irq)} ISR/s`);
      if (cpu >= 0.7) setVerdict(verdict, 'bad', t.tooMany);
      else if (per < 5) setVerdict(verdict, 'warn', t.tooFew);
      else if (cpu >= 0.3) setVerdict(verdict, 'warn', t.busy);
      else setVerdict(verdict, 'ok', t.ok);
      cv.redraw();
    }
    function draw(ctx: CanvasRenderingContext2D, w: number, h: number, c: Palette) {
      const x0 = 36, x1 = w - 12, periods = 4, pw = (x1 - x0) / periods;
      const rows: [string, number, number][] = [['A', h * 0.18, 0], ['B', h * 0.52, 0.25]];
      ctx.font = `700 11px ${c['--font-mono']}`;
      const edges: number[] = [];
      for (const [name, y, ph] of rows) {
        const hi = y, lo = y + h * 0.22;
        ctx.fillStyle = c['--ink-2']; ctx.fillText(name, 12, (hi + lo) / 2 + 4);
        ctx.strokeStyle = name === 'A' ? c['--brand'] : c['--c-sub']; ctx.lineWidth = 2;
        ctx.beginPath();
        let level = false;
        ctx.moveTo(x0, lo);
        for (let x = x0; x <= x1; x += 1) {
          const p = ((x - x0) / pw + 1 - ph) % 1;
          const on = p < 0.5;
          if (on !== level) {
            ctx.lineTo(x, level ? hi : lo); ctx.lineTo(x, on ? hi : lo); level = on;
            const rising = on;
            const counted = v.dec === 4 || (name === 'A' && (v.dec === 2 || rising));
            if (counted) edges.push(x);
          }
          ctx.lineTo(x, level ? hi : lo);
        }
        ctx.stroke();
      }
      ctx.fillStyle = c['--accent'];
      for (const x of edges) { ctx.beginPath(); ctx.arc(x, h * 0.88, 3.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = c['--ink-3'];
      ctx.font = `600 10.5px ${c['--font-sans']}`;
      ctx.fillText(app.t.calc.encoder.edges(edges.length, periods), x0, h - 3);
    }
    refresh();
  }

  // ------------------------------------------------------------ 4. power budget
  function powerView() {
    const t = app.t.calc.power;
    body.append(el('p', { class: 'lab-hint', text: t.hint }));
    if (!BUDGET[app.machine.id]) note(app.t.calc.mains);
    const b = BUDGET[app.machine.id] ?? BUDGET['rtl-rover']!;
    const v = vals('power', () => ({ duty: b.duty, target: b.target, mask: (1 << b.loads.length) - 1 }));
    const list = el('div', { class: 'calc-loads' });
    b.loads.forEach((ld, i) => {
      const box = el('input', { type: 'checkbox' }) as HTMLInputElement;
      box.checked = Boolean(v.mask & (1 << i));
      box.addEventListener('change', () => { v.mask = box.checked ? v.mask | (1 << i) : v.mask & ~(1 << i); refresh(); }, { signal: ac.signal });
      const row = el('label', { class: 'lab-check' }, box, el('span', { text: tr(lang(), ld.name) }),
        el('b', { class: 'mono', text: `${n(ld.w, ld.w < 10 ? 1 : 0)} W${ld.motor ? ' ⚙' : ''}` }));
      if (ld.part) row.addEventListener('mouseenter', () => app.scene.highlight(ld.part!, 900), { signal: ac.signal });
      list.append(row);
    });
    const st = stats([['p', t.total], ['a', t.current], ['run', t.runtime], ['need', t.need]]);
    const mRun = meter(t.vsTarget, 0.85, 1);
    const mC = meter(t.peak, 0.7, 1);
    const verdict = verdictEl();
    const s = ac.signal;
    body.append(el('p', { class: 'lab-note mono', text: `${t.pack}: ${b.pack} · ${n(b.v, 1)} V` }), list,
      slider(t.duty, 0, 100, 5, v.duty, (x) => `${x} %`, (x) => { v.duty = x; refresh(); }, s),
      slider(t.target, 5, 240, 5, v.target, (x) => `${x} ${t.min}`, (x) => { v.target = x; refresh(); }, s),
      st.el, mRun, mC, verdict,
      el('p', { class: 'lab-hint', text: t.explain }),
      resetBtn('power'));

    function refresh() {
      let P = 0, peak = 0;
      b.loads.forEach((ld, i) => {
        if (!(v.mask & (1 << i))) return;
        const draw = ld.w / (ld.eff ?? 1);
        P += ld.motor ? draw * (v.duty / 100) : draw;
        peak += ld.motor ? draw * 2.5 : draw;    // motors starting/stalling pull ~2.5× their running power
      });
      const I = P / b.v;
      const wh = b.v * b.ah * USABLE;
      const run = P > 0 ? (wh / P) * 60 : Infinity;
      const need = ((P * (v.target / 60)) / b.v / USABLE) * 1000;
      st.set('p', n(P, P < 10 ? 1 : 0), 'W');
      st.set('a', n(I, 2), 'A');
      st.set('run', Number.isFinite(run) ? n(run) : '∞', t.min);
      st.set('need', n(need), 'mAh');
      mRun.set(Number.isFinite(run) ? v.target / run : 0, `${v.target} / ${Number.isFinite(run) ? n(run) : '∞'} ${t.min}`);
      const peakA = peak / b.v;
      mC.set(peakA / b.maxA, `${n(peakA, 1)} / ${b.maxA} A`);
      if (peakA > b.maxA) setVerdict(verdict, 'bad', t.overC);
      else if (run < v.target) setVerdict(verdict, 'warn', t.short(n(need)));
      else setVerdict(verdict, 'ok', t.ok);
    }
    refresh();
  }

  // ------------------------------------------------------------ 5. arm servo load
  function servoView() {
    const t = app.t.calc.servo;
    body.append(el('p', { class: 'lab-hint', text: t.hint }));
    const isArm = app.machine.id === 'rover-arm';
    if (!isArm) note(app.t.calc.fromArm);
    const v = vals('servo', () => ({ l1: 105, l2: 90, m1: 30, me: 55, m2: 25, mw: 40, p: 50, a: 0, sSh: 2, sEl: 2 }));
    const cv = plot(body, 0.5, draw, ac.signal, t.canvas);
    const st = stats([['sh', t.shoulder], ['el', t.elbow], ['max', t.maxPayload]]);
    const mS = meter(t.shoulderLoad, 0.5, 1);
    const mE = meter(t.elbowLoad, 0.5, 1);
    const verdict = verdictEl();
    const s = ac.signal;
    const servoOpts = SERVOS.map(([name, kg], i) => [i, `${name} · ${n(kg, 1)}`] as [number, string]);
    body.append(st.el, mS, mE, verdict,
      slider(t.angle, 0, 90, 1, v.a, (x) => `${x}°`, (x) => { v.a = x; refresh(); }, s),
      slider(t.payload, 0, 500, 5, v.p, (x) => `${x} g`, (x) => { v.p = x; refresh(); }, s),
      slider(t.l1, 50, 200, 1, v.l1, (x) => `${x} mm`, (x) => { v.l1 = x; refresh(); }, s),
      slider(t.l2, 50, 200, 1, v.l2, (x) => `${x} mm`, (x) => { v.l2 = x; refresh(); }, s),
      slider(t.mw, 10, 150, 1, v.mw, (x) => `${x} g`, (x) => { v.mw = x; refresh(); }, s),
      seg(t.shServo, servoOpts, v.sSh, (x) => { v.sSh = x; refresh(); }),
      seg(t.elServo, servoOpts, v.sEl, (x) => { v.sEl = x; refresh(); }),
      el('p', { class: 'lab-hint', text: t.explain }),
      resetBtn('servo'));

    let tSh = 0, tEl = 0;
    function refresh() {
      const L1 = v.l1 / 10, L2 = v.l2 / 10, k = Math.cos(v.a * DEG), g = (x: number) => x / 1000;
      tSh = k * (g(v.m1) * L1 / 2 + g(v.me) * L1 + g(v.m2) * (L1 + L2 / 2) + g(v.mw + v.p) * (L1 + L2));
      tEl = k * (g(v.m2) * L2 / 2 + g(v.mw + v.p) * L2);
      const capSh = SERVOS[v.sSh][1], capEl = SERVOS[v.sEl][1];
      // payload where the shoulder reaches 50 % of its rated torque, arm horizontal
      const base0 = g(v.m1) * L1 / 2 + g(v.me) * L1 + g(v.m2) * (L1 + L2 / 2) + g(v.mw) * (L1 + L2);
      const maxP = Math.max(0, ((capSh * 0.5 - base0) / (L1 + L2)) * 1000);
      st.set('sh', n(tSh, 2), 'kg·cm');
      st.set('el', n(tEl, 2), 'kg·cm');
      st.set('max', n(maxP), 'g');
      mS.set(tSh / capSh, `${n((tSh / capSh) * 100)} % · ${SERVOS[v.sSh][0]}`);
      mE.set(tEl / capEl, `${n((tEl / capEl) * 100)} % · ${SERVOS[v.sEl][0]}`);
      const worst = Math.max(tSh / capSh, tEl / capEl);
      setVerdict(verdict, worst < 0.5 ? 'ok' : worst < 1 ? 'warn' : 'bad', worst < 0.5 ? t.ok : worst < 1 ? t.warn : t.bad);
      if (isArm) { app.state.shoulder = v.a; app.state.elbow = 180; app.state.wrist = 90; }
      cv.redraw();
    }
    function draw(ctx: CanvasRenderingContext2D, w: number, h: number, c: Palette) {
      const sc = Math.min((w - 90) / (v.l1 + v.l2), (h - 50) / (v.l1 + v.l2));
      const a = -v.a * DEG;
      const span = (v.l1 + v.l2) * sc * Math.sin(v.a * DEG);
      const sx = 46, sy = Math.min(h - 30, (h + span) / 2 - 4);
      const ex = sx + v.l1 * sc * Math.cos(a), ey = sy + v.l1 * sc * Math.sin(a);
      const wx = ex + v.l2 * sc * Math.cos(a), wy = ey + v.l2 * sc * Math.sin(a);
      ctx.fillStyle = c['--paper-2']; ctx.fillRect(sx - 30, sy, 60, 22);
      ctx.strokeStyle = c['--ink-2']; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.lineTo(wx, wy); ctx.stroke();
      ctx.lineCap = 'butt';
      const dot = (x: number, y: number, grams: number, col: string) => {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 4 + Math.sqrt(grams) * 0.7, 0, Math.PI * 2); ctx.fill();
      };
      dot(sx, sy, 55, c['--ink']);
      dot(ex, ey, v.me, c['--ink']);
      dot(wx, wy, v.mw, c['--c-sub']);
      if (v.p > 0) { const s2 = 6 + Math.sqrt(v.p) * 0.9; ctx.fillStyle = c['--accent-bright']; ctx.fillRect(wx - s2 / 2, wy + 6, s2, s2); }
      ctx.font = `600 10.5px ${c['--font-mono']}`;
      arrow(ctx, wx, wy + 12 + Math.sqrt(v.p) * 0.9, wx, wy + 40 + Math.sqrt(v.p) * 0.9, c['--c-pub'], `${v.mw + v.p} g`);
      // torque arc at the shoulder
      ctx.strokeStyle = c['--brand']; ctx.lineWidth = 3;
      const capSh = SERVOS[v.sSh][1];
      const sweep = Math.min(1.5, tSh / capSh) * Math.PI;
      ctx.beginPath(); ctx.arc(sx, sy, 24, a - sweep / 2, a + sweep / 2); ctx.stroke();
      ctx.fillStyle = c['--ink-2'];
      ctx.fillText(`τ ${n(tSh, 2)} kg·cm`, sx + 30, sy + 16);
      ctx.fillText(`${v.l1 + v.l2} mm`, (sx + wx) / 2 - 20, (sy + wy) / 2 - 14);
    }
    refresh();
  }

  // ------------------------------------------------------------ 6. drone thrust-to-weight
  function thrustView() {
    const t = app.t.calc.thrust;
    body.append(el('p', { class: 'lab-hint', text: t.hint }));
    if (app.machine.id !== 'px4-drone') note(app.t.calc.fromDrone);
    const v = vals('thrust', () => ({ dry: 1100, p: 0, s: 4, mah: 5000, thr: 1000, eff: 7, motors: 4 }));
    const GPM = 0.026;  // grams of LiPo per mAh per cell (5000 mAh 4S ≈ 520 g)
    const st = stats([['auw', t.auw], ['twr', t.twr], ['hover', t.hover], ['time', t.time], ['amp', t.current]]);
    const mH = meter(t.hoverLoad, 0.6, 0.85);
    const verdict = verdictEl();
    const cv = plot(body, 0.45, draw, ac.signal, t.canvas);
    const s = ac.signal;
    body.append(st.el, mH, verdict,
      slider(t.dry, 300, 4000, 50, v.dry, (x) => `${n(x)} g`, (x) => { v.dry = x; refresh(); }, s),
      slider(t.payload, 0, 1500, 50, v.p, (x) => `${n(x)} g`, (x) => { v.p = x; refresh(); }, s),
      seg(t.motors, [[4, '4'], [6, '6'], [8, '8']], v.motors, (x) => { v.motors = x; refresh(); }),
      slider(t.thrustPer, 300, 3000, 50, v.thr, (x) => `${n(x)} g`, (x) => { v.thr = x; refresh(); }, s),
      seg(t.cells, [[3, '3S'], [4, '4S'], [6, '6S']], v.s, (x) => { v.s = x; refresh(); }),
      slider(t.capacity, 1000, 12000, 100, v.mah, (x) => `${n(x)} mAh`, (x) => { v.mah = x; refresh(); }, s),
      slider(t.eff, 3, 12, 0.5, v.eff, (x) => `${n(x, 1)} g/W`, (x) => { v.eff = x; refresh(); }, s),
      el('p', { class: 'lab-hint', text: t.explain }),
      resetBtn('thrust'));

    const flight = (mah: number) => {
      const auw = v.dry + v.p + GPM * mah * v.s;
      const twr = (v.motors * v.thr) / auw;
      const P = auw / v.eff + 5;                  // + ~5 W of electronics
      const I = P / (v.s * 3.7);
      return { auw, twr, P, I, min: ((mah / 1000) * 0.8 / I) * 60 };
    };
    function refresh() {
      const f = flight(v.mah);
      const hov = Math.sqrt(1 / f.twr);              // thrust ∝ throttle²
      st.set('auw', n(f.auw), 'g');
      st.set('twr', n(f.twr, 2), ': 1');
      st.set('hover', n(Math.min(1, hov) * 100), '%');
      st.set('time', f.twr > 1 ? n(f.min, 1) : '—', t.min);
      st.set('amp', n(f.I, 1), 'A');
      mH.set(hov, `${n(Math.min(1, hov) * 100)} %`);
      if (f.twr < 1.3) setVerdict(verdict, 'bad', t.noFly);
      else if (f.twr < 2) setVerdict(verdict, 'warn', t.sluggish);
      else setVerdict(verdict, 'ok', f.twr > 4 ? t.sporty : t.ok);
      cv.redraw();
    }
    function draw(ctx: CanvasRenderingContext2D, w: number, h: number, c: Palette) {
      const L = 40, R = w - 14, T = 16, B = h - 30;
      const caps: number[] = [];
      for (let m = 1000; m <= 12000; m += 250) caps.push(m);
      const pts = caps.map((m) => ({ m, ...flight(m) }));
      const maxT = Math.max(5, ...pts.filter((p) => p.twr >= 1.3).map((p) => p.min)) * 1.15;
      const X = (m: number) => L + ((m - 1000) / 11000) * (R - L);
      const Y = (min: number) => B - (min / maxT) * (B - T);
      ctx.strokeStyle = c['--line']; ctx.lineWidth = 1;
      ctx.font = `600 10px ${c['--font-mono']}`; ctx.fillStyle = c['--ink-3'];
      for (let k = 0; k <= 4; k++) {
        const y = T + (k / 4) * (B - T);
        ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(R, y); ctx.stroke();
        ctx.fillText(n(maxT * (1 - k / 4)), 6, y + 3);
      }
      for (const m of [2000, 4000, 6000, 8000, 10000, 12000]) ctx.fillText(`${m / 1000}k`, X(m) - 8, h - 14);
      ctx.fillText('mAh', R - 24, h - 2);
      ctx.fillText(t.min, 6, T - 4);
      // feasible (TWR ≥ 1.3) solid, otherwise dashed
      let first = true;
      ctx.lineWidth = 2.5;
      for (const ok of [true, false]) {
        ctx.strokeStyle = ok ? c['--brand'] : c['--c-pub'];
        ctx.setLineDash(ok ? [] : [5, 5]);
        ctx.beginPath(); first = true;
        for (const p of pts) {
          if ((p.twr >= 1.3) !== ok) { first = true; continue; }
          const y = Y(Math.min(p.min, maxT));
          if (first) ctx.moveTo(X(p.m), y); else ctx.lineTo(X(p.m), y);
          first = false;
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
      const cur = flight(v.mah);
      ctx.fillStyle = c['--accent'];
      ctx.beginPath(); ctx.arc(X(v.mah), Y(Math.min(cur.min, maxT)), 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c['--ink-2'];
      ctx.font = `600 10.5px ${c['--font-sans']}`;
      ctx.fillText(t.curve, L + 6, T + 12);
    }
    refresh();
  }

  return {
    id: 'calculators',
    enter(a, panel) {
      app = a;
      const t = app.t.calc;
      panel.replaceChildren();
      panel.append(el('header', { class: 'lab-panel-head' }, el('h2', { text: t.title }), el('p', { text: t.intro })));
      body = el('div', { class: 'lab-sec lab-sensor' });
      panel.append(subTabs('calc', Object.entries(t.tabs) as [string, string][], show), body);
    },
    frame(dt) { animate?.(dt); },
    exit() { ac.abort(); },
  };
}
