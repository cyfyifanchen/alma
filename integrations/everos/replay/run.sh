#!/usr/bin/env bash
# Use two disposable source trees. No files are created in a real user profile.
set -euo pipefail
: "${ALMA_EVEROS_PYTHON:?Use the EverOS 1.8.0 environment}"
: "${1:?Pass an output directory}"
case "${ALMA_REPLAY_LANGUAGE:-en}" in
    en|zh) ;;
    *) echo "Expected ALMA_REPLAY_LANGUAGE=en or zh" >&2; exit 2 ;;
esac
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
variants=(baseline rules basic full)
if [[ "${ALMA_CHECK_IN_PROOF:-}" == 1 ]]; then variants=(baseline full); fi
for VARIANT in "${variants[@]}"; do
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
    file=electron/services/ep01.test.ts
    sed -e "s/REPLACE_RUN/$runner/g;s/REPLACE_PROMPT/$prompt/g" integrations/everos/replay/fixture.ts.in > "$tmp/$dir/$file"
    if [[ "${ALMA_CHECK_IN_PROOF:-}" == 1 ]]; then
        sed 's|// DISPATCH ||' "$tmp/$dir/$file" > "$tmp/proof"
        if [[ "$VARIANT" == full ]]; then
            echo "import { previewCheckIn } from '../personal/checkInPreview';" >> "$tmp/proof"
            sed 's|// PREVIEW|result.preview = await previewCheckIn(() => db.main, db.root); expect(result.preview.reason).toBe(phase === "open" ? "ready" : "cancelled");|' integrations/everos/replay/dispatch.ts.in >> "$tmp/proof"
        else
            cat integrations/everos/replay/dispatch.ts.in >> "$tmp/proof"
        fi
        mv "$tmp/proof" "$tmp/$dir/$file"
    fi
    (cd "$tmp/$dir" && HOME="$ALMA_DATA_DIR/home" node_modules/.bin/vitest run "$file")
done
