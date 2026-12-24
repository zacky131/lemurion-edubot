export const languages = { id: 'Bahasa Indonesia', en: 'English' } as const;
export type Lang = keyof typeof languages;
export const langs = Object.keys(languages) as Lang[];
export const defaultLang: Lang = 'id';

export const ui = {
  id: {
    'site.name': 'Lemurion Edubot',
    'site.by': 'oleh Lemurion Robotics',
    'site.tagline': 'Belajar robotika otonom tanpa perlu lab mahal',
    'site.description':
      'Lemurion Edubot: kursus robotika & ROS 2 berbahasa Indonesia berbasis simulasi. Cukup laptop biasa — tanpa GPU khusus, tanpa robot fisik.',
    'nav.skip': 'Lompat ke isi',
    'nav.course': 'Kursus',
    'nav.cases': 'Studi Kasus',
    'nav.lab': 'Lab 3D',
    'nav.programs': 'Program',
    'nav.about': 'Pengajar',
    'nav.start': 'Mulai belajar',
    'nav.menu': 'Menu',
    'nav.account': 'Masuk',
    'nav.account.label': 'Akun',
    'theme.toggle': 'Ganti tema terang/gelap',
    'lang.switch': 'Bahasa',

    'home.eyebrow': 'ROS 2 Jazzy · Gazebo Harmonic · Laptop biasa',
    'home.title.a': 'Belajar robotika otonom',
    'home.title.b': 'tanpa lab mahal.',
    'home.lead':
      'Lab-mu adalah laptopmu. Semua latihan berjalan di simulasi — tanpa GPU khusus, tanpa membeli robot. Mulai dari terminal pertama sampai robot yang menavigasi sendiri.',
    'home.cta.start': 'Mulai Modul 0',
    'home.cta.syllabus': 'Lihat silabus (PDF)',
    'home.free': 'Semua modul gratis — Modul 0–2 tanpa akun, 3–11 cukup daftar',
    'home.why.title': 'Kenapa "tanpa lab"?',
    'home.why.1.t': 'Simulasi dulu',
    'home.why.1.d':
      'Robot di Gazebo memakai kode yang sama dengan robot sungguhan. Salah di simulasi itu gratis.',
    'home.why.2.t': 'Laptop biasa',
    'home.why.2.d': 'RAM 8 GB cukup untuk mulai. Tidak perlu kartu grafis khusus.',
    'home.why.3.t': 'Windows pun bisa',
    'home.why.3.d': 'Pakai WSL2 di Windows 11 — tidak perlu dual boot. Panduannya ada di Modul 0.',
    'home.why.4.t': 'Berbahasa Indonesia',
    'home.why.4.d': 'Penjelasan, latihan, dan kode contoh dalam bahasa yang kamu pakai sehari-hari.',
    'home.path.title': 'Peta belajar',
    'home.path.lead':
      'Dua belas langkah dari laptop kosong sampai robot kurir yang menavigasi sendiri.',
    'home.programs.title': 'Untuk siapa?',
    'home.programs.1.who': 'Mahasiswa & pembelajar mandiri',
    'home.programs.1.what': 'Kursus online "ROS 2 & Robotika Otonom dari Nol"',
    'home.programs.1.how': 'Gratis: Modul 0–2 terbuka, Modul 3–11 cukup daftar akun',
    'home.programs.2.who': 'Tim robot kampus (KRI, KRAI, KRTI)',
    'home.programs.2.what': 'Bootcamp 4 akhir pekan: ROS 2, computer vision, otonomi PX4',
    'home.programs.2.how': 'Online live, per tim',
    'home.programs.3.who': 'Pelajar SMA/SMK atau sederajat & guru',
    'home.programs.3.what': 'Kurikulum robotika sekolah + bimtek guru',
    'home.programs.3.how': 'Online-first, dengan pendampingan',
    'home.programs.4.who': 'Ekstrakurikuler sekolah',
    'home.programs.4.what': 'Program ekskul robotika: materi mingguan + pendampingan pembina',
    'home.programs.4.how': 'Per sekolah, online atau hybrid',
    'home.programs.free': 'Gratis',
    'home.programs.service': 'Layanan',
    'home.webinar': 'Webinar gratis diadakan sesekali. Ikuti LinkedIn dan notifikasi email untuk jadwalnya (WIB).',
    'home.about.title': 'Pengajar',
    'home.about.name': 'Peneliti PhD Robotika dan Physical AI',
    'home.contact.title': 'Konsultasi Pengembangan Program Robotika',
    'home.contact.lead':
      'Konsultasi dan kerja sama dari perguruan tinggi, sekolah, dan lembaga ' +
      'untuk perancangan program robotika, bootcamp tim robot, pendampingan sekolah, program ' +
      'ekstrakurikuler, dan webinar. Silakan hubungi:',

    'contact.button': 'Klik via LinkedIn',

    'path.stage.1': 'Fondasi',
    'path.stage.2': 'Membangun robot',
    'path.stage.3': 'Otonomi',
    'path.stage.4': 'Bonus & proyek',
    'path.free': 'Gratis',
    'path.locked': 'Gratis · perlu akun',
    'path.done': 'Selesai',
    'path.exercise': 'Latihan',

    'lesson.module': 'Modul',
    'lesson.estimate': 'Estimasi',
    'lesson.outcome': 'Hasil akhir',
    'lesson.onthispage': 'Di halaman ini',
    'lesson.coursemap': 'Peta kursus',
    'lesson.prev': 'Sebelumnya',
    'lesson.next': 'Berikutnya',
    'lesson.markdone': 'Tandai modul selesai',
    'lesson.isdone': 'Modul selesai ✓',
    'lesson.edit': 'Lihat sumber di GitHub',
    'lesson.exercise.for': 'Latihan untuk',
    'lesson.back': 'Kembali ke modul',
    'lesson.translation':
      '',
    'kunci.judul': 'Lanjutkan dengan akun gratis',
    'kunci.lead': 'Modul 3–11 dan proyek akhir gratis. Daftar sekali, semua materi terbuka — termasuk contoh solusi.',
    'kunci.daftar': 'Daftar gratis',
    'kunci.masuk': 'Sudah punya akun? Masuk',
    'kunci.memuat': 'Memuat materi…',
    'kunci.verifikasi': 'Verifikasi emailmu dulu untuk membuka materi ini.',
    'kunci.profil': 'Satu langkah lagi: lengkapi profilmu (nama, peran, kota).',
    'kunci.keakun': 'Buka halaman akun',
    'kunci.ulang': 'Muat ulang',
    'kunci.isi': 'Isi materi ini',
    'kunci.badge': 'Perlu akun gratis',
    'footer.privacy': 'Kebijakan privasi',
    'footer.support': 'Dukung kursus ini',
    'home.support': 'Kursus ini gratis untuk semua. Kalau bermanfaat untukmu, kamu bisa ikut mendukungnya, sukarela dan seikhlasnya.',
    'home.support.link': 'Lihat cara mendukung',
    'code.copy': 'Salin',
    'code.copied': 'Tersalin!',
    'answers.show': 'Kunci jawaban',

    'footer.license':
      'Materi pelajaran: CC BY-NC 4.0 · Kode: MIT',
    'footer.source': 'Kode sumber di GitHub',
    'footer.made': 'Kursus Lab Robotika Tanpa Lab — dibuat untuk pembelajar robotika di Indonesia.',
    'consent.label': 'Persetujuan statistik',
    'consent.text': 'Bolehkan kami memakai Google Analytics untuk menghitung kunjungan? Ini membantu kami memperbaiki materi. Tanpa iklan.',
    'consent.more': 'Selengkapnya',
    'consent.yes': 'Izinkan',
    'consent.no': 'Tolak',
    '404.title': 'Halaman tidak ditemukan',
    '404.lead': 'Robot kami tersesat. Coba kembali ke beranda.',
    '404.home': 'Ke beranda',
  },
  en: {
    'site.name': 'Lemurion Edubot',
    'site.by': 'by Lemurion Robotics',
    'site.tagline': 'Learn autonomous robotics without an expensive lab',
    'site.description':
      'Lemurion Edubot: a simulation-first robotics & ROS 2 course from Indonesia. An ordinary laptop is enough — no special GPU, no physical robot.',
    'nav.skip': 'Skip to content',
    'nav.course': 'Course',
    'nav.cases': 'Case Studies',
    'nav.lab': '3D Lab',
    'nav.programs': 'Programs',
    'nav.about': 'Instructor',
    'nav.start': 'Start learning',
    'nav.menu': 'Menu',
    'nav.account': 'Sign in',
    'nav.account.label': 'Account',
    'theme.toggle': 'Toggle light/dark theme',
    'lang.switch': 'Language',

    'home.eyebrow': 'ROS 2 Jazzy · Gazebo Harmonic · Ordinary laptop',
    'home.title.a': 'Learn autonomous robotics',
    'home.title.b': 'without an expensive lab.',
    'home.lead':
      'Your lab is your laptop. Every exercise runs in simulation — no special GPU, no robot to buy. From your first terminal command to a robot that navigates on its own.',
    'home.cta.start': 'Start Module 0',
    'home.cta.syllabus': 'View syllabus (PDF)',
    'home.free': 'Every module is free — 0–2 without an account, 3–11 after signing up',
    'home.why.title': 'Why "without a lab"?',
    'home.why.1.t': 'Simulation first',
    'home.why.1.d':
      'A robot in Gazebo runs the same code as a real one. Mistakes in simulation cost nothing.',
    'home.why.2.t': 'Ordinary laptop',
    'home.why.2.d': '8 GB of RAM is enough to start. No dedicated graphics card needed.',
    'home.why.3.t': 'Works on Windows',
    'home.why.3.d': 'Use WSL2 on Windows 11 — no dual boot needed. Module 0 walks you through it.',
    'home.why.4.t': 'Taught in Indonesian',
    'home.why.4.d':
      'Lessons were written in Bahasa Indonesia first, with English translations for every free module.',
    'home.path.title': 'Learning path',
    'home.path.lead':
      'Twelve steps from an empty laptop to a courier robot that navigates by itself.',
    'home.programs.title': 'Who is it for?',
    'home.programs.1.who': 'University students & self-learners',
    'home.programs.1.what': 'Online course "ROS 2 & Autonomous Robotics from Zero"',
    'home.programs.1.how': 'Free: Modules 0–2 open, Modules 3–11 with a free account',
    'home.programs.2.who': 'Campus robot teams (KRI, KRAI, KRTI)',
    'home.programs.2.what': '4-weekend bootcamp: ROS 2, computer vision, PX4 autonomy',
    'home.programs.2.how': 'Live online, per team',
    'home.programs.3.who': 'Senior high & vocational school students (or equivalent) & teachers',
    'home.programs.3.what': 'School robotics curriculum + teacher training',
    'home.programs.3.how': 'Online-first, with mentoring',
    'home.programs.4.who': 'School extracurricular clubs',
    'home.programs.4.what': 'Robotics club program: weekly material + support for the club advisor',
    'home.programs.4.how': 'Per school, online or hybrid',
    'home.programs.free': 'Free',
    'home.programs.service': 'Service',
    'home.webinar': 'Free webinars are held from time to time. Follow LinkedIn and email notifications for the schedule (WIB).',
    'home.about.title': 'Instructor',
    'home.about.name': 'PhD Researcher in Robotics and Physical AI',
    'home.contact.title': 'Robotics Program Development Consulting',
    'home.contact.lead':
      'We welcome consulting and partnership requests from universities, schools and institutions ' +
      'for robotics program design, robot-team bootcamps, school mentoring, extracurricular ' +
      'programs and webinars. Please contact us via LinkedIn.',

    'contact.button': 'Connect on LinkedIn',

    'path.stage.1': 'Foundations',
    'path.stage.2': 'Building the robot',
    'path.stage.3': 'Autonomy',
    'path.stage.4': 'Bonus & project',
    'path.free': 'Free',
    'path.locked': 'Free · account',
    'path.done': 'Done',
    'path.exercise': 'Exercise',

    'lesson.module': 'Module',
    'lesson.estimate': 'Estimated time',
    'lesson.outcome': 'You will end with',
    'lesson.onthispage': 'On this page',
    'lesson.coursemap': 'Course map',
    'lesson.prev': 'Previous',
    'lesson.next': 'Next',
    'lesson.markdone': 'Mark module as done',
    'lesson.isdone': 'Module done ✓',
    'lesson.edit': 'View source on GitHub',
    'lesson.exercise.for': 'Exercise for',
    'lesson.back': 'Back to module',
    'lesson.translation':
      'The English translation of this page is in progress. Below is the original Indonesian text.',
    'kunci.judul': 'Continue with a free account',
    'kunci.lead': 'Modules 3–11 and the final project are free. Sign up once and everything opens — including example solutions.',
    'kunci.daftar': 'Sign up free',
    'kunci.masuk': 'Already have an account? Sign in',
    'kunci.memuat': 'Loading lesson…',
    'kunci.verifikasi': 'Verify your email first to open this lesson.',
    'kunci.profil': 'One more step: complete your profile (name, role, city).',
    'kunci.keakun': 'Go to your account',
    'kunci.ulang': 'Reload',
    'kunci.isi': 'What this lesson covers',
    'kunci.badge': 'Free account needed',
    'footer.privacy': 'Privacy policy',
    'footer.support': 'Support this course',
    'home.support': 'This course is free for everyone. If it helps you, you can chip in to support it — entirely optional.',
    'home.support.link': 'Ways to support',
    'code.copy': 'Copy',
    'code.copied': 'Copied!',
    'answers.show': 'Answer key',

    'footer.license': 'Lesson text: CC BY-NC 4.0 · Code: MIT',
    'footer.source': 'Source code on GitHub',
    'footer.made': 'The Robotics Without a Lab course — made for robotics learners in Indonesia and beyond.',
    'consent.label': 'Statistics consent',
    'consent.text': 'May we use Google Analytics to count visits? It helps us improve the lessons. No ads.',
    'consent.more': 'Learn more',
    'consent.yes': 'Allow',
    'consent.no': 'Decline',
    '404.title': 'Page not found',
    '404.lead': 'Our robot got lost. Try heading back home.',
    '404.home': 'Go home',
  },
} as const;

export type UiKey = keyof (typeof ui)['id'];

export function useT(lang: Lang) {
  return (key: UiKey) => ui[lang][key] ?? ui[defaultLang][key];
}

export function isLang(value: string | undefined): value is Lang {
  return !!value && value in languages;
}

/** Same page in the other language: /id/modul/x/ <-> /en/modul/x/ */
export function swapLangPath(pathname: string, to: Lang) {
  const parts = pathname.split('/');
  if (isLang(parts[1])) parts[1] = to;
  else parts.splice(1, 0, to);
  return parts.join('/') || `/${to}/`;
}
