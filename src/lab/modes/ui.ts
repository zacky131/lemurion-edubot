/** Small DOM helpers shared by the mode panels. */
import type { Control, Lang, State } from '../types';
import type { LabStrings } from '../i18n/id';

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, attrs: Record<string, string | boolean | number> = {}, ...kids: (Node | string | null | false)[]
) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false) continue;
    if (k === 'class') e.className = String(v);
    else if (k === 'text') e.textContent = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids) if (kid !== null && kid !== false) e.append(kid);
  return e;
}

export function section(title?: string, ...kids: (Node | string | null | false)[]) {
  return el('section', { class: 'lab-sec' }, title ? el('h3', { text: title }) : null, ...kids);
}

/**
 * Render Explore-style controls. Writes into `state` and calls onChange; returns a function
 * that re-syncs the widgets from `state` (after a preset or a reset).
 */
export function renderControls(t: LabStrings, host: HTMLElement, controls: Control[], state: State, onChange: () => void) {
  const syncers: (() => void)[] = [];
  const label = (key: string) => (t.controls as Record<string, string>)[key] ?? key;
  const opt = (key: string) => (t.options as Record<string, string>)[key] ?? key;

  for (const c of controls) {
    if (c.type === 'slider') {
      const id = `lab-${c.key}`;
      const out = el('output', { for: id, class: 'mono' });
      const input = el('input', { type: 'range', id, min: c.min, max: c.max, step: c.step }) as HTMLInputElement;
      const sync = () => { input.value = String(state[c.key] ?? c.value); out.textContent = `${input.value}${c.unit}`; };
      input.addEventListener('input', () => { state[c.key] = Number(input.value); out.textContent = `${input.value}${c.unit}`; onChange(); });
      syncers.push(sync);
      host.append(el('div', { class: 'lab-slider' }, el('label', { for: id, text: label(c.key) }), out, input));
    } else if (c.type === 'choice') {
      const group = el('div', { class: 'lab-seg', role: 'group', 'aria-label': label(c.key) });
      const btns = c.options.map((o) => {
        const b = el('button', { type: 'button', text: opt(o) }) as HTMLButtonElement;
        b.addEventListener('click', () => { state[c.key] = o; sync(); onChange(); });
        group.append(b);
        return [o, b] as const;
      });
      const sync = () => btns.forEach(([o, b]) => b.setAttribute('aria-pressed', String((state[c.key] ?? c.value) === o)));
      syncers.push(sync);
      host.append(el('div', { class: 'lab-field' }, el('span', { class: 'lab-field-label', text: label(c.key) }), group));
    } else if (c.type === 'presets') {
      const row = el('div', { class: 'lab-presets' });
      for (const [name, values] of Object.entries(c.options)) {
        const b = el('button', { type: 'button', class: 'lab-btn', text: opt(name) });
        b.addEventListener('click', () => { Object.assign(state, values); syncers.forEach((s) => s()); onChange(); });
        row.append(b);
      }
      const title = c.key === 'flight' ? t.controls.flightPresets : label(c.key);
      host.append(el('div', { class: 'lab-field' }, el('span', { class: 'lab-field-label', text: title }), row));
    } else if (c.type === 'toggle') {
      const input = el('input', { type: 'checkbox' }) as HTMLInputElement;
      const sync = () => { input.checked = Boolean(state[c.key] ?? c.value); };
      input.addEventListener('change', () => { state[c.key] = input.checked; onChange(); });
      syncers.push(sync);
      host.append(el('label', { class: 'lab-check' }, input, ` ${label(c.key)}`));
    }
  }
  const syncAll = () => syncers.forEach((s) => s());
  syncAll();
  return syncAll;
}

// ---------- bilingual data, SVG, sub-tabs, canvases (Checkpoint 2+) ----------

/** [Bahasa Indonesia, English] — used for per-item data that lives next to the numbers it explains. */
export type Pair = [string, string];
export const tr = (lang: Lang, p: Pair | string) => (typeof p === 'string' ? p : p[lang === 'en' ? 1 : 0]);

const SVGNS = 'http://www.w3.org/2000/svg';
export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K, attrs: Record<string, string | number> = {}, ...kids: (Node | string | null | false)[]
) {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') e.textContent = String(v); else e.setAttribute(k, String(v));
  }
  for (const kid of kids) if (kid !== null && kid !== false) e.append(kid);
  return e;
}

/** Remembered sub-tab per mode, so switching machine (which re-enters the mode) keeps the view. */
const remembered = new Map<string, string>();
export function subTabs(key: string, items: [string, string][], onPick: (id: string) => void) {
  const nav = el('div', { class: 'lab-subtabs', role: 'tablist' });
  let cur = remembered.get(key);
  if (!cur || !items.some(([id]) => id === cur)) cur = items[0][0];
  const btns = items.map(([id, label]) => {
    const b = el('button', { type: 'button', role: 'tab', text: label }) as HTMLButtonElement;
    b.addEventListener('click', () => pick(id));
    nav.append(b);
    return [id, b] as const;
  });
  function pick(id: string) {
    cur = id;
    remembered.set(key, id);
    btns.forEach(([bid, b]) => b.setAttribute('aria-selected', String(bid === id)));
    onPick(id);
  }
  queueMicrotask(() => pick(cur!));
  return nav;
}

/** Site colours for canvas drawing; refreshed when the theme flips. */
const COLOR_VARS = ['--ink', '--ink-2', '--ink-3', '--line', '--line-strong', '--paper', '--paper-2', '--card',
  '--brand', '--accent', '--accent-bright', '--c-pub', '--c-sub', '--c-msg', '--screen', '--screen-ink', '--font-mono', '--font-sans'] as const;
export type Palette = Record<(typeof COLOR_VARS)[number], string>;
function readPalette(): Palette {
  const cs = getComputedStyle(document.documentElement);
  return Object.fromEntries(COLOR_VARS.map((v) => [v, cs.getPropertyValue(v).trim()])) as Palette;
}

export interface Plot {
  cv: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  readonly w: number;
  readonly h: number;
  redraw(): void;
  /** Pointer position in CSS pixels of the canvas. */
  at(e: PointerEvent | MouseEvent): { x: number; y: number };
}

/** A crisp (devicePixelRatio-aware) canvas that keeps an aspect ratio and redraws on resize/theme. */
export function plot(host: HTMLElement, aspect: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number, c: Palette) => void,
  signal: AbortSignal, label = ''): Plot {
  const cv = el('canvas', { class: 'lab-plot', role: 'img', 'aria-label': label }) as HTMLCanvasElement;
  host.append(cv);
  const ctx = cv.getContext('2d')!;
  let w = 0, h = 0, pal = readPalette();
  const redraw = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = cv.clientWidth || 300;
    h = Math.round(w * aspect);
    if (cv.style.height !== `${h}px`) cv.style.height = `${h}px`;
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h, pal);
  };
  const ro = new ResizeObserver(() => redraw());
  ro.observe(cv);
  const mo = new MutationObserver(() => { pal = readPalette(); redraw(); });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  signal.addEventListener('abort', () => { ro.disconnect(); mo.disconnect(); });
  return {
    cv, ctx, redraw,
    get w() { return w; },
    get h() { return h; },
    at(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; },
  };
}

/** Labelled range slider bound to a callback; returns the input. */
export function slider(label: string, min: number, max: number, step: number, value: number, fmt: (v: number) => string,
  onInput: (v: number) => void, signal: AbortSignal) {
  const id = `lab-s-${Math.random().toString(36).slice(2, 8)}`;
  const out = el('output', { for: id, class: 'mono', text: fmt(value) });
  const input = el('input', { type: 'range', id, min, max, step, value }) as HTMLInputElement;
  input.addEventListener('input', () => { const v = Number(input.value); out.textContent = fmt(v); onInput(v); }, { signal });
  const wrap = el('div', { class: 'lab-slider' }, el('label', { for: id, text: label }), out, input);
  return Object.assign(wrap, {
    input,
    set(v: number) { input.value = String(v); out.textContent = fmt(v); },
  });
}
