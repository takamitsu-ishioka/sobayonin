"""The same mail with no sender, links, calendar or browser set. Called only by run.sh."""
import http.client, json, sys, time
W, PORT = sys.argv[1], int(sys.argv[2])
def call(method, path, body=None):
    c = http.client.HTTPConnection("127.0.0.1", PORT, timeout=20)
    c.request(method, path, None if body is None else json.dumps(body), {"Content-Type": "application/json"} if body is not None else {})
    r = c.getresponse(); return r.status, json.loads(r.read())
def same(name, got, want):
    print(("ok   " if got == want else "FAIL ") + "NONE: " + name + ("" if got == want else ": got %r, want %r" % (got, want)))
    if got != want: sys.exit(1)
v = {}
for _ in range(100):
    try:
        v = call("GET", "/api/inbox")[1]
        if v["state"] in ("ready", "error"): break
    except OSError: pass
    time.sleep(0.1)
same("mail is still picked", (v["state"], len(v["cards"]) > 0), ("ready", True))
same("no calendar, and no card can be answered", (v["calendar"], any(c["reply"] for c in v["cards"])), (False, False))
same("the calendar says why", call("GET", "/api/plan"), (500, {"error": "カレンダーは、使わない設定になっています"}))
same("sending is refused", call("POST", "/api/send", {"id": v["cards"][0]["id"], "text": "x"})[0], 400)
status, kept = call("POST", "/api/save", {"text": "<!doctype html><html><head><title>n</title></head><body>x</body></html>", "show": True})
same("a page is kept but not opened", (status, kept["opened"]), (200, False))
same("talk with the AI works", call("POST", "/api/ask", {"text": "血圧計は？"})[0], 200)
