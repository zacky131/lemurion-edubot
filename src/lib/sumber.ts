/**
 * Where lesson Markdown comes from.
 *
 *   ../robotika-tanpa-lab          public repo  → Modul 0–2, open to everyone
 *   ../robotika-tanpa-lab-kursus   private repo → Modul 3–11, final project, case studies; locked
 *
 * Files are read directly from disk (not via Astro content collections), so locked text
 * never enters Astro's data store or the static build. Only the preview of a locked page
 * (title, goals, outline) is written into public HTML; the full text is uploaded to
 * Firestore by scripts/unggah-konten.ts.
 *
 * Override the locations with RTL_PUBLIK / RTL_KURSUS if the repos live elsewhere.
 */
import fs from 'node:fs';
import path from 'node:path';

const INDUK = path.resolve(process.cwd(), '..');
export const DIR_PUBLIK = process.env.RTL_PUBLIK ?? path.join(INDUK, 'robotika-tanpa-lab');
export const DIR_KURSUS = process.env.RTL_KURSUS ?? path.join(INDUK, 'robotika-tanpa-lab-kursus');

export type Repo = 'publik' | 'kursus';
export type Jenis = 'modul' | 'latihan' | 'proyek' | 'kasus';

export interface Sumber {
  jenis: Jenis;
  /** URL slug, e.g. "03-service-action-launch", "03-kura-kurir", "template-laporan" */
  id: string;
  repo: Repo;
  /** path inside its repo, e.g. "modul/03-....md" or "course/modul/02-....md" */
  rel: string;
  /** locked = only signed-in users may read the full text */
  terkunci: boolean;
}

const baca = (repo: Repo, rel: string) =>
  fs.readFileSync(path.join(repo === 'publik' ? DIR_PUBLIK : DIR_KURSUS, rel), 'utf-8');

export function teks(s: Sumber) {
  return baca(s.repo, s.rel);
}

export function sumberModul(slug: string, terkunci: boolean): Sumber {
  return terkunci
    ? { jenis: 'modul', id: slug, repo: 'kursus', rel: `modul/${slug}.md`, terkunci }
    : { jenis: 'modul', id: slug, repo: 'publik', rel: `course/modul/${slug}.md`, terkunci };
}

export function sumberLatihan(id: string, terkunci: boolean): Sumber {
  return terkunci
    ? { jenis: 'latihan', id, repo: 'kursus', rel: `latihan/${id}/README.md`, terkunci }
    : { jenis: 'latihan', id, repo: 'publik', rel: `course/latihan/${id}/README.md`, terkunci };
}

export const PROYEK = ['index', 'template-laporan'] as const;
export function sumberProyek(id: (typeof PROYEK)[number]): Sumber {
  return {
    jenis: 'proyek', id, repo: 'kursus', terkunci: true,
    rel: id === 'index' ? 'proyek-akhir/README.md' : `proyek-akhir/${id}.md`,
  };
}

/** Case study brief: studi-kasus/<id>/README.md (always locked). */
export function sumberKasus(id: string): Sumber {
  return { jenis: 'kasus', id, repo: 'kursus', rel: `studi-kasus/${id}/README.md`, terkunci: true };
}

/** Firestore document id for a locked page */
export const idKonten = (s: Sumber) => `${s.jenis}__${s.id}`;

// ---------- example solutions shown on locked exercise pages ----------
const EKS_SOLUSI = new Set(['.py', '.xacro', '.yaml', '.yml', '.msg', '.srv', '.action', '.md', '.txt']);
const BAHASA: Record<string, string> = {
  '.py': 'python', '.xacro': 'xml', '.yaml': 'yaml', '.yml': 'yaml', '.msg': 'text',
  '.srv': 'text', '.action': 'text', '.md': 'markdown', '.txt': 'text',
};

export interface BerkasSolusi { path: string; bahasa: string; isi: string }

/** Readable solution files of a locked exercise (skips tests, resources, generated files). */
export function solusiLatihan(id: string): BerkasSolusi[] {
  return berkasSolusi(path.join(DIR_KURSUS, 'latihan', id, 'solusi'));
}

/** Case-study debrief (solusi/PEMBAHASAN.md), or '' if there is none. */
export function pembahasanKasus(id: string): string {
  const p = path.join(DIR_KURSUS, 'studi-kasus', id, 'solusi', 'PEMBAHASAN.md');
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf-8') : '';
}

/** Solution code of a case study (the debrief is rendered as prose, not as a file). */
export function solusiKasus(id: string): BerkasSolusi[] {
  return berkasSolusi(path.join(DIR_KURSUS, 'studi-kasus', id, 'solusi'), ['PEMBAHASAN.md']);
}

function berkasSolusi(akar: string, lewati: string[] = []): BerkasSolusi[] {
  if (!fs.existsSync(akar)) return [];
  const hasil: BerkasSolusi[] = [];
  const jalan = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (['test', 'resource', '__pycache__', 'build', 'install', 'log'].includes(e.name)) continue;
        jalan(p);
      } else {
        const ext = path.extname(e.name);
        if (!EKS_SOLUSI.has(ext) || e.name === '__init__.py' || e.name === 'setup.py') continue;
        if (dir === akar && lewati.includes(e.name)) continue;
        const isi = fs.readFileSync(p, 'utf-8');
        if (!isi.trim()) continue;
        hasil.push({ path: path.relative(akar, p).split(path.sep).join('/'), bahasa: BAHASA[ext] ?? 'text', isi });
      }
    }
  };
  jalan(akar);
  return hasil;
}

/** Images referenced by locked lessons are copied to public/gambar/ (see scripts/salin-gambar.mjs). */
export const DIR_GAMBAR_KURSUS = path.join(DIR_KURSUS, 'modul', 'gambar');
