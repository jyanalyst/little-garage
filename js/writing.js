/* Writing and Voice Quest (K2 -> P1). Loaded after k2_reading.js; adds 15 activities and 4 topics:
   English "Writing ✍️": big letters, small letters, CVC words, sight words (look-cover-write), Word Builder, Hear and Write.
   华文 "华文写字": 写字 一 and 二 (田字格 with stroke order), 组词 (Word Builder), 造句 (Sentence Builder), 听写 (Hear and Write).
   Voice Quest (English and 华文): read aloud, and say it in a full sentence (hold-to-talk, js/voice_quest.js).
   Same shape as every other activity: a tap-to-hear lesson, then a 6-item no-fail boss battle drawn from a pool of 12, +15 XP per item,
   +60 XP and a Rare / Epic / Legendary drop for the boss. The check items have a "kind": "trace" (the canvas in js/write_pad.js),
   "build" (tap tiles in order) or "say" (Voice Quest). New lines are said by the iPad's own voice ($0, no new recordings). */
(function () {
  "use strict";
  var ACTS = K1.ACTS, SND = K1.SND;
  function E(e) { return '<span class="emoji">' + e + '</span>'; }
  // Writing and Voice Quest are K2 content: every activity is marked k2 (so solo drops use the K2 drop rule, a finished quest
  // gives the calm star + reward points, and the K2 boss rules apply: reduced damage after a hint/shown answer and Boss phase 2).
  function add(id, subj, topic, a) { a.id = id; a.subject = subj; a.topic = topic; a.lang = subj === "zh" ? "zh" : "en"; a.k2 = true; ACTS[id] = a; return id; }
  function enEnd(what) { return function (p) { return [["All done for today.", "en"], ["Go and show " + p.en + " " + what + ".", "en"]]; }; }
  function zhEnd(tail) { return function (p) { return [["今天玩完了。", "zh"], ["你想跟" + p.zh + tail, "zh"]]; }; }
  function cap(x) { return x.charAt(0).toUpperCase() + x.slice(1); }
  function wd(w) { return [cap(w) + ".", "en"]; }
  function snd(L) { return SND[L] || [L, "snd"]; }
  function sounds(w) { return w.split("").map(snd); }
  var GO = [["Well done. Now a boss battle!", "en"]], ZGO = [["真棒！来打怪兽吧！", "zh"]];

  /* a small drawing of the guide for lesson cards (strokes animate in when the card is tapped) */
  function svgGlyph(script, text) {
    var g = Glyphs.glyph(script, text); if (!g) return "";
    var pad = 10, vb = script === "zh" ? "-4 -4 108 108" : (-pad) + " -8 " + (g.w + 2 * pad) + " 128";
    var d = g.strokes.map(function (s) { return '<path pathLength="1" d="M' + s.map(function (p) { return p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" L") + '"/>'; }).join("");
    var grid = script === "zh" ? '<rect class="tz" x="0" y="0" width="100" height="100"/><path class="tzd" d="M0 50 L100 50 M50 0 L50 100 M0 0 L100 100 M100 0 L0 100"/>'
      : '<path class="rl" d="M' + (-pad) + ' 0 H' + (g.w + pad) + ' M' + (-pad) + ' 80 H' + (g.w + pad) + '"/><path class="rlm" d="M' + (-pad) + ' 40 H' + (g.w + pad) + '"/>';
    return '<svg class="glyph-svg ' + script + '" viewBox="' + vb + '" aria-hidden="true">' + grid + '<g class="gs">' + d + '</g></svg>';
  }
  K1.svgGlyph = svgGlyph;

  /* ================= English writing ================= */
  function letterAct(id, letters, upper) {
    var name = upper ? "big" : "small";
    var title = upper ? "Big letters" : "Small letters";
    function nm(L) { return [cap(name) + " " + L + ".", "en"]; }
    function says(L) { var l = L.toLowerCase(); return SND[l] ? [nm(L), SND[l]] : [nm(L)]; }
    return add(id, "en", "write", {
      title: title, titleSay: [[title + ".", "en"]], sub: upper ? "A B C" : "a b c", card: upper ? "A" : "a", sticker: { color: upper ? "blue" : "green", mark: upper ? "A" : "a" },
      intro: [["Let's write " + name + " letters.", "en"], ["Tap each letter to see how it is written.", "en"]],
      lesson: { type: "tapAll", cls: "k2grid c6 wlet", items: letters.map(function (L) { return { id: L, html: svgGlyph("en", L), label: L, say: says(L) }; }) },
      readyLine: GO,
      check: letters.map(function (L) {
        return { kind: "trace", script: "en", text: L, guide: "full", label: L, ask: "Trace the " + name + " " + L, glyphCue: L,
          prompt: [["Trace the " + name + " " + L + ".", "en"]], hint: [["Start at the green dot.", "en"], ["Follow the dotted line.", "en"]],
          reveal: [["Trace the glowing line.", "en"]], yes: [["Yes!", "en"]].concat(says(L)), sayIt: [L, "en"] };
      }),
      endLine: enEnd("your " + name + " letters")
    });
  }
  var UP = letterAct("en-w-upper", ["S", "A", "T", "P", "I", "N", "M", "D", "G", "O", "C", "E"], true);
  var LO = letterAct("en-w-lower", ["s", "a", "t", "p", "i", "n", "m", "d", "g", "o", "c", "e"], false);

  var CVC = [["cat", "🐱"], ["dog", "🐶"], ["sun", "☀️"], ["red", "🔴"], ["big", "🐘"], ["pig", "🐷"], ["hat", "👒"], ["bus", "🚌"], ["cup", "☕"], ["bed", "🛏️"], ["pin", "📌"], ["hen", "🐔"]];
  var WORDS = add("en-w-words", "en", "write", {
    title: "Trace words", titleSay: [["Trace words.", "en"]], sub: "cat · dog · sun", card: "cat", sticker: { color: "yellow", mark: "cat" },
    intro: [["Let's write some words.", "en"], ["Tap each word.", "en"]],
    lesson: { type: "tapAll", cls: "k2grid c6 wword", items: CVC.map(function (x) { return { id: x[0], html: svgGlyph("en", x[0]) + '<span class="emoji sm">' + x[1] + '</span>', label: "", say: sounds(x[0]).concat([wd(x[0])]) }; }) },
    readyLine: GO,
    check: CVC.map(function (x) {
      var w = x[0];
      return { kind: "trace", script: "en", text: w, guide: "full", label: w, ask: "Write " + w, pic: x[1], prompt: [["Write the word " + w + ".", "en"]],
        hint: [["Sound it out.", "en"]].concat(sounds(w), [["Follow the dotted line.", "en"]]), reveal: [["Trace the glowing line.", "en"]], yes: [["Yes!", "en"], wd(w)], sayIt: [w, "en"] };
    }),
    endLine: enEnd("the words you wrote")
  });

  var SIGHTW = ["the", "and", "look", "play", "jump", "see", "my", "go", "you", "we", "is", "to"];
  var SIGHTS = { the: "The sun is up.", and: "A cat and a dog.", look: "Look at me!", play: "I can play.", jump: "I can jump.", see: "I see a bus.", my: "My hat is red.", go: "Green light, go!", you: "I see you.", we: "We go home.", is: "The bus is big.", to: "We go to the park." };
  var SIGHT = add("en-w-sight", "en", "write", {
    title: "Write sight words", titleSay: [["Write sight words.", "en"]], sub: "Look, cover, write", card: "look", sticker: { color: "purple", mark: "the" },
    intro: [["Look at the word. Trace it.", "en"], ["Then turn the guide off and write it yourself.", "en"], ["Tap each word.", "en"]],
    lesson: { type: "tapAll", cls: "k2grid c6 wword", items: SIGHTW.map(function (w) { return { id: w, html: svgGlyph("en", w), label: "", say: [wd(w), [SIGHTS[w], "en"]] }; }) },
    readyLine: GO,
    check: SIGHTW.map(function (w) {
      return { kind: "trace", script: "en", text: w, guide: "full", lcw: true, label: w, ask: "Write " + w, prompt: [["Look at the word " + w + ".", "en"], ["Write it.", "en"]],
        hint: [["Turn the guide on and follow the line.", "en"]], reveal: [["Trace the glowing line.", "en"]], yes: [["Yes!", "en"], wd(w)], sayIt: [w, "en"] };
    }),
    endLine: enEnd("the sight words you wrote")
  });

  // Word Builder: hear the word, see the picture, tap the letter tiles in order (a miss gives the next letter's sound)
  var BUILD = [["cat", "🐱", "ox"], ["dog", "🐶", "ab"], ["sun", "☀️", "ip"], ["pig", "🐷", "at"], ["hat", "👒", "ip"], ["bus", "🚌", "an"], ["cup", "☕", "ot"], ["bed", "🛏️", "ia"], ["hen", "🐔", "ap"], ["map", "🗺️", "it"], ["see", "👀", "ao"], ["play", "🧸", "ot"]];
  function tilesFor(w, extra) { return w.split("").concat(extra.split("")); }
  function buildItem(w, pic, extra, hidden) {
    return { kind: "build", answer: w, parts: w.split(""), tiles: tilesFor(w, extra), label: w, pic: pic, hidden: !!hidden, lang: "en",
      ask: hidden ? "Spell the word you hear" : "Spell " + w,
      prompt: hidden ? [["Listen.", "en"], wd(w), ["Spell " + w + ".", "en"]] : [["Spell the word " + w + ".", "en"]],
      partSay: function (i) { return [snd(w.charAt(i))]; },
      hintFor: function (i) { return [["Listen.", "en"], snd(w.charAt(i)), ["Find the " + w.charAt(i) + ".", "en"]]; },
      hint: [["Listen.", "en"]].concat(sounds(w)), reveal: [["This one!", "en"]], yes: [["Yes!", "en"]].concat(sounds(w), [wd(w)]), sayIt: [w, "en"] };
  }
  var WB = add("en-w-build", "en", "write", {
    title: "Word Builder", titleSay: [["Word builder.", "en"]], sub: "Spell with tiles", card: "c a t", sticker: { color: "orange", mark: "abc" },
    intro: [["Let's build words with letter tiles.", "en"], ["Tap each word.", "en"]],
    lesson: { type: "tapAll", cls: "k2grid c6 wword", items: BUILD.map(function (x) { return { id: x[0], html: '<span class="word-card">' + x[0] + '</span><span class="emoji sm">' + x[1] + '</span>', label: "", say: sounds(x[0]).concat([wd(x[0])]) }; }) },
    readyLine: GO,
    check: BUILD.map(function (x) { return buildItem(x[0], x[1], x[2], false); }),
    endLine: enEnd("the words you built")
  });

  // Hear and Write: listen, then write it on a faded guide (with a one-tap Peek) or spell it with tiles, word hidden
  var DICT = [["cat", "🐱", "write"], ["pig", "🐷", "build", "at"], ["dog", "🐶", "write"], ["hat", "👒", "build", "ip"], ["sun", "☀️", "write"], ["bus", "🚌", "build", "an"],
    ["the", "👉", "write"], ["play", "🧸", "build", "ot"], ["and", "➕", "write"], ["see", "👀", "build", "ao"], ["look", "🔍", "write"], ["jump", "🤸", "build", "ae"]];
  var HW = add("en-w-dictation", "en", "write", {
    title: "Hear and Write", titleSay: [["Hear and write.", "en"]], sub: "Listen, then write", card: "👂✏️", sticker: { color: "red", mark: "✏️" },
    intro: [["Listen to each word.", "en"], ["Then you will write it.", "en"], ["Tap each word.", "en"]],
    lesson: { type: "tapAll", cls: "k2grid c6 wword", items: DICT.map(function (x) { return { id: x[0], html: '<span class="word-card">' + x[0] + '</span><span class="emoji sm">' + x[1] + '</span>', label: "", say: [wd(x[0])] }; }) },
    readyLine: GO,
    check: DICT.map(function (x) {
      var w = x[0];
      if (x[2] === "build") return buildItem(w, x[1], x[3], true);
      return { kind: "trace", script: "en", text: w, guide: "faded", dictation: true, label: w, pic: x[1], ask: "Write the word you hear",
        prompt: [["Listen.", "en"], wd(w), ["Write " + w + ".", "en"]], hint: [["Here it is.", "en"], wd(w)].concat(sounds(w)), reveal: [["Trace the glowing line.", "en"]],
        yes: [["Yes!", "en"], wd(w)], sayIt: [w, "en"] };
    }),
    endLine: enEnd("the words you heard and wrote")
  });

  /* ================= 华文写字 ================= */
  var ZW = { "一": ["一，一个的一。", "1️⃣"], "二": ["二，一二三的二。", "2️⃣"], "三": ["三，三个的三。", "3️⃣"], "人": ["人，大人的人。", "🧍"], "大": ["大，大象的大。", "🐘"], "小": ["小，小鸟的小。", "🐜"],
    "山": ["山，大山的山。", "⛰️"], "水": ["水，喝水的水。", "💧"], "火": ["火，火车的火。", "🔥"], "日": ["日，生日的日。", "☀️"], "月": ["月，月亮的月。", "🌙"], "口": ["口，门口的口。", "👄"],
    "手": ["手，小手的手。", "✋"], "目": ["目，就是眼睛。", "👁️"], "木": ["木，木头的木。", "🌳"], "田": ["田，田地的田。", "🌾"], "上": ["上，上下的上。", "⬆️"], "下": ["下，下雨的下。", "⬇️"],
    "中": ["中，中间的中。", "🎯"], "心": ["心，开心的心。", "❤️"] };
  function zhSay(ch) { return [[ch + "。", "zh"], [ZW[ch][0], "zh"]]; }
  function zhTrace(ch, guide, dict) {
    var G = Glyphs.ZH[ch];
    return { kind: "trace", script: "zh", text: ch, guide: guide, dictation: !!dict, label: ch, pic: ZW[ch][1], py: G.py, meaning: G.en,
      ask: dict ? "听写" : ch, askPy: dict ? "tīng xiě" : G.py,
      prompt: dict ? [["听一听。", "zh"]].concat(zhSay(ch), [["写一写。", "zh"]]) : [["写一写。", "zh"]].concat(zhSay(ch)),
      hint: dict ? zhSay(ch) : [["从绿色的点开始。", "zh"], ["一笔一笔跟着写。", "zh"]], reveal: [["跟着发光的线写。", "zh"]],
      yes: [["写得真好！", "zh"], [ch + "。", "zh"]], sayIt: [ch, "zh"] };
  }
  function zhCharsAct(id, chars, title, mark) {
    return add(id, "zh", "write", {
      title: title, titleSay: [[title + "。", "zh"]], sub: "田字格 Stroke order", card: mark, sticker: { color: "red", mark: mark },
      intro: [["我们来写字。", "zh"], ["点一点，看看每个字怎么写。", "zh"]],
      lesson: { type: "tapAll", cls: "k2grid c6 wzh", items: chars.map(function (ch) { return { id: ch, html: svgGlyph("zh", ch) + '<span class="emoji sm">' + ZW[ch][1] + '</span>', label: Glyphs.ZH[ch].py, say: zhSay(ch) }; }) },
      readyLine: ZGO,
      check: chars.map(function (ch) { return zhTrace(ch, "full", false); }),
      endLine: zhEnd("写一写今天的字吗？")
    });
  }
  var ZC1 = zhCharsAct("zh-w-chars1", ["一", "二", "三", "人", "大", "小", "山", "水", "火", "日", "月", "口"], "写字 一", "山");
  var ZC2 = zhCharsAct("zh-w-chars2", ["手", "目", "木", "田", "上", "下", "中", "心", "人", "大", "日", "月"], "写字 二", "心");

  // 组词: hear the word, see the picture, tap the character tiles in order
  var ZWORDS = [["大山", "dà shān", "⛰️"], ["小鱼", "xiǎo yú", "🐟"], ["太阳", "tài yáng", "☀️"], ["月亮", "yuè liang", "🌙"], ["开心", "kāi xīn", "😊"], ["读书", "dú shū", "📖"],
    ["火车", "huǒ chē", "🚂"], ["下雨", "xià yǔ", "🌧️"], ["小狗", "xiǎo gǒu", "🐶"], ["白云", "bái yún", "☁️"], ["水果", "shuǐ guǒ", "🍎"], ["大象", "dà xiàng", "🐘"]];
  function zhPool(k, avoid, n, list) { // distractor tiles from other entries that share nothing with the answer
    var out = [], i = 1;
    while (out.length < n && i < list.length * 4) { var cand = list[(k + i * 5) % list.length]; i++; cand.forEach(function (c) { if (out.length < n && avoid.indexOf(c) < 0 && out.indexOf(c) < 0) out.push(c); }); }
    return out;
  }
  function zhBuild(parts, py, pic, k, list, hidden, whole) {
    var word = parts.join(""), spoken = whole || word;
    return { kind: "build", answer: word, parts: parts, tiles: parts.concat(zhPool(k, parts, parts.length > 2 ? 2 : 2, list)), label: word, pic: pic, py: py, hidden: !!hidden, lang: "zh",
      ask: hidden ? "听写" : spoken, askPy: hidden ? "tīng xiě" : py,
      prompt: hidden ? [["听一听。", "zh"], [spoken, "zh"], ["点一点，排一排。", "zh"]] : [[spoken, "zh"], ["点一点，排一排。", "zh"]],
      partSay: function (i) { return [[parts[i], "zh"]]; },
      hintFor: function (i) { return [["先找" + parts[i] + "。", "zh"]]; },
      hint: [[spoken, "zh"]], reveal: [["看，是这个。", "zh"]], yes: [["对了！", "zh"], [spoken, "zh"]], sayIt: [spoken, "zh"] };
  }
  var ZWL = ZWORDS.map(function (x) { return x[0].split(""); });
  var ZB = add("zh-w-build", "zh", "write", {
    title: "组词", titleSay: [["组词。", "zh"]], sub: "Word Builder", card: "大山", sticker: { color: "yellow", mark: "词" },
    intro: [["我们来组词。", "zh"], ["点一点每一个词。", "zh"]],
    lesson: { type: "tapAll", cls: "k2grid c6 wzhw", items: ZWORDS.map(function (x) { return { id: x[0], html: E(x[2]), zh: { zh: x[0], py: x[1] }, label: x[0], say: [[x[0] + "。", "zh"]] }; }) },
    readyLine: ZGO,
    check: ZWORDS.map(function (x, k) { return zhBuild(x[0].split(""), x[1], x[2], k, ZWL, false); }),
    endLine: zhEnd("说说今天组的词吗？")
  });

  // 造句: hear the sentence, see the picture, tap the word tiles in order
  var ZSENT = [[["我", "爱", "妈妈"], "wǒ ài mā ma", "👩‍👦"], [["小狗", "在", "跑"], "xiǎo gǒu zài pǎo", "🐶"], [["我", "去", "上学"], "wǒ qù shàng xué", "🏫"], [["太阳", "出来了"], "tài yáng chū lái le", "☀️"],
    [["小鸟", "在", "唱歌"], "xiǎo niǎo zài chàng gē", "🐦"], [["我", "喜欢", "看书"], "wǒ xǐ huan kàn shū", "📖"], [["鱼", "在", "水里", "游"], "yú zài shuǐ lǐ yóu", "🐟"], [["花", "开了"], "huā kāi le", "🌸"],
    [["我", "会", "写字"], "wǒ huì xiě zì", "✍️"], [["月亮", "很", "大"], "yuè liang hěn dà", "🌙"], [["我", "很", "开心"], "wǒ hěn kāi xīn", "😊"], [["小猫", "在", "睡觉"], "xiǎo māo zài shuì jiào", "🐱"]];
  var ZSL = ZSENT.map(function (x) { return x[0]; });
  var ZS = add("zh-w-sentence", "zh", "write", {
    title: "造句", titleSay: [["造句。", "zh"]], sub: "Sentence Builder", card: "我爱…", sticker: { color: "green", mark: "句" },
    intro: [["我们来造句。", "zh"], ["点一点每一句。", "zh"]],
    lesson: { type: "tapAll", cls: "k2grid sentences", items: ZSENT.map(function (x) { var s = x[0].join("") + "。"; return { id: x[0].join(""), html: E(x[2]), zh: { zh: s, py: x[1] }, label: s, say: [[s, "zh"]] }; }) },
    readyLine: ZGO,
    check: ZSENT.map(function (x, k) { return zhBuild(x[0], x[1], x[2], k, ZSL, false, x[0].join("") + "。"); }),
    endLine: zhEnd("读一读今天造的句子吗？")
  });

  // 听写: listen, then write the character on a faded 田字格 (Peek if needed) or put the word together, word hidden
  var ZD = [["山", "trace"], ["太阳", "build"], ["水", "trace"], ["月亮", "build"], ["火", "trace"], ["开心", "build"], ["大", "trace"], ["小鱼", "build"], ["小", "trace"], ["读书", "build"], ["人", "trace"], ["火车", "build"]];
  var ZH_DICT = add("zh-w-dictation", "zh", "write", {
    title: "听写", titleSay: [["听写。", "zh"]], sub: "Hear and Write", card: "👂✏️", sticker: { color: "blue", mark: "听" },
    intro: [["听一听每个字和词。", "zh"], ["等一下你来写。", "zh"], ["点一点。", "zh"]],
    lesson: { type: "tapAll", cls: "k2grid c6 wzhw", items: ZD.map(function (x) {
      var wrow = ZWORDS.filter(function (w) { return w[0] === x[0]; })[0];
      return { id: x[0], html: E(wrow ? wrow[2] : ZW[x[0]][1]), zh: { zh: x[0], py: wrow ? wrow[1] : Glyphs.ZH[x[0]].py }, label: x[0], say: wrow ? [[x[0] + "。", "zh"]] : zhSay(x[0]) }; }) },
    readyLine: ZGO,
    check: ZD.map(function (x, k) {
      if (x[1] === "trace") return zhTrace(x[0], "faded", true);
      var w = ZWORDS.filter(function (r) { return r[0] === x[0]; })[0];
      return zhBuild(x[0].split(""), w[1], w[2], k, ZWL, true);
    }),
    endLine: zhEnd("写一写今天听到的字吗？")
  });

  /* ================= Voice Quest: hold-to-talk (Grok voice when allowed, free iPad voice otherwise) ================= */
  function sayItem(x, lang, talk) {
    var text = talk ? x[2] : x[0], q = talk ? x[0] : null;
    var prompt = talk
      ? (lang === "zh" ? [[q, "zh"], ["你可以这样说：", "zh"], [text, "zh"]] : [[q, "en"], ["You can say:", "en"], [text, "en"]])
      : (lang === "zh" ? [["听一听。", "zh"], [text, "zh"], ["你来读一读。", "zh"]] : [["Listen.", "en"], [text, "en"], ["Now you read it.", "en"]]);
    return { kind: "say", lang: lang, text: text, question: q, label: text, pic: x[1], py: talk ? x[3] : x[2], turns: talk ? 2 : 1, talk: !!talk,
      ask: talk ? q : (lang === "zh" ? "读一读" : "Read it aloud"), askPy: talk ? null : (lang === "zh" ? "dú yi dú" : null),
      prompt: prompt, model: [[text, lang]],
      hint: lang === "zh" ? [["再听一次。", "zh"], [text, "zh"]] : [["Listen again.", "en"], [text, "en"]],
      reveal: lang === "zh" ? [[text, "zh"]] : [[text, "en"]],
      yes: lang === "zh" ? [["说得真好！", "zh"]] : [["Great reading!", "en"]] };
  }
  var ENR = [["The cat can nap.", "🐱💤"], ["I see a red bus.", "🚌"], ["The sun is hot.", "☀️"], ["A dog can run.", "🐕"], ["I like to play.", "🧸"], ["Look at the big pig.", "🐷"],
    ["We go to the park.", "🏞️"], ["My hat is red.", "👒"], ["The fish can swim.", "🐟"], ["I can jump.", "🤸"], ["Mum and I read.", "📖"], ["The bird can sing.", "🐦"]];
  var ENT = [["What is the cat doing?", "🐱💤", "The cat is sleeping."], ["What colour is the bus?", "🚌", "The bus is red."], ["What is the dog doing?", "🐕", "The dog is running."],
    ["What do you see in the sky?", "🌙", "I see the moon."], ["What is the boy eating?", "👦🍎", "The boy is eating an apple."], ["How does the bear feel?", "🐻😊", "The bear is happy."],
    ["Where is the fish?", "🐟💧", "The fish is in the water."], ["What is the bird doing?", "🐦🎵", "The bird is singing."], ["What is the girl doing?", "👧📖", "The girl is reading a book."],
    ["What is the weather like?", "🌧️", "It is raining."], ["What does the hero hold?", "⚔️", "The hero holds a sword."], ["How many stars?", "⭐⭐⭐", "I see three stars."]];
  var ZHR = [["小狗在跑。", "🐕", "xiǎo gǒu zài pǎo."], ["我喜欢看书。", "📖", "wǒ xǐ huan kàn shū."], ["太阳出来了。", "☀️", "tài yáng chū lái le."], ["小猫在睡觉。", "🐱💤", "xiǎo māo zài shuì jiào."],
    ["我爱吃面条。", "🍜", "wǒ ài chī miàn tiáo."], ["小鸟在唱歌。", "🐦", "xiǎo niǎo zài chàng gē."], ["鱼在水里游。", "🐟", "yú zài shuǐ lǐ yóu."], ["下雨了。", "🌧️", "xià yǔ le."],
    ["花开了。", "🌸", "huā kāi le."], ["我去上学。", "🏫", "wǒ qù shàng xué."], ["月亮很大。", "🌙", "yuè liang hěn dà."], ["我很开心。", "😊", "wǒ hěn kāi xīn."]];
  var ZHT = [["小猫在做什么？", "🐱💤", "小猫在睡觉。", "xiǎo māo zài shuì jiào."], ["巴士是什么颜色的？", "🚌", "巴士是红色的。", "bā shì shì hóng sè de."], ["小狗在做什么？", "🐕", "小狗在跑步。", "xiǎo gǒu zài pǎo bù."],
    ["天上有什么？", "🌙", "天上有月亮。", "tiān shàng yǒu yuè liang."], ["小朋友在吃什么？", "👦🍎", "小朋友在吃苹果。", "xiǎo péng you zài chī píng guǒ."], ["小熊的心情怎么样？", "🐻😊", "小熊很开心。", "xiǎo xióng hěn kāi xīn."],
    ["鱼在哪里？", "🐟💧", "鱼在水里。", "yú zài shuǐ lǐ."], ["小鸟在做什么？", "🐦🎵", "小鸟在唱歌。", "xiǎo niǎo zài chàng gē."], ["小女孩在做什么？", "👧📖", "小女孩在看书。", "xiǎo nǚ hái zài kàn shū."],
    ["今天天气怎么样？", "🌧️", "今天下雨了。", "jīn tiān xià yǔ le."], ["勇士拿着什么？", "⚔️", "勇士拿着宝剑。", "yǒng shì ná zhe bǎo jiàn."], ["有几颗星星？", "⭐⭐⭐", "有三颗星星。", "yǒu sān kē xīng xing."]];
  function voiceAct(id, subj, list, talk, a) {
    var lang = subj === "zh" ? "zh" : "en";
    a.voice = true;
    a.lesson = { type: "tapAll", cls: "k2grid sentences", items: list.map(function (x, i) {
      var text = talk ? x[2] : x[0];
      return { id: "v" + i, html: E(x[1]), zh: lang === "zh" ? { zh: text, py: talk ? x[3] : x[2] } : null, label: text, say: talk ? [[x[0], lang], [text, lang]] : [[text, lang]] }; }) };
    a.check = list.map(function (x) { return sayItem(x, lang, talk); });
    return add(id, subj, "voice", a);
  }
  var VER = voiceAct("en-voice-read", "en", ENR, false, { title: "Read aloud", titleSay: [["Read aloud.", "en"]], sub: "Hold to talk", card: "🎙️", sticker: { color: "blue", mark: "🎙️" },
    intro: [["Let's read aloud.", "en"], ["Tap each sentence to hear it.", "en"]], readyLine: [["Well done.", "en"], ["Now a boss battle! Hold the button and read.", "en"]], endLine: enEnd("how you read aloud") });
  var VET = voiceAct("en-voice-talk", "en", ENT, true, { title: "Say a full sentence", titleSay: [["Say a full sentence.", "en"]], sub: "Look, answer, say it", card: "💬", sticker: { color: "orange", mark: "💬" },
    intro: [["Let's talk in full sentences.", "en"], ["Tap each picture.", "en"]], readyLine: [["Well done.", "en"], ["Now a boss battle! Hold the button and talk.", "en"]], endLine: enEnd("a picture and tell them a full sentence") });
  var VZR = voiceAct("zh-voice-read", "zh", ZHR, false, { title: "读一读", titleSay: [["读一读。", "zh"]], sub: "Read aloud", card: "🎙️", sticker: { color: "red", mark: "读" },
    intro: [["我们来读句子。", "zh"], ["点一点，听一听。", "zh"]], readyLine: [["真棒！来打怪兽吧！", "zh"], ["按住按钮读一读。", "zh"]], endLine: zhEnd("读一读今天的句子吗？") });
  var VZT = voiceAct("zh-voice-talk", "zh", ZHT, true, { title: "说一说", titleSay: [["说一说。", "zh"]], sub: "Full sentences", card: "💬", sticker: { color: "purple", mark: "说" },
    intro: [["我们来说完整的句子。", "zh"], ["点一点每一张图。", "zh"]], readyLine: [["真棒！来打怪兽吧！", "zh"], ["按住按钮说一说。", "zh"]], endLine: zhEnd("说说今天的图画吗？") });

  /* ---------- menus ---------- */
  // Writing and Voice Quest are K2 topics (track "k2"): on the default K2 track they sit on the main view next to K2 Reading
  // and K2 Word Skills / 选词 (not under "K1 practice"); on the K1 track they appear under "K2 challenge".
  var EN = K1.subject("en"), ZH = K1.subject("zh");
  EN.topics.push({ id: "write", name: "Writing ✍️", say: [["Writing.", "en"]], track: "k2", acts: [UP, LO, WORDS, SIGHT, WB, HW] });
  EN.topics.push({ id: "voice", name: "Voice Quest 🎙️", say: [["Voice quest.", "en"]], track: "k2", acts: [VER, VET] });
  ZH.topics.push({ id: "write", name: "华文写字 Writing", say: [["写字。", "zh"]], track: "k2", acts: [ZC1, ZC2, ZB, ZS, ZH_DICT] });
  ZH.topics.push({ id: "voice", name: "说一说 Voice Quest", say: [["说一说。", "zh"]], track: "k2", acts: [VZR, VZT] });
  K1.WRITING_ACTS = [UP, LO, WORDS, SIGHT, WB, HW, ZC1, ZC2, ZB, ZS, ZH_DICT];
  K1.VOICE_ACTS = [VER, VET, VZR, VZT];
})();
