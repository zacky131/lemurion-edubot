/**
 * Small helpers to build procedural machines out of three.js primitives (no model downloads).
 * Kit.part() registers a part; kit.node() makes a group for it inside any parent (a pivot or the
 * machine root); kit.box()/cyl()/... add meshes to a node and tag them with the part id for picking.
 */
import * as THREE from 'three';
import type { Category, Part } from '../types';

export const COL = {
  teal: 0x0f6e69, amber: 0xd9952b, black: 0x1d2126, graphite: 0x2c3138, steel: 0xb8c0c8,
  alu: 0xc9ced4, battery: 0x2d4fa3, pcb: 0x2f7d3b, pcbRed: 0xb3263a, pcbBlue: 0x1e4fa8,
  tire: 0x15181c, rubber: 0x101214, yellow: 0xf2c230, servoBlue: 0x2a5bd7, white: 0xe9e6df,
  carbon: 0x24282e, copper: 0xb87333, red: 0xd2402f, cream: 0xe8dcc0, lens: 0x0d1b2a,
};

const cache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: number, rough = 0.6, metal = 0, emissive = 0) {
  const key = `${color}|${rough}|${metal}|${emissive}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: emissive ? 1 : 0 });
    cache.set(key, m);
  }
  return m;
}

type V3 = [number, number, number];

export class Kit {
  root = new THREE.Group();
  parts: Part[] = [];
  private byId = new Map<string, Part>();

  part(id: string, category: Category, step: number, spec: string, topic?: string) {
    const p: Part = { id, category, step, spec, topic, nodes: [], meshes: [] };
    this.parts.push(p);
    this.byId.set(id, p);
    return id;
  }

  /** A group belonging to part `id`, placed at `pos` inside `parent`. */
  node(id: string, parent: THREE.Object3D, explode: V3, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]) {
    const p = this.byId.get(id);
    if (!p) throw new Error(`unknown part ${id}`);
    const g = new THREE.Group();
    g.position.set(...pos);
    g.rotation.set(...rot);
    g.userData.partId = id;
    parent.add(g);
    p.nodes.push({ obj: g, base: g.position.clone(), explode: new THREE.Vector3(...explode) });
    return g;
  }

  /** A plain group (kinematic pivot or holder), not a part. */
  pivot(parent: THREE.Object3D, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]) {
    const g = new THREE.Group();
    g.position.set(...pos);
    g.rotation.set(...rot);
    parent.add(g);
    return g;
  }

  mesh(node: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]) {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.tag(node, mesh);
    node.add(mesh);
    return mesh;
  }

  box(node: THREE.Group, size: V3, m: THREE.Material, pos?: V3, rot?: V3) {
    return this.mesh(node, new THREE.BoxGeometry(...size), m, pos, rot);
  }

  /** Cylinder along the node's local Y axis (use rot to lay it down). */
  cyl(node: THREE.Group, r: number, h: number, m: THREE.Material, pos?: V3, rot?: V3, seg = 24, rBottom = r) {
    return this.mesh(node, new THREE.CylinderGeometry(r, rBottom, h, seg), m, pos, rot);
  }

  sphere(node: THREE.Group, r: number, m: THREE.Material, pos?: V3, seg = 18) {
    return this.mesh(node, new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))), m, pos);
  }

  torus(node: THREE.Group, r: number, tube: number, m: THREE.Material, pos?: V3, rot?: V3, seg = 32) {
    return this.mesh(node, new THREE.TorusGeometry(r, tube, 10, seg), m, pos, rot);
  }

  /** Many copies of one geometry as a single InstancedMesh (bolts, standoffs, fins). */
  instanced(node: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, placements: { pos: V3; rot?: V3; scale?: V3 }[]) {
    const im = new THREE.InstancedMesh(geo, m, placements.length);
    const o = new THREE.Object3D();
    placements.forEach((p, i) => {
      o.position.set(...p.pos);
      o.rotation.set(...(p.rot ?? [0, 0, 0]));
      o.scale.set(...(p.scale ?? [1, 1, 1]));
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    });
    im.castShadow = true;
    im.receiveShadow = true;
    this.tag(node, im);
    node.add(im);
    return im;
  }

  private tag(node: THREE.Group, mesh: THREE.Mesh) {
    const id = node.userData.partId as string | undefined;
    if (!id) return;
    mesh.userData.partId = id;
    this.byId.get(id)!.meshes.push(mesh);
  }
}

/** Regular polygon shape (hexagon by default), optional honeycomb lightening holes. */
export function polygonShape(r: number, sides = 6, holes?: { hole: number; keepOut: number; edge: number }) {
  const s = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const a = (i * 2 * Math.PI) / sides;
    if (i === 0) s.moveTo(r * Math.cos(a), r * Math.sin(a)); else s.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  s.closePath();
  if (holes) {
    const hr = holes.hole, dx = hr * 2.1, dy = hr * 1.85;
    for (let row = -4; row <= 4; row++) {
      for (let col = -4; col <= 4; col++) {
        const cx = col * dx + (row % 2 ? dx / 2 : 0), cy = row * dy;
        const d = Math.hypot(cx, cy);
        if (d > r * holes.edge || d < holes.keepOut) continue;
        const h = new THREE.Path();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + Math.PI / 6;
          if (i === 0) h.moveTo(cx + hr * Math.cos(a), cy + hr * Math.sin(a)); else h.lineTo(cx + hr * Math.cos(a), cy + hr * Math.sin(a));
        }
        h.closePath();
        s.holes.push(h);
      }
    }
  }
  return s;
}

export function plate(shape: THREE.Shape, thickness: number) {
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
}

/** Ease a value toward a target at a max rate (units per second). */
export function approach(cur: number, target: number, rate: number, dt: number) {
  const d = target - cur;
  const step = rate * dt;
  return Math.abs(d) <= step ? target : cur + Math.sign(d) * step;
}

export const DEG = Math.PI / 180;

export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
  });
}
