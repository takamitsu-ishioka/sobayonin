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
  querySelectorAll(c) { return this.all("button").filter(b => "." + b.className === c); }
  querySelector(tag) { return tag[0] === "." ? this.kids.flatMap(k => k instanceof El ? [k, ...["div"].flatMap(t => k.all(t))] : []).find(k => "." + k.className === tag) : this.all(tag)[0]; }
  setAttribute() {} select() {} setSelectionRange() {} focus() {} scrollIntoView() {}
}
El.prototype.cloneNode = function () { return new El(this.tag); };
El.prototype.play = () => {}; let scene = 0;
El.prototype.getContext = () => ({drawImage() {}, getImageData: () => ({data: Array(400).fill(scene)})}); El.prototype.toDataURL = () => "data:image/jpeg;base64,PIC";
let onkey, onstop, hang = null, let_go;
const store = {}; Object.defineProperty(global, "localStorage", {configurable: true, value: new Proxy(store, {get: (o, k) => ({getItem: k => k in o ? o[k] : null, setItem: (k, v) => { o[k] = String(v); }, removeItem: k => { delete o[k]; }})[k] || o[k]})});
let height = 0; global.scrollTo = (x, y) => { height = y; }; global.addEventListener = () => {};
const ids = {}, calls = [], named = [];
global.window = global;
let stopped = 0, refuse = true, small = null;
const track = {stop() { stopped++; }}, stream = {getTracks: () => [track], getVideoTracks: () => [track]};
Object.defineProperty(global, "navigator", {value: {mediaDevices: {getDisplayMedia: async () => stream}}, configurable: true});
global.DOMParser = class { parseFromString(t) { return {body: {textContent: t.replace(/<[^>]*>/g, "")}}; } };
global.documentPictureInPicture = {requestWindow: async () => {
  if (refuse) { refuse = false; throw new Error("needs a press"); }
  return small = {document: {head: new El("head"), body: new El("body"), addEventListener() {}}, addEventListener(_, f) { this.gone = f; }, close() { this.gone(); }};
}};
global.document = {getElementById: i => ids[i] ||= new El("div"), createElement: t => new El(t), createElementNS: (_, t) => new El(t), querySelector: t => new El(t), addEventListener: (_, f, first) => { first ? onstop = f : onkey = f; }};
const mk = (id, more) => ({id, who: id, from: id, subject: "件名", account: "a", when: "2026-12-26T08:00:00+0900", ask: "返す", suspicious: false, ...more});
let cards = [mk("one"), mk("two")], fail = false, calendar = true;
global.fetch = async (path, o) => {
  const body = o.body && JSON.parse(o.body); const {job, ...said} = body || {}; calls.push([path, body && said]); named.push(job);
  if (path === "/api/send" && fail) return {ok: false, json: async () => ({error: "だめ"})};
  if (path === "/api/send" || path === "/api/finish") cards = cards.filter(c => c.id !== body.id);
  if (hang === path) await new Promise(r => { let_go = r; });
  const answer = path === "/api/inbox" ? {calendar, state: "ready", cards, read: 2, suspicious: 0, latest: "2026-12-26T08:00:00+0900", seconds: 1}
    : path === "/api/ask" ? {text: "答え", cards: [mk("bad", {suspicious: true})]}
    : path === "/api/consult" ? {text: "着替え"} : path === "/api/plan" ? {today: "2026-12-31", days: 30, events: [{date: "2026-12-30", start: "", end: "", last_date: "2027-01-02", title: "旅行", location: "", description: "<b>宿</b><br>朝食", reminders: "07:00", repeats: "yes", id: "t"}, {date: "2027-01-01", start: "08:00", end: "09:00", last_date: "2027-01-01", title: "空港", location: "成田", description: "長".repeat(61), reminders: "default", repeats: "no", id: "k"}]}
    : path === "/api/names" ? {} : path === "/api/rename" ? {names: body.id.startsWith("script:") ? {} : {[body.id]: body.name}, buttons: body.id.startsWith("script:") ? [{name: body.name, steps: ["記事にして", "Chrome で開いて"]}] : []}
    : path === "/api/buttons" ? [] : path === "/api/button_add" ? [body] : path === "/api/button_remove" ? [] : path === "/api/save" ? {name: "n.txt", folder: "Downloads", opened: body.show} : path === "/api/see" ? {text: "見つからない", more: body.pictures.length < 3} : path === "/api/look" ? {kind: "do", text: "「終了」を押してください", where: "右端", avoid: "", final: true}
    : path === "/api/guide" ? {tree: {ask: "使っていますか？", unsure: "画面を見る", yes: {do: ["入れる", "登録する"]}, no: {nothing: "対象外"}}, deadline: "3月", deadline_found: false}
    : path === "/api/tidy" ? {from: "me", to: "you", subject: "Re: 件名", text: "整った", said: "直しました"} : {from: "me", to: "you", subject: "Re: 件名", text: "下書き"};
  return {ok: true, json: async () => answer};
};
const load = () => new Function(fs.readFileSync(__dirname + "/../page.html", "utf8").match(/<script>([\s\S]*)<\/script>/)[1])();
load();
const rest = () => new Promise(r => setTimeout(r, 20));
const button = (box, name) => box.all("button").find(b => b.textContent === name);
const sends = () => calls.filter(c => c[0] === "/api/send");
(async () => {
  await rest();
  const [one, two] = ids.cards.all("article");
  const shown = () => ["message", "plan", "screen", "about"].filter(i => !ids["pane-" + i].hidden).join();
  assert.equal(shown(), "message"); assert.equal(ids.tree.textContent, "メッセージ2予定画面▾側用人に画面を見せるあなたが作ったスクリプト意見・質問▾作者へJibunDev SNSAbout 側用人");
  assert.equal(ids.tree.all("svg").length, 18, "every entry has an icon and a pen");
  button(ids.tree, "画面▾").onclick(); assert(ids.tree.textContent.includes("画面▸意見")); button(ids.tree, "画面▸").onclick(); assert(button(ids.tree, "側用人に画面を見せる"));
  button(ids.tree, "予定").onclick(); assert.equal(shown(), "plan"); await rest();
  const trio = "詳しく見たい直したい消したいAI と相談";
  assert.equal(ids.plan.textContent, "Google カレンダーの、今日から 30 日分です今日 12/31（木）この日に足したい終日旅行メモ: 宿 朝食12/30（水） から 1/2（土） まで" + trio + "明日 1/1（金）この日に足したい08:00–09:00空港場所: 成田メモ: " + "長".repeat(60) + "…" + trio);
  const put = ids["pane-plan"]; put.append(document.getElementById("plan-new"), ids.plan);
  button(ids.plan, "詳しく見たい").onclick(); assert(ids.plan.textContent.includes("知らせ: 7 時間前（終日なら、前の日の 17:00）くり返し: あり")); button(ids.plan, "閉じる").onclick();
  button(ids.plan, "直したい").onclick(); assert.equal(put.querySelector("textarea").value, "宿\n朝食"); button(ids.plan, "戻る").onclick();
  button(ids.plan, "消したい").onclick(); assert(ids.plan.textContent.includes("この 1 回だけ")); assert(!calls.some(c => c[0] === "/api/plan_delete"), "asks first");
  await button(ids.plan, "消して").onclick(); assert(calls.some(c => c[0] === "/api/plan_delete" && c[1].id === "t")); assert(ids.plan.textContent.startsWith("12/30（水）の「旅行」を消しました。"));
  button(ids.plan, "直したい").onclick(); const boxes = () => put.all("input"); assert.deepEqual(boxes().map(i => i.value), ["旅行", "2026-12-30", "", "", "2027-01-02", ""]);
  const reads = () => calls.filter(c => c[0] === "/api/plan").length, r0 = reads(); ids.tree.all("button")[0].onclick(); button(ids.tree, "予定").onclick(); assert.equal(reads(), r0, "a form being filled in survives"); boxes()[5].value = "箱根";
  await button(ids.plan, "これに直して").onclick(); assert.deepEqual(calls.at(-2), ["/api/plan_save", {id: "t", event: {title: "旅行", date: "2026-12-30", start: "", end: "", last_date: "2027-01-02", location: "箱根", description: "<b>宿</b><br>朝食"}}]);
  const talk = async q => { ids.plan.querySelector("textarea").value = q; await button(ids.plan, "聞いて").onclick(); };
  button(ids.plan, "AI と相談").onclick(); const c0 = calls.length; await talk(" "); assert.equal(calls.length, c0, "nothing is told before a question");
  await talk("準備は？"); assert(ids.plan.textContent.includes("準備は？着替え")); button(ids.plan, "閉じる").onclick(); button(ids.plan, "AI と相談").onclick(); assert(ids.plan.textContent.includes("着替え"), "closing does not forget");
  await talk("ほかは？"); assert.deepEqual(calls.at(-1)[1], {kind: "event", id: "t", question: "ほかは？", said: calls.at(-1)[1].said}); assert.equal(calls.at(-1)[1].said[0][0], "準備は？"); button(ids.plan, "閉じる").onclick();
  ids["plan-add"].onclick(); assert.equal(boxes()[1].value, "2026-12-31"); boxes()[0].value = "買い物"; await button(put, "足して").onclick();
  assert.equal(calls.at(-2)[1].id, ""); assert.equal(calls.at(-2)[1].event.reminder, "none"); assert(ids.plan.textContent.startsWith("12/31（木）の「買い物」を足しました。")); assert.equal(ids["plan-add"].hidden, false);
  ids.tree.all("button")[0].onclick();
  const opened = []; window.open = (...a) => opened.push(a.join()); button(ids.tree, "作者へ").onclick(); button(ids.tree, "JibunDev SNS").onclick();
  assert.deepEqual(opened, ["https://jibundev.starship.jp/author.html,_blank,noopener", "https://github.com/takamitsu-ishioka/jibundev/discussions,_blank,noopener"]); assert.equal(shown(), "message");
  button(ids.tree, "About 側用人").onclick(); assert.equal(shown(), "about");
  const pen = name => { const all = ids.tree.all("button"); all[all.indexOf(button(ids.tree, name)) + 1].onclick(); return ids.tree.querySelector("input"); };
  const key = (box, k, more) => box.onkeydown({key: k, preventDefault() {}, ...more});
  let field = pen("About 側用人"); field.value = "側用人とは"; const quiet = calls.length;
  key(field, "Enter", {isComposing: true}); key(field, "Escape"); assert.equal(calls.length, quiet, "Escape keeps the old name"); assert(button(ids.tree, "About 側用人"));
  field = pen("About 側用人"); field.value = "側用人とは"; await key(field, "Enter"); assert.deepEqual(calls.at(-1), ["/api/rename", {id: "about", name: "側用人とは"}]);
  assert(button(ids.tree, "側用人とは")); assert.equal(ids["title-about"].textContent, "側用人とは");
  navigator.mediaDevices.getDisplayMedia = async () => { throw new Error("cancelled"); };
  await button(ids.tree, "側用人に画面を見せる").onclick(); assert(ids.look.textContent.includes("何も選ばれませんでした")); assert.equal(shown(), "screen"); ids.tree.all("button")[0].onclick(); assert.equal(shown(), "message");
  assert.deepEqual(one.all("button").map(b => b.textContent), ["原文を見せて", "何をすればいい？", "返信したい", "引用して返信したい", "AI と相談", "片付いた"]);
  assert.equal(one.all("svg").length, 6, "every button on a card has an icon");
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
  navigator.mediaDevices.getDisplayMedia = async () => stream;
  await button(guide(), "画面を見て教えて").onclick(); assert.equal(shown(), "screen", "asking about a screen moves there");
  await button(ids.look, "小さな窓を出して").onclick(); assert(small.document.body.textContent.includes("したいこと: 登録する（件名）"));
  button(small.document.body, "終わりにして").onclick(); assert.equal(stopped, 1);
  for (let i = 0; i < 3; i++) button(guide(), "戻る").onclick();
  assert(!guide(), "back from the first step closes");
  await button(one, "原文を見せて").onclick();
  await button(one, "引用して返信したい").onclick(); assert.deepEqual(calls.at(-1), ["/api/quote", {id: "one"}]);
  assert.equal(one.querySelector("textarea").value, "下書き"); one.querySelector("textarea").value = "TODO: 直す"; await button(one, "整えて").onclick();
  assert.deepEqual(calls.at(-1), ["/api/tidy", {id: "one", text: "TODO: 直す"}]); assert.equal(one.querySelector("textarea").value, "整った"); assert(one.textContent.includes("直しました")); assert.equal(sends().length, 0);
  await button(one, "整える前に戻したい").onclick(); assert.equal(one.querySelector("textarea").value, "TODO: 直す"); assert(!button(one, "整える前に戻したい"));
  assert(button(one, "送って")); button(one, "戻る").onclick(); assert(!one.querySelector("textarea"), "back closes the quote");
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
  await button(ids.tree, "側用人に画面を見せる").onclick();
  const win = small.document.body, sent = path => calls.filter(c => c[0] === path);
  assert(win.textContent.includes("これを、どうしたいですか？")); assert(!sent("/api/look").length && !sent("/api/see").length, "nothing is sent before a press");
  button(win, "怪しくない？").onclick(); await rest(); assert(win.textContent.includes("まだ写っていません"));
  Object.assign(win.querySelector("video"), {videoWidth: 3136, videoHeight: 1000});
  button(win, "もう一度").onclick(); await rest(); assert.deepEqual(calls.at(-1), ["/api/see", {question: "怪しくない？", said: [], pictures: ["PIC"]}]);
  button(win, "スクロールして見せる").onclick();
  for (scene of [50, 100, 150]) await new Promise(r => setTimeout(r, 1100));
  assert(win.textContent.includes("4 枚見ました"), win.textContent); assert.equal(sent("/api/see").length, 1, "nothing is sent while scrolling");
  button(win, "見せ終わった").onclick(); await rest();
  assert.equal(calls.at(-1)[1].question, "怪しくない？", "the same wish is asked again by itself"); assert.equal(calls.at(-1)[1].pictures.length, 4);
  assert.deepEqual(calls.at(-1)[1].said, [["怪しくない？", "見つからない"]]);
  const say = async words => { button(win, "続けて頼みたい").onclick(); win.querySelector("textarea").value = words; button(win, "次へ").onclick(); await rest(); };
  await button(win, "ファイルに保存したい").onclick(); assert.deepEqual(calls.at(-1), ["/api/save", {text: "見つからない", show: false}]);
  assert(win.textContent.includes("保存しましたDownloads フォルダーの n.txt")); let asked = sent("/api/see").length;
  for (const words of ["chromeで開いてください。", "chromeで表示して", "fileに保存してchromeで開いて", "ブラウザーで見せて"]) {
    await say(words); assert.deepEqual(calls.at(-1), ["/api/save", {text: "見つからない", show: true}], words);
    assert(win.textContent.includes("Chrome で開きました")); assert(!win.textContent.includes("見つからない"), "the text is not shown instead");
  }
  assert.equal(sent("/api/see").length, asked, "opening what is already made needs no new answer");
  await say("英語にして Chrome で開いて"); assert.equal(sent("/api/see").length, asked + 1); assert.equal(calls.at(-1)[0], "/api/save");
  await say("保存しないで、短くして"); assert.equal(calls.at(-1)[0], "/api/see", "no file unless asked");
  button(win, "続けて頼みたい").onclick(); win.querySelector("textarea").value = "短くして"; button(win, "次へ").onclick(); await rest();
   assert.equal(calls.at(-1)[1].pictures.length, 4, "an unchanged screen is not kept twice");
  assert(win.textContent.includes("見つからない")); button(win, "戻る").onclick();
  // The wishes of this session become a button, and the button does them again.
  button(win, "ボタンにしたい").onclick();
  const box = () => win.querySelector("textarea");
  assert.deepEqual(box().value.split("\n").slice(0, 3), ["スクロールして見せる", "怪しくない？", "ファイルに保存して"], box().value);
  box().value = "記事にして\nChrome で開いて"; button(win, "次へ").onclick(); await rest();
  box().value = "記事を開く"; button(win, "次へ").onclick(); await rest();
  assert.deepEqual(calls.at(-1), ["/api/button_add", {name: "記事を開く", steps: ["記事にして", "Chrome で開いて"]}]);
  assert(win.textContent.includes("ボタンを作りました")); assert(button(ids.tree, "記事を開く"));
  await button(ids.tree, "記事を開く").onclick(); await rest();
  const again = small.document.body; assert(again !== win);
  Object.assign(again.querySelector("video"), {videoWidth: 100, videoHeight: 100});
  const before = calls.length; button(again, "始めて").onclick(); await rest();
  assert.equal(calls[before][1].question, "記事にして"); assert.equal(calls[before][1].pictures.length, 1, "a new window starts with an empty memory");
  assert(again.textContent.includes("まだ") || again.textContent.includes("スクロールして見せる"));
  button(again, "スクロールして見せる").onclick();
  for (scene of [10, 60, 110]) await new Promise(r => setTimeout(r, 1100));
  button(again, "見せ終わった").onclick(); await rest(); await rest();
  assert.deepEqual(calls.slice(-2).map(c => c[0]), ["/api/see", "/api/save"], "the rest of the steps follow by themselves"); assert.equal(calls.at(-1)[1].show, true);
  assert(again.textContent.includes("Chrome で開きました"));
  button(again, "終わりにして").onclick(); stopped = 1;
  field = pen("記事を開く"); field.value = "記事"; await field.onblur(); assert.deepEqual(calls.at(-1), ["/api/rename", {id: "script:記事を開く", name: "記事"}]); assert(button(ids.look, "記事"));
  button(ids.look, "このスクリプトを消したい").onclick(); await rest(); assert(!button(ids.tree, "記事"));
  await button(ids.tree, "側用人に画面を見せる").onclick(); await rest();
  const win2 = small.document.body; Object.assign(win2.querySelector("video"), {videoWidth: 100, videoHeight: 100});
  button(win2, "次に押すものを教えて").onclick(); button(win2, "次へ").onclick(); assert(win2.textContent.includes("何をしたいですか？"), "an empty wish stays");
  const t = win2.querySelector("textarea"); t.tagName = "TEXTAREA"; let held = 0;
  const tab = more => onkey({key: "Tab", target: t, preventDefault() { held++; }, ...more});
  tab({shiftKey: true}); assert.equal(t.value, "");
  tab(); assert.equal(t.value, "プライムを解約したい"); tab(); assert.equal(held, 1, "Tab moves on once there is text");
  button(win2, "次へ").onclick(); assert(!sent("/api/look").length);
  button(win2, "次は？").onclick(); await rest();
  assert.deepEqual(calls.at(-1)[1], {goal: "プライムを解約したい", steps: calls.at(-1)[1].steps, picture: "PIC"}); 
  assert(win2.textContent.includes("右端")); assert(win2.textContent.includes("取り消せないかもしれません"));
  button(win2, "次は？").onclick(); await rest(); assert.equal(calls.at(-1)[1].steps.at(-1), "次は？ → 「終了」を押してください", "earlier steps are told");
  button(win2, "終わりにして").onclick(); assert.equal(stopped, 2); assert(button(ids.look, "窓の一覧を出して"));
  ids.text.value = "怪しいのは？"; await ids.form.onsubmit({preventDefault() {}});
  assert(ids.talk.textContent.includes("詐欺の疑い")); assert(!button(ids.talk, "何をすればいい？")); assert(!button(ids.talk, "返信したい"), "no reply button on quarantined mail");
  // Reload: a new page, the same browser. What was open and half-written comes back; what was closed does not.
  const reload = async () => { for (const k of Object.keys(ids)) delete ids[k]; load(); await rest(); await rest(); };
  const type = (box, words) => { box.value = words; box.oninput(); };
  cards = [mk("m1"), mk("m2"), mk("m3")]; for (const k of Object.keys(store)) delete store[k]; await reload();
  assert.equal(shown(), "message"); assert(!ids.cards.querySelector("textarea"));
  const nth = i => ids.cards.all("article")[i];
  button(nth(0), "返信したい").onclick(); type(nth(0).querySelector("textarea"), "詳細希望"); await button(nth(0), "文案を作って").onclick(); type(nth(0).querySelector("textarea"), "書きかけ");
  await button(nth(1), "何をすればいい？").onclick(); button(nth(1), "はい").onclick(); button(nth(1), "できた").onclick();
  await button(nth(2), "原文を見せて").onclick(); button(nth(2), "AI と相談").onclick(); type(nth(2).querySelector("textarea"), "一つ目"); await button(nth(2), "聞いて").onclick(); type(nth(2).querySelector("textarea"), "途中");
  type(ids.text, "聞きかけ"); store["s:scroll"] = JSON.stringify({v: 77, at: Date.now()}); store["s:old"] = JSON.stringify({v: 1, at: 0});
  await reload();
  assert.equal(nth(0).querySelector("textarea").value, "書きかけ"); assert(nth(0).textContent.includes("宛先: you")); button(nth(0), "戻る").onclick(); assert.equal(nth(0).querySelector("textarea").value, "詳細希望");
  assert(nth(1).textContent.includes("登録する")); button(nth(1), "戻る").onclick(); assert(nth(1).textContent.includes("入れる"), "back still goes one step");
  assert(nth(2).querySelector("pre")); assert(nth(2).textContent.includes("一つ目着替え")); assert.equal(nth(2).querySelector("textarea").value, "途中");
  assert.equal(ids.text.value, "聞きかけ"); assert.equal(height, 77); assert(!("s:old" in store), "old notes are dropped");
  await ids.form.onsubmit({preventDefault() {}}); button(ids.tree, "予定").onclick(); await rest();
  button(ids.plan, "直したい").onclick(); ids.plan.all("input")[0].value = "旅"; ids.plan.all("div").find(d => d.className === "fields").oninput();
  ids["plan-add"].onclick(); const made = document.getElementById("plan-new"); made.all("input")[0].value = "会"; made.all("div").find(d => d.className === "fields").oninput();
  await reload();
  assert.equal(shown(), "plan"); assert.equal(ids.plan.all("input")[0].value, "旅"); assert.equal(ids["plan-new"].all("input")[0].value, "会"); assert(ids.talk.textContent.includes("聞きかけ答え")); assert.equal(ids.text.value, "");
  button(ids.plan, "戻る").onclick(); button(ids["plan-new"], "戻る").onclick();
  const adds = () => ids.plan.all("button").filter(b => b.textContent === "この日に足したい"), only = () => ids.plan.all("input");
  adds()[1].onclick(); assert.equal(only()[1].value, "2027-01-01", "the day is filled in"); only()[0].value = "有給"; ids.plan.all("div").find(d => d.className === "fields").oninput();
  await reload(); assert.equal(only()[0].value, "有給"); assert.equal(only()[1].value, "2027-01-01"); await button(ids.plan, "足して").onclick();
  assert.equal(calls.at(-2)[1].id, ""); assert.equal(calls.at(-2)[1].event.date, "2027-01-01"); assert(ids.plan.textContent.startsWith("1/1（金）の「有給」を足しました。")); assert.equal(only().length, 0); await reload(); assert(!ids.plan.all("input").length); assert(!document.getElementById("plan-new").all("input").length, "closed stays closed");
  cards = [mk("n1"), mk("n2")]; await reload(); global.location = {reload() { this.done = true; }};
  button(nth(0), "返信したい").onclick(); type(nth(0).querySelector("textarea"), "深い所"); await button(nth(1), "何をすればいい？").onclick(); button(nth(1), "はい").onclick();
  type(ids.text, "話"); await ids.form.onsubmit({preventDefault() {}}); button(ids.tree, "予定").onclick(); await rest();
  await ids.out.onclick(); assert(location.done); await reload();
  assert.equal(shown(), "message", "out: the first screen"); assert.equal(document.getElementById("talk").textContent, ""); assert(!nth(0).querySelector("textarea")); assert(!nth(1).textContent.includes("入れる"));
  await ids.out.onclick(); await reload(); type(ids.text, "新"); await ids.form.onsubmit({preventDefault() {}});
  assert.equal(ids.undo.hidden, false, "a second press does not lose what was set aside"); await ids.undo.onclick(); await reload();
  assert.equal(shown(), "plan"); assert.equal(nth(0).querySelector("textarea").value, "深い所"); assert(nth(1).textContent.includes("入れる")); assert(/話答え[\s\S]*新答え/.test(ids.talk.textContent), "old talk, then new"); assert.equal(ids.undo.hidden, true);
  button(ids.tree, "メッセージ2").onclick();
  const esc = () => { let used = false; onstop({key: "Escape", preventDefault() { used = true; }, stopPropagation() {}}); return used; };
  assert.equal(esc(), false, "nothing at work: Escape is left to go back one step");
  hang = "/api/ask"; type(ids.text, "長い"); const asking = ids.form.onsubmit({preventDefault() {}}); await rest(); assert.equal(esc(), true); await asking;
  assert(ids.talk.textContent.endsWith("止めました")); assert.equal(ids.text.value, "長い", "the question is back"); assert.equal(ids.send.disabled, false); assert.equal(calls.at(-1)[0], "/api/stop"); assert(named.at(-1) && named.at(-1) === named.at(-2));
  hang = "/api/tidy"; const tidying = button(nth(0), "文案を作って").onclick(); await tidying; type(nth(0).querySelector("textarea"), "私の文"); const t2 = button(nth(0), "整えて").onclick(); await rest(); esc(); await t2;
  assert(nth(0).textContent.includes("止めました")); assert.equal(nth(0).querySelector("textarea").value, "私の文");
  hang = "/api/send"; const sending = button(nth(0), "送って").onclick(); await rest(); assert.equal(esc(), false, "sending cannot be stopped"); hang = null; let_go(); await sending;
  cards = [mk("n1", {reply: false}), mk("n2", {reply: true})]; calendar = false; await reload();
  const kinds = ids.cards.all("article").map(a => !!button(a, "返信したい"));
  assert.deepEqual(kinds, [false, true], "no answer buttons without a sender");
  assert(button(ids.cards.all("article")[0], "AI と相談"), "the rest stays");
  assert(!button(ids.tree, "予定"), "no calendar entry"); assert.equal(shown(), "message", "and not left on its page");
  console.log("ok   page: write, go back, fix, fail, send; parts left out");
})().catch(e => { console.log("FAIL page: " + e.stack.split("\n").slice(0, 5).join("\n")); process.exit(1); });
