#!/bin/sh
# Backstage hook. Exits at once unless this workspace is opted in.
# Opt-in list: one absolute workspace path per line. Paused workspaces are not on it.
H="${BACKSTAGE_HOME:-}"
if [ -z "$H" ]; then
  if [ "$(uname)" = "Darwin" ]; then H="$HOME/Library/Application Support/Backstage"; else H="$HOME/.local/share/backstage"; fi
fi
W="${CLAUDE_PROJECT_DIR:-$PWD}"; W="${W%/}"
[ -f "$H/optin.list" ] || exit 0
grep -Fxq "$W" "$H/optin.list" 2>/dev/null || exit 0
# Delivering notes runs on every tool call, so skip Node unless this project has something waiting.
if [ "$1" = steer ]; then grep -Fxq "$W" "$H/steer.list" 2>/dev/null || exit 0; fi
DIR=$(cd "$(dirname "$0")" && pwd)
NODE=$(sh "$DIR/node.sh") || { printf '{"t":"%s","kind":"no_node","fix":"Install Node 20 or later, or set BACKSTAGE_NODE"}\n' "$(date -u +%FT%TZ)" >> "$H/diag/m0.jsonl"; exit 0; }
exec "$NODE" "$DIR/../lib/hook.mjs" "$1"
