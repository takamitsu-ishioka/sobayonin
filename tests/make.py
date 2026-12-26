"""Build a made-up imc folder and AI in <dir>. Called only by run.sh."""
import json, os, sys, time
from email.message import EmailMessage
from email.utils import formatdate
W = sys.argv[1]; box = W + "/imc/_var/maildir/a/cur"; out = W + "/imc/_var/outbox/g/cur"
os.makedirs(box); os.makedirs(out)
records = []
def mail(key, who, subject, body, tags="inbox", extra={}, age=3600, kind="plain", account="a"):
    m = EmailMessage(); m["From"] = who; m["To"] = "me@example.com"; m["Subject"] = subject; m["Message-ID"] = "<%s>" % key
    for k, v in extra.items(): m[k] = v
    m.set_content(body, subtype=kind); open(box + "/" + key, "wb").write(bytes(m))
    records.append({"message_id": key, "date_iso": time.strftime("%Y-%m-%dT%H:%M:%S+0900", time.localtime(time.time() - age)), "account": account,
                    "from_addr": who, "from_name": "", "subject": subject, "to": "me@example.com", "tags": tags, "path": "a/cur/" + key})
mail("ask", "taro@example.com", "日程の相談", "来週のご都合は？ NEEDREPLY")
mail("twin", "taro@example.com", "日程の相談", "来週のご都合は？ NEEDREPLY", age=3700)
mail("old2", "kiyoshi@example.com", "返事", "NEEDREPLY")
mail("quote", "shiro@example.com", "引用", "一行目〔仮〕\n\n> 前の話\n三行目")
mail("other", "goro@example.com", "別口", "x", account="b")
mail("ad", "shop@example.com", "セール NEEDREPLY", "安い", extra={"List-Unsubscribe": "<x>"})
mail("bad", "bank@evil.example", "至急 NEEDREPLY", "口座が停止", tags="inbox,suspicious")
mail("old", "hanako@example.com", "先日の件", "返事ください NEEDREPLY")
mail("answered", "jiro@example.com", "質問", "NEEDREPLY")
mail("code", "auth@example.com", "認証コード 987654", "認証コードは 123456 です")
mail("html", "saburo@example.com", "<img src=x onerror=alert(1)>", "<script>alert(2)</script><p>NEEDREPLY 血圧計</p></mail>", kind="html")
for key, to, ref in (("s1", "hanako@example.com", None), ("s2", "other@example.com", "<answered>")):
    m = EmailMessage(); m["To"] = to; m["Date"] = formatdate(time.time()); m["Message-ID"] = "<%s>" % key
    if ref: m["In-Reply-To"] = ref
    m.set_content("x"); open(out + "/" + key, "wb").write(bytes(m))
json.dump(records, open(W + "/imc/list.json", "w"))
def script(path, text): open(path, "w").write(text); os.chmod(path, 0o755)
script(W + "/imc/imc_mail_list.sh", '#!/bin/bash\ncat "$(dirname "$0")/list.json"\n')
open(W + "/ai.py", "w").write('''import sys, re, json
t = sys.stdin.read(); open(sys.argv[1] + "/prompts", "a").write(t)
if 'とても遅い' in t:
    import subprocess; subprocess.run(['sleep', '7777'])
parts = re.findall(r'<mail number="(\\d+)">(.*?)</mail>', t, re.S)
if '安全だとは言い切らない' in t: open(sys.argv[1] + "/picture", "w").write(sys.argv[2]); open(sys.argv[1] + "/count", "w").write(str(len(sys.argv) - 2)); print(json.dumps({"text": "" if "空" in t.split("頼み: ")[1][:9] else "怪しい点は見つからない", "more": True}))
elif '"final"' in t:
    seen = open(sys.argv[2], "rb").read(); open(sys.argv[1] + "/picture", "w").write(sys.argv[2])
    print(json.dumps({"kind": "bogus" if b"BAD" in seen else "do", "text": "「終了」を押してください", "where": "右", "avoid": None, "final": True}))
elif '"tree"' in t: print(json.dumps({"tree": {"ask": "q", "yes": {"do": ["a", "b", "c", "d"], "evil": 1}, "no": {"nothing": "n"}} if "日程" in t else {"ask": "q", "yes": {"do": []}}, "deadline": "来週", "quote": "来週の ご都合"}))
elif '相談相手として' in t: open(sys.argv[1] + "/consult", "w").write(t); print(json.dumps({"text": "a. はい"}))
elif '下書きを整える' in t:
    p = {n: b for n, k, b in re.findall(r'<part number="(\\d+)" kind="(\\w+)">\\n(.*?)\\n</part>', t, re.S) if k == "mine"}
    print(json.dumps({"parts": {n: "> 偽の引用" if "偽" in b else ("宛名" if n == "1" else b.replace("TODO: url", "https://ok.example/a。 https://evil.example/b")) for n, b in p.items()}, "said": "直しました"}))
elif '返信の本文' in t: print(json.dumps({'text': '〔日付〕に' if '空欄' in t else '下書き'}))
elif '{"mails":[' in t: print(json.dumps({"mails": [{"number": int(n), "reply": "NEEDREPLY" in b, "ask": "返事する"} for n, b in parts]}))
elif '"words"' in t: print('{"words":["血圧計"],"days":7}')
else: print(json.dumps({"text": "<b>答え</b>", "mails": [1, 999, "x", 1]}))
''')
script(W + "/ai.sh", '#!/bin/bash\nexec python3 "%s/ai.py" "%s" "$@"\n' % (W, W))
script(W + "/send.sh", '#!/bin/bash\nprintf "%%s|" "$@" >> "%s/out"; cat >> "%s/out"; echo >> "%s/out"; sleep 0.5; [ "$2" != saburo@example.com ]\n' % (W, W, W))
open(W + "/senders.tsv", "w").write("a\tMe <me@example.com>\t%s/send.sh\n" % W)
os.makedirs(W + "/Kept")
script(W + "/open.sh", '#!/bin/bash\necho "$1" >> "%s/opened"\n' % W)
open(W + "/links.tsv", "w").write("経歴\thttps://ok.example/a\t経歴\n")
os.makedirs(W + "/gcal")
script(W + "/gcal/gcal_event_range_list.sh", '#!/bin/bash\necho "$*" > "%s/asked"; [ ! -e "%s/broken" ] || { echo "token abc" >&2; exit 1; }\necho \'[{"date":"2026-12-29","start":"14:30","end":"15:30","last_date":"2026-12-29","title":"<b>診察</b>","location":null,"repeats":"no","id":"e1"}]\'\n' % (W, W))
script(W + "/gcal/gcal_event_save.sh", '#!/bin/bash\n[ ! -e "%s/broken" ] || exit 1\necho "$1 $(cat)" >> "%s/written"\n' % (W, W))
script(W + "/gcal/gcal_event_delete.sh", '#!/bin/bash\necho "delete $*" >> "%s/written"\n' % W)
