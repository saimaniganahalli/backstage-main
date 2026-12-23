#!/bin/sh
# Rebuild the zip from this folder (keeps file modes). Usage: build-zip.sh [zip name], default backstage-m0.2.zip.
# The folder inside is always backstage-m0, so unzipping over an existing install replaces it in place.
set -e
HERE=$(cd "$(dirname "$0")/.." && pwd); OUT="$HERE/../${1:-backstage-m0.2.zip}"; ST=$(mktemp -d)
cp -R "$HERE" "$ST/backstage-m0"; rm -f "$ST/backstage-m0/test/last-run.json"; rm -f "$OUT"
python3 - "$ST" "$OUT" <<'PY'
import os, sys, zipfile
root, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for d, _, fs in os.walk(root):
        for f in sorted(fs):
            p = os.path.join(d, f); zi = zipfile.ZipInfo.from_file(p, os.path.relpath(p, root)); zi.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(zi, open(p, 'rb').read())
PY
rm -rf "$ST"; ls -la "$OUT"
