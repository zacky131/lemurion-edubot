import type { LabStrings } from './id';

/** 3D Robotics Lab text (English). Same keys as id.ts. */
const en: LabStrings = {
  title: '3D Robotics Lab',
  lead: 'Take apart, assemble and drive five robots in your browser. Every model is built from simple shapes, so it stays light on an ordinary laptop.',
  back: 'Lemurion Edubot',
  machinesLabel: 'Choose a robot',
  modesLabel: 'Mode',
  sound: 'Sound',
  soundOn: 'Sound: on',
  soundOff: 'Sound: off',
  theme: 'Switch light/dark theme',
  loading: 'Setting up the 3D workshop…',
  noWebgl: 'Your browser cannot show 3D (WebGL is off or unsupported). Try a recent Chrome/Firefox, or turn on graphics acceleration.',
  partCount: (n: number) => `${n} parts`,

  hud: {
    view: 'View', iso: '3/4', front: 'Front', side: 'Side', top: 'Top',
    autoRotate: 'Auto rotate', explode: 'Explode', labels: 'Labels', reset: 'Reset',
    hint: 'Drag to orbit · scroll/pinch to zoom · click a part for details',
  },
  inspector: { zoom: 'Zoom in', openParts: 'Open in Parts', close: 'Close', topic: 'ROS 2 topic', spec: 'Spec' },

  machines: {
    'rtl-rover': { name: 'RTL Rover', long: 'RTL Rover "Sarang Lebah"', desc: 'This course\'s robot: differential drive, ROS 2, LD06 LiDAR. Same dimensions as its hardware design.' },
    'rover-arm': { name: 'Rover + Arm', long: '4WD Rover + 4-DOF Arm', desc: 'The classic school kit: TT motors, L298N, Arduino Nano, MG996R/SG90 servos.' },
    'industrial-arm': { name: 'Industrial Arm', long: '6-Axis Industrial Arm', desc: 'A factory-class 6-joint arm, with a cutaway strain-wave gearbox.' },
    'robot-dog': { name: 'Robot Dog', long: 'Quadruped Robot Dog', desc: '3-joint legs with QDD actuators; feet placed with inverse kinematics.' },
    'px4-drone': { name: 'PX4 Drone', long: 'PX4 Quadcopter (450 X frame)', desc: 'The drone from Module 11: PX4, GPS, 4-in-1 ESC, CW/CCW propellers.' },
  },

  modes: {
    explore: 'Explore', assemble: 'Assemble', wire: 'Wire it', code: 'Code it', sensors: 'Sensors', schematics: 'Schematics',
    calculators: 'Calculators', parts: 'Parts', find: 'Find the part', quiz: 'Quiz', compare: 'Compare',
  },

  cat: { frame: 'Frame', drive: 'Drive', power: 'Power', brain: 'Brain', sense: 'Sense', actuator: 'Actuator', link: 'Link' },

  explore: {
    drive: 'Drive', driveHint: 'Click the 3D view, then use W A S D / arrow keys, or hold the buttons below.',
    fwd: 'Forward', back: 'Backward', left: 'Turn left', right: 'Turn right', stop: 'Stop', recenter: 'Recenter',
    topics: 'Show ROS 2 topics', joints: 'Joints', body: 'Body', flight: 'Flight', crash: 'Collision! The robot stopped.',
    nearest: 'nearest', range: 'sonar range', alt: 'altitude', cmd: 'The same command from a terminal:',
    walkNote: 'While walking, the planted feet stay still on the floor: it is the body that moves forward.',
    hoverNote: '50 % throttle holds altitude; above climbs, below descends.',
  },

  controls: {
    base: 'Base (yaw)', shoulder: 'Shoulder', elbow: 'Elbow', wrist: 'Wrist', grip: 'Gripper',
    j1: 'J1 waist', j2: 'J2 lower arm', j3: 'J3 elbow', j4: 'J4 forearm roll', j5: 'J5 wrist', j6: 'J6 flange',
    gait: 'Motion', pitch: 'Pitch', roll: 'Roll', yaw: 'Yaw', throttle: 'Throttle',
    pose: 'Pose', flightPresets: 'Quick commands',
  },
  options: {
    home: 'Home', reach: 'Reach', pointUp: 'Point up', fold: 'Fold', pick: 'Pick',
    stand: 'Stand', sit: 'Sit', walk: 'Trot',
    takeoff: 'Take off', hover: 'Hover', land: 'Land', disarm: 'Disarm',
  },

  assemble: {
    start: 'Start building', back: '← Back', next: 'Next →', auto: '▶ Auto build', pause: '❚❚ Pause',
    finished: 'Show finished robot', step: (i: number, n: number) => `Step ${i} of ${n}`,
    intro: 'The workbench is empty. Press "Next" to fit the first part, or "Auto build".',
    done: 'Done! Every part is in place.', checklist: 'Assembly order',
  },

  parts: {
    'rtl.deck1': ['Bottom deck', 'Hexagonal plate with honeycomb holes: light but stiff.', 'The bottom deck is the foundation: motors, casters, battery and controller board all mount here, as low as possible to keep the centre of mass low.'],
    'rtl.motors': ['Drive motors + encoders', 'Two geared DC motors with hall encoders that count wheel rotation.', 'The motors clamp under the deck, in line with the wheel axis. The encoders at the motor ends give /odom: how far each wheel has turned.'],
    'rtl.wheels': ['Left & right wheels', 'Two Ø65 mm wheels, 214 mm apart: differential drive.', 'The wheels press straight onto the motors\' D-shafts. The distance between them (the track) sets how fast the robot turns for a given wheel speed.'],
    'rtl.casters': ['Ball casters', 'Two steel balls front and back keep the robot level.', 'With two drive wheels in the middle, the robot needs a third and fourth contact point. A steel ball rolls in any direction, so it does not fight the turns.'],
    'rtl.battery': ['3S 18650 battery', 'Three Li-ion cells in series (11.1 V) with a protection BMS.', 'The battery is the heaviest part: it sits low at the back of the bottom deck, balancing the board at the front.'],
    'rtl.switch': ['Power switch', 'Cuts the battery off from the whole robot.', 'The switch sits on the rear edge so you can reach it without opening the decks, right after the battery in the power path.'],
    'rtl.nano': ['Arduino Nano (controller)', 'The microcontroller that reads the encoders and IMU, then drives the motors as ROS 2 commands.', 'The controller sits at the front of the bottom deck, close to the motors and driver to keep wires short. The laptop or Raspberry Pi talks to it over USB.'],
    'rtl.driver': ['TB6612FNG motor driver', 'A two-channel current amplifier: the Arduino\'s small signals become motor current.', 'The driver sits next to the Nano: short PWM lines, and thick motor wires straight to both motors. This is what finally carries out /cmd_vel.'],
    'rtl.imu': ['MPU6050 IMU', '3-axis gyroscope + accelerometer: measures rotation and tilt.', 'The IMU mounts flat and near the robot\'s centre so it measures the body\'s rotation, not vibration at an edge. Its data becomes /imu and helps odometry during turns.'],
    'rtl.pillars': ['Standoff pillars', 'Three 118 mm hex pillars hold the middle and top decks.', 'Pillars at 60°, 180° and 300°: the front stays clear for the camera and sonar.'],
    'rtl.deck2': ['Middle deck', 'The second deck, with a camera shelf at the front tip.', 'The middle deck covers the electronics below and carries the camera and sonar, high enough to see obstacles.'],
    'rtl.sonar': ['HC-SR04 ultrasonic sensors', 'Two sonars, front and back: distance from a 40 kHz sound echo.', 'The sonars hang under the middle-deck tips, front and back: they catch low objects or glass that a LiDAR sometimes misses.'],
    'rtl.camera': ['Camera', 'A USB webcam tilted 10° down to see the floor ahead.', 'The camera sits at the front tip of the middle deck with its lens ahead of the deck edge, so the deck stays out of the /image.'],
    'rtl.deck3': ['Top deck', 'A plain deck just for the LiDAR.', 'The top deck carries only the LiDAR: nothing else is taller than the scan plane, so the 360° view is never blocked.'],
    'rtl.lidar': ['LD06 LiDAR', 'A 360° laser scanner that measures distance in every direction, 10 times a second.', 'The LiDAR sits on top, in the middle, so it sees in every direction. Its data, /scan, drives SLAM (Module 9) and Nav2 (Module 10).'],

    'ra.chassis': ['Acrylic chassis', 'Two stacked acrylic plates on brass standoffs.', 'The chassis goes first because everything else mounts to it.'],
    'ra.motors': ['4 TT motors', 'Yellow DC motors with a 1:48 plastic gearbox: cheap and easy to find.', 'Four motors under the bottom plate, one at each corner, shafts pointing out to the sides.'],
    'ra.wheels': ['4 wheels', 'Ø66 mm rubber wheels that fit the TT motor shaft.', 'The wheels push onto the motor shafts. Four-wheel drive gives strong traction; to turn, the left and right wheels spin at different speeds (skid steering).'],
    'ra.battery': ['2S 18650 battery', 'Two Li-ion cells in series: 7.4 V for the motors and servos.', 'The battery sits between the plates at the back, balancing the heavy arm at the front.'],
    'ra.switch': ['Power switch', 'Cuts the battery off from every load.', 'On the top plate, easy to reach. Always switch off before changing wires.'],
    'ra.l298n': ['L298N motor driver', 'A dual H-bridge that sets each motor\'s direction and speed.', 'The L298N sits at the front of the bottom plate, near the motors. Its heatsink needs air: the chip turns about 2 V into heat.'],
    'ra.nano': ['Arduino Nano', 'The robot\'s brain: reads sensors, drives the motors and five servos.', 'The Nano sits on the top plate, easy to reach with a USB cable for uploading code.'],
    'ra.imu': ['MPU-6050 IMU', 'Measures the chassis\' tilt and rotation over I²C.', 'The IMU sits flat near the middle of the top plate, wired to the Nano\'s SDA/SCL pins (A4/A5).'],
    'ra.sonar': ['HC-SR04 ultrasonic sensor', 'Measures the distance to objects ahead: 2–400 cm.', 'The sonar faces forward at the nose of the chassis, so the robot can stop before hitting something.'],
    'ra.servo-base': ['Base servo + turntable', 'An MG996R that swings the whole arm left and right.', 'The base servo sits in the top plate with the turntable on top: the whole arm stands here.'],
    'ra.servo-shoulder': ['Shoulder servo', 'The MG996R that lifts the upper arm: the joint with the biggest load.', 'The shoulder servo rides on the turntable. It carries the largest moment (load × arm length), so it gets a high-torque servo.'],
    'ra.link-upper': ['Upper arm', 'A 105 mm aluminium bracket from shoulder to elbow.', 'The bracket bolts to the shoulder servo horn. A longer arm reaches further but needs more shoulder torque.'],
    'ra.servo-elbow': ['Elbow servo', 'An MG996R at the end of the upper arm.', 'The elbow servo sits at the end of the upper arm, so the shoulder servo also carries its weight.'],
    'ra.link-fore': ['Forearm', 'A 90 mm aluminium bracket from elbow to wrist.', 'The forearm is shorter and lighter so the shoulder and elbow servos are not overloaded.'],
    'ra.servo-wrist': ['Wrist servo', 'A small SG90/MG90S that sets the gripper angle.', 'A small servo at the end of the arm: every gram here is multiplied by the length of the whole arm.'],
    'ra.gripper': ['Gripper', 'A parallel gripper that opens 0–30 mm.', 'The gripper goes on last, at the wrist: it is the end-effector, the part that touches objects.'],
    'ra.wiring': ['Wiring', 'Dupont jumpers for signals, thick silicone wire for motors and power.', 'Wires are tidied last: red for power, black for GND, other colours for signals. Tidy wiring is easy to check when something goes wrong.'],

    'ia.pedestal': ['Pedestal', 'A steel base bolted to the floor.', 'An industrial arm moves fast with heavy loads: the pedestal must be bolted down hard so the robot does not wobble or tip over.'],
    'ia.waist': ['J1 waist', 'The main rotary joint: turns the whole arm about the vertical axis.', 'J1 on the pedestal turns everything above it, so its motor carries the inertia of the whole arm.'],
    'ia.gearbox': ['Strain-wave gearbox', 'A 100:1 reducer with no backlash: found in almost every precision arm.', 'The gearbox sits in the shoulder joint. Watch the cutaway: the yellow ellipse (the wave generator) turns 100 times for every turn of the arm. A small motor spins fast; the arm moves slowly and strongly.'],
    'ia.lowerarm': ['J2 lower arm', 'The long link from shoulder to elbow: sets the reach.', 'J2 lifts the whole arm. It is a hollow box so it stays stiff but light.'],
    'ia.elbow': ['J3 elbow', 'The elbow joint, with its motor behind it as a counterweight.', 'The J3 motor sits behind the elbow: its weight balances the forearm, so the shoulder motor works less.'],
    'ia.forearm': ['J4 forearm', 'A forearm that rolls on its own axis, hollow for cables.', 'J4 rolls the forearm about its own axis: the first step in orienting the tool.'],
    'ia.wrist': ['J5/J6 wrist', 'A spherical wrist: the J4, J5 and J6 axes meet at one point.', 'Because the three axes meet at one point, the tool\'s position and orientation can be solved separately: inverse kinematics becomes much simpler.'],
    'ia.flange': ['Flange + gripper', 'A standard ISO 9409 flange for mounting tools; here, a pneumatic gripper.', 'A standard flange makes tools swappable: grippers, welders, screwdrivers, cameras.'],
    'ia.cables': ['Dress pack', 'Power, encoder and air lines that move with the arm.', 'The cables go on last, with slack at every joint so they never pull when the arm moves through its full range.'],

    'dog.body': ['Body', 'The main frame every part and leg attaches to.', 'The body is the base: legs, battery, computer and sensors all bolt to it.'],
    'dog.battery': ['Battery', 'A 24 V Li-ion pack in the belly, quick to swap.', 'The battery under the belly lowers the centre of mass: the robot is steadier when walking and harder to tip over.'],
    'dog.compute': ['Onboard computer', 'An embedded GPU computer for locomotion and perception, with cooling fins.', 'The computer sits on the back with its fins in the airflow: leg control runs hundreds of times a second and makes heat.'],
    'dog.imu': ['IMU', 'Measures the body\'s orientation thousands of times a second.', 'The IMU sits near the centre of mass: the balance controller needs the body\'s orientation, fast and accurate.'],
    'dog.depthcam': ['Stereo depth camera', 'Two cameras that see depth, like human eyes.', 'The camera in the nose sees the floor and stairs ahead, to choose where to place the feet.'],
    'dog.lidar': ['3D LiDAR', 'A 3D laser scanner for mapping and navigation.', 'The LiDAR sits high on the back, above the body, so the legs do not block its view.'],
    'dog.hip-abad': ['Hip ab/ad motors', 'Four actuators that swing the legs in and out (roll).', 'The ab/ad motors sit at the body\'s corners: they swing the legs sideways to keep balance.'],
    'dog.hip-pitch': ['Hip pitch motors', 'Four actuators that swing the thighs forward and back.', 'The pitch motors sit outboard of the ab/ad motors. QDD actuators (low gearing) can feel impacts and are fast enough to run.'],
    'dog.thighs': ['Thighs', 'Thighs with the knee motor at the hip and a linkage rod to the knee.', 'The knee motor sits at the hip, not the knee: the leg stays light and can swing fast.'],
    'dog.shins': ['Shins', 'Carbon-fibre shins: light and stiff.', 'The lighter the end of the leg, the less energy each swing takes.'],
    'dog.feet': ['Feet', 'Rubber balls at the leg tips for grip.', 'A rubber ball grips well at any angle. The controller estimates when a foot touches down from the motor current.'],

    'dr.frame': ['X frame', 'A 450 mm carbon-fibre frame with four arms.', 'The frame goes first: the centre plates carry the electronics, the four arms carry the motors at their tips.'],
    'dr.gear': ['Landing gear', 'Supports for landing that protect the battery and camera.', 'The landing gear bolts to the bottom plate so the drone stands high enough off the ground.'],
    'dr.motors': ['Brushless motors', 'Four 920 KV outrunner motors.', 'The motors sit at the arm tips. 920 KV means about 920 rpm per volt with no load.'],
    'dr.props': ['Propellers', 'Two spin clockwise, two counter-clockwise: their torques cancel out.', 'Spin directions follow PX4: motors 1 and 2 counter-clockwise, 3 and 4 clockwise. The drone yaws by speeding up one pair and slowing the other.'],
    'dr.esc': ['4-in-1 ESC', 'Four motor speed controllers on one board.', 'The ESC sits between the plates, near the centre, with short wires to all four motors.'],
    'dr.fc': ['PX4 flight controller', 'The flight brain: IMU, barometer and PX4, stabilising the drone hundreds of times a second.', 'The flight controller sits in the centre with its arrow facing forward: its IMU must be near the centre of mass and pointing the right way.'],
    'dr.gps': ['GPS + compass', 'Position from satellites, and which way is north.', 'The GPS goes on a mast, away from the large ESC and motor currents that disturb the compass.'],
    'dr.battery': ['4S LiPo battery', '14.8 V, 5000 mAh: power for the motors and electronics.', 'The battery straps under the centre of the frame: the centre of mass must be right in the middle of the four motors.'],
    'dr.camera': ['Camera', 'An optical-flow or FPV camera, tilted 20° down.', 'The camera in the nose points down: optical flow needs a view of the ground to measure motion.'],
    'dr.telemetry': ['Telemetry radio', 'Sends MAVLink data to a laptop (QGroundControl) and receives RC commands.', 'The radio sits at the back with its antenna upright, away from power wires, for a clean signal.'],
  },
};

export default en;
