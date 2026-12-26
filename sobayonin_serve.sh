#!/usr/bin/env bash
# Show which messages need a reply, and answer questions about all of them, in a browser on this PC.
# Reads the mail that imc has already fetched. It never deletes mail or marks it as read,
# and sends an answer only when you press the send button, through the command in <senders_file>.
# <links_file> lists the only addresses the AI may add to an answer (see links.local.tsv.template).
# <save_dir> gets the files you ask to keep (HTML, XML, text; never overwritten). HTML is opened with <open_command>.
# Mail that may need a reply, and mail related to a question, is given to <ai_command>.
# <state_dir> gets the dialogue, sent answers, what you marked as finished, and the AI's judgements.
set -euo pipefail
NAME="$(basename "$0")"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
usage() {
  { echo "$NAME: $1"; echo "usage: $NAME <imc_dir> <state_dir> <ai_command> <senders_file> <links_file> <save_dir> <open_command> <port>"
    echo "example: $NAME ~/imc _state ./ai_ask.sh senders.local.tsv links.local.tsv /mnt/c/Users/me/Downloads ~/bin/chrome.sh 8950"
    awk 'NR>1 && /^#/{sub(/^# ?/,""); print; next} NR>1{exit}' "$0"; } >&2
  exit 1
}
[ "$#" -eq 8 ] || usage "Wrong number of arguments"
[ -x "$1/imc_mail_list.sh" ] || usage "No imc_mail_list.sh in $1"
[ -x "$3" ] || usage "Not an executable file: $3"
[ -f "$4" ] || usage "No such file: $4 (copy senders.local.tsv.template)"
[ -f "$5" ] || usage "No such file: $5 (copy links.local.tsv.template)"
[ -d "$6" ] || usage "No such folder: $6"
[ -x "$7" ] || usage "Not an executable file: $7"
[[ "$8" =~ ^[0-9]+$ ]] || usage "Port must be a number: $8"
mkdir -p "$2"; chmod 700 "$2"
echo "$NAME: read $1 (read only), write $2, AI $3, senders $4, links $5, save to $6, open with $7, port $8 (this PC only)" >&2
exec python3 "$HERE/serve.py" "$(cd "$1" && pwd)" "$(cd "$2" && pwd)" "$(readlink -f "$3")" "$(readlink -f "$4")" "$(readlink -f "$5")" "$(cd "$6" && pwd)" "$(readlink -f "$7")" "$8"
