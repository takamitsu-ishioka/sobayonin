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
def sent(): return open(W + "/out").read() if os.path.exists(W + "/out") else ""
def post(path, **body): return call("POST", path, body)[0]
d = json.loads(call("POST", "/api/draft", {"id": "ask", "wish": "空欄"})[1])
same("draft shows the route", (d["from"], d["to"], d["subject"]), ("Me <me@example.com>", "taro@example.com", "Re: 日程の相談"))
same("a blank left in the draft stops it", post("/api/send", id="ask", text=d["text"]), 400)
same("an empty text stops it", post("/api/send", id="ask", text=" "), 400)
same("no answer to quarantined mail", post("/api/send", id="bad", text="x"), 400)
same("no answer from an account without a sender", post("/api/send", id="other", text="x"), 400)
same("other site cannot send", call("POST", "/api/send", {"id": "ask", "text": "x"}, Origin="http://evil.example")[0], 403)
same("nothing sent so far", sent(), "")
import concurrent.futures
with concurrent.futures.ThreadPoolExecutor(2) as pool:
    codes = sorted(pool.map(lambda _: post("/api/send", id="old2", text="はい", to="evil@evil.example"), range(2)))
same("two presses send once", codes, [200, 400])
same("sent to the writer, as an answer", sent(), "Me <me@example.com>|kiyoshi@example.com|Re: 返事|<old2>|はい\n")
same("a failed sending is not repeated", (post("/api/send", id="html", text="はい"), post("/api/send", id="html", text="はい"), sent().count("saburo")), (500, 400, 1))
same("finish", call("POST", "/api/finish", {"id": "ask"})[0], 200)
same("finished is gone", [c["id"] for c in json.loads(call("GET", "/api/inbox")[1])["cards"]], ["html"])
same("dialogue and drafts kept", len(open(W + "/state/dialogue.tsv").readlines()), 6)
same("page never writes HTML", "innerHTML" in open(os.path.join(os.path.dirname(__file__), "..", "page.html")).read(), False)
