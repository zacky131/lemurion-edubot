# CLAUDE.md — lemurion-edubot (public website repo)

Website of **Lemurion Edubot** (a product of Lemurion Robotics) for the course "Lab Robotika
Tanpa Lab". Astro 7 static site, bilingual `/id/` + `/en/`, hosted on Cloudflare Pages
(planned `lemurion-edubot.pages.dev`); Firebase project `lemurion-edubot` for Auth + Firestore
(Jakarta, `asia-southeast2`, Spark/free plan).

## Rules
- Lesson text is read from sibling repos (`../robotika-tanpa-lab` public, `../robotika-tanpa-lab-kursus`
  private) by `src/lib/sumber.ts` — never copy lesson text into this repo.
- **Locked content (Modul 3–11, their exercises + solutions, final project) must never reach `dist/`.**
  Pages render only `previewHtml` (intro + goals / first section) and the outline; the full HTML goes to
  Firestore `konten/{jenis}__{id}` via `npm run unggah-konten`. Do not use Astro content collections for
  the private repo. After changing rendering, grep `dist/` for sentences deep inside locked lessons.
- Firestore rules (`firestore.rules`): `konten` readable only with verified email + existing profile;
  `pengguna/{uid}` owner-only with field validation (role list must match `src/lib/peran.ts`;
  `izinWali == true` required). Deploy with `npm run aturan`.
- Profile = name, role, city, marketing consent (separate, unticked), age/guardian statement (required,
  UU PDP: under-18 needs guardian consent). Do not add fields without the author's approval.
- Never put an email address on the site; contact is LinkedIn only. Site brand is "Lemurion Edubot".
- Service-account keys live outside the repo (`~/.lemurion/`); user CSV exports are git-ignored.
- Firebase is only loaded on `/akun/` and locked pages (keep open pages light).
- Locked HTML uses `/__LANG__/` in links; `kunci.ts` swaps in the reader's language.
