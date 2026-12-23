#!/bin/sh
# Find Node 20+ even when Claude Code was started from the Dock (no shell profile, so no nvm on PATH).
for n in "${BACKSTAGE_NODE:-}" "$(command -v node 2>/dev/null)" /opt/homebrew/bin/node /usr/local/bin/node "$HOME/.volta/bin/node" $(ls -d "$HOME"/.nvm/versions/node/*/bin/node 2>/dev/null | sort -V -r) $(ls -d "$HOME"/.local/share/fnm/node-versions/*/installation/bin/node 2>/dev/null | sort -V -r); do
  [ -n "$n" ] && [ -x "$n" ] || continue
  major=$("$n" -p 'process.versions.node.split(".")[0]' 2>/dev/null) || continue
  [ "${major:-0}" -ge 20 ] && { echo "$n"; exit 0; }
done
exit 1
