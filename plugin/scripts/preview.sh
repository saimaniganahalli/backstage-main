#!/bin/sh
# Runs this copy of Backstage beside the installed one, to look at before installing it.
# It works on a copy of Backstage's data, lets you try everything without pairing, and ships nothing.
#   sh plugin/scripts/preview.sh [port]
DIR=$(cd "$(dirname "$0")" && pwd)
NODE=$(sh "$DIR/node.sh") || { echo "Backstage needs Node 20 or later."; exit 1; }
FROM="${BACKSTAGE_HOME:-$HOME/Library/Application Support/Backstage}"
COPY="${TMPDIR:-/tmp}/backstage-preview"
rm -rf "$COPY" && mkdir -p "$COPY"
[ -d "$FROM" ] && cp -R "$FROM/." "$COPY/"
rm -f "$COPY/daemon.json"
BACKSTAGE_HOME="$COPY" BACKSTAGE_PORT="${1:-47907}" BACKSTAGE_PREVIEW=1 exec "$NODE" "$DIR/../lib/daemon.mjs"
