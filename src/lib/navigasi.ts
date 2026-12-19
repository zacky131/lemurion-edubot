import { useT, type Lang } from '../i18n/ui';
import { lessonModules, finalProject, latihanUrl, studiKasus, kasusUrl, pad } from './kurikulum';

export interface Link { href: string; label: string }

/** Reading order: Modul 0, Latihan 00, Modul 1, … Latihan 11, final project, report template, case studies. */
export function urutan(lang: Lang): Link[] {
  const t = useT(lang);
  const list: Link[] = [];
  for (const m of lessonModules) {
    list.push({ href: `/${lang}/modul/${m.slug}/`, label: `${t('lesson.module')} ${m.no} — ${m.title[lang]}` });
    if (m.latihan) list.push({ href: latihanUrl(lang, m.latihan), label: `${t('path.exercise')} ${pad(m.no)}` });
  }
  list.push({ href: `/${lang}/proyek-akhir/`, label: finalProject.title[lang] });
  list.push({ href: `/${lang}/proyek-akhir/template-laporan/`, label: lang === 'id' ? 'Template laporan' : 'Report template' });
  for (const k of studiKasus) {
    list.push({ href: kasusUrl(lang, k), label: `${lang === 'id' ? 'Studi kasus' : 'Case study'} ${k.no} — ${k.title[lang]}` });
  }
  return list;
}

export function tetangga(lang: Lang, href: string) {
  const list = urutan(lang);
  const i = list.findIndex((l) => l.href === href);
  return { prev: i > 0 ? list[i - 1] : undefined, next: i >= 0 ? list[i + 1] : undefined };
}
