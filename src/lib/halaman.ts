import type { Lang } from '../i18n/ui';
import { renderLesson, solutionsMarkdown, LANG_PLACEHOLDER, type Rendered } from './markdown';
import { teks, solusiLatihan, solusiKasus, pembahasanKasus, type Sumber } from './sumber';

/** Markdown of a page, with example solutions appended to locked exercises and case studies. */
export function markdownHalaman(s: Sumber) {
  let md = teks(s);
  if (s.jenis === 'latihan' && s.terkunci) md += solutionsMarkdown(solusiLatihan(s.id));
  if (s.jenis === 'kasus') md += pembahasanMarkdown(pembahasanKasus(s.id)) + solutionsMarkdown(solusiKasus(s.id));
  return md;
}

/**
 * The debrief as one H2 section "Pembahasan": its H1 is dropped and every other heading moves
 * one level down (outside code fences, which may contain example Markdown).
 */
function pembahasanMarkdown(md: string) {
  if (!md.trim()) return '';
  let pagar = '';
  const baris = md.replace(/\r\n/g, '\n').split('\n').flatMap((b) => {
    const f = b.match(/^\s*(`{3,}|~{3,})/);
    if (f) pagar = !pagar ? f[1] : b.trim().startsWith(pagar) ? '' : pagar;
    else if (!pagar) {
      if (/^# /.test(b)) return [];
      if (/^#{2,5} /.test(b)) return ['#' + b];
    }
    return [b];
  });
  return `\n\n## Pembahasan\n\n${baris.join('\n').trim()}\n`;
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
