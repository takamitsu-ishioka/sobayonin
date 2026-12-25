// Run page.html's script with stand-in page parts, and press its buttons. No browser, no network. Called by run.sh.
"use strict";
const fs = require("fs"), assert = require("assert");
class El {
  constructor(tag) { this.tag = tag; this.kids = []; this.text = ""; this.value = ""; this.parent = null; }
  set textContent(t) { this.kids = []; this.text = t; }
  get textContent() { return this.text + this.kids.map(k => typeof k === "string" ? k : k.textContent).join(""); }
  put(list, front) { for (const k of list) if (k instanceof El) { k.remove(); k.parent = this; } this.kids = front ? [...list, ...this.kids] : [...this.kids, ...list]; }
  append(...k) { this.put(k); } prepend(...k) { this.put(k, true); } after(...k) { this.parent.put(k); }
  replaceChildren(...k) { this.kids = []; this.text = ""; this.put(k); }
  remove() { if (this.parent) this.parent.kids = this.parent.kids.filter(k => k !== this); this.parent = null; }
  all(tag) { return this.kids.filter(k => k instanceof El).flatMap(k => [...(k.tag === tag ? [k] : []), ...k.all(tag)]); }
  querySelector(tag) { return this.all(tag)[0]; }
  setAttribute() {} focus() {} scrollIntoView() {}
}
const ids = {}, calls = [];
global.document = {getElementById: i => ids[i] ||= new El("div"), createElement: t => new El(t)};
const mk = (id, more) => ({id, who: id, from: id, subject: "件名", account: "a", when: "2026-12-26T08:00:00+0900", ask: "返す", suspicious: false, ...more});
let cards = [mk("one"), mk("two")], fail = false;
global.fetch = async (path, o) => {
  const body = o.body && JSON.parse(o.body); calls.push([path, body]);
  if (path === "/api/send" && fail) return {ok: false, json: async () => ({error: "だめ"})};
  if (path === "/api/send" || path === "/api/finish") cards = cards.filter(c => c.id !== body.id);
  const answer = path === "/api/inbox" ? {state: "ready", cards, read: 2, suspicious: 0, latest: "2026-12-26T08:00:00+0900", seconds: 1}
    : path === "/api/ask" ? {text: "答え", cards: [mk("bad", {suspicious: true})]}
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
  assert.deepEqual(one.all("button").map(b => b.textContent), ["原文を見る", "何をすればいい？", "返信する", "片付いた"]);
  await button(two, "何をすればいい？").onclick();
  const guide = () => two.all("div").find(d => d.className === "guide");
  assert(guide().textContent.startsWith("使っていますか？")); assert(!guide().textContent.includes("入れる"), "only one thing at a time");
  button(guide(), "分からない").onclick(); assert(guide().textContent.startsWith("画面を見る")); button(guide(), "戻る").onclick();
  button(guide(), "いいえ").onclick(); assert(guide().textContent.startsWith("することは、ありません")); button(guide(), "戻る").onclick();
  button(guide(), "はい").onclick(); assert(guide().textContent.startsWith("入れる期限: 3月（原文で確かめられません")); assert(!button(guide(), "片付いた"));
  button(guide(), "できた").onclick(); assert(guide().textContent.startsWith("登録する")); assert(button(guide(), "片付いた"));
  for (let i = 0; i < 3; i++) button(guide(), "戻る").onclick();
  assert(!guide(), "back from the first step closes");
  button(one, "返信する").onclick(); one.querySelector("textarea").value = "詳細希望";
  await button(one, "文案を作る").onclick();
  assert.deepEqual(calls.at(-1), ["/api/draft", {id: "one", wish: "詳細希望"}]);
  assert(one.textContent.includes("宛先: you")); assert.equal(sends().length, 0);
  button(one, "戻る").onclick(); assert.equal(one.querySelector("textarea").value, "詳細希望");
  await button(one, "文案を作る").onclick();
  one.querySelector("textarea").value = "直した本文";
  await button(two, "片付いた").onclick();
  assert.equal(one.querySelector("textarea").value, "直した本文", "finishing another mail keeps the draft");
  fail = true; await button(one, "送る").onclick();
  assert(one.textContent.includes("だめ")); assert.equal(one.querySelector("textarea").value, "直した本文");
  fail = false; await button(one, "送る").onclick(); await rest();
  assert.deepEqual(sends().at(-1)[1], {id: "one", text: "直した本文"});
  assert(one.textContent.includes("送りました")); assert(!button(one, "送る"));
  assert.equal(ids.head.textContent, "返事が要るものは、ありません");
  ids.text.value = "怪しいのは？"; await ids.form.onsubmit({preventDefault() {}});
  assert(ids.talk.textContent.includes("詐欺の疑い")); assert(!button(ids.talk, "何をすればいい？")); assert(!button(ids.talk, "返信する"), "no reply button on quarantined mail");
  console.log("ok   page: write, go back, fix, fail, send");
})().catch(e => { console.log("FAIL page: " + e.message); process.exit(1); });
