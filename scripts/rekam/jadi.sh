# Final web video: $1 raw, $2 out name, $3 speed-up, $4 badge text. → ~/rekam/web/<name>.mp4 + .webp poster
mkdir -p ~/rekam/web; o=~/rekam/web/$2
F=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
ffmpeg -y -loglevel error -i $1 -an -vf "setpts=PTS/$3,fps=24,scale=1280:-2:flags=lanczos,drawtext=fontfile=$F:text='$4':x=w-tw-14:y=12:fontsize=18:fontcolor=white:box=1:boxcolor=0x0f6e69@0.9:boxborderw=7" \
  -c:v libx264 -preset slow -crf ${CRF:-30} -profile:v high -pix_fmt yuv420p -movflags +faststart $o.mp4
d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $o.mp4)
ffmpeg -y -loglevel error -ss $(echo "$d*0.75" | bc) -i $o.mp4 -frames:v 1 -vf scale=1280:-2 -c:v libwebp -quality 70 $o.webp
ls -la $o.mp4 $o.webp | awk '{print $5, $9}'; echo "durasi $d s"
