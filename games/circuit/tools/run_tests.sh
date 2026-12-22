#!/bin/bash
# Gate for an HTML cartridge. Prints GREEN or RED.
cd "$(dirname "$0")/.." || exit 1
rc=0
for f in web/index.html cartridge.json smoke.json poster.png README.md; do
  [ -s "$f" ] || { echo "missing or empty: $f"; rc=1; }
done
for f in web/*.js tests/*.js; do node --check "$f" || rc=1; done
node -e 'for (const f of ["cartridge.json","smoke.json"]) JSON.parse(require("fs").readFileSync(f))' || rc=1
if grep -nE '(src|href)="(https?:)?//' web/index.html; then echo "index.html references the network"; rc=1; fi
node --test tests/*.test.js ../_shared/juice.test.js || rc=1
[ $rc -eq 0 ] && echo GREEN || echo RED
exit $rc
