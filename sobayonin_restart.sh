#!/usr/bin/env bash
# Stop the running sobayonin, if any, start it again in the background, and wait until it is ready.
# <settings_file> has one argument of sobayonin_serve.sh per line: name, tab, value (see settings.local.tsv.template).
# Relative paths in it start from this folder. Messages of the server go to serve.log in the state folder.
# Reload the page in the browser afterwards; what was seen and said in the small window is forgotten.
set -euo pipefail
NAME="$(basename "$0")"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
usage() {
  { echo "$NAME: $1"; echo "usage: $NAME <settings_file>"; echo "example: $NAME settings.local.tsv"
    awk 'NR>1 && /^#/{sub(/^# ?/,""); print; next} NR>1{exit}' "$0"; } >&2
  exit 1
}
[ "$#" -eq 1 ] || usage "Wrong number of arguments"
[ -f "$1" ] || usage "No such file: $1 (copy settings.local.tsv.template)"
settings="$(readlink -f "$1")"
arguments=()
for name in imc_dir state_dir ai_command senders_file links_file calendar_dir save_dir open_command port; do
  value="$(awk -F'\t' -v name="$name" '$1 == name {print $2; exit}' "$settings")"
  [ -n "$value" ] || usage "No $name in $1"
  arguments+=("${value/#\~/$HOME}")
done
cd "$HERE"
port="${arguments[8]}"; state="${arguments[1]}"
mkdir -p "$state"; chmod 700 "$state"

# Only a process that runs this very serve.py on this very port is ours to stop.
ours() { pgrep -f -- "^python3 $HERE/serve\.py .* $port\$" || true; }
for pid in $(ours); do echo "$NAME: stop process $pid" >&2; kill "$pid"; done
for _ in $(seq 20); do [ -z "$(ours)" ] && break; sleep 0.25; done
[ -z "$(ours)" ] || { echo "$NAME: the old process did not stop" >&2; exit 1; }

setsid ./sobayonin_serve.sh "${arguments[@]}" > "$state/serve.log" 2>&1 < /dev/null &
for second in $(seq 90); do
  sleep 1
  answer="$(curl -s "http://127.0.0.1:$port/api/inbox" || true)"
  case "$answer" in
    *'"state": "ready"'*) echo "$NAME: ready after $second seconds" >&2
      echo "Next: open or reload http://127.0.0.1:$port/" >&2; exit 0 ;;
    *'"state": "error"'*) break ;;
  esac
  [ -n "$(ours)" ] || [ "$second" -lt 3 ] || break
done
echo "$NAME: not ready. The last messages:" >&2
tail -5 "$state/serve.log" >&2
exit 1
