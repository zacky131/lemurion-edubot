import type { Lang } from '../i18n/ui';
import { renderLesson, solutionsMarkdown, LANG_PLACEHOLDER, type Rendered } from './markdown';
import { teks, solusiLatihan, type Sumber } from './sumber';

/** Markdown of a page, with example solutions appended to locked exercises. */
export function markdownHalaman(s: Sumber) {
  let md = teks(s);
  if (s.jenis === 'latihan' && s.terkunci) md += solutionsMarkdown(solusiLatihan(s.id));
  return md;
}

/** Rendered page for the static site (locked pages only use the preview parts). */
export function renderHalaman(s: Sumber, lang: Lang): Promise<Rendered> {
  return renderLesson(markdownHalaman(s), { lang, repo: s.repo, source: s.rel });
}

/** Full HTML for Firestore: language placeholder instead of /id/ or /en/. */
export async function renderKonten(s: Sumber): Promise<string> {
  const doc = await renderLesson(markdownHalaman(s), { lang: LANG_PLACEHOLDER, repo: s.repo, source: s.rel });
  return doc.html;
}
