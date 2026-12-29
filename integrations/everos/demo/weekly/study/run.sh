#!/usr/bin/env bash
# Run in a disposable checkout of the pinned fork. No account, no outbound calls.
set -euo pipefail
: "${ALMA_EVEROS_PYTHON:?Set ALMA_EVEROS_PYTHON to a Python environment with EverOS 1.8.0}"
: "${1:?Pass a new output directory}"
test ! -e "$1" || { echo 'Choose a new output directory.' >&2; exit 2; }
kit="$(cd "$(dirname "$0")" && pwd -P)"
template=integrations/everos/replay/fixture.ts.in
test -f "$template"
mkdir -p "$1"
dest="$(cd "$1" && pwd -P)"
tmp="$(mktemp -d)"
tmp="$(cd "$tmp" && pwd -P)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{base,now}
git archive 395ab873e0a037cddbe57c071395e7cd45655111 electron shared package.json tsconfig.json | tar -x -C "$tmp/base"
git archive 78730eba863b0dc9cc7231c01caffefe6a46ab0a electron shared package.json tsconfig.json integrations/everos | tar -x -C "$tmp/now"
for dir in base now; do ln -s "$PWD/node_modules" "$tmp/$dir/node_modules"; done
export TZ=Asia/Shanghai ALMA_EVEROS_BRIDGE="$tmp/now/integrations/everos/bridge.py"
table="$kit"
if [[ "${2:-}" = "second" ]];then table="$kit/second";fi
export CASEFILE="$table/case.json" ALMA_REPLAY_LANGUAGE=zh
export HF_HUB_OFFLINE=1 HF_HUB_DISABLE_TELEMETRY=1 DO_NOT_TRACK=1
sed -e '/^const story = zh/,/^      };/d' -e '/^        say(.preference./,$d' -e 's/replays the same growth review across three main conversations/reviews the same report under different retained decisions/' "$tmp/now/$template" > "$tmp/full.in"
cat "$kit/fixture-end.ts.in" >> "$tmp/full.in"
for VARIANT in baseline rules basic full; do
    export VARIANT RESULT="$dest/$VARIANT.json" ALMA_EVEROS_INDEX=0
    export ALMA_DATA_DIR="$tmp/data-$VARIANT"
    export ALMA_USER_DATA_DIR="$ALMA_DATA_DIR"
    mkdir -p "$ALMA_DATA_DIR/home"
    unset ALMA_EVEROS_OWNER ALMA_GO_DB_READS
    dir=now
    runner=preparePersonalSession
    prompt=checkInPrompt
    if [[ "$VARIANT" == baseline ]]; then dir=base; runner=prepareMainSession; prompt=personalAgent; fi
    if [[ "$VARIANT" == basic || "$VARIANT" == full ]]; then export ALMA_EVEROS_OWNER=synthetic; fi
    if [[ "$VARIANT" == full ]]; then export ALMA_EVEROS_INDEX=1; fi
    file=electron/services/report-replay.test.ts
    sed -e "s/REPLACE_RUN/$runner/g;s/REPLACE_PROMPT/$prompt/g" "$tmp/full.in" > "$tmp/$dir/$file"
    if [[ "$VARIANT" != baseline ]];then
        sed -e 's|// PREVIEW|run.preview=await previewCheckIn(() => db.main,db.root); expect(run.preview.reason).toBe("ready");if(variant==="full")expect(run.preview.scope).toBe("indexed");|' \
            -e 's|// CLOSEDPREVIEW|closed.preview=await previewCheckIn(() => db.main,db.root);expect(closed.preview.reason).toBe("closed");|' "$tmp/$dir/$file" > "$tmp/ready"
        echo "import { previewCheckIn } from '../personal/checkInPreview';" >> "$tmp/ready"
        mv "$tmp/ready" "$tmp/$dir/$file"
    fi
    (cd "$tmp/$dir" && HOME="$ALMA_DATA_DIR/home" node_modules/.bin/vitest run "$file")
done
