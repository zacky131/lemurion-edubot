/**
 * End-to-end test of the Firestore lock, against the real project.
 * Creates a throwaway user, walks through every state, and deletes it again.
 *   npm run uji-kunci
 */
import { getAuth } from 'firebase-admin/auth';
import { db } from './admin';

const API_KEY = 'AIzaSyBfaE-hdaKIEGuUDm0rWuC1_re0oHD_cDM';
const BASE = 'https://firestore.googleapis.com/v1/projects/lemurion-edubot/databases/(default)/documents';
const auth = getAuth();
const email = `uji-kunci-${Date.now()}@example.com`;
const sandi = `Uji-${Math.random().toString(36).slice(2)}!`;
let gagal = 0;

function cek(nama: string, ok: boolean, info = '') {
  console.log(`${ok ? '  ok ' : 'GAGAL'}  ${nama}${info ? `  (${info})` : ''}`);
  if (!ok) gagal++;
}

async function masuk(): Promise<string> {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: sandi, returnSecureToken: true }),
  });
  const j = await r.json() as { idToken?: string; error?: { message: string } };
  if (!j.idToken) throw new Error(`Login gagal: ${j.error?.message} — aktifkan Email/Password di Authentication`);
  return j.idToken;
}

const get = (p: string, token?: string) =>
  fetch(`${BASE}/${p}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });

async function tulisProfil(uid: string, token: string, izinWali: boolean) {
  const fields = {
    nama: { stringValue: 'Uji Kunci' }, peran: { stringValue: 'mahasiswa' }, kota: { stringValue: 'Bandung' },
    email: { stringValue: email }, setujuPemasaran: { booleanValue: false }, izinWali: { booleanValue: izinWali },
    bahasa: { stringValue: 'id' },
  };
  return fetch(`${BASE.replace(/\/documents$/, '')}/documents:commit`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ writes: [{
      update: { name: `projects/lemurion-edubot/databases/(default)/documents/pengguna/${uid}`, fields },
      updateTransforms: [
        { fieldPath: 'dibuat', setToServerValue: 'REQUEST_TIME' },
        { fieldPath: 'diperbarui', setToServerValue: 'REQUEST_TIME' },
      ],
    }] }),
  });
}

const user = await auth.createUser({ email, password: sandi, emailVerified: false });
try {
  const konten = 'konten/modul__09-slam';
  cek('tanpa login: konten ditolak', (await get(konten)).status === 403);
  cek('tanpa login: studi kasus ditolak', (await get('konten/kasus__01-patroli-stok-malam')).status === 403);

  let token = await masuk();
  cek('login, email belum diverifikasi: konten ditolak', (await get(konten, token)).status === 403);

  await auth.updateUser(user.uid, { emailVerified: true });
  token = await masuk();
  cek('email terverifikasi, belum ada profil: konten ditolak', (await get(konten, token)).status === 403);

  const salah = await tulisProfil(user.uid, token, false);
  cek('profil tanpa izin wali/18+: ditolak', salah.status === 403, String(salah.status));
  const benar = await tulisProfil(user.uid, token, true);
  cek('profil lengkap: tersimpan', benar.status === 200, String(benar.status));

  const r = await get(konten, token);
  const j = await r.json() as { fields?: { html?: { stringValue: string } } };
  cek('profil lengkap: konten terbuka', r.status === 200 && (j.fields?.html?.stringValue.length ?? 0) > 1000,
    `${r.status}, ${j.fields?.html?.stringValue.length ?? 0} karakter`);

  const rk = await get('konten/kasus__01-patroli-stok-malam', token);
  const jk = await rk.json() as { fields?: { html?: { stringValue: string } } };
  cek('profil lengkap: studi kasus terbuka (dengan pembahasan)',
    rk.status === 200 && (jk.fields?.html?.stringValue ?? '').includes('id="pembahasan"'), String(rk.status));

  cek('pengguna tidak bisa mengubah konten', (await fetch(`${BASE}/${konten}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ fields: { html: { stringValue: 'dibajak' } } }),
  })).status === 403);
  cek('pengguna tidak bisa membaca profil orang lain', (await get('pengguna/bukan-milikku', token)).status === 403);
} finally {
  await db.collection('pengguna').doc(user.uid).delete();
  await auth.deleteUser(user.uid);
  console.log('Pengguna uji dihapus.');
}
console.log(gagal ? `\n${gagal} uji GAGAL` : '\nSemua uji lulus.');
process.exit(gagal ? 1 : 0);
