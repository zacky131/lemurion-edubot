/**
 * End-to-end test of the Firestore lock, against the real project.
 * Creates a throwaway user, walks through every state, and deletes it again.
 *   npm run uji-kunci
 */
import fs from 'node:fs';
import path from 'node:path';
import { getAuth } from 'firebase-admin/auth';
import { studiKasus } from '../src/lib/kurikulum';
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

  for (const k of studiKasus) {
    cek(`tanpa login: ${k.id} ditolak`, (await get(`konten/kasus__${k.id}`)).status === 403);
    const rk = await get(`konten/kasus__${k.id}`, token);
    const jk = await rk.json() as { fields?: { html?: { stringValue: string } } };
    const html = jk.fields?.html?.stringValue ?? '';
    // every figure must point at a file the build copied, and the demo clip must be embedded
    const gambar = [...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1]);
    const hilang = gambar.filter((s) => !s.startsWith('/gambar/') || !fs.existsSync(path.join('dist', s)));
    const video = [...html.matchAll(/src="(\/video\/[^"]+\.mp4)"/g)].map((m) => m[1]);
    cek(`profil lengkap: ${k.id} terbuka (pembahasan, ${gambar.length} gambar, ${video.length} video)`,
      rk.status === 200 && html.includes('id="pembahasan"') && gambar.length > 0 && hilang.length === 0
        && video.length > 0 && video.every((v) => fs.existsSync(path.join('dist', v))),
      hilang.length ? `hilang: ${hilang.join(', ')}` : String(rk.status));
  }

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
