/**
 * RTL Autonomous Rover "Sarang Lebah": the course's own robot, built from real parts sold in
 * Indonesian shops. Dimensions follow robotika-tanpa-lab-hardware (mekanik/sarang_lebah/desain.py)
 * and src/widgets/robot3d.ts: hexagonal decks 210 mm corner-to-corner at z = 50/114/168 mm,
 * Ø65 wheels on a 214 mm track, LD06 scan plane at 202 mm, camera on a 10° shelf.
 *
 * Built in the ROS frame (x forward, y left, z up) in millimetres, then rotated/scaled once.
 */
import * as THREE from 'three';
import type { Machine } from '../types';
import { COL, DEG, Kit, disposeTree, mat, plate, polygonShape } from './kit';

const WHEEL_R = 32.5, HALF_TRACK = 107;

export function buildRover(): Machine {
  const k = new Kit();
  const ros = k.pivot(k.root);
  ros.rotation.x = -Math.PI / 2;
  ros.scale.setScalar(0.001);

  const m = {
    deck: mat(COL.teal, 0.55), amber: mat(COL.amber, 0.5), black: mat(COL.black, 0.7), steel: mat(COL.steel, 0.35, 0.6),
    can: mat(0x8a929c, 0.4, 0.7), battery: mat(COL.battery, 0.45), pcb: mat(COL.pcb, 0.6), pcbBlue: mat(COL.pcbBlue, 0.6),
    pcbRed: mat(COL.pcbRed, 0.6), tire: mat(COL.tire, 0.95), red: mat(COL.red, 0.5), lens: mat(COL.lens, 0.2, 0.3),
  };
  const UP = Math.PI / 2; // three cylinders run along local Y; rotate about X to stand them on ROS z

  // 1 — bottom deck
  k.part('rtl.deck1', 'frame', 1, 'PLA/PETG 4 mm · Ø210 mm hex · honeycomb');
  const deck1 = k.node('rtl.deck1', ros, [0, 0, -70]);
  k.mesh(deck1, plate(polygonShape(105, 6, { hole: 8, keepOut: 26, edge: 0.62 }), 4), m.deck, [0, 0, 50]);

  // 2 — drive motors with hall encoders (gearbox toward the wheel)
  k.part('rtl.motors', 'drive', 2, 'JGA25-370 · 12 V · ±170 rpm · hall encoder 11 PPR', '/odom');
  const motors = k.node('rtl.motors', ros, [0, 0, -120]);
  for (const s of [1, -1]) {
    k.cyl(motors, 12.5, 22, m.steel, [0, s * 81, WHEEL_R], [0, 0, 0]);
    k.cyl(motors, 12.5, 30, m.can, [0, s * 55, WHEEL_R]);
    k.cyl(motors, 12, 4, m.pcb, [0, s * 38, WHEEL_R]);
    k.cyl(motors, 2, 14, m.steel, [0, s * 96, WHEEL_R], undefined, 10);
    k.box(motors, [26, 12, 5], m.amber, [0, s * 72, 47.5]);
  }

  // 3 — wheels
  k.part('rtl.wheels', 'drive', 3, 'Ø65 mm × 26 mm · rubber tyre · D-shaft 4 mm');
  const wheels: THREE.Group[] = [];
  for (const s of [1, -1]) {
    const w = k.node('rtl.wheels', ros, [0, s * 90, 0], [0, s * HALF_TRACK, WHEEL_R]);
    k.cyl(w, WHEEL_R, 26, m.tire, [0, 0, 0], undefined, 40);
    k.cyl(w, 23, 27, m.deck, [0, 0, 0], undefined, 32);
    k.cyl(w, 6, 29, m.amber, [0, 0, 0], undefined, 16);
    k.box(w, [30, 27.4, 3], m.amber, [0, 0, 0]); // hub mark: makes the wheel's rotation visible
    wheels.push(w);
  }

  // 4 — ball casters front and back
  k.part('rtl.casters', 'drive', 4, 'CY-15A ball caster · 5/8" steel ball');
  const casters = k.node('rtl.casters', ros, [0, 0, -95]);
  for (const x of [75, -58]) {
    k.cyl(casters, 12, 30, m.steel, [x, 0, 34], [UP, 0, 0]);
    k.sphere(casters, 8, m.steel, [x, 0, 8]);
  }

  // 5 — battery: 3 × 18650 in series (3S) + BMS
  k.part('rtl.battery', 'power', 5, '3 × 18650 Li-ion (3S) · 11.1 V nominal / 12.6 V full · BMS 3S');
  const batt = k.node('rtl.battery', ros, [-60, 0, 70]);
  for (const y of [-19, 0, 19]) {
    k.cyl(batt, 9.25, 65, m.battery, [-30, y, 63.3], [0, 0, UP], 20);
    k.cyl(batt, 4, 1.5, m.steel, [2.8, y, 63.3], [0, 0, UP], 12);
  }
  k.box(batt, [40, 22, 1.6], m.pcb, [-30, 0, 73.5]);

  // 6 — power switch
  k.part('rtl.switch', 'power', 6, 'Rocker switch KCD1 · 6 A');
  const sw = k.node('rtl.switch', ros, [-60, 0, 30]);
  k.box(sw, [13, 19, 12], m.black, [-82, 0, 60]);
  k.box(sw, [9, 14, 3], m.red, [-82, 0, 67], [0, 8 * DEG, 0]);

  // 7 — controller board: Arduino Nano on a 6 × 8 cm PCB in a clip tray
  k.part('rtl.nano', 'brain', 7, 'Arduino Nano · ATmega328P 16 MHz · 32 KB flash · USB (CH340)');
  const nano = k.node('rtl.nano', ros, [60, 0, 60]);
  k.box(nano, [80, 60, 1.6], m.pcb, [45, 0, 55]);
  k.box(nano, [43, 18, 1.6], m.pcbBlue, [42, 14, 59]);
  k.box(nano, [8, 8, 1.5], m.black, [44, 14, 60.5]);
  k.box(nano, [7, 8, 4], m.steel, [64, 14, 61]);
  for (const y of [7, 21]) k.box(nano, [40, 2.5, 3], m.black, [42, y, 57.3]);

  // 8 — motor driver
  k.part('rtl.driver', 'drive', 8, 'TB6612FNG · 2 ch · 1.2 A/ch (3.2 A peak) · up to 13.5 V', '/cmd_vel');
  const drv = k.node('rtl.driver', ros, [60, -40, 50]);
  k.box(drv, [20, 20, 1.6], m.pcbRed, [70, -16, 58.5]);
  k.box(drv, [8, 6, 1.5], m.black, [70, -16, 60]);

  // 9 — IMU
  k.part('rtl.imu', 'sense', 9, 'MPU6050 · 3-axis gyro + 3-axis accel · I²C', '/imu');
  const imu = k.node('rtl.imu', ros, [40, -40, 70]);
  k.box(imu, [21, 16, 1.6], m.pcbBlue, [36, -16, 58.5]);
  k.box(imu, [4, 4, 1.2], m.black, [36, -16, 59.9]);

  // 10 — pillars + cap nuts (instanced)
  k.part('rtl.pillars', 'frame', 10, '3 × hex standoff · 118 mm · M4');
  const pil = k.node('rtl.pillars', ros, [0, 0, 60]);
  const at = [60, 180, 300].map((d) => [86 * Math.cos(d * DEG), 86 * Math.sin(d * DEG)] as const);
  k.instanced(pil, new THREE.CylinderGeometry(7, 7, 118, 6), m.amber, at.map(([x, y]) => ({ pos: [x, y, 113], rot: [UP, 0, 0] })));
  k.instanced(pil, new THREE.CylinderGeometry(4.5, 4.5, 7, 12), m.steel, at.map(([x, y]) => ({ pos: [x, y, 175], rot: [UP, 0, 0] })));

  // 11 — middle deck
  k.part('rtl.deck2', 'frame', 11, 'PLA/PETG 4 mm · honeycomb · camera shelf at the front tip');
  const deck2 = k.node('rtl.deck2', ros, [0, 0, 90]);
  k.mesh(deck2, plate(polygonShape(105, 6, { hole: 8, keepOut: 26, edge: 0.62 }), 4), m.deck, [0, 0, 114]);

  // 12 — ultrasonic sensors front and back, under the deck-2 tips
  k.part('rtl.sonar', 'sense', 12, '2 × HC-SR04 · 2–400 cm · 40 kHz', '/range');
  const sonar = k.node('rtl.sonar', ros, [80, 0, -10]);
  for (const s of [1, -1]) {
    k.box(sonar, [1.6, 45, 20], m.pcbBlue, [s * 92, 0, 98]);
    for (const y of [-13, 13]) {
      k.cyl(sonar, 8, 12, m.steel, [s * 99, y, 98], [0, 0, UP]);
      k.cyl(sonar, 6, 12.4, m.black, [s * 99, y, 98], [0, 0, UP]);
    }
  }

  // 13 — camera on a 10° shelf, lens ahead of the deck tip
  k.part('rtl.camera', 'sense', 13, 'USB webcam · 320 × 240 for ROS (v4l2_camera)', '/image');
  const cam = k.node('rtl.camera', ros, [90, 0, 40]);
  k.box(cam, [30, 30, 3], m.amber, [96, 0, 119.5]);
  k.box(cam, [22, 42, 22], m.black, [102, 0, 132], [0, 10 * DEG, 0]);
  k.cyl(cam, 7, 8, m.steel, [115, 0, 130], [0, 0, UP]);
  k.cyl(cam, 5, 8.4, m.lens, [115.2, 0, 130], [0, 0, UP]);

  // 14 — top deck (LiDAR only, nothing taller than the scan plane)
  k.part('rtl.deck3', 'frame', 14, 'PLA/PETG 4 mm · solid · LiDAR mount');
  const deck3 = k.node('rtl.deck3', ros, [0, 0, 130]);
  k.mesh(deck3, plate(polygonShape(105, 6), 4), m.deck, [0, 0, 168]);

  // 15 — LiDAR LD06
  k.part('rtl.lidar', 'sense', 15, 'LDROBOT LD06 · 360° · 0.02–12 m · 10 Hz · 4500 pts/s · UART 230400', '/scan');
  const lidar = k.node('rtl.lidar', ros, [0, 0, 190]);
  k.box(lidar, [38.6, 38.6, 20.7], m.black, [0, 0, 182.4]);
  k.cyl(lidar, 17.6, 3, m.amber, [0, 0, 194], [UP, 0, 0], 32);
  const head = k.pivot(lidar, [0, 0, 200.5]);
  head.userData.partId = 'rtl.lidar';
  k.cyl(head as THREE.Group, 17.6, 10, m.black, [0, 0, 0], [UP, 0, 0], 32);
  k.box(head as THREE.Group, [4, 8, 6], m.lens, [16, 0, 0]);

  return {
    id: 'rtl-rover',
    root: k.root,
    parts: k.parts,
    controls: [],
    drive: { vMax: 0.3, wMax: 1.8, radius: 0.125, topics: ['/scan', '/cmd_vel', '/odom'], scanHeight: 0.202 },
    defaults: () => ({}),
    animate(dt, _state, { v, w }) {
      head.rotation.z += dt * 2 * Math.PI * 1.5; // shown slower than the real 10 Hz so it reads as spinning
      // differential drive: turning left (w > 0) slows the left wheel and speeds up the right one
      const vl = v - w * (HALF_TRACK / 1000), vr = v + w * (HALF_TRACK / 1000);
      wheels[0].rotation.y += (vl / (WHEEL_R / 1000)) * dt; // left wheel (+y)
      wheels[1].rotation.y += (vr / (WHEEL_R / 1000)) * dt;
    },
    dispose: () => disposeTree(k.root),
  };
}
