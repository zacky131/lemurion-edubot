// Copy images used by lessons and case studies in the private repo to public/gambar/
// (git-ignored). Images alone are low value, so they are served publicly; the text is not.
//   modul/gambar/*                    -> public/gambar/*
//   studi-kasus/<id>/gambar/*         -> public/gambar/studi-kasus/<id>/*
import fs from 'node:fs';
import path from 'node:path';

const kursus = process.env.RTL_KURSUS ?? path.resolve('..', 'robotika-tanpa-lab-kursus');
const dst = path.resolve('public', 'gambar');
const GAMBAR = /\.(png|jpe?g|svg|webp|gif)$/i;
if (!fs.existsSync(path.join(kursus, 'modul', 'gambar'))) {
  console.warn(`[gambar] ${kursus}/modul/gambar tidak ada — dilewati`);
  process.exit(0);
}
fs.rmSync(dst, { recursive: true, force: true });
let n = 0;
function salin(src, ke) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(ke, { recursive: true });
  for (const f of fs.readdirSync(src)) {
    if (GAMBAR.test(f)) { fs.copyFileSync(path.join(src, f), path.join(ke, f)); n++; }
  }
}
salin(path.join(kursus, 'modul', 'gambar'), dst);
const sk = path.join(kursus, 'studi-kasus');
if (fs.existsSync(sk)) {
  for (const id of fs.readdirSync(sk)) salin(path.join(sk, id, 'gambar'), path.join(dst, 'studi-kasus', id));
}
console.log(`[gambar] ${n} gambar disalin ke public/gambar/`);
