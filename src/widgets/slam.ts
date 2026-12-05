/**
 * SLAM in the browser (Modul 9). The robot patrols the warehouse; every LiDAR scan updates
 * an occupancy grid (log-odds, 5 cm cells) — grey unknown, white free, black occupied, like RViz.
 * Without scan matching the map is built from raw odometry, which under-reports turns
 * (the course measured ~10 %): walls come out rotated and doubled, as in Part G.
 */
import { W, H, rak, ray, inside, cssVar, drawRobot } from './gudang';

type Lang = 'id' | 'en';
const T = {
  id: {
    play: '▶ Jalan', pause: '⏸ Jeda', reset: '⟲ Ulang', speed: 'Kecepatan', match: 'Scan matching (slam_toolbox mengoreksi odometri)',
    truth: 'Tampilkan dunia sebenarnya', cover: 'Cakupan peta', walls: 'Dinding tepat', scans: 'scan',
    legend: 'abu-abu = belum diketahui · putih = kosong · hitam = terisi',
    drift: 'Tanpa scan matching: robot (bayangan) sebenarnya ada di sini, tetapi peta digambar dari odometri yang melenceng.',
  },
  en: {
    play: '▶ Run', pause: '⏸ Pause', reset: '⟲ Reset', speed: 'Speed', match: 'Scan matching (slam_toolbox corrects odometry)',
    truth: 'Show the real world', cover: 'Map coverage', walls: 'Correct walls', scans: 'scans',
    legend: 'grey = unknown · white = free · black = occupied',
    drift: 'No scan matching: the robot (ghost) is really here, but the map is drawn from drifting odometry.',
  },
};

const RES = 0.05, GW = Math.round(W / RES), GH = Math.round(H / RES);
const ROUTE: [number, number][] = [
  [0.5, 0.5], [3.5, 0.5], [3.5, 1.6], [0.5, 1.6], [0.5, 2.7], [3.5, 2.7], [3.5, 2.05], [4.35, 2.05],
  [4.35, 0.4], [5.45, 0.4], [5.45, 3.6], [4.85, 3.6], [4.35, 2.6], [4.35, 2.05], [3.5, 2.05], [3.5, 3.65],
  [0.5, 3.65], [0.5, 2.7],
];
const RAYS = 120, RANGE = 3.5, V = 0.35, WMAX = 1.6, TURN_GAIN = 0.92;

export function mount(el: HTMLElement) {
  const lang: Lang = document.documentElement.lang === 'en' ? 'en' : 'id';
  const t = T[lang];
  el.classList.add('slam');
  el.innerHTML = `
    <div class="slam-stage"><canvas width="${GW * 6}" height="${GH * 6}"></canvas>
      <p class="slam-legend mono">${t.legend}</p></div>
    <div class="slam-panel">
      <div class="turtle-row">
        <button type="button" class="btn" data-play>${t.play}</button>
        <button type="button" class="btn btn-ghost" data-reset>${t.reset}</button>
        <label class="slam-speed">${t.speed}
          <select data-speed><option value="1">1×</option><option value="3" selected>3×</option><option value="8">8×</option></select></label>
      </div>
      <label class="check"><input type="checkbox" data-match checked> ${t.match}</label>
      <label class="check"><input type="checkbox" data-truth> ${t.truth}</label>
      <div class="slam-meter"><span>${t.cover}</span><div class="kuis-bar"><i data-cov-bar></i></div><b data-cov>0%</b></div>
      <div class="slam-meter"><span>${t.walls}</span><div class="kuis-bar"><i data-wall-bar></i></div><b data-wall>–</b></div>
      <p class="mono slam-stat"><span data-n>0</span> ${t.scans} · /map ${GW}×${GH} @ ${RES} m</p>
      <p class="turtle-note" data-drift hidden>${t.drift}</p>
    </div>`;

  const q = <E extends HTMLElement>(s: string) => el.querySelector<E>(s)!;
  const cv = q<HTMLCanvasElement>('canvas'), ctx = cv.getContext('2d')!;
  const S = cv.width / W; // px per metre
  const off = document.createElement('canvas'); off.width = GW; off.height = GH;
  const octx = off.getContext('2d')!;
  const img = octx.createImageData(GW, GH);

  // ground truth: which cells are really free (for the coverage score)
  const trulyFree: boolean[] = [];
  let freeTotal = 0;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const f = !inside((i + 0.5) * RES, (j + 0.5) * RES);
    trulyFree.push(f); if (f) freeTotal++;
  }

  let L: Float32Array, truth: { x: number; y: number; th: number }, est: { x: number; y: number; th: number };
  let wp = 1, scans = 0, playing = false, raf = 0, last = 0;

  function reset() {
    L = new Float32Array(GW * GH);
    truth = { x: ROUTE[0][0], y: ROUTE[0][1], th: 0 };
    est = { ...truth };
    wp = 1; scans = 0;
    playing = false;
    const b = el.querySelector('[data-play]');
    if (b) b.textContent = t.play;
    scan(); draw(); score();
  }

  const cell = (x: number, y: number) => [Math.floor(x / RES), Math.floor(y / RES)] as const;
  function mark(i: number, j: number, d: number) {
    if (i < 0 || j < 0 || i >= GW || j >= GH) return;
    const k = j * GW + i; L[k] = Math.max(-4, Math.min(4, L[k] + d));
  }

  function scan() {
    scans++;
    for (let r = 0; r < RAYS; r++) {
      const a = (r / RAYS) * Math.PI * 2;
      // the sensor measures in the TRUE world…
      const d = ray(truth.x, truth.y, Math.cos(truth.th + a), Math.sin(truth.th + a), RANGE);
      // …but the map is drawn at the ESTIMATED pose
      const ex = est.x + Math.cos(est.th + a) * d, ey = est.y + Math.sin(est.th + a) * d;
      let [i0, j0] = cell(est.x, est.y);
      const [i1, j1] = cell(ex, ey);
      const di = Math.abs(i1 - i0), dj = -Math.abs(j1 - j0), si = i0 < i1 ? 1 : -1, sj = j0 < j1 ? 1 : -1;
      let err = di + dj;
      while (!(i0 === i1 && j0 === j1)) { // Bresenham: cells the beam passed through are free
        mark(i0, j0, -0.35);
        const e2 = 2 * err;
        if (e2 >= dj) { err += dj; i0 += si; }
        if (e2 <= di) { err += di; j0 += sj; }
      }
      if (d < RANGE - 1e-6) mark(i1, j1, 0.9);
    }
  }

  function step(dt: number) {
    if (wp >= ROUTE.length) return; // route finished
    const [gx, gy] = ROUTE[wp];
    const dx = gx - truth.x, dy = gy - truth.y, dist = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    const e = Math.atan2(Math.sin(want - truth.th), Math.cos(want - truth.th));
    const w = Math.max(-WMAX, Math.min(WMAX, 3 * e));
    const v = Math.abs(e) > 0.35 ? 0 : Math.min(V, dist * 1.5);
    truth.th += w * dt;
    truth.x += v * Math.cos(truth.th) * dt;
    truth.y += v * Math.sin(truth.th) * dt;
    if (q<HTMLInputElement>('[data-match]').checked) {
      est = { ...truth }; // scan matching keeps the estimate on the truth
    } else {
      est.th += w * dt * TURN_GAIN; // odometry under-reports turning
      est.x += v * Math.cos(est.th) * dt;
      est.y += v * Math.sin(est.th) * dt;
    }
    if (dist < 0.04) { wp++; if (wp >= ROUTE.length) { playing = false; q('[data-play]').textContent = t.play; } }
  }

  function draw() {
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const l = L[j * GW + i];
      const p = (GH - 1 - j) * GW + i; // flip y for drawing
      const v = Math.abs(l) < 0.25 ? 200 : Math.round(255 * (1 - 1 / (1 + Math.exp(-l))));
      img.data[p * 4] = img.data[p * 4 + 1] = img.data[p * 4 + 2] = Math.abs(l) < 0.25 ? 205 : v;
      img.data[p * 4 + 3] = 255;
    }
    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, cv.width, cv.height);
    const px = (x: number) => x * S, py = (y: number) => cv.height - y * S;
    if (q<HTMLInputElement>('[data-truth]').checked) {
      ctx.strokeStyle = cssVar(el, '--c-sub'); ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      for (const r of rak) ctx.strokeRect(px(r.x0), py(r.y1), (r.x1 - r.x0) * S, (r.y1 - r.y0) * S);
      ctx.setLineDash([]);
    }
    // LiDAR beams (from the estimate)
    ctx.strokeStyle = 'rgba(224,69,58,.25)'; ctx.lineWidth = 1;
    for (let r = 0; r < RAYS; r += 3) {
      const a = (r / RAYS) * Math.PI * 2;
      const d = ray(truth.x, truth.y, Math.cos(truth.th + a), Math.sin(truth.th + a), RANGE);
      ctx.beginPath(); ctx.moveTo(px(est.x), py(est.y));
      ctx.lineTo(px(est.x + Math.cos(est.th + a) * d), py(est.y + Math.sin(est.th + a) * d)); ctx.stroke();
    }
    const drifted = Math.hypot(truth.x - est.x, truth.y - est.y) > 0.05 || Math.abs(truth.th - est.th) > 0.03;
    if (drifted) drawRobot(ctx, px(truth.x), py(truth.y), truth.th, 0.12 * S, true);
    drawRobot(ctx, px(est.x), py(est.y), est.th, 0.12 * S);
    q('[data-drift]').hidden = !drifted;
  }

  function score() {
    let known = 0, occ = 0, good = 0;
    for (let k = 0; k < L.length; k++) {
      if (L[k] < -0.5 && trulyFree[k]) known++;
      if (L[k] > 1.2) {
        occ++;
        const i = k % GW, j = Math.floor(k / GW);
        let ok = false;
        for (let a = -1; a <= 1 && !ok; a++) for (let b = -1; b <= 1 && !ok; b++) {
          const ii = i + a, jj = j + b;
          if (ii >= 0 && jj >= 0 && ii < GW && jj < GH && !trulyFree[jj * GW + ii]) ok = true;
        }
        if (ok) good++;
      }
    }
    const cov = (100 * known) / freeTotal, wall = occ ? (100 * good) / occ : 0;
    q('[data-cov]').textContent = `${cov.toFixed(0)}%`;
    q('[data-cov-bar]').style.width = `${cov}%`;
    q('[data-wall]').textContent = occ ? `${wall.toFixed(0)}%` : '–';
    q('[data-wall-bar]').style.width = `${wall}%`;
    q('[data-n]').textContent = String(scans);
  }

  let acc = 0, tick = 0;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const speed = Number(q<HTMLSelectElement>('[data-speed]').value);
    const dt = Math.min(0.05, (now - last) / 1000) * speed;
    last = now;
    if (!playing) return;
    const sub = Math.ceil(dt / 0.02);
    for (let s = 0; s < sub && playing; s++) {
      step(dt / sub);
      acc += dt / sub;
      if (acc >= 0.2) { acc = 0; scan(); } // 5 Hz scans
    }
    draw();
    if (++tick % 10 === 0) score();
  }

  q('[data-play]').addEventListener('click', () => {
    if (wp >= ROUTE.length) reset();
    playing = !playing;
    q('[data-play]').textContent = playing ? t.pause : t.play;
  });
  q('[data-reset]').addEventListener('click', () => { reset(); });
  q('[data-match]').addEventListener('change', () => { reset(); });
  q('[data-truth]').addEventListener('change', () => draw());
  new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf);
    if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }).observe(el);
  reset();
}
