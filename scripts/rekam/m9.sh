# Modul 9: SLAM in the warehouse. Strategy A of Part F: the avoider from (0, 0), 300 s of sim time.
source $(dirname "$0")/lib.sh
bersihkan; layar
ros2 launch rtl_robot simulasi.launch.py dunia:=gudang gui:=false > $OUT/m9_sim.log 2>&1 &
sleep 12
ros2 launch rtl_peta slam.launch.py rviz:=false > $OUT/m9_slam.log 2>&1 &
gz_gui "-4 -7 9 0 0.75 0.9"
rviz ~/ros2_ws/install/rtl_peta/share/rtl_peta/rviz/slam.rviz "46,5.5,0"
sleep 20
ikuti "-2.0 -1.6 2.0"
ros2 run rtl_peta penilai_peta --ros-args -p use_sim_time:=true -p dunia:=gudang > $OUT/m9_nilai.log 2>&1 &
ros2 run robot_saya penghindar --ros-args -p use_sim_time:=true > $OUT/m9_nav.log 2>&1 &
sleep 2
rekam $OUT/m9_mentah.mp4 ${DUR:-330} "Gazebo" "RViz2 · /map dari slam_toolbox" &
REC=$!
# stop at 300 s of SIM time (the lesson's measurement), whatever the real-time factor
mulai=$(ros2 topic echo --once /clock | awk '/sec:/{print $2; exit}')
while sleep 5; do
  t=$(ros2 topic echo --once /clock | awk '/sec:/{print $2; exit}')
  [ $((t - mulai)) -ge ${SIMDUR:-300} ] && break
  kill -0 $REC 2>/dev/null || break
done
foto m9_akhir
kill -INT $REC; wait $REC
grep "cakupan" $OUT/m9_nilai.log | tail -1
gz topic -e -t /stats -n 1 | grep real_time_factor
bersihkan
