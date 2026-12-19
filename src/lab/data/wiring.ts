/**
 * Wire It boards: blocks with pins and the wires that must be connected. Coordinates are in the
 * board's SVG units (width 520). The RTL Rover board follows the real pin table in
 * robotika-tanpa-lab-hardware/docs/03-kelistrikan.md (firmware/rtl_nano/konfigurasi.h).
 */
import type { MachineId } from '../types';
import type { Pair } from '../modes/ui';

export type Kind = 'pwr' | 'gnd' | 'sig' | 'bus' | 'motor';
export interface Pin { id: string; side: 'l' | 'r'; kind: Kind }
export interface Block { id: string; name: Pair | string; part?: string; x: number; y: number; w?: number; pins: Pin[] }
export interface Wire { a: string; b: string; kind: Kind; note: Pair }
export interface Board { h: number; blocks: Block[]; wires: Wire[]; note: Pair }

const L = (kind: Kind, ...ids: string[]): Pin[] => ids.map((id) => ({ id, side: 'l', kind }));
const R = (kind: Kind, ...ids: string[]): Pin[] => ids.map((id) => ({ id, side: 'r', kind }));

export const BLOCK_W = 120, HEAD = 26, PITCH = 20;

export const BOARDS: Record<MachineId, Board> = {
  'rtl-rover': {
    h: 410,
    note: ['Sesuai tabel pin perangkat keras RTL Rover. GND sensor, AIN2/BIN2 (D6/D12), STBY (D8), dan kanal B encoder (D4/D7) tidak digambar agar papan tetap terbaca.',
      'Matches the RTL Rover hardware pin table. Sensor grounds, AIN2/BIN2 (D6/D12), STBY (D8) and encoder channel B (D4/D7) are left out to keep the board readable.'],
    blocks: [
      { id: 'bat', name: ['Baterai 3S + BMS', '3S battery + BMS'], part: 'rtl.battery', x: 10, y: 10, pins: [...R('pwr', 'P+'), ...R('gnd', 'P−')] },
      { id: 'sw', name: ['Sekring 5 A + saklar', '5 A fuse + switch'], part: 'rtl.switch', x: 10, y: 86, pins: R('pwr', 'IN', 'OUT') },
      { id: 'nano', name: 'Arduino Nano', part: 'rtl.nano', x: 10, y: 162, pins: [...R('pwr', '5V'), ...R('gnd', 'GND'), ...R('sig', 'D9', 'D5', 'D10', 'D11', 'D2', 'D3'), ...R('bus', 'A4', 'A5')] },
      { id: 'tb', name: 'TB6612FNG', part: 'rtl.driver', x: 200, y: 10, pins: [...L('pwr', 'VM'), ...L('gnd', 'GND'), ...L('pwr', 'VCC'), ...L('sig', 'PWMA', 'AIN1', 'PWMB', 'BIN1'), ...R('motor', 'AO1·2', 'BO1·2')] },
      { id: 'imu', name: 'MPU6050', part: 'rtl.imu', x: 200, y: 250, pins: [...L('pwr', 'VCC'), ...L('bus', 'SDA', 'SCL')] },
      { id: 'ml', name: ['Motor kiri + enc.', 'Left motor + enc.'], part: 'rtl.motors', x: 390, y: 10, pins: [...L('motor', 'M+M−'), ...L('sig', 'A')] },
      { id: 'mr', name: ['Motor kanan + enc.', 'Right motor + enc.'], part: 'rtl.motors', x: 390, y: 100, pins: [...L('motor', 'M+M−'), ...L('sig', 'A')] },
    ],
    wires: [
      { a: 'bat.P+', b: 'sw.IN', kind: 'pwr', note: ['Baterai selalu lewat sekring dan saklar dulu: kalau ada korsleting, sekring 5 A putus sebelum kabel terbakar.', 'The battery always goes through the fuse and switch first: on a short, the 5 A fuse blows before a wire burns.'] },
      { a: 'sw.OUT', b: 'tb.VM', kind: 'pwr', note: ['VM adalah daya motor (9–12,6 V). Elco 470 µF dekat VM–GND meredam lonjakan arus motor.', 'VM is motor power (9–12.6 V). A 470 µF capacitor close to VM–GND absorbs motor current spikes.'] },
      { a: 'bat.P−', b: 'tb.GND', kind: 'gnd', note: ['Negatif baterai menjadi GND bersama.', 'Battery negative becomes the common ground.'] },
      { a: 'nano.GND', b: 'tb.GND', kind: 'gnd', note: ['GND harus bersama: tanpa itu sinyal PWM Arduino tidak punya acuan dan motor bergerak acak.', 'Grounds must be shared: without it the Arduino PWM has no reference and the motors behave randomly.'] },
      { a: 'nano.5V', b: 'tb.VCC', kind: 'pwr', note: ['VCC adalah daya logika chip driver (5 V dari Arduino), terpisah dari daya motor VM.', 'VCC powers the driver chip logic (5 V from the Arduino), separate from motor power VM.'] },
      { a: 'nano.D9', b: 'tb.PWMA', kind: 'sig', note: ['D9 memakai Timer1 yang dinaikkan ke ~31 kHz, jadi motor tidak berdenging.', 'D9 uses Timer1, raised to ~31 kHz so the motor does not whine.'] },
      { a: 'nano.D5', b: 'tb.AIN1', kind: 'sig', note: ['AIN1/AIN2 memilih arah roda kiri (AIN2 ke D6).', 'AIN1/AIN2 pick the left wheel direction (AIN2 goes to D6).'] },
      { a: 'nano.D10', b: 'tb.PWMB', kind: 'sig', note: ['D10 juga di Timer1: kedua roda punya frekuensi PWM yang sama.', 'D10 is also on Timer1, so both wheels share the same PWM frequency.'] },
      { a: 'nano.D11', b: 'tb.BIN1', kind: 'sig', note: ['BIN1/BIN2 memilih arah roda kanan (BIN2 ke D12, STBY ke D8).', 'BIN1/BIN2 set the right wheel direction (BIN2 to D12, STBY to D8).'] },
      { a: 'tb.AO1·2', b: 'ml.M+M−', kind: 'motor', note: ['AO1/AO2 ke M+/M− motor kiri. Kalau roda berputar terbalik, ubah ARAH_MOTOR di firmware, bukan kabelnya.', 'AO1/AO2 go to the left motor M+/M−. If the wheel spins backwards, flip ARAH_MOTOR in the firmware instead of rewiring.'] },
      { a: 'tb.BO1·2', b: 'mr.M+M−', kind: 'motor', note: ['BO1/BO2 ke motor kanan.', 'BO1/BO2 go to the right motor.'] },
      { a: 'ml.A', b: 'nano.D2', kind: 'sig', note: ['Encoder kanal A ke D2: hanya D2 dan D3 yang punya interrupt hardware di Nano, jadi tidak ada pulsa yang terlewat.', 'Encoder channel A to D2: only D2 and D3 have hardware interrupts on the Nano, so no pulse is missed.'] },
      { a: 'mr.A', b: 'nano.D3', kind: 'sig', note: ['Encoder kanan ke D3 (INT1). Kanal B (D4/D7) memberi arah putaran.', 'Right encoder to D3 (INT1). Channel B (D4/D7) gives the direction.'] },
      { a: 'imu.SDA', b: 'nano.A4', kind: 'bus', note: ['I²C: SDA (data) di Nano selalu A4.', 'I²C: SDA (data) on the Nano is always A4.'] },
      { a: 'imu.SCL', b: 'nano.A5', kind: 'bus', note: ['SCL (clock) selalu A5. Satu bus I²C bisa membawa banyak sensor dengan alamat berbeda.', 'SCL (clock) is always A5. One I²C bus can carry many sensors with different addresses.'] },
      { a: 'nano.5V', b: 'imu.VCC', kind: 'pwr', note: ['Modul GY-521 punya regulator sendiri, jadi aman diberi 5 V.', 'The GY-521 module has its own regulator, so 5 V is fine.'] },
    ],
  },

  'rover-arm': {
    h: 350,
    note: ['GND servo dan sonar ke GND bersama, serta pin arah IN1–IN4 L298N, tidak digambar.', 'Servo and sonar grounds to the common ground, and the L298N direction pins IN1–IN4, are not drawn.'],
    blocks: [
      { id: 'bat', name: ['Baterai 2S 18650', '2S 18650 battery'], part: 'ra.battery', x: 10, y: 10, pins: [...R('pwr', '+'), ...R('gnd', '−')] },
      { id: 'sw', name: ['Saklar', 'Switch'], part: 'ra.switch', x: 10, y: 86, pins: R('pwr', 'IN', 'OUT') },
      { id: 'nano', name: 'Arduino Nano', part: 'ra.nano', x: 10, y: 162, pins: [...R('gnd', 'GND'), ...R('sig', 'D5', 'D6', 'D9', 'D10', 'A0', 'A1')] },
      { id: 'l298', name: 'L298N', part: 'ra.l298n', x: 200, y: 10, pins: [...L('pwr', '12V'), ...L('gnd', 'GND'), ...L('sig', 'ENA', 'ENB'), ...R('motor', 'OUT1·2', 'OUT3·4')] },
      { id: 'buck', name: ['Buck 6 V (servo)', '6 V buck (servos)'], x: 200, y: 150, pins: [...L('pwr', 'IN'), ...R('pwr', '6V')] },
      { id: 'sonar', name: 'HC-SR04', part: 'ra.sonar', x: 200, y: 240, pins: L('sig', 'TRIG', 'ECHO') },
      { id: 'ml', name: ['2 motor kiri', '2 left motors'], part: 'ra.motors', x: 390, y: 10, pins: L('motor', 'M') },
      { id: 'mr', name: ['2 motor kanan', '2 right motors'], part: 'ra.motors', x: 390, y: 76, pins: L('motor', 'M') },
      { id: 'servo', name: ['Servo base + bahu', 'Base + shoulder servo'], part: 'ra.servo-shoulder', x: 390, y: 150, pins: [...L('pwr', 'V+'), ...L('sig', 'BASE', 'SHOULDER')] },
    ],
    wires: [
      { a: 'bat.+', b: 'sw.IN', kind: 'pwr', note: ['Saklar di jalur positif, langsung setelah baterai.', 'The switch sits on the positive line, right after the battery.'] },
      { a: 'sw.OUT', b: 'l298.12V', kind: 'pwr', note: ['Terminal "12V" L298N menerima 7–12 V untuk motor. Chip ini membuang ~2 V jadi panas, jadi motor hanya mendapat ~5,4 V dari 7,4 V.', 'The L298N "12V" terminal takes 7–12 V for the motors. The chip drops ~2 V as heat, so the motors only see ~5.4 V out of 7.4 V.'] },
      { a: 'bat.−', b: 'l298.GND', kind: 'gnd', note: ['Negatif baterai ke GND L298N.', 'Battery negative to L298N GND.'] },
      { a: 'nano.GND', b: 'l298.GND', kind: 'gnd', note: ['GND Arduino juga ke sini: GND bersama.', 'The Arduino GND joins here too: common ground.'] },
      { a: 'sw.OUT', b: 'buck.IN', kind: 'pwr', note: ['MG996R bisa menarik lebih dari 2 A saat macet. Beri servo catu sendiri lewat buck, jangan dari pin 5V Arduino, atau Arduino akan reset.', 'An MG996R can draw over 2 A when stalled. Give the servos their own buck supply, never the Arduino 5V pin, or the Arduino resets.'] },
      { a: 'buck.6V', b: 'servo.V+', kind: 'pwr', note: ['6 V memberi torsi lebih besar dari 5 V dan masih dalam batas servo.', '6 V gives more torque than 5 V and is still within servo limits.'] },
      { a: 'nano.D5', b: 'l298.ENA', kind: 'sig', note: ['ENA menerima PWM untuk kecepatan sisi kiri. Lepas jumper ENA dulu.', 'ENA takes PWM for left-side speed. Remove the ENA jumper first.'] },
      { a: 'nano.D6', b: 'l298.ENB', kind: 'sig', note: ['D5 dan D6 memakai Timer0, jadi tetap bisa PWM walau library Servo mengambil Timer1 (D9/D10).', 'D5 and D6 use Timer0, so they keep PWM even though the Servo library takes Timer1 (D9/D10).'] },
      { a: 'l298.OUT1·2', b: 'ml.M', kind: 'motor', note: ['Dua motor satu sisi disambung paralel ke satu kanal.', 'Both motors on one side share one channel, wired in parallel.'] },
      { a: 'l298.OUT3·4', b: 'mr.M', kind: 'motor', note: ['Kanal B untuk sisi kanan: belok dengan beda kecepatan kiri-kanan (skid steer).', 'Channel B drives the right side: turning comes from a left/right speed difference (skid steer).'] },
      { a: 'nano.D9', b: 'servo.BASE', kind: 'sig', note: ['Library Servo bisa memakai pin digital mana pun: pulsa 1–2 ms setiap 20 ms.', 'The Servo library works on any digital pin: a 1–2 ms pulse every 20 ms.'] },
      { a: 'nano.D10', b: 'servo.SHOULDER', kind: 'sig', note: ['Siku, pergelangan, dan capit di D11, D3, D12 (tidak digambar).', 'Elbow, wrist and gripper go on D11, D3, D12 (not drawn).'] },
      { a: 'nano.A0', b: 'sonar.TRIG', kind: 'sig', note: ['Pin analog Nano juga bisa jadi pin digital: TRIG cukup pulsa 10 µs.', 'Nano analog pins double as digital pins: TRIG just needs a 10 µs pulse.'] },
      { a: 'sonar.ECHO', b: 'nano.A1', kind: 'sig', note: ['ECHO HIGH selama pantulan pulang-pergi: jarak = waktu × 343 m/s ÷ 2.', 'ECHO stays HIGH for the round trip: distance = time × 343 m/s ÷ 2.'] },
    ],
  },

  'industrial-arm': {
    h: 320,
    note: ['Satu sendi (J2) digambar. Lima sendi lain sama persis, berantai di bus EtherCAT yang sama.', 'One joint (J2) is drawn. The other five are identical, chained on the same EtherCAT bus.'],
    blocks: [
      { id: 'mains', name: ['Listrik 3 fasa 400 V', '3-phase mains 400 V'], x: 10, y: 10, pins: [...R('pwr', 'L1-L3'), ...R('gnd', 'PE')] },
      { id: 'estop', name: ['Tombol darurat', 'E-stop button'], x: 10, y: 96, pins: R('sig', 'NC') },
      { id: 'ctrl', name: ['Pengendali robot', 'Robot controller'], x: 10, y: 162, pins: [...R('bus', 'ECAT'), ...R('sig', 'DO1')] },
      { id: 'psu', name: ['Catu DC 48 V', '48 V DC supply'], x: 200, y: 10, pins: [...L('pwr', 'AC'), ...L('gnd', 'PE'), ...R('pwr', '48V')] },
      { id: 'safety', name: ['Relai keselamatan', 'Safety relay'], x: 200, y: 110, pins: [...L('sig', 'IN'), ...R('sig', 'STO')] },
      { id: 'drive', name: ['Servo drive J2', 'J2 servo drive'], x: 200, y: 190, pins: [...L('pwr', 'DC'), ...L('bus', 'ECAT'), ...L('sig', 'STO'), ...R('motor', 'UVW'), ...R('bus', 'ENC')] },
      { id: 'tool', name: ['Katup capit', 'Gripper valve'], part: 'ia.flange', x: 390, y: 60, pins: L('sig', 'COIL') },
      { id: 'motor', name: ['Motor J2 + encoder', 'J2 motor + encoder'], part: 'ia.gearbox', x: 390, y: 190, pins: [...L('motor', 'UVW'), ...L('bus', 'ENC'), ...L('gnd', 'PE')] },
    ],
    wires: [
      { a: 'mains.L1-L3', b: 'psu.AC', kind: 'pwr', note: ['Robot industri memakai listrik 3 fasa; catu mengubahnya jadi DC untuk semua servo drive.', 'Industrial robots run on 3-phase mains; the supply turns it into DC for every servo drive.'] },
      { a: 'mains.PE', b: 'psu.PE', kind: 'gnd', note: ['PE (kabel kuning-hijau) wajib di setiap bagian logam: kalau ada bocor, arus lari ke tanah, bukan ke orang.', 'PE (the yellow-green wire) bonds every metal part: a leak goes to earth, not through a person.'] },
      { a: 'psu.48V', b: 'drive.DC', kind: 'pwr', note: ['Semua drive berbagi satu DC bus; energi pengereman satu sendi bisa dipakai sendi lain.', 'All drives share one DC bus; braking energy from one joint can feed another.'] },
      { a: 'ctrl.ECAT', b: 'drive.ECAT', kind: 'bus', note: ['EtherCAT: satu kabel Ethernet berantai melewati semua drive, dengan siklus 1 ms atau lebih cepat.', 'EtherCAT: one Ethernet cable daisy-chains every drive, with a 1 ms cycle or faster.'] },
      { a: 'estop.NC', b: 'safety.IN', kind: 'sig', note: ['Tombol darurat memakai kontak NC (normally closed): kabel putus juga menghentikan robot, jadi tetap aman saat rusak.', 'The e-stop uses an NC (normally closed) contact: a cut wire also stops the robot, so it fails safe.'] },
      { a: 'safety.STO', b: 'drive.STO', kind: 'sig', note: ['STO (Safe Torque Off) memutus torsi motor di level hardware, tanpa menunggu software.', 'STO (Safe Torque Off) cuts motor torque in hardware, without waiting for software.'] },
      { a: 'drive.UVW', b: 'motor.UVW', kind: 'motor', note: ['Motor servo AC brushless: tiga fasa U, V, W yang diatur drive dengan PWM ribuan kali per detik.', 'A brushless AC servo motor: three phases U, V, W switched by the drive with PWM thousands of times per second.'] },
      { a: 'motor.ENC', b: 'drive.ENC', kind: 'bus', note: ['Encoder absolut memberi posisi yang sangat halus; drive menutup loop arus, kecepatan, dan posisi.', 'The absolute encoder gives a very fine position; the drive closes the current, speed and position loops.'] },
      { a: 'motor.PE', b: 'mains.PE', kind: 'gnd', note: ['Rangka motor juga dihubungkan ke PE.', 'The motor frame is bonded to PE too.'] },
      { a: 'ctrl.DO1', b: 'tool.COIL', kind: 'sig', note: ['Output digital 24 V pengendali membuka katup udara: capit pneumatik menutup.', 'A 24 V digital output from the controller opens an air valve: the pneumatic gripper closes.'] },
    ],
  },

  'robot-dog': {
    h: 290,
    note: ['GND tiap beban kembali ke papan daya (tidak digambar).', 'Each load returns its ground to the power board (not drawn).'],
    blocks: [
      { id: 'bat', name: ['Baterai 24 V', '24 V battery'], part: 'dog.battery', x: 10, y: 10, pins: [...R('pwr', '+'), ...R('gnd', '−')] },
      { id: 'compute', name: ['Komputer onboard', 'Onboard computer'], part: 'dog.compute', x: 10, y: 110, pins: [...R('pwr', '12V'), ...R('bus', 'CAN1', 'CAN2', 'SPI', 'USB', 'ETH')] },
      { id: 'pwr', name: ['Papan daya', 'Power board'], x: 200, y: 10, pins: [...L('pwr', 'IN+'), ...L('gnd', 'IN−'), ...R('pwr', '24V', '12V')] },
      { id: 'imu', name: 'IMU', part: 'dog.imu', x: 200, y: 130, pins: L('bus', 'SPI') },
      { id: 'cam', name: ['Kamera depth', 'Depth camera'], part: 'dog.depthcam', x: 200, y: 196, pins: L('bus', 'USB') },
      { id: 'front', name: ['Kaki depan ×6', 'Front legs ×6'], part: 'dog.hip-pitch', x: 390, y: 10, pins: [...L('pwr', '24V'), ...L('bus', 'CAN')] },
      { id: 'rear', name: ['Kaki belakang ×6', 'Rear legs ×6'], part: 'dog.hip-abad', x: 390, y: 96, pins: [...L('pwr', '24V'), ...L('bus', 'CAN')] },
      { id: 'lidar', name: ['LiDAR 3D', '3D LiDAR'], part: 'dog.lidar', x: 390, y: 196, pins: [...L('pwr', '12V'), ...L('bus', 'ETH')] },
    ],
    wires: [
      { a: 'bat.+', b: 'pwr.IN+', kind: 'pwr', note: ['Papan daya berisi sekring, sakelar elektronik, dan tombol darurat.', 'The power board holds fuses, an electronic switch and the e-stop.'] },
      { a: 'bat.−', b: 'pwr.IN−', kind: 'gnd', note: ['Negatif baterai ke papan daya.', 'Battery negative to the power board.'] },
      { a: 'pwr.24V', b: 'front.24V', kind: 'pwr', note: ['Aktuator QDD langsung memakai 24 V: arus puncak saat melompat bisa puluhan ampere.', 'QDD actuators run straight from 24 V: peak current when jumping can reach tens of amps.'] },
      { a: 'pwr.24V', b: 'rear.24V', kind: 'pwr', note: ['Kaki belakang dari bus 24 V yang sama.', 'The rear legs share the same 24 V bus.'] },
      { a: 'pwr.12V', b: 'compute.12V', kind: 'pwr', note: ['Komputer mendapat 12 V teregulasi, terpisah dari lonjakan arus motor.', 'The computer gets regulated 12 V, isolated from motor current spikes.'] },
      { a: 'compute.CAN1', b: 'front.CAN', kind: 'bus', note: ['CAN bus: dua kabel (CAN-H/CAN-L) berantai ke 6 motor. Perintah dan posisi ~1000 kali per detik.', 'CAN bus: two wires (CAN-H/CAN-L) chained through 6 motors. Commands and positions ~1000 times per second.'] },
      { a: 'compute.CAN2', b: 'rear.CAN', kind: 'bus', note: ['Dua bus CAN terpisah membagi beban: 12 motor di satu bus terlalu padat untuk 1 kHz.', 'Two separate CAN buses split the load: 12 motors on one bus is too busy for 1 kHz.'] },
      { a: 'compute.SPI', b: 'imu.SPI', kind: 'bus', note: ['IMU lewat SPI, lebih cepat dari I²C: keseimbangan butuh data ribuan kali per detik.', 'The IMU uses SPI, faster than I²C: balance control needs data thousands of times per second.'] },
      { a: 'compute.USB', b: 'cam.USB', kind: 'bus', note: ['Kamera depth lewat USB 3: gambar stereo butuh bandwidth besar.', 'The depth camera uses USB 3: stereo images need a lot of bandwidth.'] },
      { a: 'compute.ETH', b: 'lidar.ETH', kind: 'bus', note: ['LiDAR 3D mengirim ratusan ribu titik per detik lewat Ethernet.', 'The 3D LiDAR streams hundreds of thousands of points per second over Ethernet.'] },
      { a: 'pwr.12V', b: 'lidar.12V', kind: 'pwr', note: ['LiDAR juga memakai 12 V.', 'The LiDAR runs on 12 V as well.'] },
    ],
  },

  'px4-drone': {
    h: 330,
    note: ['Urutan motor mengikuti PX4 Quad X. Saat menguji di meja, lepas baling-baling dulu.', 'Motor order follows PX4 Quad X. Remove the propellers when testing on the bench.'],
    blocks: [
      { id: 'bat', name: 'LiPo 4S 5000 mAh', part: 'dr.battery', x: 10, y: 10, pins: R('pwr', 'XT60') },
      { id: 'fc', name: ['Flight controller', 'Flight controller'], part: 'dr.fc', x: 10, y: 100, pins: [...R('pwr', 'POWER'), ...R('sig', 'MAIN1-4'), ...R('bus', 'GPS1', 'TELEM1'), ...R('sig', 'RC IN')] },
      { id: 'pm', name: 'Power module', x: 200, y: 10, pins: [...L('pwr', 'BAT'), ...R('pwr', 'ESC', 'PWR')] },
      { id: 'esc', name: 'ESC 4-in-1', part: 'dr.esc', x: 200, y: 100, pins: [...L('pwr', 'BAT'), ...L('sig', 'PWM'), ...R('motor', 'M1', 'M2', 'M3', 'M4')] },
      { id: 'gps', name: ['GPS + kompas', 'GPS + compass'], part: 'dr.gps', x: 200, y: 250, pins: L('bus', 'GPS1') },
      { id: 'motors', name: ['Motor 1–4', 'Motors 1–4'], part: 'dr.motors', x: 390, y: 100, pins: L('motor', 'M1', 'M2', 'M3', 'M4') },
      { id: 'radio', name: ['Radio telemetri + RC', 'Telemetry radio + RC'], part: 'dr.telemetry', x: 390, y: 250, pins: [...L('bus', 'TELEM'), ...L('sig', 'RC')] },
    ],
    wires: [
      { a: 'bat.XT60', b: 'pm.BAT', kind: 'pwr', note: ['Semua daya lewat power module, yang juga mengukur tegangan dan arus baterai untuk PX4.', 'All power goes through the power module, which also measures battery voltage and current for PX4.'] },
      { a: 'pm.ESC', b: 'esc.BAT', kind: 'pwr', note: ['ESC menarik arus besar (puluhan ampere) langsung dari baterai.', 'The ESC draws large currents (tens of amps) straight from the battery.'] },
      { a: 'pm.PWR', b: 'fc.POWER', kind: 'pwr', note: ['Flight controller mendapat 5 V bersih dari power module, plus data tegangan dan arus.', 'The flight controller gets clean 5 V from the power module, plus voltage and current data.'] },
      { a: 'fc.MAIN1-4', b: 'esc.PWM', kind: 'sig', note: ['MAIN OUT 1–4 mengirim perintah kecepatan (PWM atau DShot) ke keempat ESC.', 'MAIN OUT 1–4 send speed commands (PWM or DShot) to the four ESCs.'] },
      { a: 'esc.M1', b: 'motors.M1', kind: 'motor', note: ['Motor 1 = depan kanan, berputar berlawanan jarum jam (PX4 Quad X).', 'Motor 1 = front right, spinning counter-clockwise (PX4 Quad X).'] },
      { a: 'esc.M2', b: 'motors.M2', kind: 'motor', note: ['Motor 2 = belakang kiri, berlawanan jarum jam.', 'Motor 2 = rear left, counter-clockwise.'] },
      { a: 'esc.M3', b: 'motors.M3', kind: 'motor', note: ['Motor 3 = depan kiri, searah jarum jam.', 'Motor 3 = front left, clockwise.'] },
      { a: 'esc.M4', b: 'motors.M4', kind: 'motor', note: ['Motor 4 = belakang kanan, searah jarum jam. Urutan salah = drone langsung terbalik saat lepas landas.', 'Motor 4 = rear right, clockwise. A wrong order flips the drone on take-off.'] },
      { a: 'fc.GPS1', b: 'gps.GPS1', kind: 'bus', note: ['Port GPS1 membawa UART GPS dan I²C kompas dalam satu konektor.', 'The GPS1 port carries the GPS UART and the compass I²C in one connector.'] },
      { a: 'fc.TELEM1', b: 'radio.TELEM', kind: 'bus', note: ['TELEM1 adalah serial MAVLink ke QGroundControl.', 'TELEM1 is the MAVLink serial link to QGroundControl.'] },
      { a: 'fc.RC IN', b: 'radio.RC', kind: 'sig', note: ['RC IN menerima sinyal remote (SBUS/PPM) untuk terbang manual.', 'RC IN takes the remote control signal (SBUS/PPM) for manual flight.'] },
    ],
  },
};
