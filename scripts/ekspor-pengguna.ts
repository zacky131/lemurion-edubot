/**
 * Export users who AGREED to marketing emails to a CSV for your mailing tool.
 *   npm run ekspor-pengguna                 → pengguna-pemasaran-YYYY-MM-DD.csv
 *   npm run ekspor-pengguna -- --semua      → every user (for statistics; do NOT email them)
 * The CSV contains personal data: keep it out of git and delete it after importing.
 */
import fs from 'node:fs';
import { db } from './admin';

const semua = process.argv.includes('--semua');
let q: FirebaseFirestore.Query = db.collection('pengguna');
if (!semua) q = q.where('setujuPemasaran', '==', true);
const snap = await q.get();

const kolom = ['email', 'nama', 'peran', 'kota', 'bahasa', 'setujuPemasaran', 'dibuat'];
const sel = (v: unknown) => {
  const s = v && typeof v === 'object' && 'toDate' in v ? (v as { toDate(): Date }).toDate().toISOString() : String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const baris = snap.docs.map((d) => kolom.map((k) => sel(d.get(k))).join(','));
const nama = `pengguna-${semua ? 'semua' : 'pemasaran'}-${new Date().toISOString().slice(0, 10)}.csv`;
fs.writeFileSync(nama, '\uFEFF' + [kolom.join(','), ...baris].join('\n'), 'utf-8');
console.log(`${snap.size} pengguna → ${nama}`);
