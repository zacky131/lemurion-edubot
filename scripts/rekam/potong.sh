# $1 in, $2 out, $3 seconds to keep from the start (stream copy, re-encode-free)
ffmpeg -y -loglevel error -i $1 -t $3 -c:v libx264 -preset veryfast -crf 18 -pix_fmt yuv420p $2
