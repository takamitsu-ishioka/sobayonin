"""Wrap a prompt and pictures for claude's stream-json input, and take the answer out of its output.

Called only through ai_ask.sh. Arguments: pack <picture>... (prompt on stdin) | unpack -
"""
import base64
import json
import sys

if sys.argv[1] == "pack":
    content = []
    for name in sys.argv[2:]:
        with open(name, "rb") as f:
            data = f.read()
        kind = "image/png" if data[:4] == b"\x89PNG" else "image/jpeg"
        content.append({"type": "image", "source": {"type": "base64", "media_type": kind, "data": base64.b64encode(data).decode()}})
    content.append({"type": "text", "text": sys.stdin.read()})
    print(json.dumps({"type": "user", "message": {"role": "user", "content": content}}))
else:
    result = None
    for line in sys.stdin:
        record = json.loads(line) if line.startswith("{") else {}
        if record.get("type") == "result":
            result = record
    if not result or result.get("is_error"):
        sys.exit("ai_picture.py: no answer: %s" % str(result)[:300])
    print(result["result"])
