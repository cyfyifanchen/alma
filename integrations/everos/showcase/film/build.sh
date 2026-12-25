#!/usr/bin/env bash
# Re-render the film separately from the site and its screen recordings.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
: "${1:?Usage: bash build.sh empty-directory [metal|portable] [--proof]}"
mkdir -p "$1"
out="$(cd "$1" && pwd -P)"
if [[ -n "$(ls -A "$out")" ]]; then
    echo 'Choose an empty directory' >&2
    exit 1
fi
mode="${2:-metal}"
mkdir -p "$out/plates"
cd "$here"
case "$mode" in
    metal)
        clang++ -O3 -fobjc-arc -framework Foundation -framework Metal render.mm -o "$out/render"
        "$out/render" plates.metal 1620 1620 0 240 240 4 | \
            ffmpeg -nostdin -v error -f rawvideo -s:v 1620x1620 -pix_fmt rgba -r 30 -i - \
            -threads 4 -q:v 2 -pix_fmt yuvj444p -start_number 0 "$out/plates/%03d.jpg"
        ffmpeg -nostdin -v error -r 30 -i "$out/plates/%03d.jpg" -an \
            -vf "scale=1080:1080:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p" \
            -c:v libx264 -crf 17 -preset slow -threads 5 -movflags +faststart -colorspace bt709 \
            -color_primaries bt709 -color_trc bt709 "$out/ReAlma-Optics.mp4"
        ffmpeg -nostdin -v error -i "$out/plates/031.jpg" -vf scale=1080:1080:flags=lanczos \
            -q:v 2 -frames:v 1 "$out/optics.jpg"
        ffmpeg -nostdin -v error -i "$out/ReAlma-Optics.mp4" -vf scale=848:848:flags=lanczos \
            -c:v libx264 -crf 23 -preset slow -pix_fmt yuv420p -movflags +faststart -an "$out/optics.mp4"
        ;;
    portable)
        # Reduced resolution. The same object, already rendered for the page.
        ffmpeg -nostdin -v error -i ../art/optics.mp4 -q:v 2 -pix_fmt yuvj444p \
            -start_number 0 "$out/plates/%03d.jpg"
        ;;
    *)
        echo 'Choose metal or portable.' >&2
        exit 1
        ;;
esac
test -s "$out/plates/239.jpg"
python3 faces.py "$out/faces"
for language in en zh; do
    for format in 16x9 9x16; do
        node compose.mjs "$language" "$format" "$out/plates" "$out/faces" "$out" "${3:-}"
    done
done
