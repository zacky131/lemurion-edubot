// Copy images used by lessons in the private repo to public/gambar/ (git-ignored).
// Images alone are low value, so they are served publicly; the lesson text is not.
import fs from 'node:fs';
import path from 'node:path';

const kursus = process.env.RTL_KURSUS ?? path.resolve('..', 'robotika-tanpa-lab-kursus');
const src = path.join(kursus, 'modul', 'gambar');
const dst = path.resolve('public', 'gambar');
if (!fs.existsSync(src)) {
  console.warn(`[gambar] ${src} tidak ada — dilewati`);
  process.exit(0);
}
fs.rmSync(dst, { recursive: true, force: true });
fs.mkdirSync(dst, { recursive: true });
let n = 0;
for (const f of fs.readdirSync(src)) {
  if (/\.(png|jpe?g|svg|webp|gif)$/i.test(f)) { fs.copyFileSync(path.join(src, f), path.join(dst, f)); n++; }
}
console.log(`[gambar] ${n} gambar disalin ke public/gambar/`);
