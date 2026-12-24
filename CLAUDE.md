# CLAUDE.md — lemurion-edubot (public website repo)

Website of **Lemurion Edubot** (a product of Lemurion Robotics) for the course "Lab Robotika
Tanpa Lab". Astro 7 static site, bilingual `/id/` + `/en/`. Everything is on Firebase project
`lemurion-edubot` (Spark/free plan): Hosting (`lemurion-edubot.web.app`, author chose Firebase over
Cloudflare for multiple custom domains per project and a future mobile app), Auth, Firestore
(Jakarta, `asia-southeast2`). Spark hosting allows ~360 MB transfer/day: keep pages light.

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
- Contact = LinkedIn + the business Gmail in `src/lib/kontak.ts` (author decision 2026-12-24). It is joined at
  runtime so it never appears in the built HTML; no other email address on the site. The contact form only opens
  a `mailto:` draft, it stores and sends nothing. Site brand is "Lemurion Edubot".
- Service-account keys live outside the repo (`~/.lemurion/`); user CSV exports are git-ignored.
- Firebase is only loaded on `/akun/` and locked pages (keep open pages light).
- Google Analytics: Google tag (gtag.js) for GA4 stream `G-RW7R1X1WRF` at the top of
  `<head>` in `Base.astro`, with consent mode (analytics denied until the banner's "Izinkan"; choice in
  localStorage `rtl-statistik`; ads always denied). Events go through `src/scripts/lacak.ts`: never send
  email, name, city or uid, only categories. If events or data change, update the privacy page `#statistik`.
- Locked HTML uses `/__LANG__/` in links; `kunci.ts` swaps in the reader's language.
- Case studies (`/[lang]/studi-kasus/<id>/`, list in `kurikulum.ts` `studiKasus`) are locked too:
  Firestore `konten/kasus__<id>` = private `studi-kasus/<id>/README.md` + `solusi/PEMBAHASAN.md`
  (as an H2 "Pembahasan", headings demoted) + solution code. The public page shows the intro + client
  brief only. Starter code is published by the kursus repo's `terbitkan_kode.py` to
  `course/studi-kasus/<id>/mulai`. Add a case = entry in `studiKasus` + `npm run deploy`.
- Achievements carousel + press links: `src/components/Pencapaian.astro` (bottom of the home page). Its photos live
  in `public/pencapaian/`, not `public/gambar/` (wiped by every build). Crop out personal names in photos.
