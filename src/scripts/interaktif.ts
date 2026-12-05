/**
 * Interactive parts of lesson pages:
 *  - widgets: <div data-interaktif="nama"> (from <!-- interaktif: nama --> in the lesson),
 *    each loaded only when it scrolls near the screen (three.js is ~150 KB; don't load it for nothing)
 *  - quiz cards: reveal the answer, mark yourself right/not yet, see the score
 * Runs again after a locked lesson is unlocked ("rtl:isi-dimuat").
 */
const WIDGETS: Record<string, () => Promise<{ mount: (el: HTMLElement) => void }>> = {
  'robot-3d': () => import('../widgets/robot3d'),
  turtlesim: () => import('../widgets/turtlesim'),
  'grafik-ros': () => import('../widgets/grafik-ros'),
  terminal: () => import('../widgets/terminal'),
  pid: () => import('../widgets/pid'),
  slam: () => import('../widgets/slam'),
  nav2: () => import('../widgets/nav2'),
};

const en = document.documentElement.lang === 'en';
const L = en
  ? { right: '✓ I got it', wrong: '✗ Not yet', score: (a: number, n: number, ok: number) => `Score: ${ok}/${n} · answered ${a}/${n}`, done: (ok: number, n: number) => ok === n ? 'Perfect! Ready for the next module.' : 'Re-read the sections of the questions you missed, then try again.', again: 'Try again', fail: 'This simulation could not start in your browser.' }
  : { right: '✓ Aku benar', wrong: '✗ Belum', score: (a: number, n: number, ok: number) => `Skor: ${ok}/${n} · terjawab ${a}/${n}`, done: (ok: number, n: number) => ok === n ? 'Sempurna! Siap lanjut ke modul berikutnya.' : 'Baca lagi bagian dari soal yang belum tepat, lalu coba lagi.', again: 'Ulangi', fail: 'Simulasi ini tidak bisa berjalan di browser-mu.' };

const io = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    io!.unobserve(e.target);
    load(e.target as HTMLElement);
  }), { rootMargin: '300px 0px' })
  : null;

async function load(el: HTMLElement) {
  const name = el.dataset.interaktif!;
  const loader = WIDGETS[name];
  if (!loader) { el.hidden = true; return; }
  try {
    const mod = await loader();
    el.innerHTML = '';
    mod.mount(el);
  } catch (err) {
    console.error(err);
    el.innerHTML = `<p class="interaktif-muat">${L.fail}</p>`;
  }
}

function setupWidgets() {
  document.querySelectorAll<HTMLElement>('[data-interaktif]:not([data-siap])').forEach((el) => {
    el.dataset.siap = '';
    if (io) io.observe(el); else load(el);
  });
}

function setupQuiz() {
  document.querySelectorAll<HTMLElement>('.kuis:not([data-siap])').forEach((deck) => {
    deck.dataset.siap = '';
    const cards = [...deck.querySelectorAll<HTMLElement>('.kartu-kuis')];
    const score = deck.querySelector<HTMLElement>('.kuis-skor')!;
    const update = () => {
      const answered = cards.filter((c) => c.dataset.hasil).length;
      const ok = cards.filter((c) => c.dataset.hasil === 'benar').length;
      score.hidden = answered === 0;
      score.innerHTML = `<div class="kuis-bar"><i style="width:${(ok / cards.length) * 100}%"></i></div><span>${L.score(answered, cards.length, ok)}</span>`;
      if (answered === cards.length) {
        const p = document.createElement('p');
        p.className = 'kuis-done';
        p.textContent = L.done(ok, cards.length);
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'linkish'; b.textContent = L.again;
        b.addEventListener('click', () => {
          cards.forEach((c) => { delete c.dataset.hasil; c.querySelector('details')!.open = false; });
          update();
        });
        p.append(' ', b);
        score.append(p);
      }
    };
    cards.forEach((card) => {
      const det = card.querySelector('details')!;
      const nilai = card.querySelector<HTMLElement>('.kuis-nilai')!;
      nilai.innerHTML = `<button type="button" data-h="benar">${L.right}</button><button type="button" data-h="belum">${L.wrong}</button>`;
      det.addEventListener('toggle', () => { nilai.hidden = !det.open; });
      nilai.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => {
        card.dataset.hasil = b.dataset.h!;
        update();
      }));
    });
  });
}

setupWidgets();
setupQuiz();
addEventListener('rtl:isi-dimuat', () => { setupWidgets(); setupQuiz(); });
