#!/usr/bin/env bash
# Build the launch film, loop, subtitles and poster without a display or GPU.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
: "${1:?Usage: bash build.sh empty-directory [--proof]}"
mkdir -p "$1"
out="$(cd "$1" && pwd -P)"
if [[ -n "$(ls -A "$out")" ]]; then
    echo 'Choose an empty directory' >&2
    exit 1
fi
cd "$here"
bash rail.sh "$out"
test -s "$out/frames/239.jpg"
python3 faces.py "$out/faces"
for language in zh en; do
    for format in 16x9 9x16; do
        node compose.mjs "$language" "$format" "$out/frames" "$out/faces" "$out" "${2:-}"
    done
done
