#!/bin/bash
# Fill export/web/ with web/ + the shared juice and vector kits (games/_shared/).
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf export/web && mkdir -p export
cp -R web export/web
cp ../_shared/juice.js ../_shared/juice.css ../_shared/vector.js ../_shared/vector.css export/web/
echo "export/web: $(ls export/web | tr '\n' ' ')($(du -sk export/web | cut -f1) KB)"
