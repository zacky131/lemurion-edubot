/**
 * Live ROS 2 graph of the courier robot from Modul 2, Part A.
 * Messages flow as dots from publisher → topic → subscriber. Click a node to stop it
 * (like Ctrl+C): every node waiting for its topic stops publishing too.
 * Colours follow the site's concept colours: node teal, topic amber.
 */
type Lang = 'id' | 'en';
const T = {
  id: {
    hint: 'Klik sebuah node untuk mematikannya (seperti Ctrl+C), klik lagi untuk menyalakan.',
    ok: 'Semua node hidup. Robot berjalan sambil menghindari rintangan.',
    waiting: (n: string, topic: string) => `${n} menunggu pesan di ${topic} — tidak ada publisher.`,
    stopped: 'driver_motor tidak menerima /cmd_vel → robot berhenti.',
    all: 'Nyalakan semua',
  },
  en: {
    hint: 'Click a node to stop it (like Ctrl+C), click again to start it.',
    ok: 'All nodes are running. The robot drives while avoiding obstacles.',
    waiting: (n: string, topic: string) => `${n} is waiting for messages on ${topic} — no publisher.`,
    stopped: 'driver_motor receives no /cmd_vel → the robot stops.',
    all: 'Start all',
  },
};

interface NodeDef { id: string; x: number; y: number; subs: string[]; pubs: string[] }
const NODES: NodeDef[] = [
  { id: 'driver_lidar', x: 10, y: 30, subs: [], pubs: ['/scan'] },
  { id: 'driver_kamera', x: 10, y: 210, subs: [], pubs: ['/image'] },
  { id: 'pendeteksi_aruco', x: 300, y: 210, subs: ['/image'], pubs: ['/target'] },
  { id: 'penghindar_rintangan', x: 300, y: 30, subs: ['/scan', '/target'], pubs: ['/cmd_vel'] },
  { id: 'driver_motor', x: 620, y: 30, subs: ['/cmd_vel'], pubs: [] },
];
const TOPICS: Record<string, { x: number; y: number }> = {
  '/scan': { x: 205, y: 50 }, '/image': { x: 205, y: 230 }, '/target': { x: 395, y: 140 }, '/cmd_vel': { x: 525, y: 50 },
};
const NW = 170, NH = 40;
// edges: [from, to] where node ids and topic names mix
const EDGES: [string, string][] = [
  ['driver_lidar', '/scan'], ['/scan', 'penghindar_rintangan'],
  ['driver_kamera', '/image'], ['/image', 'pendeteksi_aruco'],
  ['pendeteksi_aruco', '/target'], ['/target', 'penghindar_rintangan'],
  ['penghindar_rintangan', '/cmd_vel'], ['/cmd_vel', 'driver_motor'],
];

function anchor(id: string, toward: { x: number; y: number }) {
  const t = TOPICS[id];
  if (t) return t;
  const n = NODES.find((n) => n.id === id)!;
  const cx = n.x + NW / 2, cy = n.y + NH / 2;
  if (Math.abs(toward.y - cy) > 60) return { x: cx, y: toward.y < cy ? n.y : n.y + NH };
  return { x: toward.x > cx ? n.x + NW : n.x, y: cy };
}

export function mount(el: HTMLElement) {
  const lang: Lang = document.documentElement.lang === 'en' ? 'en' : 'id';
  const t = T[lang];
  const alive = new Set(NODES.map((n) => n.id));
  el.classList.add('rosgraph');

  const edgePaths = EDGES.map(([a, b]) => {
    const pa0 = TOPICS[a] ?? { x: 0, y: 0 }, pb0 = TOPICS[b] ?? { x: 0, y: 0 };
    const pa = anchor(a, TOPICS[b] ?? pb0), pb = anchor(b, TOPICS[a] ?? pa0);
    return { a, b, d: `M${pa.x},${pa.y} L${pb.x},${pb.y}` };
  });

  el.innerHTML = `
    <svg viewBox="0 0 800 270" role="img" aria-label="ROS 2 graph">
      <defs><marker id="rg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0,0 L10,5 L0,10 z" fill="var(--ink-3)"/></marker></defs>
      ${edgePaths.map((e, i) => `<path class="rg-edge" id="rg-e${i}" d="${e.d}" marker-end="url(#rg-arrow)"/>`).join('')}
      <g class="rg-dots"></g>
      ${Object.entries(TOPICS).map(([name, p]) => `
        <g class="rg-topic" transform="translate(${p.x},${p.y})">
          <rect x="-46" y="-15" width="92" height="30" rx="15"/><text text-anchor="middle" y="5">${name}</text></g>`).join('')}
      ${NODES.map((n) => `
        <g class="rg-node" data-node="${n.id}" tabindex="0" role="button" aria-pressed="false" transform="translate(${n.x},${n.y})">
          <rect width="${NW}" height="${NH}" rx="9"/><text x="${NW / 2}" y="25" text-anchor="middle">${n.id}</text></g>`).join('')}
    </svg>
    <div class="rg-side">
      <p class="rg-status" role="status"></p>
      <pre class="rg-term mono"></pre>
      <p class="rg-hint">${t.hint} <button type="button" class="linkish" data-all>${t.all}</button></p>
    </div>`;

  const dotsG = el.querySelector('.rg-dots')!;
  const paths = edgePaths.map((_, i) => el.querySelector<SVGPathElement>(`#rg-e${i}`)!);

  // a node publishes only if it is alive and every topic it subscribes to has a live publisher
  function active(): Set<string> {
    const act = new Set<string>();
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of NODES) {
        if (act.has(n.id) || !alive.has(n.id)) continue;
        const ok = n.subs.every((tp) => NODES.some((m) => m.pubs.includes(tp) && act.has(m.id)));
        if (ok) { act.add(n.id); changed = true; }
      }
    }
    return act;
  }

  function render() {
    const act = active();
    el.querySelectorAll<SVGGElement>('[data-node]').forEach((g) => {
      const id = g.dataset.node!;
      g.classList.toggle('dead', !alive.has(id));
      g.classList.toggle('waiting', alive.has(id) && !act.has(id));
      g.setAttribute('aria-pressed', String(!alive.has(id)));
    });
    const msgs: string[] = [];
    for (const n of NODES) {
      if (!alive.has(n.id) || act.has(n.id) || n.id === 'driver_motor') continue;
      const missing = n.subs.find((tp) => !NODES.some((m) => m.pubs.includes(tp) && act.has(m.id)));
      if (missing) msgs.push(t.waiting(n.id, missing));
    }
    if (!act.has('driver_motor')) msgs.push(t.stopped);
    el.querySelector('.rg-status')!.textContent = msgs.length ? msgs.join(' ') : t.ok;
    el.querySelector('.rg-term')!.textContent =
      `$ ros2 node list\n${NODES.filter((n) => alive.has(n.id)).map((n) => `/${n.id}`).join('\n') || (lang === 'id' ? '(kosong)' : '(none)')}\n\n` +
      `$ ros2 topic info /cmd_vel\nPublisher count: ${alive.has('penghindar_rintangan') ? 1 : 0}\nSubscription count: ${alive.has('driver_motor') ? 1 : 0}`;
    return act;
  }

  let act = render();
  const toggle = (id: string) => { if (alive.has(id)) alive.delete(id); else alive.add(id); act = render(); };
  el.querySelectorAll<SVGGElement>('[data-node]').forEach((g) => {
    g.addEventListener('click', () => toggle(g.dataset.node!));
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(g.dataset.node!); } });
  });
  el.querySelector('[data-all]')!.addEventListener('click', () => { NODES.forEach((n) => alive.add(n.id)); act = render(); });

  // message dots: an edge carries messages if its publishing side is active
  const lens = paths.map((p) => p.getTotalLength());
  const publisherOf = (i: number) => {
    const [a] = EDGES[i];
    if (!TOPICS[a]) return a;
    return NODES.find((n) => n.pubs.includes(a))!.id; // topic → its publisher
  };
  const dots: { i: number; s: number; el: SVGCircleElement }[] = [];
  let raf = 0, last = performance.now(), spawn = 0, running = false;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    spawn += dt;
    if (spawn > 0.45) {
      spawn = 0;
      EDGES.forEach((_, i) => {
        if (!act.has(publisherOf(i))) return;
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('r', '4.5');
        c.setAttribute('class', 'rg-dot');
        dotsG.appendChild(c);
        dots.push({ i, s: 0, el: c });
      });
    }
    for (let k = dots.length - 1; k >= 0; k--) {
      const d = dots[k];
      d.s += dt * 130;
      if (d.s >= lens[d.i]) { d.el.remove(); dots.splice(k, 1); continue; }
      const p = paths[d.i].getPointAtLength(d.s);
      d.el.setAttribute('cx', String(p.x));
      d.el.setAttribute('cy', String(p.y));
    }
  }
  const start = () => { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop())).observe(el);
}
