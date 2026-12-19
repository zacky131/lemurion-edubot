/**
 * Curriculum bridge: a strip at the bottom of every mode panel that points from what the reader is
 * playing with to the course modules that teach it for real (ROS 2 on the RTL Rover).
 * Titles come from src/lib/kurikulum.ts, so they stay in sync with the course pages.
 */
import { modules, moduleUrl, pad } from '../lib/kurikulum';
import type { Lang, MachineId, ModeId } from './types';

/** Module numbers per mode, most relevant first. */
const BY_MODE: Record<ModeId, string[]> = {
  explore: ['2', '6'],
  assemble: ['5', '6'],
  wire: ['7', '0'],
  code: ['1', '2', '3'],
  sensors: ['7', '9', '8'],
  schematics: ['7', '5'],
  calculators: ['7', '4'],
  parts: ['5', '7'],
  find: ['5'],
  quiz: ['7', '9', '10'],
  compare: ['8', '7'],
};
/** Extra module that always belongs to a machine (shown first). */
const BY_MACHINE: Partial<Record<MachineId, string>> = { 'px4-drone': '11' };
/** Why the strip is there, per mode. */
const WHY: Record<ModeId, [string, string]> = {
  explore: ['Perintah /cmd_vel tadi adalah topic ROS 2 sungguhan.', 'That /cmd_vel command is a real ROS 2 topic.'],
  assemble: ['Bagian dan sendi robot ditulis sebagai URDF dan TF.', 'A robot\'s parts and joints are written as URDF and TF.'],
  wire: ['Kabel yang benar membuat data sensor sampai ke ROS 2.', 'Correct wiring is how sensor data reaches ROS 2.'],
  code: ['Di kursus, program yang sama ditulis sebagai node Python.', 'In the course, the same program becomes a Python node.'],
  sensors: ['Data sensor ini dibaca, difilter, dan dipakai untuk peta.', 'This sensor data gets read, filtered and turned into maps.'],
  schematics: ['PID dan kinematika dipakai di loop kendali robot.', 'PID and kinematics live in the robot\'s control loop.'],
  calculators: ['Angka-angka ini menentukan parameter robot di ROS 2.', 'These numbers become the robot\'s ROS 2 parameters.'],
  parts: ['Setiap komponen punya frame TF dan topic sendiri.', 'Every part has its own TF frame and topic.'],
  find: ['Mengenal komponen adalah langkah pertama menulis URDF.', 'Knowing the parts is step one of writing a URDF.'],
  quiz: ['Uji pemahamanmu, lalu praktikkan di simulasi.', 'Check your understanding, then practise in simulation.'],
  compare: ['Memilih sensor menentukan algoritma yang bisa dipakai.', 'The sensor you pick decides which algorithms you can use.'],
};

export function bridgeStrip(lang: Lang, machine: MachineId, mode: ModeId) {
  const nos = [...new Set([BY_MACHINE[machine], ...BY_MODE[mode]].filter((n): n is string => !!n))].slice(0, 3);
  const nav = document.createElement('nav');
  nav.className = 'lab-bridge';
  nav.setAttribute('aria-label', lang === 'en' ? 'In the course' : 'Di kursus');
  const head = document.createElement('p');
  head.innerHTML = `<b>${lang === 'en' ? 'In the course' : 'Di kursus'}</b> · `;
  head.append(WHY[mode][lang === 'en' ? 1 : 0]);
  nav.append(head);
  const list = document.createElement('div');
  list.className = 'lab-bridge-list';
  for (const no of nos) {
    const m = modules.find((x) => x.no === no);
    const href = m && moduleUrl(lang, m);
    if (!m || !href) continue;
    const a = document.createElement('a');
    a.href = href;
    a.innerHTML = `<span class="mono">M${pad(m.no)}</span>`;
    a.append(m.title[lang]);
    if (m.kunci) {
      const lock = document.createElement('i');
      lock.textContent = lang === 'en' ? 'sign-in' : 'perlu masuk';
      a.append(lock);
    }
    list.append(a);
  }
  nav.append(list);
  return nav;
}
