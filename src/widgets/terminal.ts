/**
 * Practice terminal for Modul 1. A pretend bash with an in-memory file system:
 * nothing touches the student's computer. Missions follow the lesson:
 * pwd, ls -la, mkdir -p, echo > file, permission denied, chmod +x, ./script, export.
 */
type Lang = 'id' | 'en';
interface F { type: 'f'; isi: string; x: boolean }
interface D { type: 'd'; isi: Map<string, F | D> }

const T = {
  id: {
    title: 'Latihan terminal', hint: 'Ketik perintah lalu Enter. ↑/↓ memanggil perintah sebelumnya, Tab melengkapi nama. Ketik "help".',
    missions: 'Misi', done: 'Semua misi selesai — kamu siap untuk terminal sungguhan!', reset: 'Ulang dari awal',
    m: [
      ['Di folder mana kamu sekarang?', '<code>pwd</code>'],
      ['Lihat semua isi folder, termasuk yang tersembunyi', '<code>ls -la</code>'],
      ['Buat folder workspace ROS 2 sekaligus subfoldernya', '<code>mkdir -p ~/ros2_ws/src</code>'],
      ['Buat skrip halo.sh berisi perintah echo', `<code>echo 'echo "Halo robot!"' &gt; halo.sh</code>`],
      ['Coba jalankan — kenapa ditolak?', '<code>./halo.sh</code>'],
      ['Beri izin eksekusi lalu jalankan lagi', '<code>chmod +x halo.sh</code> lalu <code>./halo.sh</code>'],
      ['Atur variabel lingkungan lalu tampilkan', '<code>export ROS_DOMAIN_ID=7</code> lalu <code>echo $ROS_DOMAIN_ID</code>'],
    ],
  },
  en: {
    title: 'Terminal practice', hint: 'Type a command and press Enter. ↑/↓ recall commands, Tab completes names. Type "help".',
    missions: 'Missions', done: 'All missions done — you are ready for a real terminal!', reset: 'Start over',
    m: [
      ['Which folder are you in?', '<code>pwd</code>'],
      ['List everything in the folder, hidden files too', '<code>ls -la</code>'],
      ['Create the ROS 2 workspace folder and its subfolder at once', '<code>mkdir -p ~/ros2_ws/src</code>'],
      ['Create a script halo.sh containing an echo command', `<code>echo 'echo "Halo robot!"' &gt; halo.sh</code>`],
      ['Try to run it — why is it refused?', '<code>./halo.sh</code>'],
      ['Make it executable, then run it again', '<code>chmod +x halo.sh</code> then <code>./halo.sh</code>'],
      ['Set an environment variable and print it', '<code>export ROS_DOMAIN_ID=7</code> then <code>echo $ROS_DOMAIN_ID</code>'],
    ],
  },
};

const HOME = '/home/siswa';

export function mount(el: HTMLElement) {
  const lang: Lang = document.documentElement.lang === 'en' ? 'en' : 'id';
  const t = T[lang];
  el.classList.add('term');
  el.innerHTML = `
    <div class="term-win">
      <div class="term-bar"><i></i><i></i><i></i><span>siswa@laptop: ~</span></div>
      <div class="term-out" aria-live="polite"></div>
      <div class="term-line"><span class="term-ps"></span><input class="term-in" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="${t.title}"></div>
    </div>
    <aside class="term-side">
      <p class="eyebrow">${t.missions}</p>
      <ol class="term-misi">${t.m.map(([a, b], i) => `<li data-m="${i}"><span>${a}</span><small>${b}</small></li>`).join('')}</ol>
      <p class="term-done" hidden>🎉 ${t.done}</p>
      <button type="button" class="linkish" data-reset>${t.reset}</button>
    </aside>
    <p class="term-hint">${t.hint}</p>`;

  const out = el.querySelector<HTMLElement>('.term-out')!;
  const input = el.querySelector<HTMLInputElement>('.term-in')!;
  const ps = el.querySelector<HTMLElement>('.term-ps')!;
  const bar = el.querySelector<HTMLElement>('.term-bar span')!;

  let root: D, cwd: string, env: Record<string, string>, hist: string[], hi: number, selesai: Set<number>;

  function init() {
    root = { type: 'd', isi: new Map() };
    const home = mkdirP(HOME);
    home.isi.set('.bashrc', { type: 'f', isi: '# ~/.bashrc\nsource /opt/ros/jazzy/setup.bash\n', x: false });
    home.isi.set('catatan.txt', { type: 'f', isi: 'Robot butuh: sensor, otak, dan roda.\n', x: false });
    home.isi.set('Dokumen', { type: 'd', isi: new Map() });
    cwd = HOME;
    env = { HOME, USER: 'siswa', ROS_DISTRO: 'jazzy', PATH: '/opt/ros/jazzy/bin:/usr/bin:/bin' };
    hist = []; hi = 0; selesai = new Set();
    out.innerHTML = '';
    print(lang === 'id' ? 'Selamat datang! Ini terminal latihan — aman untuk dicoba apa saja.' : 'Welcome! This is a practice terminal — safe to try anything.', 'info');
    paint();
  }

  // ---------- file system ----------
  function norm(p: string) {
    const abs = p.startsWith('/') ? p : p === '~' || p.startsWith('~/') ? HOME + p.slice(1) : `${cwd}/${p}`;
    const parts: string[] = [];
    for (const s of abs.split('/')) { if (!s || s === '.') continue; if (s === '..') parts.pop(); else parts.push(s); }
    return '/' + parts.join('/');
  }
  function get(p: string): F | D | null {
    let n: F | D = root;
    for (const s of norm(p).split('/').filter(Boolean)) {
      if (n.type !== 'd') return null;
      const nx = n.isi.get(s); if (!nx) return null; n = nx;
    }
    return n;
  }
  function parentOf(p: string): [D | null, string] {
    const a = norm(p); const i = a.lastIndexOf('/');
    const par = get(a.slice(0, i) || '/');
    return [par && par.type === 'd' ? par : null, a.slice(i + 1)];
  }
  function mkdirP(p: string): D {
    let n: D = root;
    for (const s of norm(p).split('/').filter(Boolean)) {
      let nx = n.isi.get(s);
      if (!nx) { nx = { type: 'd', isi: new Map() }; n.isi.set(s, nx); }
      if (nx.type !== 'd') throw new Error(`mkdir: ${s}: File exists`);
      n = nx;
    }
    return n;
  }
  const short = (p: string) => (p === HOME ? '~' : p.startsWith(HOME + '/') ? '~' + p.slice(HOME.length) : p);

  // ---------- output ----------
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
  function print(s: string, cls = '') {
    const d = document.createElement('div');
    if (cls) d.className = cls;
    d.innerHTML = esc(s);
    out.append(d);
  }
  function paint() {
    ps.innerHTML = `<b>siswa@laptop</b>:<i>${esc(short(cwd))}</i>$&nbsp;`;
    bar.textContent = `siswa@laptop: ${short(cwd)}`;
    el.querySelectorAll<HTMLElement>('[data-m]').forEach((li) => li.classList.toggle('ok', selesai.has(Number(li.dataset.m))));
    el.querySelector<HTMLElement>('.term-done')!.hidden = selesai.size < t.m.length;
    out.scrollTop = out.scrollHeight;
  }
  const misi = (i: number) => { selesai.add(i); };

  // split respecting quotes
  function args(line: string) {
    const r: string[] = []; let cur = ''; let q: string | null = null; let any = false;
    for (const c of line) {
      if (q) { if (c === q) q = null; else cur += c; continue; }
      if (c === '"' || c === "'") { q = c; any = true; continue; }
      if (/\s/.test(c)) { if (cur || any) { r.push(cur); cur = ''; any = false; } continue; }
      cur += c;
    }
    if (cur || any) r.push(cur);
    return r;
  }
  const expand = (s: string) => s.replace(/\$(\w+)|\$\{(\w+)\}/g, (_, a, b) => env[a ?? b] ?? '');

  function lsLong(name: string, n: F | D) {
    const perm = n.type === 'd' ? 'drwxrwxr-x' : n.x ? '-rwxrwxr-x' : '-rw-rw-r--';
    const size = n.type === 'd' ? 4096 : n.isi.length;
    return `${perm} 1 siswa siswa ${String(size).padStart(5)} Des  5 10:00 ${name}`;
  }

  function run(line: string): void {
    // redirection: cmd > file  /  cmd >> file  (only a '>' outside quotes counts)
    let q: string | null = null, at = -1;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '>') { at = i; break; }
    }
    const red = at > 0 ? (() => {
      const append = line[at + 1] === '>';
      const target = line.slice(at + (append ? 2 : 1)).trim();
      return target ? [line, line.slice(0, at), append ? '>>' : '>', target] : null;
    })() : null;
    if (red && red[1].trim()) {
      const captured: string[] = [];
      exec(red[1], (s) => captured.push(s));
      const [par, name] = parentOf(expand(red[3]));
      if (!par) { print(`bash: ${red[3]}: No such file or directory`, 'err'); return; }
      const old = par.isi.get(name);
      const text = captured.join('\n') + (captured.length ? '\n' : '');
      if (old && old.type === 'd') { print(`bash: ${red[3]}: Is a directory`, 'err'); return; }
      par.isi.set(name, { type: 'f', isi: red[2] === '>>' && old ? (old as F).isi + text : text, x: old ? (old as F).x : false });
      if (name === 'halo.sh' && /echo/.test(text)) misi(3);
      return;
    }
    exec(line, (s) => print(s));
  }

  function exec(line: string, w: (s: string) => void) {
    const a = args(line.trim()).map(expand);
    if (!a.length) return;
    const [cmd, ...r] = a;
    const flags = r.filter((x) => x.startsWith('-')).join('');
    const ops = r.filter((x) => !x.startsWith('-'));
    const err = (s: string) => print(s, 'err');
    switch (cmd) {
      case 'help':
        w(lang === 'id'
          ? 'Perintah: pwd ls cd mkdir touch cat echo rm cp mv chmod export env clear history ./skrip.sh'
          : 'Commands: pwd ls cd mkdir touch cat echo rm cp mv chmod export env clear history ./script.sh');
        break;
      case 'pwd': w(cwd); misi(0); break;
      case 'ls': {
        const p = ops[0] ?? '.';
        const n = get(p);
        if (!n) { err(`ls: cannot access '${p}': No such file or directory`); break; }
        if (n.type === 'f') { w(flags.includes('l') ? lsLong(p, n) : p); break; }
        const all = flags.includes('a');
        let names = [...n.isi.keys()].sort();
        if (!all) names = names.filter((x) => !x.startsWith('.'));
        if (flags.includes('l')) {
          w(`total ${names.length * 4}`);
          if (all) { w(lsLong('.', n)); w(lsLong('..', n)); }
          names.forEach((x) => w(lsLong(x, n.isi.get(x)!)));
          if (all) misi(1);
        } else w(names.map((x) => (n.isi.get(x)!.type === 'd' ? x + '/' : x)).join('  '));
        break;
      }
      case 'cd': {
        const p = ops[0] ?? HOME;
        const n = get(p);
        if (!n) err(`bash: cd: ${p}: No such file or directory`);
        else if (n.type !== 'd') err(`bash: cd: ${p}: Not a directory`);
        else cwd = norm(p);
        break;
      }
      case 'mkdir':
        for (const p of ops) {
          try {
            if (flags.includes('p')) mkdirP(p);
            else {
              const [par, name] = parentOf(p);
              if (!par) { err(`mkdir: cannot create directory '${p}': No such file or directory`); continue; }
              if (par.isi.has(name)) { err(`mkdir: cannot create directory '${p}': File exists`); continue; }
              par.isi.set(name, { type: 'd', isi: new Map() });
            }
          } catch (e) { err((e as Error).message); }
        }
        if (get('~/ros2_ws/src')?.type === 'd') misi(2);
        break;
      case 'touch':
        for (const p of ops) { const [par, name] = parentOf(p); if (!par) err(`touch: cannot touch '${p}': No such file or directory`); else if (!par.isi.has(name)) par.isi.set(name, { type: 'f', isi: '', x: false }); }
        break;
      case 'cat':
        for (const p of ops) { const n = get(p); if (!n) err(`cat: ${p}: No such file or directory`); else if (n.type === 'd') err(`cat: ${p}: Is a directory`); else n.isi.replace(/\n$/, '').split('\n').forEach((l) => w(l)); }
        break;
      case 'echo': w(r.filter((x) => x !== '-e').join(' ')); if (/ROS_DOMAIN_ID/.test(line) && env.ROS_DOMAIN_ID) misi(6); break;
      case 'rm':
        for (const p of ops) {
          const n = get(p); const [par, name] = parentOf(p);
          if (!n || !par) err(`rm: cannot remove '${p}': No such file or directory`);
          else if (n.type === 'd' && !flags.includes('r')) err(`rm: cannot remove '${p}': Is a directory`);
          else par.isi.delete(name);
        }
        break;
      case 'cp': case 'mv': {
        if (ops.length < 2) { err(`${cmd}: missing file operand`); break; }
        const src = get(ops[0]);
        if (!src) { err(`${cmd}: cannot stat '${ops[0]}': No such file or directory`); break; }
        let [par, name] = parentOf(ops[1]);
        const dst = get(ops[1]);
        if (dst && dst.type === 'd') { par = dst; name = norm(ops[0]).split('/').pop()!; }
        if (!par) { err(`${cmd}: cannot create '${ops[1]}': No such file or directory`); break; }
        if (src.type === 'd' && cmd === 'cp' && !flags.includes('r')) { err(`cp: -r not specified; omitting directory '${ops[0]}'`); break; }
        par.isi.set(name, cmd === 'cp' ? structuredCloneNode(src) : src);
        if (cmd === 'mv') { const [p0, n0] = parentOf(ops[0]); p0?.isi.delete(n0); }
        break;
      }
      case 'chmod': {
        const mode = r[0] ?? '';
        for (const p of r.slice(1)) {
          const n = get(p);
          if (!n) err(`chmod: cannot access '${p}': No such file or directory`);
          else if (n.type === 'f') n.x = /-x/.test(mode) ? false : /\+x|[157]/.test(mode) ? true : n.x;
        }
        break;
      }
      case 'export': {
        for (const kv of r) { const m = kv.match(/^(\w+)=(.*)$/); if (m) env[m[1]] = m[2]; }
        break;
      }
      case 'env': case 'printenv': Object.entries(env).forEach(([k, v]) => w(`${k}=${v}`)); break;
      case 'history': hist.forEach((h, i) => w(`${String(i + 1).padStart(4)}  ${h}`)); break;
      case 'clear': out.innerHTML = ''; break;
      case 'sudo': err(lang === 'id' ? 'sudo dinonaktifkan di terminal latihan 🙂' : 'sudo is disabled in the practice terminal 🙂'); break;
      case 'ros2': w(lang === 'id' ? 'ros2 belum terpasang di terminal latihan — itu di Modul 0 dan 2!' : 'ros2 is not installed here — that comes in Modules 0 and 2!'); break;
      default: {
        if (cmd.startsWith('./') || cmd.startsWith('/') || cmd.startsWith('~/')) {
          const n = get(cmd);
          if (!n) { err(`bash: ${cmd}: No such file or directory`); break; }
          if (n.type === 'd') { err(`bash: ${cmd}: Is a directory`); break; }
          if (!n.x) { err(`bash: ${cmd}: Permission denied`); if (cmd.endsWith('halo.sh')) misi(4); break; }
          n.isi.split('\n').filter((l) => l.trim() && !l.startsWith('#')).forEach((l) => exec(l, w));
          if (cmd.endsWith('halo.sh')) misi(5);
          break;
        }
        err(`${cmd}: command not found`);
      }
    }
  }

  function structuredCloneNode(n: F | D): F | D {
    return n.type === 'f' ? { ...n } : { type: 'd', isi: new Map([...n.isi].map(([k, v]) => [k, structuredCloneNode(v)])) };
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const line = input.value;
      print(`${'siswa@laptop'}:${short(cwd)}$ ${line}`, 'cmd');
      if (line.trim()) { hist.push(line); hi = hist.length; run(line); }
      input.value = '';
      paint();
    } else if (e.key === 'ArrowUp') {
      if (hi > 0) { hi--; input.value = hist[hi]; } e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      if (hi < hist.length) { hi++; input.value = hist[hi] ?? ''; } e.preventDefault();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const words = input.value.split(' ');
      const last = words.pop() ?? '';
      const slash = last.lastIndexOf('/');
      const dirPath = slash >= 0 ? last.slice(0, slash + 1) : '';
      const dir = get(dirPath || '.');
      if (dir?.type === 'd') {
        const hits = [...dir.isi.keys()].filter((k) => k.startsWith(last.slice(slash + 1)));
        if (hits.length === 1) {
          const n = dir.isi.get(hits[0])!;
          input.value = [...words, dirPath + hits[0] + (n.type === 'd' ? '/' : '')].join(' ');
        } else if (hits.length > 1) print(hits.join('  '));
      }
    } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.innerHTML = ''; }
  });
  el.querySelector('.term-win')!.addEventListener('click', () => input.focus({ preventScroll: true }));
  el.querySelector('[data-reset]')!.addEventListener('click', () => { init(); input.focus(); });
  init();
}
