/* Crystal Quest v16 — the harder K2 track (K2 -> P1, MOE NEL 2022 pitch). Loaded after k2_reading.js.
   - Marks the existing K2 reading activities and topics as K2 (so the K2 rules apply: no-glow hint, easier->harder order,
     reduced boss damage after a hint / shown answer, Boss phase 2, and the better K2 loot).
   - Adds new, tap-based, calm, no-fail K2 activities that reuse the existing art, gems and bosses (no new paid art):
       Maths  : number bonds to 10, add / take away as short stories, missing number (3 + ? = 7), one more / one less,
                compare close sets, ABC and ABB patterns, counting in 2s / 5s / 10s. Gem or picture steps, no typing.
       English: ending sounds, the missing letter in a short word, and reading a short sentence to choose the missing word.
       华文    : choosing the right word to complete a short sentence (pinyin follows the grown-ups' toggle, off by default).
   Each new question carries a `diff` (1 easy -> 3 harder) so a K2 battle orders its questions from easier to harder.
   Every spoken line is a [text, "en"|"zh"|"snd"] pair, so tools/lines.js lists the ones still to record (clips_pending_v16.md);
   until a clip exists js/speech.js says them with the free device voice, exactly like the current unrecorded K2 reading lines. */
(function () {
  "use strict";
  var ACTS = K1.ACTS, N = K1.EN_NUM, SND = K1.SND;
  var YES = ["Yes!", "en"], THIS = ["This one!", "en"], GAME = ["Now a boss battle!", "en"];
  var ZTHIS = ["看，是这个。", "zh"], ZTAP = ["点一点。", "zh"];
  function E(e) { return '<span class="emoji">' + e + '</span>'; }
  function numHtml(o) { return '<span class="numeral">' + o + '</span>'; }
  function wordCard(o) { return '<span class="word-card">' + o + '</span>'; }
  function zhCard(o) { return '<span class="word-card zh">' + o + '</span>'; }
  function cap(x) { return x.charAt(0).toUpperCase() + x.slice(1); }
  function snd(L) { return SND[L] || [L, "snd"]; }
  function enEnd(what) { return function (p) { return [["All done for today.", "en"], ["Go and tell " + p.en + " about " + what + ".", "en"]]; }; }
  function zhEnd(tail) { return function (p) { return [["今天玩完了。", "zh"], ["你想跟" + p.zh + tail, "zh"]]; }; }
  function add(id, subj, topic, a) { a.id = id; a.subject = subj; a.topic = topic; a.lang = subj === "zh" ? "zh" : "en"; a.k2 = true; ACTS[id] = a; return id; }
  function gemsScene(n) { return { type: "html", html: Art.group(n, "blue") }; }

  /* ---------- mark the existing K2 reading content as K2 (the harder rules now apply to it) ---------- */
  ["en-k2-blend", "en-k2-sight", "en-k2-sentences", "zh-k2-chars", "zh-k2-radicals", "zh-k2-sentences"].forEach(function (id) { if (ACTS[id]) ACTS[id].k2 = true; });
  ["en", "zh"].forEach(function (sid) { var t = K1.topic(sid, "k2read"); if (t) t.track = "k2"; });

  /* ======================= MATHS K2 (topic "k2maths") ======================= */
  // a numeral-answer question: wrong choices sit close to the right number
  function mq(ask, answer, opts, diff, hintLine, scene) {
    return { answer: String(answer), options: opts.map(String), label: ask, ask: ask, diff: diff, optionHtml: numHtml, scene: scene || null,
      prompt: [[ask, "en"]], hint: [[hintLine, "en"]],
      reveal: [THIS, [N[answer] + ".", "en"], ["Tap the " + N[answer] + ".", "en"]], yes: [YES, [N[answer] + ".", "en"]] };
  }
  add("ma-k2-bonds", "ma", "k2maths", {
    title: "Make ten", titleSay: [["Make ten.", "en"]], sub: "Number bonds · missing number", card: "?+?", sticker: { color: "orange", mark: "10" },
    intro: [["Two numbers that make ten are a number bond.", "en"], ["Tap each pair.", "en"]],
    lesson: { type: "tapAll", cls: "k2grid", items: [[1, 9], [2, 8], [5, 5], [7, 3], [6, 4], [8, 2]].map(function (p) {
      return { id: "b" + p[0], html: '<span class="blend-letters">' + p[0] + " + " + p[1] + "</span>" + Art.group(p[0], "blue"), label: p[0] + " and " + p[1] + " = 10", say: [[N[p[0]] + " and " + N[p[1]] + " make ten.", "en"]] }; }) },
    readyLine: [["Well done. Now a boss battle!", "en"]],
    check: [
      mq("5 and ? make 10", 5, [4, 5, 6], 1, "Count up from five to ten.", gemsScene(5)),
      mq("9 and ? make 10", 1, [1, 2, 3], 1, "Count up from nine to ten.", gemsScene(9)),
      mq("8 and ? make 10", 2, [2, 3, 4], 1, "Count up from eight to ten.", gemsScene(8)),
      mq("7 and ? make 10", 3, [2, 3, 4], 2, "Count up from seven to ten.", gemsScene(7)),
      mq("6 and ? make 10", 4, [3, 4, 5], 2, "Count up from six to ten.", gemsScene(6)),
      mq("4 and ? make 10", 6, [5, 6, 7], 2, "Count up from four to ten.", gemsScene(4)),
      mq("3 + ? = 7", 4, [3, 4, 5], 2, "Count up from three to seven."),
      mq("2 + ? = 6", 4, [3, 4, 5], 2, "Count up from two to six."),
      mq("5 + ? = 9", 4, [3, 4, 5], 3, "Count up from five to nine."),
      mq("4 + ? = 10", 6, [5, 6, 7], 3, "Count up from four to ten."),
      mq("? + 2 = 8", 6, [5, 6, 7], 3, "Count up from two to eight."),
      mq("? + 3 = 9", 6, [5, 6, 7], 3, "Count up from three to nine.")
    ],
    endLine: enEnd("the number bonds to ten")
  });

  function story(ask, answer, opts, diff, hint, n) {
    return { answer: String(answer), options: opts.map(String), label: ask, ask: ask, askCls: "ask-sent", diff: diff, optionHtml: numHtml, scene: n != null && n <= 10 ? gemsScene(n) : null,
      prompt: [[ask, "en"]], hint: [[hint, "en"]],
      reveal: [THIS, [N[answer] + ".", "en"], ["Tap the " + N[answer] + ".", "en"]], yes: [YES, [N[answer] + ".", "en"]] };
  }
  add("ma-k2-addsub", "ma", "k2maths", {
    title: "Add and take away", titleSay: [["Add and take away.", "en"]], sub: "Short gem stories", card: "＋－", sticker: { color: "blue", mark: "＋" },
    intro: [["Some little gem stories.", "en"], ["Listen, then count.", "en"]],
    lesson: { type: "tapAll", cls: "k2grid", items: [["2 and 1 more is 3", 2], ["3 and 2 more is 5", 3], ["5 take away 1 is 4", 5], ["6 and 3 more is 9", 6]].map(function (x, i) {
      return { id: "s" + i, html: Art.group(x[1], "blue"), label: x[0], say: [[x[0] + ".", "en"]] }; }) },
    readyLine: [["Well done. Now a boss battle!", "en"]],
    check: [
      story("2 gems. 1 more drops in. How many now?", 3, [2, 3, 4], 1, "Count on one more from two.", 2),
      story("4 gems. 2 more drop in. How many now?", 6, [5, 6, 7], 1, "Count on from four.", 4),
      story("5 gems. 2 roll away. How many are left?", 3, [2, 3, 4], 1, "Count back from five.", 5),
      story("6 gems. 3 more drop in. How many now?", 9, [8, 9, 10], 2, "Count on from six.", 6),
      story("7 gems. 4 roll away. How many are left?", 3, [2, 3, 4], 2, "Count back from seven.", 7),
      story("8 gems. 2 roll away. How many are left?", 6, [5, 6, 7], 2, "Count back from eight.", 8),
      story("9 gems. 3 more drop in. How many now?", 12, [11, 12, 13], 2, "Count on from nine.", 9),
      story("10 gems. 5 more drop in. How many now?", 15, [14, 15, 16], 2, "Count on from ten.", 10),
      story("12 gems. 4 roll away. How many are left?", 8, [7, 8, 9], 3, "Count back from twelve."),
      story("13 gems. 5 more drop in. How many now?", 18, [17, 18, 19], 3, "Count on from thirteen."),
      story("16 gems. 4 roll away. How many are left?", 12, [11, 12, 13], 3, "Count back from sixteen."),
      story("14 gems. 5 roll away. How many are left?", 9, [8, 9, 10], 3, "Count back from fourteen.")
    ],
    endLine: enEnd("the gem stories")
  });

  function step(ask, answer, opts, diff) { return mq(ask, answer, opts, diff, ask.indexOf("more") >= 0 ? "Count on one more." : "Count back one."); }
  function cmp(a, b, kind, diff) {
    var win = (kind === "more") === (a > b) ? "L" : "R", q = kind === "more" ? "Which pile has more gems?" : "Which pile has fewer gems?";
    var line = [kind === "more" ? "This pile has more." : "This pile has fewer.", "en"];
    return { answer: win, options: ["L", "R"], label: kind + " (" + a + " or " + b + ")", ask: q, wide: true, diff: diff, parks: { L: a, R: b },
      optionHtml: function (o) { return Art.group(o === "L" ? a : b, o === "L" ? "blue" : "red"); },
      prompt: [[q, "en"]], hint: [["Count the gems in each pile.", "en"]], reveal: [THIS, line, ["Tap this pile.", "en"]], yes: [YES, line] };
  }
  add("ma-k2-compare", "ma", "k2maths", {
    title: "One more, one less", titleSay: [["One more, one less.", "en"]], sub: "Compare close piles", card: "±1", sticker: { color: "green", mark: "±" },
    intro: [["Let's find one more and one less.", "en"], ["Tap each gem.", "en"]],
    lesson: { type: "tapAll", row: true, fixed: true, items: [5, 6, 7, 8].map(function (n) { return { id: "c" + n, html: Art.gem(["red", "blue", "yellow", "green"][n % 4], n), label: String(n), say: [[N[n] + ".", "en"]] }; }) },
    readyLine: [["Well done. Now a boss battle!", "en"]],
    check: [
      step("One more than 7?", 8, [7, 8, 9], 1),
      step("One less than 10?", 9, [8, 9, 10], 1),
      step("One more than 9?", 10, [9, 10, 11], 2),
      step("One less than 12?", 11, [10, 11, 12], 2),
      step("One more than 14?", 15, [14, 15, 16], 3),
      step("One less than 16?", 15, [14, 15, 16], 3),
      cmp(6, 7, "more", 1), cmp(8, 7, "fewer", 1), cmp(9, 8, "more", 2),
      cmp(7, 8, "fewer", 2), cmp(11, 12, "more", 3), cmp(13, 12, "fewer", 3)
    ],
    endLine: enEnd("one more and one less")
  });

  function patQ(row, ans, opts, diff) {
    return { answer: ans, options: opts, label: row.join("-") + "-?", ask: "What comes next?", diff: diff, scene: { type: "row", row: row }, optionHtml: function (o) { return Art.gem(o); },
      prompt: [["Look at the colours. What comes next?", "en"]], hint: [["See how the colours take turns.", "en"]],
      reveal: [THIS, [cap(ans) + " comes next.", "en"], ["Tap the " + ans + " gem.", "en"]], yes: [YES, [cap(ans) + " comes next.", "en"]] };
  }
  function skipQ(seq, ans, opts, diff, stepName) {
    return { answer: String(ans), options: opts.map(String), label: seq.join(",") + ",?", ask: "What number comes next?", diff: diff, scene: { type: "seq", seq: seq }, optionHtml: numHtml,
      prompt: [["Count in " + stepName + ".", "en"], ["What number comes next?", "en"]], hint: [["Keep counting in " + stepName + ".", "en"]],
      reveal: [THIS, ["It is " + ans + ".", "en"], ["Tap " + ans + ".", "en"]], yes: [YES, [ans + ".", "en"]] };
  }
  add("ma-k2-patterns", "ma", "k2maths", {
    title: "Patterns and counting", titleSay: [["Patterns and counting.", "en"]], sub: "ABC / ABB · 2s 5s 10s", card: "🔁", sticker: { color: "purple", mark: "🔁" },
    intro: [["Look at the patterns and the counting.", "en"], ["Tap each gem.", "en"]],
    lesson: { type: "tapAll", row: true, fixed: true, items: ["red", "blue", "yellow", "red", "blue", "yellow"].map(function (c, i) { return { id: "p" + i, html: Art.gem(c), label: c, say: [[c + ".", "en"]] }; }) },
    readyLine: [["Well done. Now a boss battle!", "en"]],
    check: [
      patQ(["red", "blue", "yellow", "red", "blue"], "yellow", ["yellow", "red", "blue"], 1),
      patQ(["red", "blue", "blue", "red", "blue"], "blue", ["blue", "red", "yellow"], 2),
      patQ(["green", "purple", "orange", "green", "purple"], "orange", ["orange", "green", "purple"], 2),
      patQ(["yellow", "green", "green", "yellow", "green"], "green", ["green", "yellow", "blue"], 2),
      patQ(["blue", "orange", "purple", "blue", "orange"], "purple", ["purple", "blue", "orange"], 3),
      patQ(["red", "yellow", "yellow", "red", "yellow"], "yellow", ["yellow", "red", "green"], 3),
      skipQ([2, 4, 6], 8, [6, 8, 10], 1, "twos"),
      skipQ([10, 12, 14], 16, [15, 16, 17], 2, "twos"),
      skipQ([5, 10, 15], 20, [18, 20, 25], 2, "fives"),
      skipQ([20, 25, 30], 35, [30, 35, 40], 3, "fives"),
      skipQ([10, 20, 30], 40, [35, 40, 50], 2, "tens"),
      skipQ([30, 40, 50], 60, [55, 60, 70], 3, "tens")
    ],
    endLine: enEnd("the patterns and counting")
  });

  /* ======================= ENGLISH K2 (topic "k2word") ======================= */
  function endQ(L, answer, opts, diff) {
    var S = snd(L);
    return { answer: answer, options: opts, label: answer + " (-" + L + ")", ask: "Which word ends with the sound " + L + "?", diff: diff, optionHtml: wordCard,
      prompt: [["Which word ends with this sound?", "en"], S], hint: [["Say each word. Listen to the last sound.", "en"]],
      reveal: [THIS, [cap(answer) + ".", "en"], ["It ends with", "en"], S, ["Tap the word " + answer + ".", "en"]], yes: [YES, [cap(answer) + ".", "en"]] };
  }
  add("en-k2-end", "en", "k2word", {
    title: "Ending sounds", titleSay: [["Ending sounds.", "en"]], sub: "The last sound in a word", card: "-t", sticker: { color: "blue", mark: "-t" },
    intro: [["Words have a last sound too.", "en"], ["Tap each word and listen to the end.", "en"]],
    lesson: { type: "tapAll", cls: "k2grid", items: [["cat", "t"], ["cup", "p"], ["dog", "g"], ["sun", "n"], ["map", "p"], ["pig", "g"]].map(function (x) {
      return { id: x[0], html: wordCard(x[0]), label: x[0], say: [[cap(x[0]) + ".", "en"], ["It ends with", "en"], snd(x[1])] }; }) },
    readyLine: [["Well done. Now a boss battle!", "en"]],
    check: [
      endQ("t", "cat", ["cat", "can", "cap", "cab"], 1),
      endQ("n", "sun", ["sun", "sit", "sip", "six"], 1),
      endQ("p", "cup", ["cup", "cut", "cub", "cot"], 2),
      endQ("g", "dog", ["dog", "dot", "den", "dip"], 2),
      endQ("t", "hat", ["hat", "ham", "had", "has"], 2),
      endQ("g", "pig", ["pig", "pin", "pit", "pip"], 2),
      endQ("n", "pen", ["pen", "peg", "pet", "pep"], 2),
      endQ("g", "bag", ["bag", "bat", "ban", "bad"], 2),
      endQ("d", "red", ["red", "rat", "ram", "run"], 3),
      endQ("p", "map", ["map", "mat", "man", "mad"], 3),
      endQ("t", "net", ["net", "nib", "nip", "nod"], 3),
      endQ("n", "van", ["van", "cat", "bed", "jam"], 3)
    ],
    endLine: enEnd("ending sounds")
  });

  function missQ(before, after, answer, pic, opts, diff, wrd) {
    return { answer: answer, options: opts, label: wrd + " (" + answer + ")", ask: before + " _ " + after, askCls: "ask-big", diff: diff, optionHtml: wordCard, scene: { type: "html", html: E(pic) },
      prompt: [["Which letter is missing in " + wrd + "?", "en"]], hint: [["Say the word slowly: " + wrd + ".", "en"]],
      reveal: [THIS, ["The missing letter is " + answer + ".", "en"], ["Tap " + answer + ".", "en"]], yes: [YES, [cap(wrd) + ".", "en"]] };
  }
  add("en-k2-missing", "en", "k2word", {
    title: "Missing letter", titleSay: [["Missing letter.", "en"]], sub: "Finish the word", card: "c_t", sticker: { color: "green", mark: "_" },
    intro: [["Each word has a letter missing.", "en"], ["Tap each word to hear it.", "en"]],
    lesson: { type: "tapAll", cls: "k2grid", items: [["cat", "🐱"], ["dog", "🐶"], ["sun", "☀️"], ["pig", "🐷"], ["bus", "🚌"], ["bed", "🛏️"]].map(function (x) {
      return { id: x[0], html: E(x[1]) + wordCard(x[0]), label: x[0], say: [[cap(x[0]) + ".", "en"]] }; }) },
    readyLine: [["Well done. Now a boss battle!", "en"]],
    check: [
      missQ("c", "t", "a", "🐱", ["a", "o", "u", "e"], 1, "cat"),
      missQ("d", "g", "o", "🐶", ["o", "a", "i", "e"], 1, "dog"),
      missQ("s", "n", "u", "☀️", ["u", "a", "o", "i"], 1, "sun"),
      missQ("p", "g", "i", "🐷", ["i", "e", "a", "u"], 2, "pig"),
      missQ("b", "s", "u", "🚌", ["u", "o", "a", "i"], 2, "bus"),
      missQ("h", "t", "a", "👒", ["a", "e", "o", "i"], 2, "hat"),
      missQ("b", "d", "e", "🛏️", ["e", "a", "i", "o"], 2, "bed"),
      missQ("c", "p", "u", "☕", ["u", "a", "o", "e"], 2, "cup"),
      missQ("n", "t", "e", "🥅", ["e", "a", "i", "o"], 3, "net"),
      missQ("f", "x", "o", "🦊", ["o", "a", "u", "e"], 3, "fox"),
      missQ("m", "p", "a", "🗺️", ["a", "e", "o", "u"], 3, "map"),
      missQ("j", "t", "e", "✈️", ["e", "a", "i", "u"], 3, "jet")
    ],
    endLine: enEnd("the missing letters")
  });

  function clozeQ(before, after, answer, opts, diff) {
    var full = (before + " " + answer + " " + after).replace(/\s+/g, " ").trim() + ".";
    return { answer: answer, options: opts, label: before + " ___ " + after, ask: (before + " ___ " + after).replace(/\s+/g, " ").trim() + ".", askCls: "ask-sent", diff: diff, optionHtml: wordCard,
      prompt: [["Read the sentence. Which word is missing?", "en"]], hint: [["Read it again and listen for the word that fits.", "en"]],
      reveal: [THIS, [full, "en"], ["Tap the word " + answer + ".", "en"]], yes: [YES, [full, "en"]] };
  }
  add("en-k2-cloze", "en", "k2word", {
    title: "Finish the sentence", titleSay: [["Finish the sentence.", "en"]], sub: "Choose the missing word", card: "___", sticker: { color: "orange", mark: "✍" },
    intro: [["Let's read short sentences.", "en"], ["Tap each one.", "en"]],
    lesson: { type: "tapAll", cls: "k2grid sentences", items: [["The sun is hot.", "☀️"], ["I see a dog.", "🐶"], ["We go on the bus.", "🚌"], ["The bird can fly.", "🐦"]].map(function (x, i) {
      return { id: "l" + i, html: E(x[1]), label: x[0], say: [[x[0], "en"]] }; }) },
    readyLine: [["Well done. Now a boss battle!", "en"]],
    check: [
      clozeQ("The", "is hot.", "sun", ["sun", "box", "pen", "map"], 1),
      clozeQ("I", "a big dog.", "see", ["see", "sit", "red", "cup"], 1),
      clozeQ("We go on the", "", "bus", ["bus", "sun", "hat", "red"], 1),
      clozeQ("The cat is on the", "", "bed", ["bed", "run", "see", "big"], 2),
      clozeQ("He has a red", "", "car", ["car", "run", "see", "the"], 2),
      clozeQ("I like to", "", "play", ["play", "red", "bus", "hat"], 2),
      clozeQ("She can", "fast.", "run", ["run", "red", "cup", "box"], 2),
      clozeQ("My mum is at", "", "home", ["home", "run", "red", "see"], 3),
      clozeQ("We eat with a", "", "spoon", ["spoon", "car", "bus", "hat"], 3),
      clozeQ("The sky is", "", "blue", ["blue", "run", "bus", "car"], 3),
      clozeQ("I put on my", "", "hat", ["hat", "run", "see", "the"], 3),
      clozeQ("The fish can", "", "swim", ["swim", "red", "bus", "map"], 3)
    ],
    endLine: enEnd("the sentences you finished")
  });

  /* ======================= 华文 K2 (topic "k2cloze") ======================= */
  function zcloze(before, after, answer, opts, diff, py) {
    var full = before + answer + after;
    return { answer: answer, options: opts, label: before + "＿＿" + after, ask: before + "＿＿" + after, askCls: "ask-sent", askPy: py, diff: diff, optionHtml: zhCard,
      prompt: [["读一读，选一选。", "zh"]], hint: [["再读一次，想一想哪个词对。", "zh"]],
      reveal: [ZTHIS, [full, "zh"], ZTAP], yes: [["对了！", "zh"], [full, "zh"]] };
  }
  add("zh-k2-cloze", "zh", "k2cloze", {
    title: "选词填空", titleSay: [["选词填空。", "zh"]], sub: "Choose the word", card: "＿＿", sticker: { color: "red", mark: "词" },
    intro: [["我们来读句子，选对的词。", "zh"], ["点一点每一句。", "zh"]],
    lesson: { type: "tapAll", cls: "k2grid sentences", items: [["小猫在睡觉。", "🐱"], ["小鸟会飞。", "🐦"], ["鱼在水里游。", "🐟"], ["我爱吃面条。", "🍜"]].map(function (x, i) {
      return { id: "z" + i, html: E(x[1]), zh: { zh: x[0], py: "" }, label: x[0], say: [[x[0], "zh"]] }; }) },
    readyLine: [["真棒！来玩一个小游戏吧。", "zh"]],
    check: [
      zcloze("小猫在", "。", "睡觉", ["睡觉", "跑步", "飞", "吃饭"], 1, "xiǎo māo zài ___."),
      zcloze("小鸟会", "。", "飞", ["飞", "游", "跑", "走"], 1, "xiǎo niǎo huì ___."),
      zcloze("我爱吃", "。", "面条", ["面条", "汽车", "学校", "眼睛"], 1, "wǒ ài chī ___."),
      zcloze("鱼在水里", "。", "游", ["游", "飞", "跑", "跳"], 2, "yú zài shuǐ lǐ ___."),
      zcloze("我用嘴巴", "。", "吃饭", ["吃饭", "看", "听", "走"], 2, "wǒ yòng zuǐ ba ___."),
      zcloze("太阳很", "。", "热", ["热", "冷", "高", "圆"], 2, "tài yáng hěn ___."),
      zcloze("妈妈在", "。", "做饭", ["做饭", "睡觉", "上学", "跑步"], 2, "mā ma zài ___."),
      zcloze("我去学校", "。", "上学", ["上学", "吃饭", "睡觉", "游泳"], 2, "wǒ qù xué xiào ___."),
      zcloze("弟弟在", "。", "哭", ["哭", "笑", "跑", "跳"], 2, "dì di zài ___."),
      zcloze("车开得很", "。", "快", ["快", "慢", "大", "小"], 3, "chē kāi de hěn ___."),
      zcloze("花儿很", "。", "美", ["美", "丑", "快", "冷"], 3, "huā ér hěn ___."),
      zcloze("天气很", "，下雨了。", "冷", ["冷", "热", "高", "快"], 3, "tiān qì hěn ___, xià yǔ le.")
    ],
    endLine: zhEnd("读一读今天的句子吗？")
  });

  /* ---------- menus: the new K2 topics (track "k2"); boss art is assigned in js/rpg.js TOPIC_BOSS ---------- */
  K1.subject("ma").topics.push({ id: "k2maths", name: "K2 Maths", say: [["K2 maths.", "en"]], track: "k2", acts: ["ma-k2-bonds", "ma-k2-addsub", "ma-k2-compare", "ma-k2-patterns"] });
  K1.subject("en").topics.push({ id: "k2word", name: "K2 Word Skills", say: [["K2 word skills.", "en"]], track: "k2", acts: ["en-k2-end", "en-k2-missing", "en-k2-cloze"] });
  K1.subject("zh").topics.push({ id: "k2cloze", name: "K2 选词 Sentences", say: [["K2选词。", "zh"]], track: "k2", acts: ["zh-k2-cloze"] });
})();
