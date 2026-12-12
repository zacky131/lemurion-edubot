/**
 * Account page: sign in / sign up (Google or email), email verification,
 * profile (name, role, city, marketing consent), sign out, delete account.
 */
import {
  GoogleAuthProvider, createUserWithEmailAndPassword, getAdditionalUserInfo, deleteUser, onAuthStateChanged,
  sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup,
  signOut, type User,
} from 'firebase/auth';
import { lacak } from './lacak';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, ambilProfil, pesanGalat, simpanCacheAkun, type Profil } from './fb';
import type { TeksAkun } from '../i18n/akun';

const rootEl = document.querySelector<HTMLElement>('[data-akun]')!;
const T = JSON.parse(rootEl.dataset.teks!) as TeksAkun;
const lang = document.documentElement.lang === 'en' ? 'en' : 'id';
const $ = <E extends Element = HTMLElement>(sel: string) => rootEl.querySelector<E>(sel)!;
const $$ = <E extends Element = HTMLElement>(sel: string) => [...rootEl.querySelectorAll<E>(sel)];

// Where to go after signing in: ?lanjut=/id/modul/05-.../ (same-site paths only)
const lanjutParam = new URLSearchParams(location.search).get('lanjut');
const lanjut = lanjutParam && /^\/(?!\/)/.test(lanjutParam) ? lanjutParam : null;

type View = 'memuat' | 'keluar' | 'verifikasi' | 'profil' | 'masuk';
function tampil(v: View) {
  $$('[data-view]').forEach((el) => { el.hidden = el.dataset.view !== v; });
  const step = v === 'keluar' ? 1 : v === 'verifikasi' ? 2 : v === 'profil' ? 3 : v === 'masuk' ? 4 : 0;
  $$('[data-langkah]').forEach((li) => {
    const n = Number(li.dataset.langkah);
    li.classList.toggle('now', n === step);
    li.classList.toggle('done', n < step);
  });
}
function pesan(teks: string, jenis: 'ok' | 'galat' = 'ok') {
  const el = $('[data-pesan]');
  el.textContent = teks;
  el.dataset.jenis = jenis;
  el.hidden = !teks;
}
const galat = (e: unknown) => pesan(pesanGalat((e as { code?: string }).code ?? 'unknown', lang), 'galat');
async function sibuk<T>(btn: HTMLButtonElement | null, fn: () => Promise<T>) {
  if (btn) btn.disabled = true;
  try { return await fn(); } finally { if (btn) btn.disabled = false; }
}

// ---------------- signed out: tabs, Google, email ----------------
let mode: 'masuk' | 'daftar' = new URLSearchParams(location.search).get('mode') === 'daftar' ? 'daftar' : 'masuk';
function setMode(m: typeof mode) {
  mode = m;
  $$<HTMLButtonElement>('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === m)));
  const lbl = $('[data-label-sandi]');
  lbl.textContent = m === 'masuk' ? lbl.dataset.masuk! : lbl.dataset.daftar!;
  const sub = $<HTMLButtonElement>('[data-submit]');
  sub.textContent = m === 'masuk' ? sub.dataset.masuk! : sub.dataset.daftar!;
  $<HTMLInputElement>('input[name=sandi]').autocomplete = m === 'masuk' ? 'current-password' : 'new-password';
  $('[data-lupa]').hidden = m !== 'masuk';
  pesan('');
}
$$<HTMLButtonElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.tab as typeof mode)));
setMode(mode);

$<HTMLButtonElement>('[data-google]').addEventListener('click', (ev) =>
  sibuk(ev.currentTarget as HTMLButtonElement, async () => {
    try {
      const cred = await signInWithPopup(auth, new GoogleAuthProvider());
      lacak(getAdditionalUserInfo(cred)?.isNewUser ? 'sign_up' : 'login', { method: 'google' });
      pesan('');
    } catch (e) { galat(e); }
  }));

$<HTMLFormElement>('[data-form-email]').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget as HTMLFormElement;
  const email = (f.elements.namedItem('email') as HTMLInputElement).value.trim();
  const sandi = (f.elements.namedItem('sandi') as HTMLInputElement).value;
  sibuk($<HTMLButtonElement>('[data-submit]'), async () => {
    try {
      if (mode === 'masuk') {
        await signInWithEmailAndPassword(auth, email, sandi);
        lacak('login', { method: 'email' });
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email, sandi);
        await sendEmailVerification(cred.user, { url: location.href });
        lacak('sign_up', { method: 'email' });
      }
      pesan('');
    } catch (e) { galat(e); }
  });
});

$<HTMLButtonElement>('[data-lupa]').addEventListener('click', async () => {
  const email = $<HTMLInputElement>('input[name=email]').value.trim();
  if (!email) { pesan(T.isiEmailDulu, 'galat'); return; }
  try { await sendPasswordResetEmail(auth, email); pesan(T.resetTerkirim); } catch (e) { galat(e); }
});

// ---------------- verify email ----------------
$<HTMLButtonElement>('[data-sudah-verif]').addEventListener('click', (ev) =>
  sibuk(ev.currentTarget as HTMLButtonElement, async () => {
    const u = auth.currentUser;
    if (!u) return;
    await u.reload();
    if (u.emailVerified) {
      await u.getIdToken(true); // new token carries email_verified = true for the rules
      pesan('');
      await perbarui(u);
    } else pesan(T.verifBelum, 'galat');
  }));
$<HTMLButtonElement>('[data-kirim-ulang]').addEventListener('click', (ev) =>
  sibuk(ev.currentTarget as HTMLButtonElement, async () => {
    try { await sendEmailVerification(auth.currentUser!, { url: location.href }); pesan(T.verifTerkirim); } catch (e) { galat(e); }
  }));

// ---------------- profile ----------------
let profilAda: Profil | null = null;
function isiFormProfil(u: User, p: Profil | null) {
  const f = $<HTMLFormElement>('[data-form-profil]');
  (f.elements.namedItem('nama') as HTMLInputElement).value = p?.nama ?? u.displayName ?? '';
  (f.elements.namedItem('peran') as HTMLSelectElement).value = p?.peran ?? '';
  (f.elements.namedItem('kota') as HTMLInputElement).value = p?.kota ?? '';
  (f.elements.namedItem('setuju') as HTMLInputElement).checked = p?.setujuPemasaran ?? false;
  (f.elements.namedItem('wali') as HTMLInputElement).checked = p?.izinWali ?? false;
  const btn = $<HTMLButtonElement>('[data-simpan]');
  btn.textContent = p ? btn.dataset.labelUbah! : btn.dataset.labelBaru!;
}

$<HTMLFormElement>('[data-form-profil]').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget as HTMLFormElement;
  if (!f.reportValidity()) return;
  const u = auth.currentUser!;
  const data = {
    nama: (f.elements.namedItem('nama') as HTMLInputElement).value.trim().slice(0, 80),
    peran: (f.elements.namedItem('peran') as HTMLSelectElement).value,
    kota: (f.elements.namedItem('kota') as HTMLInputElement).value.trim().slice(0, 80),
    setujuPemasaran: (f.elements.namedItem('setuju') as HTMLInputElement).checked,
    izinWali: (f.elements.namedItem('wali') as HTMLInputElement).checked,
    email: u.email!,
    bahasa: lang,
    diperbarui: serverTimestamp(),
  };
  sibuk($<HTMLButtonElement>('[data-simpan]'), async () => {
    try {
      const ref = doc(db, 'pengguna', u.uid);
      if ((await getDoc(ref)).exists()) await updateDoc(ref, data);
      else await setDoc(ref, { ...data, dibuat: serverTimestamp() });
      pesan(T.tersimpan);
      const baru = !profilAda;
      if (baru) lacak('profil_lengkap', { peran: data.peran }); // role category only
      await perbarui(u);
      if (baru && lanjut) location.href = lanjut;
    } catch (e) { galat(e); }
  });
});

$<HTMLButtonElement>("button[data-ubah]").addEventListener('click', () => {
  if (auth.currentUser) { isiFormProfil(auth.currentUser, profilAda); tampil('profil'); }
});

// ---------------- sign out / delete ----------------
$$<HTMLButtonElement>('[data-keluar]').forEach((b) => b.addEventListener('click', async () => {
  await signOut(auth);
  simpanCacheAkun(null);
  pesan('');
}));

$<HTMLButtonElement>('[data-hapus]').addEventListener('click', (ev) => {
  if (!confirm(T.hapusYakin)) return;
  sibuk(ev.currentTarget as HTMLButtonElement, async () => {
    const u = auth.currentUser;
    if (!u) return;
    try {
      await deleteDoc(doc(db, 'pengguna', u.uid));
      await deleteUser(u);
      simpanCacheAkun(null);
      localStorage.removeItem('rtl-progress');
      pesan(T.terhapus);
    } catch (e) {
      galat(e);
      if ((e as { code?: string }).code === 'auth/requires-recent-login') { await signOut(auth); simpanCacheAkun(null); }
    }
  });
});

// ---------------- state machine ----------------
async function perbarui(u: User | null) {
  if (!u) { profilAda = null; tampil('keluar'); return; }
  if (!u.emailVerified) {
    $('[data-email]').textContent = u.email ?? '';
    tampil('verifikasi');
    return;
  }
  try {
    profilAda = await ambilProfil(u);
  } catch (e) { galat(e); return; }
  if (!profilAda) { isiFormProfil(u, null); tampil('profil'); return; }
  simpanCacheAkun(profilAda);
  if (lanjut) { location.replace(lanjut); return; } // came from a locked lesson: go back to it
  $('[data-nama]').textContent = profilAda.nama.split(' ')[0];
  $('[data-r-email]').textContent = profilAda.email;
  $('[data-r-peran]').textContent = T.peranLabel[profilAda.peran] ?? profilAda.peran;
  $('[data-r-kota]').textContent = profilAda.kota;
  $('[data-r-pemasaran]').textContent = profilAda.setujuPemasaran ? T.pemasaranYa : T.pemasaranTidak;
  const a = $<HTMLAnchorElement>('[data-lanjut]');
  if (lanjut) { a.href = lanjut; a.textContent = `${T.lanjut} →`; }
  tampil('masuk');
}

onAuthStateChanged(auth, (u) => { perbarui(u); });
