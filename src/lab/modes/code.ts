/**
 * Mode 4 — Code It (Kode). Write a short Python-style program and watch the 3D robot run it.
 * The program goes through engine/interp.ts (no eval); every command that takes time becomes an
 * "action" that this mode plays out frame by frame. Wheeled robots, the dog and the drone run in
 * the Explore arena; arms run on the spot.
 */
import type { LabApp, LabMode } from '../app';
import type { MachineId, State } from '../types';
import { collides, defaultArena, rayHit, type Arena } from '../engine/arena';
import { addArenaMeshes, disposeProps, makeTrail } from '../engine/arenaScene';
import { parse, run, ScriptError, type Host, type HostResult, type Value, type Yielded } from '../engine/interp';
import { sound } from '../sound';
import { el, section, tr, type Pair } from './ui';

const DEG = Math.PI / 180;
const codeStore = new Map<MachineId, string>();   // keeps edits while switching machines

type Act =
  | { k: 'drive'; dist: number; done: number }
  | { k: 'spin'; ang: number; done: number }
  | { k: 'wait'; t: number }
  | { k: 'joints'; set: State; t: number }
  | { k: 'walk'; dist: number; sx: number; sy: number }
  | { k: 'dogturn'; ang: number; done: number; th: number }
  | { k: 'alt'; to: number }
  | { k: 'land' }
  | { k: 'fly'; dist: number; axis: 'pitch' | 'roll'; sx: number; sy: number }
  | { k: 'yaw'; ang: number; th: number };

interface Fn { ar: [number, number]; sig: string; doc: Pair; run(a: Value[], line: number): HostResult }

class CodeError extends Error { constructor(public key: 'crash' | 'notFlying' | 'badName', public detail = '') { super(key); } }

const n = (v: Value) => (typeof v === 'number' ? v : Number(v));
const val = (v: Value): HostResult => ({ value: v });
const act = (a: Act): HostResult => ({ action: a });

export function codeMode(): LabMode {
  let app: LabApp;
  const ac = new AbortController();
  let arena: Arena | null = null;
  let trail: ReturnType<typeof makeTrail> | null = null;
  let gen: Generator<Yielded, void, void> | null = null;
  let cur: { act: Act; started: boolean; line: number } | null = null;
  let fns: Record<string, Fn> = {};
  const ui: Record<string, HTMLElement> = {};
  let ta: HTMLTextAreaElement;
  let tick = 0;

  // ---------------------------------------------------------------- host functions per machine
  const P = () => app.pose;
  const alt = () => app.machine.focusHeight?.() ?? 0;
  const ahead = (deg: number, fromFront: number) =>
    arena ? Math.max(0, rayHit(arena, P().x, P().y, Math.cos(P().th + deg * DEG), Math.sin(P().th + deg * DEG), 4) - fromFront) : 4;
  const r2 = (v: number) => Math.round(v * 100) / 100;

  function presets(key = 'pose') {
    for (const c of app.machine.controls) if (c.type === 'presets' && c.key === key) return c.options;
    return {};
  }

  function jointsAct(set: State, speed: number): Act {
    let maxD = 0;
    for (const [k, v] of Object.entries(set)) {
      if (typeof v === 'number') maxD = Math.max(maxD, Math.abs(v - Number(app.state[k] ?? v)));
    }
    return { k: 'joints', set, t: maxD / speed + 0.15 };
  }

  function clampJoint(key: string, v: number) {
    for (const c of app.machine.controls) if (c.type === 'slider' && c.key === key) return Math.max(c.min, Math.min(c.max, v));
    return v;
  }

  function buildFns(id: MachineId): Record<string, Fn> {
    const f: Record<string, Fn> = {
      wait: { ar: [1, 1], sig: 'wait(s)', doc: ['Tunggu s detik.', 'Wait s seconds.'], run: (a) => act({ k: 'wait', t: Math.max(0, n(a[0])) }) },
    };
    const pose2d: Record<string, Fn> = {
      x: { ar: [0, 0], sig: 'x()', doc: ['Posisi x (m) dari /odom.', 'x position (m) from /odom.'], run: () => val(r2(P().x)) },
      y: { ar: [0, 0], sig: 'y()', doc: ['Posisi y (m) dari /odom.', 'y position (m) from /odom.'], run: () => val(r2(P().y)) },
      heading: { ar: [0, 0], sig: 'heading()', doc: ['Arah hadap (°), + = kiri.', 'Heading (°), + = left.'], run: () => val(Math.round((((P().th / DEG) % 360) + 540) % 360 - 180)) },
    };
    if (id === 'rtl-rover' || id === 'rover-arm') {
      const lidar = id === 'rtl-rover';
      Object.assign(f, {
        forward: { ar: [1, 1], sig: 'forward(m)', doc: ['Maju sejauh m meter.', 'Drive forward m metres.'], run: (a) => act({ k: 'drive', dist: n(a[0]), done: 0 }) },
        backward: { ar: [1, 1], sig: 'backward(m)', doc: ['Mundur sejauh m meter.', 'Reverse m metres.'], run: (a) => act({ k: 'drive', dist: -n(a[0]), done: 0 }) },
        turn: { ar: [1, 1], sig: 'turn(deg)', doc: ['Putar di tempat; + = kiri, − = kanan.', 'Turn on the spot; + = left, − = right.'], run: (a) => act({ k: 'spin', ang: n(a[0]) * DEG, done: 0 }) },
        stop: { ar: [0, 0], sig: 'stop()', doc: ['Hentikan motor.', 'Stop the motors.'], run: () => { app.motion.v = app.motion.w = 0; return act({ k: 'wait', t: 0 }); } },
        distance: { ar: [0, 0], sig: 'distance()', doc: lidar ? ['Jarak (m) dari depan robot ke rintangan, dari /scan.', 'Distance (m) from the robot front to the nearest obstacle, from /scan.'] : ['Jarak (m) dari sonar /range ke rintangan di depan.', 'Distance (m) from the /range sonar to the obstacle ahead.'], run: () => val(r2(ahead(0, app.machine.drive!.radius))) },
        ...pose2d,
      } satisfies Record<string, Fn>);
      if (lidar) f.scan = { ar: [1, 1], sig: 'scan(deg)', doc: ['Jarak LiDAR (m) ke arah deg; 0 = depan, 90 = kiri.', 'LiDAR range (m) towards deg; 0 = front, 90 = left.'], run: (a) => val(r2(ahead(n(a[0]), 0))) };
    }
    if (id === 'rover-arm') {
      const names = ['base', 'shoulder', 'elbow', 'wrist'];
      Object.assign(f, {
        servo: { ar: [2, 2], sig: 'servo("shoulder", deg)', doc: ['Gerakkan servo "base", "shoulder", "elbow", atau "wrist" ke 0–180°.', 'Move servo "base", "shoulder", "elbow" or "wrist" to 0–180°.'], run: (a) => {
          const k = String(a[0]);
          if (!names.includes(k)) throw new CodeError('badName', `${k} → ${names.join(', ')}`);
          return act(jointsAct({ [k]: Math.max(0, Math.min(180, n(a[1]))) }, 120));
        } },
        grip: { ar: [1, 1], sig: 'grip(pct)', doc: ['Buka capit 0–100 %.', 'Open the gripper 0–100 %.'], run: (a) => act(jointsAct({ grip: Math.max(0, Math.min(100, n(a[0]))) }, 160)) },
      } satisfies Record<string, Fn>);
    }
    if (id === 'rover-arm' || id === 'industrial-arm') {
      const opts = presets();
      const speed = id === 'industrial-arm' ? 60 : 120;
      f.pose = { ar: [1, 1], sig: `pose("${Object.keys(opts)[1] ?? 'home'}")`, doc: [`Pose siap pakai: ${Object.keys(opts).map((k) => `"${k}"`).join(', ')}.`, `Saved pose: ${Object.keys(opts).map((k) => `"${k}"`).join(', ')}.`], run: (a) => {
        const p = opts[String(a[0])];
        if (!p) throw new CodeError('badName', `${String(a[0])} → ${Object.keys(opts).join(', ')}`);
        return act(jointsAct({ ...p }, speed));
      } };
    }
    if (id === 'industrial-arm') {
      const J = ['j1', 'j2', 'j3', 'j4', 'j5', 'j6'];
      Object.assign(f, {
        joint: { ar: [2, 2], sig: 'joint("j2", deg)', doc: ['Gerakkan satu sendi j1–j6 ke sudut deg.', 'Move one joint j1–j6 to deg.'], run: (a) => {
          const k = String(a[0]);
          if (!J.includes(k)) throw new CodeError('badName', `${k} → j1…j6`);
          return act(jointsAct({ [k]: clampJoint(k, n(a[1])) }, 60));
        } },
        movej: { ar: [6, 6], sig: 'movej(j1, j2, j3, j4, j5, j6)', doc: ['Gerakkan keenam sendi bersamaan (seperti MoveJ di robot pabrik).', 'Move all six joints together (like MoveJ on factory robots).'], run: (a) =>
          act(jointsAct(Object.fromEntries(J.map((k, i) => [k, clampJoint(k, n(a[i]))])), 60)) },
        home: { ar: [0, 0], sig: 'home()', doc: ['Kembali ke posisi nol.', 'Return to the zero position.'], run: () => act(jointsAct({ j1: 0, j2: 0, j3: 0, j4: 0, j5: 0, j6: 0 }, 60)) },
      } satisfies Record<string, Fn>);
    }
    if (id === 'robot-dog') {
      Object.assign(f, {
        stand: { ar: [0, 0], sig: 'stand()', doc: ['Berdiri.', 'Stand up.'], run: () => act({ k: 'joints', set: { gait: 'stand', turn: 0, fwd: 1 }, t: 0.8 }) },
        sit: { ar: [0, 0], sig: 'sit()', doc: ['Duduk.', 'Sit down.'], run: () => act({ k: 'joints', set: { gait: 'sit', turn: 0, fwd: 1 }, t: 1 }) },
        walk: { ar: [1, 1], sig: 'walk(m)', doc: ['Trot maju sejauh m meter.', 'Trot forward m metres.'], run: (a) => act({ k: 'walk', dist: Math.abs(n(a[0])), sx: P().x, sy: P().y }) },
        turn: { ar: [1, 1], sig: 'turn(deg)', doc: ['Trot di tempat sambil berputar; + = kiri.', 'Trot on the spot while turning; + = left.'], run: (a) => act({ k: 'dogturn', ang: n(a[0]) * DEG, done: 0, th: P().th }) },
        tilt: { ar: [2, 2], sig: 'tilt(pitch, roll)', doc: ['Miringkan badan (±15°) tanpa memindahkan kaki.', 'Tilt the body (±15°) without moving the feet.'], run: (a) =>
          act(jointsAct({ pitch: Math.max(-15, Math.min(15, n(a[0]))), roll: Math.max(-15, Math.min(15, n(a[1]))) }, 40)) },
        distance: { ar: [0, 0], sig: 'distance()', doc: ['Jarak (m) dari moncong ke rintangan, dari kamera depth.', 'Distance (m) from the nose to the obstacle, from the depth camera.'], run: () => val(r2(ahead(0, 0.32))) },
        ...pose2d,
      } satisfies Record<string, Fn>);
    }
    if (id === 'px4-drone') {
      Object.assign(f, {
        takeoff: { ar: [1, 1], sig: 'takeoff(h)', doc: ['Naik (atau turun) ke ketinggian h meter, lalu melayang.', 'Climb (or descend) to h metres, then hover.'], run: (a) => act({ k: 'alt', to: Math.max(0.2, Math.min(2.3, n(a[0]))) }) },
        land: { ar: [0, 0], sig: 'land()', doc: ['Mendarat lalu matikan motor.', 'Land, then disarm.'], run: () => act({ k: 'land' }) },
        forward: { ar: [1, 1], sig: 'forward(m)', doc: ['Terbang maju m meter (angguk ke depan).', 'Fly forward m metres (pitch nose down).'], run: (a) => flyAct(n(a[0]), 'pitch') },
        right: { ar: [1, 1], sig: 'right(m)', doc: ['Terbang ke kanan m meter (miring/roll).', 'Fly right m metres (roll).'], run: (a) => flyAct(n(a[0]), 'roll') },
        yaw: { ar: [1, 1], sig: 'yaw(deg)', doc: ['Putar di udara; + = kiri.', 'Rotate in the air; + = left.'], run: (a) => {
          if (alt() < 0.05) throw new CodeError('notFlying');
          return act({ k: 'yaw', ang: n(a[0]) * DEG, th: P().th });
        } },
        altitude: { ar: [0, 0], sig: 'altitude()', doc: ['Ketinggian sekarang (m), dari barometer.', 'Current altitude (m), from the barometer.'], run: () => val(r2(alt())) },
        ...pose2d,
      } satisfies Record<string, Fn>);
    }
    return f;
  }

  function flyAct(d: number, axis: 'pitch' | 'roll'): HostResult {
    if (alt() < 0.05) throw new CodeError('notFlying');
    return act({ k: 'fly', dist: d, axis, sx: P().x, sy: P().y });
  }

  const host: Host = {
    arity: (name) => fns[name]?.ar,
    call: (name, args, line) => fns[name].run(args, line),
  };

  // ---------------------------------------------------------------- playing actions
  function crashCheck(r: number) {
    if (arena && collides(arena, P().x, P().y, r)) throw new CodeError('crash');
  }

  /** Advance one action; returns true when it is finished. */
  function step(a: Act, dt: number, first: boolean): boolean {
    const p = P(), m = app.machine, d = m.drive;
    switch (a.k) {
      case 'wait': a.t -= dt; return a.t <= 0;
      case 'joints':
        if (first) Object.assign(app.state, a.set);
        a.t -= dt;
        return a.t <= 0;
      case 'drive': {
        const rem = Math.abs(a.dist) - a.done;
        if (rem <= 1e-4) { app.motion.v = 0; return true; }
        const v = Math.sign(a.dist) * Math.min(d!.vMax * 0.8, Math.max(0.04, rem * 4));
        const nx = p.x + v * Math.cos(p.th) * dt, ny = p.y + v * Math.sin(p.th) * dt;
        if (arena && collides(arena, nx, ny, d!.radius)) { app.motion.v = 0; throw new CodeError('crash'); }
        const stepLen = Math.min(rem, Math.abs(v) * dt);
        p.x += Math.sign(a.dist) * stepLen * Math.cos(p.th);
        p.y += Math.sign(a.dist) * stepLen * Math.sin(p.th);
        a.done += stepLen;
        app.motion.v = v;
        return false;
      }
      case 'spin': {
        const rem = Math.abs(a.ang) - a.done;
        if (rem <= 1e-4) { app.motion.w = 0; return true; }
        const w = Math.min(d!.wMax * 0.6, Math.max(0.25, rem * 3));
        const s = Math.min(rem, w * dt);
        p.th += Math.sign(a.ang) * s;
        a.done += s;
        app.motion.w = Math.sign(a.ang) * w;
        return false;
      }
      case 'walk': {
        if (first) Object.assign(app.state, { gait: 'walk', fwd: 1, turn: 0 });
        crashCheck(0.32);
        if (Math.hypot(p.x - a.sx, p.y - a.sy) >= a.dist) { Object.assign(app.state, { gait: 'stand' }); return true; }
        return false;
      }
      case 'dogturn': {
        if (first) Object.assign(app.state, { gait: 'walk', fwd: 0, turn: Math.sign(a.ang) * 45 });
        if (Math.abs(p.th - a.th) >= Math.abs(a.ang)) {
          p.th = a.th + a.ang;
          Object.assign(app.state, { gait: 'stand', fwd: 1, turn: 0 });
          return true;
        }
        return false;
      }
      case 'alt': {
        const h = alt(), diff = a.to - h;
        if (Math.abs(diff) < 0.03) { app.state.throttle = 50; return true; }
        app.state.throttle = diff > 0 ? 70 : 38;
        return false;
      }
      case 'land':
        app.state.throttle = 38;
        if (alt() <= 0.005) { app.state.throttle = 0; return true; }
        return false;
      case 'fly': {
        const gone = Math.hypot(p.x - a.sx, p.y - a.sy), rem = Math.abs(a.dist) - gone;
        if (rem <= 0.04) { app.state[a.axis] = 0; return true; }
        app.state[a.axis] = Math.sign(a.dist) * (rem < 0.25 ? 5 : 12);
        return false;
      }
      case 'yaw': {
        if (Math.abs(p.th - a.th) >= Math.abs(a.ang)) { app.state.yaw = 0; p.th = a.th + a.ang; return true; }
        app.state.yaw = -Math.sign(a.ang) * 60;  // the yaw stick is + = clockwise
        return false;
      }
    }
  }

  // ---------------------------------------------------------------- running
  function log(text: string, cls = '') {
    const line = el('div', { class: cls, text });
    ui.out.append(line);
    while (ui.out.childElementCount > 200) ui.out.firstElementChild!.remove();
    ui.out.scrollTop = ui.out.scrollHeight;
  }

  function markLine(n: number, cls: 'is-cur' | 'is-err' | '') {
    ui.gutter.querySelectorAll('.is-cur, .is-err').forEach((e) => e.classList.remove('is-cur', 'is-err'));
    if (n && cls) ui.gutter.children[n - 1]?.classList.add(cls);
  }

  function errorText(e: unknown): [string, number] {
    const t = app.t.code.err;
    if (e instanceof ScriptError) return [t[e.code](e.detail), e.line];
    if (e instanceof CodeError) return [t[e.key](e.detail), cur?.line ?? 0];
    return [String(e), 0];
  }

  function halt(reason: 'done' | 'stopped' | 'error', msg?: string, line = 0) {
    gen = null;
    cur = null;
    app.motion.v = app.motion.w = 0;
    if (app.machine.id === 'robot-dog') Object.assign(app.state, { gait: app.state.gait === 'sit' ? 'sit' : 'stand', turn: 0, fwd: 1 });
    if (app.machine.id === 'px4-drone') {
      Object.assign(app.state, { pitch: 0, roll: 0, yaw: 0 });
      if (alt() > 0.02) app.state.throttle = 50;
    }
    (ui.run as HTMLButtonElement).disabled = false;
    (ui.stop as HTMLButtonElement).disabled = true;
    ta.readOnly = false;
    if (reason === 'done') { log(app.t.code.finished, 'ok'); markLine(0, ''); sound.ok(); }
    if (reason === 'stopped') { log(app.t.code.stopped); markLine(0, ''); }
    if (reason === 'error') { log(`${app.t.code.line(line)}: ${msg}`, 'err'); markLine(line, 'is-err'); sound.bad(); }
    ui.status.textContent = '';
  }

  function start() {
    let prog;
    try { prog = parse(ta.value); } catch (e) { const [m, l] = errorText(e); ui.out.replaceChildren(); halt('error', m, l); return; }
    ui.out.replaceChildren();
    log(`▶ ${app.t.code.running}`);
    gen = run(prog, host);
    cur = null;
    (ui.run as HTMLButtonElement).disabled = true;
    (ui.stop as HTMLButtonElement).disabled = false;
    ta.readOnly = true;
    sound.tick();
    advance();
  }

  /** Pull from the program until it asks for an action (or ends). */
  function advance() {
    if (!gen) return;
    try {
      for (;;) {
        const r = gen.next();
        if (r.done) { halt('done'); return; }
        const y = r.value;
        if ('print' in y) { log(y.print); continue; }
        cur = { act: y.action as Act, started: false, line: y.line };
        markLine(y.line, 'is-cur');
        ui.status.textContent = `${app.t.code.line(y.line)} ▸ ${ta.value.split('\n')[y.line - 1]?.trim() ?? ''}`;
        return;
      }
    } catch (e) {
      const [m, l] = errorText(e);
      halt('error', m, l);
    }
  }

  // ---------------------------------------------------------------- panel
  function syncGutter() {
    const lines = ta.value.split('\n').length;
    if (ui.gutter.childElementCount !== lines) {
      ui.gutter.replaceChildren(...Array.from({ length: lines }, (_, i) => el('span', { text: String(i + 1) })));
    }
    ui.gutter.scrollTop = ta.scrollTop;
  }

  return {
    id: 'code',
    allowsMotion: true,
    enter(a, panel) {
      app = a;
      const t = app.t.code, m = app.machine, sig = { signal: ac.signal };
      fns = buildFns(m.id);
      if (m.drive || m.id === 'robot-dog' || m.id === 'px4-drone') {
        arena = m.id === 'px4-drone' ? null : defaultArena();
        addArenaMeshes(app.scene.props, defaultArena());
        trail = makeTrail(app.scene.props, 0x0b6e69);
      }

      panel.replaceChildren();
      const info = t.examples[m.id];
      panel.append(el('header', { class: 'lab-panel-head' }, el('h2', { text: `${t.title}: ${app.t.machines[m.id].long}` }), el('p', { text: t.intro })));

      const pick = el('select', { class: 'lab-select', 'aria-label': t.example }) as HTMLSelectElement;
      info.forEach(([name], i) => pick.append(el('option', { value: i, text: name })));
      ui.run = el('button', { type: 'button', class: 'lab-btn lab-btn-main', text: t.run });
      ui.stop = el('button', { type: 'button', class: 'lab-btn', text: t.stop, disabled: true });
      const resetB = el('button', { type: 'button', class: 'lab-btn', text: t.reset });

      ui.gutter = el('div', { class: 'code-gutter mono', 'aria-hidden': 'true' });
      ta = el('textarea', { class: 'code-text mono', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': t.editor, rows: 13 }) as HTMLTextAreaElement;
      ta.value = codeStore.get(m.id) ?? info[0][1];
      ui.status = el('p', { class: 'code-status mono', 'aria-live': 'polite' });
      ui.out = el('div', { class: 'lab-readout code-out mono', role: 'log', 'aria-live': 'polite' });

      pick.addEventListener('change', () => { ta.value = info[Number(pick.value)][1]; codeStore.set(m.id, ta.value); syncGutter(); markLine(0, ''); }, sig);
      ui.run.addEventListener('click', start, sig);
      ui.stop.addEventListener('click', () => halt('stopped'), sig);
      resetB.addEventListener('click', () => { halt('stopped'); app.reload(); }, sig);
      ta.addEventListener('input', () => { codeStore.set(m.id, ta.value); syncGutter(); markLine(0, ''); }, sig);
      ta.addEventListener('scroll', () => { ui.gutter.scrollTop = ta.scrollTop; }, sig);
      ta.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!gen) start(); return; }
        if (e.key === 'Tab' && !e.shiftKey && !ta.readOnly) {
          e.preventDefault();
          const s = ta.selectionStart;
          ta.setRangeText('    ', s, ta.selectionEnd, 'end');
          ta.dispatchEvent(new Event('input'));
        }
        if (e.key === 'Enter' && !ta.readOnly) {
          // keep the indentation, and indent one more level after a line ending in ':'
          const s = ta.selectionStart, before = ta.value.slice(0, s), lineText = before.slice(before.lastIndexOf('\n') + 1);
          const ind = /^\s*/.exec(lineText)![0] + (/:\s*$/.test(lineText) ? '    ' : '');
          if (ind) { e.preventDefault(); ta.setRangeText('\n' + ind, s, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); }
        }
      }, sig);

      const ref = el('dl', { class: 'code-ref' });
      for (const fn of Object.values(fns)) ref.append(el('dt', {}, el('code', { text: fn.sig })), el('dd', { text: tr(app.lang, fn.doc) }));
      ref.append(el('dt', {}, el('code', { text: 'print(…)' })), el('dd', { text: t.printDoc }));

      panel.append(
        section(undefined, el('div', { class: 'lab-presets' }, pick, ui.run, ui.stop, resetB),
          el('div', { class: 'code-editor' }, ui.gutter, ta), ui.status, el('p', { class: 'lab-hint', text: t.keys })),
        section(t.console, ui.out),
        section(t.reference, ref, el('p', { class: 'lab-hint', text: t.syntax })),
      );
      syncGutter();
    },
    frame(dt) {
      const p = app.pose;
      if (trail && (Math.abs(app.motion.v) > 0.005 || app.state.gait === 'walk' || (app.machine.id === 'px4-drone' && alt() > 0.02)) && ++tick % 3 === 0) trail.push(p.x, p.y);
      if (!cur || !gen) return;
      try {
        const first = !cur.started;
        cur.started = true;
        if (step(cur.act, dt, first)) { cur = null; advance(); }
      } catch (e) {
        const [m, l] = errorText(e);
        halt('error', m, l);
      }
    },
    exit() {
      ac.abort();
      gen = null;
      if (app) disposeProps(app.scene.props);
    },
  };
}
