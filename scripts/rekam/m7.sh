# Modul 7, Part G: wall-follower race on `lintasan`, judged by the wasit (Latihan 07 solution).
source $(dirname "$0")/lib.sh
bersihkan; layar; rm -f $OUT/m7_hasil.txt
ros2 launch rtl_robot simulasi.launch.py dunia:=lintasan gui:=false > $OUT/m7_sim.log 2>&1 &
sleep 12
ros2 launch rtl_kendali wasit.launch.py lomba:=dinding berkas_hasil:=$OUT/m7_hasil.txt > $OUT/m7_wasit.log 2>&1 &
gz_gui "-3 -5 7 0 0.75 0.9"
RVIZ_JEJAK=/odom rviz ~/ros2_ws/install/rtl_robot/share/rtl_robot/rviz/rtl_robot.rviz
sleep 20
ikuti "-0.9 -0.7 2.4"
ros2 run robot_saya penyusur_dinding --ros-args -p use_sim_time:=true > $OUT/m7_nav.log 2>&1 &
rekam $OUT/m7_mentah.mp4 ${DUR:-200} "Gazebo" "RViz2 · /scan + jejak /odom" &
REC=$!
while sleep 3; do
  [ -s $OUT/m7_hasil.txt ] && sleep 4 && break
  kill -0 $REC 2>/dev/null || break
done
foto m7_akhir
kill -INT $REC 2>/dev/null; wait $REC
cat $OUT/m7_hasil.txt
gz topic -e -t /stats -n 1 | grep real_time_factor
bersihkan
