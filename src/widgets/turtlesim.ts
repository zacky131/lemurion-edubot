/**
 * Turtlesim in the browser. Same numbers as the real turtlesim: an 11 × 11 world,
 * start pose (5.544, 5.544, 0), Twist on /turtle1/cmd_vel, pose on /turtle1/pose.
 *
 * Presets mirror Modul 2: the circle from `ros2 topic pub`, the open-loop square of
 * `kura_persegi` (with a little noise, so it does not close — the point of the lesson),
 * and the spiral of `kura_spiral`.
 */
type Lang = 'id' | 'en';
const T = {
  id: {
    lin: 'linear.x (maju)', ang: 'angular.z (belok)', send: '▶ Kirim', stop: '■ Stop', reset: '⟲ Reset',
    presets: 'Coba:', circle: 'Lingkaran', square: 'Persegi loop terbuka', spiral: 'Spiral',
    wall: 'Oh no! I hit the wall!', cmd: 'Perintah yang setara:', pose: '/turtle1/pose',
    squareNote: 'Perhatikan: persegi tidak menutup sempurna — kendali loop terbuka hanya mengandalkan waktu.',
  },
  en: {
    lin: 'linear.x (forward)', ang: 'angular.z (turn)', send: '▶ Send', stop: '■ Stop', reset: '⟲ Reset',
    presets: 'Try:', circle: 'Circle', square: 'Open-loop square', spiral: 'Spiral',
    wall: 'Oh no! I hit the wall!', cmd: 'Equivalent command:', pose: '/turtle1/pose',
    squareNote: 'Notice: the square does not close — open-loop control relies on timing only.',
  },
};

export function mount(el: HTMLElement) {
  const lang: Lang = document.documentElement.lang === 'en' ? 'en' : 'id';
  const t = T[lang];
  el.classList.add('turtle');
  el.innerHTML = `
    <div class="turtle-stage"><canvas width="440" height="440" aria-label="turtlesim"></canvas>
      <p class="turtle-wall mono" hidden>[WARN] ${t.wall}</p></div>
    <div class="turtle-panel">
      <label class="mono">${t.lin} <b data-lv>2.0</b><input type="range" min="-3" max="3" step="0.1" value="2" data-lin></label>
      <label class="mono">${t.ang} <b data-av>1.8</b><input type="range" min="-3" max="3" step="0.1" value="1.8" data-ang></label>
      <div class="turtle-row">
        <button type="button" class="btn" data-go>${t.send}</button>
        <button type="button" class="btn btn-ghost" data-stop>${t.stop}</button>
        <button type="button" class="btn btn-ghost" data-reset>${t.reset}</button>
      </div>
      <div class="turtle-row turtle-presets"><span>${t.presets}</span>
        <button type="button" data-preset="circle">${t.circle}</button>
        <button type="button" data-preset="square">${t.square}</button>
        <button type="button" data-preset="spiral">${t.spiral}</button>
      </div>
      <p class="turtle-note" hidden>${t.squareNote}</p>
      <div class="turtle-pose mono"><b>${t.pose}</b><br>x: <span data-x></span> y: <span data-y></span> theta: <span data-th></span></div>
      <p class="turtle-cmdlabel">${t.cmd}</p>
      <code class="turtle-cmd" data-cmd></code>
    </div>`;

  const cv = el.querySelector('canvas')!;
  const ctx = cv.getContext('2d')!;
  const q = <E extends HTMLElement>(s: string) => el.querySelector<E>(s)!;
  const lin = q<HTMLInputElement>('[data-lin]'), ang = q<HTMLInputElement>('[data-ang]');
  const START = 5.544445;
  const pose = { x: START, y: START, th: 0 };
  let path: [number, number][] = [[pose.x, pose.y]];
  let cmd = { v: 0, w: 0 };
  let program: ((tt: number) => { v: number; w: number } | null) | null = null;
  let progT = 0, hitWall = false;

  const S = cv.width / 11;
  const px = (x: number) => x * S, py = (y: number) => cv.height - y * S;

  function draw() {
    ctx.fillStyle = '#4556ff'; // turtlesim's classic blue
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    for (let i = 1; i < 11; i++) {
      ctx.beginPath(); ctx.moveTo(px(i), 0); ctx.lineTo(px(i), cv.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, py(i)); ctx.lineTo(cv.width, py(i)); ctx.stroke();
    }
    ctx.strokeStyle = '#b3b8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    path.forEach(([x, y], i) => (i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y))));
    ctx.stroke();
    // turtle
    ctx.save();
    ctx.translate(px(pose.x), py(pose.y));
    ctx.rotate(-pose.th);
    ctx.fillStyle = '#2f8a4a';
    for (const [lx, ly] of [[8, 9], [8, -9], [-8, 9], [-8, -9]]) { ctx.beginPath(); ctx.ellipse(lx, ly, 4, 3, 0, 0, 7); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(15, 0, 5, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 10, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d9b07a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.moveTo(0, -6); ctx.lineTo(0, 6); ctx.stroke();
    ctx.restore();
  }

  function ui() {
    q('[data-lv]').textContent = Number(lin.value).toFixed(1);
    q('[data-av]').textContent = Number(ang.value).toFixed(1);
    q('[data-x]').textContent = pose.x.toFixed(3);
    q('[data-y]').textContent = pose.y.toFixed(3);
    q('[data-th]').textContent = pose.th.toFixed(3);
    q('[data-cmd]').textContent =
      `ros2 topic pub --rate 1 /turtle1/cmd_vel geometry_msgs/msg/Twist "{linear: {x: ${Number(lin.value).toFixed(1)}}, angular: {z: ${Number(ang.value).toFixed(1)}}}"`;
    q('.turtle-wall').hidden = !hitWall;
  }

  let last = performance.now(), raf = 0, running = false;
  function step(now: number) {
    raf = requestAnimationFrame(step);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (program) {
      progT += dt;
      const c = program(progT);
      if (!c) { program = null; cmd = { v: 0, w: 0 }; } else cmd = c;
    }
    if (cmd.v || cmd.w) {
      pose.th = Math.atan2(Math.sin(pose.th + cmd.w * dt), Math.cos(pose.th + cmd.w * dt));
      const nx = pose.x + cmd.v * Math.cos(pose.th) * dt, ny = pose.y + cmd.v * Math.sin(pose.th) * dt;
      hitWall = nx < 0 || nx > 11 || ny < 0 || ny > 11;
      pose.x = Math.min(11, Math.max(0, nx));
      pose.y = Math.min(11, Math.max(0, ny));
      const lp = path[path.length - 1];
      if (Math.hypot(lp[0] - pose.x, lp[1] - pose.y) > 0.02) path.push([pose.x, pose.y]);
      if (path.length > 4000) path = path.slice(-4000);
    }
    draw();
    ui();
  }

  const go = () => { program = null; cmd = { v: Number(lin.value), w: Number(ang.value) }; };
  lin.addEventListener('input', () => { if (cmd.v || cmd.w) go(); ui(); });
  ang.addEventListener('input', () => { if (cmd.v || cmd.w) go(); ui(); });
  q('[data-go]').addEventListener('click', go);
  q('[data-stop]').addEventListener('click', () => { program = null; cmd = { v: 0, w: 0 }; });
  const reset = () => {
    program = null; cmd = { v: 0, w: 0 }; Object.assign(pose, { x: START, y: START, th: 0 });
    path = [[START, START]]; hitWall = false; q('.turtle-note').hidden = true;
  };
  q('[data-reset]').addEventListener('click', reset);

  el.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((b) => b.addEventListener('click', () => {
    reset();
    progT = 0;
    const p = b.dataset.preset;
    if (p === 'circle') {
      lin.value = '2'; ang.value = '1.8'; go();
    } else if (p === 'square') {
      // kura_persegi: forward side/speed seconds, then turn (π/2)/turn_speed seconds, 4 times.
      // Each phase is quantised to the 10 Hz timer, which is why the corners drift.
      const side = 2, v = 1, wv = 1, hz = 10;
      const tF = Math.ceil((side / v) * hz) / hz, tT = Math.ceil(((Math.PI / 2) / wv) * hz) / hz + 0.03;
      lin.value = String(v); ang.value = String(wv);
      program = (tt) => {
        const k = Math.floor(tt / (tF + tT));
        if (k >= 4) { q('.turtle-note').hidden = false; return null; }
        return tt - k * (tF + tT) < tF ? { v, w: 0 } : { v: 0, w: wv };
      };
    } else if (p === 'spiral') {
      lin.value = '0.5'; ang.value = '2';
      program = (tt) => (tt > 22 ? null : { v: 0.4 + 0.12 * tt, w: 2 });
    }
    ui();
  }));

  const start = () => { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(step); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop())).observe(el);
  draw(); ui();
}
