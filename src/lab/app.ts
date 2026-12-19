/**
 * 3D Robotics Lab controller. The Astro page renders the shell (bar, machine pills, mode tabs,
 * stage, panel); this wires it up: URL state, machine/mode switching, HUD, tooltip, inspector,
 * labels, theme, sound. Modes own the right-hand panel and may add props to the scene.
 */
import * as THREE from 'three';
import { SceneManager, type ViewPreset } from './scene/SceneManager';
import { BUILDERS } from './machines';
import { DEFAULT_MACHINE, DEFAULT_MODE, MACHINE_ORDER, MODE_ORDER } from './catalog';
import { MODES, type ModeFactory } from './modes';
import { sound } from './sound';
import { bridgeStrip } from './bridge';
import { lacak } from '../scripts/lacak';
import id from './i18n/id';
import en from './i18n/en';
import type { Lang, Machine, MachineId, ModeId, Part, State } from './types';

export interface LabMode {
  id: ModeId;
  enter(app: LabApp, panel: HTMLElement): void;
  exit(): void;
  frame?(dt: number): void;
  /** Per-part visibility and explode amount; omit to show everything with the HUD's explode. */
  partState?(part: Part): { visible: boolean; explode: number };
  /** May the machine drive / walk / fly in this mode? */
  allowsMotion?: boolean;
  /** A part was clicked in 3D; return true to consume it (no inspector card). */
  pick?(partId: string | null): boolean;
  /** Hide part names (tooltip, labels) while the mode runs, e.g. a game that asks for them. */
  hideNames?: boolean;
}

export class LabApp {
  readonly lang: Lang;
  readonly t: typeof id;
  readonly scene: SceneManager;
  machine!: Machine;
  machineId: MachineId = DEFAULT_MACHINE;
  modeId: ModeId = DEFAULT_MODE;
  mode: LabMode | null = null;
  state: State = {};
  /** Ground pose in the ROS plane: x forward, y left, th = heading (rad). */
  pose = { x: 0, y: 0, th: 0 };
  motion = { v: 0, w: 0 };
  explode = 0;
  labelsOn = false;
  /** Part to open first when entering the Parts mode (set by the inspector's "Open in Parts"). */
  focusPart: string | null = null;
  private $: <T extends HTMLElement = HTMLElement>(s: string) => T;
  private panel: HTMLElement;
  private inspected: string | null = null;
  private trackTimer = 0;
  private loadToken = 0;

  constructor(private root: HTMLElement) {
    this.lang = root.dataset.lang === 'en' ? 'en' : 'id';
    this.t = this.lang === 'en' ? en : id;
    this.$ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector(s) as T;
    this.panel = this.$('[data-lab-panel]');
    this.scene = new SceneManager(this.$('[data-lab-stage]'), this.$('[data-lab-labels]'));
    this.scene.onFrame = (dt) => this.frame(dt);
    this.scene.onHover = (pid, x, y) => this.tooltip(pid, x, y);
    this.scene.onPick = (pid) => { if (!this.mode?.pick?.(pid)) this.inspect(pid); };
  }

  start() {
    const q = new URLSearchParams(location.search);
    const m = q.get('machine') as MachineId | null;
    const md = q.get('mode') as ModeId | null;
    this.machineId = m && MACHINE_ORDER.includes(m) ? m : DEFAULT_MACHINE;
    this.modeId = md && MODE_ORDER.includes(md) ? md : DEFAULT_MODE;
    this.bindChrome();
    void this.load();
    this.$('[data-lab-loading]').hidden = true;
    this.scene.start();
  }

  // ---------- machine & mode ----------
  /** (Re)build the current machine and (re)enter the current mode: a clean slate. */
  private async load() {
    const token = ++this.loadToken;
    this.mode?.exit();
    this.mode = null;
    if (this.machine) this.machine.dispose();
    this.machine = BUILDERS[this.machineId]();
    this.state = this.machine.defaults();
    this.pose = { x: 0, y: 0, th: 0 };
    this.motion = { v: 0, w: 0 };
    this.scene.setMachine(this.machine);
    this.scene.setLabels(false);
    this.closeInspector();
    this.paintChrome();
    let make: ModeFactory;
    try {
      make = await (MODES[this.modeId] ?? MODES[DEFAULT_MODE]!)();
    } catch {
      // offline or a stale deploy: the chunk could not be fetched
      if (token === this.loadToken) this.panel.replaceChildren(Object.assign(document.createElement('p'), { className: 'lab-hint', textContent: this.t.loadFailed }));
      return;
    }
    if (token !== this.loadToken) return;   // the reader switched again while the chunk was loading
    this.mode = make();
    this.mode.enter(this, this.panel);
    this.panel.append(bridgeStrip(this.lang, this.machineId, this.modeId));
    this.applyLabels();
    this.paintChrome();
  }

  /** Rebuild the machine in its home pose and restart the current mode. */
  reload() { void this.load(); }

  setMachine(mid: MachineId) {
    if (mid === this.machineId) return;
    this.machineId = mid;
    sound.tick();
    void this.load();
  }

  setMode(mid: ModeId) {
    if (mid === this.modeId || !MODE_ORDER.includes(mid)) return;
    this.modeId = mid;
    sound.tick();
    void this.load();
  }

  /** Switch machine and mode in one load (links from the quiz and the compare table). */
  goTo(machine: MachineId, mode: ModeId) {
    if (!MODE_ORDER.includes(mode)) return;
    this.machineId = machine;
    this.modeId = mode;
    sound.tick();
    void this.load();
  }

  // ---------- per frame ----------
  private frame(dt: number) {
    const mode = this.mode;
    mode?.frame?.(dt);
    const self = this.machine.animate(dt, this.state, this.motion);
    if (mode?.allowsMotion && self) {
      const [fwd, right] = self.move ?? [0, 0];
      const c = Math.cos(this.pose.th), s = Math.sin(this.pose.th);
      this.pose.x += fwd * c + right * s;
      this.pose.y += fwd * s - right * c;
      this.pose.th += self.turn ?? 0;
    }
    const r = this.machine.root;
    r.position.set(this.pose.x, 0, -this.pose.y);
    r.rotation.y = this.pose.th;
    for (const part of this.machine.parts) {
      const ps = mode?.partState?.(part) ?? { visible: true, explode: this.explode };
      for (const n of part.nodes) {
        n.obj.visible = ps.visible;
        n.obj.position.copy(n.base).addScaledVector(n.explode, ps.explode);
      }
    }
    if (mode?.allowsMotion) {
      const h = (this.machine.focusHeight?.() ?? 0) + this.scene.size * 0.5;
      this.scene.follow(new THREE.Vector3(this.pose.x, h, -this.pose.y));
    }
  }

  /** Labels follow the HUD checkbox unless the mode hides names. */
  applyLabels() {
    const on = this.labelsOn && !this.mode?.hideNames;
    this.scene.setLabels(on, (p) => this.partName(p.id));
  }

  // ---------- text helpers ----------
  partName(pid: string) { return this.t.parts[pid]?.[0] ?? pid; }
  part(pid: string) { return this.machine.parts.find((p) => p.id === pid); }

  // ---------- chrome: bar, tabs, HUD ----------
  private bindChrome() {
    this.root.querySelectorAll<HTMLAnchorElement>('[data-machine]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      this.setMachine(a.dataset.machine as MachineId);
    }));
    this.root.querySelectorAll<HTMLAnchorElement>('[data-mode]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      this.setMode(a.dataset.mode as ModeId);
    }));

    const snd = this.$<HTMLButtonElement>('[data-lab-sound]');
    const paintSound = () => {
      snd.setAttribute('aria-pressed', String(sound.on));
      snd.title = sound.on ? this.t.soundOn : this.t.soundOff;
      snd.setAttribute('aria-label', snd.title);
    };
    snd.addEventListener('click', () => { sound.set(!sound.on); paintSound(); });
    paintSound();

    this.$('[data-lab-theme]').addEventListener('click', () => {
      const html = document.documentElement;
      const dark = html.dataset.theme !== 'dark';
      if (dark) html.dataset.theme = 'dark'; else delete html.dataset.theme;
      try { localStorage.setItem('rtl-theme', dark ? 'dark' : 'light'); } catch { /* storage blocked */ }
      sound.tick();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.addEventListener('click', () => { this.scene.view(b.dataset.view as ViewPreset); sound.tick(); }));
    const rot = this.$<HTMLInputElement>('[data-autorotate]');
    rot.addEventListener('change', () => this.scene.setAutoRotate(rot.checked));
    const ex = this.$<HTMLInputElement>('[data-explode]');
    ex.addEventListener('input', () => { this.explode = Number(ex.value) / 100 * 0.75; });
    const lb = this.$<HTMLInputElement>('[data-labels]');
    lb.addEventListener('change', () => {
      this.labelsOn = lb.checked;
      this.applyLabels();
    });
    this.$('[data-reset]').addEventListener('click', () => {
      ex.value = '0'; this.explode = 0;
      rot.checked = false; this.scene.setAutoRotate(false);
      lb.checked = false; this.labelsOn = false; this.scene.setLabels(false);
      this.closeInspector();
      void this.load();
    });

    const insp = this.$('[data-lab-inspector]');
    insp.querySelector('[data-close]')!.addEventListener('click', () => this.closeInspector());
    insp.querySelector('[data-zoom]')!.addEventListener('click', () => {
      const p = this.inspected && this.part(this.inspected);
      if (p) this.scene.zoomToPart(p);
    });
    const openParts = insp.querySelector<HTMLButtonElement>('[data-open-parts]')!;
    openParts.hidden = !MODE_ORDER.includes('parts');
    openParts.addEventListener('click', () => {
      this.focusPart = this.inspected;
      if (this.modeId === 'parts') this.reload(); else this.setMode('parts');
    });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.closeInspector(); });
  }

  /** Reflect machine/mode in the bar, tabs, HUD title, URL and language links. */
  private paintChrome() {
    this.root.querySelectorAll<HTMLElement>('[data-machine]').forEach((a) =>
      a.setAttribute('aria-current', String(a.dataset.machine === this.machineId)));
    this.root.querySelectorAll<HTMLElement>('[data-mode]').forEach((a) =>
      a.setAttribute('aria-current', String(a.dataset.mode === this.modeId)));
    // keep the active machine pill and mode tab visible in their horizontally scrolling strips
    for (const sel of ['.lab-machines', '.lab-modes']) {
      const strip = this.$(sel);
      const cur = strip?.querySelector<HTMLElement>('[aria-current="true"]');
      if (!strip || !cur) continue;
      const s = strip.getBoundingClientRect(), c = cur.getBoundingClientRect();
      if (c.left < s.left) strip.scrollLeft -= s.left - c.left + 12;
      else if (c.right > s.right) strip.scrollLeft += c.right - s.right + 12;
    }
    const m = this.t.machines[this.machineId];
    this.$('[data-lab-title]').textContent = m.long;
    this.$('[data-lab-count]').textContent = this.t.partCount(this.machine.parts.length);
    this.$<HTMLInputElement>('[data-explode]').disabled = !!this.mode?.partState;
    const qs = `?machine=${this.machineId}&mode=${this.modeId}`;
    history.replaceState(null, '', location.pathname + qs);
    this.root.querySelectorAll<HTMLAnchorElement>('[data-lab-lang]').forEach((a) => { a.href = `/${a.dataset.labLang}/lab/${qs}`; });
    document.querySelectorAll<HTMLAnchorElement>('.lang-switch a').forEach((a) => {
      a.href = `/${a.getAttribute('hreflang')}/lab/${qs}`;
    });
    clearTimeout(this.trackTimer);
    this.trackTimer = window.setTimeout(() => lacak('lab', { machine: this.machineId, mode: this.modeId }), 1500);
  }

  // ---------- tooltip & inspector ----------
  private tooltip(pid: string | null, x: number, y: number) {
    const tip = this.$('[data-lab-tip]');
    if (!pid || this.mode?.hideNames) { tip.hidden = true; return; }
    tip.hidden = false;
    tip.textContent = this.partName(pid);
    tip.style.transform = `translate(${x + 14}px, ${y + 14}px)`;
  }

  inspect(pid: string | null) {
    if (!pid) { this.closeInspector(); return; }
    const part = this.part(pid);
    if (!part) return;
    if (this.inspected && this.inspected !== pid) this.scene.unhighlight(this.inspected);
    this.inspected = pid;
    this.scene.highlight(pid);
    const [name, summary] = this.t.parts[pid] ?? [pid, ''];
    const card = this.$('[data-lab-inspector]');
    card.querySelector('[data-name]')!.textContent = name;
    const cat = card.querySelector<HTMLElement>('[data-cat]')!;
    cat.textContent = this.t.cat[part.category];
    cat.dataset.cat = part.category;
    card.querySelector('[data-summary]')!.textContent = summary;
    card.querySelector('[data-spec]')!.textContent = part.spec;
    const topic = card.querySelector<HTMLElement>('[data-topic-row]')!;
    topic.hidden = !part.topic;
    topic.querySelector('code')!.textContent = part.topic ?? '';
    card.hidden = false;
    sound.tick();
    document.dispatchEvent(new CustomEvent('lab:inspect', { detail: pid }));
  }

  closeInspector() {
    if (this.inspected) this.scene.unhighlight(this.inspected);
    this.inspected = null;
    this.$('[data-lab-inspector]').hidden = true;
  }
}

export function start() {
  const root = document.querySelector<HTMLElement>('[data-lab]');
  if (!root) return;
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) {
    const loading = root.querySelector<HTMLElement>('[data-lab-loading]');
    if (loading) loading.textContent = (root.dataset.lang === 'en' ? en : id).noWebgl;
    return;
  }
  new LabApp(root).start();
}
