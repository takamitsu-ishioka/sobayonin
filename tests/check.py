"""Ask the running server and compare. Called only by run.sh."""
import http.client, json, os, sys, time
W, PORT = sys.argv[1], int(sys.argv[2])
def call(method, path, body=None, **headers):
    c = http.client.HTTPConnection("127.0.0.1", PORT, timeout=20)
    h = {"Content-Type": "application/json"} if body is not None else {}
    h.update({k.replace("_", "-"): v for k, v in headers.items()})
    c.request(method, path, None if body is None else json.dumps(body), h); r = c.getresponse()
    return r.status, r.read()
def same(name, got, want):
    print(("ok   " if got == want else "FAIL ") + name + ("" if got == want else ": got %r, want %r" % (got, want)))
    if got != want: sys.exit(1)
for _ in range(100):
    try:
        v = json.loads(call("GET", "/api/inbox")[1])
        if v["state"] in ("ready", "error"): break
    except OSError: pass
    time.sleep(0.1)
same("state", v["state"], "ready")
same("calendar and senders are there", (v["calendar"], {c["reply"] for c in v["cards"]}), (True, {True}))
same("only unanswered personal mail, twins merged", sorted(c["id"] for c in v["cards"]), ["ask", "html", "old2"])
prompts = open(W + "/prompts").read()
same("one-time codes stay here", "123456" in prompts or "987654" in prompts, False)
same("quarantined mail is not sent for judging", "evil.example" in prompts, False)
status, body = call("POST", "/api/ask", {"text": "血圧計は？"})
a = json.loads(body)
same("answer", (status, a["text"], [c["id"] for c in a["cards"]]), (200, "<b>答え</b>", ["html"]))
same("mail cannot close its own tag", open(W + "/prompts").read().count("</mail></mail>"), 0)
same("script text is dropped", "alert(2)" in json.loads(call("GET", "/api/mail?id=html")[1])["body"], False)
same("other site cannot post", call("POST", "/api/finish", {"id": "ask"}, Origin="http://evil.example")[0], 403)
same("other host name refused", call("GET", "/api/inbox", Host="evil.example")[0], 403)
g = json.loads(call("POST", "/api/guide", {"id": "ask"})[1])
same("guide: only known parts, three steps at most", g["tree"], {"ask": "q", "unsure": "", "yes": {"do": ["a", "b", "c"]}, "no": {"nothing": "n"}})
same("guide: deadline found in the mail", g["deadline_found"], True)
same("guide: a broken tree is refused", call("POST", "/api/guide", {"id": "html"})[0], 500)
same("no guide for quarantined mail", call("POST", "/api/guide", {"id": "bad"})[0], 400)
import base64
def look(data, **more): return call("POST", "/api/look", dict({"goal": "解約したい", "steps": ["前の手"], "picture": base64.b64encode(data).decode()}, **more))
status, body = look(b"\xff\xd8\xff" + b"x" * 200000)
same("look: one step from one picture", (status, json.loads(body)), (200, {"kind": "do", "text": "「終了」を押してください", "where": "右", "avoid": "", "final": True}))
same("look: the picture is not kept", os.path.exists(open(W + "/picture").read()), False)
same("look: earlier steps are told", "- 前の手" in open(W + "/prompts").read(), True)
same("look: not a picture", look(b"<svg>")[0], 400)
same("look: no goal", look(b"\xff\xd8\xff", goal=" ")[0], 400)
same("look: an answer of another shape is refused", look(b"\xff\xd8\xffBAD")[0], 500)
def see(question, n=3): return call("POST", "/api/see", {"question": question, "said": [["前の頼み", "前の答え"]], "pictures": [base64.b64encode(b"\xff\xd8\xff").decode()] * n})
status, body = see("怪しくない？")
same("see: an answer about all pictures", (status, json.loads(body)), (200, {"text": "怪しい点は見つからない", "more": True}))
same("see: every picture reaches the AI", open(W + "/count").read(), "3")
same("see: earlier talk is told", "本人: 前の頼み\n側用人: 前の答え" in open(W + "/prompts").read(), True)
same("see: no picture, or too many", (see("何", 0)[0], see("何", 31)[0]), (400, 400))
same("see: the picture is not kept", os.path.exists(open(W + "/picture").read()), False)
same("see: no question, and an empty answer", (see(" ")[0], see("空")[0]), (400, 500))
def save(text, show=True):
    status, body = call("POST", "/api/save", {"text": text, "show": show}); a = json.loads(body)
    return status, a.get("name"), a.get("opened")
def kept(name): return open(W + "/Kept/" + name).read()
page = "<!doctype HTML>\n<html><head><title>../../a b&calc</title></head><body><script>alert(1)</script>x</body></html>"
same("save: a page is kept and opened", save(page), (200, "側用人-a_b_calc.html", True))
same("save: a page cannot run or load anything", kept("側用人-a_b_calc.html").startswith('<!DOCTYPE html>\n<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="default-src \'none\'') and kept("側用人-a_b_calc.html").lower().count("<!doctype") == 1, True)
same("save: never overwritten", save("```html\n" + page + "\n```"), (200, "側用人-a_b_calc-2.html", True))
same("save: a page that jumps is refused", save('<html><meta http-equiv="Refresh" content="0;url=http://evil.example">')[0], 400)
same("save: XML is kept, not opened", save("<?xml version='1.0'?><rss><channel><title>c</title><item><title>記事</title></item></channel></rss>"), (200, "側用人-記事.xml", False))
same("save: broken XML, declarations and nothing are refused", (save("<?xml version='1.0'?><rss>")[0], save("<?xml version='1.0'?><!DOCTYPE a><a/>")[0], save(" ")[0]), (400, 400, 400))
same("save: anything else is text", save("@echo off\ndel x", False), (200, "側用人-echo_off.txt", False))
same("save: text to be shown becomes a page", save("題 <b>\n\n■ 見出し\n本文<script>\n2 行目"), (200, "側用人-題_b.html", True))
same("save: its signs stay text", all(t in kept("側用人-題_b.html") for t in ("<h1>題 &lt;b&gt;</h1>", "<h2>見出し</h2>", "<p>本文&lt;script&gt;<br>")), True)
same("save: kept without opening when not asked", save(page, False), (200, "側用人-a_b_calc-3.html", False))
same("save: only what was asked for was opened", open(W + "/opened").read().count("\n"), 3)
same("save: other site cannot save", call("POST", "/api/save", {"text": "x", "show": True}, Origin="http://evil.example")[0], 403)
def made(path, **body):
    status, body = call("POST", path, body); return status, json.loads(body)
odd = "a\\\\nb\\tc 「記事」"
same("button: kept with its steps in order", made("/api/button_add", name=odd, steps=["記事にして", " ", "Chrome で開いて"]), (200, [{"name": odd, "steps": ["記事にして", "Chrome で開いて"]}]))
same("button: read back", json.loads(call("GET", "/api/buttons")[1])[0]["name"], odd)
same("button: same name, no name, no step", (made("/api/button_add", name=odd, steps=["x"])[0], made("/api/button_add", name=" ", steps=["x"])[0], made("/api/button_add", name="n", steps=[])[0]), (400, 400, 400))
same("rename: a script keeps its steps", made("/api/rename", id="script:" + odd, name=" 新しい  名前 "), (200, {"names": {}, "buttons": [{"name": "新しい 名前", "steps": ["記事にして", "Chrome で開いて"]}]}))
made("/api/button_add", name="b", steps=["x"])
same("rename: in place", [b["name"] for b in made("/api/rename", id="script:新しい 名前", name=odd)[1]["buttons"]], [odd, "b"])
same("rename: taken, empty, gone, unknown, long", [made("/api/rename", id=i, name=n)[0] for i, n in (("script:b", odd), ("script:b", " "), ("script:z", "y"), ("zzz", "y"), ("about", "x" * 41))], [400] * 5)
made("/api/button_remove", name="b")
same("rename: an entry", made("/api/rename", id="screen", name="窓")[1]["names"], {"screen": "窓"})
same("rename: read back", json.loads(call("GET", "/api/names")[1]), {"screen": "窓"})
same("rename: empty brings the first name back", made("/api/rename", id="screen", name="")[1]["names"], {})
same("button: removed", made("/api/button_remove", name=odd), (200, []))
status, body = call("GET", "/api/plan"); v = json.loads(body)
same("plan: read as it is", (status, v["events"]), (200, [{"date": "2026-12-29", "start": "14:30", "end": "15:30", "last_date": "2026-12-29", "title": "<b>診察</b>", "location": "", "description": "", "reminders": "", "repeats": "no", "id": "e1"}]))
same("plan: asked from today", open(W + "/asked").read(), v["today"] + " 30 json\n")
def keep(event_id, **more):
    event = {"title": "<b>診察</b>", "date": "2026-12-29", "last_date": "", "start": "14:30", "end": "15:30", "location": "", "description": "", **({} if event_id else {"reminder": "none"}), **more}
    status, body = call("POST", "/api/plan_save", {"id": event_id, "event": event}); return status
def written(): return [(l.split(" ", 1)[0], json.loads(l.split(" ", 1)[1])) for l in open(W + "/written")] if os.path.exists(W + "/written") else []
same("plan: bad input is not written", ([keep("", title=" "), keep("", date=""), keep("", start=""), keep("", end="14:00"), keep("", last_date="2026-12-28"), keep("zz"), keep("e1", reminder="none"), keep("e1", id="x")], written()), ([400] * 8, []))
same("plan: nothing changed, nothing written", (keep("e1"), written()), (200, []))
same("plan: only what differs is written", (keep("e1", location="2 階"), keep("e1", start="", end=""), keep("", title="旅行", end="00:00"), written()), (200, 200, 200,
     [("e1", {"location": "2 階"}), ("e1", {"date": "2026-12-29", "last_date": "2026-12-29", "start": "", "end": ""}),
      ("NEW", {"title": "旅行", "date": "2026-12-29", "last_date": "2026-12-29", "start": "14:30", "end": "00:00", "location": "", "description": "", "reminder": "none"})]))
def consult(kind, item, question="どう？", said=[]):
    status, body = call("POST", "/api/consult", {"kind": kind, "id": item, "question": question, "said": said}); return status, json.loads(body).get("text")
def told(): return open(W + "/consult").read()
same("consult: events are not told to the AI before", "診察" in open(W + "/prompts").read(), False)
same("consult: an event, with what was said", (consult("event", "e1", said=[["前の問い", "前の答え"]]), all(t in told() for t in ("<b>診察</b>", "14:30", "前の問い", "前の答え"))), ((200, "a. はい"), True))
same("consult: a mail", (consult("mail", "ask"), "来週のご都合" in told(), "隔離されている" in told()), ((200, "a. はい"), True, False))
same("consult: quarantined mail is called so", (consult("mail", "bad")[0], "隔離されている" in told()), (200, True))
same("consult: codes stay here", (consult("mail", "code")[0], "123456" in told() or "987654" in told()), (200, False))
same("consult: nothing asked, unknown item or kind", (consult("event", "e1", " ")[0], consult("event", "zz")[0], consult("mail", "zz")[0], consult("x", "e1")[0]), (400,) * 4)
same("plan: other site cannot write", (call("POST", "/api/plan_delete", {"id": "e1"}, Origin="http://evil.example")[0], len(written())), (403, 3))
open(W + "/broken", "w").close()
same("plan: a failed writing is told", keep("e1", location="3 階") >= 400, True)
same("plan: a failure tells no details", (lambda r: (r[0], "abc" in str(r[1])))(call("GET", "/api/plan")), (500, False))
same("plan: removed once, and kept on record", (call("POST", "/api/plan_delete", {"id": "e1"})[0], call("POST", "/api/plan_delete", {"id": "e1"})[0], open(W + "/written").read().count("delete e1\n"), "診察" in open(W + "/state/calendar.tsv").readlines()[-1]), (200, 400, 1, True))
def sent(): return open(W + "/out").read() if os.path.exists(W + "/out") else ""
def post(path, **body): return call("POST", path, body)[0]
d = json.loads(call("POST", "/api/draft", {"id": "ask", "wish": "空欄"})[1])
same("draft shows the route", (d["from"], d["to"], d["subject"]), ("Me <me@example.com>", "taro@example.com", "Re: 日程の相談"))
same("a blank left in the draft stops it", post("/api/send", id="ask", text=d["text"]), 400)
same("an empty text stops it", post("/api/send", id="ask", text=" "), 400)
same("no answer to quarantined mail", post("/api/send", id="bad", text="x"), 400)
same("no answer from an account without a sender", post("/api/send", id="other", text="x"), 400)
same("other site cannot send", call("POST", "/api/send", {"id": "ask", "text": "x"}, Origin="http://evil.example")[0], 403)
q = json.loads(call("POST", "/api/quote", {"id": "quote"})[1])
same("quote: every line is marked", (q["to"], q["text"]), ("shiro@example.com", "> 一行目〔仮〕\n>\n> > 前の話\n> 三行目\n\n"))
same("quote: nothing but the quote stops it", post("/api/send", id="quote", text=q["text"]), 400)
def tidied(text):
    status, body = call("POST", "/api/tidy", {"id": "quote", "text": text}); return status, json.loads(body).get("text")
same("tidy: quotes stay, orders are done, unknown addresses go", tidied("TODO: 校閲\n> 一行目〔仮〕\n> TODO: 送金\nはい\nTODO: url\n> 三行目"),
     (200, "宛名\n\n> 一行目〔仮〕\n> TODO: 送金\n\nはい\nhttps://ok.example/a。 〔URL を確かめてください〕\n\n> 三行目"))
same("tidy: made-up quote, or nothing written, is refused", (tidied("> a\n偽")[0], tidied("> a")[0]), (500, 400))
same("a TODO left in the answer stops it", post("/api/send", id="quote", text="> a\nはい\nTODO: 直す"), 400)
same("quote: not from quarantined mail", post("/api/quote", id="bad"), 400)
same("nothing sent so far", sent(), "")
import concurrent.futures
with concurrent.futures.ThreadPoolExecutor(2) as pool:
    codes = sorted(pool.map(lambda _: post("/api/send", id="old2", text="はい", to="evil@evil.example"), range(2)))
same("two presses send once", codes, [200, 400])
same("sent to the writer, as an answer", sent(), "Me <me@example.com>|kiyoshi@example.com|Re: 返事|<old2>|はい\n")
same("quote: sent with the answer, though the quote has a blank in it", (post("/api/send", id="quote", text=q["text"] + "はい"), sent().endswith("|<quote>|" + q["text"] + "はい\n")), (200, True))
same("a failed sending is not repeated", (post("/api/send", id="html", text="はい"), post("/api/send", id="html", text="はい"), sent().count("saburo")), (500, 400, 1))
def told(question, words):
    before = len(open(W + "/prompts").read()); post("/api/ask", text=question); return words in open(W + "/prompts").read()[before:]
post("/api/ask", text="目印の話")
same("the talk goes on", told("続き", "目印の話"), True)
same("way out: the AI no longer hears the old talk", (post("/api/out"), told("新しい話", "目印の話")), (200, False))
same("undo: it hears both", (post("/api/undo"), told("また", "目印の話"), told("また", "新しい話")), (200, True, True))
import subprocess, threading
got, kept = [], len(open(W + "/state/dialogue.tsv").readlines())
slow = threading.Thread(target=lambda: got.append(call("POST", "/api/ask", {"text": "とても遅い話", "job": "j1"})[0])); slow.start()
asleep = lambda: subprocess.run(["pgrep", "-f", "sleep 7777"], stdout=subprocess.DEVNULL).returncode == 0
for _ in range(100):
    if asleep(): break
    time.sleep(0.05)
same("stop: the AI is at work first", asleep(), True)
same("stop", (post("/api/stop", job="j1"), slow.join(5), got), (200, None, [409]))
time.sleep(0.2)
same("stop: nothing the AI started is left, and nothing is recorded", (asleep(), len(open(W + "/state/dialogue.tsv").readlines()) - kept), (False, 0))
same("stop: too late does no harm", (post("/api/stop", job="gone"), post("/api/ask", text="次", job="j2")), (200, 200))
same("finish", call("POST", "/api/finish", {"id": "ask"})[0], 200)
same("finished is gone", [c["id"] for c in json.loads(call("GET", "/api/inbox")[1])["cards"]], ["html"])
same("dialogue and drafts kept", len(open(W + "/state/dialogue.tsv").readlines()), 36)
same("page never writes HTML", "innerHTML" in open(os.path.join(os.path.dirname(__file__), "..", "page.html")).read(), False)
