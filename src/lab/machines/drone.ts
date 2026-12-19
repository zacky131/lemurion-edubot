/**
 * PX4 quadcopter, 450 mm class X frame (as used for Modul 11's PX4 SITL lesson).
 * Motor numbering and spin follow PX4's Quadrotor X: 1 front-right CCW, 2 rear-left CCW,
 * 3 front-left CW, 4 rear-right CW. Simple flight model: throttle above hover climbs, below
 * descends; pitch/roll tilt the frame and drift it while airborne; the yaw stick turns it.
 * Axes: x forward, y up, z right, metres.
 */
import * as THREE from 'three';
import type { Machine, State } from '../types';
import { COL, DEG, Kit, approach, disposeTree, mat } from './kit';

const ARM = 0.225;      // motor distance from the centre (450 mm diagonal)
const HOVER = 50;       // % throttle that holds altitude
const MAX_ALT = 2.4;

export function buildDrone(): Machine {
  const k = new Kit();
  const r = k.root;
  const body = k.pivot(r, [0, 0, 0]);
  const m = {
    carbon: mat(COL.carbon, 0.35, 0.3), black: mat(COL.black, 0.6), steel: mat(COL.steel, 0.3, 0.7), copper: mat(COL.copper, 0.35, 0.8),
    amber: mat(COL.amber, 0.45), teal: mat(COL.teal, 0.45), white: mat(COL.white, 0.45), battery: mat(0x3b3f46, 0.5),
    pcb: mat(COL.pcb, 0.6), lens: mat(COL.lens, 0.2, 0.3), red: mat(COL.red, 0.5), propA: mat(0x1b1e22, 0.5), propB: mat(0xd9952b, 0.5),
  };
  const PLATE_Y = 0.075;

  // 1 — X frame: carbon centre plates + four arms
  k.part('dr.frame', 'frame', 1, '450 mm X frame · carbon fibre · 4 arms');
  const fr = k.node('dr.frame', body, [0, -0.05, 0]);
  k.box(fr, [0.12, 0.003, 0.12], m.carbon, [0, PLATE_Y - 0.017, 0], [0, 45 * DEG, 0]);
  k.box(fr, [0.12, 0.003, 0.12], m.carbon, [0, PLATE_Y + 0.017, 0], [0, 45 * DEG, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (45 + i * 90) * DEG;
    k.box(fr, [ARM - 0.02, 0.012, 0.022], m.carbon, [Math.cos(a) * (ARM / 2 + 0.01), PLATE_Y, -Math.sin(a) * (ARM / 2 + 0.01)], [0, a, 0]);
  }

  // 2 — landing gear
  k.part('dr.gear', 'frame', 2, 'Landing skids · 2 × legs + foam pads');
  const gear = k.node('dr.gear', body, [0, -0.08, 0]);
  for (const s of [-1, 1]) {
    k.cyl(gear, 0.004, 0.15, m.carbon, [0, 0.004, s * 0.08], [0, 0, Math.PI / 2], 8);
    for (const x of [-0.05, 0.05]) k.box(gear, [0.006, 0.058, 0.006], m.carbon, [x, 0.03, s * 0.065], [s * 15 * DEG, 0, 0]);
  }

  // motor positions, PX4 numbering: 1 FR, 2 RL, 3 FL, 4 RR (z right)
  const POS: [number, number, number][] = [[1, 0, 1], [-1, 0, -1], [1, 0, -1], [-1, 0, 1]].map(([x, , z]) =>
    [x * ARM * Math.SQRT1_2, PLATE_Y + 0.008, z * ARM * Math.SQRT1_2]);
  const CCW = [true, true, false, false];

  // 3 — brushless motors
  k.part('dr.motors', 'drive', 3, '4 × BLDC outrunner 2212 · 920 KV');
  const mot = k.node('dr.motors', body, [0, 0.07, 0]);
  POS.forEach((p) => {
    k.cyl(mot, 0.014, 0.008, m.black, [p[0], p[1], p[2]], undefined, 20);
    k.cyl(mot, 0.0135, 0.018, m.steel, [p[0], p[1] + 0.013, p[2]], undefined, 20);
    k.torus(mot, 0.0137, 0.0012, m.copper, [p[0], p[1] + 0.009, p[2]], [Math.PI / 2, 0, 0], 20);
  });

  // 4 — propellers (one spinning pivot each)
  k.part('dr.props', 'drive', 4, '4 × 10 × 4.5" props · 2 CW + 2 CCW');
  const props: THREE.Group[] = [];
  POS.forEach((p, i) => {
    const node = k.node('dr.props', body, [0, 0.12, 0], [p[0], p[1] + 0.025, p[2]]);
    const spin = k.pivot(node);
    spin.userData.partId = 'dr.props';
    const g = spin as THREE.Group;
    const pitch = (CCW[i] ? -1 : 1) * 10 * DEG;
    k.box(g, [0.254, 0.003, 0.022], i < 2 ? m.propA : m.propB, [0, 0, 0], [pitch, 0, 0]);
    k.cyl(g, 0.006, 0.008, m.steel, [0, 0.002, 0], undefined, 12);
    props.push(spin as THREE.Group);
  });

  // 5 — 4-in-1 ESC between the plates
  k.part('dr.esc', 'drive', 5, '4-in-1 ESC · 4 × 35 A · DShot');
  const esc = k.node('dr.esc', body, [0, 0, 0.12]);
  k.box(esc, [0.036, 0.004, 0.036], m.pcb, [0, PLATE_Y, 0]);

  // 6 — flight controller (PX4) with its forward arrow
  k.part('dr.fc', 'brain', 6, 'PX4 flight controller (Pixhawk standard) · IMU + baro', '/fmu/out/vehicle_odometry');
  const fc = k.node('dr.fc', body, [0, 0.09, 0]);
  k.box(fc, [0.045, 0.014, 0.04], m.black, [0, PLATE_Y + 0.026, 0]);
  k.box(fc, [0.02, 0.0015, 0.006], m.amber, [0.006, PLATE_Y + 0.0335, 0]);

  // 7 — GPS + compass on a mast
  k.part('dr.gps', 'sense', 7, 'GNSS + compass module · M10 class · on a mast away from magnetic noise', '/fmu/out/vehicle_gps_position');
  const gps = k.node('dr.gps', body, [-0.04, 0.12, 0]);
  k.cyl(gps, 0.003, 0.08, m.carbon, [-0.045, PLATE_Y + 0.058, 0], undefined, 8);
  k.cyl(gps, 0.03, 0.014, m.white, [-0.045, PLATE_Y + 0.104, 0], undefined, 28);
  k.box(gps, [0.016, 0.001, 0.005], m.red, [-0.04, PLATE_Y + 0.1115, 0]);

  // 8 — LiPo battery strapped under the frame
  k.part('dr.battery', 'power', 8, 'LiPo 4S · 14.8 V · 5000 mAh · 50C');
  const bat = k.node('dr.battery', body, [0, -0.09, 0]);
  k.box(bat, [0.14, 0.035, 0.046], m.battery, [0, PLATE_Y - 0.038, 0]);
  k.box(bat, [0.02, 0.036, 0.048], m.teal, [0.03, PLATE_Y - 0.038, 0]);

  // 9 — camera (optical flow / FPV) at the nose, tilted down
  k.part('dr.camera', 'sense', 9, 'Camera · optical flow or FPV · tilted 20° down', '/camera/image_raw');
  const cam = k.node('dr.camera', body, [0.1, 0, 0]);
  k.box(cam, [0.02, 0.02, 0.022], m.black, [0.07, PLATE_Y, 0], [0, 0, -20 * DEG]);
  k.cyl(cam, 0.006, 0.006, m.lens, [0.081, PLATE_Y - 0.004, 0], [0, 0, (90 - 20) * DEG], 14);

  // 10 — telemetry radio with antenna
  k.part('dr.telemetry', 'brain', 10, 'Telemetry radio · MAVLink · 433/915 MHz · + RC receiver');
  const tel = k.node('dr.telemetry', body, [-0.06, 0.06, -0.06]);
  k.box(tel, [0.03, 0.01, 0.025], m.black, [-0.04, PLATE_Y + 0.024, -0.035]);
  k.cyl(tel, 0.0025, 0.07, m.black, [-0.05, PLATE_Y + 0.064, -0.035], undefined, 8);

  const cur = { thr: 0, alt: 0, pitch: 0, roll: 0, spin: 0 };
  return {
    id: 'px4-drone',
    root: r,
    parts: k.parts,
    controls: [
      { type: 'slider', key: 'throttle', min: 0, max: 100, step: 1, unit: '%', value: 0 },
      { type: 'slider', key: 'pitch', min: -20, max: 20, step: 1, unit: '°', value: 0 },
      { type: 'slider', key: 'roll', min: -20, max: 20, step: 1, unit: '°', value: 0 },
      { type: 'slider', key: 'yaw', min: -90, max: 90, step: 5, unit: '°/s', value: 0 },
      { type: 'presets', key: 'flight', options: {
        takeoff: { throttle: 70, pitch: 0, roll: 0, yaw: 0 },
        hover: { throttle: HOVER, pitch: 0, roll: 0, yaw: 0 },
        land: { throttle: 38, pitch: 0, roll: 0, yaw: 0 },
        disarm: { throttle: 0, pitch: 0, roll: 0, yaw: 0 },
      } },
    ],
    defaults: (): State => ({ throttle: 0, pitch: 0, roll: 0, yaw: 0 }),
    focusHeight: () => cur.alt,
    animate(dt, state) {
      cur.thr = approach(cur.thr, Number(state.throttle ?? 0), 80, dt);
      const climb = ((cur.thr - HOVER) / HOVER) * 0.9;            // m/s
      if (cur.thr > 5) cur.alt = Math.min(MAX_ALT, Math.max(0, cur.alt + climb * dt));
      else cur.alt = Math.max(0, cur.alt - 0.6 * dt);
      const airborne = cur.alt > 0.01;
      cur.pitch = approach(cur.pitch, airborne ? Number(state.pitch ?? 0) : 0, 60, dt);
      cur.roll = approach(cur.roll, airborne ? Number(state.roll ?? 0) : 0, 60, dt);
      body.position.y = cur.alt;
      // nose down (pitch > 0 on the stick) flies forward; roll right flies right
      body.rotation.set(cur.roll * DEG, 0, -cur.pitch * DEG, 'XZY');
      // props: idle spin when armed, faster with throttle; CCW props turn the other way
      const rate = cur.thr > 1 ? 18 + cur.thr * 0.9 : 0;
      props.forEach((p, i) => { p.rotation.y += (CCW[i] ? 1 : -1) * rate * dt; });
      if (!airborne) return;
      const g = 9.81;
      return {
        move: [Math.tan(cur.pitch * DEG) * g * 0.12 * dt, Math.tan(cur.roll * DEG) * g * 0.12 * dt],
        turn: -Number(state.yaw ?? 0) * DEG * dt,
      };
    },
    dispose: () => disposeTree(r),
  };
}
