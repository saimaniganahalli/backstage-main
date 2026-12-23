#!/bin/sh
# Backstage M0 install. Prints every change first. Changes nothing unless run with --yes.
#   ./install.sh          dry run: print the plan and exit
#   ./install.sh --yes    back up, then make exactly the printed changes
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
MKT=aloi-local; PLUGIN=aloi-backstage; PW_VERSION=1.65.2
CLAUDE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
SETTINGS="$CLAUDE_DIR/settings.json"
PLUGROOT="${CLAUDE_CODE_PLUGIN_CACHE_DIR:-$CLAUDE_DIR/plugins}"
if [ -n "${BACKSTAGE_HOME:-}" ]; then STATE="$BACKSTAGE_HOME"
elif [ "$(uname)" = "Darwin" ]; then STATE="$HOME/Library/Application Support/Backstage"
else STATE="$HOME/.local/share/backstage"; fi
TS=$(date +%Y%m%d-%H%M%S); BK="$STATE/backups/$TS"

cat <<PLAN
Backstage M0 install plan
=========================
Plugin source (stays where it is, must not move): $HERE

1. Back up first, to $BK/
     $SETTINGS  (if it exists)
     $PLUGROOT/known_marketplaces.json  (if it exists)
     $PLUGROOT/installed_plugins.json  (if it exists)

2. claude plugin marketplace add "$HERE"
     $SETTINGS: adds extraKnownMarketplaces.$MKT  (source: directory $HERE)
     $PLUGROOT/known_marketplaces.json: adds $MKT, installLocation $HERE
     No copy under $PLUGROOT/marketplaces/ (local directory source)

3. claude plugin install $PLUGIN@$MKT --scope user
     $SETTINGS: adds enabledPlugins."$PLUGIN@$MKT": true
     $PLUGROOT/installed_plugins.json: adds the install record (scope user, installPath, version 0.0.1-m0)
     $PLUGROOT/cache/$MKT/$PLUGIN/0.0.1-m0/: a copy of $HERE/plugin
   This registers, in every Claude Code session on this Mac:
     a PostToolUse hook on Edit, Write and MultiEdit (async; exits at once unless the workspace is opted in)
     a SessionStart hook (exits at once unless the workspace is opted in; if it is, shows the viewer link)
     the /backstage skill (also /$PLUGIN:backstage)

   playwright-core $PW_VERSION ships inside the plugin (no npm step). It uses your installed Google Chrome,
   or Playwright's headless shell if you have downloaded it.

Nothing else. No other key in $SETTINGS changes. No workspace is opted in until you run /backstage in it.
Backstage's own files live in $STATE (config.json, optin.list, daemon.json, sessions/, diag/).
Undo: ./uninstall.sh (prints its plan first; restores nothing you changed by hand).
PLAN

if [ "${1:-}" != "--yes" ]; then echo; echo "Dry run. Nothing was changed. Run ./install.sh --yes to apply."; exit 0; fi

command -v claude >/dev/null || { echo "claude CLI not found on PATH. Stopping, nothing changed."; exit 1; }
command -v node >/dev/null || { echo "node not found on PATH. Stopping, nothing changed."; exit 1; }
mkdir -p "$BK"
for f in "$SETTINGS" "$PLUGROOT/known_marketplaces.json" "$PLUGROOT/installed_plugins.json"; do
  [ -f "$f" ] && cp -p "$f" "$BK/" && echo "Backed up $f"
done
[ -f "$SETTINGS" ] || echo "(no $SETTINGS yet; Claude Code will create it)"
claude plugin validate "$HERE/plugin"
claude plugin marketplace add "$HERE"
claude plugin install "$PLUGIN@$MKT" --scope user
echo
echo "Done. Backups in $BK"
if [ -f "$BK/settings.json" ]; then echo "Change to settings.json:"; diff -u "$BK/settings.json" "$SETTINGS" || true; fi
echo "In Claude Code: /reload-plugins (or start a new session), then /backstage in the project you picked."
