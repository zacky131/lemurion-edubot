/**
 * Mode 8 — Parts (Komponen). A catalog of flippable cards for the selected machine, synced with the
 * 3D model both ways: hovering or opening a card lights the part up; clicking a part in 3D flips and
 * scrolls to its card. Front = what it is; back = why it sits there, its spec and ROS 2 topic.
 */
import type { LabApp, LabMode } from '../app';
import type { Category, Part } from '../types';
import { sound } from '../sound';
import { el } from './ui';

export function partsMode(): LabMode {
  let app: LabApp;
  let ac = new AbortController();
  const cards = new Map<string, HTMLElement>();
  let selected: string | null = null;
  let filter: Category | 'all' = 'all';
  let query = '';
  let grid: HTMLElement, count: HTMLElement, search: HTMLInputElement;
  let chipBtns: [string, HTMLButtonElement][] = [];

  function setFilter(k: Category | 'all') {
    filter = k;
    chipBtns.forEach(([kk, b]) => b.setAttribute('aria-pressed', String(kk === k)));
    applyFilter();
  }

  function select(pid: string | null, scroll = false) {
    if (selected && selected !== pid) app.scene.unhighlight(selected);
    selected = pid;
    if (pid) app.scene.highlight(pid);
    cards.forEach((c, id) => c.classList.toggle('is-sel', id === pid));
    if (pid && scroll) cards.get(pid)?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  function flip(card: HTMLElement, on?: boolean) {
    const now = on ?? !card.classList.contains('is-flipped');
    card.classList.toggle('is-flipped', now);
    card.setAttribute('aria-expanded', String(now));
    sound.tick();
  }

  function card(p: Part) {
    const t = app.t.catalog;
    const [name, summary, why] = app.t.parts[p.id] ?? [p.id, '', ''];
    const zoom = el('button', { type: 'button', class: 'lab-btn', text: t.zoom });
    zoom.addEventListener('click', (e) => { e.stopPropagation(); select(p.id); app.scene.zoomToPart(p); });
    const back = el('button', { type: 'button', class: 'lab-btn', text: t.flipBack });
    back.addEventListener('click', (e) => { e.stopPropagation(); flip(c, false); c.focus(); });
    const c = el('div', { class: 'pc', tabindex: 0, role: 'button', 'aria-expanded': 'false', 'data-cat': p.category },
      el('div', { class: 'pc-inner' },
        el('div', { class: 'pc-face pc-front' },
          el('div', { class: 'pc-top' }, el('span', { class: 'lab-cat', 'data-cat': p.category, text: app.t.cat[p.category] }),
            el('span', { class: 'pc-step mono', text: t.step(p.step) })),
          el('h4', { text: name }),
          el('p', { text: summary }),
          el('p', { class: 'pc-spec mono', text: p.spec }),
          el('span', { class: 'pc-more', text: t.flip })),
        el('div', { class: 'pc-face pc-back' },
          el('h4', { text: name }),
          el('p', { class: 'pc-why-h', text: t.why }),
          el('p', { text: why }),
          p.topic ? el('p', { class: 'pc-topic' }, `${t.topic}: `, el('code', { text: p.topic })) : null,
          el('div', { class: 'lab-presets' }, zoom, back))));
    c.addEventListener('click', () => { flip(c); select(p.id); }, { signal: ac.signal });
    c.addEventListener('keydown', (e) => {
      if (e.target !== c) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(c); select(p.id); }
    }, { signal: ac.signal });
    c.addEventListener('mouseenter', () => { if (selected !== p.id) app.scene.highlight(p.id, 700); }, { signal: ac.signal });
    c.addEventListener('focus', () => { if (selected !== p.id) app.scene.highlight(p.id, 700); }, { signal: ac.signal });
    return c;
  }

  function applyFilter() {
    const q = query.trim().toLowerCase();
    let shown = 0;
    for (const p of app.machine.parts) {
      const [name, summary] = app.t.parts[p.id] ?? [p.id, ''];
      const hit = (filter === 'all' || p.category === filter) && (!q || `${name} ${summary} ${p.spec} ${p.topic ?? ''}`.toLowerCase().includes(q));
      const c = cards.get(p.id)!;
      c.hidden = !hit;
      if (hit) shown++;
    }
    count.textContent = app.t.catalog.count(shown, app.machine.parts.length);
  }

  return {
    id: 'parts',
    enter(a, panel) {
      app = a;
      ac = new AbortController();
      cards.clear();
      selected = null;
      filter = 'all';
      query = '';
      const t = app.t.catalog;
      panel.replaceChildren();
      panel.append(el('header', { class: 'lab-panel-head' }, el('h2', { text: t.title }), el('p', { text: t.intro })));

      search = el('input', { type: 'search', class: 'lab-search', placeholder: t.search, 'aria-label': t.search }) as HTMLInputElement;
      search.addEventListener('input', () => { query = search.value; applyFilter(); }, { signal: ac.signal });
      const cats = [...new Set(app.machine.parts.map((p) => p.category))];
      const chips = el('div', { class: 'lab-subtabs', role: 'group', 'aria-label': t.filter });
      chipBtns = [];
      for (const k of ['all', ...cats] as const) {
        const b = el('button', { type: 'button', text: k === 'all' ? t.all : app.t.cat[k as Category] }) as HTMLButtonElement;
        b.setAttribute('aria-pressed', String(k === 'all'));
        b.addEventListener('click', () => { setFilter(k as Category | 'all'); sound.tick(); }, { signal: ac.signal });
        chipBtns.push([k, b]);
        chips.append(b);
      }
      const flipAll = el('button', { type: 'button', class: 'lab-btn', text: t.flipAll });
      flipAll.addEventListener('click', () => {
        const anyFront = [...cards.values()].some((c) => !c.hidden && !c.classList.contains('is-flipped'));
        cards.forEach((c) => { if (!c.hidden) { c.classList.toggle('is-flipped', anyFront); c.setAttribute('aria-expanded', String(anyFront)); } });
        sound.tick();
      }, { signal: ac.signal });
      count = el('span', { class: 'pc-count mono', 'aria-live': 'polite' });
      grid = el('div', { class: 'pc-grid' });
      for (const p of [...app.machine.parts].sort((x, y) => x.step - y.step)) {
        const c = card(p);
        cards.set(p.id, c);
        grid.append(c);
      }
      panel.append(el('section', { class: 'lab-sec' },
        el('div', { class: 'pc-tools' }, search, flipAll),
        chips,
        el('p', { class: 'lab-hint', text: t.hint }, ' ', count),
        grid));
      applyFilter();

      const focus = app.focusPart;
      app.focusPart = null;
      if (focus && cards.has(focus)) {
        flip(cards.get(focus)!, true);
        requestAnimationFrame(() => select(focus, true));
      }
    },
    pick(pid) {
      if (!pid) { select(null); return true; }
      const c = cards.get(pid);
      if (!c) return false;
      if (c.hidden) { query = ''; search.value = ''; setFilter('all'); }
      flip(c, true);
      select(pid, true);
      return true;
    },
    exit() {
      ac.abort();
      if (selected) app.scene.unhighlight(selected);
    },
  };
}
