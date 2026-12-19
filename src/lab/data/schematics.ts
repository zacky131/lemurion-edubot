/**
 * Schematics data: system block diagrams, power distribution trees and Arduino Nano pin maps.
 * The RTL Rover pin map is the real one (robotika-tanpa-lab-hardware/docs/03-kelistrikan.md).
 */
import type { MachineId } from '../types';
import type { Pair } from '../modes/ui';

// ---------------------------------------------------------------- block diagrams
export type BKind = 'power' | 'brain' | 'sense' | 'actuator';
export interface BNode { id: string; name: Pair | string; part?: string; col: 0 | 1 | 2; row: number; kind: BKind }
export interface BEdge { a: string; b: string; label: Pair | string }
export interface BlockDiagram { nodes: BNode[]; edges: BEdge[] }

export const BLOCKS: Record<MachineId, BlockDiagram> = {
  'rtl-rover': {
    nodes: [
      { id: 'lidar', name: 'LiDAR LD06', part: 'rtl.lidar', col: 0, row: 0, kind: 'sense' },
      { id: 'cam', name: ['Kamera USB', 'USB camera'], part: 'rtl.camera', col: 0, row: 1, kind: 'sense' },
      { id: 'imu', name: 'IMU MPU6050', part: 'rtl.imu', col: 0, row: 2, kind: 'sense' },
      { id: 'sonar', name: 'HC-SR04 ×2', part: 'rtl.sonar', col: 0, row: 3, kind: 'sense' },
      { id: 'enc', name: ['Encoder ×2', 'Encoders ×2'], part: 'rtl.motors', col: 0, row: 4, kind: 'sense' },
      { id: 'pc', name: ['Laptop / Pi · ROS 2', 'Laptop / Pi · ROS 2'], col: 1, row: 0, kind: 'brain' },
      { id: 'nano', name: 'Arduino Nano', part: 'rtl.nano', col: 1, row: 3, kind: 'brain' },
      { id: 'bat', name: ['Baterai 3S', '3S battery'], part: 'rtl.battery', col: 2, row: 0, kind: 'power' },
      { id: 'buck', name: ['XL4015 5,1 V', 'XL4015 5.1 V'], col: 2, row: 1, kind: 'power' },
      { id: 'tb', name: 'TB6612FNG', part: 'rtl.driver', col: 2, row: 3, kind: 'actuator' },
      { id: 'mot', name: ['Motor ×2', 'Motors ×2'], part: 'rtl.motors', col: 2, row: 4, kind: 'actuator' },
    ],
    edges: [
      { a: 'lidar', b: 'pc', label: 'USB /scan' }, { a: 'cam', b: 'pc', label: 'USB /image' },
      { a: 'nano', b: 'pc', label: 'USB serial' }, { a: 'imu', b: 'nano', label: 'I²C' },
      { a: 'sonar', b: 'nano', label: 'GPIO' }, { a: 'enc', b: 'nano', label: 'INT0/1' },
      { a: 'nano', b: 'tb', label: 'PWM' }, { a: 'tb', b: 'mot', label: 'VM' },
      { a: 'bat', b: 'buck', label: '12 V' }, { a: 'buck', b: 'pc', label: '5 V' }, { a: 'bat', b: 'tb', label: '12 V' },
    ],
  },
  'rover-arm': {
    nodes: [
      { id: 'sonar', name: 'HC-SR04', part: 'ra.sonar', col: 0, row: 0, kind: 'sense' },
      { id: 'imu', name: 'MPU-6050', part: 'ra.imu', col: 0, row: 1, kind: 'sense' },
      { id: 'usb', name: ['Laptop (USB)', 'Laptop (USB)'], col: 0, row: 2, kind: 'brain' },
      { id: 'nano', name: 'Arduino Nano', part: 'ra.nano', col: 1, row: 1, kind: 'brain' },
      { id: 'bat', name: ['Baterai 2S', '2S battery'], part: 'ra.battery', col: 1, row: 3, kind: 'power' },
      { id: 'buck', name: 'Buck 6 V', col: 1, row: 4, kind: 'power' },
      { id: 'l298', name: 'L298N', part: 'ra.l298n', col: 2, row: 0, kind: 'actuator' },
      { id: 'mot', name: ['4 motor TT', '4 TT motors'], part: 'ra.motors', col: 2, row: 1, kind: 'actuator' },
      { id: 'servo', name: ['5 servo', '5 servos'], part: 'ra.servo-base', col: 2, row: 3, kind: 'actuator' },
    ],
    edges: [
      { a: 'sonar', b: 'nano', label: 'TRIG/ECHO' }, { a: 'imu', b: 'nano', label: 'I²C' }, { a: 'usb', b: 'nano', label: 'USB' },
      { a: 'nano', b: 'l298', label: 'PWM' }, { a: 'l298', b: 'mot', label: 'OUT' }, { a: 'nano', b: 'servo', label: 'PWM 50 Hz' },
      { a: 'bat', b: 'l298', label: ['7,4 V', '7.4 V'] }, { a: 'bat', b: 'buck', label: ['7,4 V', '7.4 V'] }, { a: 'buck', b: 'servo', label: '6 V' },
    ],
  },
  'industrial-arm': {
    nodes: [
      { id: 'pendant', name: 'Teach pendant', col: 0, row: 0, kind: 'brain' },
      { id: 'estop', name: ['Tombol darurat', 'E-stop'], col: 0, row: 1, kind: 'sense' },
      { id: 'plc', name: 'PLC', col: 0, row: 2, kind: 'brain' },
      { id: 'ctrl', name: ['Pengendali robot', 'Robot controller'], col: 1, row: 0, kind: 'brain' },
      { id: 'safety', name: ['Relai keselamatan', 'Safety relay'], col: 1, row: 1, kind: 'sense' },
      { id: 'psu', name: ['Catu 48 V DC', '48 V DC supply'], col: 1, row: 2, kind: 'power' },
      { id: 'drives', name: ['Servo drive ×6', 'Servo drives ×6'], col: 2, row: 0, kind: 'actuator' },
      { id: 'mot', name: ['Motor + encoder ×6', 'Motor + encoder ×6'], part: 'ia.gearbox', col: 2, row: 1, kind: 'actuator' },
      { id: 'tool', name: ['Capit pneumatik', 'Pneumatic gripper'], part: 'ia.flange', col: 2, row: 2, kind: 'actuator' },
    ],
    edges: [
      { a: 'pendant', b: 'ctrl', label: 'Ethernet' }, { a: 'plc', b: 'ctrl', label: 'PROFINET' }, { a: 'estop', b: 'safety', label: 'NC' },
      { a: 'ctrl', b: 'drives', label: 'EtherCAT' }, { a: 'safety', b: 'drives', label: 'STO' }, { a: 'psu', b: 'drives', label: '48 V' },
      { a: 'drives', b: 'mot', label: 'UVW + ENC' }, { a: 'ctrl', b: 'tool', label: 'DO 24 V' },
    ],
  },
  'robot-dog': {
    nodes: [
      { id: 'lidar', name: ['LiDAR 3D', '3D LiDAR'], part: 'dog.lidar', col: 0, row: 0, kind: 'sense' },
      { id: 'cam', name: ['Kamera depth', 'Depth camera'], part: 'dog.depthcam', col: 0, row: 1, kind: 'sense' },
      { id: 'imu', name: 'IMU', part: 'dog.imu', col: 0, row: 2, kind: 'sense' },
      { id: 'remote', name: 'Remote / Wi-Fi', col: 0, row: 3, kind: 'brain' },
      { id: 'cpu', name: ['Komputer onboard', 'Onboard computer'], part: 'dog.compute', col: 1, row: 1, kind: 'brain' },
      { id: 'pwr', name: ['Papan daya', 'Power board'], col: 1, row: 3, kind: 'power' },
      { id: 'front', name: ['Aktuator depan ×6', 'Front actuators ×6'], part: 'dog.hip-pitch', col: 2, row: 0, kind: 'actuator' },
      { id: 'rear', name: ['Aktuator belakang ×6', 'Rear actuators ×6'], part: 'dog.hip-abad', col: 2, row: 1, kind: 'actuator' },
      { id: 'bat', name: ['Baterai 24 V', '24 V battery'], part: 'dog.battery', col: 2, row: 3, kind: 'power' },
    ],
    edges: [
      { a: 'lidar', b: 'cpu', label: 'Ethernet' }, { a: 'cam', b: 'cpu', label: 'USB 3' }, { a: 'imu', b: 'cpu', label: 'SPI' },
      { a: 'remote', b: 'cpu', label: 'Wi-Fi' }, { a: 'cpu', b: 'front', label: 'CAN 1' }, { a: 'cpu', b: 'rear', label: 'CAN 2' },
      { a: 'bat', b: 'pwr', label: '24 V' }, { a: 'pwr', b: 'cpu', label: '12 V' },
    ],
  },
  'px4-drone': {
    nodes: [
      { id: 'gps', name: ['GPS + kompas', 'GPS + compass'], part: 'dr.gps', col: 0, row: 0, kind: 'sense' },
      { id: 'radio', name: ['Radio + RC', 'Radio + RC'], part: 'dr.telemetry', col: 0, row: 1, kind: 'brain' },
      { id: 'cam', name: ['Kamera', 'Camera'], part: 'dr.camera', col: 0, row: 2, kind: 'sense' },
      { id: 'qgc', name: 'QGroundControl', col: 0, row: 3, kind: 'brain' },
      { id: 'fc', name: 'Flight controller PX4', part: 'dr.fc', col: 1, row: 1, kind: 'brain' },
      { id: 'pm', name: 'Power module', col: 1, row: 3, kind: 'power' },
      { id: 'esc', name: 'ESC 4-in-1', part: 'dr.esc', col: 2, row: 0, kind: 'actuator' },
      { id: 'mot', name: ['Motor ×4', 'Motors ×4'], part: 'dr.motors', col: 2, row: 1, kind: 'actuator' },
      { id: 'bat', name: 'LiPo 4S', part: 'dr.battery', col: 2, row: 3, kind: 'power' },
    ],
    edges: [
      { a: 'gps', b: 'fc', label: 'UART + I²C' }, { a: 'radio', b: 'fc', label: 'MAVLink · SBUS' }, { a: 'cam', b: 'fc', label: 'UART' },
      { a: 'qgc', b: 'radio', label: '433 MHz' }, { a: 'fc', b: 'esc', label: 'DShot' }, { a: 'esc', b: 'mot', label: ['3 fasa', '3-phase'] },
      { a: 'bat', b: 'pm', label: ['14,8 V', '14.8 V'] }, { a: 'pm', b: 'fc', label: '5 V + V/I' }, { a: 'pm', b: 'esc', label: ['14,8 V', '14.8 V'] },
    ],
  },
};

// ---------------------------------------------------------------- power trees
export interface PNode {
  name: Pair | string;
  kind: 'src' | 'prot' | 'conv' | 'load';
  v: number;              // volts at this node's output
  a?: number;             // load current (A) at v
  eff?: number;           // converter efficiency
  rating?: number;        // protection rating (A)
  ah?: number;            // battery capacity
  phases?: 3;             // three-phase mains
  motor?: true;           // scales with the 'motor load' slider
  part?: string;
  kids?: PNode[];
}

export const POWER: Record<MachineId, PNode> = {
  'rtl-rover': { name: ['Baterai 3S 18650', '3S 18650 battery'], kind: 'src', v: 11.1, ah: 2.6, part: 'rtl.battery', kids: [
    { name: ['Sekring 5 A', '5 A fuse'], kind: 'prot', v: 11.1, rating: 5, kids: [
      { name: ['Saklar', 'Switch'], kind: 'prot', v: 11.1, part: 'rtl.switch', kids: [
        { name: ['TB6612 → 2 motor', 'TB6612 → 2 motors'], kind: 'load', v: 11.1, a: 1.2, motor: true, part: 'rtl.driver' },
        { name: ['XL4015 → 5,1 V', 'XL4015 → 5.1 V'], kind: 'conv', v: 5.1, eff: 0.9, kids: [
          { name: 'Raspberry Pi', kind: 'load', v: 5.1, a: 1.3 },
          { name: ['LD06 + webcam (USB)', 'LD06 + webcam (USB)'], kind: 'load', v: 5.1, a: 0.5, part: 'rtl.lidar' },
          { name: ['Nano + sensor (USB)', 'Nano + sensors (USB)'], kind: 'load', v: 5.1, a: 0.15, part: 'rtl.nano' },
        ] },
      ] },
    ] },
  ] },
  'rover-arm': { name: ['Baterai 2S 18650', '2S 18650 battery'], kind: 'src', v: 7.4, ah: 2.6, part: 'ra.battery', kids: [
    { name: ['Saklar', 'Switch'], kind: 'prot', v: 7.4, part: 'ra.switch', kids: [
      { name: ['L298N → 4 motor TT', 'L298N → 4 TT motors'], kind: 'load', v: 7.4, a: 1.6, motor: true, part: 'ra.l298n' },
      { name: 'Buck 6 V', kind: 'conv', v: 6, eff: 0.88, kids: [
        { name: ['5 servo (bergerak)', '5 servos (moving)'], kind: 'load', v: 6, a: 1.5, motor: true, part: 'ra.servo-base' },
      ] },
      { name: ['Regulator 5 V L298N (linear)', 'L298N 5 V regulator (linear)'], kind: 'conv', v: 5, eff: 0.68, kids: [
        { name: ['Nano + sonar + IMU', 'Nano + sonar + IMU'], kind: 'load', v: 5, a: 0.08, part: 'ra.nano' },
      ] },
    ] },
  ] },
  'industrial-arm': { name: ['Listrik 3 fasa 400 V', '3-phase mains 400 V'], kind: 'src', v: 400, phases: 3, kids: [
    { name: 'MCB 16 A', kind: 'prot', v: 400, rating: 16, kids: [
      { name: ['Kontaktor + STO', 'Contactor + STO'], kind: 'prot', v: 400, kids: [
        { name: ['Catu 48 V DC', '48 V DC supply'], kind: 'conv', v: 48, eff: 0.95, kids: [
          { name: ['6 servo drive (rata-rata)', '6 servo drives (average)'], kind: 'load', v: 48, a: 12, motor: true, part: 'ia.waist' },
        ] },
        { name: ['Catu 24 V', '24 V supply'], kind: 'conv', v: 24, eff: 0.9, kids: [
          { name: ['Pengendali + I/O', 'Controller + I/O'], kind: 'load', v: 24, a: 2 },
          { name: ['Katup capit', 'Gripper valve'], kind: 'load', v: 24, a: 0.2, part: 'ia.flange' },
        ] },
      ] },
    ] },
  ] },
  'robot-dog': { name: ['Baterai 24 V 15 Ah', '24 V 15 Ah battery'], kind: 'src', v: 25.2, ah: 15, part: 'dog.battery', kids: [
    { name: ['Sekring 40 A + e-stop', '40 A fuse + e-stop'], kind: 'prot', v: 25.2, rating: 40, kids: [
      { name: ['12 aktuator (trot)', '12 actuators (trot)'], kind: 'load', v: 25.2, a: 8, motor: true, part: 'dog.hip-pitch' },
      { name: 'DC-DC 12 V', kind: 'conv', v: 12, eff: 0.92, kids: [
        { name: ['Komputer onboard', 'Onboard computer'], kind: 'load', v: 12, a: 2.5, part: 'dog.compute' },
        { name: ['LiDAR 3D', '3D LiDAR'], kind: 'load', v: 12, a: 1, part: 'dog.lidar' },
        { name: 'DC-DC 5 V', kind: 'conv', v: 5, eff: 0.9, kids: [
          { name: ['Kamera + IMU', 'Camera + IMU'], kind: 'load', v: 5, a: 0.8, part: 'dog.depthcam' },
        ] },
      ] },
    ] },
  ] },
  'px4-drone': { name: 'LiPo 4S 5000 mAh', kind: 'src', v: 14.8, ah: 5, part: 'dr.battery', kids: [
    { name: ['Power module (sensor 90 A)', 'Power module (90 A sensor)'], kind: 'prot', v: 14.8, rating: 90, kids: [
      { name: ['ESC + 4 motor (melayang)', 'ESC + 4 motors (hover)'], kind: 'load', v: 14.8, a: 16, motor: true, part: 'dr.motors' },
      { name: ['BEC 5,3 V', 'BEC 5.3 V'], kind: 'conv', v: 5.3, eff: 0.85, kids: [
        { name: ['Flight controller + GPS', 'Flight controller + GPS'], kind: 'load', v: 5.3, a: 0.4, part: 'dr.fc' },
        { name: ['Radio telemetri', 'Telemetry radio'], kind: 'load', v: 5.3, a: 0.15, part: 'dr.telemetry' },
        { name: ['Kamera', 'Camera'], kind: 'load', v: 5.3, a: 0.3, part: 'dr.camera' },
      ] },
    ] },
  ] },
};

// ---------------------------------------------------------------- Arduino Nano
/** Physical order, USB connector at the top. */
export const NANO_LEFT = ['D13', '3V3', 'AREF', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', '5V', 'RST', 'GND', 'VIN'];
export const NANO_RIGHT = ['D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'GND', 'RST', 'D0', 'D1'];
export const NANO_CAPS: Record<string, string> = {
  D3: 'PWM · INT1', D5: 'PWM', D6: 'PWM', D9: 'PWM', D10: 'PWM · SPI SS', D11: 'PWM · SPI MOSI', D12: 'SPI MISO', D13: 'SPI SCK · LED',
  D2: 'INT0', D0: 'RX', D1: 'TX', A4: 'I²C SDA', A5: 'I²C SCL', A6: 'analog only', A7: 'analog only',
};

export const PINMAPS: Record<'rtl-rover' | 'rover-arm', Record<string, Pair>> = {
  'rtl-rover': {
    D2: ['Encoder kiri A (interrupt)', 'Left encoder A (interrupt)'], D4: ['Encoder kiri B', 'Left encoder B'],
    D3: ['Encoder kanan A (interrupt)', 'Right encoder A (interrupt)'], D7: ['Encoder kanan B', 'Right encoder B'],
    D9: ['TB6612 PWMA · roda kiri, ~31 kHz', 'TB6612 PWMA · left wheel, ~31 kHz'], D5: ['TB6612 AIN1', 'TB6612 AIN1'], D6: ['TB6612 AIN2', 'TB6612 AIN2'],
    D10: ['TB6612 PWMB · roda kanan', 'TB6612 PWMB · right wheel'], D11: ['TB6612 BIN1', 'TB6612 BIN1'], D12: ['TB6612 BIN2', 'TB6612 BIN2'],
    D8: ['TB6612 STBY (HIGH = aktif)', 'TB6612 STBY (HIGH = enabled)'],
    A0: ['HC-SR04 depan TRIG', 'Front HC-SR04 TRIG'], A1: ['HC-SR04 depan ECHO', 'Front HC-SR04 ECHO'],
    A2: ['HC-SR04 belakang TRIG', 'Rear HC-SR04 TRIG'], A3: ['HC-SR04 belakang ECHO', 'Rear HC-SR04 ECHO'],
    A4: ['MPU6050 SDA', 'MPU6050 SDA'], A5: ['MPU6050 SCL', 'MPU6050 SCL'],
    A6: ['Pembagi tegangan baterai (10k / 3,3k)', 'Battery voltage divider (10k / 3.3k)'],
    D13: ['LED: menyala saat motor diperintah', 'LED: on while the motors are commanded'],
    D0: ['USB serial (jangan dipakai)', 'USB serial (do not use)'], D1: ['USB serial (jangan dipakai)', 'USB serial (do not use)'],
    '5V': ['VCC TB6612, MPU6050, sonar, encoder', 'VCC for TB6612, MPU6050, sonars, encoders'], GND: ['GND bersama', 'Common ground'],
  },
  'rover-arm': {
    D5: ['L298N ENA (PWM kiri)', 'L298N ENA (left PWM)'], D6: ['L298N ENB (PWM kanan)', 'L298N ENB (right PWM)'],
    D2: ['L298N IN1', 'L298N IN1'], D4: ['L298N IN2', 'L298N IN2'], D7: ['L298N IN3', 'L298N IN3'], D8: ['L298N IN4', 'L298N IN4'],
    D9: ['Servo base', 'Base servo'], D10: ['Servo bahu', 'Shoulder servo'], D11: ['Servo siku', 'Elbow servo'],
    D3: ['Servo pergelangan', 'Wrist servo'], D12: ['Servo capit', 'Gripper servo'],
    A0: ['HC-SR04 TRIG', 'HC-SR04 TRIG'], A1: ['HC-SR04 ECHO', 'HC-SR04 ECHO'], A4: ['MPU-6050 SDA', 'MPU-6050 SDA'], A5: ['MPU-6050 SCL', 'MPU-6050 SCL'],
    D0: ['USB serial (jangan dipakai)', 'USB serial (do not use)'], D1: ['USB serial (jangan dipakai)', 'USB serial (do not use)'],
    GND: ['GND bersama', 'Common ground'],
  },
};
