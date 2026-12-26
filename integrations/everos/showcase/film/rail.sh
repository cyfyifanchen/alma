#!/usr/bin/env bash
# Render an eight-second loop and its static, reduced-motion alternative.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=${1:?provide an output directory}
mkdir -p "$work/frames"
node "$here/rail.mjs" "$work/frames"
for width in 1280 1920; do
    file="$work/ReAlma-Seaside.mp4"
    quality=16
    if [[ "$width" = 1280 ]]; then
        file="$work/rail.mp4"
        quality=19
    fi
    ffmpeg -nostdin -loglevel error -y -framerate 30 -i "$work/frames/%03d.jpg" \
        -frames:v 240 -c:v libx264 -pix_fmt yuv420p -threads 4 -preset fast -crf "$quality" \
        -vf "scale=${width}:-2:flags=lanczos:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p" \
        -colorspace bt709 -color_trc bt709 -color_primaries bt709 -movflags +faststart -an "$file"
done
ffmpeg -nostdin -loglevel error -y -i "$work/frames/122.jpg" -vf scale=1600:900:flags=lanczos \
    -q:v 2 -frames:v 1 "$work/rail.jpg"
