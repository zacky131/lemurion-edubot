/**
 * Nav2 in miniature (Modul 10): costmap with an inflation layer, global planner (A* on the
 * costmap, like NavFn/Smac), and a pure-pursuit controller (like RPP) following the path.
 * Click = "2D Goal Pose". In obstacle mode, clicks drop a box; if it blocks the path the
 * robot replans — like the obstacles that `pengganggu` moves in the warehouse mission.
 */
import { W, H, rak, inside, cssVar, drawRobot, type Rect } from './gudang';

type Lang = 'id' | 'en';
const T = {
  id: {
    goal: '🎯 Beri tujuan', obst: '📦 Taruh rintangan', reset: '⟲ Ulang', costmap: 'Tampilkan costmap (inflation layer)',
    hint: 'Klik di peta untuk memberi tujuan (seperti "2D Goal Pose" di RViz).',
    hintObs: 'Klik di peta untuk menaruh/mengambil rintangan. Jika jalurnya terhalang, robot merencanakan ulang.',
    idle: 'Menunggu tujuan', going: 'Menuju tujuan', arrived: 'Sampai di tujuan ✓', nopath: 'Tidak ada jalur ke sana!',
    replan: 'Jalur terhalang → merencanakan ulang', len: 'Panjang jalur', plan: 'Waktu planner', status: 'Status',
  },
  en: {
    goal: '🎯 Set goal', obst: '📦 Place obstacle', reset: '⟲ Reset', costmap: 'Show costmap (inflation layer)',
    hint: 'Click the map to set a goal (like "2D Goal Pose" in RViz).',
    hintObs: 'Click the map to place/remove an obstacle. If it blocks the path, the robot replans.',
    idle: 'Waiting for a goal', going: 'Driving to goal', arrived: 'Goal reached ✓', nopath: 'No path there!',
    replan: 'Path blocked → replanning', len: 'Path length', plan: 'Planner time', status: 'Status',
  },
};

const RES = 0.05, GW = Math.round(W / RES), GH = Math.round(H / RES);
const INSCRIBED = 0.14, INFLATION = 0.5, SCALING = 6;
const LETHAL = 254, INSC = 253;

export function mount(el: HTMLElement) {
  const lang: Lang = document.documentElement.lang === 'en' ? 'en' : 'id';
  const t = T[lang];
  el.classList.add('nav2');
  el.innerHTML = `
    <div class="slam-stage"><canvas width="${GW * 6}" height="${GH * 6}"></canvas></div>
    <div class="slam-panel">
      <div class="turtle-row nav2-mode" role="group">
        <button type="button" class="btn" data-mode="goal" aria-pressed="true">${t.goal}</button>
        <button type="button" class="btn btn-ghost" data-mode="obst" aria-pressed="false">${t.obst}</button>
        <button type="button" class="btn btn-ghost" data-reset>${t.reset}</button>
      </div>
      <p class="nav2-hint" data-hint>${t.hint}</p>
      <label class="check"><input type="checkbox" data-cm checked> ${t.costmap}</label>
      <dl class="pid-metrics">
        <dt>${t.status}</dt><dd data-status>${t.idle}</dd>
        <dt>${t.len}</dt><dd data-len>–</dd>
        <dt>${t.plan}</dt><dd data-ms>–</dd>
      </dl>
      <div class="nav2-legend mono"><i class="lg-lethal"></i>lethal <i class="lg-infl"></i>inflation <i class="lg-path"></i>/plan</div>
    </div>`;

  const q = <E extends HTMLElement>(s: string) => el.querySelector<E>(s)!;
  const cv = q<HTMLCanvasElement>('canvas'), ctx = cv.getContext('2d')!;
  const S = cv.width / W;
  const px = (x: number) => x * S, py = (y: number) => cv.height - y * S;

  let extra: Rect[] = [];
  let cost = new Uint8Array(GW * GH);
  let mode: 'goal' | 'obst' = 'goal';
  let robot = { x: 0.5, y: 0.5, th: 0 };
  let goal: { x: number; y: number } | null = null;
  let path: [number, number][] = [];
  let status = t.idle, flash = 0;

  function buildCostmap() {
    const all = [...rak, ...extra];
    const dist = new Float32Array(GW * GH).fill(1e9);
    const queue: number[] = [];
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      if (inside((i + 0.5) * RES, (j + 0.5) * RES, all)) { dist[j * GW + i] = 0; queue.push(j * GW + i); }
    }
    // brushfire (8-connected) for distance to the nearest obstacle
    for (let h = 0; h < queue.length; h++) {
      const k = queue[h], i = k % GW, j = (k - i) / GW;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        if (!a && !b) continue;
        const ii = i + a, jj = j + b;
        if (ii < 0 || jj < 0 || ii >= GW || jj >= GH) continue;
        const nk = jj * GW + ii, nd = dist[k] + (a && b ? Math.SQRT2 : 1) * RES;
        if (nd < dist[nk] - 1e-6) { dist[nk] = nd; queue.push(nk); }
      }
    }
    cost = new Uint8Array(GW * GH);
    for (let k = 0; k < cost.length; k++) {
      const d = dist[k];
      cost[k] = d === 0 ? LETHAL : d <= INSCRIBED ? INSC : d <= INFLATION ? Math.round(252 * Math.exp(-SCALING * (d - INSCRIBED))) : 0;
    }
  }

  function plan(from: { x: number; y: number }, to: { x: number; y: number }) {
    const t0 = performance.now();
    const si = Math.floor(from.x / RES), sj = Math.floor(from.y / RES);
    const gi = Math.floor(to.x / RES), gj = Math.floor(to.y / RES);
    const start = sj * GW + si, target = gj * GW + gi;
    if (cost[target] >= INSC) return { path: null, ms: performance.now() - t0 };
    const g = new Float32Array(GW * GH).fill(Infinity), came = new Int32Array(GW * GH).fill(-1);
    const open: [number, number][] = [[0, start]];
    g[start] = 0;
    const hfun = (k: number) => { const i = k % GW, j = (k - i) / GW; return Math.hypot(i - gi, j - gj); };
    while (open.length) {
      // small binary heap would be faster; a sorted insert is enough for 120×80 cells
      const [, k] = open.shift()!;
      if (k === target) break;
      const i = k % GW, j = (k - i) / GW;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        if (!a && !b) continue;
        const ii = i + a, jj = j + b;
        if (ii < 0 || jj < 0 || ii >= GW || jj >= GH) continue;
        const nk = jj * GW + ii;
        if (cost[nk] >= INSC && nk !== start) continue;
        const ng = g[k] + (a && b ? Math.SQRT2 : 1) * (1 + cost[nk] / 40);
        if (ng < g[nk]) {
          g[nk] = ng; came[nk] = k;
          const f = ng + hfun(nk);
          let lo = 0, hi = open.length;
          while (lo < hi) { const mid = (lo + hi) >> 1; if (open[mid][0] < f) lo = mid + 1; else hi = mid; }
          open.splice(lo, 0, [f, nk]);
        }
      }
    }
    if (came[target] === -1 && target !== start) return { path: null, ms: performance.now() - t0 };
    const out: [number, number][] = [];
    for (let k = target; k !== -1; k = came[k]) { const i = k % GW, j = (k - i) / GW; out.push([(i + 0.5) * RES, (j + 0.5) * RES]); if (k === start) break; }
    return { path: out.reverse(), ms: performance.now() - t0 };
  }

  function replan(reason = '') {
    if (!goal) return;
    const r = plan(robot, goal);
    q('[data-ms]').textContent = `${r.ms.toFixed(1)} ms`;
    if (!r.path) { path = []; status = t.nopath; q('[data-len]').textContent = '–'; return; }
    path = r.path;
    let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    q('[data-len]').textContent = `${len.toFixed(2)} m`;
    status = reason || t.going;
    if (reason) flash = performance.now() + 1500;
  }

  const blocked = () => path.some(([x, y]) => cost[Math.floor(y / RES) * GW + Math.floor(x / RES)] >= INSC);

  function draw() {
    const show = q<HTMLInputElement>('[data-cm]').checked;
    const cs = cv.width / GW;
    ctx.fillStyle = '#fbfaf6'; ctx.fillRect(0, 0, cv.width, cv.height);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const c = cost[j * GW + i];
      if (!c) continue;
      if (c >= LETHAL) ctx.fillStyle = '#1d2126';
      else if (!show) continue;
      else if (c >= INSC) ctx.fillStyle = 'rgba(106,71,194,.85)';
      else if (c < 6) continue;
      else ctx.fillStyle = `rgba(42,98,201,${(0.7 * c) / 252})`;
      ctx.fillRect(i * cs, cv.height - (j + 1) * cs, cs + 0.5, cs + 0.5);
    }
    if (path.length) {
      ctx.strokeStyle = '#2f9e44'; ctx.lineWidth = 3; ctx.beginPath();
      path.forEach(([x, y], i) => (i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y))));
      ctx.stroke();
    }
    if (goal) {
      ctx.fillStyle = cssVar(el, '--c-pub'); ctx.beginPath(); ctx.arc(px(goal.x), py(goal.y), 7, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    }
    drawRobot(ctx, px(robot.x), py(robot.y), robot.th, 0.13 * S);
    if (status === t.replan && performance.now() > flash) status = path.length ? t.going : status;
    const st = q('[data-status]');
    st.textContent = status;
    st.classList.toggle('flash', performance.now() < flash);
  }

  // pure pursuit along the path
  function control(dt: number) {
    if (!goal || !path.length) return;
    if (Math.hypot(goal.x - robot.x, goal.y - robot.y) < 0.08) { path = []; status = t.arrived; return; }
    let ci = 0, best = Infinity;
    path.forEach(([x, y], i) => { const d = Math.hypot(x - robot.x, y - robot.y); if (d < best) { best = d; ci = i; } });
    path = path.slice(ci);
    const LD = 0.35;
    let tgt = path[path.length - 1];
    for (const p of path) if (Math.hypot(p[0] - robot.x, p[1] - robot.y) >= LD) { tgt = p; break; }
    const alpha = Math.atan2(Math.sin(Math.atan2(tgt[1] - robot.y, tgt[0] - robot.x) - robot.th), Math.cos(Math.atan2(tgt[1] - robot.y, tgt[0] - robot.x) - robot.th));
    let v = 0.45, w = (2 * v * Math.sin(alpha)) / LD;
    if (Math.abs(alpha) > 1.0) { v = 0; w = Math.sign(alpha) * 1.8; } // rotate in place first
    w = Math.max(-1.8, Math.min(1.8, w));
    robot.th += w * dt;
    robot.x += v * Math.cos(robot.th) * dt;
    robot.y += v * Math.sin(robot.th) * dt;
  }

  cv.addEventListener('click', (e) => {
    const r = cv.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W, y = (1 - (e.clientY - r.top) / r.height) * H;
    if (mode === 'goal') { goal = { x, y }; replan(); return; }
    const hit = extra.findIndex((b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1);
    if (hit >= 0) extra.splice(hit, 1);
    else if (Math.hypot(x - robot.x, y - robot.y) > 0.35) extra.push({ x0: x - 0.15, y0: y - 0.15, x1: x + 0.15, y1: y + 0.15 });
    buildCostmap();
    if (goal && path.length && blocked()) replan(t.replan);
  });
  el.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    mode = b.dataset.mode as typeof mode;
    el.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((o) => {
      const on = o === b; o.setAttribute('aria-pressed', String(on)); o.classList.toggle('btn-ghost', !on);
    });
    q('[data-hint]').textContent = mode === 'goal' ? t.hint : t.hintObs;
    cv.style.cursor = mode === 'goal' ? 'crosshair' : 'copy';
  }));
  q('[data-reset]').addEventListener('click', () => {
    extra = []; robot = { x: 0.5, y: 0.5, th: 0 }; goal = null; path = []; status = t.idle;
    q('[data-len]').textContent = q('[data-ms]').textContent = '–';
    buildCostmap();
  });

  let raf = 0, last = 0;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    control(dt); draw();
  }
  cv.style.cursor = 'crosshair';
  buildCostmap();
  // a first goal so the page shows something moving
  goal = { x: 5.45, y: 3.0 }; replan();
  new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf);
    if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }).observe(el);
}
