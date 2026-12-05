# Recording toolkit: Gazebo GUI on :99, RViz on :98, ffmpeg grabs both side by side.
ALAT=$(dirname "${BASH_SOURCE[0]}")
OUT=~/rekam; mkdir -p $OUT
export RCUTILS_LOGGING_BUFFERED_STREAM=0 PYTHONUNBUFFERED=1
W=${W:-800}; H=${H:-720}
# Sim server: WSLg display + GPU. Recording windows: virtual screens, software GL.
VIRT='LIBGL_ALWAYS_SOFTWARE=1 QT_QPA_PLATFORM=xcb WAYLAND_DISPLAY='
source /opt/ros/jazzy/setup.bash; source ~/ros2_ws/install/setup.bash; source ~/rekam_ws/install/setup.bash

bersihkan() {
  pkill -f "gz sim" ; pkill -f rviz2 ; pkill -f "ros2 launch" ; pkill -f "ros2 run"; pkill -f ffmpeg
  pkill -f "/opt/ros/jazzy/lib/" ; pkill -f "rekam_ws/install"; pkill -f "ros2_ws/install"; pkill -f Xvfb
  sleep 2
}
layar() {
  Xvfb :99 -screen 0 ${W}x${H}x24 -nolisten tcp >/dev/null 2>&1 &
  Xvfb :98 -screen 0 ${W}x${H}x24 -nolisten tcp >/dev/null 2>&1 &
  sleep 1
}
gz_gui() {  # $1 camera pose "x y z r p y"
  sed -e "s/@W@/$W/; s/@H@/$H/; s/@POSE@/$1/" $ALAT/gz.config > $OUT/gz.config
  env $VIRT DISPLAY=:99 gz sim -g --gui-config $OUT/gz.config > $OUT/gzgui.log 2>&1 &
}
rviz() {  # $1 rviz config, $2 optional top-down view "scale,x,y"
  python3 $ALAT/rviz_layar.py "$1" $OUT/layar.rviz $W $H $2
  env $VIRT DISPLAY=:98 rviz2 -d $OUT/layar.rviz --ros-args -p use_sim_time:=true > $OUT/rviz.log 2>&1 &
}
ikuti() {  # Gazebo camera follows the robot; $1 offset "x y z" (world frame), $2 gain
  read ox oy oz <<< "${1:--1.6 -1.2 1.3}"
  # sent a few times: a heavy world may still be loading in the GUI
  for i in 1 2 3 4 5 6; do
    gz topic -t /gui/track -m gz.msgs.CameraTrack -p "track_mode: FOLLOW_LOOK_AT, follow_target {name: \"rtl_robot\"}, track_target {name: \"rtl_robot\"}, follow_offset {x: $ox, y: $oy, z: $oz}, follow_pgain: ${2:-0.08}, track_pgain: 0.2"
    sleep 2
  done
}
# Crop window chrome (Gazebo title bar; RViz menu, toolbar, status bar), label each half.
FONT=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
label() { echo "drawtext=fontfile=$FONT:text='$1':x=14:y=12:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=7"; }
rekam() {  # $1 output, $2 seconds, $3 left label, $4 right label
  local GH=$((H-48))
  # right screen crop: RViz chrome by default; KANAN="x y w h" for a bare window (image viewer)
  read rx ry rw rh <<< "${KANAN:-16 62 $((W-32)) $((H-92))}"
  ffmpeg -y -loglevel error \
    -f x11grab -draw_mouse 0 -framerate 12 -video_size ${W}x${GH} -i :99+0,48 \
    -f x11grab -draw_mouse 0 -framerate 12 -video_size ${rw}x${rh} -i :98+$rx,$ry \
    -filter_complex "[0]$(label "${3:-Gazebo}")[a];[1]scale=${W}:${GH},$(label "${4:-RViz2}")[b];[a][b]hstack" \
    -t $2 -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p $1
}
lihat() {  # $1 image topic → full-window viewer on :98
  env $VIRT DISPLAY=:98 python3 $ALAT/lihat_gambar.py $1 $W $((H-48)) > $OUT/lihat.log 2>&1 &
}
foto() { DISPLAY=:99 import -window root $OUT/$1_gz.png; DISPLAY=:98 import -window root $OUT/$1_rviz.png; }
