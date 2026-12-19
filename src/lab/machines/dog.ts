/**
 * Quadruped robot dog (generic research-platform layout, not a specific product).
 * Each leg: hip ab/ad (roll) → hip pitch → thigh → knee → shin → foot. Feet are placed in the
 * world and solved back to joint angles with 2-link inverse kinematics every frame, so body
 * pitch/roll, sitting and the trot gait all keep the feet on the floor.
 * Axes: x forward, y up, z right, metres.
 */
import * as THREE from 'three';
import type { Machine, State } from '../types';
import { COL, DEG, Kit, approach, disposeTree, mat } from './kit';

const L1 = 0.21, L2 = 0.21;          // thigh, shin
const HIP_X = 0.19, HIP_Z = 0.07;    // hip ab/ad axis positions on the body
const OUT = 0.055;                    // hip pitch motor sits outboard of the ab/ad motor
const STAND_H = 0.33;

interface Leg { abad: THREE.Group; pitch: THREE.Group; knee: THREE.Group; fx: number; side: number; front: boolean }

/** Planar 2-link IK, knee pointing backward. Foot (fx forward, fy down negative) relative to hip pitch axis. */
function legIK(fx: number, fy: number) {
  const d = Math.min(Math.hypot(fx, fy), L1 + L2 - 1e-4);
  const phi = Math.atan2(fx, -fy);
  const alpha = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
  const hip = phi - alpha;
  const kx = L1 * Math.sin(hip), ky = -L1 * Math.cos(hip);
  const shin = Math.atan2(fx - kx, -(fy - ky));
  return { hip, knee: shin - hip };
}

export function buildDog(): Machine {
  const k = new Kit();
  const r = k.root;
  const body = k.pivot(r, [0, STAND_H, 0]);
  const m = {
    shell: mat(COL.white, 0.5), graphite: mat(COL.graphite, 0.55, 0.2), teal: mat(COL.teal, 0.45, 0.1), amber: mat(COL.amber, 0.45),
    carbon: mat(COL.carbon, 0.4, 0.3), rubber: mat(COL.rubber, 0.95), battery: mat(COL.battery, 0.45), black: mat(COL.black, 0.65),
    lens: mat(COL.lens, 0.2, 0.3), alu: mat(COL.alu, 0.3, 0.8), pcbBlue: mat(COL.pcbBlue, 0.6),
  };
  const ALONG_X: [number, number, number] = [0, 0, Math.PI / 2];
  const ALONG_Z: [number, number, number] = [Math.PI / 2, 0, 0];

  // 1 — body frame
  k.part('dog.body', 'frame', 1, 'Aluminium monocoque · ~12 kg robot class');
  const fr = k.node('dog.body', body, [0, 0.12, 0]);
  k.box(fr, [0.46, 0.09, 0.2], m.shell, [0, 0, 0]);
  k.box(fr, [0.36, 0.012, 0.21], m.teal, [0, 0.046, 0]);

  // 2 — belly battery
  k.part('dog.battery', 'power', 2, 'Li-ion pack · 24 V · ~15 Ah · hot-swappable');
  const bat = k.node('dog.battery', body, [0, -0.12, 0]);
  k.box(bat, [0.3, 0.04, 0.13], m.battery, [0, -0.062, 0]);

  // 3 — onboard compute with cooling fins (instanced)
  k.part('dog.compute', 'brain', 3, 'Embedded GPU computer · ROS 2 · locomotion + perception');
  const cpu = k.node('dog.compute', body, [-0.05, 0.2, 0]);
  k.box(cpu, [0.12, 0.012, 0.1], m.graphite, [-0.08, 0.058, 0]);
  k.instanced(cpu, new THREE.BoxGeometry(0.11, 0.018, 0.003), m.alu,
    Array.from({ length: 9 }, (_, i) => ({ pos: [-0.08, 0.072, -0.04 + i * 0.01] as [number, number, number] })));

  // 4 — IMU near the centre of mass
  k.part('dog.imu', 'sense', 4, '6-axis IMU · 1 kHz · state estimation', '/imu');
  const imu = k.node('dog.imu', body, [0.04, 0.16, -0.1]);
  k.box(imu, [0.025, 0.006, 0.025], m.pcbBlue, [0.04, 0.055, -0.05]);

  // 5 — stereo depth camera at the front
  k.part('dog.depthcam', 'sense', 5, 'Stereo depth camera · IR projector · ~0.3–6 m', '/camera/depth');
  const dc = k.node('dog.depthcam', body, [0.14, 0, 0]);
  k.box(dc, [0.03, 0.03, 0.12], m.black, [0.245, 0.005, 0]);
  for (const z of [-0.035, 0.035]) k.cyl(dc, 0.009, 0.004, m.lens, [0.261, 0.005, z], ALONG_X, 16);
  k.cyl(dc, 0.005, 0.004, m.amber, [0.261, 0.005, 0], ALONG_X, 12);

  // 6 — top LiDAR
  k.part('dog.lidar', 'sense', 6, '3D LiDAR · 360° × 90° · ~30 m', '/points');
  const ld = k.node('dog.lidar', body, [0, 0.16, 0]);
  k.cyl(ld, 0.035, 0.012, m.graphite, [0.12, 0.058, 0], undefined, 24);
  const ldHead = k.pivot(ld, [0.12, 0.085, 0]);
  ldHead.userData.partId = 'dog.lidar';
  k.cyl(ldHead as THREE.Group, 0.034, 0.042, m.black, [0, 0, 0], undefined, 24);
  k.cyl(ldHead as THREE.Group, 0.0345, 0.012, m.lens, [0, 0.004, 0], undefined, 24);

  k.part('dog.hip-abad', 'actuator', 7, '4 × QDD actuator · ~6:1 planetary · hip roll');
  k.part('dog.hip-pitch', 'actuator', 8, '4 × QDD actuator · ~6:1 planetary · hip pitch');
  k.part('dog.thighs', 'link', 9, '4 × thigh · knee motor at the hip · linkage rod to the knee');
  k.part('dog.shins', 'link', 10, '4 × carbon-fibre shin · light, low inertia');
  k.part('dog.feet', 'drive', 11, '4 × rubber ball foot · contact sensing in the controller');

  const legs: Leg[] = [];
  for (const front of [true, false]) for (const side of [-1, 1]) {
    const hx = front ? HIP_X : -HIP_X;
    const abad = k.pivot(body, [hx, 0, side * HIP_Z]);
    const a = k.node('dog.hip-abad', abad, [front ? 0.08 : -0.08, 0, side * 0.04]);
    k.cyl(a, 0.042, 0.06, m.graphite, [0, 0, 0], ALONG_X, 28);
    k.cyl(a, 0.03, 0.062, m.teal, [0, 0, 0], ALONG_X, 24);
    const pitch = k.pivot(abad, [0, 0, side * OUT]);
    const p = k.node('dog.hip-pitch', pitch, [0, 0, side * 0.08]);
    k.cyl(p, 0.045, 0.05, m.graphite, [0, 0, side * 0.01], ALONG_Z, 28);
    k.cyl(p, 0.032, 0.052, m.teal, [0, 0, side * 0.01], ALONG_Z, 24);
    const th = k.node('dog.thighs', pitch, [0, -0.04, side * 0.12]);
    k.box(th, [0.05, L1, 0.03], m.shell, [0, -L1 / 2, side * 0.035]);
    k.cyl(th, 0.006, L1 * 0.95, m.alu, [-0.018, -L1 / 2, side * 0.055], undefined, 8);
    const knee = k.pivot(pitch, [0, -L1, side * 0.035]);
    const sh = k.node('dog.shins', knee, [0, -0.06, side * 0.1]);
    k.cyl(sh, 0.012, L2, m.carbon, [0, -L2 / 2, 0], undefined, 10, 0.009);
    k.cyl(sh, 0.02, 0.035, m.graphite, [0, 0, 0], ALONG_Z, 16);
    const ft = k.node('dog.feet', knee, [0, -0.1, side * 0.08]);
    k.sphere(ft, 0.022, m.rubber, [0, -L2, 0], 16);
    legs.push({ abad, pitch, knee, fx: hx, side, front });
  }

  const cur = { pitch: 0, roll: 0, h: STAND_H, sit: 0, walk: 0 };
  let phase = 0;
  const tmp = new THREE.Vector3(), inv = new THREE.Matrix4();

  function pose(dt: number, state: State) {
    const gait = String(state.gait ?? 'stand');
    cur.sit = approach(cur.sit, gait === 'sit' ? 1 : 0, 1.4, dt);
    cur.walk = approach(cur.walk, gait === 'walk' ? 1 : 0, 2.5, dt);
    cur.pitch = approach(cur.pitch, Number(state.pitch ?? 0), 40, dt);
    cur.roll = approach(cur.roll, Number(state.roll ?? 0), 40, dt);
    const sitPitch = 28 * cur.sit;                     // nose up when sitting
    body.position.y = STAND_H - 0.1 * cur.sit;
    body.rotation.set(cur.roll * DEG, 0, (cur.pitch + sitPitch) * DEG, 'XZY');
    body.updateMatrixWorld(true);
    inv.copy(body.matrix).invert();

    const STEP = 0.07, LIFT = 0.06, FREQ = 2.2;
    if (cur.walk > 0) phase = (phase + dt * FREQ) % 1;
    let advance = 0;
    for (const leg of legs) {
      // nominal foot in the root frame: under the hip pitch axis, on the floor
      let fx = leg.fx, fy = 0;
      const fz = leg.side * (HIP_Z + OUT);
      if (leg.front === false && cur.sit > 0) fx += 0.1 * cur.sit;   // rear feet tuck forward under the body
      if (cur.walk > 0) {
        // trot: diagonal pairs (front-left + rear-right) half a cycle apart
        const diag = (leg.front ? 1 : -1) * leg.side > 0 ? 0 : 0.5;
        const t = (phase + diag) % 1;
        const stance = t < 0.5;
        const u = stance ? t / 0.5 : (t - 0.5) / 0.5;
        fx += cur.walk * (stance ? STEP * (0.5 - u) : STEP * (u - 0.5));
        fy += cur.walk * (stance ? 0 : LIFT * Math.sin(Math.PI * u));
      }
      // into the body frame, then relative to this leg's ab/ad pivot
      tmp.set(fx, fy, fz).applyMatrix4(inv).sub(leg.abad.position);
      const dz = tmp.z - leg.side * OUT;
      const abad = Math.atan2(dz, -tmp.y);
      leg.abad.rotation.x = -abad;
      const down = -Math.hypot(tmp.y, dz);
      const { hip, knee } = legIK(tmp.x, down);
      leg.pitch.rotation.z = hip;
      leg.knee.rotation.z = knee;
    }
    if (cur.walk > 0) advance = cur.walk * STEP * 2 * FREQ * dt; // stance feet stay put in the world
    return advance;
  }
  const defaults = (): State => ({ gait: 'stand', pitch: 0, roll: 0 });
  pose(0, defaults());

  return {
    id: 'robot-dog',
    root: r,
    parts: k.parts,
    controls: [
      { type: 'choice', key: 'gait', options: ['stand', 'sit', 'walk'], value: 'stand' },
      { type: 'slider', key: 'pitch', min: -15, max: 15, step: 1, unit: '°', value: 0 },
      { type: 'slider', key: 'roll', min: -15, max: 15, step: 1, unit: '°', value: 0 },
    ],
    defaults,
    animate(dt, state) {
      ldHead.rotation.y += dt * 2 * Math.PI;
      const adv = pose(dt, state);
      if (!adv) return undefined;
      // Code mode can turn while trotting (state.turn, deg/s) and trot on the spot (state.fwd = 0)
      return { move: [adv * Number(state.fwd ?? 1), 0], turn: Number(state.turn ?? 0) * DEG * dt };
    },
    dispose: () => disposeTree(r),
  };
}
