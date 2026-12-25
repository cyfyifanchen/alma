#!/usr/bin/env bash
# Run only the supplied process with EverOS enabled. No global configuration.
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${EVEROS_SOURCE:?Set EVEROS_SOURCE to an EverOS 1.8.0 checkout}"
case "${1:-}" in
    replay|proof|test) export ALMA_EVEROS_OWNER=synthetic ;;
esac
: "${ALMA_EVEROS_OWNER:?Choose a stable, private profile identifier}"
[[ "$ALMA_EVEROS_OWNER" =~ ^[a-zA-Z0-9_-]{1,160}$ ]] || exit 2
export UV_PROJECT_ENVIRONMENT="${ALMA_EVEROS_ENV:-$PWD/node_modules/.alma-everos}"
uv sync --frozen --no-dev --project "$EVEROS_SOURCE" --python 3.12
export ALMA_EVEROS_PYTHON="$UV_PROJECT_ENVIRONMENT/bin/python"
export ALMA_EVEROS_BRIDGE="$PWD/integrations/everos/bridge.py"
"$ALMA_EVEROS_PYTHON" -I -c 'import everos; from everos.infra.persistence.markdown.stores import MarkdownEpisodeStore; assert everos.__version__=="1.8.0", everos.__version__'
if [[ "${1:-}" == proof ]]; then
    shift
    ALMA_CHECK_IN_PROOF=1 exec integrations/everos/replay/run.sh "$@"
fi
if [[ "${1:-}" == replay ]]; then
    shift
    exec integrations/everos/replay/run.sh "$@"
fi
if [[ "${1:-}" == memory ]]; then
    shift
    exec "$ALMA_EVEROS_PYTHON" -I integrations/everos/memory.py "$@"
fi
export ALMA_EVEROS_INDEX="${ALMA_EVEROS_INDEX:-1}"
if [[ "$#" == 0 || "$1" == test ]]; then
    "$ALMA_EVEROS_PYTHON" -I integrations/everos/test_bridge.py
    export TEST_EVEROS_PYTHON="$ALMA_EVEROS_PYTHON"
    exec pnpm exec vitest run electron/services/everos.integration.test.ts electron/personal/checkInMemory.test.ts
fi
exec "$@"
