/**
 * PID tuner for Modul 7, Part E: a robot follows the wall on its right at 0.5 m.
 * angular.z = Kp·e + Ki·∫e dt + Kd·de/dt, with e = target − distance (positive = too close).
 * "Right wheel slightly smaller" adds a constant pull toward the wall — exactly the lesson's
 * example of steady-state error that only the I term removes.
 */
type Lang = 'id' | 'en';
const T = {
  id: {
    bias: 'Roda kanan sedikit lebih kecil (robot tertarik ke dinding)', run: '▶ Jalankan ulang',
    p: 'P saja', pd: 'PD', pid: 'PID',
    over: 'Lewat target (overshoot)', sse: 'Galat tetap (3 detik terakhir)', osc: 'Berosilasi?',
    yes: 'ya', no: 'tidak', crash: 'Menabrak dinding!', dist: 'jarak ke dinding (m)', target: 'target 0,50 m', time: 'waktu (s)',
  },
  en: {
    bias: 'Right wheel slightly smaller (robot pulls toward the wall)', run: '▶ Run again',
    p: 'P only', pd: 'PD', pid: 'PID',
    over: 'Overshoot', sse: 'Steady-state error (last 3 s)', osc: 'Oscillating?',
    yes: 'yes', no: 'no', crash: 'Hit the wall!', dist: 'distance to wall (m)', target: 'target 0.50 m', time: 'time (s)',
  },
};

const DUR = 14, DT = 1 / 120, TARGET = 0.5, V = 0.2;

function simulate(kp: number, ki: number, kd: number, bias: boolean) {
  let y = 0.75, th = 0, integ = 0, prevE = TARGET - y;
  const pts: { t: number; y: number; x: number; th: number }[] = [];
  let x = 0, crashed = false;
  for (let t = 0; t <= DUR; t += DT) {
    const e = TARGET - y; // too close → positive → turn left (away from wall)
    integ = Math.max(-2, Math.min(2, integ + e * DT)); // anti-windup clamp
    const de = (e - prevE) / DT;
    prevE = e;
    let w = kp * e + ki * integ + kd * de;
    w = Math.max(-1.5, Math.min(1.5, w));
    th += (w - (bias ? 0.12 : 0)) * DT;
    y += V * Math.sin(th) * DT;
    x += V * Math.cos(th) * DT;
    if (y < 0.12) { y = 0.12; crashed = true; }
    if (pts.length === 0 || t - pts[pts.length - 1].t >= 0.04) pts.push({ t, y, x, th });
    if (crashed) break;
  }
  const late = pts.filter((p) => p.t > DUR - 3);
  const sse = late.length ? late.reduce((s, p) => s + (TARGET - p.y), 0) / late.length : NaN;
  const minY = Math.min(...pts.map((p) => p.y));
  const overshoot = Math.max(0, TARGET - minY);
  let crossings = 0;
  for (let i = 1; i < late.length; i++) if (Math.sign(late[i].y - TARGET) !== Math.sign(late[i - 1].y - TARGET)) crossings++;
  const amp = late.length ? Math.max(...late.map((p) => p.y)) - Math.min(...late.map((p) => p.y)) : 0;
  return { pts, sse, overshoot, osc: crossings >= 2 && amp > 0.02, crashed };
}

export function mount(el: HTMLElement) {
  const lang: Lang = document.documentElement.lang === 'en' ? 'en' : 'id';
  const t = T[lang];
  el.classList.add('pid');
  el.innerHTML = `
    <div class="pid-plots">
      <canvas class="pid-top" width="760" height="150" aria-label="top view"></canvas>
      <canvas class="pid-graph" width="760" height="230" aria-label="${t.dist}"></canvas>
    </div>
    <div class="pid-panel">
      ${(['kp', 'ki', 'kd'] as const).map((k) => `
        <label class="mono"><span>K<sub>${k[1]}</sub> = <b data-o="${k}"></b></span>
          <input type="range" data-k="${k}" min="0" max="${k === 'kp' ? 8 : k === 'ki' ? 3 : 4}" step="0.05"></label>`).join('')}
      <label class="check"><input type="checkbox" data-bias checked> ${t.bias}</label>
      <div class="turtle-row turtle-presets">
        <button type="button" data-preset="p">${t.p}</button>
        <button type="button" data-preset="pd">${t.pd}</button>
        <button type="button" data-preset="pid">${t.pid}</button>
        <button type="button" data-run>${t.run}</button>
      </div>
      <dl class="pid-metrics">
        <dt>${t.over}</dt><dd data-over></dd>
        <dt>${t.sse}</dt><dd data-sse></dd>
        <dt>${t.osc}</dt><dd data-osc></dd>
      </dl>
      <code class="pid-eq mono" data-eq></code>
    </div>`;

  const q = <E extends HTMLElement>(s: string) => el.querySelector<E>(s)!;
  const top = q<HTMLCanvasElement>('.pid-top'), graph = q<HTMLCanvasElement>('.pid-graph');
  const ct = top.getContext('2d')!, cg = graph.getContext('2d')!;
  const sl = { kp: q<HTMLInputElement>('[data-k=kp]'), ki: q<HTMLInputElement>('[data-k=ki]'), kd: q<HTMLInputElement>('[data-k=kd]') };
  const bias = q<HTMLInputElement>('[data-bias]');
  const css = (v: string) => getComputedStyle(el).getPropertyValue(v).trim() || '#888';
  const presets = { p: [3, 0, 0], pd: [3, 0, 4], pid: [3, 0.5, 4] } as const;
  const set = ([p, i, d]: readonly number[]) => { sl.kp.value = String(p); sl.ki.value = String(i); sl.kd.value = String(d); };
  set(presets.p);

  let sim = simulate(2.5, 0, 0, true), shown = 0, raf = 0;

  function drawGraph(n: number) {
    const W = graph.width, H = graph.height, L = 46, B = 26, maxY = 1.0;
    const gx = (tt: number) => L + (tt / DUR) * (W - L - 10), gy = (y: number) => H - B - (y / maxY) * (H - B - 10);
    cg.clearRect(0, 0, W, H);
    cg.font = '11px ui-monospace, monospace'; cg.fillStyle = css('--ink-3'); cg.strokeStyle = css('--line');
    for (let y = 0; y <= 1.0001; y += 0.25) { cg.beginPath(); cg.moveTo(L, gy(y)); cg.lineTo(W - 10, gy(y)); cg.stroke(); cg.fillText(y.toFixed(2), 6, gy(y) + 4); }
    for (let s = 0; s <= DUR; s += 2) cg.fillText(String(s), gx(s) - 4, H - 8);
    cg.fillText(t.time, W - 70, H - 8);
    cg.fillText(t.dist, L + 4, 14);
    // target
    cg.setLineDash([6, 5]); cg.strokeStyle = css('--accent'); cg.lineWidth = 1.5;
    cg.beginPath(); cg.moveTo(L, gy(TARGET)); cg.lineTo(W - 10, gy(TARGET)); cg.stroke(); cg.setLineDash([]);
    cg.fillStyle = css('--accent'); cg.fillText(t.target, W - 110, gy(TARGET) - 6);
    // response
    cg.strokeStyle = css('--brand'); cg.lineWidth = 2.5; cg.beginPath();
    sim.pts.slice(0, n).forEach((p, i) => (i ? cg.lineTo(gx(p.t), gy(p.y)) : cg.moveTo(gx(p.t), gy(p.y))));
    cg.stroke();
  }

  function drawTop(n: number) {
    const W = top.width, H = top.height;
    const p = sim.pts[Math.max(0, n - 1)];
    const scale = 160; // px per metre
    const viewX = Math.max(0, p.x - 2.6);
    const sx = (x: number) => (x - viewX) * scale + 20, sy = (y: number) => H - 18 - y * scale * 0.55;
    ct.clearRect(0, 0, W, H);
    // wall (on the robot's right = bottom of the view)
    ct.fillStyle = css('--line-strong'); ct.fillRect(0, H - 18, W, 18);
    ct.fillStyle = css('--ink-3'); ct.font = '11px ui-monospace, monospace';
    // target line
    ct.setLineDash([6, 5]); ct.strokeStyle = css('--accent'); ct.beginPath(); ct.moveTo(0, sy(TARGET)); ct.lineTo(W, sy(TARGET)); ct.stroke(); ct.setLineDash([]);
    // path
    ct.strokeStyle = css('--brand'); ct.lineWidth = 2; ct.beginPath();
    sim.pts.slice(0, n).forEach((q2, i) => (i ? ct.lineTo(sx(q2.x), sy(q2.y)) : ct.moveTo(sx(q2.x), sy(q2.y))));
    ct.stroke();
    // robot
    ct.save(); ct.translate(sx(p.x), sy(p.y)); ct.rotate(-p.th);
    ct.fillStyle = '#0f6e69'; ct.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; ct.lineTo(13 * Math.cos(a), 13 * Math.sin(a)); }
    ct.fill(); ct.fillStyle = '#1d2126'; ct.fillRect(-4, -15, 8, 4); ct.fillRect(-4, 11, 8, 4);
    ct.fillStyle = '#e0a030'; ct.beginPath(); ct.arc(0, 0, 4, 0, 7); ct.fill();
    ct.restore();
    // LiDAR ray to the wall
    ct.strokeStyle = 'rgba(224,69,58,.6)'; ct.beginPath(); ct.moveTo(sx(p.x), sy(p.y)); ct.lineTo(sx(p.x), H - 18); ct.stroke();
    ct.fillStyle = css('--c-pub'); ct.fillText(`${p.y.toFixed(2)} m`, sx(p.x) + 6, (sy(p.y) + H - 18) / 2);
    if (sim.crashed && n >= sim.pts.length) { ct.fillStyle = css('--c-pub'); ct.font = 'bold 14px sans-serif'; ct.fillText(t.crash, sx(p.x) + 24, sy(p.y)); }
  }

  function metrics() {
    q('[data-over]').textContent = `${(sim.overshoot * 100).toFixed(0)} cm`;
    q('[data-sse]').textContent = sim.crashed ? '—' : `${(sim.sse * 100).toFixed(1)} cm`;
    q('[data-osc]').textContent = sim.osc ? t.yes : t.no;
    (['kp', 'ki', 'kd'] as const).forEach((k) => { q(`[data-o=${k}]`).textContent = Number(sl[k].value).toFixed(2); });
    q('[data-eq]').textContent = `angular.z = ${Number(sl.kp.value).toFixed(2)}·e + ${Number(sl.ki.value).toFixed(2)}·∫e dt + ${Number(sl.kd.value).toFixed(2)}·de/dt`;
  }

  function play() {
    cancelAnimationFrame(raf);
    sim = simulate(Number(sl.kp.value), Number(sl.ki.value), Number(sl.kd.value), bias.checked);
    metrics();
    shown = 0;
    const startT = performance.now();
    const step = (now: number) => {
      shown = Math.min(sim.pts.length, Math.floor(((now - startT) / 1000) * 25 * 2.2)); // ~2.2× real time
      drawGraph(shown); drawTop(shown);
      if (shown < sim.pts.length) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  Object.values(sl).forEach((s) => s.addEventListener('input', () => { metrics(); }));
  Object.values(sl).forEach((s) => s.addEventListener('change', play));
  bias.addEventListener('change', play);
  q('[data-run]').addEventListener('click', play);
  el.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((b) => b.addEventListener('click', () => {
    set(presets[b.dataset.preset as keyof typeof presets]); play();
  }));
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); play(); } }).observe(el);
  metrics();
}
