// Small progressive enhancements. The site works without JavaScript;
// these only add convenience (copy buttons, theme, progress, account badge).
// Locked pages inject their lesson later and fire "rtl:isi-dimuat"; the
// copy buttons and table of contents are then set up again for the new content.

import { lacak, pilihanStatistik, setStatistik } from './lacak';

const root = document.documentElement;

// ---------- statistics consent banner (Google Analytics, see Base.astro) ----------
const banner = document.querySelector<HTMLElement>('[data-persetujuan]');
if (banner) {
  if (!pilihanStatistik()) banner.hidden = false;
  banner.querySelectorAll<HTMLButtonElement>('[data-statistik]').forEach((b) =>
    b.addEventListener('click', () => {
      setStatistik(b.dataset.statistik === 'ya');
      banner.hidden = true;
    }));
  // privacy page: "change choice" button shows the banner again
  document.querySelectorAll('[data-ubah-statistik]').forEach((b) =>
    b.addEventListener('click', () => { banner.hidden = false; banner.querySelector('button')?.focus(); }));
}

// ---------- video plays (self-hosted clips are not counted by Analytics on its own) ----------
document.addEventListener('play', (e) => {
  const v = e.target as HTMLVideoElement;
  if (!(v instanceof HTMLVideoElement) || v.dataset.dilacak) return;
  v.dataset.dilacak = '1'; // once per page view, not on every loop or resume
  const nama = v.querySelector('source')?.getAttribute('src')?.split('/').pop()?.replace('.mp4', '') ?? '';
  lacak('video_play', { video: nama });
}, true);

// ---------- theme ----------
document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
  const dark = root.dataset.theme !== 'dark';
  if (dark) root.dataset.theme = 'dark';
  else delete root.dataset.theme;
  localStorage.setItem('rtl-theme', dark ? 'dark' : 'light');
});

// ---------- remember language choice ----------
document.querySelectorAll<HTMLAnchorElement>('[data-set-lang]').forEach((a) =>
  a.addEventListener('click', () => localStorage.setItem('rtl-lang', a.dataset.setLang!)),
);

// ---------- mobile menu ----------
const menuBtn = document.querySelector<HTMLButtonElement>('[data-menu]');
menuBtn?.addEventListener('click', () => {
  const nav = document.getElementById('site-nav');
  const open = nav?.classList.toggle('open') ?? false;
  menuBtn.setAttribute('aria-expanded', String(open));
});
// Links to a section of the same page don't reload it, so close the menu ourselves
document.getElementById('site-nav')?.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('a')) return;
  document.getElementById('site-nav')?.classList.remove('open');
  menuBtn?.setAttribute('aria-expanded', 'false');
});

// ---------- account badge (no Firebase needed: cached name from the account page) ----------
function paintAccount() {
  const link = document.querySelector<HTMLAnchorElement>('[data-akun-link]');
  if (!link) return;
  let nama = '';
  try { nama = JSON.parse(localStorage.getItem('rtl-akun') ?? 'null')?.nama ?? ''; } catch { /* ignore */ }
  const label = link.querySelector('span');
  if (label) label.textContent = nama ? nama.split(' ')[0] : link.dataset.masuk ?? '';
  link.classList.toggle('is-in', !!nama);
}
paintAccount();
addEventListener('rtl:akun', paintAccount);

// ---------- copy buttons ----------
const copyLabel = root.dataset.copy ?? 'Copy';
const copiedLabel = root.dataset.copied ?? 'Copied!';
function setupCopy(scope: ParentNode = document) {
  scope.querySelectorAll<HTMLButtonElement>('[data-copy-btn]:not([data-ready])').forEach((btn) => {
    btn.dataset.ready = '';
    btn.textContent = copyLabel;
    btn.addEventListener('click', async () => {
      const code = btn.closest('figure')?.querySelector('pre')?.innerText ?? '';
      try {
        await navigator.clipboard.writeText(code.replace(/\n$/, ''));
        btn.textContent = copiedLabel;
        btn.classList.add('ok');
        setTimeout(() => { btn.textContent = copyLabel; btn.classList.remove('ok'); }, 1600);
      } catch { /* clipboard blocked: user can still select the text */ }
    });
  });
}
setupCopy();

// ---------- progress (stored only in this browser) ----------
const KEY = 'rtl-progress';
const readDone = (): string[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
};
const writeDone = (list: string[]) => localStorage.setItem(KEY, JSON.stringify([...new Set(list)]));

function paintProgress() {
  const done = new Set(readDone());
  document.querySelectorAll<HTMLElement>('[data-progress-id]').forEach((el) => {
    el.classList.toggle('is-done', done.has(el.dataset.progressId!));
  });
}
paintProgress();

const doneBtn = document.querySelector<HTMLButtonElement>('[data-mark-done]');
if (doneBtn) {
  const id = doneBtn.dataset.markDone!;
  const label = doneBtn.querySelector('span')!;
  const sync = () => {
    const on = readDone().includes(id);
    doneBtn.setAttribute('aria-pressed', String(on));
    label.textContent = on ? root.dataset.done! : root.dataset.markdone!;
  };
  sync();
  doneBtn.addEventListener('click', () => {
    const list = readDone();
    const selesai = !list.includes(id);
    writeDone(selesai ? [...list, id] : list.filter((x) => x !== id));
    if (selesai) lacak('tandai_selesai', { modul: id });
    sync();
    paintProgress();
  });
}

// ---------- reading progress bar ----------
const bar = document.querySelector<HTMLElement>('.read-progress');
if (bar) {
  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--p', String(max > 0 ? Math.min(1, scrollY / max) : 0));
  };
  addEventListener('scroll', update, { passive: true });
  addEventListener('rtl:isi-dimuat', update);
  update();
}

// ---------- table of contents: highlight the section being read ----------
let tocCleanup: (() => void) | null = null;
function setupToc() {
  tocCleanup?.();
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.toc a[href^="#"]')];
  const ids = [...new Set(links.map((a) => decodeURIComponent(a.hash.slice(1))))];
  const headings = ids.map((id) => document.getElementById(id)).filter((h): h is HTMLElement => !!h);
  if (!headings.length) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    let active = headings[0].id;
    for (const h of headings) if (h.getBoundingClientRect().top < innerHeight * 0.35) active = h.id;
    links.forEach((a) => a.classList.toggle('active', decodeURIComponent(a.hash.slice(1)) === active));
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  update();
  tocCleanup = () => removeEventListener('scroll', onScroll);
}
setupToc();

addEventListener('rtl:isi-dimuat', () => {
  setupCopy();
  setupToc();
});
