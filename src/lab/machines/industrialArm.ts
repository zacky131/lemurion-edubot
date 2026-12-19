/**
 * Generic 6-axis industrial arm (~5 kg payload class, ~0.9 m reach). Not modelled on any brand.
 * Joint conventions (degrees): J2 = 0 lower arm vertical, + leans forward; J3 = 0 forearm level,
 * + raises it; J5 = 0 tool in line with the forearm. Axes: x forward, y up, z right, metres.
 */
import * as THREE from 'three';
import type { Machine, State } from '../types';
import { COL, DEG, Kit, approach, disposeTree, mat } from './kit';

const JOINTS = ['j1', 'j2', 'j3', 'j4', 'j5', 'j6'] as const;
const RATIO = 100; // strain-wave reduction shown in the cutaway

export function buildIndustrialArm(): Machine {
  const k = new Kit();
  const r = k.root;
  const m = {
    graphite: mat(COL.graphite, 0.6, 0.2), teal: mat(COL.teal, 0.45, 0.1), amber: mat(COL.amber, 0.45), steel: mat(COL.steel, 0.3, 0.7),
    black: mat(COL.black, 0.7), white: mat(COL.white, 0.5), cable: mat(0x2b2f36, 0.8), copper: mat(COL.copper, 0.35, 0.8),
  };
  const ALONG_X = [0, 0, Math.PI / 2] as [number, number, number];
  const ALONG_Z = [Math.PI / 2, 0, 0] as [number, number, number];

  // 1 — pedestal with anchor bolts
  k.part('ia.pedestal', 'frame', 1, 'Steel pedestal · 4 × M16 anchor bolts');
  const ped = k.node('ia.pedestal', r, [0, -0.15, 0]);
  k.box(ped, [0.42, 0.03, 0.42], m.graphite, [0, 0.015, 0]);
  k.cyl(ped, 0.15, 0.22, m.graphite, [0, 0.14, 0], undefined, 40);
  k.instanced(ped, new THREE.CylinderGeometry(0.014, 0.014, 0.02, 6), m.steel,
    [[0.17, 0.17], [-0.17, 0.17], [0.17, -0.17], [-0.17, -0.17]].map(([x, z]) => ({ pos: [x, 0.04, z] })));

  const j1 = k.pivot(r, [0, 0.25, 0]);
  const j2 = k.pivot(j1, [0.06, 0.16, 0]);
  const LOWER = 0.48, FORE = 0.42;
  const j3 = k.pivot(j2, [0, LOWER, 0]);
  const j4 = k.pivot(j3, [0.06, 0.03, 0]);
  const j5 = k.pivot(j4, [FORE, 0, 0]);
  const j6 = k.pivot(j5, [0.07, 0, 0]);

  // 2 — J1 waist (turret)
  k.part('ia.waist', 'actuator', 2, 'J1 · ±170° · servo motor + reducer');
  const waist = k.node('ia.waist', j1, [0, 0.12, 0]);
  k.cyl(waist, 0.14, 0.1, m.teal, [0, 0.05, 0], undefined, 40);
  k.box(waist, [0.2, 0.14, 0.2], m.teal, [0.03, 0.15, 0]);
  k.cyl(waist, 0.05, 0.12, m.graphite, [-0.11, 0.1, 0], undefined, 24);

  // 3 — strain-wave gearbox at J2 (cutaway: circular spline, flexspline, elliptical wave generator)
  k.part('ia.gearbox', 'drive', 3, `Strain-wave gear · ${RATIO}:1 · near-zero backlash`);
  const gb = k.node('ia.gearbox', j1, [0, 0, 0.18], [0.06, 0.16, 0.115]);
  k.mesh(gb, new THREE.CylinderGeometry(0.085, 0.085, 0.03, 40, 1, true, 0, Math.PI * 1.5), m.steel, [0, 0, 0], ALONG_Z);
  k.mesh(gb, new THREE.TorusGeometry(0.075, 0.006, 8, 48), m.copper, [0, 0, 0]).scale.set(1, 1, 1);
  const wave = k.pivot(gb);
  wave.userData.partId = 'ia.gearbox';
  const ell = k.mesh(wave as THREE.Group, new THREE.CylinderGeometry(0.06, 0.06, 0.02, 32), m.amber, [0, 0, 0], ALONG_Z);
  ell.scale.set(1.18, 1, 0.85);

  // 4 — lower arm (J2 link)
  k.part('ia.lowerarm', 'link', 4, 'J2 · −60…+90° · cast aluminium link');
  const la = k.node('ia.lowerarm', j2, [-0.25, 0, 0]);
  k.box(la, [0.12, LOWER, 0.11], m.teal, [0, LOWER / 2, 0]);
  k.cyl(la, 0.075, 0.13, m.teal, [0, 0, 0], ALONG_Z, 32);
  k.cyl(la, 0.065, 0.12, m.teal, [0, LOWER, 0], ALONG_Z, 32);

  // 5 — J3 elbow housing with its motor at the back (counterweight)
  k.part('ia.elbow', 'actuator', 5, 'J3 · −120…+80° · servo motor + reducer');
  const el = k.node('ia.elbow', j3, [-0.2, 0.15, 0]);
  k.cyl(el, 0.075, 0.15, m.graphite, [0, 0, 0], ALONG_Z, 32);
  k.box(el, [0.16, 0.12, 0.12], m.teal, [-0.02, 0.03, 0]);
  k.cyl(el, 0.045, 0.12, m.graphite, [-0.13, 0.03, 0], ALONG_X, 24);

  // 6 — forearm (J4 roll)
  k.part('ia.forearm', 'link', 6, 'J4 · ±180° roll · hollow shaft for cables');
  const fa = k.node('ia.forearm', j4, [0.15, 0.2, 0]);
  k.cyl(fa, 0.06, FORE - 0.04, m.teal, [FORE / 2 - 0.02, 0, 0], ALONG_X, 32);
  k.cyl(fa, 0.068, 0.04, m.graphite, [0.02, 0, 0], ALONG_X, 32);

  // 7 — spherical wrist J5/J6
  k.part('ia.wrist', 'actuator', 7, 'J5 ±120° · J6 ±360° · intersecting axes (spherical wrist)');
  const wr = k.node('ia.wrist', j5, [0.15, 0.12, 0]);
  k.sphere(wr, 0.052, m.graphite, [0, 0, 0], 24);
  for (const s of [-1, 1]) k.box(wr, [0.07, 0.07, 0.016], m.teal, [-0.02, 0, s * 0.055]);

  // 8 — tool flange + gripper
  k.part('ia.flange', 'actuator', 8, 'ISO 9409-1-50-4-M6 flange · pneumatic parallel gripper');
  const fl = k.node('ia.flange', j6, [0.18, 0, 0]);
  k.cyl(fl, 0.04, 0.012, m.steel, [0.006, 0, 0], ALONG_X, 32);
  k.box(fl, [0.05, 0.06, 0.09], m.black, [0.037, 0, 0]);
  for (const s of [-1, 1]) k.box(fl, [0.06, 0.03, 0.012], m.amber, [0.09, 0, s * 0.03]);

  // 9 — cable dress pack (one piece per moving link, so it follows the joints)
  k.part('ia.cables', 'power', 9, 'Dress pack · power + encoder + air lines');
  const tube = (pts: [number, number, number][]) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 30, 0.012, 8, false);
  k.mesh(k.node('ia.cables', r, [-0.15, 0, 0]), tube([[-0.16, 0.08, 0.08], [-0.2, 0.2, 0.1], [-0.12, 0.33, 0.1]]), m.cable);
  k.mesh(k.node('ia.cables', j2, [-0.12, 0, 0]), tube([[-0.06, 0.04, 0.07], [-0.1, LOWER * 0.5, 0.075], [-0.06, LOWER - 0.02, 0.07]]), m.cable);
  k.mesh(k.node('ia.cables', j4, [0, 0.1, 0]), tube([[0.02, 0.07, 0], [FORE * 0.5, 0.085, 0], [FORE - 0.06, 0.06, 0]]), m.cable);

  const cur: Record<string, number> = { j1: 0, j2: 0, j3: 0, j4: 0, j5: 0, j6: 0 };
  const apply = () => {
    j1.rotation.y = cur.j1 * DEG;
    j2.rotation.z = -cur.j2 * DEG;
    j3.rotation.z = cur.j3 * DEG;
    j4.rotation.x = cur.j4 * DEG;
    j5.rotation.z = cur.j5 * DEG;
    j6.rotation.x = cur.j6 * DEG;
  };
  apply();

  const slider = (key: string, min: number, max: number) => ({ type: 'slider' as const, key, min, max, step: 1, unit: '°', value: 0 });
  return {
    id: 'industrial-arm',
    root: r,
    parts: k.parts,
    controls: [
      slider('j1', -170, 170), slider('j2', -60, 90), slider('j3', -120, 80),
      slider('j4', -180, 180), slider('j5', -120, 120), slider('j6', -180, 180),
      { type: 'presets', key: 'pose', options: {
        home: { j1: 0, j2: 0, j3: 0, j4: 0, j5: 0, j6: 0 },
        reach: { j1: 0, j2: 45, j3: 35, j4: 0, j5: 10, j6: 0 },
        pick: { j1: 35, j2: 30, j3: -20, j4: 0, j5: -40, j6: 0 },
        fold: { j1: 0, j2: -20, j3: 60, j4: 0, j5: -90, j6: 0 },
      } },
    ],
    defaults: (): State => ({ j1: 0, j2: 0, j3: 0, j4: 0, j5: 0, j6: 0 }),
    animate(dt, state) {
      const before = cur.j2;
      for (const j of JOINTS) cur[j] = approach(cur[j], Number(state[j] ?? cur[j]), 60, dt);
      // the wave generator turns RATIO times for every turn of the output
      wave.rotation.z -= (cur.j2 - before) * DEG * RATIO;
      apply();
    },
    dispose: () => disposeTree(r),
  };
}
