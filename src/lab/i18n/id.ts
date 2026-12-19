/** Teks Lab Robotika 3D (Bahasa Indonesia). en.ts harus punya kunci yang sama (dicek oleh TypeScript). */
const id = {
  title: 'Lab Robotika 3D',
  lead: 'Bongkar, rakit, dan kendarai lima robot di browser. Semua model dibuat dari bentuk dasar, jadi tetap ringan di laptop biasa.',
  back: 'Lemurion Edubot',
  machinesLabel: 'Pilih robot',
  modesLabel: 'Mode',
  sound: 'Suara',
  soundOn: 'Suara: nyala',
  soundOff: 'Suara: mati',
  theme: 'Ganti tema terang/gelap',
  loading: 'Menyiapkan bengkel 3D…',
  noWebgl: 'Browser-mu tidak bisa menampilkan 3D (WebGL mati atau tidak didukung). Coba Chrome/Firefox terbaru, atau nyalakan akselerasi grafis.',
  partCount: (n: number) => `${n} komponen`,

  hud: {
    view: 'Sudut pandang', iso: '3/4', front: 'Depan', side: 'Samping', top: 'Atas',
    autoRotate: 'Putar otomatis', explode: 'Urai', labels: 'Label', reset: 'Ulang',
    hint: 'Seret untuk memutar · gulir/cubit untuk zoom · klik komponen untuk detail',
  },
  inspector: { zoom: 'Perbesar', openParts: 'Buka di Komponen', close: 'Tutup', topic: 'Topik ROS 2', spec: 'Spesifikasi' },

  machines: {
    'rtl-rover': { name: 'RTL Rover', long: 'RTL Rover "Sarang Lebah"', desc: 'Robot kursus ini: diferensial, ROS 2, LiDAR LD06. Ukurannya sama dengan desain perangkat kerasnya.' },
    'rover-arm': { name: 'Rover + Lengan', long: 'Rover 4WD + Lengan 4-DOF', desc: 'Kit klasik sekolah: motor TT, L298N, Arduino Nano, servo MG996R/SG90.' },
    'industrial-arm': { name: 'Lengan Industri', long: 'Lengan Industri 6 Sumbu', desc: 'Lengan 6 sendi kelas pabrik, dengan potongan gearbox strain-wave.' },
    'robot-dog': { name: 'Robot Anjing', long: 'Robot Anjing Berkaki Empat', desc: 'Kaki 3 sendi dengan aktuator QDD; kaki dihitung dengan inverse kinematics.' },
    'px4-drone': { name: 'Drone PX4', long: 'Quadcopter PX4 (rangka X 450)', desc: 'Drone yang dipakai Modul 11: PX4, GPS, ESC 4-in-1, baling-baling CW/CCW.' },
  },

  modes: {
    explore: 'Jelajah', assemble: 'Rakit', wire: 'Kabel', code: 'Kode', sensors: 'Sensor', schematics: 'Skema',
    calculators: 'Kalkulator', parts: 'Komponen', find: 'Cari Part', quiz: 'Kuis', compare: 'Bandingkan',
  },

  cat: { frame: 'Rangka', drive: 'Penggerak', power: 'Daya', brain: 'Otak', sense: 'Sensor', actuator: 'Aktuator', link: 'Link' },

  explore: {
    drive: 'Kemudi', driveHint: 'Klik layar 3D lalu pakai W A S D / panah, atau tahan tombol di bawah.',
    fwd: 'Maju', back: 'Mundur', left: 'Belok kiri', right: 'Belok kanan', stop: 'Berhenti', recenter: 'Ke tengah',
    topics: 'Tampilkan topik ROS 2', joints: 'Sendi', body: 'Badan', flight: 'Terbang', crash: 'Tabrakan! Robot berhenti.',
    nearest: 'jarak terdekat', range: 'jarak sonar', alt: 'ketinggian', cmd: 'Perintah yang sama dari terminal:',
    walkNote: 'Saat berjalan, kaki yang menapak diam di lantai: badan yang bergerak maju.',
    hoverNote: 'Gas 50 % menahan ketinggian; di atasnya naik, di bawahnya turun.',
  },

  controls: {
    base: 'Base (putar)', shoulder: 'Bahu', elbow: 'Siku', wrist: 'Pergelangan', grip: 'Capit',
    j1: 'J1 pinggang', j2: 'J2 lengan bawah', j3: 'J3 siku', j4: 'J4 putar lengan', j5: 'J5 pergelangan', j6: 'J6 flens',
    gait: 'Gerakan', pitch: 'Angguk (pitch)', roll: 'Miring (roll)', yaw: 'Putar (yaw)', throttle: 'Gas (throttle)',
    pose: 'Pose', flightPresets: 'Perintah cepat',
  },
  options: {
    home: 'Awal', reach: 'Menjangkau', pointUp: 'Tunjuk atas', fold: 'Lipat', pick: 'Ambil',
    stand: 'Berdiri', sit: 'Duduk', walk: 'Trot',
    takeoff: 'Lepas landas', hover: 'Melayang', land: 'Mendarat', disarm: 'Matikan',
  },

  assemble: {
    start: 'Mulai merakit', back: '← Kembali', next: 'Lanjut →', auto: '▶ Rakit otomatis', pause: '❚❚ Jeda',
    finished: 'Lihat robot jadi', step: (i: number, n: number) => `Langkah ${i} dari ${n}`,
    intro: 'Meja kerja kosong. Tekan "Lanjut" untuk memasang komponen pertama, atau "Rakit otomatis".',
    done: 'Selesai! Semua komponen terpasang.', checklist: 'Urutan perakitan',
  },

  /** [nama, ringkasan, kenapa dipasang di situ (langkah rakit)] */
  parts: {
    'rtl.deck1': ['Dek bawah', 'Pelat heksagonal dengan lubang sarang lebah: ringan tapi kaku.', 'Dek bawah adalah fondasi: motor, roda bebas, baterai, dan papan kendali menempel di sini, serendah mungkin agar titik berat rendah.'],
    'rtl.motors': ['Motor penggerak + encoder', 'Dua motor DC bergearbox dengan encoder hall untuk menghitung putaran roda.', 'Motor dijepit di bawah dek, sejajar sumbu roda. Encoder di ujung motor memberi data /odom: berapa jauh tiap roda berputar.'],
    'rtl.wheels': ['Roda kiri & kanan', 'Dua roda Ø65 mm berjarak 214 mm: penggerak diferensial.', 'Roda dipasang langsung ke poros D motor. Jarak antar roda (track) menentukan seberapa cepat robot berbelok untuk kecepatan roda tertentu.'],
    'rtl.casters': ['Roda bebas (ball caster)', 'Dua bola baja di depan dan belakang menjaga robot tetap datar.', 'Dengan dua roda penggerak di tengah, robot butuh titik tumpu ketiga dan keempat. Bola baja bisa menggelinding ke segala arah, jadi tidak melawan saat berbelok.'],
    'rtl.battery': ['Baterai 3S 18650', 'Tiga sel Li-ion seri (11,1 V) dengan BMS pengaman.', 'Baterai adalah benda terberat: diletakkan di dek bawah bagian belakang agar titik berat rendah dan seimbang dengan papan di depan.'],
    'rtl.switch': ['Saklar daya', 'Memutus aliran baterai ke seluruh robot.', 'Saklar dipasang di tepi belakang agar mudah dijangkau tanpa membongkar dek, dan langsung setelah baterai di jalur daya.'],
    'rtl.nano': ['Arduino Nano (papan kendali)', 'Mikrokontroler yang membaca encoder dan IMU, lalu menggerakkan motor sesuai perintah ROS 2.', 'Papan kendali di depan dek bawah: dekat motor dan driver agar kabel pendek. Laptop atau Raspberry Pi bicara dengannya lewat USB.'],
    'rtl.driver': ['Driver motor TB6612FNG', 'Penguat arus dua kanal: sinyal kecil Arduino jadi arus besar untuk motor.', 'Driver di sebelah Nano: sinyal PWM pendek, dan kabel motor tebal langsung ke kedua motor. Inilah yang akhirnya menjalankan /cmd_vel.'],
    'rtl.imu': ['IMU MPU6050', 'Giroskop + akselerometer 3 sumbu: mengukur putaran dan kemiringan.', 'IMU dipasang rata dan dekat pusat robot agar mengukur putaran badan, bukan getaran ujung. Datanya jadi /imu dan membantu odometri saat berbelok.'],
    'rtl.pillars': ['Tiang penyangga', 'Tiga tiang heksagonal 118 mm menahan dek tengah dan atas.', 'Tiang di sudut 60°, 180°, dan 300°: bagian depan tetap kosong untuk kamera dan sonar.'],
    'rtl.deck2': ['Dek tengah', 'Dek kedua dengan rak kamera di ujung depan.', 'Dek tengah menutup elektronik di bawahnya dan menjadi tempat kamera dan sonar, cukup tinggi untuk melihat rintangan.'],
    'rtl.sonar': ['Sensor ultrasonik HC-SR04', 'Dua sonar depan-belakang: mengukur jarak dengan pantulan suara 40 kHz.', 'Sonar di bawah ujung dek tengah, depan dan belakang: menangkap benda rendah atau kaca yang kadang lolos dari LiDAR.'],
    'rtl.camera': ['Kamera', 'Webcam USB yang menunduk 10° untuk melihat lantai di depan.', 'Kamera di ujung depan dek tengah dengan lensa di depan tepi dek, supaya dek tidak masuk ke gambar /image.'],
    'rtl.deck3': ['Dek atas', 'Dek polos khusus untuk LiDAR.', 'Dek atas hanya membawa LiDAR: tidak ada benda lain yang lebih tinggi dari bidang pindai, jadi pandangan 360° tidak terhalang.'],
    'rtl.lidar': ['LiDAR LD06', 'Pemindai laser 360° yang mengukur jarak ke segala arah, 10 kali per detik.', 'LiDAR dipasang paling atas di tengah robot agar bisa melihat ke segala arah. Datanya, /scan, dipakai untuk SLAM (Modul 9) dan Nav2 (Modul 10).'],

    'ra.chassis': ['Sasis akrilik', 'Dua pelat akrilik bertingkat dengan tiang kuningan.', 'Sasis dipasang pertama karena semua komponen lain menempel padanya.'],
    'ra.motors': ['4 motor TT', 'Motor DC kuning bergearbox plastik 1:48: murah dan mudah ditemukan.', 'Empat motor di bawah pelat bawah, satu di tiap sudut, poros keluar ke samping.'],
    'ra.wheels': ['4 roda', 'Roda karet Ø66 mm yang pas ke poros motor TT.', 'Roda didorong ke poros motor. Empat roda (4WD) memberi traksi kuat; untuk berbelok, roda kiri dan kanan diputar berbeda (skid steer).'],
    'ra.battery': ['Baterai 2S 18650', 'Dua sel Li-ion seri: 7,4 V untuk motor dan servo.', 'Baterai di antara dua pelat, di bagian belakang, mengimbangi lengan yang berat di depan.'],
    'ra.switch': ['Saklar daya', 'Memutus baterai dari semua beban.', 'Di pelat atas, mudah dijangkau. Selalu matikan sebelum mengubah kabel.'],
    'ra.l298n': ['Driver motor L298N', 'H-bridge dua kanal untuk mengatur arah dan kecepatan motor.', 'L298N di depan pelat bawah, dekat motor. Heatsink-nya perlu udara: chip ini membuang sekitar 2 V sebagai panas.'],
    'ra.nano': ['Arduino Nano', 'Otak robot: membaca sensor, menggerakkan motor dan lima servo.', 'Nano di pelat atas, mudah dicolok kabel USB untuk upload program.'],
    'ra.imu': ['IMU MPU-6050', 'Mengukur kemiringan dan putaran sasis lewat I²C.', 'IMU di pelat atas, rata dan dekat tengah, terhubung ke pin SDA/SCL (A4/A5) Nano.'],
    'ra.sonar': ['Sensor ultrasonik HC-SR04', 'Mengukur jarak ke benda di depan: 2–400 cm.', 'Sonar menghadap depan di ujung sasis: robot bisa berhenti sebelum menabrak.'],
    'ra.servo-base': ['Servo base + meja putar', 'MG996R memutar seluruh lengan ke kiri-kanan.', 'Servo base tertanam di pelat atas dengan meja putar di atasnya: seluruh lengan berdiri di sini.'],
    'ra.servo-shoulder': ['Servo bahu', 'MG996R yang mengangkat lengan atas: sendi yang menanggung beban terbesar.', 'Servo bahu ikut berputar di atas meja putar. Ia menanggung momen terbesar (beban × panjang lengan), jadi dipakai servo bertorsi besar.'],
    'ra.link-upper': ['Lengan atas', 'Braket aluminium 105 mm dari bahu ke siku.', 'Braket dipasang ke horn servo bahu. Makin panjang lengan, makin jauh jangkauan, tapi torsi bahu yang dibutuhkan makin besar.'],
    'ra.servo-elbow': ['Servo siku', 'MG996R di ujung lengan atas.', 'Servo siku ada di ujung lengan atas, jadi beratnya ikut ditanggung servo bahu.'],
    'ra.link-fore': ['Lengan bawah', 'Braket aluminium 90 mm dari siku ke pergelangan.', 'Lengan bawah lebih pendek dan ringan agar servo bahu dan siku tidak bekerja terlalu berat.'],
    'ra.servo-wrist': ['Servo pergelangan', 'SG90/MG90S kecil: mengatur sudut capit.', 'Di ujung lengan dipakai servo kecil: setiap gram di sini dikalikan panjang seluruh lengan.'],
    'ra.gripper': ['Capit', 'Capit paralel yang membuka 0–30 mm.', 'Capit dipasang terakhir di pergelangan: ini end-effector, bagian yang menyentuh benda.'],
    'ra.wiring': ['Kabel', 'Jumper Dupont untuk sinyal, kabel silikon tebal untuk motor dan daya.', 'Kabel dirapikan terakhir: merah untuk daya, hitam untuk GND, warna lain untuk sinyal. Kabel rapi berarti mudah dicek saat ada masalah.'],

    'ia.pedestal': ['Pedestal', 'Kaki baja yang dibaut ke lantai.', 'Lengan industri bergerak cepat dengan beban berat: pedestal harus dibaut kuat agar robot tidak bergoyang atau terguling.'],
    'ia.waist': ['Pinggang J1', 'Sendi putar utama: memutar seluruh lengan di sumbu vertikal.', 'J1 di atas pedestal memutar semua yang ada di atasnya, jadi motornya ikut menanggung inersia seluruh lengan.'],
    'ia.gearbox': ['Gearbox strain-wave', 'Peredam putaran 100:1 tanpa celah (backlash): dipakai di hampir semua lengan presisi.', 'Gearbox di sendi bahu. Lihat potongannya: elips kuning (wave generator) berputar 100 kali untuk setiap satu putaran lengan. Motor kecil berputar cepat, lengan bergerak pelan dan kuat.'],
    'ia.lowerarm': ['Lengan bawah J2', 'Link panjang dari bahu ke siku: menentukan jangkauan.', 'J2 mengangkat seluruh lengan. Bentuknya kotak berongga agar kaku tapi ringan.'],
    'ia.elbow': ['Siku J3', 'Sendi siku dengan motor di belakang sebagai penyeimbang.', 'Motor J3 diletakkan di belakang siku: beratnya mengimbangi lengan depan sehingga motor bahu bekerja lebih ringan.'],
    'ia.forearm': ['Lengan depan J4', 'Lengan depan yang bisa berputar (roll), berongga untuk kabel.', 'J4 memutar lengan depan pada sumbunya sendiri, langkah pertama untuk mengatur orientasi alat.'],
    'ia.wrist': ['Pergelangan J5/J6', 'Pergelangan sferis: sumbu J4, J5, J6 berpotongan di satu titik.', 'Karena ketiga sumbu bertemu di satu titik, posisi dan orientasi alat bisa dihitung terpisah: inverse kinematics jadi jauh lebih mudah.'],
    'ia.flange': ['Flens + capit', 'Flens standar ISO 9409 untuk memasang alat; di sini capit pneumatik.', 'Flens standar membuat alat bisa ditukar: capit, las, obeng, kamera.'],
    'ia.cables': ['Kabel lengan (dress pack)', 'Kabel daya, encoder, dan selang udara yang ikut bergerak.', 'Kabel dipasang terakhir dan diberi kelonggaran di setiap sendi agar tidak tertarik saat lengan bergerak penuh.'],

    'dog.body': ['Badan', 'Rangka utama tempat semua komponen dan kaki menempel.', 'Badan adalah dasar: kaki, baterai, komputer, dan sensor semua dibaut ke sini.'],
    'dog.battery': ['Baterai', 'Paket Li-ion 24 V di perut, bisa ditukar cepat.', 'Baterai di bawah perut menurunkan titik berat: robot lebih stabil saat berjalan dan lebih sulit terguling.'],
    'dog.compute': ['Komputer onboard', 'Komputer GPU tertanam untuk kontrol gerak dan persepsi, dengan sirip pendingin.', 'Komputer di punggung, dengan sirip menghadap udara: kontrol kaki berjalan ratusan kali per detik dan menghasilkan panas.'],
    'dog.imu': ['IMU', 'Mengukur orientasi badan ribuan kali per detik.', 'IMU dekat pusat massa: pengontrol keseimbangan membutuhkan orientasi badan yang akurat dan cepat.'],
    'dog.depthcam': ['Kamera depth stereo', 'Dua kamera melihat kedalaman seperti mata manusia.', 'Kamera di moncong melihat lantai dan tangga di depan, untuk memilih tempat kaki berpijak.'],
    'dog.lidar': ['LiDAR 3D', 'Pemindai laser 3D untuk peta dan navigasi.', 'LiDAR di punggung depan, di atas badan, agar pandangannya tidak terhalang kaki.'],
    'dog.hip-abad': ['Motor pinggul ab/ad', 'Empat aktuator yang menggerakkan kaki ke luar-dalam (roll).', 'Motor ab/ad menempel di sudut badan: mengayunkan kaki ke samping untuk menjaga keseimbangan.'],
    'dog.hip-pitch': ['Motor pinggul pitch', 'Empat aktuator yang mengayun paha ke depan-belakang.', 'Motor pitch di luar motor ab/ad. Aktuator QDD (gear rendah) bisa merasakan benturan dan cukup cepat untuk berlari.'],
    'dog.thighs': ['Paha', 'Paha dengan motor lutut di pinggul dan batang penghubung ke lutut.', 'Motor lutut diletakkan di pinggul, bukan di lutut: kaki jadi ringan dan bisa diayun cepat.'],
    'dog.shins': ['Tulang kering', 'Tulang kering serat karbon: ringan dan kaku.', 'Makin ringan ujung kaki, makin sedikit energi untuk mengayunnya di setiap langkah.'],
    'dog.feet': ['Telapak kaki', 'Bola karet di ujung kaki untuk cengkeraman.', 'Bola karet menapak dengan baik dari sudut mana pun. Pengontrol memperkirakan kapan kaki menyentuh lantai dari arus motor.'],

    'dr.frame': ['Rangka X', 'Rangka serat karbon 450 mm dengan empat lengan.', 'Rangka pertama: pelat tengah membawa elektronik, empat lengan membawa motor di ujungnya.'],
    'dr.gear': ['Kaki pendarat', 'Penyangga saat mendarat, melindungi baterai dan kamera.', 'Kaki pendarat dibaut ke pelat bawah agar drone berdiri cukup tinggi di atas tanah.'],
    'dr.motors': ['Motor brushless', 'Empat motor outrunner 920 KV.', 'Motor di ujung lengan. 920 KV berarti sekitar 920 rpm per volt tanpa beban.'],
    'dr.props': ['Baling-baling', 'Dua berputar searah jarum jam, dua berlawanan: torsinya saling meniadakan.', 'Arah putar mengikuti PX4: motor 1 dan 2 berlawanan jarum jam, 3 dan 4 searah. Drone berputar (yaw) dengan mempercepat satu pasang dan memperlambat pasangan lainnya.'],
    'dr.esc': ['ESC 4-in-1', 'Empat pengendali kecepatan motor dalam satu papan.', 'ESC di antara pelat, dekat pusat, dengan kabel pendek ke keempat motor.'],
    'dr.fc': ['Flight controller PX4', 'Otak penerbangan: IMU, barometer, dan PX4 yang menstabilkan drone ratusan kali per detik.', 'Flight controller di tengah dengan panah menghadap depan: IMU-nya harus dekat pusat massa dan arahnya benar.'],
    'dr.gps': ['GPS + kompas', 'Posisi dari satelit dan arah utara.', 'GPS dipasang di tiang, jauh dari arus besar ESC dan motor yang mengganggu kompas.'],
    'dr.battery': ['Baterai LiPo 4S', '14,8 V, 5000 mAh: sumber daya motor dan elektronik.', 'Baterai diikat di bawah pusat rangka: titik berat harus tepat di tengah keempat motor.'],
    'dr.camera': ['Kamera', 'Kamera optical flow atau FPV, menunduk 20°.', 'Kamera di moncong menunduk: optical flow butuh pandangan ke tanah untuk mengukur gerakan.'],
    'dr.telemetry': ['Radio telemetri', 'Mengirim data MAVLink ke laptop (QGroundControl) dan menerima perintah RC.', 'Radio di belakang dengan antena tegak, jauh dari kabel daya, agar sinyal jernih.'],
  } as Record<string, [string, string, string]>,
};

export default id;
export type LabStrings = typeof id;
