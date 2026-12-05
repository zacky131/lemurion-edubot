# Modul 6: rtl_robot in the arena, roaming with the Latihan 07 obstacle avoider.
source $(dirname "$0")/lib.sh
bersihkan; layar
ros2 launch rtl_robot simulasi.launch.py gui:=false > $OUT/m6_sim.log 2>&1 &
sleep 12
gz_gui "-5.5 -4.5 5.2 0 0.62 0.69"
rviz ~/ros2_ws/install/rtl_robot/share/rtl_robot/rviz/rtl_robot.rviz
sleep 20
ikuti "-1.3 -1.0 1.1"
ros2 run robot_saya penghindar --ros-args -p use_sim_time:=true > $OUT/m6_nav.log 2>&1 &
sleep 3
foto m6a
rekam $OUT/m6_mentah.mp4 ${DUR:-45} "Gazebo" "RViz2 · /scan"
foto m6b
gz topic -e -t /stats -n 1 | grep -i real_time_factor
bersihkan
