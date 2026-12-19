/** Small DOM helpers shared by the mode panels. */
import type { Control, State } from '../types';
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
