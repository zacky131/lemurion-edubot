/** three.js meshes for the 2D arena (shared by Explore and Code). ROS plane (x, y) → three (x, h, -y). */
import * as THREE from 'three';
import { isWall, type Arena } from './arena';

export const ARENA_COLORS = { wall: 0xd9d0bd, box: 0xc9a46a, post: 0x6a47c2 };
export const w3 = (x: number, y: number, h: number) => new THREE.Vector3(x, h, -y);

export function addArenaMeshes(props: THREE.Group, arena: Arena) {
  for (const b of arena.boxes) {
    const wall = isWall(b), h = wall ? 0.25 : 0.3;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h),
      new THREE.MeshStandardMaterial({ color: wall ? ARENA_COLORS.wall : ARENA_COLORS.box, roughness: 0.9 }));
    mesh.position.copy(w3(b.x, b.y, h / 2));
    mesh.castShadow = mesh.receiveShadow = true;
    props.add(mesh);
  }
  for (const c of arena.circles) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(c.r, c.r, 0.45, 28),
      new THREE.MeshStandardMaterial({ color: ARENA_COLORS.post, roughness: 0.7 }));
    mesh.position.copy(w3(c.x, c.y, 0.225));
    mesh.castShadow = true;
    props.add(mesh);
  }
}

/** A ground trail (odometry path) with a fixed number of points. */
export function makeTrail(props: THREE.Group, color: number, max = 800) {
  const pos = new Float32Array(max * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setDrawRange(0, 0);
  const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color }));
  line.frustumCulled = false;
  props.add(line);
  let n = 0;
  return {
    line,
    push(x: number, y: number, h = 0.003) {
      const q = w3(x, y, h);
      if (n < max) { pos.set([q.x, q.y, q.z], n * 3); n++; } else { pos.copyWithin(0, 3); pos.set([q.x, q.y, q.z], (max - 1) * 3); }
      g.setDrawRange(0, n);
      g.attributes.position.needsUpdate = true;
    },
    clear() { n = 0; g.setDrawRange(0, 0); },
  };
}

export function disposeProps(props: THREE.Group) {
  props.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
  });
  props.clear();
}
