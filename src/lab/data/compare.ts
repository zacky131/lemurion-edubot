/**
 * Compare mode data: motors, sensors and boards side by side. Numbers are typical datasheet values
 * (rounded; sellers' figures vary). `used` links an item to the part that carries it in a lab machine ('' = used, but not modelled in 3D).
 * No prices on purpose: they change too fast and differ per shop.
 */
import type { MachineId } from '../types';
import type { Pair } from '../modes/ui';

export type Cell = number | null | Pair | string;
export interface Row { key: string; label: Pair; unit?: string; num?: boolean; bytes?: boolean }
export interface Item { id: string; name: Pair | string; kind: Pair; used?: Partial<Record<MachineId, string>>; cells: Record<string, Cell> }
export interface Category { rows: Row[]; items: Item[] }

const good: Row = { key: 'good', label: ['Cocok untuk', 'Good for'] };
const weak: Row = { key: 'weak', label: ['Kelemahan', 'Weak spots'] };

export const COMPARE: Record<'motors' | 'sensors' | 'boards', Category> = {
  motors: {
    rows: [
      { key: 'volt', label: ['Tegangan', 'Voltage'] },
      { key: 'rpm', label: ['Kecepatan', 'Speed'], unit: 'rpm', num: true },
      { key: 'torque', label: ['Torsi (kerja)', 'Torque (rated)'], unit: 'kg·cm', num: true },
      { key: 'mass', label: ['Massa', 'Mass'], unit: 'g', num: true },
      { key: 'feedback', label: ['Umpan balik', 'Feedback'] },
      { key: 'control', label: ['Cara mengendalikan', 'How it is driven'] },
      good, weak,
    ],
    items: [
      { id: 'tt', name: 'TT 1:48', kind: ['Motor DC + gearbox plastik', 'DC motor + plastic gearbox'], used: { 'rover-arm': 'ra.motors' }, cells: {
        volt: '3–6 V', rpm: 200, torque: 0.8, mass: 30, feedback: ['Tidak ada', 'None'], control: ['H-bridge + PWM (L298N)', 'H-bridge + PWM (L298N)'],
        good: ['Kit sekolah: murah dan mudah dicari', 'School kits: cheap and everywhere'],
        weak: ['Gear plastik longgar; kecepatan tiap motor berbeda', 'Loose plastic gears; every motor runs at a different speed'] } },
      { id: 'jga25', name: 'JGA25-370 1:34', kind: ['Motor DC + gearbox logam + encoder', 'DC motor + metal gearbox + encoder'], used: { 'rtl-rover': 'rtl.motors' }, cells: {
        volt: '12 V', rpm: 170, torque: 1.2, mass: 100, feedback: ['Encoder hall 11 PPR', 'Hall encoder, 11 PPR'], control: ['H-bridge + PWM (TB6612)', 'H-bridge + PWM (TB6612)'],
        good: ['Robot ROS beroda: odometri dari encoder', 'Wheeled ROS robots: odometry from the encoders'],
        weak: ['Butuh pin interrupt untuk setiap motor', 'Needs an interrupt pin for every motor'] } },
      { id: 'n20', name: 'N20 1:100', kind: ['Motor DC mikro + gearbox logam', 'Micro DC motor + metal gearbox'], cells: {
        volt: '6 V', rpm: 300, torque: 0.6, mass: 10, feedback: ['Opsional (encoder magnet)', 'Optional (magnetic encoder)'], control: ['H-bridge + PWM', 'H-bridge + PWM'],
        good: ['Robot mini, line follower', 'Mini robots, line followers'],
        weak: ['Torsi kecil; cepat panas jika dibebani', 'Low torque; overheats under load'] } },
      { id: 'nema17', name: 'NEMA 17', kind: ['Motor stepper 1,8°', '1.8° stepper motor'], cells: {
        volt: '12–24 V', rpm: 600, torque: 4.4, mass: 280, feedback: ['Tidak ada (menghitung langkah)', 'None (counts steps)'], control: ['Driver STEP/DIR (A4988, TMC2209)', 'STEP/DIR driver (A4988, TMC2209)'],
        good: ['Printer 3D, CNC: posisi tepat tanpa sensor', '3D printers, CNC: precise position without a sensor'],
        weak: ['Bisa kehilangan langkah tanpa ketahuan; menarik arus walau diam', 'Can skip steps unnoticed; draws current even when still'] } },
      { id: 'sg90', name: 'SG90', kind: ['Servo mikro', 'Micro servo'], used: { 'rover-arm': 'ra.servo-wrist' }, cells: {
        volt: '4,8–6 V', rpm: 100, torque: 1.8, mass: 9, feedback: ['Potensiometer di dalam', 'Internal potentiometer'], control: ['Pulsa 0,5–2,5 ms, 50 Hz', '0.5–2.5 ms pulse, 50 Hz'],
        good: ['Capit, pergelangan, gerakan ringan', 'Grippers, wrists, light motions'],
        weak: ['Gear plastik; hanya 180°', 'Plastic gears; 180° only'] } },
      { id: 'mg996r', name: 'MG996R', kind: ['Servo standar, gear logam', 'Standard metal-gear servo'], used: { 'rover-arm': 'ra.servo-shoulder' }, cells: {
        volt: '4,8–7,2 V', rpm: 59, torque: 11, mass: 55, feedback: ['Potensiometer di dalam', 'Internal potentiometer'], control: ['Pulsa 0,5–2,5 ms, 50 Hz', '0.5–2.5 ms pulse, 50 Hz'],
        good: ['Sendi lengan kecil: base, bahu, siku', 'Small arm joints: base, shoulder, elbow'],
        weak: ['Arus puncak ~2,5 A: perlu catu daya sendiri', '~2.5 A peaks: needs its own supply'] } },
      { id: 'bldc', name: '2212 920KV', kind: ['Motor brushless outrunner', 'Brushless outrunner'], used: { 'px4-drone': 'dr.motors' }, cells: {
        volt: '11,1–14,8 V', rpm: 13600, torque: null, mass: 55, feedback: ['Tanpa sensor (back-EMF)', 'Sensorless (back-EMF)'], control: ['ESC (sinyal DShot/PWM)', 'ESC (DShot/PWM signal)'],
        good: ['Baling-baling drone: cepat dan efisien', 'Drone propellers: fast and efficient'],
        weak: ['Torsi lemah di putaran rendah; wajib ESC', 'Weak torque at low speed; needs an ESC'] } },
      { id: 'qdd', name: ['Aktuator QDD 6:1', 'QDD actuator 6:1'], kind: ['Motor brushless + planetary rendah', 'Brushless motor + low-ratio planetary'], used: { 'robot-dog': 'dog.hip-pitch' }, cells: {
        volt: '24–48 V', rpm: 300, torque: 170, mass: 500, feedback: ['Encoder magnet + sensor arus', 'Magnetic encoder + current sensing'], control: ['Driver FOC lewat CAN bus', 'FOC driver over CAN bus'],
        good: ['Kaki robot: kuat, cepat, bisa "merasakan" benturan', 'Legged robots: strong, fast, can "feel" impacts'],
        weak: ['Rumit dan berat untuk proyek kecil', 'Complex and heavy for small projects'] } },
      { id: 'acservo', name: ['Servo AC + strain-wave', 'AC servo + strain-wave'], kind: ['Servo industri, gearbox 100:1', 'Industrial servo, 100:1 gearbox'], used: { 'industrial-arm': 'ia.gearbox' }, cells: {
        volt: '200–400 V AC', rpm: 30, torque: 1000, mass: 2500, feedback: ['Encoder absolut 20+ bit', '20+ bit absolute encoder'], control: ['Servo drive industri (EtherCAT)', 'Industrial servo drive (EtherCAT)'],
        good: ['Lengan industri: presisi ±0,02 mm dan kuat', 'Industrial arms: ±0.02 mm precision, strong'],
        weak: ['Butuh listrik 3 fasa dan sistem keselamatan', 'Needs 3-phase power and safety systems'] } },
    ],
  },

  sensors: {
    rows: [
      { key: 'measures', label: ['Mengukur', 'Measures'] },
      { key: 'range', label: ['Jangkauan maks.', 'Max range'], unit: 'm', num: true },
      { key: 'rate', label: ['Kecepatan baca', 'Update rate'], unit: 'Hz', num: true },
      { key: 'fov', label: ['Sudut pandang', 'Field of view'] },
      { key: 'iface', label: ['Antarmuka', 'Interface'] },
      good, weak,
    ],
    items: [
      { id: 'hcsr04', name: 'HC-SR04', kind: ['Ultrasonik', 'Ultrasonic'], used: { 'rtl-rover': 'rtl.sonar', 'rover-arm': 'ra.sonar' }, cells: {
        measures: ['Jarak satu titik (gema 40 kHz)', 'Distance to one spot (40 kHz echo)'], range: 4, rate: 16, fov: '~15°', iface: 'GPIO TRIG/ECHO',
        good: ['Kaca dan benda rendah yang lolos dari LiDAR', 'Glass and low objects a LiDAR misses'],
        weak: ['Kain, busa, dan permukaan miring tidak memantulkan gema', 'Fabric, foam and angled surfaces return no echo'] } },
      { id: 'vl53', name: 'VL53L0X', kind: ['Laser time-of-flight', 'Laser time-of-flight'], cells: {
        measures: ['Jarak satu titik (waktu tempuh cahaya)', 'Distance to one spot (light travel time)'], range: 2, rate: 33, fov: '25°', iface: 'I²C 0x29',
        good: ['Robot kecil, deteksi tepi meja, ukuran mungil', 'Small robots, table-edge detection, tiny size'],
        weak: ['Sinar matahari dan permukaan hitam memperpendek jangkauan', 'Sunlight and black surfaces shorten the range'] } },
      { id: 'sharp', name: 'Sharp GP2Y0A21', kind: ['Inframerah (triangulasi)', 'Infrared (triangulation)'], cells: {
        measures: ['Jarak 10–80 cm sebagai tegangan analog', '10–80 cm distance as an analog voltage'], range: 0.8, rate: 26, fov: ['Sempit', 'Narrow'], iface: ['Analog (ADC)', 'Analog (ADC)'],
        good: ['Sederhana: cukup satu pin analog', 'Simple: one analog pin'],
        weak: ['Kurva tidak linear; di bawah 10 cm hasilnya menipu', 'Non-linear curve; below 10 cm the reading lies'] } },
      { id: 'ld06', name: 'LiDAR LD06', kind: ['LiDAR 2D 360°', '2D 360° LiDAR'], used: { 'rtl-rover': 'rtl.lidar' }, cells: {
        measures: ['~450 jarak per putaran, satu bidang', '~450 distances per turn, one plane'], range: 12, rate: 10, fov: '360°', iface: 'UART 230400',
        good: ['SLAM dan navigasi Nav2 di dalam ruangan', 'Indoor SLAM and Nav2 navigation'],
        weak: ['Kaca, cermin, dan benda di bawah bidang pindai tidak terlihat', 'Glass, mirrors and anything below the scan plane are invisible'] } },
      { id: 'lidar3d', name: ['LiDAR 3D', '3D LiDAR'], kind: ['LiDAR 3D 360°', '360° 3D LiDAR'], used: { 'robot-dog': 'dog.lidar' }, cells: {
        measures: ['~200 ribu titik 3D per detik', '~200 thousand 3D points per second'], range: 40, rate: 10, fov: '360° × 59°', iface: 'Ethernet',
        good: ['Peta 3D, medan tidak rata, luar ruangan', '3D maps, rough terrain, outdoors'],
        weak: ['Berat, boros daya, dan data besar untuk diproses', 'Heavy, power-hungry, lots of data to process'] } },
      { id: 'depth', name: ['Kamera depth stereo', 'Stereo depth camera'], kind: ['Dua kamera + proyektor IR', 'Two cameras + IR projector'], used: { 'robot-dog': 'dog.depthcam' }, cells: {
        measures: ['Gambar warna + jarak tiap piksel', 'Colour image + distance per pixel'], range: 6, rate: 30, fov: '87° × 58°', iface: 'USB 3',
        good: ['Melihat tangga, rintangan, dan objek untuk diambil', 'Seeing stairs, obstacles and objects to grasp'],
        weak: ['Dinding polos tanpa tekstur dan silau mengacaukan kedalaman', 'Blank walls and glare confuse the depth'] } },
      { id: 'webcam', name: ['Kamera USB', 'USB camera'], kind: ['Kamera RGB', 'RGB camera'], used: { 'rtl-rover': 'rtl.camera', 'px4-drone': 'dr.camera' }, cells: {
        measures: ['Gambar warna (tanpa jarak)', 'Colour image (no distance)'], range: null, rate: 30, fov: '60–78°', iface: 'USB',
        good: ['Penanda ArUco, warna, garis, pengenalan objek', 'ArUco markers, colours, lines, object recognition'],
        weak: ['Tidak tahu jarak; bergantung pada cahaya', 'No distance; depends on lighting'] } },
      { id: 'mpu6050', name: 'MPU6050', kind: ['IMU 6 sumbu', '6-axis IMU'], used: { 'rtl-rover': 'rtl.imu', 'rover-arm': 'ra.imu' }, cells: {
        measures: ['Putaran (giroskop) + percepatan', 'Rotation rate (gyro) + acceleration'], range: null, rate: 1000, fov: '—', iface: 'I²C 0x68',
        good: ['Arah hadap saat berbelok, mendeteksi miring/jatuh', 'Heading while turning, tilt and fall detection'],
        weak: ['Giroskop melantur (drift); tanpa kompas, yaw terus bergeser', 'The gyro drifts; without a compass yaw keeps creeping'] } },
      { id: 'encoder', name: ['Encoder roda (hall)', 'Wheel encoder (hall)'], kind: ['Sensor putaran', 'Rotation sensor'], used: { 'rtl-rover': 'rtl.motors' }, cells: {
        measures: ['Putaran roda: 748 hitungan per putaran', 'Wheel rotation: 748 counts per turn'], range: null, rate: 2000, fov: '—', iface: ['Interrupt digital', 'Digital interrupts'],
        good: ['Odometri: seberapa jauh dan secepat apa robot bergerak', 'Odometry: how far and how fast the robot moved'],
        weak: ['Roda yang selip tetap dihitung: posisi makin meleset', 'Slipping wheels still count: position drifts'] } },
      { id: 'gps', name: ['GPS M10 + kompas', 'GPS M10 + compass'], kind: ['Navigasi satelit', 'Satellite navigation'], used: { 'px4-drone': 'dr.gps' }, cells: {
        measures: ['Posisi lintang/bujur ±1,5–2,5 m + arah utara', 'Latitude/longitude ±1.5–2.5 m + north'], range: null, rate: 10, fov: ['Langit', 'Sky'], iface: 'UART + I²C',
        good: ['Drone dan robot luar ruangan', 'Drones and outdoor robots'],
        weak: ['Tidak bekerja di dalam ruangan; kompas terganggu arus besar', 'Useless indoors; the compass is disturbed by big currents'] } },
    ],
  },

  boards: {
    rows: [
      { key: 'cpu', label: ['Prosesor', 'Processor'] },
      { key: 'clock', label: ['Kecepatan clock', 'Clock speed'], unit: 'MHz', num: true },
      { key: 'ram', label: ['RAM', 'RAM'], num: true, bytes: true },
      { key: 'io', label: ['Pin I/O', 'I/O pins'] },
      { key: 'wireless', label: ['Nirkabel', 'Wireless'] },
      { key: 'power', label: ['Daya', 'Power'], unit: 'W', num: true },
      { key: 'os', label: ['Sistem', 'Runs'] },
      { key: 'ros', label: ['ROS 2', 'ROS 2'] },
      good,
    ],
    items: [
      { id: 'uno', name: 'Arduino Uno', kind: ['Mikrokontroler 8-bit', '8-bit microcontroller'], cells: {
        cpu: 'ATmega328P', clock: 16, ram: 2, io: ['14 digital (6 PWM), 6 analog', '14 digital (6 PWM), 6 analog'], wireless: ['Tidak ada', 'None'], power: 0.25,
        os: ['Tanpa OS (loop Arduino)', 'Bare metal (Arduino loop)'], ros: ['Lewat jembatan serial', 'Through a serial bridge'],
        good: ['Belajar elektronika, shield, proyek di meja', 'Learning electronics, shields, bench projects'] } },
      { id: 'nano', name: 'Arduino Nano', kind: ['Mikrokontroler 8-bit', '8-bit microcontroller'], used: { 'rtl-rover': 'rtl.nano', 'rover-arm': 'ra.nano' }, cells: {
        cpu: 'ATmega328P', clock: 16, ram: 2, io: ['14 digital (6 PWM), 8 analog', '14 digital (6 PWM), 8 analog'], wireless: ['Tidak ada', 'None'], power: 0.2,
        os: ['Tanpa OS (loop Arduino)', 'Bare metal (Arduino loop)'], ros: ['Lewat jembatan serial (seperti RTL Rover)', 'Through a serial bridge (like the RTL Rover)'],
        good: ['Kendali motor dan sensor yang tepat waktu di robot kecil', 'Real-time motor and sensor control on small robots'] } },
      { id: 'esp32', name: 'ESP32 DevKit', kind: ['Mikrokontroler 32-bit + Wi-Fi', '32-bit microcontroller + Wi-Fi'], cells: {
        cpu: ['Xtensa LX6, 2 inti', 'Xtensa LX6, dual core'], clock: 240, ram: 520, io: ['34 GPIO, ADC 12-bit, PWM di hampir semua pin', '34 GPIO, 12-bit ADC, PWM on almost any pin'], wireless: 'Wi-Fi + Bluetooth', power: 0.6,
        os: 'FreeRTOS', ros: ['micro-ROS (Wi-Fi atau serial)', 'micro-ROS (Wi-Fi or serial)'],
        good: ['Robot yang dikendalikan lewat Wi-Fi, IoT', 'Wi-Fi controlled robots, IoT'] } },
      { id: 'pico', name: 'Raspberry Pi Pico', kind: ['Mikrokontroler 32-bit', '32-bit microcontroller'], cells: {
        cpu: ['RP2040, 2 × Cortex-M0+', 'RP2040, 2 × Cortex-M0+'], clock: 133, ram: 264, io: ['26 GPIO, 3 ADC, PIO', '26 GPIO, 3 ADC, PIO'], wireless: ['Tidak ada (Pico W: Wi-Fi)', 'None (Pico W: Wi-Fi)'], power: 0.1,
        os: ['Tanpa OS / FreeRTOS / MicroPython', 'Bare metal / FreeRTOS / MicroPython'], ros: 'micro-ROS',
        good: ['Encoder cepat dan protokol khusus lewat PIO', 'Fast encoders and custom protocols via PIO'] } },
      { id: 'rpi', name: 'Raspberry Pi 4/5', kind: ['Komputer papan tunggal', 'Single-board computer'], used: { 'rtl-rover': '' }, cells: {
        cpu: ['4 × Cortex-A72/A76', '4 × Cortex-A72/A76'], clock: 2400, ram: 4194304, io: ['40 pin GPIO (tanpa ADC)', '40-pin GPIO (no ADC)'], wireless: 'Wi-Fi + Bluetooth', power: 6,
        os: 'Linux (Ubuntu)', ros: ['ROS 2 penuh', 'Full ROS 2'],
        good: ['Otak ROS 2 robot beroda: LiDAR, kamera, Nav2', 'ROS 2 brain of a wheeled robot: LiDAR, camera, Nav2'] } },
      { id: 'jetson', name: 'Jetson Orin Nano', kind: ['Komputer AI dengan GPU', 'AI computer with GPU'], used: { 'robot-dog': 'dog.compute' }, cells: {
        cpu: ['6 × Cortex-A78AE + GPU 1024 inti', '6 × Cortex-A78AE + 1024-core GPU'], clock: 1500, ram: 8388608, io: ['40 pin GPIO, CSI kamera', '40-pin GPIO, CSI cameras'], wireless: ['Lewat modul', 'Via a module'], power: 15,
        os: 'Linux (JetPack)', ros: ['ROS 2 penuh + AI', 'Full ROS 2 + AI'],
        good: ['Persepsi: deteksi objek, kamera depth, robot berkaki', 'Perception: object detection, depth cameras, legged robots'] } },
      { id: 'pixhawk', name: ['Flight controller Pixhawk', 'Pixhawk flight controller'], kind: ['Mikrokontroler + IMU + barometer', 'Microcontroller + IMU + barometer'], used: { 'px4-drone': 'dr.fc' }, cells: {
        cpu: 'STM32H743', clock: 480, ram: 1024, io: ['8–16 keluaran PWM/DShot, UART, CAN', '8–16 PWM/DShot outputs, UART, CAN'], wireless: ['Lewat radio telemetri', 'Via a telemetry radio'], power: 1,
        os: 'NuttX + PX4', ros: ['ROS 2 lewat uXRCE-DDS', 'ROS 2 via uXRCE-DDS'],
        good: ['Menstabilkan drone ratusan kali per detik', 'Stabilising a drone hundreds of times per second'] } },
    ],
  },
};
