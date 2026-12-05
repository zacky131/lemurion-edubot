# Modul 8, Part D: follow the moving red ball (Latihan 08 solution), scored by penggerak_bola.
source $(dirname "$0")/lib.sh
bersihkan; layar
ros2 launch rtl_robot simulasi.launch.py gui:=false > $OUT/m8_sim.log 2>&1 &
sleep 12
gz_gui "-5.5 -4.5 5.2 0 0.62 0.69"
lihat /visi/anotasi
sleep 18
ikuti "-1.6 -1.2 1.4"
ros2 launch rtl_visi bola_bergerak.launch.py > $OUT/m8_bola.log 2>&1 &
sleep 3
ros2 run robot_saya pengikut_bola --ros-args -p use_sim_time:=true > $OUT/m8_nav.log 2>&1 &
KANAN="0 0 $W $((H-48))" rekam $OUT/m8_mentah.mp4 ${DUR:-150} "Gazebo" "Kamera robot · /visi/anotasi" &
REC=$!
while sleep 3; do
  grep -q "HASIL" $OUT/m8_bola.log && sleep 2 && break
  kill -0 $REC 2>/dev/null || break
done
foto m8_akhir
kill -INT $REC 2>/dev/null; wait $REC
grep -E "HASIL" $OUT/m8_bola.log | tail -1
gz topic -e -t /stats -n 1 | grep real_time_factor
bersihkan
