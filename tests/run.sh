#!/usr/bin/env bash
# Check sobayonin with made-up mail and a made-up AI. Touches no real mail and calls no real AI.
set -euo pipefail
NAME="$(basename "$0")"; ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [ "$#" -ne 1 ]; then { echo "$NAME: Give a free port"; echo "usage: $NAME <port>"; echo "example: $NAME 18950"; sed -n 2p "$0" | cut -c3-; } >&2; exit 1; fi
W="$(mktemp -d)"; trap 'kill "$PID" 2>/dev/null || true; rm -rf "$W"' EXIT
python3 "$ROOT/tests/make.py" "$W"
"$ROOT/sobayonin_serve.sh" "$W/imc" "$W/state" "$W/ai.sh" "$W/senders.tsv" "$W/links.tsv" "$W/gcal" "$W/Kept" "$W/open.sh" "$1" 2>"$W/err" & PID=$!
python3 "$ROOT/tests/check.py" "$W" "$1" || { cat "$W/err" >&2; exit 1; }
kill "$PID"; wait "$PID" 2>/dev/null || true
"$ROOT/sobayonin_serve.sh" "$W/imc" "$W/state2" "$W/ai.sh" NONE NONE NONE "$W/Kept" NONE "$1" 2>"$W/err" & PID=$!
python3 "$ROOT/tests/check_none.py" "$W" "$1" || { cat "$W/err" >&2; exit 1; }
node "$ROOT/tests/page.js"
