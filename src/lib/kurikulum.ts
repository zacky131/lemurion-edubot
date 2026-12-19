import type { Lang } from '../i18n/ui';

export interface Module {
  /** Display number: "0".."11" or "★" */
  no: string;
  /** Lesson slug (file name without .md). The final project has none: it lives at /proyek-akhir/ */
  slug?: string;
  /** Exercise folder id */
  latihan?: string;
  /** true = full text only for signed-in users (Modul 3–11, final project) */
  kunci?: boolean;
  stage: 1 | 2 | 3 | 4;
  title: Record<Lang, string>;
  /** One-line summary for the learning path */
  blurb: Record<Lang, string>;
}

// Order and titles follow course/README.md and the syllabus.
export const modules: Module[] = [
  {
    no: '0', slug: '00-persiapan-lab', latihan: '00-persiapan', stage: 1,
    title: { id: 'Persiapan Lab di Laptopmu', en: 'Setting Up the Lab on Your Laptop' },
    blurb: {
      id: 'Instal ROS 2 Jazzy & Gazebo Harmonic — di Ubuntu atau Windows (WSL2).',
      en: 'Install ROS 2 Jazzy & Gazebo Harmonic — on Ubuntu or Windows (WSL2).',
    },
  },
  {
    no: '1', slug: '01-linux-python', latihan: '01-log-sensor', stage: 1,
    title: { id: 'Linux & Python Secukupnya untuk Robotika', en: 'Just Enough Linux & Python for Robotics' },
    blurb: {
      id: 'Terminal, variabel lingkungan, Git, dan Python berbasis kelas.',
      en: 'The terminal, environment variables, Git, and class-based Python.',
    },
  },
  {
    no: '2', slug: '02-node-topic', latihan: '02-turtlesim', stage: 1,
    title: { id: 'Konsep Inti ROS 2: Node & Topic', en: 'ROS 2 Core Concepts: Nodes & Topics' },
    blurb: {
      id: 'Publisher, subscriber, dan paket pertamamu yang menggerakkan kura-kura.',
      en: 'Publishers, subscribers, and your first package that drives a turtle.',
    },
  },
  {
    no: '3', slug: '03-service-action-launch', latihan: '03-kura-kurir', kunci: true, stage: 2,
    title: { id: 'Service, Action, Parameter & Launch', en: 'Services, Actions, Parameters & Launch' },
    blurb: { id: 'Pola komunikasi selain topic.', en: 'Communication patterns beyond topics.' },
  },
  {
    no: '4', slug: '04-workspace-paket', latihan: '04-robot-saya', kunci: true, stage: 2,
    title: { id: 'Workspace & Paket ROS 2 yang Rapi', en: 'Clean ROS 2 Workspaces & Packages' },
    blurb: { id: 'Struktur proyek yang siap dikerjakan tim.', en: 'Project structure ready for teamwork.' },
  },
  {
    no: '5', slug: '05-urdf-tf-rviz', latihan: '05-robot-rancanganku', kunci: true, stage: 2,
    title: { id: 'Model Robot: URDF, TF2 & RViz', en: 'Robot Models: URDF, TF2 & RViz' },
    blurb: { id: 'Menggambarkan bentuk dan kerangka koordinat robot.', en: "Describing a robot's shape and coordinate frames." },
  },
  {
    no: '6', slug: '06-simulasi-gazebo', latihan: '06-robot-di-gazebo', kunci: true, stage: 2,
    title: { id: 'Simulasi di Gazebo', en: 'Simulation in Gazebo' },
    blurb: { id: 'Robotmu hidup di dunia 3D dengan fisika.', en: 'Your robot comes alive in a 3D physics world.' },
  },
  {
    no: '7', slug: '07-sensor-kontrol', latihan: '07-otonom-pertama', kunci: true, stage: 3,
    title: { id: 'Membaca Sensor & Kontrol Gerak', en: 'Reading Sensors & Motion Control' },
    blurb: { id: 'LiDAR, odometri, dan kendali loop tertutup.', en: 'LiDAR, odometry, and closed-loop control.' },
  },
  {
    no: '8', slug: '08-computer-vision', latihan: '08-mata-robot', kunci: true, stage: 3,
    title: { id: 'Computer Vision untuk Robot', en: 'Computer Vision for Robots' },
    blurb: { id: 'Kamera, OpenCV, dan penanda ArUco.', en: 'Cameras, OpenCV, and ArUco markers.' },
  },
  {
    no: '9', slug: '09-slam', latihan: '09-peta-gudang', kunci: true, stage: 3,
    title: { id: 'SLAM: Membuat Peta', en: 'SLAM: Building a Map' },
    blurb: { id: 'Robot memetakan ruangan yang belum dikenalnya.', en: 'The robot maps a room it has never seen.' },
  },
  {
    no: '10', slug: '10-navigasi-nav2', latihan: '10-misi-gudang', kunci: true, stage: 3,
    title: { id: 'Navigasi Otonom dengan Nav2', en: 'Autonomous Navigation with Nav2' },
    blurb: { id: 'Dari titik A ke B sambil menghindari rintangan.', en: 'From A to B while avoiding obstacles.' },
  },
  {
    no: '11', slug: '11-drone-px4', latihan: '11-terbang-persegi', kunci: true, stage: 4,
    title: { id: '(Bonus) Sekilas Otonomi Drone dengan PX4', en: '(Bonus) A Glimpse of Drone Autonomy with PX4' },
    blurb: { id: 'Pengantar terbang otonom di simulasi. Kursus drone lengkap menyusul.', en: 'An intro to autonomous flight in simulation. A full drone course is coming.' },
  },
  {
    no: '★', kunci: true, stage: 4,
    title: { id: 'Proyek Akhir: Robot Kurir Kampus', en: 'Final Project: Campus Courier Robot' },
    blurb: { id: 'Gabungkan semuanya dalam satu misi.', en: 'Bring it all together in one mission.' },
  },
];

/** Modules with a lesson page, in order (0–11) */
export const lessonModules = modules.filter((m) => m.slug);
export const freeModules = lessonModules.filter((m) => !m.kunci);
export const finalProject = modules.find((m) => m.no === '★')!;

export const REPO = 'https://github.com/zacky131/robotika-tanpa-lab';
export const REPO_BLOB = `${REPO}/blob/main`;
export const SYLLABUS_PDF = `${REPO_BLOB}/pdf/course/silabus-ros2-dari-nol.pdf`;

export function moduleUrl(lang: Lang, m: Module) {
  if (m.no === '★') return `/${lang}/proyek-akhir/`;
  return m.slug ? `/${lang}/modul/${m.slug}/` : undefined;
}
export function latihanUrl(lang: Lang, id: string) {
  return `/${lang}/latihan/${id}/`;
}
export function moduleForLatihan(id: string) {
  return modules.find((m) => m.latihan === id);
}

/** "0" -> "00", "★" stays "★" */
export const pad = (no: string) => (/^\d$/.test(no) ? `0${no}` : no);

// ---------- case studies: real-world projects after the course (all locked) ----------
export interface StudiKasus {
  /** Display number "1".."6" */
  no: string;
  /** Folder in the private repo: studi-kasus/<id>/ (also the URL slug) */
  id: string;
  /** Lab robot used */
  robot: string;
  /** Modules it builds on */
  lanjutan: Record<Lang, string>;
  title: Record<Lang, string>;
  blurb: Record<Lang, string>;
}

export const studiKasus: StudiKasus[] = [
  {
    no: '1', id: '01-patroli-stok-malam', robot: 'rtl_robot',
    lanjutan: { id: 'Modul 7–10', en: 'Modules 7–10' },
    title: { id: 'Patroli Stok Malam', en: 'Night Stock Patrol' },
    blurb: {
      id: 'Robot memeriksa 24 slot rak gudang kopi setiap malam, menghindari ruang pendingin, dan pulang mengisi daya.',
      en: 'A robot checks 24 rack slots in a coffee warehouse every night, avoids the cold room, and docks to recharge.',
    },
  },
  {
    no: '2', id: '02-survei-kebun', robot: 'kwad',
    lanjutan: { id: 'Modul 7, 8, 11', en: 'Modules 7, 8, 11' },
    title: { id: 'Survei Kebun', en: 'Plantation Survey' },
    blurb: {
      id: 'Drone memotret 60 pohon kopi dari udara, menemukan pohon berkarat daun, dan memberi koordinatnya, meski angin pagi bertiup.',
      en: 'A drone photographs 60 coffee trees from the air, finds the ones with leaf rust and reports their coordinates, despite the morning wind.',
    },
  },
  {
    no: '3', id: '03-lini-pengemasan', robot: 'lengan',
    lanjutan: { id: 'Modul 3, 5, 8', en: 'Modules 3, 5, 8' },
    title: { id: 'Lini Pengemasan', en: 'Packing Line' },
    blurb: {
      id: 'Lengan industri dengan cangkir hisap memilah kantong kopi dari sabuk ke peti per jenis, membaca label dengan kamera, dan berhenti saat tirai cahaya terputus.',
      en: 'An industrial arm with a suction cup sorts coffee bags from a conveyor into crates by type, reads labels with a camera, and stops when the light curtain is broken.',
    },
  },
  {
    no: '4', id: '04-ambil-antar', robot: 'rtl_robot + lengan',
    lanjutan: { id: 'Studi Kasus 1, Modul 8, 10', en: 'Case Study 1, Modules 8, 10' },
    title: { id: 'Ambil & Antar', en: 'Pick & Deliver' },
    blurb: {
      id: 'Rover berlengan mencari kotak sampel di rak gudang, mengambilnya dengan kamera dan lengan, lalu mengantarnya pelan-pelan ke lab QC.',
      en: 'A rover with an arm finds sample boxes on warehouse racks, picks them up using its camera and arm, and carries them gently to the QC lab.',
    },
  },
  {
    no: '5', id: '05-inspeksi-sangrai', robot: 'anjing',
    lanjutan: { id: 'Modul 6–8', en: 'Modules 6–8' },
    title: { id: 'Inspeksi Ruang Sangrai', en: 'Roastery Inspection' },
    blurb: {
      id: 'Anjing robot berkaki empat naik tangga, menghindari zona panas tungku, membaca lima alat ukur analog dengan kamera, dan membunyikan alarm.',
      en: 'A four-legged robot dog climbs stairs, avoids the hot zone in front of the roaster, reads five analog gauges with its camera, and raises alarms.',
    },
  },
  {
    no: '6', id: '06-satu-armada', robot: 'armada',
    lanjutan: { id: 'Studi Kasus 1–5', en: 'Case Studies 1–5' },
    title: { id: 'Satu Armada', en: 'One Fleet' },
    blurb: {
      id: 'Satu manajer armada untuk kelima robot: tenggat, satu stasiun isi daya, cadangan baterai, angin kencang, dan robot yang tiba-tiba mogok.',
      en: 'One fleet manager for all five robots: deadlines, a single charging station, battery reserves, strong wind, and a robot that suddenly breaks down.',
    },
  },
];

export function kasusUrl(lang: Lang, k: StudiKasus) {
  return `/${lang}/studi-kasus/${k.id}/`;
}
