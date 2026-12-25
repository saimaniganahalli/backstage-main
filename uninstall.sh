#!/bin/sh
# Backstage M0 uninstall. Prints the plan first. Changes nothing unless run with --yes.
#   ./uninstall.sh --yes            remove the plugin and marketplace, keep captured sessions
#   ./uninstall.sh --yes --purge    also delete Backstage's own folder (frames, logs, backups)
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
MKT=aloi-local; PLUGIN=aloi-backstage
CLAUDE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
SETTINGS="$CLAUDE_DIR/settings.json"
PLUGROOT="${CLAUDE_CODE_PLUGIN_CACHE_DIR:-$CLAUDE_DIR/plugins}"
if [ -n "${BACKSTAGE_HOME:-}" ]; then STATE="$BACKSTAGE_HOME"
elif [ "$(uname)" = "Darwin" ]; then STATE="$HOME/Library/Application Support/Backstage"
else STATE="$HOME/.local/share/backstage"; fi
PURGE=0; YES=0; for a in "$@"; do [ "$a" = "--purge" ] && PURGE=1; [ "$a" = "--yes" ] && YES=1; done
TS=$(date +%Y%m%d-%H%M%S); BK="$STATE/backups/uninstall-$TS"

cat <<PLAN
Backstage M0 uninstall plan
===========================
1. Stop the Backstage daemon if it is running (pid in $STATE/daemon.json), and remove the
   \`backstage\` terminal command it wrote
2. Back up $SETTINGS and the two plugin records to $BK/
3. claude plugin uninstall $PLUGIN@$MKT --scope user
     removes enabledPlugins."$PLUGIN@$MKT" from $SETTINGS and the record in installed_plugins.json
     marks $PLUGROOT/cache/$MKT/$PLUGIN/ orphaned (Claude Code sweeps it later)
4. claude plugin marketplace remove $MKT
     removes extraKnownMarketplaces.$MKT from $SETTINGS and the entry in known_marketplaces.json
PLAN
[ $PURGE = 1 ] && echo "5. Delete $STATE entirely (captured frames, logs, backups)" || echo "5. Keep $STATE (captured sessions and backups). Add --purge to delete it."
if [ $YES = 0 ]; then echo; echo "Dry run. Nothing was changed. Run ./uninstall.sh --yes to apply."; exit 0; fi

if [ -f "$STATE/daemon.json" ]; then
  PID=$(node -e 'try{console.log(JSON.parse(require("fs").readFileSync(process.argv[1])).pid)}catch{}' "$STATE/daemon.json")
  [ -n "$PID" ] && kill "$PID" 2>/dev/null && echo "Stopped daemon $PID" || true
fi
for f in /opt/homebrew/bin/backstage /usr/local/bin/backstage "$HOME/.local/bin/backstage"; do
  grep -q 'Written by the Backstage plugin' "$f" 2>/dev/null && rm -f "$f" && echo "Removed $f" || true
done
mkdir -p "$BK"
for f in "$SETTINGS" "$PLUGROOT/known_marketplaces.json" "$PLUGROOT/installed_plugins.json"; do
  [ -f "$f" ] && cp -p "$f" "$BK/" && echo "Backed up $f"
done
claude plugin uninstall "$PLUGIN@$MKT" --scope user || true
claude plugin marketplace remove "$MKT" || true
if [ -f "$BK/settings.json" ]; then echo "Change to settings.json:"; diff -u "$BK/settings.json" "$SETTINGS" || true; fi
if [ $PURGE = 1 ]; then rm -rf "$STATE"; echo "Deleted $STATE"; fi
echo "Done."
