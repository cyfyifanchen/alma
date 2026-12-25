#!/usr/bin/env bash
# Use two disposable source trees. No files are created in a real user profile.
set -euo pipefail
: "${ALMA_EVEROS_PYTHON:?Use the EverOS 1.8.0 environment}"
: "${1:?Pass an output directory}"
mkdir -p "$1"
dest="$(cd "$1" && pwd)"
cd "$(dirname "$0")/../../.."
base=395ab873e0a037cddbe57c071395e7cd45655111
tmp=$(mktemp -d)
tmp="$(cd "$tmp" && pwd -P)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{base,now}
if [[ -n "${ALMA_BASELINE:-}" ]]; then
    cp -R "$ALMA_BASELINE"/{electron,shared,package.json,tsconfig.json} "$tmp/base/"
else
    git archive "$base" electron shared package.json tsconfig.json | tar -x -C "$tmp/base"
fi
cp -R electron shared package.json tsconfig.json "$tmp/now/"
for dir in base now; do ln -s "$PWD/node_modules" "$tmp/$dir/node_modules"; done
export TZ=Asia/Shanghai ALMA_EVEROS_BRIDGE="$PWD/integrations/everos/bridge.py"
for VARIANT in baseline rules basic full; do
    export VARIANT RESULT="$dest/$VARIANT.json" ALMA_EVEROS_INDEX=0
    export ALMA_DATA_DIR="$tmp/data-$VARIANT"
    mkdir -p "$ALMA_DATA_DIR/home"
    unset ALMA_EVEROS_OWNER ALMA_GO_DB_READS
    dir=now
    runner=preparePersonalSession
    prompt=checkInPrompt
    if [[ "$VARIANT" == baseline ]]; then dir=base; runner=prepareMainSession; prompt=personalAgent; fi
    if [[ "$VARIANT" == basic || "$VARIANT" == full ]]; then export ALMA_EVEROS_OWNER=synthetic; fi
    if [[ "$VARIANT" == full ]]; then export ALMA_EVEROS_INDEX=1; fi
    file=electron/services/ep01.test.ts
    sed -e "s/REPLACE_RUN/$runner/g;s/REPLACE_PROMPT/$prompt/g" integrations/everos/replay/fixture.ts.in > "$tmp/$dir/$file"
    (cd "$tmp/$dir" && HOME="$ALMA_DATA_DIR/home" node_modules/.bin/vitest run "$file")
done
