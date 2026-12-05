/**
 * "Lab mini 3D": the Sarang Lebah robot you can drive.
 *
 * - Geometry from robotika-tanpa-lab-hardware/mekanik/sarang_lebah/desain.py (mm):
 *   hexagonal decks (210 mm corner-to-corner) at z = 50/114/168, wheels Ø65 with 214 mm track,
 *   LD06 LiDAR scan plane at 202 mm, camera on a 10° shelf at the deck-2 front tip.
 * - Differential-drive kinematics driven by a Twist (linear.x, angular.z), like /cmd_vel.
 * - Live 2D LiDAR: rays cast against the arena obstacles, like /scan.
 * - TF frames odom → base_link → lidar_link / camera_link.
 *
 * ROS frame (x forward, y left, z up) is converted to three.js (y up) in one place: toThree().
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

type Lang = 'id' | 'en';
const T = {
  id: {
    hint: 'Seret untuk memutar kamera · klik area ini lalu pakai W A S D / panah untuk mengemudi',
    scan: 'LiDAR /scan', tf: 'Kerangka TF', trail: 'Jejak /odom', reset: 'Ulang',
    crash: 'Tabrakan! Robot berhenti.', nearest: 'jarak terdekat', cmd: 'Perintah yang sama dari terminal:',
    fwd: 'Maju', back: 'Mundur', left: 'Belok kiri', right: 'Belok kanan', stop: 'Berhenti',
  },
  en: {
    hint: 'Drag to orbit the camera · click this area, then use W A S D / arrow keys to drive',
    scan: 'LiDAR /scan', tf: 'TF frames', trail: '/odom trail', reset: 'Reset',
    crash: 'Collision! The robot stopped.', nearest: 'nearest', cmd: 'The same command from a terminal:',
    fwd: 'Forward', back: 'Backward', left: 'Turn left', right: 'Turn right', stop: 'Stop',
  },
};

const C = {
  deck: 0x0f6e69, pillar: 0xd9952b, black: 0x1d2126, steel: 0xb8c0c8, battery: 0x2d4fa3,
  pcb: 0x2f7d3b, floor: 0xf1ece0, box: 0xc9a46a, wall: 0xd9d0bd, scan: 0xe0453a, trail: 0x0b6e69,
};

// ---------- arena (metres, ROS frame) ----------
interface Box { x: number; y: number; w: number; h: number } // centre + size (axis-aligned)
interface Circ { x: number; y: number; r: number }
const HALF = 2.2;
const boxes: Box[] = [
  { x: 0, y: HALF, w: 2 * HALF, h: 0.06 }, { x: 0, y: -HALF, w: 2 * HALF, h: 0.06 },
  { x: HALF, y: 0, w: 0.06, h: 2 * HALF }, { x: -HALF, y: 0, w: 0.06, h: 2 * HALF },
  { x: 1.1, y: 0.7, w: 0.5, h: 0.4 }, { x: -0.9, y: -1.1, w: 0.6, h: 0.3 },
  { x: -1.2, y: 1.0, w: 0.35, h: 0.35 }, { x: 0.8, y: -1.3, w: 0.3, h: 0.7 },
];
const circles: Circ[] = [{ x: 1.4, y: -0.3, r: 0.15 }, { x: -0.3, y: 1.5, r: 0.12 }];
const ROBOT_R = 0.125;

const toThree = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);

function rayHit(ox: number, oy: number, dx: number, dy: number, max: number) {
  let best = max;
  for (const b of boxes) {
    // slab method
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, y0 = b.y - b.h / 2, y1 = b.y + b.h / 2;
    let tmin = -Infinity, tmax = Infinity;
    if (Math.abs(dx) < 1e-9) { if (ox < x0 || ox > x1) continue; } else {
      const a = (x0 - ox) / dx, c = (x1 - ox) / dx; tmin = Math.max(tmin, Math.min(a, c)); tmax = Math.min(tmax, Math.max(a, c));
    }
    if (Math.abs(dy) < 1e-9) { if (oy < y0 || oy > y1) continue; } else {
      const a = (y0 - oy) / dy, c = (y1 - oy) / dy; tmin = Math.max(tmin, Math.min(a, c)); tmax = Math.min(tmax, Math.max(a, c));
    }
    if (tmax >= tmin && tmin > 0 && tmin < best) best = tmin;
  }
  for (const c of circles) {
    const fx = ox - c.x, fy = oy - c.y;
    const b = fx * dx + fy * dy, cc = fx * fx + fy * fy - c.r * c.r, disc = b * b - cc;
    if (disc >= 0) { const t = -b - Math.sqrt(disc); if (t > 0 && t < best) best = t; }
  }
  return best;
}

function collides(x: number, y: number) {
  for (const b of boxes) {
    const cx = Math.max(b.x - b.w / 2, Math.min(x, b.x + b.w / 2));
    const cy = Math.max(b.y - b.h / 2, Math.min(y, b.y + b.h / 2));
    if ((x - cx) ** 2 + (y - cy) ** 2 < ROBOT_R ** 2) return true;
  }
  return circles.some((c) => (x - c.x) ** 2 + (y - c.y) ** 2 < (ROBOT_R + c.r) ** 2);
}

// ---------- robot model (built in mm, ROS frame, then scaled) ----------
function hexShape(r: number, holes = false) {
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const p = [r * Math.cos(a), r * Math.sin(a)] as const;
    if (i === 0) s.moveTo(...p); else s.lineTo(...p);
  }
  s.closePath();
  if (holes) {
    // honeycomb lightening holes: the "sarang lebah" look
    const hr = 8, dx = hr * 2.1, dy = hr * 1.85;
    for (let row = -3; row <= 3; row++) {
      for (let col = -3; col <= 3; col++) {
        const cx = col * dx + (row % 2 ? dx / 2 : 0), cy = row * dy;
        const d = Math.hypot(cx, cy);
        if (d > r * 0.62 || d < 26) continue;
        const h = new THREE.Path();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + Math.PI / 6;
          const p = [cx + hr * Math.cos(a), cy + hr * Math.sin(a)] as const;
          if (i === 0) h.moveTo(...p); else h.lineTo(...p);
        }
        h.closePath();
        s.holes.push(h);
      }
    }
  }
  return s;
}

function buildRobot() {
  const mat = (color: number, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const m = {
    deck: mat(C.deck, 0.55), pillar: mat(C.pillar, 0.5), black: mat(C.black, 0.7), steel: mat(C.steel, 0.35, 0.6),
    battery: mat(C.battery, 0.5), pcb: mat(C.pcb, 0.6), tire: mat(0x15181c, 0.95),
  };
  const ros = new THREE.Group(); // ROS frame, mm
  const add = (geo: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    ros.add(mesh);
    return mesh;
  };
  const alongZ = Math.PI / 2; // three cylinders run along local Y; rotate about X to stand them on Z

  // decks
  for (const [z, holes] of [[50, true], [114, true], [168, false]] as const) {
    add(new THREE.ExtrudeGeometry(hexShape(105, holes), { depth: 4, bevelEnabled: false }), m.deck, 0, 0, z);
  }
  // pillars at 60/180/300° keep the front (x+) free for camera and sonar
  for (const deg of [60, 180, 300]) {
    const a = (deg * Math.PI) / 180, r = 86;
    add(new THREE.CylinderGeometry(7, 7, 118, 6), m.pillar, r * Math.cos(a), r * Math.sin(a), 113, alongZ);
    add(new THREE.CylinderGeometry(4.5, 4.5, 7, 12), m.steel, r * Math.cos(a), r * Math.sin(a), 175, alongZ);
  }
  // wheels (axis along y) + motors
  for (const side of [1, -1]) {
    add(new THREE.CylinderGeometry(32.5, 32.5, 26, 40), m.tire, 0, side * 107, 32.5);
    add(new THREE.CylinderGeometry(23, 23, 27, 32), m.deck, 0, side * 107, 32.5);
    add(new THREE.CylinderGeometry(6, 6, 29, 16), m.pillar, 0, side * 107, 32.5);
    add(new THREE.CylinderGeometry(12.5, 12.5, 61, 24), m.steel, 0, side * 62, 32.5);
    add(new THREE.BoxGeometry(24, 22, 24), m.pillar, 0, side * 40, 38);
  }
  // casters
  for (const x of [75, -58]) {
    add(new THREE.BoxGeometry(22, 30, 30), m.pillar, x, 0, 34);
    add(new THREE.SphereGeometry(8, 20, 14), m.steel, x, 0, 8);
  }
  // electronics
  add(new THREE.BoxGeometry(78, 60, 22), m.battery, -30, 0, 65);
  add(new THREE.BoxGeometry(80, 60, 2), m.pcb, 45, 0, 56);
  add(new THREE.BoxGeometry(45, 18, 2), m.pcb, -15, 35, 119);
  add(new THREE.BoxGeometry(18, 7, 6), m.black, -15, 35, 123);
  // camera on a 10° shelf at the deck-2 front tip, lens ahead of the deck
  const cam = add(new THREE.BoxGeometry(22, 42, 22), m.black, 102, 0, 128, 0, (10 * Math.PI) / 180);
  add(new THREE.CylinderGeometry(6, 6, 8, 20), m.steel, 115, 0, 126, 0, 0, alongZ).rotation.set(0, 0, Math.PI / 2);
  // sonar pair under the deck-2 tip
  for (const y of [-14, 14]) add(new THREE.CylinderGeometry(8, 8, 12, 20), m.steel, 104, y, 98, 0, 0, Math.PI / 2);
  // LD06 LiDAR on deck 3
  add(new THREE.BoxGeometry(38.6, 38.6, 20.7), m.black, 0, 0, 182.4);
  add(new THREE.CylinderGeometry(17.6, 17.6, 3, 32), m.pillar, 0, 0, 194, alongZ);
  const head = add(new THREE.CylinderGeometry(17.6, 17.6, 10, 32), m.black, 0, 0, 200.5, alongZ);

  ros.scale.setScalar(0.001);
  const root = new THREE.Group();
  ros.rotation.x = -Math.PI / 2; // ROS z-up → three y-up (ROS y → three -z)
  root.add(ros);
  return { root, head, cam };
}

// ---------- mount ----------
export function mount(el: HTMLElement) {
  const lang: Lang = document.documentElement.lang === 'en' ? 'en' : 'id';
  const t = T[lang];
  el.classList.add('sim3d');
  el.innerHTML = `
    <div class="sim3d-stage" tabindex="0" aria-label="${t.hint}">
      <div class="sim3d-pad" aria-label="cmd_vel">
      <button type="button" data-key="up" aria-label="${t.fwd}">▲</button>
      <button type="button" data-key="left" aria-label="${t.left}">◀</button>
      <button type="button" data-key="stop" aria-label="${t.stop}">■</button>
      <button type="button" data-key="right" aria-label="${t.right}">▶</button>
      <button type="button" data-key="down" aria-label="${t.back}">▼</button>
    </div>
    </div>
    <div class="sim3d-hud">
      <div class="sim3d-twist mono">
        <b>/cmd_vel</b> <span class="dim">geometry_msgs/msg/Twist</span><br>
        linear.x&nbsp; <span data-v>0.00</span> m/s<br>
        angular.z <span data-w>0.00</span> rad/s
      </div>
      <div class="sim3d-odom mono"><b>/odom</b> x <span data-x>0.00</span> · y <span data-y>0.00</span> · θ <span data-th>0</span>°<br>
        <b>/scan</b> ${t.nearest} <span data-near>–</span> m</div>
      <div class="sim3d-toggles">
        <label><input type="checkbox" data-opt="scan" checked> ${t.scan}</label>
        <label><input type="checkbox" data-opt="tf" checked> ${t.tf}</label>
        <label><input type="checkbox" data-opt="trail" checked> ${t.trail}</label>
        <button type="button" data-reset>${t.reset}</button>
      </div>
    </div>
    <p class="sim3d-crash" role="status" hidden>${t.crash}</p>
    <details class="sim3d-cmd"><summary>${t.cmd}</summary><code data-cmd></code></details>
    <p class="sim3d-hint">${t.hint}</p>`;

  const stage = el.querySelector<HTMLElement>('.sim3d-stage')!;
  const $ = (s: string) => el.querySelector<HTMLElement>(s)!;
  const W = () => stage.clientWidth, H = () => stage.clientHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(W(), H());
  renderer.domElement.style.touchAction = 'none';
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, W() / H(), 0.02, 50);
  camera.position.set(-1.5 + 0.55, 0.42, 0.62);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 0.35;
  controls.maxDistance = 6;
  controls.target.set(-1.5, 0.1, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cfb8, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(2, 4, 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 10 });
  scene.add(sun);

  // floor + grid
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF, 2 * HALF), new THREE.MeshStandardMaterial({ color: C.floor, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const grid = new THREE.GridHelper(2 * HALF, 22, 0x0b6e69, 0x9fb9b4);
  (grid.material as THREE.Material).opacity = 0.35;
  (grid.material as THREE.Material).transparent = true;
  grid.position.y = 0.001;
  scene.add(grid);

  // obstacles
  for (const b of boxes) {
    const wall = b.w > 1 || b.h > 1;
    const hgt = wall ? 0.25 : 0.3;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, hgt, b.h),
      new THREE.MeshStandardMaterial({ color: wall ? C.wall : C.box, roughness: 0.9 }));
    mesh.position.copy(toThree(b.x, b.y, hgt / 2));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  for (const c of circles) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(c.r, c.r, 0.45, 28), new THREE.MeshStandardMaterial({ color: 0x6a47c2, roughness: 0.7 }));
    mesh.position.copy(toThree(c.x, c.y, 0.225));
    mesh.castShadow = true;
    scene.add(mesh);
  }

  const { root: robot, head } = buildRobot();
  scene.add(robot);

  // TF frames
  const tf = new THREE.Group();
  const odomAxes = new THREE.AxesHelper(0.35);
  const fixAxes = (a: THREE.AxesHelper) => { a.rotation.x = -Math.PI / 2; return a; }; // show ROS axes: x red, y green, z blue
  tf.add(fixAxes(odomAxes));
  scene.add(tf);
  const baseAxes = fixAxes(new THREE.AxesHelper(0.18));
  const lidarAxes = fixAxes(new THREE.AxesHelper(0.08));
  lidarAxes.position.set(0, 0.202, 0);
  const camAxes = fixAxes(new THREE.AxesHelper(0.07));
  camAxes.position.copy(toThree(0.12, 0, 0.128));
  robot.add(baseAxes, lidarAxes, camAxes);

  // LiDAR rays
  const N = 120, RANGE = 4;
  const scanGeo = new THREE.BufferGeometry();
  const scanPos = new Float32Array(N * 2 * 3);
  scanGeo.setAttribute('position', new THREE.BufferAttribute(scanPos, 3));
  const scanLines = new THREE.LineSegments(scanGeo, new THREE.LineBasicMaterial({ color: C.scan, transparent: true, opacity: 0.16 }));
  const hitGeo = new THREE.BufferGeometry();
  const hitPos = new Float32Array(N * 3);
  hitGeo.setAttribute('position', new THREE.BufferAttribute(hitPos, 3));
  const hits = new THREE.Points(hitGeo, new THREE.PointsMaterial({ color: C.scan, size: 0.035 }));
  scene.add(scanLines, hits);

  // trail
  const TRAIL = 600;
  const trailPos = new Float32Array(TRAIL * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setDrawRange(0, 0);
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: C.trail }));
  scene.add(trail);
  let trailN = 0;

  // ---------- state ----------
  const pose = { x: -1.5, y: 0, th: 0 };
  let v = 0, w = 0, tv = 0, tw = 0, wheelAngle = 0;
  const keys = new Set<string>();
  const V_MAX = 0.3, W_MAX = 1.6;

  const opt = { scan: true, tf: true, trail: true };
  el.querySelectorAll<HTMLInputElement>('[data-opt]').forEach((cb) => cb.addEventListener('change', () => {
    opt[cb.dataset.opt as keyof typeof opt] = cb.checked;
    scanLines.visible = hits.visible = opt.scan;
    tf.visible = baseAxes.visible = lidarAxes.visible = camAxes.visible = opt.tf;
    trail.visible = opt.trail;
  }));
  const reset = () => { Object.assign(pose, { x: -1.5, y: 0, th: 0 }); v = w = tv = tw = 0; trailN = 0; keys.clear(); };
  $('[data-reset]').addEventListener('click', reset);

  const keyMap: Record<string, string> = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down',
    ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ' ': 'stop' };
  stage.addEventListener('keydown', (e) => { const k = keyMap[e.key]; if (k) { keys.add(k); e.preventDefault(); } });
  stage.addEventListener('keyup', (e) => { const k = keyMap[e.key]; if (k) keys.delete(k); });
  stage.addEventListener('blur', () => keys.clear());
  stage.addEventListener('pointerdown', () => stage.focus({ preventScroll: true }));
  el.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((b) => {
    const k = b.dataset.key!;
    const on = (e: Event) => { e.preventDefault(); if (k === 'stop') { keys.clear(); tv = tw = 0; } else keys.add(k); b.classList.add('on'); };
    const off = () => { keys.delete(k); b.classList.remove('on'); };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointerleave', off);
    b.addEventListener('pointercancel', off);
  });

  const out = { v: $('[data-v]'), w: $('[data-w]'), x: $('[data-x]'), y: $('[data-y]'), th: $('[data-th]'),
    near: $('[data-near]'), cmd: $('[data-cmd]'), crash: $('.sim3d-crash') };

  // ---------- loop ----------
  let last = performance.now(), running = false, raf = 0, crashUntil = 0, uiTick = 0;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    tv = (keys.has('up') ? V_MAX : 0) - (keys.has('down') ? V_MAX * 0.6 : 0);
    tw = (keys.has('left') ? W_MAX : 0) - (keys.has('right') ? W_MAX : 0);
    // smooth acceleration, like a real motor controller
    v += Math.sign(tv - v) * Math.min(Math.abs(tv - v), 0.8 * dt);
    w += Math.sign(tw - w) * Math.min(Math.abs(tw - w), 5 * dt);

    const nx = pose.x + v * Math.cos(pose.th) * dt, ny = pose.y + v * Math.sin(pose.th) * dt;
    if (Math.abs(v) > 1e-4 && collides(nx, ny)) {
      v = 0; crashUntil = now + 1500;
    } else { pose.x = nx; pose.y = ny; }
    pose.th += w * dt;
    out.crash.hidden = now > crashUntil;

    robot.position.copy(toThree(pose.x, pose.y, 0));
    robot.rotation.y = pose.th;
    wheelAngle += (v / 0.0325) * dt;
    head.rotation.y += dt * 12; // spinning LiDAR head (around ROS z, which is the cylinder's local y)

    // follow the robot gently
    const target = toThree(pose.x, pose.y, 0.1);
    const before = controls.target.clone();
    controls.target.lerp(target, 0.1);
    camera.position.add(controls.target.clone().sub(before)); // keep the same view distance

    // LiDAR scan from the scan plane
    let near = RANGE;
    const lx = pose.x, ly = pose.y, hz = 0.202;
    for (let i = 0; i < N; i++) {
      const a = pose.th + (i / N) * Math.PI * 2;
      const dx = Math.cos(a), dy = Math.sin(a);
      const d = rayHit(lx, ly, dx, dy, RANGE);
      near = Math.min(near, d);
      const p0 = toThree(lx, ly, hz), p1 = toThree(lx + dx * d, ly + dy * d, hz);
      scanPos.set([p0.x, p0.y, p0.z, p1.x, p1.y, p1.z], i * 6);
      hitPos.set(d < RANGE ? [p1.x, p1.y, p1.z] : [p0.x, p0.y, p0.z], i * 3);
    }
    scanGeo.attributes.position.needsUpdate = true;
    hitGeo.attributes.position.needsUpdate = true;

    // trail
    if (Math.abs(v) > 0.01 || Math.abs(w) > 0.05) {
      const p = toThree(pose.x, pose.y, 0.004);
      if (trailN < TRAIL) { trailPos.set([p.x, p.y, p.z], trailN * 3); trailN++; }
      else { trailPos.copyWithin(0, 3); trailPos.set([p.x, p.y, p.z], (TRAIL - 1) * 3); }
      trailGeo.setDrawRange(0, trailN);
      trailGeo.attributes.position.needsUpdate = true;
    }

    if (++uiTick % 4 === 0) {
      out.v.textContent = v.toFixed(2);
      out.w.textContent = w.toFixed(2);
      out.x.textContent = pose.x.toFixed(2);
      out.y.textContent = pose.y.toFixed(2);
      out.th.textContent = String(Math.round((((pose.th * 180) / Math.PI) % 360 + 540) % 360 - 180));
      out.near.textContent = near.toFixed(2);
      out.cmd.textContent = `ros2 topic pub /cmd_vel geometry_msgs/msg/Twist "{linear: {x: ${tv.toFixed(2)}}, angular: {z: ${tw.toFixed(2)}}}"`;
    }

    controls.update();
    renderer.render(scene, camera);
  }
  const start = () => { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  // only render while visible
  new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop())).observe(el);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  new ResizeObserver(() => {
    renderer.setSize(W(), H());
    camera.aspect = W() / H();
    camera.updateProjectionMatrix();
  }).observe(stage);
  void wheelAngle;
}
