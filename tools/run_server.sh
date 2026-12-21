#!/bin/bash
# Run the Cartridge backend on this Mac and expose it publicly for free.
#
#   tools/run_server.sh            # API on :8123 + Cloudflare quick tunnel + config.json update
#   tools/run_server.sh --no-tunnel
#
# A Cloudflare *quick tunnel* (no account, no domain, $0) gives a random
# https://<words>.trycloudflare.com URL that changes on every restart. This
# script publishes the current URL to GitHub Pages (config.json →
# api_base_url), and the app reads it on start, so no app update is needed when
# it changes. Quick tunnels have no uptime guarantee. For a fixed URL, use a
# named tunnel on a cheap domain (docs/plans/portal-and-hosting.md, Phase 3).
#
# Logs: $TMPDIR/cartridge-server/{api,tunnel}.log. Ctrl-C stops everything.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HOSTING="${CARTRIDGE_HOSTING_DIR:-$HOME/cartridge-games}"
LOGS="${TMPDIR:-/tmp}/cartridge-server"; mkdir -p "$LOGS"
PORT=8123
pids=()
cleanup() { for p in "${pids[@]}"; do kill "$p" 2>/dev/null; done; }
trap cleanup EXIT
trap 'exit 1' INT TERM
restart() { echo "$(date) $1, trying again"; cleanup; sleep "$2"; exec "$ROOT/tools/run_server.sh"; }

if lsof -iTCP:$PORT -sTCP:LISTEN -P >/dev/null 2>&1; then
  echo "API already listening on :$PORT (reusing it)"
else
  (cd "$ROOT/backend" && exec .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port $PORT) >"$LOGS/api.log" 2>&1 &
  pids+=($!)
  for _ in $(seq 1 30); do curl -sf "localhost:$PORT/health" >/dev/null && break; sleep 1; done
  echo "API up on :$PORT (log $LOGS/api.log)"
fi

[ "${1:-}" = "--no-tunnel" ] && { echo "no tunnel; Ctrl-C to stop"; wait; exit 0; }

cloudflared tunnel --no-autoupdate --url "http://localhost:$PORT" >"$LOGS/tunnel.log" 2>&1 &
pids+=($!)
URL=""
for _ in $(seq 1 60); do
  # api.trycloudflare.com shows up in cloudflared's "failed to request quick Tunnel" error, and it
  # answers 200 on /health, so it would pass every check below.
  URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOGS/tunnel.log" | grep -v '^https://api\.' | head -1)
  [ -n "$URL" ] && break; sleep 1
done
[ -z "$URL" ] && restart "tunnel failed" 120
# A new hostname needs 2-10 min to get its DNS record. Ask the authoritative server: resolvers
# (macOS, 1.1.1.1) cache the early "no such host".
echo "waiting for $URL to get its DNS record (up to 15 min)"
ok=""; HOST="${URL#https://}"
for _ in $(seq 1 180); do
  IP=$(dig +short @kevin.ns.cloudflare.com "$HOST" A | grep -E '^[0-9.]+$' | head -1)
  [ -n "$IP" ] && curl -sf -m 5 --resolve "$HOST:443:$IP" "$URL/health" >/dev/null && { ok=1; break; }
  sleep 5
done
# Never publish a dead URL.
[ -z "$ok" ] && restart "$URL is not reachable, config.json not touched" 60
echo "public API: $URL"

python3 - "$HOSTING/config.json" "$URL" <<'EOF'
import json, pathlib, sys
path, url = pathlib.Path(sys.argv[1]), sys.argv[2]
cfg = json.loads(path.read_text()) if path.exists() else {}
cfg["api_base_url"] = url
path.write_text(json.dumps(cfg, indent=1, sort_keys=True) + "\n")
EOF
(cd "$HOSTING" && git add config.json && git commit -qm "config: api_base_url → $URL" && git push -q) \
  && echo "config.json published (Pages refreshes in ~1 min)" || echo "config.json unchanged / push failed"
echo "running; Ctrl-C to stop"
# Cloudflare drops quick tunnels without notice: after ~5 min unreachable, start over with a new URL.
# Only when the Mac itself is online. An API started by this script restarts too.
fails=0
while sleep 60; do
  IP=$(dig +short @kevin.ns.cloudflare.com "$HOST" A | grep -E '^[0-9.]+$' | head -1)
  if [ -n "$IP" ] && curl -sf -m 10 --resolve "$HOST:443:$IP" "$URL/health" >/dev/null; then fails=0
  elif curl -sf -m 10 -o /dev/null https://www.cloudflare.com/cdn-cgi/trace; then fails=$((fails + 1)); fi
  [ "$fails" -ge 5 ] && restart "tunnel dead" 3
done
