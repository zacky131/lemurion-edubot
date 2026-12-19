/**
 * Upload the full text of locked pages (Modul 3–11, their exercises with solutions,
 * final project, case studies with debrief + solution) to Firestore: konten/{jenis}__{id}. Firestore rules let only
 * signed-in, verified users with a profile read it.
 *
 *   npm run unggah-konten            upload everything
 *   npm run unggah-konten -- --cek   only render and report sizes (no upload)
 */
import { createHash } from 'node:crypto';
import { lessonModules, studiKasus } from '../src/lib/kurikulum';
import { sumberModul, sumberLatihan, sumberProyek, sumberKasus, PROYEK, idKonten, type Sumber } from '../src/lib/sumber';
import { renderKonten } from '../src/lib/halaman';

const BATAS = 900_000; // Firestore documents max out at 1 MiB; keep a margin

const sumber: Sumber[] = [
  ...lessonModules.filter((m) => m.kunci).flatMap((m) => [
    sumberModul(m.slug!, true),
    ...(m.latihan ? [sumberLatihan(m.latihan, true)] : []),
  ]),
  ...PROYEK.map((id) => sumberProyek(id)),
  ...studiKasus.map((k) => sumberKasus(k.id)),
];

const cekSaja = process.argv.includes('--cek');
const db = cekSaja ? null : (await import('./admin')).db;

let total = 0;
for (const s of sumber) {
  const html = await renderKonten(s);
  const bytes = Buffer.byteLength(html);
  total += bytes;
  const id = idKonten(s);
  const bagian: string[] = [];
  for (let i = 0; i < html.length; ) {
    // split by characters, staying under BATAS bytes per part
    let j = Math.min(html.length, i + BATAS / 2);
    while (j < html.length && Buffer.byteLength(html.slice(i, j)) < BATAS - 4096) j = Math.min(html.length, j + 20_000);
    bagian.push(html.slice(i, j));
    i = j;
  }
  console.log(`${id.padEnd(40)} ${(bytes / 1024).toFixed(0).padStart(5)} KB  ${bagian.length > 1 ? `${bagian.length} bagian` : ''}`);
  if (!db) continue;

  const ref = db.collection('konten').doc(id);
  const lama = await ref.collection('bagian').listDocuments();
  await Promise.all(lama.map((d) => d.delete()));
  const meta = { versi: createHash('sha256').update(html).digest('hex').slice(0, 12), diperbarui: new Date(), sumber: s.rel };
  if (bagian.length === 1) {
    await ref.set({ ...meta, html });
  } else {
    await ref.set({ ...meta, bagian: bagian.length });
    for (const [urut, h] of bagian.entries()) await ref.collection('bagian').doc(String(urut).padStart(3, '0')).set({ urut, html: h });
  }
}
console.log(`\n${sumber.length} halaman, ${(total / 1024 / 1024).toFixed(2)} MB${db ? ' diunggah ke Firestore' : ' (cek saja, tidak diunggah)'}`);
