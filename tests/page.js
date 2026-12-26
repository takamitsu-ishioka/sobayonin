// Run page.html's script with stand-in page parts, and press its buttons. No browser, no network. Called by run.sh.
"use strict";
const fs = require("fs"), assert = require("assert");
class El {
  constructor(tag) { this.tag = tag; this.kids = []; this.text = ""; this.value = ""; this.parent = null; }
  set textContent(t) { this.kids = []; this.text = t; }
  get textContent() { return this.text + this.kids.map(k => typeof k === "string" ? k : k.textContent).join(""); }
  put(list, front) { for (const k of list) if (k instanceof El) { k.remove(); k.parent = this; } this.kids = front ? [...list, ...this.kids] : [...this.kids, ...list]; }
  append(...k) { this.put(k); } prepend(...k) { this.put(k, true); } after(...k) { const p = this.parent; p.put(k); p.kids = p.kids.filter(x => !k.includes(x)); p.kids.splice(p.kids.indexOf(this) + 1, 0, ...k); }
  replaceChildren(...k) { this.kids = []; this.text = ""; this.put(k); }
  remove() { if (this.parent) this.parent.kids = this.parent.kids.filter(k => k !== this); this.parent = null; }
  all(tag) { return this.kids.filter(k => k instanceof El).flatMap(k => [...(k.tag === tag ? [k] : []), ...k.all(tag)]); }
  querySelector(tag) { return this.all(tag)[0]; }
  setAttribute() {} focus() {} scrollIntoView() {}
}
El.prototype.cloneNode = function () { return new El(this.tag); };
El.prototype.play = () => {}; El.prototype.getContext = () => ({drawImage() {}}); El.prototype.toDataURL = () => "data:image/jpeg;base64,PIC";
let onkey;
const ids = {}, calls = [];
global.window = global;
let stopped = 0, refuse = true, small = null;
const track = {stop() { stopped++; }}, stream = {getTracks: () => [track], getVideoTracks: () => [track]};
Object.defineProperty(global, "navigator", {value: {mediaDevices: {getDisplayMedia: async () => stream}}, configurable: true});
global.documentPictureInPicture = {requestWindow: async () => {
  if (refuse) { refuse = false; throw new Error("needs a press"); }
  return small = {document: {head: new El("head"), body: new El("body")}, addEventListener(_, f) { this.gone = f; }, close() { this.gone(); }};
}};
global.document = {getElementById: i => ids[i] ||= new El("div"), createElement: t => new El(t), createElementNS: (_, t) => new El(t), querySelector: t => new El(t), addEventListener: (_, f) => { onkey = f; }};
const mk = (id, more) => ({id, who: id, from: id, subject: "件名", account: "a", when: "2026-12-26T08:00:00+0900", ask: "返す", suspicious: false, ...more});
let cards = [mk("one"), mk("two")], fail = false;
global.fetch = async (path, o) => {
  const body = o.body && JSON.parse(o.body); calls.push([path, body]);
  if (path === "/api/send" && fail) return {ok: false, json: async () => ({error: "だめ"})};
  if (path === "/api/send" || path === "/api/finish") cards = cards.filter(c => c.id !== body.id);
  const answer = path === "/api/inbox" ? {state: "ready", cards, read: 2, suspicious: 0, latest: "2026-12-26T08:00:00+0900", seconds: 1}
    : path === "/api/ask" ? {text: "答え", cards: [mk("bad", {suspicious: true})]}
    : path === "/api/look" ? {kind: "do", text: "「終了」を押してください", where: "右端", avoid: "", final: true}
    : path === "/api/guide" ? {tree: {ask: "使っていますか？", unsure: "画面を見る", yes: {do: ["入れる", "登録する"]}, no: {nothing: "対象外"}}, deadline: "3月", deadline_found: false}
    : {from: "me", to: "you", subject: "Re: 件名", text: "下書き"};
  return {ok: true, json: async () => answer};
};
new Function(fs.readFileSync(__dirname + "/../page.html", "utf8").match(/<script>([\s\S]*)<\/script>/)[1])();
const rest = () => new Promise(r => setTimeout(r, 20));
const button = (box, name) => box.all("button").find(b => b.textContent === name);
const sends = () => calls.filter(c => c[0] === "/api/send");
(async () => {
  await rest();
  const [one, two] = ids.cards.all("article");
  const shown = () => ["message", "screen"].filter(i => !ids["pane-" + i].hidden).join();
  assert.equal(shown(), "message"); assert.equal(ids.nav.textContent, "メッセージ2画面");
  button(ids.nav, "画面").onclick(); assert.equal(shown(), "screen"); ids.nav.all("button")[0].onclick(); assert.equal(shown(), "message");
  assert.deepEqual(one.all("button").map(b => b.textContent), ["原文を見せて", "何をすればいい？", "返信したい", "片付いた"]);
  assert.equal(one.all("svg").length, 4, "every button on a card has an icon");
  await button(one, "原文を見せて").onclick(); await button(one, "閉じる").onclick(); assert(button(one, "原文を見せて"));
  await button(two, "原文を見せて").onclick();
  await button(two, "何をすればいい？").onclick();
  const place = (box, cls) => box.kids.findIndex(k => k.className === cls), text = box => box.kids.findIndex(k => k.tag === "pre");
  assert(place(two, "guide") > 0 && place(two, "guide") < text(two), "the question appears above the open mail text");
  const guide = () => two.all("div").find(d => d.className === "guide");
  assert(guide().textContent.startsWith("使っていますか？")); assert(!guide().textContent.includes("入れる"), "only one thing at a time");
  button(guide(), "分からない").onclick(); assert(guide().textContent.startsWith("画面を見る")); button(guide(), "戻る").onclick();
  button(guide(), "いいえ").onclick(); assert(guide().textContent.startsWith("することは、ありません")); button(guide(), "戻る").onclick();
  button(guide(), "はい").onclick(); assert(guide().textContent.startsWith("入れるあなたにしてほしいこと（側用人は、代わりにできません）期限: 3月（原文で確かめられません")); assert(!button(guide(), "片付いた"));
  button(guide(), "できた").onclick(); assert(guide().textContent.startsWith("登録する")); assert(button(guide(), "片付いた"));
  button(guide(), "画面を見て教えて").onclick(); assert.equal(ids.look.querySelector("textarea").value, "登録する（件名）"); assert.equal(shown(), "screen", "asking about a screen moves there"); button(ids.look, "戻る").onclick();
  for (let i = 0; i < 3; i++) button(guide(), "戻る").onclick();
  assert(!guide(), "back from the first step closes");
  await button(one, "原文を見せて").onclick();
  button(one, "返信したい").onclick();
  assert(place(one, "reply") > 0 && place(one, "reply") < text(one), "the answer box appears above the open mail text");
  one.querySelector("textarea").value = "詳細希望";
  await button(one, "文案を作って").onclick();
  assert.deepEqual(calls.at(-1), ["/api/draft", {id: "one", wish: "詳細希望"}]);
  assert(one.textContent.includes("宛先: you")); assert.equal(sends().length, 0);
  button(one, "戻る").onclick(); assert.equal(one.querySelector("textarea").value, "詳細希望");
  await button(one, "文案を作って").onclick();
  one.querySelector("textarea").value = "直した本文";
  await button(two, "片付いた").onclick();
  assert.equal(one.querySelector("textarea").value, "直した本文", "finishing another mail keeps the draft");
  fail = true; await button(one, "送って").onclick();
  assert(one.textContent.includes("だめ")); assert.equal(one.querySelector("textarea").value, "直した本文");
  fail = false; await button(one, "送って").onclick(); await rest();
  assert.deepEqual(sends().at(-1)[1], {id: "one", text: "直した本文"});
  assert(one.textContent.includes("送りました")); assert(!button(one, "送って"));
  assert.equal(ids.head.textContent, "返事が要るものは、ありません");
  button(ids.look, "画面を見て教えて").onclick();
  await button(ids.look, "次へ").onclick(); assert(ids.look.textContent.includes("ひとこと書いて"));
  const t = ids.look.querySelector("textarea"); t.tagName = "TEXTAREA"; let held = 0;
  const tab = more => onkey({key: "Tab", target: t, preventDefault() { held++; }, ...more});
  tab({shiftKey: true}); assert.equal(t.value, "");
  tab(); assert.equal(t.value, "プライムを解約したい"); tab(); assert.equal(held, 1, "Tab moves on once there is text");
  t.value = "解約したい";
  await button(ids.look, "次へ").onclick(); await rest();
  await button(ids.look, "小さな窓を出して").onclick();
  assert(!calls.some(c => c[0] === "/api/look"), "nothing is sent before a press");
  const next = button(small.document.body, "次は？");
  await next.onclick(); assert(small.document.body.textContent.includes("まだ写っていません"));
  Object.assign(small.document.body.querySelector("video"), {videoWidth: 3136, videoHeight: 1000});
  await next.onclick();
  assert.deepEqual(calls.at(-1)[1], {goal: "解約したい", steps: [], picture: "PIC"});
  await next.onclick(); assert.deepEqual(calls.at(-1)[1].steps, ["「終了」を押してください"], "earlier steps are told");
  assert(small.document.body.textContent.includes("右端")); assert(small.document.body.textContent.includes("取り消せないかもしれません"));
  button(small.document.body, "終わりにして").onclick(); assert.equal(stopped, 1); assert(button(ids.look, "画面を見て教えて"));
  ids.text.value = "怪しいのは？"; await ids.form.onsubmit({preventDefault() {}});
  assert(ids.talk.textContent.includes("詐欺の疑い")); assert(!button(ids.talk, "何をすればいい？")); assert(!button(ids.talk, "返信したい"), "no reply button on quarantined mail");
  console.log("ok   page: write, go back, fix, fail, send");
})().catch(e => { console.log("FAIL page: " + e.message); process.exit(1); });
