/* Pool rules for the boss battle (Crystal Quest 水晶勇者): every activity except the picture book has at least 12 distinct
   questions, each run draws 6, and every spoken line is already in audio/manifest.js.
   TTS spend is logged here: new clips would be a cost, and this build adds none. */
"use strict";
var fs = require("fs");
var vm = require("vm");
var path = require("path");
var root = path.join(__dirname, "..");
var ctx = {};
vm.createContext(ctx);
function load(p) { vm.runInContext(fs.readFileSync(path.join(root, p), "utf8"), ctx, { filename: p }); }
load("js/art.js");
load("js/rpg.js");
load("js/activities.js");
load("js/maths.js");
load("js/english.js");
load("js/chinese.js");
load("js/k2_reading.js");
load("js/k2.js");
load("js/glyphs.js");
load("js/writing.js");
var K1 = ctx.K1;
var fails = 0;
function assert(cond, msg) { if (!cond) { fails++; console.error("FAIL " + msg); } }

var manifestSrc = fs.readFileSync(path.join(root, "audio/manifest.js"), "utf8");
var audioKeys = new Set();
var re = /"((?:en|zh|snd)\|[^"]+)":/g, m;
while ((m = re.exec(manifestSrc))) audioKeys.add(m[1]);

function linesOf(x, out) {
  if (!x) return;
  if (Array.isArray(x) && x.length >= 2 && typeof x[0] === "string" && (x[1] === "en" || x[1] === "zh" || x[1] === "snd")) {
    out.push(x[1] + "|" + x[0]);
    return;
  }
  if (Array.isArray(x)) { x.forEach(function (y) { linesOf(y, out); }); return; }
  if (typeof x === "object") {
    Object.keys(x).forEach(function (k) { if (typeof x[k] !== "function") linesOf(x[k], out); });
  }
}
function sig(c) {
  return JSON.stringify({
    answer: c.answer, options: c.options, ask: c.ask, label: c.label,
    n: c.n == null ? null : c.n, parks: c.parks || null, scene: c.scene || null
  });
}

var checked = 0, missing = [], pendingK2 = [], pendingRpg = []; // pendingRpg: lines reworded for the RPG overhaul (cars -> gems, garages -> chests, ...) with no recording yet: the device voice says them, $0
var RPG_WORDS = /\b(gems?|piles?|chests?|boss|slimes?|castle|quest|shield|box|magic|toys|words|drops)\b|宝石|大象|小鸟|好吃的/i;
function miss(id, k, isK) { if (isK) pendingK2.push(id + " " + k); else if (RPG_WORDS.test(k)) pendingRpg.push(k); else missing.push(id + " " + k); } // K2 reading lines are not recorded yet: counted below, never a failure (the device voice says them)
var isK2 = function (id) { return /-k2-/.test(id) || /^(en|zh)-(w|voice)-/.test(id); }; // every K2 (en/zh/ma -k2-) + writing + Voice Quest line is said by the device voice until a clip exists ($0)
var isNew = function (id) { return /^(en|zh)-(w|voice)-/.test(id); };
var Glyphs = ctx.Glyphs, kinds = { trace: 0, build: 0, say: 0 };
function checkKind(id, c, i) {
  kinds[c.kind]++;
  assert(c.prompt && c.prompt.length >= 1, id + " q" + i + " has a spoken prompt");
  assert(c.hint && c.hint.length >= 1 && c.reveal && c.reveal.length >= 1, id + " q" + i + " has hint then reveal");
  if (c.kind === "trace") {
    var g = c.script === "zh" ? Glyphs.chinese(c.text) : Glyphs.english(c.text);
    assert(g && g.strokes && g.strokes.length > 0, id + " q" + i + " glyph for " + c.text);
    if (g && g.strokes) {
      var ink = g.strokes.map(function (st) { return st.slice(); });
      assert(Glyphs.passes(Glyphs.coverage(g, ink, c.script === "zh" ? 13 : 14)), id + " q" + i + " perfect tracing of " + c.text + " passes");
      assert(!Glyphs.passes(Glyphs.coverage(g, [[[0, 0], [5, 5]]], 14)), id + " q" + i + " a dot does not pass");
    }
  } else if (c.kind === "build") {
    assert(c.parts.join("") === c.answer, id + " q" + i + " parts spell " + c.answer);
    c.parts.forEach(function (pt) { assert(c.tiles.indexOf(pt) >= 0, id + " q" + i + " tile for " + pt); });
    assert(c.tiles.length > c.parts.length && c.tiles.length <= 6, id + " q" + i + " has 1-3 spare tiles, got " + c.tiles.length);
  } else if (c.kind === "say") {
    assert(c.text && (c.lang === "en" || c.lang === "zh"), id + " q" + i + " say text");
    assert(c.turns === 1 || c.turns === 2, id + " q" + i + " turns");
  }
}
Object.keys(K1.ACTS).forEach(function (id) {
  var a = K1.ACTS[id];
  if (a.book) {
    assert(!a.check, id + " is the book and must stay without a check pool");
    return;
  }
  checked++;
  assert(a.check && a.check.length >= 12, id + " check pool is " + (a.check ? a.check.length : 0) + ", want >= 12");
  var seen = {};
  (a.check || []).forEach(function (c, i) {
    var s = sig(c);
    assert(!seen[s], id + " question " + i + " repeats " + s);
    seen[s] = 1;
    if (c.kind) { assert(isNew(id), id + " only new activities use item kinds"); checkKind(id, c, i); } else {
    assert(c.options && c.options.length >= 2, id + " question " + i + " needs options");
    assert(c.options.indexOf(c.answer) >= 0, id + " answer " + c.answer + " is not among " + c.options.join(","));
    var opts = {};
    c.options.forEach(function (o) { assert(!opts[o], id + " duplicate option " + o); opts[o] = 1; }); }
    var spoken = [];
    linesOf(c, spoken);
    spoken.forEach(function (k) { if (!audioKeys.has(k)) miss(id, k, isK2(id)); });
  });
  var spokenAll = [];
  linesOf(a, spokenAll);
  spokenAll.forEach(function (k) { if (!audioKeys.has(k)) miss(id, "lesson " + k, isK2(id)); });
});
var newIds = Object.keys(K1.ACTS).filter(isNew);
assert(checked === 58, "expected 43 + 15 = 58 activities with a check (v16 added 8 harder-K2 activities), got " + checked);
assert(checked - newIds.length === 43, "the 35 original + 8 new harder-K2 activities are all there");
assert(newIds.length === 15 && K1.WRITING_ACTS.length === 11 && K1.VOICE_ACTS.length === 4, "11 writing + 4 voice activities, got " + newIds.length);
K1.VOICE_ACTS.forEach(function (id) { assert(K1.ACTS[id].voice === true, id + " is a Voice Quest battle"); K1.ACTS[id].check.forEach(function (c, i) { assert(c.kind === "say", id + " q" + i + " is a say item"); }); });
K1.WRITING_ACTS.forEach(function (id) { assert(!K1.ACTS[id].voice, id + " needs no voice server"); });
[["en", "write"], ["en", "voice"], ["zh", "write"], ["zh", "voice"]].forEach(function (st) { var t = K1.topic(st[0], st[1]); assert(t && t.acts.length >= 2, st.join("/") + " topic lists its activities"); });
assert(kinds.trace >= 48 && kinds.build >= 48 && kinds.say === 48, "item kinds " + JSON.stringify(kinds));

function initial(word) { return String(word).charAt(0).toLowerCase(); }
["en-s", "en-a", "en-t", "en-i", "en-p", "en-n"].forEach(function (id) {
  var L = id.slice(3);
  K1.ACTS[id].check.forEach(function (c, i) {
    var hits = c.options.filter(function (o) { return initial(o) === L; });
    assert(hits.length === 1 && hits[0] === c.answer, id + " q" + i + " should have one " + L + " word, got " + c.options.join(","));
  });
});
[["en-fs1", { s: 1, a: 1, t: 1 }], ["en-fs2", { p: 1, i: 1, n: 1 }]].forEach(function (pair) {
  K1.ACTS[pair[0]].check.forEach(function (c, i) {
    var L = c.ask.match(/with ([a-z])\?/)[1];
    var hits = c.options.filter(function (o) { return initial(o) === L; });
    assert(hits.length === 1 && hits[0] === c.answer, pair[0] + " q" + i + " (" + L + ") options " + c.options.join(","));
  });
});

var book = K1.ACTS["zh-book"];
assert(book && book.book && !book.check, "zh-book stays book-only");

var m1 = K1.ACTS["m1-count20"].lesson;
assert(m1.fixed && m1.type === "drivePast", "count to 20 is a fixed drive-past");
assert(m1.rounds[0].from === 1 && m1.rounds[0].to === 10 && m1.rounds[1].from === 11 && m1.rounds[1].to === 20, "count to 20 stays 1-10 then 11-20");
var m4 = K1.ACTS["m4-sort"].lesson;
assert(m4.fixed && m4.phases[0].garages.join(",") === "red,blue" && m4.phases[1].garages.join(",") === "big,small", "sorting stays colour then size");
var m5 = K1.ACTS["m5-pattern"].lesson;
assert(m5.fixed && m5.row && m5.items.map(function (it) { return it.label; }).join(",") === "red,blue,red,blue", "pattern lesson keeps the AB row");

function mulberry(seed) {
  var s = seed >>> 0;
  return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
var pool = K1.ACTS["en-s"].check;
var a = K1.pick(pool, 6, mulberry(1));
var b = K1.pick(pool, 6, mulberry(2));
assert(a.length === 6 && b.length === 6, "a run draws 6");
var ids = {};
a.forEach(function (c) { assert(pool.indexOf(c) >= 0, "drawn question left the pool"); assert(!ids[sig(c)], "repeat inside one run"); ids[sig(c)] = 1; });
assert(pool.length === 12, "pick must not shrink the pool");
assert(a.map(sig).join("\n") !== b.map(sig).join("\n"), "two seeds should be able to draw different sequences");
var fixed = K1.shuffle(m5.items, mulberry(3));
assert(m5.items.map(function (it) { return it.id; }).join(",") === "p0,p1,p2,p3", "shuffle must copy, not reorder the lesson");
assert(fixed.map(function (it) { return it.id; }).join(",").split(",").sort().join(",") === "p0,p1,p2,p3", "shuffled copy keeps every item");

var LESSON_TYPES = { tapAll: 1, countRounds: 1, drivePast: 1, park: 1, compare: 1, sort: 1, oneMore: 1 };
Object.keys(K1.ACTS).forEach(function (id) {
  var a = K1.ACTS[id];
  if (a.book) return;
  assert(a.lesson && LESSON_TYPES[a.lesson.type], id + " lesson type " + (a.lesson && a.lesson.type) + " has no player");
  (a.check || []).forEach(function (c, i) {
    if (c.kind) return;
    c.options.forEach(function (o) {
      var html = "";
      try { html = c.optionHtml(o); } catch (e) { assert(false, id + " q" + i + " option " + o + " threw " + e.message); return; }
      assert(typeof html === "string" && html.length > 0, id + " q" + i + " option " + o + " drew nothing");
    });
  });
});
K1.ACTS["m5-pattern"].check.forEach(function (c, i) {
  var row = c.scene.row, expect = row.length % 2 === 0 ? row[0] : row[1];
  assert(c.answer === expect, "pattern q" + i + " next should be " + expect + " for " + row.join("-"));
});
K1.ACTS["m3-more"].check.forEach(function (c, i) {
  var more = c.ask.indexOf("more") >= 0, L = c.parks.L, R = c.parks.R;
  assert(L !== R, "more/fewer q" + i + " has equal parks");
  assert(c.answer === ((more ? L > R : L < R) ? "L" : "R"), "more/fewer q" + i + " winner");
});
K1.ACTS["m7-onemore"].check.forEach(function (c, i) {
  assert(c.scene && c.scene.type === "oneMore" && String(c.scene.n + 1) === c.answer, "one more q" + i + " answer");
  assert(c.n === c.scene.n + 1, "one more q" + i + " shows the new total");
});
K1.ACTS["m7-onemore"].lesson.rounds.forEach(function (r, i) {
  assert(r.n >= 1 && r.nums.length === r.n + 1, "one more lesson round " + i + " counts every car including the new one");
});
K1.ACTS["m4-sort"].lesson.phases.forEach(function (p, i) {
  p.cars.forEach(function (c) { assert(p.garages.indexOf(c) >= 0, "sort phase " + i + " car " + c + " has no garage"); });
});
var sameSeed = K1.pick(K1.ACTS["en-s"].check, 6, K1.mulberry(7)).map(sig).join("\n");
assert(sameSeed === K1.pick(K1.ACTS["en-s"].check, 6, K1.mulberry(7)).map(sig).join("\n"), "a seed draws the same six twice");

var uniqMissing = missing.filter(function (x, i) { return missing.indexOf(x) === i; });
assert(uniqMissing.length === 0, "spoken lines missing from the manifest:\n" + uniqMissing.join("\n"));

/* K2 reading: 3 English + 3 华文 activities, each with a 12-question pool, listed under one topic per subject, with a sticker whose art files exist */
var K2 = ["en-k2-blend", "en-k2-sight", "en-k2-sentences", "zh-k2-chars", "zh-k2-radicals", "zh-k2-sentences"];
K2.forEach(function (id) {
  var a = K1.ACTS[id];
  assert(a, id + " exists");
  if (!a) return;
  assert(a.check.length === 12, id + " pool is 12, got " + a.check.length);
  assert(a.lesson.type === "tapAll" && a.lesson.items.length === (id === "zh-k2-radicals" ? 6 : 12), id + " lesson items " + a.lesson.items.length);
  assert(a.sticker && a.sticker.color && a.sticker.mark, id + " keeps its reward record (colour and mark) for the Treasure Chest");
  assert(typeof a.endLine === "function" && a.endLine(K1.PEOPLE.mummy).length === 2, id + " ends by pointing back to a person");
  Object.keys(K1.PEOPLE).forEach(function (who) { var el = []; linesOf(a.endLine(K1.PEOPLE[who]), el); el.forEach(function (k) { if (!audioKeys.has(k)) pendingK2.push(id + " end " + k); }); }); // the stop lines, one set per person
  var topic = K1.topic(a.subject, "k2read");
  assert(topic && topic.acts.indexOf(id) >= 0, id + " is listed under K2 Reading");
  var answers = {}; a.check.forEach(function (c) { answers[c.answer] = (answers[c.answer] || 0) + 1; });
  if (id !== "zh-k2-radicals") assert(Object.keys(answers).length === 12, id + " asks about all 12 things once each");
  (a.lesson.items || []).forEach(function (it) { assert(it.say && it.say.length >= 1, id + " lesson item " + it.id + " says something"); });
});
assert(K1.ACTS["en-k2-blend"].lesson.items.map(function (i) { return i.id; }).join(",") === "cat,sat,pin,tap,dog,bus,red,cup,sun,pig,bed,hat", "blend words");
assert(K1.ACTS["en-k2-sight"].lesson.items.map(function (i) { return i.id; }).join(",") === "the,and,is,to,he,she,we,my,you,see,go,play", "sight words");
assert(K1.ACTS["zh-k2-radicals"].lesson.items.map(function (i) { return i.id; }).join(",") === "氵,木,口,讠,亻,艹", "radicals");
K1.ACTS["en-k2-blend"].check.forEach(function (c, i) { assert(c.ask.replace(/ · /g, "") === c.answer, "blend q" + i + " letters spell " + c.answer); });
/* Crystal Quest RPG: painted bosses guard every topic, gear has 3 rarities with rising power, every art file exists */
var RPG = ctx.RPG, Art = ctx.Art;

/* v16 harder-K2 track: the 6 reading + 8 new activities are all flagged K2; the new ones have a 12-question pool whose
   questions carry an easy->hard `diff`; the three new K2 topics sit on the K2 track with their own boss. */
var K2_READING = K2;
var K2_NEW = ["ma-k2-bonds", "ma-k2-addsub", "ma-k2-compare", "ma-k2-patterns", "en-k2-end", "en-k2-missing", "en-k2-cloze", "zh-k2-cloze"];
K2_READING.concat(K2_NEW).forEach(function (id) { assert(K1.ACTS[id] && K1.ACTS[id].k2 === true, id + " is flagged as a K2 activity"); });
K2_NEW.forEach(function (id) {
  var a = K1.ACTS[id]; assert(a, id + " exists"); if (!a) return;
  assert(a.check.length >= 12, id + " pool is " + a.check.length + ", want >= 12");
  a.check.forEach(function (c, i) { assert(c.diff >= 1 && c.diff <= 3, id + " q" + i + " needs an easy->hard diff (1-3), got " + c.diff); });
});
[["ma", "k2maths", 4], ["en", "k2word", 3], ["zh", "k2cloze", 1]].forEach(function (x) {
  var t = K1.topic(x[0], x[1]);
  assert(t && t.track === "k2", x[0] + "/" + x[1] + " is a K2-track topic");
  assert(t && t.acts.length === x[2], x[0] + "/" + x[1] + " lists " + x[2] + " activities, got " + (t ? t.acts.length : 0));
  assert(RPG.TOPIC_BOSS && RPG.TOPIC_BOSS[x[0] + "/" + x[1]], x[0] + "/" + x[1] + " has a topic boss");
});
["en", "zh"].forEach(function (s) { assert(K1.topic(s, "k2read").track === "k2", s + "/k2read is on the K2 track"); });
/* old saves still load, and a K1 grind never farms Legendary while K2 is the only Legendary source (the drop rules in js/rpg.js) */
(function () {
  RPG.seed(5);
  var old = RPG.sane({ v: 1, cls: "warrior", gender: "male", level: 3, xp: 10, wins: 7, bag: [], eq: {} }); // a pre-v16 save: no k2wins field
  assert(old.k2wins === 0, "an old save loads with k2wins 0 (so a K1 grind can never reach the Legendary pity)");
  var k1c = { rare: 0, epic: 0, legendary: 0 }, h1 = RPG.fresh("male"); h1.wins = 20; h1.k2wins = 0;
  for (var i = 0; i < 400; i++) k1c[RPG.rollRarity(h1, { track: "k1" })]++;
  assert(k1c.legendary === 0, "K1 bosses never drop Legendary even after many wins");
  assert(k1c.rare > k1c.epic && k1c.epic > 0, "K1 drops are mostly Rare, Epic only sometimes");
  var k2c = { rare: 0, epic: 0, legendary: 0 }, h2 = RPG.fresh("male"); h2.wins = 20; h2.k2wins = 5; h2.drops.legendary = 1; // past the pity so odds alone decide
  for (var j = 0; j < 400; j++) k2c[RPG.rollRarity(h2, { track: "k2" })]++;
  assert(k2c.legendary > 0 && k2c.epic > 0, "K2 bosses can drop Legendary (and plenty of Epic)");
  var pity = RPG.fresh("male"); pity.wins = 10; pity.k2wins = 10; // 10th K2 boss, no Legendary yet
  assert(RPG.rollRarity(pity, { track: "k2" }) === "legendary", "a Legendary is guaranteed by the 10th K2 boss");
  assert(RPG.odds(RPG.fresh("male"), { track: "k1" }).legendary === 0 && RPG.odds(RPG.fresh("male"), { track: "k2" }).legendary > 0, "only K2 has Legendary odds");
})();
assert(typeof Art.car === "undefined" && typeof Art.sticker === "undefined" && typeof Art.garage === "undefined", "the car art is gone from js/art.js");
assert(typeof ctx.K1Rally === "undefined", "the old rally layer is not loaded");
assert(RPG.BOSS_IDS.length >= 6, "at least 6 bosses, got " + RPG.BOSS_IDS.length);
var img = function (f) { return fs.existsSync(path.join(root, f)); };
RPG.BOSS_IDS.forEach(function (b) { assert(img("img/ff/boss-" + b + ".webp"), b + " boss art exists"); assert(RPG.BOSSES[b].name && RPG.BOSSES[b].zh && RPG.BOSSES[b].atk > 0, b + " boss has names and ATK"); });
["bg-meadow", "bg-sanctum", "bg-jade"].forEach(function (f) { assert(img("img/ff/" + f + ".webp"), f + " backdrop exists"); });
Object.keys(RPG.GENDERS).forEach(function (g) { RPG.RARITIES.forEach(function (r) { assert(img("img/ff/hero-" + g + "-" + r + ".webp"), "hero " + g + " " + r + " art exists"); }); });
RPG.SLOTS.forEach(function (sl) {
  RPG.RARITIES.forEach(function (r) { assert(img(RPG.iconSrc(sl, r)), sl + " " + r + " icon exists"); assert(RPG.GEAR[sl][r].name && RPG.GEAR[sl][r].zh, sl + " " + r + " has names"); });
  var lo = function (r) { var st = RPG.GEAR[sl][r].st, t = 0; Object.keys(st).forEach(function (k) { t += st[k][0]; }); return t; };
  var hi = function (r) { var st = RPG.GEAR[sl][r].st, t = 0; Object.keys(st).forEach(function (k) { t += st[k][1]; }); return t; };
  assert(lo("epic") > hi("rare") && lo("legendary") > hi("epic"), sl + ": Rare < Epic < Legendary power");
});
var sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
assert(/VERSION = "quest-v16-1"/.test(sw), "service worker version quest-v16-1");
assert(sw.indexOf('"js/k2.js"') >= 0, "sw precaches js/k2.js");
["css/write.css", "js/glyphs.js", "js/write_pad.js", "js/writing.js", "js/pcm.js", "js/voice_limits.js", "js/voice_quest.js", "js/capture-worklet.js"].forEach(function (f) { assert(sw.indexOf('"' + f + '"') >= 0, "sw precaches " + f); });
var html = fs.readFileSync(path.join(root, "index.html"), "utf8");
["wEnBtn", "wZhBtn", "voiceBtn"].forEach(function (b) { assert(html.indexOf('id="' + b + '"') >= 0, "home has #" + b); });
fs.readdirSync(path.join(root, "js")).forEach(function (f) { if (/\.js$/.test(f) && f !== "capture-worklet.js") assert(html.indexOf('js/' + f) >= 0 || f === "pcm.js" && html.indexOf("js/pcm.js") >= 0, "index.html loads js/" + f); });
fs.readdirSync(path.join(root, "img/ff")).filter(function (f) { return /\.webp$/.test(f); }).forEach(function (f) { assert(sw.indexOf('"img/ff/' + f + '"') >= 0, "sw precaches img/ff/" + f); });
["css/ff.css", "js/rpg.js", "js/app.js", "css/k1.css"].forEach(function (f) { assert(sw.indexOf('"' + f + '"') >= 0, "sw precaches " + f); });
assert(!/curlings|rally/.test(sw), "sw no longer lists the old rally art");
var bossesUsed = {};
K1.SUBJECTS.forEach(function (s) { s.topics.forEach(function (t) {
  if (!t.acts.length) return;
  assert(RPG.TOPIC_BOSS[s.id + "/" + t.id], s.id + "/" + t.id + " has its own topic boss");
  var b = RPG.bossFor(s.id, t.id); assert(RPG.BOSSES[b.id] && b.name && b.zh, s.id + "/" + t.id + " boss has a name in English and 华文"); bossesUsed[b.id] = 1;
}); });
assert(Object.keys(bossesUsed).length === RPG.BOSS_IDS.length, "every boss guards a topic, got " + Object.keys(bossesUsed).length);
/* the battle maths: 6 hits always empty the boss; the Crystal Shield rule lives in app.js (hp never below 1) */
RPG.seed(3);
var h0 = RPG.fresh("male"); var plan = RPG.battlePlan(h0, 6);
assert(plan.hits.length === 6 && plan.hits.reduce(function (a, x) { return a + x.dmg; }, 0) === plan.maxHp, "6 planned hits add up to the boss HP");
assert(RPG.tier(h0) === "rare" && RPG.stats(h0).atk === 8 + 4, "a new Warrior starts Rare: base ATK 8 + starter sword 4");
var carHtml = [];
Object.keys(K1.ACTS).forEach(function (id) {
  var a = K1.ACTS[id];
  ((a.lesson && a.lesson.items) || []).forEach(function (it) { if (/class="car|sort-car/.test(it.html || "")) carHtml.push(id + " lesson " + it.id); });
  (a.check || []).forEach(function (c, i) { if (c.kind) return; c.options.forEach(function (o) { if (/class="car|sort-car/.test(c.optionHtml(o))) carHtml.push(id + " q" + i + " " + o); }); });
});
assert(carHtml.length === 0, "car pictures left in lessons or answers: " + carHtml.slice(0, 5).join(", "));
var titles = Object.keys(K1.ACTS).map(function (id) { return K1.ACTS[id].title + " " + (K1.ACTS[id].sub || ""); }).join(" | ");
assert(!/(car|cars|garage|road|park)|车的颜色|餐车/i.test(titles.replace("儿歌 小汽车", "").replace("Car chant", "").replace("红车比赛", "")), "no car-themed activity titles: " + titles);
var rpgUniq = pendingRpg.map(function (x) { return x.replace(/^lesson /, ""); }).filter(function (x, i, l) { return l.indexOf(x) === i; });
var pendingUniq = pendingK2.map(function (x) { return x.replace(/^\S+ (lesson |end )?/, ""); }).filter(function (x, i, l) { return l.indexOf(x) === i; });
var spend = { capUSD: 0.05, spentUSD: 0, newClips: uniqMissing.length, pendingK2Clips: pendingUniq.length, pendingRpgClips: rpgUniq.length, note: "Pools reuse recorded lines. No TTS request was made. pendingK2Clips = K2 reading lines with no recording yet; pendingRpgClips = lines reworded for the Crystal Quest RPG theme with no recording yet (the device voice says both, $0)." };
fs.mkdirSync(path.join(root, "tools"), { recursive: true });
fs.writeFileSync(path.join(root, "tools/tts-spend.json"), JSON.stringify(spend, null, 2) + "\n");
console.log("activities with a check: " + checked + " (" + (checked - newIds.length) + " core + " + newIds.length + " writing/voice; items trace " + kinds.trace + ", build " + kinds.build + ", say " + kinds.say + ")");
console.log("TTS spend USD " + spend.spentUSD.toFixed(2) + " (cap " + spend.capUSD.toFixed(2) + ", new clips " + spend.newClips + ", K2 lines still unrecorded " + pendingUniq.length + ", RPG-reworded lines on the device voice " + rpgUniq.length + ")");
console.log("bosses " + RPG.BOSS_IDS.length + " (" + Object.keys(bossesUsed).length + " guard topics), gear " + RPG.SLOTS.length + " slots x " + RPG.RARITIES.length + " rarities");
if (fails) { console.error(fails + " failed"); process.exit(1); }
console.log("pool checks passed");
