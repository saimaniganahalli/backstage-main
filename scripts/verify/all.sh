#!/bin/sh
# The proof for a change to Backstage.
#   sh scripts/verify/all.sh quick   log and contract shape, typecheck, built screen current
#   sh scripts/verify/all.sh         the same, then every test suite that does not call a model
# Suites use fixed ports, so do not run two copies at once. Logs: .context/tmp/verify/
cd "$(dirname "$0")/../.." || exit 1
repo=$(pwd)
logs="$repo/.context/tmp/verify"
mkdir -p "$logs"
failed=""

step() { # step <name> <command...>
  name=$1; shift
  if "$@" > "$logs/$name.log" 2>&1; then echo "PASS  $name"
  else echo "FAIL  $name  (.context/tmp/verify/$name.log)"; failed="$failed $name"; fi
}

built() { find plugin/lib/screen -type f -exec shasum {} + | sort -k 2; }

step docs node scripts/verify/docs.mjs
[ -d screen/node_modules ] || step install sh -c 'cd screen && npm ci --no-audit --no-fund'
step typecheck sh -c 'cd screen && npm run typecheck'
before=$(built)
step build sh -c 'cd screen && npm run build'
# §1.10: if building changed the built files, what was on disk was stale.
if [ "$before" = "$(built)" ]; then echo "PASS  built-screen-current"
else echo "FAIL  built-screen-current  (rebuilt just now: commit plugin/lib/screen/)"; failed="$failed built-screen-current"; fi

if [ "$1" != "quick" ]; then
  held() { # a suite whose port is taken would talk to someone else's daemon
    port=$(grep -oE '(PORT = |sandbox\()[0-9]+' "test/$1.mjs" | head -n 1 | grep -oE '[0-9]+')
    [ -n "$port" ] && lsof -nP -t -iTCP:"$port" -sTCP:LISTEN 2>/dev/null | head -n 1
  }
  for t in any-project design-find hash-pages snap steer timeline jev jev-design models usage fab ui-sdk keys \
           resize-working walk trace sees private stand pictures proof ship devtools spread words error-line tokens start \
           patch-auth patch-proxy patch-privacy patch-retain patch-feed patch-daemon patch-dialog patch-states terminal \
           guard-security-headers guard-local-only guard-labels guard-smoke; do
    pid=$(held "$t")
    # any-project runs from outside the repository, or a running preview makes it fail.
    # It clears its own ports before it starts.
    if [ -n "$pid" ] && [ "$t" != any-project ]; then
      echo "FAIL  $t  (port $port is held by process $pid: ps -o lstart,command -p $pid)"; failed="$failed $t"
    elif [ "$t" = any-project ]; then step "$t" sh -c "cd /tmp && node '$repo/test/$t.mjs'"
    else step "$t" node "test/$t.mjs"; fi
  done
fi

if [ -n "$failed" ]; then echo "Failed:$failed"; exit 1; fi
echo "All passed."
