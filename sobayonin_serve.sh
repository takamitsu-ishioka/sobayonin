#!/usr/bin/env bash
# Show which messages need a reply, and answer questions about all of them, in a browser on this PC.
# Reads the mail that imc has already fetched. It never deletes mail or marks it as read,
# and sends an answer only when you press the send button, through the command in <senders_file>.
# <save_dir> gets the files you ask to keep (HTML, XML, text; never overwritten). HTML is opened with <open_command>.
# Mail that may need a reply, and mail related to a question, is given to <ai_command>.
# <state_dir> gets the dialogue, sent answers, what you marked as finished, and the AI's judgements.
set -euo pipefail
NAME="$(basename "$0")"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
usage() {
  { echo "$NAME: $1"; echo "usage: $NAME <imc_dir> <state_dir> <ai_command> <senders_file> <save_dir> <open_command> <port>"
    echo "example: $NAME ~/imc _state ./ai_ask.sh senders.local.tsv /mnt/c/Users/me/Downloads ~/bin/chrome.sh 8950"
    awk 'NR>1 && /^#/{sub(/^# ?/,""); print; next} NR>1{exit}' "$0"; } >&2
  exit 1
}
[ "$#" -eq 7 ] || usage "Wrong number of arguments"
[ -x "$1/imc_mail_list.sh" ] || usage "No imc_mail_list.sh in $1"
[ -x "$3" ] || usage "Not an executable file: $3"
[ -f "$4" ] || usage "No such file: $4 (copy senders.local.tsv.template)"
[ -d "$5" ] || usage "No such folder: $5"
[ -x "$6" ] || usage "Not an executable file: $6"
[[ "$7" =~ ^[0-9]+$ ]] || usage "Port must be a number: $7"
mkdir -p "$2"; chmod 700 "$2"
echo "$NAME: read $1 (read only), write $2, AI $3, senders $4, save to $5, open with $6, port $7 (this PC only)" >&2
exec python3 "$HERE/serve.py" "$(cd "$1" && pwd)" "$(cd "$2" && pwd)" "$(readlink -f "$3")" "$(readlink -f "$4")" "$(cd "$5" && pwd)" "$(readlink -f "$6")" "$7"
