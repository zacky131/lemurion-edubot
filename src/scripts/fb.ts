/**
 * Firebase in the browser. Loaded only on the account page and on locked lesson pages,
 * so open pages (home, Modul 0–2) stay light.
 *
 * The config below is public by design: it only identifies the project. What protects the
 * data are the Firestore security rules in firestore.rules.
 */
import { initializeApp } from 'firebase/app';
import { getAuth, type User } from 'firebase/auth';
import { getFirestore, doc, getDoc, collection, getDocs, query, orderBy } from 'firebase/firestore';

const app = initializeApp({
  apiKey: 'AIzaSyBfaE-hdaKIEGuUDm0rWuC1_re0oHD_cDM',
  authDomain: 'lemurion-edubot.firebaseapp.com',
  projectId: 'lemurion-edubot',
  storageBucket: 'lemurion-edubot.firebasestorage.app',
  messagingSenderId: '988133589900',
  appId: '1:988133589900:web:75738d7325c18dc5c20ca9',
});

export const auth = getAuth(app);
auth.languageCode = document.documentElement.lang || 'id';
export const db = getFirestore(app);

import type { Peran } from '../lib/peran';

export interface Profil {
  nama: string;
  peran: Peran;
  kota: string;
  email: string;
  setujuPemasaran: boolean;
  izinWali: boolean;
  bahasa: string;
}

export async function ambilProfil(user: User): Promise<Profil | null> {
  const snap = await getDoc(doc(db, 'pengguna', user.uid));
  return snap.exists() ? (snap.data() as Profil) : null;
}

/** Remember the first name for the header badge on pages that don't load Firebase. */
export function simpanCacheAkun(profil: Pick<Profil, 'nama'> | null) {
  if (profil) localStorage.setItem('rtl-akun', JSON.stringify({ nama: profil.nama }));
  else localStorage.removeItem('rtl-akun');
  dispatchEvent(new Event('rtl:akun'));
}

/** Full HTML of a locked page. Large pages are split into ordered parts. */
export async function ambilKonten(id: string): Promise<string> {
  const ref = doc(db, 'konten', id);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw Object.assign(new Error('not-found'), { code: 'not-found' });
  const data = snap.data() as { html?: string; bagian?: number };
  if (!data.bagian) return data.html ?? '';
  const parts = await getDocs(query(collection(ref, 'bagian'), orderBy('urut')));
  return parts.docs.map((d) => (d.data() as { html: string }).html).join('');
}

/** Friendly message for a Firebase error code. */
export function pesanGalat(code: string, lang: string): string {
  const id = lang !== 'en';
  const m: Record<string, [string, string]> = {
    'auth/invalid-credential': ['Email atau kata sandi salah.', 'Wrong email or password.'],
    'auth/invalid-email': ['Format email tidak valid.', 'That email address is not valid.'],
    'auth/user-not-found': ['Akun dengan email ini belum ada.', 'No account uses this email.'],
    'auth/wrong-password': ['Email atau kata sandi salah.', 'Wrong email or password.'],
    'auth/email-already-in-use': ['Email ini sudah terdaftar. Silakan masuk.', 'This email is already registered. Please sign in.'],
    'auth/weak-password': ['Kata sandi minimal 6 karakter.', 'Password must be at least 6 characters.'],
    'auth/too-many-requests': ['Terlalu banyak percobaan. Tunggu beberapa menit.', 'Too many attempts. Please wait a few minutes.'],
    'auth/popup-closed-by-user': ['Jendela Google ditutup sebelum selesai.', 'The Google window was closed before finishing.'],
    'auth/popup-blocked': ['Browser memblokir jendela Google. Izinkan pop-up lalu coba lagi.', 'Your browser blocked the Google window. Allow pop-ups and try again.'],
    'auth/network-request-failed': ['Koneksi internet bermasalah. Coba lagi.', 'Network problem. Please try again.'],
    'auth/requires-recent-login': ['Demi keamanan, masuk ulang dulu lalu ulangi.', 'For security, sign in again and retry.'],
    'auth/account-exists-with-different-credential': ['Email ini terdaftar dengan cara masuk lain. Coba masuk dengan email & kata sandi.', 'This email uses another sign-in method. Try email & password.'],
    'permission-denied': ['Akses ditolak. Pastikan email sudah diverifikasi dan profil sudah diisi.', 'Access denied. Make sure your email is verified and your profile is complete.'],
    'unavailable': ['Server tidak bisa dihubungi. Periksa koneksi lalu muat ulang halaman.', 'Cannot reach the server. Check your connection and reload.'],
    'not-found': ['Materi ini belum diunggah. Coba lagi nanti.', 'This lesson has not been uploaded yet. Please try later.'],
  };
  const hit = m[code];
  return hit ? hit[id ? 0 : 1] : id ? `Terjadi kesalahan (${code}).` : `Something went wrong (${code}).`;
}
