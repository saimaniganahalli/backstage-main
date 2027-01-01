#!/bin/sh
# The proof for a change to Backstage.
#   sh scripts/verify/all.sh quick   log and contract shape, typecheck, built screen current
#   sh scripts/verify/all.sh         the same, then every test suite that does not call a model
# The suites are listed in scripts/verify/suites.mjs; --again runs them even if this code has passed.
# They use fixed ports, so do not run two copies at once. Logs: .context/tmp/verify/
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
  # Side by side, and not again for code that has already passed. It prints its own PASS and FAIL lines.
  node scripts/verify/suites.mjs "$@" || failed="$failed suites"
fi

if [ -n "$failed" ]; then echo "Failed:$failed"; exit 1; fi
echo "All passed."
