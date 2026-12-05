# Rekaman simulasi nyata (Gazebo + RViz2)

Merekam klip pendek untuk halaman modul (`public/video/`) di WSL2 Ubuntu 24.04 + ROS 2 Jazzy.
Gazebo GUI digambar di layar virtual `:99`, RViz2 di `:98`; ffmpeg menggabungkan keduanya
berdampingan. Server Gazebo tetap di layar WSLg (GPU).

Prasyarat di WSL:
- `~/ros2_ws` berisi paket `rtl_*` (lihat `robotika-tanpa-lab/course/kode/README.md`)
- `~/rekam_ws` berisi `robot_saya` dari contoh solusi Latihan 10 (repo privat), untuk node
  `penghindar` dan `patroli` yang mengemudikan robot
- `pasang_lab.sh --lengkap --alat-rekam` (xvfb, ffmpeg, imagemagick)

```bash
bash m6.sh      # arena + penghindar, 45 s          → ~/rekam/m6_mentah.mp4
bash m9.sh      # gudang + slam_toolbox, 300 s sim   → ~/rekam/m9_mentah.mp4 (+ skor penilai_peta)
bash m10.sh     # misi Nav2 + pengganggu             → ~/rekam/m10_mentah.mp4 (+ hasil wasit)
bash jadi.sh ~/rekam/m9_mentah.mp4 m9-slam 12 "12×"  # klip web 1280 px + poster .webp
```

Klip web: target 20–30 detik dan ≤ 2 MB (kuota hosting Spark ±360 MB/hari). Versi panjang
untuk YouTube adalah berkas `*_mentah.mp4`. Di pelajaran: `<!-- video: nama | keterangan -->`.
