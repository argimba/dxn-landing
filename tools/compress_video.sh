#!/bin/sh
# Compress a DXN vertical video (1080x1920) for the web:
# keeps the top 4:5 of the frame (burned-in captions sit lower down), drops audio,
# 540px wide, H.264 with fast start, plus a WebP poster.
# Usage: sh tools/compress_video.sh assets/raw/input.mp4 assets/video/name 34 5
#        (seconds to keep, poster time in seconds)
set -e
IN="$1"; OUT="$2"; DUR="${3:-30}"; POSTER_AT="${4:-2}"
VF="crop=1080:1350:0:0,scale=540:676:flags=lanczos,fps=25"
ffmpeg -v error -y -i "$IN" -t "$DUR" -vf "$VF" -an -c:v libx264 -preset veryslow -crf 31 \
  -profile:v high -pix_fmt yuv420p -movflags +faststart "$OUT.mp4"
ffmpeg -v error -y -ss "$POSTER_AT" -i "$IN" -frames:v 1 -vf "crop=1080:1350:0:0,scale=540:676" "$OUT-poster.png"
python3 -c "from PIL import Image; Image.open('$OUT-poster.png').convert('RGB').save('$OUT-poster.webp', 'WEBP', quality=75)"
rm "$OUT-poster.png"
ls -la "$OUT.mp4" "$OUT-poster.webp"
