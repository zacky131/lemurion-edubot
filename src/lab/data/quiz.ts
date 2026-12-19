/**
 * Quiz mode: 12 questions, one per idea the other modes let you touch. Each answer explains itself
 * and links back to the place in the lab where the reader can try it ("try" = machine/mode/sub-tab).
 */
import type { MachineId, ModeId } from '../types';
import type { Pair } from '../modes/ui';

export interface Question {
  q: Pair;
  options: Pair[];
  answer: number;
  why: Pair;
  try: { mode: ModeId; machine?: MachineId; tab?: [string, string] };
  part?: Partial<Record<MachineId, string>>;
}

export const QUIZ: Question[] = [
  {
    q: ['Topic ROS 2 mana yang membawa perintah kecepatan (maju dan belok) ke robot beroda?', 'Which ROS 2 topic carries velocity commands (forward and turn) to a wheeled robot?'],
    options: [['/scan', '/scan'], ['/cmd_vel', '/cmd_vel'], ['/odom', '/odom'], ['/imu', '/imu']],
    answer: 1,
    why: ['/cmd_vel berisi kecepatan linear dan sudut. /scan adalah data LiDAR, /odom posisi hasil encoder, /imu data giroskop.', '/cmd_vel holds linear and angular velocity. /scan is LiDAR data, /odom the position from the encoders, /imu the gyro data.'],
    try: { mode: 'explore', machine: 'rtl-rover' }, part: { 'rtl-rover': 'rtl.driver' },
  },
  {
    q: ['Di H-bridge, pasangan saklar mana yang membuat motor berputar maju?', 'In an H-bridge, which pair of switches makes the motor spin forward?'],
    options: [['S1 + S4 (menyilang)', 'S1 + S4 (diagonal)'], ['S1 + S2 (satu sisi)', 'S1 + S2 (one side)'], ['S1 + S3 (keduanya atas)', 'S1 + S3 (both top)'], ['Keempatnya', 'All four']],
    answer: 0,
    why: ['Saklar menyilang membuat arus lewat motor dari kiri ke kanan. S1 + S2 menyambung V+ langsung ke GND (korsleting), S1 + S3 membuat rem.', 'Diagonal switches send current through the motor left to right. S1 + S2 connects V+ straight to GND (a short), S1 + S3 brakes.'],
    try: { mode: 'schematics', tab: ['schem', 'hbridge'] }, part: { 'rtl-rover': 'rtl.driver', 'rover-arm': 'ra.l298n' },
  },
  {
    q: ['Servo hobi menerima pulsa 1,5 ms setiap 20 ms. Ke mana tuasnya bergerak?', 'A hobby servo receives a 1.5 ms pulse every 20 ms. Where does its horn go?'],
    options: [['0° (paling kiri)', '0° (fully left)'], ['90° (tengah)', '90° (centre)'], ['180° (paling kanan)', '180° (fully right)'], ['Berputar terus', 'It spins continuously']],
    answer: 1,
    why: ['Lebar pulsa menentukan sudut: sekitar 0,5 ms = 0°, 1,5 ms = 90°, 2,5 ms = 180°. Frekuensinya tetap 50 Hz.', 'The pulse width sets the angle: about 0.5 ms = 0°, 1.5 ms = 90°, 2.5 ms = 180°. The frequency stays at 50 Hz.'],
    try: { mode: 'sensors', machine: 'rover-arm', tab: ['sensors', 'servo'] }, part: { 'rover-arm': 'ra.servo-shoulder' },
  },
  {
    q: ['LiDAR LD06 mengukur sekitar 4500 titik per detik. Jika berputar 10 kali per detik, berapa titik per putaran?', 'The LD06 LiDAR measures about 4500 points per second. Spinning 10 times per second, how many points per turn?'],
    options: [['45', '45'], ['450', '450'], ['4500', '4500'], ['45.000', '45,000']],
    answer: 1,
    why: ['4500 ÷ 10 = 450 titik, jadi sekitar 0,8° antar titik. Putar lebih cepat, titiknya makin jarang.', '4500 ÷ 10 = 450 points, about 0.8° apart. Spin faster and the points get sparser.'],
    try: { mode: 'sensors', machine: 'rtl-rover', tab: ['sensors', 'lidar'] }, part: { 'rtl-rover': 'rtl.lidar' },
  },
  {
    q: ['Encoder RTL Rover: 11 pulsa per putaran motor, dibaca ×2, gearbox 34:1. Berapa hitungan per putaran roda?', 'RTL Rover encoder: 11 pulses per motor turn, read ×2, 34:1 gearbox. How many counts per wheel turn?'],
    options: [['45', '45'], ['374', '374'], ['748', '748'], ['1496', '1496']],
    answer: 2,
    why: ['11 × 2 × 34 = 748. Dengan roda Ø65 mm, satu hitungan ≈ 0,27 mm perjalanan robot.', '11 × 2 × 34 = 748. With a Ø65 mm wheel, one count ≈ 0.27 mm of travel.'],
    try: { mode: 'calculators', machine: 'rtl-rover', tab: ['calc', 'encoder'] }, part: { 'rtl-rover': 'rtl.motors' },
  },
  {
    q: ['IMU MPU6050 dan Arduino berbagi dua kabel, SDA dan SCL. Apa nama bus ini?', 'The MPU6050 IMU and the Arduino share two wires, SDA and SCL. What is this bus called?'],
    options: [['UART', 'UART'], ['SPI', 'SPI'], ['I²C', 'I²C'], ['PWM', 'PWM']],
    answer: 2,
    why: ['I²C memakai data (SDA) dan clock (SCL); banyak perangkat bisa berbagi kabel karena masing-masing punya alamat (MPU6050 = 0x68).', 'I²C uses data (SDA) and clock (SCL); many devices can share the wires because each has an address (MPU6050 = 0x68).'],
    try: { mode: 'schematics', tab: ['schem', 'wiring'] }, part: { 'rtl-rover': 'rtl.imu', 'rover-arm': 'ra.imu' },
  },
  {
    q: ['Kenapa pin ECHO HC-SR04 (5 V) tidak boleh langsung masuk ke pin Raspberry Pi?', 'Why must the HC-SR04 ECHO pin (5 V) not go straight into a Raspberry Pi pin?'],
    options: [['Pin Pi hanya tahan 3,3 V: pakai pembagi tegangan', 'Pi pins only tolerate 3.3 V: use a voltage divider'], ['Sinyalnya terlalu lemah', 'The signal is too weak'], ['Pi tidak punya pin digital', 'The Pi has no digital pins'], ['Boleh saja, tidak masalah', 'It is fine, no problem']],
    answer: 0,
    why: ['GPIO Raspberry Pi bekerja di 3,3 V dan bisa rusak oleh 5 V. Dua resistor (mis. 1k dan 2k) menurunkan 5 V menjadi sekitar 3,3 V.', 'Raspberry Pi GPIO runs at 3.3 V and 5 V can damage it. Two resistors (e.g. 1k and 2k) bring 5 V down to about 3.3 V.'],
    try: { mode: 'schematics', tab: ['schem', 'wiring'] }, part: { 'rtl-rover': 'rtl.sonar', 'rover-arm': 'ra.sonar' },
  },
  {
    q: ['Di loop kecepatan PID, bagian mana yang lama-lama menghapus galat yang tersisa, misalnya saat robot menanjak?', 'In a PID speed loop, which term slowly removes the error that is left over, for example when climbing?'],
    options: [['P (proporsional)', 'P (proportional)'], ['I (integral)', 'I (integral)'], ['D (turunan)', 'D (derivative)'], ['Tidak ada, galat selalu tersisa', 'None, some error always remains']],
    answer: 1,
    why: ['Integral menjumlahkan galat dari waktu ke waktu, jadi terus menambah PWM sampai galatnya nol. P saja selalu menyisakan galat; D memperkuat derau.', 'The integral adds up the error over time, so it keeps raising the PWM until the error is zero. P alone always leaves some error; D amplifies noise.'],
    try: { mode: 'schematics', machine: 'rtl-rover', tab: ['schem', 'pid'] }, part: { 'rtl-rover': 'rtl.motors' },
  },
  {
    q: ['Kenapa dua baling-baling quadcopter berputar searah jarum jam dan dua lainnya berlawanan?', 'Why do two of a quadcopter\'s propellers spin clockwise and the other two counter-clockwise?'],
    options: [['Agar lebih cepat', 'To go faster'], ['Agar torsi putarnya saling meniadakan', 'So their spinning torques cancel out'], ['Agar lebih hemat baterai', 'To save battery'], ['Hanya untuk tampilan', 'Just for looks']],
    answer: 1,
    why: ['Setiap baling-baling mendorong badan drone berputar ke arah sebaliknya. Dengan dua pasang berlawanan, torsinya seimbang; untuk berbelok (yaw), satu pasang dipercepat.', 'Every propeller pushes the body the opposite way. With two opposite pairs the torques balance; to turn (yaw), one pair speeds up.'],
    try: { mode: 'explore', machine: 'px4-drone' }, part: { 'px4-drone': 'dr.props' },
  },
  {
    q: ['Drone 1,6 kg punya 4 motor, masing-masing bisa mengangkat 1 kg. Berapa rasio daya angkat terhadap beratnya?', 'A 1.6 kg drone has 4 motors that can each lift 1 kg. What is its thrust-to-weight ratio?'],
    options: [['0,6 : 1', '0.6 : 1'], ['1,6 : 1', '1.6 : 1'], ['2,5 : 1', '2.5 : 1'], ['4 : 1', '4 : 1']],
    answer: 2,
    why: ['4 × 1 kg ÷ 1,6 kg = 2,5. Drone serbaguna butuh sekitar 2 : 1 atau lebih agar masih bisa bermanuver dan melawan angin.', '4 × 1 kg ÷ 1.6 kg = 2.5. A general-purpose drone needs about 2 : 1 or more to manoeuvre and fight wind.'],
    try: { mode: 'calculators', machine: 'px4-drone', tab: ['calc', 'thrust'] }, part: { 'px4-drone': 'dr.motors' },
  },
  {
    q: ['Untuk satu titik di dalam jangkauan, lengan dua link biasanya punya berapa solusi inverse kinematics?', 'For one point within reach, how many inverse kinematics solutions does a two-link arm usually have?'],
    options: [['Satu', 'One'], ['Dua (siku atas atau bawah)', 'Two (elbow up or down)'], ['Empat', 'Four'], ['Tak terhingga', 'Infinitely many']],
    answer: 1,
    why: ['Siku bisa menekuk ke atas atau ke bawah dan ujung lengan tetap di titik yang sama. Robot memilih yang tidak menabrak dan masih dalam rentang servo.', 'The elbow can bend up or down with the tip on the same point. The robot picks the one that does not collide and stays within servo limits.'],
    try: { mode: 'schematics', machine: 'rover-arm', tab: ['schem', 'ik'] }, part: { 'rover-arm': 'ra.servo-elbow' },
  },
  {
    q: ['Lengan industri memakai gearbox strain-wave terutama karena…', 'Industrial arms use strain-wave gearboxes mainly because…'],
    options: [['Rasio besar tanpa celah (backlash) dalam ukuran ringkas', 'High ratio with no backlash in a compact size'], ['Paling murah', 'They are the cheapest'], ['Tidak butuh motor', 'They need no motor'], ['Membuat lengan lebih cepat', 'They make the arm faster']],
    answer: 0,
    why: ['Satu tahap strain-wave bisa 100:1 tanpa celah, jadi ujung lengan bisa kembali ke posisi yang sama hingga ±0,02 mm. Kecepatan justru dibagi 100.', 'One strain-wave stage can reach 100:1 with no backlash, so the tool returns to the same spot within ±0.02 mm. Speed is actually divided by 100.'],
    try: { mode: 'explore', machine: 'industrial-arm' }, part: { 'industrial-arm': 'ia.gearbox' },
  },
];
