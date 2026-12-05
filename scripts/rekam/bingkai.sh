# frames from a video: $1 video, then seconds… → ~/rekam/<name>_<s>.png ; prints duration/size
v=$1; shift; n=$(basename $v .mp4)
for s in "$@"; do ffmpeg -y -loglevel error -ss $s -i $v -frames:v 1 ~/rekam/${n}_$s.png; done
ffprobe -v error -show_entries format=duration:stream=width,height -of csv=p=0 $v
