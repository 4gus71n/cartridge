#!/bin/bash
# Fill export/web/ with web/ + the shared juice kit (games/_shared/juice.{js,css}).
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf export/web && mkdir -p export
cp -R web export/web
cp ../_shared/juice.js ../_shared/juice.css ../_shared/pixel.js ../_shared/pixel.css ../_shared/cartridge-pixel.woff export/web/
echo "export/web: $(ls export/web | tr '\n' ' ')($(du -sk export/web | cut -f1) KB)"
