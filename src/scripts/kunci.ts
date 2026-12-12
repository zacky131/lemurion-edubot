/**
 * Locked lesson page: the static HTML only holds a preview (intro + goals).
 * For a signed-in, verified user with a profile, fetch the full text from Firestore
 * and swap it in. Otherwise show the right step: sign in, verify email, or fill profile.
 */
import { onAuthStateChanged } from 'firebase/auth';
import { auth, ambilProfil, ambilKonten, pesanGalat, simpanCacheAkun } from './fb';
import { lacak } from './lacak';

const prose = document.querySelector<HTMLElement>('[data-kunci]');
const panel = document.querySelector<HTMLElement>('[data-kunci-panel]');
const lang = document.documentElement.lang || 'id';

function tampil(state: 'memuat' | 'masuk' | 'verifikasi' | 'profil' | 'galat', pesan = '') {
  if (!panel) return;
  panel.hidden = false;
  panel.dataset.state = state;
  // which step stops readers of locked lessons (sign in / verify / profile)
  if (state !== 'memuat') lacak('materi_terkunci', { langkah: state, materi: prose?.dataset.kunci ?? '' });
  panel.querySelectorAll<HTMLElement>('[data-step]').forEach((s) => { s.hidden = s.dataset.step !== state; });
  const out = panel.querySelector<HTMLElement>('[data-galat]');
  if (out) out.textContent = pesan;
}

if (prose && panel) {
  tampil('memuat');
  onAuthStateChanged(auth, async (user) => {
    if (!user) { simpanCacheAkun(null); tampil('masuk'); return; }
    if (!user.emailVerified) { tampil('verifikasi'); return; }
    try {
      const profil = await ambilProfil(user);
      if (!profil) { tampil('profil'); return; }
      simpanCacheAkun(profil);
      const html = await ambilKonten(prose.dataset.kunci!);
      prose.innerHTML = html.replaceAll('/__LANG__/', `/${lang}/`);
      prose.classList.add('is-unlocked');
      lacak('buka_materi', { materi: prose.dataset.kunci! });
      panel.hidden = true;
      dispatchEvent(new Event('rtl:isi-dimuat'));
      if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
    } catch (e) {
      const code = (e as { code?: string }).code ?? 'unknown';
      tampil('galat', pesanGalat(code, lang));
    }
  });
}
