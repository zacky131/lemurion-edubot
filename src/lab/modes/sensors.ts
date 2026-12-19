/**
 * Mode 5 — Sensors (Sensor). Four small simulators that show what a sensor really measures:
 * LiDAR (2D scan with draggable obstacles), ultrasonic (beam + echo timing), servo PWM (pulse width
 * → angle, drives the 3D arm), battery (discharge curve, runtime, the RTL Rover's A6 divider).
 */
import type { LabApp, LabMode } from '../app';
import type { MachineId } from '../types';
import { rayHit, type Arena, type Box, type Circle } from '../engine/arena';
import { sound } from '../sound';
import { el, plot, slider, subTabs } from './ui';

const DEG = Math.PI / 180;

// obstacles survive tab and machine switches
const world: { boxes: Box[]; circles: Circle[] } = { boxes: [], circles: [] };
function resetWorld() {
  world.boxes = [{ x: 1.25, y: 0.65, w: 0.5, h: 0.4 }, { x: -1.05, y: -0.85, w: 0.4, h: 0.7 }];
  world.circles = [{ x: 0.85, y: -1.0, r: 0.2 }, { x: -1.35, y: 0.95, r: 0.25 }];
}
resetWorld();
const ROOM = { hx: 2.5, hy: 2.0 };

const lidarOpts = { hz: 10, noise: true, rays: true, slow: false };
const sonarOpts = { tx: 0.8, ty: 0.05, ang: 0, temp: 30 };
const servoOpts = { pw: 1500, joint: 'shoulder' };
const battOpts: { pack: string; amps: number; soc: number; machine: MachineId | null } = { pack: '3s', amps: 1.2, soc: 80, machine: null };

interface Pack { name: string; s: number; p: number; ah: number; rCell: number; cut: number; maxA: number; ampsMax: number }
const PACKS: Record<string, Pack> = {
  '3s': { name: '3S 18650 · 2600 mAh', s: 3, p: 1, ah: 2.6, rCell: 0.045, cut: 3.0, maxA: 10, ampsMax: 6 },
  '2s': { name: '2S 18650 · 2600 mAh', s: 2, p: 1, ah: 2.6, rCell: 0.045, cut: 3.0, maxA: 10, ampsMax: 6 },
  '4s': { name: 'LiPo 4S · 5000 mAh · 50C', s: 4, p: 1, ah: 5, rCell: 0.004, cut: 3.3, maxA: 250, ampsMax: 80 },
  '7s': { name: 'Li-ion 7S5P · 24 V · 15 Ah', s: 7, p: 5, ah: 15, rCell: 0.03, cut: 3.0, maxA: 60, ampsMax: 40 },
};
const PACK_FOR: Record<MachineId, [string, number]> = {
  'rtl-rover': ['3s', 1.2], 'rover-arm': ['2s', 1.5], 'industrial-arm': ['3s', 1.2], 'robot-dog': ['7s', 8], 'px4-drone': ['4s', 18],
};
// open-circuit voltage of one Li-ion/LiPo cell vs state of charge (0..1)
const OCV: [number, number][] = [[0, 3.0], [0.05, 3.3], [0.1, 3.45], [0.2, 3.55], [0.3, 3.62], [0.4, 3.68], [0.5, 3.73],
  [0.6, 3.8], [0.7, 3.88], [0.8, 3.97], [0.9, 4.07], [1, 4.2]];
function ocv(soc: number) {
  const s = Math.max(0, Math.min(1, soc));
  for (let i = 1; i < OCV.length; i++) {
    if (s <= OCV[i][0]) { const [x0, y0] = OCV[i - 1], [x1, y1] = OCV[i]; return y0 + ((s - x0) / (x1 - x0)) * (y1 - y0); }
  }
  return 4.2;
}

const PART: Record<string, Partial<Record<MachineId, string>>> = {
  lidar: { 'rtl-rover': 'rtl.lidar', 'robot-dog': 'dog.lidar' },
  sonar: { 'rtl-rover': 'rtl.sonar', 'rover-arm': 'ra.sonar' },
  servo: { 'rover-arm': 'ra.servo-shoulder' },
  battery: { 'rtl-rover': 'rtl.battery', 'rover-arm': 'ra.battery', 'robot-dog': 'dog.battery', 'px4-drone': 'dr.battery' },
};

export function sensorsMode(): LabMode {
  let app: LabApp;
  let ac = new AbortController();
  let view = '';
  let animate: ((dt: number) => void) | null = null;
  let body: HTMLElement;

  function flash(kind: string) {
    const p = PART[kind]?.[app.machine.id];
    if (p) app.scene.highlight(p, 1600);
  }

  function show(id: string) {
    ac.abort();
    ac = new AbortController();
    animate = null;
    view = id;
    body.replaceChildren();
    if (id === 'lidar') lidarView();
    if (id === 'sonar') sonarView();
    if (id === 'servo') servoView();
    if (id === 'battery') batteryView();
    flash(id);
    sound.tick();
  }

  const check = (label: string, on: boolean, change: (v: boolean) => void) => {
    const cb = el('input', { type: 'checkbox', checked: on }) as HTMLInputElement;
    cb.addEventListener('change', () => change(cb.checked), { signal: ac.signal });
    return el('label', { class: 'lab-check' }, cb, ` ${label}`);
  };

  // ------------------------------------------------------------------ LiDAR
  function lidarView() {
    const t = app.t.sensors;
    const read = el('div', { class: 'lab-readout mono' });
    let sweep = 0, cloud: { a: number; d: number }[] = [];
    let drag: { o: Box | Circle; dx: number; dy: number } | null = null;

    const arena = (): Arena => ({
      half: ROOM.hx,
      boxes: [
        { x: 0, y: ROOM.hy, w: 2 * ROOM.hx, h: 0.04 }, { x: 0, y: -ROOM.hy, w: 2 * ROOM.hx, h: 0.04 },
        { x: ROOM.hx, y: 0, w: 0.04, h: 2 * ROOM.hy }, { x: -ROOM.hx, y: 0, w: 0.04, h: 2 * ROOM.hy },
        ...world.boxes,
      ],
      circles: world.circles,
    });
    const scale = (w: number) => w / (2 * ROOM.hx + 0.3);
    const toPx = (w: number, h: number, x: number, y: number) => [w / 2 + x * scale(w), h / 2 - y * scale(w)] as const;
    const toWorld = (w: number, h: number, px: number, py: number) => [(px - w / 2) / scale(w), (h / 2 - py) / scale(w)] as const;

    function scan(n: number) {
      const a = arena(), out: { a: number; d: number }[] = [];
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2;
        let d = rayHit(a, 0, 0, Math.cos(ang), Math.sin(ang), 12);
        if (lidarOpts.noise) d += (Math.random() - 0.5) * 0.04;
        out.push({ a: ang, d });
      }
      return out;
    }

    body.append(el('p', { class: 'lab-hint', text: t.lidar.hint }));
    const p = plot(body, 0.8, (ctx, w, h, c) => {
      const n = Math.round(4500 / lidarOpts.hz);
      const pts = lidarOpts.slow ? cloud : scan(n);
      const [ox, oy] = toPx(w, h, 0, 0), s = scale(w);
      // room grid (0.5 m)
      ctx.strokeStyle = c['--line']; ctx.lineWidth = 1;
      for (let gx = -ROOM.hx; gx <= ROOM.hx + 1e-6; gx += 0.5) { const [x] = toPx(w, h, gx, 0); ctx.beginPath(); ctx.moveTo(x, toPx(w, h, 0, ROOM.hy)[1]); ctx.lineTo(x, toPx(w, h, 0, -ROOM.hy)[1]); ctx.stroke(); }
      for (let gy = -ROOM.hy; gy <= ROOM.hy + 1e-6; gy += 0.5) { const [, y] = toPx(w, h, 0, gy); ctx.beginPath(); ctx.moveTo(toPx(w, h, -ROOM.hx, 0)[0], y); ctx.lineTo(toPx(w, h, ROOM.hx, 0)[0], y); ctx.stroke(); }
      ctx.strokeStyle = c['--ink-3']; ctx.lineWidth = 2;
      const [rx0, ry0] = toPx(w, h, -ROOM.hx, ROOM.hy);
      ctx.strokeRect(rx0, ry0, 2 * ROOM.hx * s, 2 * ROOM.hy * s);
      // obstacles
      ctx.fillStyle = c['--accent-bright'];
      for (const b of world.boxes) { const [x, y] = toPx(w, h, b.x - b.w / 2, b.y + b.h / 2); ctx.fillRect(x, y, b.w * s, b.h * s); }
      ctx.fillStyle = c['--c-msg'];
      for (const ci of world.circles) { const [x, y] = toPx(w, h, ci.x, ci.y); ctx.beginPath(); ctx.arc(x, y, ci.r * s, 0, Math.PI * 2); ctx.fill(); }
      // rays + points
      if (lidarOpts.rays) {
        ctx.strokeStyle = c['--c-pub']; ctx.globalAlpha = 0.12; ctx.lineWidth = 1; ctx.beginPath();
        for (const q of pts) { ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(q.a) * q.d * s, oy - Math.sin(q.a) * q.d * s); }
        ctx.stroke(); ctx.globalAlpha = 1;
      }
      ctx.fillStyle = c['--c-pub'];
      for (const q of pts) ctx.fillRect(ox + Math.cos(q.a) * q.d * s - 1.5, oy - Math.sin(q.a) * q.d * s - 1.5, 3, 3);
      if (lidarOpts.slow) {
        ctx.strokeStyle = c['--c-pub']; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(sweep) * 3 * s, oy - Math.sin(sweep) * 3 * s); ctx.stroke();
      }
      // robot (x forward = right on screen, like RViz top view)
      ctx.fillStyle = c['--brand']; ctx.beginPath(); ctx.arc(ox, oy, 0.125 * s, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = c['--card']; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + 0.12 * s, oy); ctx.stroke();
      ctx.fillStyle = c['--ink-3']; ctx.font = `11px ${c['--font-mono']}`;
      ctx.fillText('x', ox + 0.16 * s, oy + 4); ctx.fillText('0.5 m', rx0 + 4, ry0 + 0.5 * s - 4);

      // readout from a full scan (what /scan would publish)
      const full = lidarOpts.slow ? scan(n) : pts;
      let near = full[0];
      for (const q of full) if (q.d < near.d) near = q;
      const front = full[0].d;
      const ang = near.a > Math.PI ? near.a - 2 * Math.PI : near.a;
      read.innerHTML = `<b>/scan</b> ${t.lidar.points} ${n} · angle_increment ${(360 / n).toFixed(2)}° · ${lidarOpts.hz} Hz<br>`
        + `ranges[0] (${t.lidar.front}) ${front.toFixed(2)} m · ${t.lidar.nearest} ${near.d.toFixed(2)} m @ ${Math.round(ang / DEG)}°`;
    }, ac.signal, t.lidar.canvas);
    p.cv.classList.add('is-drag');

    const hitTest = (wx: number, wy: number) => {
      for (const ci of world.circles) if ((wx - ci.x) ** 2 + (wy - ci.y) ** 2 <= ci.r ** 2) return ci;
      for (const b of world.boxes) if (Math.abs(wx - b.x) <= b.w / 2 && Math.abs(wy - b.y) <= b.h / 2) return b;
      return null;
    };
    p.cv.addEventListener('pointerdown', (e) => {
      const q = p.at(e), [wx, wy] = toWorld(p.w, p.h, q.x, q.y), o = hitTest(wx, wy);
      if (!o) return;
      drag = { o, dx: wx - o.x, dy: wy - o.y };
      p.cv.setPointerCapture(e.pointerId);
      e.preventDefault();
    }, { signal: ac.signal });
    p.cv.addEventListener('pointermove', (e) => {
      const q = p.at(e), [wx, wy] = toWorld(p.w, p.h, q.x, q.y);
      if (!drag) { p.cv.style.cursor = hitTest(wx, wy) ? 'grab' : ''; return; }
      const o = drag.o, half = 'r' in o ? { x: o.r, y: o.r } : { x: o.w / 2, y: o.h / 2 };
      let nx = Math.max(-ROOM.hx + half.x, Math.min(ROOM.hx - half.x, wx - drag.dx));
      let ny = Math.max(-ROOM.hy + half.y, Math.min(ROOM.hy - half.y, wy - drag.dy));
      // keep clear of the robot itself
      const gap = Math.hypot(nx, ny), minGap = 0.2 + Math.max(half.x, half.y);
      if (gap < minGap) { const k = minGap / (gap || 1); nx *= k; ny *= k; }
      o.x = nx; o.y = ny;
      p.redraw();
    }, { signal: ac.signal });
    const end = () => { if (drag) { drag = null; sound.tick(); } };
    p.cv.addEventListener('pointerup', end, { signal: ac.signal });
    p.cv.addEventListener('pointercancel', end, { signal: ac.signal });

    const reset = el('button', { type: 'button', class: 'lab-btn', text: t.lidar.reset });
    reset.addEventListener('click', () => { resetWorld(); p.redraw(); }, { signal: ac.signal });
    body.append(
      read,
      el('div', { class: 'lab-controls' },
        slider(t.lidar.hz, 5, 12, 1, lidarOpts.hz, (v) => `${v} Hz → ${Math.round(4500 / v)} ${t.lidar.pts}`, (v) => { lidarOpts.hz = v; cloud = []; p.redraw(); }, ac.signal),
        el('div', { class: 'lab-topics' },
          check(t.lidar.noise, lidarOpts.noise, (v) => { lidarOpts.noise = v; p.redraw(); }),
          check(t.lidar.rays, lidarOpts.rays, (v) => { lidarOpts.rays = v; p.redraw(); }),
          check(t.lidar.slow, lidarOpts.slow, (v) => { lidarOpts.slow = v; cloud = []; sweep = 0; p.redraw(); })),
        el('div', { class: 'lab-presets' }, reset)),
      el('p', { class: 'lab-hint', text: t.lidar.explain }),
    );
    let acc = 0;
    animate = (dt) => {
      if (lidarOpts.slow) {
        // slow motion: one turn every 2 s, points appear as the beam passes
        const n = Math.round(4500 / lidarOpts.hz), before = sweep;
        sweep += dt * Math.PI;
        const a = arena();
        for (let i = Math.ceil((before / (2 * Math.PI)) * n); i < (sweep / (2 * Math.PI)) * n; i++) {
          const ang = ((i % n) / n) * Math.PI * 2;
          let d = rayHit(a, 0, 0, Math.cos(ang), Math.sin(ang), 12);
          if (lidarOpts.noise) d += (Math.random() - 0.5) * 0.04;
          cloud = cloud.filter((q) => Math.abs(q.a - ang) > 1e-6);
          cloud.push({ a: ang, d });
        }
        if (sweep >= 2 * Math.PI) sweep -= 2 * Math.PI;
        p.redraw();
      } else if (lidarOpts.noise && (acc += dt) > 1 / lidarOpts.hz) { acc = 0; p.redraw(); }
    };
  }

  // ------------------------------------------------------------------ Ultrasonic
  function sonarView() {
    const t = app.t.sensors.sonar;
    const read = el('div', { class: 'lab-readout mono' });
    const XMAX = 2.6, BEAM = 15 * DEG, PLATE = 0.32;
    let drag = false;

    function echo() {
      const c = 331.3 + 0.606 * sonarOpts.temp;
      const a = sonarOpts.ang * DEG, nx = Math.cos(a), ny = Math.sin(a);   // plate normal (facing the sensor at 0°)
      // foot of the perpendicular from the sensor (origin) onto the plate line
      const s = sonarOpts.tx * nx + sonarOpts.ty * ny;
      const fx = s * nx, fy = s * ny;
      const along = (fx - sonarOpts.tx) * -ny + (fy - sonarOpts.ty) * nx;
      const off = Math.abs(Math.atan2(fy, fx));
      const ok = s > 0.02 && Math.abs(along) <= PLATE / 2 && off <= BEAM && s <= 4;
      const tof = (2 * s) / c;  // seconds
      return { ok, c, s, fx, fy, tof };
    }

    const top = plot(body, 0.5, (ctx, w, h, c) => {
      const sc = (w - 30) / XMAX, ox = 18, oy = h / 2;
      const X = (x: number) => ox + x * sc, Y = (y: number) => oy - y * sc;
      const e = echo();
      // grid
      ctx.strokeStyle = c['--line']; ctx.lineWidth = 1; ctx.fillStyle = c['--ink-3']; ctx.font = `10px ${c['--font-mono']}`;
      for (let x = 0; x <= XMAX + 1e-6; x += 0.5) { ctx.beginPath(); ctx.moveTo(X(x), 0); ctx.lineTo(X(x), h); ctx.stroke(); if (x < XMAX - 0.2) ctx.fillText(`${x} m`, X(x) + 3, h - 4); }
      // beam: ±15° wide lobe, ±7.5° effective
      for (const [ang, alpha] of [[BEAM, 0.08], [7.5 * DEG, 0.12]] as const) {
        ctx.fillStyle = c['--c-sub']; ctx.globalAlpha = alpha; ctx.beginPath(); ctx.moveTo(X(0), Y(0));
        ctx.arc(X(0), Y(0), XMAX * sc, -ang, ang); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // plate
      const a = sonarOpts.ang * DEG, dx = -Math.sin(a) * PLATE / 2, dy = Math.cos(a) * PLATE / 2;
      ctx.strokeStyle = c['--accent-bright']; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(X(sonarOpts.tx - dx), Y(sonarOpts.ty - dy)); ctx.lineTo(X(sonarOpts.tx + dx), Y(sonarOpts.ty + dy)); ctx.stroke();
      ctx.lineCap = 'butt';
      // echo path
      if (e.ok) {
        ctx.strokeStyle = c['--c-pub']; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(e.fx), Y(e.fy)); ctx.stroke(); ctx.setLineDash([]);
      } else {
        ctx.fillStyle = c['--c-pub']; ctx.font = `600 12px ${c['--font-sans']}`;
        ctx.fillText(t.noEcho, X(0.15), 18);
      }
      // sensor (two "eyes")
      ctx.fillStyle = c['--c-sub'];
      ctx.fillRect(2, oy - 16, 12, 32);
      ctx.fillStyle = c['--card'];
      ctx.beginPath(); ctx.arc(8, oy - 8, 4, 0, 7); ctx.arc(8, oy + 8, 4, 0, 7); ctx.fill();
    }, ac.signal, t.canvas);
    top.cv.classList.add('is-drag');

    const scope = plot(body, 0.28, (ctx, w, h, c) => {
      const e = echo(), TMAX = 16e-3, L = 34, Wd = w - L - 6;
      const T = (s: number) => L + (s / TMAX) * Wd;
      ctx.fillStyle = c['--screen']; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
      for (let ms = 0; ms <= 16; ms += 2) { ctx.beginPath(); ctx.moveTo(T(ms / 1000), 4); ctx.lineTo(T(ms / 1000), h - 14); ctx.stroke(); }
      ctx.font = `10px ${c['--font-mono']}`; ctx.fillStyle = c['--screen-ink'];
      ctx.fillText('TRIG', 4, h * 0.3 + 3); ctx.fillText('ECHO', 4, h * 0.72 + 3);
      for (let ms = 0; ms <= 16; ms += 4) ctx.fillText(`${ms} ms`, T(ms / 1000) + 2, h - 3);
      const trace = (y: number, hi: number, pulses: [number, number][], col: string) => {
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L, y);
        for (const [a, b] of pulses) { ctx.lineTo(T(a), y); ctx.lineTo(T(a), y - hi); ctx.lineTo(Math.max(T(b), T(a) + 2), y - hi); ctx.lineTo(Math.max(T(b), T(a) + 2), y); }
        ctx.lineTo(w - 6, y); ctx.stroke();
      };
      trace(h * 0.3 + 6, 14, [[0, 10e-6]], '#e0a030');
      const t0 = 0.46e-3; // ECHO rises after the 8-cycle 40 kHz burst has left
      if (e.ok) trace(h * 0.72 + 6, 14, [[t0, t0 + e.tof]], '#3fc2b3');
      else { trace(h * 0.72 + 6, 14, [[t0, TMAX * 1.2]], '#f17c66'); ctx.fillStyle = '#f17c66'; ctx.fillText(t.timeout, T(0.008), h * 0.72 - 12); }
    }, ac.signal, t.scope);

    function refresh() {
      const e = echo(), us = e.tof * 1e6;
      read.innerHTML = e.ok
        ? `<b>ECHO</b> ${us.toFixed(0)} µs · c = ${e.c.toFixed(1)} m/s (${sonarOpts.temp} °C)<br>`
          + `${t.dist} = ${us.toFixed(0)} µs × ${e.c.toFixed(1)} ÷ 2 = <b>${(e.s * 100).toFixed(1)} cm</b><br>`
          + `${t.assume343} ${((us * 1e-6 * 343) / 2 * 100).toFixed(1)} cm`
        : `<b>ECHO</b> ${t.noEchoLong}`;
      top.redraw(); scope.redraw();
    }

    const toWorld = (px: number, py: number) => { const sc = (top.w - 30) / XMAX; return [(px - 18) / sc, (top.h / 2 - py) / sc] as const; };
    top.cv.addEventListener('pointerdown', (e) => { drag = true; top.cv.setPointerCapture(e.pointerId); move(e); e.preventDefault(); }, { signal: ac.signal });
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const q = top.at(e), [x, y] = toWorld(q.x, q.y);
      sonarOpts.tx = Math.max(0.05, Math.min(XMAX - 0.1, x));
      sonarOpts.ty = Math.max(-0.6, Math.min(0.6, y));
      refresh();
    };
    top.cv.addEventListener('pointermove', move, { signal: ac.signal });
    top.cv.addEventListener('pointerup', () => { drag = false; }, { signal: ac.signal });

    body.append(
      el('p', { class: 'lab-hint', text: t.hint }), read,
      el('div', { class: 'lab-controls' },
        slider(t.angle, -60, 60, 1, sonarOpts.ang, (v) => `${v}°`, (v) => { sonarOpts.ang = v; refresh(); }, ac.signal),
        slider(t.temp, 0, 45, 1, sonarOpts.temp, (v) => `${v} °C`, (v) => { sonarOpts.temp = v; refresh(); }, ac.signal)),
      el('pre', { class: 'lab-code mono', text: 'digitalWrite(TRIG, HIGH); delayMicroseconds(10); digitalWrite(TRIG, LOW);\nlong us = pulseIn(ECHO, HIGH, 30000);   // 0 = timeout\nfloat cm = us * 0.0343 / 2;' }),
      el('p', { class: 'lab-hint', text: t.explain }),
    );
    // canvases were appended before the text above; move them under the hint
    body.insertBefore(top.cv, read.nextSibling);
    body.insertBefore(scope.cv, top.cv.nextSibling);
    refresh();
  }

  // ------------------------------------------------------------------ Servo PWM
  function servoView() {
    const t = app.t.sensors.servo;
    const isArm = app.machine.id === 'rover-arm';
    const read = el('div', { class: 'lab-readout mono' });
    const warn = el('p', { class: 'lab-crash', hidden: true, text: t.limit });
    const angle = () => ((servoOpts.pw - 500) / 2000) * 180;

    const p = plot(body, 0.42, (ctx, w, h, c) => {
      const L = 30, Wd = w * 0.6, TMAX = 40, hi = h * 0.28, lo = h * 0.72;
      const T = (ms: number) => L + (ms / TMAX) * Wd;
      ctx.strokeStyle = c['--line']; ctx.lineWidth = 1;
      for (let ms = 0; ms <= TMAX; ms += 5) { ctx.beginPath(); ctx.moveTo(T(ms), hi - 10); ctx.lineTo(T(ms), lo + 4); ctx.stroke(); }
      ctx.strokeStyle = c['--brand']; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(T(0), lo);
      for (const start of [0, 20]) {
        const end = start + servoOpts.pw / 1000;
        ctx.lineTo(T(start), lo); ctx.lineTo(T(start), hi); ctx.lineTo(T(end), hi); ctx.lineTo(T(end), lo);
      }
      ctx.lineTo(T(TMAX), lo); ctx.stroke();
      ctx.fillStyle = c['--ink-2']; ctx.font = `11px ${c['--font-mono']}`;
      ctx.fillText(`${servoOpts.pw} µs`, T(0) + 2, hi - 14);
      ctx.fillText('20 ms = 50 Hz', T(20) - 40, lo + 18);
      ctx.fillText('5 V', 2, hi + 4); ctx.fillText('0 V', 2, lo + 4);
      // servo + horn
      const cx = w * 0.82, cy = h * 0.62, R = Math.min(w * 0.095, h * 0.34);
      ctx.strokeStyle = c['--line-strong']; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.15, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = c['--ink-3'];
      for (const deg of [0, 90, 180]) {
        const a = Math.PI - deg * DEG;
        ctx.fillText(`${deg}°`, cx + Math.cos(a) * R * 1.32 - 10, cy - Math.sin(a) * R * 1.32 + 4);
      }
      ctx.fillStyle = c['--c-sub']; ctx.fillRect(cx - R * 0.55, cy - R * 0.2, R * 1.1, R * 0.7);
      const a = Math.PI - angle() * DEG;
      ctx.strokeStyle = c['--card']; ctx.lineWidth = R * 0.22; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy - Math.sin(a) * R); ctx.stroke();
      ctx.strokeStyle = c['--ink']; ctx.lineWidth = R * 0.14;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy - Math.sin(a) * R); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = c['--accent-bright']; ctx.beginPath(); ctx.arc(cx, cy, R * 0.12, 0, 7); ctx.fill();
    }, ac.signal, t.canvas);

    function apply() {
      const deg = Math.round(angle());
      read.innerHTML = `${t.angleOut} <b>${deg}°</b> · duty ${(servoOpts.pw / 200).toFixed(1)} %<br>`
        + `servo.writeMicroseconds(${servoOpts.pw});  ≈  servo.write(${deg});`;
      warn.hidden = servoOpts.pw >= 600 && servoOpts.pw <= 2400;
      if (isArm) app.state[servoOpts.joint] = deg;
      p.redraw();
    }

    const pw = slider(t.pulse, 500, 2500, 10, servoOpts.pw, (v) => `${v} µs`, (v) => { servoOpts.pw = v; apply(); }, ac.signal);
    const presets = el('div', { class: 'lab-presets' }, ...([[1000, '1,0 ms'], [1500, '1,5 ms'], [2000, '2,0 ms']] as const).map(([v, lbl]) => {
      const b = el('button', { type: 'button', class: 'lab-btn', text: lbl });
      b.addEventListener('click', () => { servoOpts.pw = v; pw.set(v); apply(); }, { signal: ac.signal });
      return b;
    }));
    const extra: Node[] = [];
    if (isArm) {
      const seg = el('div', { class: 'lab-seg', role: 'group', 'aria-label': t.joint });
      const names = ['base', 'shoulder', 'elbow', 'wrist'];
      const btns = names.map((k) => {
        const b = el('button', { type: 'button', text: (app.t.controls as Record<string, string>)[k] }) as HTMLButtonElement;
        b.addEventListener('click', () => {
          servoOpts.joint = k;
          btns.forEach((x, i) => x.setAttribute('aria-pressed', String(names[i] === k)));
          servoOpts.pw = Math.round((500 + (Number(app.state[k] ?? 90) / 180) * 2000) / 10) * 10;
          pw.set(servoOpts.pw);
          apply();
        }, { signal: ac.signal });
        return b;
      });
      btns.forEach((x, i) => x.setAttribute('aria-pressed', String(names[i] === servoOpts.joint)));
      seg.append(...btns);
      extra.push(el('div', { class: 'lab-field' }, el('span', { class: 'lab-field-label', text: t.joint }), seg));
    } else {
      const go = el('button', { type: 'button', class: 'lab-btn', text: t.tryArm });
      go.addEventListener('click', () => app.setMachine('rover-arm'), { signal: ac.signal });
      extra.push(el('p', { class: 'lab-hint', text: t.notArm }), go);
    }
    body.append(el('p', { class: 'lab-hint', text: t.hint }));
    body.append(p.cv);
    body.append(read, warn, el('div', { class: 'lab-controls' }, pw, presets, ...extra), el('p', { class: 'lab-hint', text: t.explain }));
    apply();
  }

  // ------------------------------------------------------------------ Battery
  function batteryView() {
    const t = app.t.sensors.battery;
    if (battOpts.machine !== app.machine.id) {
      battOpts.machine = app.machine.id;
      [battOpts.pack, battOpts.amps] = PACK_FOR[app.machine.id];
    }
    const read = el('div', { class: 'lab-readout mono' });
    const warn = el('p', { class: 'lab-crash', hidden: true });

    function model() {
      const pk = PACKS[battOpts.pack], I = battOpts.amps, drop = (I / pk.p) * pk.rCell;
      const hours = pk.ah / I;
      let socEnd = 0;
      for (let s = 1; s >= 0; s -= 0.002) { if (ocv(s) - drop < pk.cut) { socEnd = s; break; } }
      const runtime = (1 - socEnd) * hours * 60;
      return { pk, I, drop, hours, socEnd, runtime };
    }

    const p = plot(body, 0.55, (ctx, w, h, c) => {
      const m = model(), { pk } = m;
      const L = 40, B = 22, Wd = w - L - 10, Hd = h - B - 10;
      const vMin = pk.s * 2.8, vMax = pk.s * 4.25, tMax = m.hours * 60;
      const X = (min: number) => L + (min / tMax) * Wd, Y = (v: number) => 10 + (1 - (v - vMin) / (vMax - vMin)) * Hd;
      ctx.strokeStyle = c['--line']; ctx.lineWidth = 1; ctx.fillStyle = c['--ink-3']; ctx.font = `10px ${c['--font-mono']}`;
      for (let i = 0; i <= 4; i++) {
        const v = vMin + ((vMax - vMin) * i) / 4;
        ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(L + Wd, Y(v)); ctx.stroke(); ctx.fillText(`${v.toFixed(1)}V`, 2, Y(v) + 3);
        const mm = (tMax * i) / 4;
        ctx.fillText(`${mm.toFixed(0)} min`, X(mm) - (i === 4 ? 40 : 0), h - 6);
      }
      // cut-off
      ctx.strokeStyle = c['--c-pub']; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(L, Y(pk.cut * pk.s)); ctx.lineTo(L + Wd, Y(pk.cut * pk.s)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = c['--c-pub']; ctx.fillText(`${t.cutoff} ${(pk.cut * pk.s).toFixed(1)} V`, L + 4, Y(pk.cut * pk.s) - 4);
      // OCV (no load) and loaded curves
      const curve = (load: boolean, col: string, wd: number, dash: number[]) => {
        ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.setLineDash(dash); ctx.beginPath();
        for (let s = 1, first = true; s >= 0; s -= 0.01) {
          const v = (ocv(s) - (load ? m.drop : 0)) * pk.s;
          const x = X((1 - s) * tMax), y = Y(Math.max(vMin, v));
          if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
        }
        ctx.stroke(); ctx.setLineDash([]);
      };
      curve(false, c['--ink-3'], 1.5, [3, 3]);
      curve(true, c['--brand'], 2.5, []);
      // usable region end
      ctx.fillStyle = c['--c-pub']; ctx.globalAlpha = 0.08; ctx.fillRect(X(m.runtime), 10, L + Wd - X(m.runtime), Hd); ctx.globalAlpha = 1;
      // cursor
      const s = battOpts.soc / 100, x = X((1 - s) * tMax), v = (ocv(s) - m.drop) * pk.s;
      ctx.strokeStyle = c['--accent']; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, 10); ctx.lineTo(x, 10 + Hd); ctx.stroke();
      ctx.fillStyle = c['--accent']; ctx.beginPath(); ctx.arc(x, Y(Math.max(vMin, v)), 4.5, 0, 7); ctx.fill();
    }, ac.signal, t.canvas);

    function refresh() {
      const m = model(), { pk, I } = m;
      const s = battOpts.soc / 100, vCell = ocv(s) - m.drop, vPack = vCell * pk.s;
      const cRate = I / pk.ah;
      let html = `${pk.name} · ${t.nominal} ${(3.7 * pk.s).toFixed(1)} V · ${(3.7 * pk.s * pk.ah).toFixed(0)} Wh<br>`
        + `${t.load} ${I.toFixed(1)} A = ${cRate.toFixed(2)} C · ${t.power} ${(vPack * I).toFixed(0)} W<br>`
        + `<b>${t.runtime} ≈ ${m.runtime.toFixed(0)} min</b> (${t.until} ${pk.cut.toFixed(1)} V/${t.cell})<br>`
        + `${t.at} ${battOpts.soc}%: ${vPack.toFixed(2)} V (${vCell.toFixed(2)} V/${t.cell}, ${t.sag} ${(m.drop * 1000).toFixed(0)} mV)`;
      if (battOpts.pack === '3s' && app.machine.id === 'rtl-rover') {
        const a6 = (vPack * 3.3) / 13.3;
        html += `<br><b>A6</b> ${t.divider}: ${a6.toFixed(2)} V → analogRead = ${Math.round((a6 / 5) * 1023)}`;
      }
      read.innerHTML = html;
      const tooMuch = I > pk.maxA;
      warn.hidden = !(tooMuch || vCell < pk.cut);
      warn.textContent = tooMuch ? t.overCurrent : t.belowCut;
      p.redraw();
    }

    const packSel = el('select', { class: 'lab-select', 'aria-label': t.pack }) as HTMLSelectElement;
    for (const [k, pk] of Object.entries(PACKS)) packSel.append(el('option', { value: k, text: pk.name }));
    packSel.value = battOpts.pack;
    let amps = slider(t.load, 0.2, PACKS[battOpts.pack].ampsMax, 0.1, battOpts.amps, (v) => `${v.toFixed(1)} A`, (v) => { battOpts.amps = v; refresh(); }, ac.signal);
    const ampsHost = el('div', {}, amps);
    packSel.addEventListener('change', () => {
      battOpts.pack = packSel.value;
      const pk = PACKS[battOpts.pack];
      battOpts.amps = Math.min(battOpts.amps, pk.ampsMax);
      amps = slider(t.load, 0.2, pk.ampsMax, 0.1, battOpts.amps, (v) => `${v.toFixed(1)} A`, (v) => { battOpts.amps = v; refresh(); }, ac.signal);
      ampsHost.replaceChildren(amps);
      refresh();
    }, { signal: ac.signal });

    body.append(el('p', { class: 'lab-hint', text: app.machine.id === 'industrial-arm' ? t.mains : t.hint }));
    body.append(p.cv);
    body.append(read, warn, el('div', { class: 'lab-controls' },
      el('div', { class: 'lab-field' }, el('span', { class: 'lab-field-label', text: t.pack }), packSel),
      ampsHost,
      slider(t.soc, 0, 100, 1, battOpts.soc, (v) => `${v} %`, (v) => { battOpts.soc = v; refresh(); }, ac.signal)),
      el('p', { class: 'lab-hint', text: t.explain }));
    refresh();
  }

  return {
    id: 'sensors',
    enter(a, panel) {
      app = a;
      const t = app.t.sensors;
      panel.replaceChildren();
      panel.append(el('header', { class: 'lab-panel-head' }, el('h2', { text: t.title }), el('p', { text: t.intro })));
      body = el('div', { class: 'lab-sec lab-sensor' });
      panel.append(subTabs('sensors', [['lidar', t.tabs.lidar], ['sonar', t.tabs.sonar], ['servo', t.tabs.servo], ['battery', t.tabs.battery]], show), body);
    },
    frame(dt) { if (view && animate) animate(dt); },
    exit() { ac.abort(); },
  };
}

