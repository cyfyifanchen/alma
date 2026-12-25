#!/usr/bin/env bash
# Build a standalone public sample. No chat database or profile is required.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here/../../.."
: "${1:?Choose an empty output directory}"
mkdir -p "$1"
out="$(cd "$1" && pwd -P)"
if [[ -n "$(ls -A "$out")" ]]; then
    echo "Expected an empty output directory" >&2
    exit 1
fi
python3 "$here/render.py" "$out"
touch "$out/.nojekyll"
cd desktop-native
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
GOOS=js GOARCH=wasm go build -buildvcs=false -trimpath \
    -tags mygo_noinspector,everos_demo \
    -ldflags "-s -w -X github.com/egoist/mygo.production=1" \
    -o "$tmp/demo.wasm" ./cmd/checkin-demo
gzip -nc -9 "$tmp/demo.wasm" > "$out/try/demo.wasm.gz"
goroot="$(go env GOROOT)"
cp "$goroot/lib/wasm/wasm_exec.js" "$out/try/"
{
    for license in "$here"/type/*-OFL.txt ../LICENSE third_party/mygo/LICENSE "$goroot/LICENSE" "$here/lucide-license.txt"; do
        cat "$license"
        printf '\n\n'
    done
    GOOS=js GOARCH=wasm go list -deps -tags mygo_noinspector,everos_demo \
        -f '{{with .Module}}{{.Path}} {{.Dir}}{{end}}' ./cmd/checkin-demo | \
        LC_ALL=C sort -u | while read -r mod dir; do
            case "$mod" in
                ""|github.com/egoist/mygo|github.com/yetone/alma/desktop-native) continue ;;
            esac
            printf '%s\n' "$mod"
            if [[ -f "$dir/LICENSE" ]]; then
                cat "$dir/LICENSE"
            else
                cat "$dir/LICENSE.txt"
            fi
            printf '\n\n'
        done
} > "$out/licenses.txt"
