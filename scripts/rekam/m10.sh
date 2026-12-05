# Modul 10: Nav2 warehouse mission (5 points + obstacles appearing), the Latihan 10 patrol node.
source $(dirname "$0")/lib.sh
bersihkan; layar
M=~/ros2_ws/install/rtl_navigasi/share/rtl_navigasi/config/misi.yaml
ros2 launch rtl_robot simulasi.launch.py dunia:=gudang gui:=false > $OUT/m10_sim.log 2>&1 &
sleep 12
ros2 launch rtl_navigasi navigasi.launch.py rviz:=false > $OUT/m10_nav2.log 2>&1 &
gz_gui "-4 -7 9 0 0.75 0.9"
rviz ~/ros2_ws/install/rtl_navigasi/share/rtl_navigasi/rviz/navigasi.rviz "46,5.5,0"
sleep 25
ikuti "-2.6 -2.2 2.8"
ros2 launch rtl_navigasi misi.launch.py berkas_hasil:=$OUT/m10_hasil.txt > $OUT/m10_misi.log 2>&1 &
sleep 3
ros2 run robot_saya patroli --ros-args -p use_sim_time:=true --params-file $M > $OUT/m10_patroli.log 2>&1 &
rekam $OUT/m10_mentah.mp4 ${DUR:-240} "Gazebo" "RViz2 · Nav2 (costmap + jalur)" &
REC=$!
while sleep 5; do
  [ -s $OUT/m10_hasil.txt ] && sleep 6 && break
  kill -0 $REC 2>/dev/null || break
done
foto m10_akhir
kill -INT $REC 2>/dev/null; wait $REC
cat $OUT/m10_hasil.txt
gz topic -e -t /stats -n 1 | grep real_time_factor
bersihkan
