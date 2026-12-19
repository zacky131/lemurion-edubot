/**
 * 4WD rover with a 4-DOF servo arm: the classic school/hobby kit (TT gear motors, L298N,
 * Arduino Nano, MG996R/SG90 servos). Built in three.js axes, metres: x forward, y up, z right.
 */
import * as THREE from 'three';
import type { Machine, State } from '../types';
import { COL, DEG, Kit, approach, disposeTree, mat } from './kit';

const WHEEL_R = 0.033, HALF_TRACK = 0.095;

export function buildRoverArm(): Machine {
  const k = new Kit();
  const r = k.root;
  const m = {
    acrylic: mat(0xbfe3e0, 0.25), brass: mat(0xc9a248, 0.35, 0.7), yellow: mat(COL.yellow, 0.55), white: mat(COL.white, 0.5),
    tire: mat(COL.tire, 0.95), black: mat(COL.black, 0.65), battery: mat(COL.battery, 0.45), pcbRed: mat(COL.pcbRed, 0.6),
    pcbBlue: mat(COL.pcbBlue, 0.6), red: mat(COL.red, 0.5), alu: mat(COL.alu, 0.3, 0.8), servoBlue: mat(COL.servoBlue, 0.55),
    steel: mat(COL.steel, 0.35, 0.6), teal: mat(COL.teal, 0.5), amber: mat(COL.amber, 0.5),
  };
  const SIDE = Math.PI / 2; // lay a Y cylinder along Z (wheel axles)

  // 1 — chassis: two acrylic plates on brass standoffs
  k.part('ra.chassis', 'frame', 1, '2 × acrylic 3 mm · 250 × 150 mm · M3 brass standoffs');
  const ch = k.node('ra.chassis', r, [0, -0.06, 0]);
  k.box(ch, [0.25, 0.004, 0.15], m.acrylic, [0, 0.05, 0]);
  k.box(ch, [0.2, 0.004, 0.13], m.acrylic, [-0.01, 0.09, 0]);
  k.instanced(ch, new THREE.CylinderGeometry(0.003, 0.003, 0.036, 6), m.brass,
    [[0.08, 0.055], [0.08, -0.055], [-0.1, 0.055], [-0.1, -0.055]].map(([x, z]) => ({ pos: [x, 0.07, z] })));

  // 2 — four TT gear motors under the bottom plate
  k.part('ra.motors', 'drive', 2, '4 × TT gear motor · 3–6 V · 1:48 · ±200 rpm @ 6 V');
  const mot = k.node('ra.motors', r, [0, -0.09, 0]);
  for (const x of [0.075, -0.075]) for (const s of [1, -1]) {
    k.box(mot, [0.022, 0.019, 0.065], m.yellow, [x, 0.036, s * 0.045]);
    k.cyl(mot, 0.0035, 0.012, m.white, [x, 0.033, s * 0.083], [SIDE, 0, 0], 10);
  }

  // 3 — wheels
  k.part('ra.wheels', 'drive', 3, '4 × wheel Ø66 mm · rubber tyre');
  const wheels: THREE.Group[] = [];
  for (const x of [0.075, -0.075]) for (const s of [-1, 1]) {
    const w = k.node('ra.wheels', r, [0, 0, s * 0.08], [x, WHEEL_R, s * HALF_TRACK]);
    k.cyl(w, WHEEL_R, 0.026, m.tire, [0, 0, 0], [SIDE, 0, 0], 36);
    k.cyl(w, 0.022, 0.027, m.yellow, [0, 0, 0], [SIDE, 0, 0], 24);
    k.box(w, [0.036, 0.006, 0.0275], m.white, [0, 0, 0]);
    wheels.push(w); // order: front-left, front-right, rear-left, rear-right
  }

  // 4 — battery: 2 × 18650 (2S) in a holder between the plates
  k.part('ra.battery', 'power', 4, '2 × 18650 Li-ion (2S) · 7.4 V nominal / 8.4 V full');
  const bat = k.node('ra.battery', r, [-0.12, 0.05, 0]);
  k.box(bat, [0.077, 0.004, 0.042], m.black, [-0.055, 0.054, 0]);
  for (const z of [-0.0095, 0.0095]) k.cyl(bat, 0.009, 0.065, m.battery, [-0.055, 0.0655, z], [0, 0, Math.PI / 2], 18);

  // 5 — power switch
  k.part('ra.switch', 'power', 5, 'Rocker switch KCD1 · 6 A');
  const sw = k.node('ra.switch', r, [-0.05, 0.06, 0.05]);
  k.box(sw, [0.013, 0.012, 0.019], m.black, [-0.095, 0.098, 0.048]);
  k.box(sw, [0.009, 0.003, 0.014], m.red, [-0.095, 0.105, 0.048], [0, 0, 8 * DEG]);

  // 6 — L298N dual H-bridge with its heatsink
  k.part('ra.l298n', 'drive', 6, 'L298N · 2 ch · 2 A/ch · 5–35 V · ~2 V drop', '/cmd_vel');
  const l298 = k.node('ra.l298n', r, [0.1, 0.04, 0]);
  k.box(l298, [0.043, 0.0016, 0.043], m.pcbRed, [0.05, 0.053, 0]);
  k.box(l298, [0.016, 0.024, 0.025], m.black, [0.05, 0.066, 0]);
  k.instanced(l298, new THREE.BoxGeometry(0.0015, 0.024, 0.025), m.black, [-0.006, -0.002, 0.002, 0.006].map((dx) => ({ pos: [0.05 + dx + 0.009, 0.066, 0] })));

  // 7 — Arduino Nano
  k.part('ra.nano', 'brain', 7, 'Arduino Nano · ATmega328P 16 MHz · 14 digital / 8 analog pins');
  const nano = k.node('ra.nano', r, [-0.03, 0.07, -0.03]);
  k.box(nano, [0.043, 0.0016, 0.018], m.pcbBlue, [-0.055, 0.093, -0.035]);
  k.box(nano, [0.008, 0.0015, 0.008], m.black, [-0.053, 0.0945, -0.035]);
  k.box(nano, [0.007, 0.004, 0.008], m.steel, [-0.077, 0.095, -0.035]);

  // 8 — IMU
  k.part('ra.imu', 'sense', 8, 'MPU-6050 · gyro ±250–2000 °/s · accel ±2–16 g · I²C 0x68', '/imu');
  const imu = k.node('ra.imu', r, [-0.03, 0.07, 0.03]);
  k.box(imu, [0.021, 0.0016, 0.016], m.pcbBlue, [-0.05, 0.093, 0.02]);
  k.box(imu, [0.004, 0.0012, 0.004], m.black, [-0.05, 0.0943, 0.02]);

  // 9 — ultrasonic sensor at the front
  k.part('ra.sonar', 'sense', 9, 'HC-SR04 · 2–400 cm · 40 kHz · TRIG/ECHO', '/range');
  const son = k.node('ra.sonar', r, [0.08, 0, 0]);
  k.box(son, [0.0016, 0.02, 0.045], m.pcbBlue, [0.127, 0.066, 0]);
  for (const z of [-0.013, 0.013]) {
    k.cyl(son, 0.008, 0.012, m.steel, [0.134, 0.066, z], [0, 0, Math.PI / 2], 20);
    k.cyl(son, 0.006, 0.0124, m.black, [0.134, 0.066, z], [0, 0, Math.PI / 2], 20);
  }

  // ---- arm kinematic chain ----
  const ARM = { x: 0.05, y: 0.092 };
  const basePiv = k.pivot(r, [ARM.x, ARM.y + 0.04, 0]);       // J1: yaw (about y)
  const shPiv = k.pivot(basePiv, [0, 0.03, 0]);               // J2: shoulder pitch (about z)
  const L1 = 0.105, L2 = 0.09, L3 = 0.035;
  const elPiv = k.pivot(shPiv, [0, L1, 0]);                   // J3: elbow
  const wrPiv = k.pivot(elPiv, [0, L2, 0]);                   // J4: wrist
  const fingers: THREE.Mesh[] = [];

  // 10 — base servo + turntable (the turntable is a second node that yaws)
  k.part('ra.servo-base', 'actuator', 10, 'MG996R · 9.4 kg·cm @ 4.8 V · 180°');
  const sb = k.node('ra.servo-base', r, [0, 0.05, 0]);
  k.box(sb, [0.04, 0.037, 0.02], m.black, [ARM.x, ARM.y + 0.0185, 0]);
  const tt = k.node('ra.servo-base', basePiv, [0, 0.06, 0]);
  k.cyl(tt, 0.03, 0.006, m.alu, [0, 0, 0], undefined, 32);

  // 11 — shoulder servo (rides on the turntable)
  k.part('ra.servo-shoulder', 'actuator', 11, 'MG996R · 9.4 kg·cm · metal gears');
  const ss = k.node('ra.servo-shoulder', basePiv, [0, 0.06, -0.05]);
  k.box(ss, [0.02, 0.04, 0.037], m.black, [0, 0.02, -0.02]);
  k.cyl(ss, 0.01, 0.005, m.white, [0, 0.03, 0.0005], [SIDE, 0, 0], 16);

  // 12 — upper arm: aluminium U-brackets
  k.part('ra.link-upper', 'link', 12, 'Aluminium bracket · 2 mm · 105 mm centres');
  const lu = k.node('ra.link-upper', shPiv, [-0.06, 0, 0]);
  for (const z of [-0.022, 0.022]) k.box(lu, [0.022, L1 + 0.016, 0.002], m.alu, [0, L1 / 2, z]);
  k.box(lu, [0.022, 0.002, 0.046], m.alu, [0, 0.004, 0]);

  // 13 — elbow servo
  k.part('ra.servo-elbow', 'actuator', 13, 'MG996R · 9.4 kg·cm');
  const se = k.node('ra.servo-elbow', shPiv, [-0.05, 0.03, -0.04], [0, L1, 0]);
  k.box(se, [0.02, 0.04, 0.037], m.black, [0, 0, -0.005]);

  // 14 — forearm
  k.part('ra.link-fore', 'link', 14, 'Aluminium bracket · 2 mm · 90 mm centres');
  const lf = k.node('ra.link-fore', elPiv, [-0.06, 0.02, 0]);
  for (const z of [-0.016, 0.016]) k.box(lf, [0.018, L2 + 0.014, 0.002], m.alu, [0, L2 / 2, z]);

  // 15 — wrist servo (small)
  k.part('ra.servo-wrist', 'actuator', 15, 'SG90/MG90S · 1.8–2.2 kg·cm · 180°');
  const sws = k.node('ra.servo-wrist', elPiv, [-0.05, 0.02, -0.03], [0, L2, 0]);
  k.box(sws, [0.012, 0.023, 0.023], m.servoBlue, [0, 0, -0.002]);

  // 16 — gripper
  k.part('ra.gripper', 'actuator', 16, 'Parallel gripper · SG90 driven · 0–30 mm opening');
  const gr = k.node('ra.gripper', wrPiv, [0, 0.06, 0]);
  k.box(gr, [0.02, 0.012, 0.04], m.teal, [0, 0.01, 0]);
  for (const s of [-1, 1]) fingers.push(k.box(gr, [0.012, L3, 0.004], m.amber, [0, 0.016 + L3 / 2, s * 0.01]));

  // 17 — wiring harness (fixed to the chassis)
  k.part('ra.wiring', 'power', 17, 'Dupont jumpers 20 cm · silicone wire 22 AWG for motors');
  const wr = k.node('ra.wiring', r, [0, 0.07, 0]);
  const wire = (pts: [number, number, number][], color: number) =>
    k.mesh(wr, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, 0.0016, 6, false), mat(color, 0.6));
  wire([[-0.035, 0.095, -0.035], [0, 0.115, -0.04], [0.035, 0.105, -0.02], [ARM.x - 0.01, 0.1, -0.012]], 0xe8a317);
  wire([[-0.035, 0.095, -0.03], [0.01, 0.075, -0.03], [0.04, 0.06, -0.01]], 0x2a62c9);
  wire([[-0.055, 0.075, 0.02], [-0.08, 0.1, 0.04], [-0.095, 0.1, 0.048]], COL.red);
  wire([[-0.095, 0.096, 0.04], [-0.02, 0.07, 0.05], [0.04, 0.057, 0.015]], COL.red);
  wire([[0.03, 0.055, 0.02], [0.05, 0.045, 0.045], [0.075, 0.04, 0.05]], COL.black);

  const cur: Record<string, number> = { base: 90, shoulder: 90, elbow: 90, wrist: 90, grip: 50 };
  const applyArm = () => {
    basePiv.rotation.y = (cur.base - 90) * DEG;          // 90° = facing forward
    shPiv.rotation.z = (cur.shoulder - 90) * DEG;        // 90° = straight up, 0° = forward
    elPiv.rotation.z = (cur.elbow - 180) * DEG;          // 180° = straight, 90° = right angle
    wrPiv.rotation.z = (cur.wrist - 90) * DEG;           // 90° = in line with the forearm
    const open = 0.004 + (cur.grip / 100) * 0.011;
    fingers[0].position.z = -open; fingers[1].position.z = open;
  };
  applyArm();

  const defaults = (): State => ({ base: 90, shoulder: 90, elbow: 90, wrist: 90, grip: 50 });
  return {
    id: 'rover-arm',
    root: r,
    parts: k.parts,
    controls: [
      { type: 'slider', key: 'base', min: 0, max: 180, step: 1, unit: '°', value: 90 },
      { type: 'slider', key: 'shoulder', min: 0, max: 180, step: 1, unit: '°', value: 90 },
      { type: 'slider', key: 'elbow', min: 0, max: 180, step: 1, unit: '°', value: 90 },
      { type: 'slider', key: 'wrist', min: 0, max: 180, step: 1, unit: '°', value: 90 },
      { type: 'slider', key: 'grip', min: 0, max: 100, step: 1, unit: '%', value: 50 },
      { type: 'presets', key: 'pose', options: {
        home: { base: 90, shoulder: 90, elbow: 90, wrist: 90, grip: 50 },
        reach: { base: 90, shoulder: 30, elbow: 165, wrist: 75, grip: 100 },
        pointUp: { base: 90, shoulder: 90, elbow: 180, wrist: 90, grip: 0 },
        fold: { base: 90, shoulder: 150, elbow: 25, wrist: 40, grip: 0 },
      } },
    ],
    drive: { vMax: 0.35, wMax: 2, radius: 0.15, topics: ['/range', '/cmd_vel', '/odom'], rangeHeight: 0.066 },
    defaults,
    animate(dt, state, { v, w }) {
      for (const key of ['base', 'shoulder', 'elbow', 'wrist']) cur[key] = approach(cur[key], Number(state[key] ?? cur[key]), 120, dt);
      cur.grip = approach(cur.grip, Number(state.grip ?? cur.grip), 160, dt);
      applyArm();
      // left wheels are on -z; rolling forward about +z is a negative rotation
      const vl = v - w * HALF_TRACK, vr = v + w * HALF_TRACK;
      wheels.forEach((wh, i) => { wh.rotation.z -= ((i % 2 === 0 ? vl : vr) / WHEEL_R) * dt; });
    },
    dispose: () => disposeTree(r),
  };
}
