/**
 * Mode 1 — Explore (Jelajah). Wheeled machines drive in a small arena (W A S D / hold buttons)
 * with live ROS 2 overlays: /scan (LiDAR rays), /range (sonar cone), /cmd_vel (arrow), /odom (trail).
 * Every machine also gets its own controls: arm joints + poses, dog gaits, drone throttle/attitude.
 */
import * as THREE from 'three';
import type { LabApp, LabMode } from '../app';
import { collides, defaultArena, isWall, rayHit, type Arena } from '../engine/arena';
import { el, renderControls, section } from './ui';

const COLORS = { wall: 0xd9d0bd, box: 0xc9a46a, post: 0x6a47c2, scan: 0xe0453a, range: 0x2a62c9, cmd: 0xd9952b, trail: 0x0b6e69 };
const N_RAYS = 120, SCAN_MAX = 4, RANGE_MAX = 4, SONAR_HALF = 7.5 * (Math.PI / 180), TRAIL = 800;

export function exploreMode(): LabMode {
  let app: LabApp;
  const ac = new AbortController();
  const keys = new Set<string>();
  let arena: Arena | null = null;
  let crashUntil = 0, tick = 0, tv = 0, tw = 0;
  const show: Record<string, boolean> = { '/scan': true, '/range': true, '/cmd_vel': true, '/odom': true };
  const out: Record<string, HTMLElement> = {};
  let scan: { lines: THREE.LineSegments; pts: THREE.Points; pos: Float32Array; hit: Float32Array } | null = null;
  let sonar: { lines: THREE.LineSegments; pos: Float32Array } | null = null;
  let arrow: THREE.ArrowHelper | null = null;
  let trail: { line: THREE.Line; pos: Float32Array; n: number } | null = null;
  let crashEl: HTMLElement | null = null;

  const w3 = (x: number, y: number, h: number) => new THREE.Vector3(x, h, -y); // ROS plane → three

  function buildArena() {
    arena = defaultArena();
    const props = app.scene.props;
    for (const b of arena.boxes) {
      const wall = isWall(b), h = wall ? 0.25 : 0.3;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h), new THREE.MeshStandardMaterial({ color: wall ? COLORS.wall : COLORS.box, roughness: 0.9 }));
      mesh.position.copy(w3(b.x, b.y, h / 2));
      mesh.castShadow = mesh.receiveShadow = true;
      props.add(mesh);
    }
    for (const c of arena.circles) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(c.r, c.r, 0.45, 28), new THREE.MeshStandardMaterial({ color: COLORS.post, roughness: 0.7 }));
      mesh.position.copy(w3(c.x, c.y, 0.225));
      mesh.castShadow = true;
      props.add(mesh);
    }
    const topics = app.machine.drive!.topics;
    if (topics.includes('/scan')) {
      const pos = new Float32Array(N_RAYS * 6), hit = new Float32Array(N_RAYS * 3);
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(hit, 3));
      scan = {
        lines: new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: COLORS.scan, transparent: true, opacity: 0.18 })),
        pts: new THREE.Points(pg, new THREE.PointsMaterial({ color: COLORS.scan, size: 0.035 })),
        pos, hit,
      };
      scan.lines.frustumCulled = scan.pts.frustumCulled = false;
      props.add(scan.lines, scan.pts);
    }
    if (topics.includes('/range')) {
      const pos = new Float32Array(3 * 6);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      sonar = { lines: new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: COLORS.range })), pos };
      sonar.lines.frustumCulled = false;
      props.add(sonar.lines);
    }
    arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 0.2, COLORS.cmd, 0.06, 0.04);
    props.add(arrow);
    const tpos = new Float32Array(TRAIL * 3);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tpos, 3)); tg.setDrawRange(0, 0);
    trail = { line: new THREE.Line(tg, new THREE.LineBasicMaterial({ color: COLORS.trail })), pos: tpos, n: 0 };
    trail.line.frustumCulled = false;
    props.add(trail.line);
  }

  function clearProps() {
    const props = app.scene.props;
    props.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
    });
    props.clear();
  }

  function recenter() {
    app.pose = { x: 0, y: 0, th: 0 };
    tv = tw = 0;
    app.motion = { v: 0, w: 0 };
    keys.clear();
    if (trail) { trail.n = 0; trail.line.geometry.setDrawRange(0, 0); }
  }

  function drivePanel(panel: HTMLElement) {
    const t = app.t.explore;
    const pad = el('div', { class: 'lab-pad', role: 'group', 'aria-label': t.drive });
    const keyBtn = (k: string, sym: string, label: string) => {
      const b = el('button', { type: 'button', 'data-k': k, 'aria-label': label, title: label, text: sym }) as HTMLButtonElement;
      const on = (e: Event) => { e.preventDefault(); if (k === 'stop') { keys.clear(); } else keys.add(k); b.classList.add('on'); };
      const off = () => { keys.delete(k); b.classList.remove('on'); };
      b.addEventListener('pointerdown', on, { signal: ac.signal });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, off, { signal: ac.signal });
      return b;
    };
    pad.append(keyBtn('up', '▲', t.fwd), keyBtn('left', '◀', t.left), keyBtn('stop', '■', t.stop), keyBtn('right', '▶', t.right), keyBtn('down', '▼', t.back));
    const rc = el('button', { type: 'button', class: 'lab-btn', text: t.recenter });
    rc.addEventListener('click', recenter, { signal: ac.signal });

    const topics = el('div', { class: 'lab-topics' });
    for (const topic of app.machine.drive!.topics) {
      const cb = el('input', { type: 'checkbox', checked: show[topic] }) as HTMLInputElement;
      cb.addEventListener('change', () => { show[topic] = cb.checked; }, { signal: ac.signal });
      topics.append(el('label', { class: 'lab-check' }, cb, ' ', el('code', { text: topic })));
    }
    const read = el('div', { class: 'lab-readout mono' });
    read.innerHTML = '<b>/cmd_vel</b> linear.x <span data-o="v">0.00</span> m/s · angular.z <span data-o="w">0.00</span> rad/s<br>'
      + '<b>/odom</b> x <span data-o="x">0.00</span> · y <span data-o="y">0.00</span> · θ <span data-o="th">0</span>°<br>'
      + (app.machine.drive!.topics.includes('/scan') ? `<b>/scan</b> ${t.nearest} <span data-o="near">–</span> m` : `<b>/range</b> ${t.range} <span data-o="near">–</span> m`);
    read.querySelectorAll<HTMLElement>('[data-o]').forEach((s) => { out[s.dataset.o!] = s; });
    const cmd = el('details', { class: 'lab-cmd' }, el('summary', { text: t.cmd }), el('code', { 'data-o': 'cmd' }));
    out.cmd = cmd.querySelector('code')!;
    crashEl = el('p', { class: 'lab-crash', role: 'status', hidden: true, text: t.crash });

    panel.append(section(t.drive, el('p', { class: 'lab-hint', text: t.driveHint }), el('div', { class: 'lab-pad-row' }, pad, rc), crashEl));
    panel.append(section(t.topics, topics, read, cmd));
  }

  function bindKeys() {
    const stage = app.scene.renderer.domElement;
    stage.tabIndex = 0;
    const map: Record<string, string> = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down',
      ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ' ': 'stop' };
    stage.addEventListener('keydown', (e) => {
      const k = map[e.key];
      if (!k) return;
      e.preventDefault();
      if (k === 'stop') keys.clear(); else keys.add(k);
    }, { signal: ac.signal });
    stage.addEventListener('keyup', (e) => { const k = map[e.key]; if (k) keys.delete(k); }, { signal: ac.signal });
    stage.addEventListener('blur', () => keys.clear(), { signal: ac.signal });
    stage.addEventListener('pointerdown', () => stage.focus({ preventScroll: true }), { signal: ac.signal });
  }

  function driveStep(dt: number) {
    const d = app.machine.drive!;
    tv = (keys.has('up') ? d.vMax : 0) - (keys.has('down') ? d.vMax * 0.6 : 0);
    tw = (keys.has('left') ? d.wMax : 0) - (keys.has('right') ? d.wMax : 0);
    const m = app.motion;
    // a real motor controller ramps speed instead of jumping to it
    m.v += Math.sign(tv - m.v) * Math.min(Math.abs(tv - m.v), 0.9 * dt);
    m.w += Math.sign(tw - m.w) * Math.min(Math.abs(tw - m.w), 6 * dt);
    const p = app.pose;
    const nx = p.x + m.v * Math.cos(p.th) * dt, ny = p.y + m.v * Math.sin(p.th) * dt;
    const now = performance.now();
    if (Math.abs(m.v) > 1e-4 && collides(arena!, nx, ny, d.radius)) { m.v = 0; crashUntil = now + 1500; }
    else { p.x = nx; p.y = ny; }
    p.th += m.w * dt;
    if (crashEl) crashEl.hidden = now > crashUntil;
  }

  function overlays() {
    const p = app.pose, d = app.machine.drive!;
    let near = Infinity;
    if (scan) {
      const h = d.scanHeight ?? 0.2;
      for (let i = 0; i < N_RAYS; i++) {
        const a = p.th + (i / N_RAYS) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
        const dist = rayHit(arena!, p.x, p.y, dx, dy, SCAN_MAX);
        near = Math.min(near, dist);
        const o = w3(p.x, p.y, h), e = w3(p.x + dx * dist, p.y + dy * dist, h);
        scan.pos.set([o.x, o.y, o.z, e.x, e.y, e.z], i * 6);
        scan.hit.set(dist < SCAN_MAX ? [e.x, e.y, e.z] : [o.x, o.y, o.z], i * 3);
      }
      scan.lines.geometry.attributes.position.needsUpdate = true;
      scan.pts.geometry.attributes.position.needsUpdate = true;
      scan.lines.visible = scan.pts.visible = show['/scan'];
    }
    if (sonar) {
      const h = d.rangeHeight ?? 0.07, nose = d.radius * 0.9;
      const ox = p.x + Math.cos(p.th) * nose, oy = p.y + Math.sin(p.th) * nose;
      // HC-SR04 hears the nearest echo inside a ~15° cone
      let dist = RANGE_MAX;
      for (let k = -2; k <= 2; k++) {
        const a = p.th + (k / 2) * SONAR_HALF;
        dist = Math.min(dist, rayHit(arena!, ox, oy, Math.cos(a), Math.sin(a), RANGE_MAX));
      }
      near = dist;
      const o = w3(ox, oy, h);
      [-SONAR_HALF, 0, SONAR_HALF].forEach((da, i) => {
        const a = p.th + da, e = w3(ox + Math.cos(a) * dist, oy + Math.sin(a) * dist, h);
        sonar!.pos.set([o.x, o.y, o.z, e.x, e.y, e.z], i * 6);
      });
      sonar.lines.geometry.attributes.position.needsUpdate = true;
      sonar.lines.visible = show['/range'];
    }
    if (arrow) {
      const v = app.motion.v;
      arrow.visible = show['/cmd_vel'] && Math.abs(v) > 0.005;
      arrow.position.copy(w3(p.x, p.y, (d.scanHeight ?? d.rangeHeight ?? 0.1) + 0.04));
      const dir = v >= 0 ? p.th : p.th + Math.PI;
      arrow.setDirection(new THREE.Vector3(Math.cos(dir), 0, -Math.sin(dir)));
      arrow.setLength(0.12 + Math.abs(v) * 1.2, 0.06, 0.04);
    }
    if (trail) {
      trail.line.visible = show['/odom'];
      if (Math.abs(app.motion.v) > 0.01 || Math.abs(app.motion.w) > 0.05) {
        const q = w3(p.x, p.y, 0.003);
        if (trail.n < TRAIL) { trail.pos.set([q.x, q.y, q.z], trail.n * 3); trail.n++; }
        else { trail.pos.copyWithin(0, 3); trail.pos.set([q.x, q.y, q.z], (TRAIL - 1) * 3); }
        trail.line.geometry.setDrawRange(0, trail.n);
        trail.line.geometry.attributes.position.needsUpdate = true;
      }
    }
    if (++tick % 4 === 0 && out.v) {
      out.v.textContent = app.motion.v.toFixed(2);
      out.w.textContent = app.motion.w.toFixed(2);
      out.x.textContent = p.x.toFixed(2);
      out.y.textContent = p.y.toFixed(2);
      out.th.textContent = String(Math.round((((p.th * 180) / Math.PI) % 360 + 540) % 360 - 180));
      out.near.textContent = Number.isFinite(near) ? near.toFixed(2) : '–';
      out.cmd.textContent = `ros2 topic pub /cmd_vel geometry_msgs/msg/Twist "{linear: {x: ${tv.toFixed(2)}}, angular: {z: ${tw.toFixed(2)}}}"`;
    }
  }

  return {
    id: 'explore',
    allowsMotion: true,
    enter(a, panel) {
      app = a;
      const m = app.machine, t = app.t;
      panel.replaceChildren();
      const info = t.machines[m.id];
      panel.append(el('header', { class: 'lab-panel-head' }, el('h2', { text: info.long }), el('p', { text: info.desc })));
      if (m.drive) { buildArena(); drivePanel(panel); bindKeys(); }
      if (m.controls.length) {
        const host = el('div', { class: 'lab-controls' });
        renderControls(t, host, m.controls, app.state, () => {});
        const title = m.id === 'robot-dog' ? t.explore.body : m.id === 'px4-drone' ? t.explore.flight : t.explore.joints;
        panel.append(section(title, host));
      }
      if (m.id === 'robot-dog' || m.id === 'px4-drone') {
        const note = el('p', { class: 'lab-hint', text: m.id === 'robot-dog' ? t.explore.walkNote : t.explore.hoverNote });
        const rc = el('button', { type: 'button', class: 'lab-btn', text: t.explore.recenter });
        rc.addEventListener('click', recenter, { signal: ac.signal });
        const extra = [note, rc] as Node[];
        if (m.id === 'px4-drone') {
          const alt = el('p', { class: 'lab-readout mono' });
          alt.innerHTML = `${t.explore.alt} <span data-o="alt">0.00</span> m`;
          out.alt = alt.querySelector('span')!;
          extra.unshift(alt);
        }
        panel.append(section(undefined, ...extra));
      }
    },
    frame(dt) {
      if (app.machine.drive) { driveStep(dt); overlays(); }
      if (out.alt && ++tick % 6 === 0) out.alt.textContent = (app.machine.focusHeight?.() ?? 0).toFixed(2);
    },
    exit() {
      ac.abort();
      if (app) clearProps();
      keys.clear();
    },
  };
}
