/**
 * Three.js workbench: renderer, lights, floor grid, orbit camera, picking, highlighting,
 * camera presets/tweens, part labels, and a render loop that sleeps when nobody can see it.
 * Knows nothing about modes; the app tells it what to show.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Machine, Part } from '../types';

export type ViewPreset = 'iso' | 'front' | 'side' | 'top';

const VIEW_DIR: Record<ViewPreset, THREE.Vector3> = {
  iso: new THREE.Vector3(1, 0.72, 1.15).normalize(),
  front: new THREE.Vector3(1, 0.16, 0).normalize(),
  side: new THREE.Vector3(0, 0.16, 1).normalize(),
  top: new THREE.Vector3(0.0001, 1, 0.0001).normalize(),
};

const THEME = {
  light: { bg: 0xf3eee3, floor: 0xf1ece0, major: 0x0b6e69, minor: 0xb9cbc6, hi: 0x0b6e69 },
  dark: { bg: 0x10141a, floor: 0x161b22, major: 0x3fc2b3, minor: 0x2a3540, hi: 0x3fc2b3 },
};

interface Tween { from: [THREE.Vector3, THREE.Vector3]; to: [THREE.Vector3, THREE.Vector3]; t: number; dur: number }

export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 1, 0.01, 200);
  readonly controls: OrbitControls;
  /** Things a mode adds to the world (arena, rays, trails). Cleared by the mode on exit. */
  readonly props = new THREE.Group();

  onFrame: (dt: number) => void = () => {};
  onHover: (partId: string | null, x: number, y: number) => void = () => {};
  onPick: (partId: string | null) => void = () => {};

  private sun = new THREE.DirectionalLight(0xffffff, 2.3);
  private hemi = new THREE.HemisphereLight(0xffffff, 0xd9cfb8, 1.5);
  private floor: THREE.Mesh;
  private grid: THREE.GridHelper | null = null;
  private machine: Machine | null = null;
  private radius = 0.3;
  private center = new THREE.Vector3();
  private tween: Tween | null = null;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private hoverId: string | null = null;
  private hiMats = new Map<THREE.Material, THREE.Material>();
  private highlighted = new Map<string, number>(); // partId -> expiry time (Infinity = until cleared)
  private labelLayer: HTMLElement;
  private labels: { part: Part; el: HTMLElement; anchor: THREE.Vector3 }[] = [];
  private running = false;
  private visible = true;
  private last = 0;
  private dark = false;
  private followTarget: THREE.Vector3 | null = null;

  constructor(private stage: HTMLElement, labelLayer: HTMLElement) {
    this.labelLayer = labelLayer;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.className = 'lab-canvas';
    stage.prepend(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.autoRotateSpeed = 1.2;

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0004;
    this.scene.add(this.hemi, this.sun, this.sun.target, this.props);

    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 1 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    this.applyTheme();
    new MutationObserver(() => this.applyTheme()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    this.bindPointer();
    new ResizeObserver(() => this.resize()).observe(stage);
    this.resize();
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.sync(); }).observe(stage);
    document.addEventListener('visibilitychange', () => this.sync());
  }

  // ---------- machine & framing ----------
  setMachine(m: Machine) {
    if (this.machine) this.scene.remove(this.machine.root);
    this.machine = m;
    this.scene.add(m.root);
    this.clearHighlights();
    m.root.updateMatrixWorld(true);
    const sphere = new THREE.Box3().setFromObject(m.root).getBoundingSphere(new THREE.Sphere());
    this.radius = Math.max(0.12, sphere.radius);
    this.center.copy(sphere.center);
    this.setWorldScale(this.radius);
    this.controls.minDistance = this.radius * 0.6;
    this.controls.maxDistance = this.radius * 14;
    this.camera.near = this.radius * 0.02;
    this.camera.far = this.radius * 120;
    this.camera.updateProjectionMatrix();
    this.followTarget = null;
    this.labelLayer.replaceChildren();
    this.labels = [];
    this.view('iso', false);
  }

  private setWorldScale(r: number) {
    const cell = r < 0.45 ? 0.1 : 0.25;
    const size = Math.max(5, Math.ceil((r * 30) / cell) * cell);
    this.floor.scale.set(size * 3, size * 3, 1);
    if (this.grid) { this.scene.remove(this.grid); this.grid.geometry.dispose(); (this.grid.material as THREE.Material).dispose(); }
    const c = this.dark ? THEME.dark : THEME.light;
    this.grid = new THREE.GridHelper(size, Math.round(size / cell), c.major, c.minor);
    const gm = this.grid.material as THREE.Material;
    gm.transparent = true; gm.opacity = 0.45; gm.depthWrite = false;
    this.grid.position.y = 0.0005;
    this.scene.add(this.grid);
    const s = this.sun.shadow.camera;
    const ext = Math.max(r * 3, 1.2);
    Object.assign(s, { left: -ext, right: ext, top: ext, bottom: -ext, near: 0.05, far: ext * 8 });
    s.updateProjectionMatrix();
  }

  private placeSun(target: THREE.Vector3) {
    const d = Math.max(this.radius * 6, 2.5);
    this.sun.position.set(target.x + d * 0.5, d, target.z + d * 0.35);
    this.sun.target.position.copy(target);
  }

  private viewDistance() {
    const fov = (this.camera.fov * Math.PI) / 180;
    const aspect = Math.max(0.6, Math.min(1.6, this.camera.aspect));
    return (this.radius / Math.sin(fov / 2)) * 1.08 * (aspect < 1 ? 1.25 / aspect : 1);
  }

  view(preset: ViewPreset, animate = true) {
    const target = this.followTarget ? this.followTarget.clone().setY(this.center.y) : this.center.clone();
    const pos = target.clone().addScaledVector(VIEW_DIR[preset], this.viewDistance());
    this.moveCamera(pos, target, animate);
  }

  zoomToPart(part: Part) {
    const box = new THREE.Box3();
    part.nodes.forEach((n) => { if (n.obj.visible) box.expandByObject(n.obj); });
    if (box.isEmpty()) return;
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const fov = (this.camera.fov * Math.PI) / 180;
    const dist = Math.max(this.controls.minDistance, (Math.max(sphere.radius, this.radius * 0.12) / Math.sin(fov / 2)) * 1.6);
    this.moveCamera(sphere.center.clone().addScaledVector(dir, dist), sphere.center, true);
  }

  moveCamera(pos: THREE.Vector3, target: THREE.Vector3, animate = true) {
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.tween = null;
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      return;
    }
    this.tween = { from: [this.camera.position.clone(), this.controls.target.clone()], to: [pos, target], t: 0, dur: 0.7 };
  }

  /** Keep the camera on a moving machine (driving, walking, flying); null to stop. */
  follow(target: THREE.Vector3 | null) {
    if (!target) { this.followTarget = null; return; }
    if (!this.followTarget) this.followTarget = target.clone();
    const before = this.followTarget.clone();
    this.followTarget.lerp(target, 0.12);
    const delta = this.followTarget.clone().sub(before);
    if (!this.tween) {
      this.controls.target.add(delta);
      this.camera.position.add(delta);
    }
  }

  setAutoRotate(on: boolean) { this.controls.autoRotate = on; }

  // ---------- highlighting ----------
  private hiMaterial(mat: THREE.Material) {
    let h = this.hiMats.get(mat);
    if (!h) {
      const c = (mat as THREE.MeshStandardMaterial).clone();
      c.emissive = new THREE.Color(this.dark ? THEME.dark.hi : THEME.light.hi);
      c.emissiveIntensity = this.dark ? 0.55 : 0.45;
      h = c;
      this.hiMats.set(mat, h);
    }
    return h;
  }

  private paint(partId: string, on: boolean) {
    const part = this.machine?.parts.find((p) => p.id === partId);
    if (!part) return;
    for (const mesh of part.meshes) {
      if (on) {
        if (!mesh.userData.mat) mesh.userData.mat = mesh.material;
        mesh.material = this.hiMaterial(mesh.userData.mat as THREE.Material);
      } else if (mesh.userData.mat) {
        mesh.material = mesh.userData.mat as THREE.Material;
      }
    }
  }

  /** Highlight a part; `ms` > 0 makes it a short pulse. */
  highlight(partId: string, ms = 0) {
    this.highlighted.set(partId, ms > 0 ? performance.now() + ms : Infinity);
    this.paint(partId, true);
  }

  unhighlight(partId: string) {
    this.highlighted.delete(partId);
    if (partId !== this.hoverId) this.paint(partId, false);
  }

  clearHighlights() {
    for (const id of [...this.highlighted.keys()]) this.unhighlight(id);
    if (this.hoverId) { this.paint(this.hoverId, false); this.hoverId = null; }
  }

  // ---------- picking ----------
  private bindPointer() {
    const el = this.renderer.domElement;
    let down: { x: number; y: number } | null = null;
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const id = this.pick(e);
      if (id !== this.hoverId) {
        if (this.hoverId && !this.highlighted.has(this.hoverId)) this.paint(this.hoverId, false);
        this.hoverId = id;
        if (id) this.paint(id, true);
        el.style.cursor = id ? 'pointer' : '';
      }
      this.onHover(id, e.offsetX, e.offsetY);
    });
    el.addEventListener('pointerleave', () => {
      if (this.hoverId && !this.highlighted.has(this.hoverId)) this.paint(this.hoverId, false);
      this.hoverId = null;
      this.onHover(null, 0, 0);
    });
    el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointerup', (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved < 6) this.onPick(this.pick(e));
    });
  }

  private pick(e: PointerEvent): string | null {
    if (!this.machine) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.machine.root, true);
    for (const h of hits) {
      const id = h.object.userData.partId as string | undefined;
      if (id && isShown(h.object)) return id;
    }
    return null;
  }

  // ---------- labels ----------
  setLabels(on: boolean, text?: (p: Part) => string) {
    this.labelLayer.replaceChildren();
    this.labels = [];
    if (!on || !this.machine) return;
    const name = text ?? ((p: Part) => p.id);
    for (const part of this.machine.parts) {
      const node = part.nodes[0];
      if (!node) continue;
      const box = new THREE.Box3();
      node.obj.updateMatrixWorld(true);
      box.expandByObject(node.obj);
      const anchor = node.obj.worldToLocal(box.getCenter(new THREE.Vector3()));
      const el = document.createElement('span');
      el.className = 'lab-label';
      el.textContent = name(part);
      this.labelLayer.append(el);
      this.labels.push({ part, el, anchor });
    }
  }

  private drawLabels() {
    if (!this.labels.length) return;
    const w = this.stage.clientWidth, h = this.stage.clientHeight;
    const v = new THREE.Vector3();
    for (const { part, el, anchor } of this.labels) {
      const node = part.nodes[0].obj;
      v.copy(anchor);
      node.localToWorld(v);
      v.project(this.camera);
      const show = isShown(node) && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      el.hidden = !show;
      if (show) el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -130%)`;
    }
  }

  // ---------- theme ----------
  private applyTheme() {
    this.dark = document.documentElement.dataset.theme === 'dark';
    const c = this.dark ? THEME.dark : THEME.light;
    this.scene.background = new THREE.Color(c.bg);
    (this.floor.material as THREE.MeshStandardMaterial).color.setHex(c.floor);
    this.hemi.intensity = this.dark ? 1.1 : 1.5;
    this.hemi.groundColor.setHex(this.dark ? 0x1a2230 : 0xd9cfb8);
    this.hiMats.forEach((m) => m.dispose());
    this.hiMats.clear();
    // re-apply current highlights with the new colour
    const ids = new Set([...this.highlighted.keys(), ...(this.hoverId ? [this.hoverId] : [])]);
    this.machine?.parts.forEach((p) => p.meshes.forEach((mesh) => { if (mesh.userData.mat) mesh.material = mesh.userData.mat; }));
    ids.forEach((id) => this.paint(id, true));
    if (this.machine) this.setWorldScale(this.radius);
  }

  get isDark() { return this.dark; }
  get size() { return this.radius; }

  // ---------- loop ----------
  private resize() {
    const w = this.stage.clientWidth, h = this.stage.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private sync() {
    const should = this.visible && !document.hidden;
    if (should && !this.running) {
      this.running = true;
      this.last = performance.now();
      this.renderer.setAnimationLoop((t) => this.frame(t));
    } else if (!should && this.running) {
      this.running = false;
      this.renderer.setAnimationLoop(null);
    }
  }

  start() { this.sync(); }

  private frame(now: number) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      const e = tw.t < 0.5 ? 4 * tw.t ** 3 : 1 - (-2 * tw.t + 2) ** 3 / 2;
      this.camera.position.lerpVectors(tw.from[0], tw.to[0], e);
      this.controls.target.lerpVectors(tw.from[1], tw.to[1], e);
      if (tw.t >= 1) this.tween = null;
    }
    for (const [id, until] of this.highlighted) if (now > until) this.unhighlight(id);
    this.onFrame(dt);
    this.placeSun(this.followTarget ?? this.center);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.drawLabels();
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.controls.dispose();
    this.renderer.dispose();
  }
}

function isShown(o: THREE.Object3D | null): boolean {
  for (let n = o; n; n = n.parent) if (!n.visible) return false;
  return true;
}
