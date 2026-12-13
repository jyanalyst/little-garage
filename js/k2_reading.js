/* K2 Reading (English and 华文), K2 -> P1 (MOE NEL 2022 pitch). Loaded after chinese.js; adds six activities and one new topic
   ("K2 Reading" / "K2 阅读") to the English and 华文 subjects. Same shape as the K1 activities: a tap-to-hear lesson of 12 things,
   then a no-fail boss battle that draws 6 questions from a pool of 12, then the victory screen: boss XP and a Rare / Epic / Legendary gear drop (js/rpg.js).
   English (from the E-Bridge K1 report gaps): blending CVC words, sight words, short sentences.
   华文: 常见字, 部首 (the radicals named in the report), 读短句. Mandarin only inside the activities; pinyin follows the grown-ups' toggle.
   Every spoken line is a [text, "en"|"zh"|"snd"] pair so tools/lines.js can list the lines that still need a recording.
   Until a clip is recorded js/speech.js says the line with the device voice, so nothing blocks. Pictures are emoji or the RPG art in js/art.js. */
(function () {
  "use strict";
  var ACTS = K1.ACTS, SND = K1.SND;
  var YES = ["Yes!", "en"], THIS = ["This one!", "en"], ZTHIS = [["看，是这个。", "zh"], ["点一点。", "zh"]];
  function cap(x) { return x.charAt(0).toUpperCase() + x.slice(1); }
  function wd(w) { return [cap(w) + ".", "en"]; }
  function E(e) { return '<span class="emoji">' + e + '</span>'; }
  function sticker(color, mark) { return { color: color, mark: mark }; }
  function add(id, subj, topic, a) { a.id = id; a.subject = subj; a.topic = topic; a.lang = subj === "zh" ? "zh" : "en"; ACTS[id] = a; return id; }
  function enEnd(what) { return function (p) { return [["All done for today.", "en"], ["Go and tell " + p.en + " about " + what + ".", "en"]]; }; }
  function zhEnd(tail) { return function (p) { return [["今天玩完了。", "zh"], ["你想跟" + p.zh + tail, "zh"]]; }; }
  // option order: the right card sits in a different place each question (k = 0, 1, 2)
  function spin(list, k) { var n = k % list.length; return list.slice(n).concat(list.slice(0, n)); }

  /* ---------- 1. English: blend CVC words (c · a · t -> cat) ---------- */
  var BL = { cat: "🐱", sat: "🪑", pin: "📌", tap: "🚰", dog: "🐶", bus: "🚌", red: "🔴", cup: "☕", sun: "☀️", pig: "🐷", bed: "🛏️", hat: "👒" };
  var BLW = Object.keys(BL), WORDQ = { sat: 1, red: 1, tap: 1 }; // no clear picture: these three are matched to a written word
  function sounds(w) { return w.split("").map(function (L) { return SND[L] || [L, "snd"]; }); }
  function dots(w) { return w.split("").join(" · "); }
  var BLEND_OPTS = { cat: ["dog", "cat", "sun"], pin: ["pin", "bed", "hat"], dog: ["cup", "pig", "dog"], bus: ["bus", "cat", "bed"], cup: ["hat", "cup", "dog"], sun: ["pig", "pin", "sun"],
    pig: ["pig", "bus", "cup"], bed: ["sun", "bed", "cat"], hat: ["bed", "pin", "hat"], sat: ["cat", "sat", "hat"], red: ["red", "bed", "sun"], tap: ["cup", "tap", "cat"] };
  var BLEND = add("en-k2-blend", "en", "k2read", {
    title: "Blend words", titleSay: [["Blend words.", "en"]], card: "c·a·t", sticker: sticker("blue", "c·a·t", "bmw-i3", "BMW i3", "lamborghini-revuelto", "Lamborghini Revuelto"),
    intro: [["Let's sound out some words.", "en"], ["Tap each word.", "en"]],
    lesson: { type: "tapAll", cls: "k2grid", items: BLW.map(function (w) {
      return { id: w, html: '<span class="blend-letters">' + dots(w) + '</span>' + E(BL[w]), label: "→ " + w, say: sounds(w).concat([wd(w)]) }; }) },
    readyLine: [["Well done. Now a boss battle!", "en"]],
    check: BLW.map(function (w, k) {
      var word = !!WORDQ[w], snd = sounds(w), ask = word ? "Which word is it?" : "Which picture is it?";
      return { options: spin(BLEND_OPTS[w], k), answer: w, label: w, ask: dots(w), askCls: "ask-big", prompt: [["Sound it out.", "en"]].concat(snd, [[ask, "en"]]),
        optionHtml: function (o) { return word ? '<span class="word-card">' + o + '</span>' : E(BL[o]); },
        hint: [["Let's sound it out together.", "en"]].concat(snd),
        reveal: [THIS, wd(w), [word ? "Tap the word " + w + "." : "Tap the " + w + ".", "en"]], yes: [YES, wd(w)] };
    }),
    endLine: enEnd("the words you sounded out")
  });

  /* ---------- 2. English: K2 sight words ---------- */
  var NUMW = ["", "one letter", "two letters", "three letters", "four letters"];
  var SIGHT = [["the", "👉", "The sun is up."], ["and", "➕", "I see a cat and a dog."], ["is", "➡️", "The bus is big."], ["to", "🏁", "We go to the park."], ["he", "👦", "He can run."], ["she", "👧", "She can hop."],
    ["we", "👨‍👩‍👦", "We go in the car."], ["my", "🙋", "My car is red."], ["you", "😊", "You can see me."], ["see", "👀", "I see a bus."], ["go", "🟢", "Green light, go!"], ["play", "🧸", "I can play."]];
  var SW = SIGHT.map(function (x) { return x[0]; });
  var SIGHT_OPTS = [["the", "he", "to"], ["we", "and", "go"], ["my", "is", "she"], ["to", "you", "see"], ["she", "play", "he"], ["go", "she", "the"],
    ["see", "we", "my"], ["play", "my", "is"], ["you", "to", "my"], ["and", "see", "you"], ["is", "go", "play"], ["he", "play", "we"]];
  var SI = add("en-k2-sight", "en", "k2read", {
    title: "K2 sight words", titleSay: [["Sight words.", "en"]], card: "the", sticker: sticker("green", "the", "honda-jazz", "Honda Jazz", "mclaren-senna", "McLaren Senna"),
    intro: [["These are words we can read.", "en"], ["Tap each word.", "en"]],
    lesson: { type: "tapAll", cls: "k2grid", items: SIGHT.map(function (x) {
      return { id: x[0], html: '<span class="word-card">' + x[0] + '</span><span class="emoji sm">' + x[1] + '</span>', label: "", say: [wd(x[0]), [x[2], "en"]] }; }) },
    readyLine: [["Well done.", "en"], ["Now a boss battle!", "en"]],
    check: SW.map(function (a, k) {
      var tapIt = ["Tap the word " + a + ".", "en"];
      // the right word sits in a different place each time
      var opts = SIGHT_OPTS[k];
      return { options: opts, answer: a, label: a, ask: tapIt[0], prompt: [tapIt], optionHtml: function (o) { return '<span class="word-card">' + o + '</span>'; },
        hint: [[cap(a) + " has " + NUMW[a.length] + ".", "en"]], reveal: [THIS, wd(a), tapIt], yes: [YES, wd(a)] };
    }),
    endLine: enEnd("the words you read")
  });

  /* ---------- 3. English: short sentences ---------- */
  var PIC = { car: E("🚗"), dog: E("🐶"), catbed: '<span class="emoji pair">' + E("🐱") + E("🛏️") + '</span>', sun: E("☀️"), pig: E("🐷"), hat: E("🎩"), bus: E("🚌"),
    fish: E("🐟"), cup: E("☕"), moon: E("🌙"), bee: E("🐝"), ball: E("⚽") };
  var SEN = [["car", "The red car can go."], ["dog", "I see a big dog."], ["catbed", "My cat is on the bed."], ["sun", "The sun is hot."], ["pig", "A pig is in mud."], ["hat", "He has a hat."],
    ["bus", "We go on the bus."], ["fish", "I see a fish."], ["cup", "She has a cup."], ["moon", "The moon is up."], ["bee", "The bee can hum."], ["ball", "We can kick a ball."]];
  var SE = add("en-k2-sentences", "en", "k2read", {
    title: "Short sentences", titleSay: [["Short sentences.", "en"]], card: "📖", sticker: sticker("orange", "📖", "kia-soul", "Kia Soul", "lexus-lfa", "Lexus LFA"),
    intro: [["Let's read some short sentences.", "en"], ["Tap each one.", "en"]],
    lesson: { type: "tapAll", cls: "k2grid", items: SEN.map(function (x) { return { id: x[0], html: PIC[x[0]], label: x[1], say: [[x[1], "en"]] }; }) },
    readyLine: [["Well done.", "en"], ["Now a boss battle!", "en"]],
    check: SEN.map(function (x, k) {
      var line = [x[1], "en"], others = [SEN[(k + 4) % 12][0], SEN[(k + 7) % 12][0]];
      return { options: spin([x[0]].concat(others), k + 1), answer: x[0], label: x[1], ask: x[1], askCls: "ask-sent", prompt: [["Read the sentence.", "en"], ["Tap the picture.", "en"]],
        optionHtml: function (o) { return PIC[o]; }, hint: [["Let's read it together.", "en"], line], reveal: [THIS, line, ["Tap the picture.", "en"]], yes: [YES, line] };
    }),
    endLine: enEnd("the sentences you read")
  });

  /* ---------- 4. 华文: 常见字 (beyond 认字 1 and 2) ---------- */
  var CH = [["看", "kàn", "👀", "看一看。"], ["听", "tīng", "👂", "听一听。"], ["说", "shuō", "🗣️", "说一说。"], ["读", "dú", "📖", "读书。"], ["写", "xiě", "✏️", "写字。"], ["来", "lái", "🚗💨", "车来了。"],
    ["去", "qù", "🚗➡️", "车去了。"], ["朋", "péng", "👫", "朋友。"], ["友", "yǒu", "🤝", "好朋友。"], ["学", "xué", "🏫", "上学。"], ["我", "wǒ", "🙋", "我有车。"], ["好", "hǎo", "👍", "真好！"]];
  var CPY = {}; CH.forEach(function (x) { CPY[x[0]] = x; });
  var CHARS = CH.map(function (x) { return x[0]; });
  var CHAR_OPTS = CHARS.map(function (c, k) { return spin([c, CHARS[(k + 3) % 12], CHARS[(k + 7) % 12]], k + 1); });
  add("zh-k2-chars", "zh", "k2read", {
    title: "常见字", titleSay: [["常见字。", "zh"]], sub: "Common characters", card: "看听说", sticker: sticker("purple", "字", "toyota-camry", "Toyota Camry", "aston-martin-db11", "Aston Martin DB11"),
    intro: [["我们来认字。", "zh"], ["点一点每一个字。", "zh"]],
    lesson: { type: "tapAll", cls: "k2grid hanzi-row", items: CH.map(function (x) {
      return { id: x[0], html: '<span class="hz-pic">' + x[2] + '</span>', zh: { zh: x[0], py: x[1] }, label: x[0], say: [[x[0] + "。", "zh"], [x[3], "zh"]] }; }) },
    readyLine: [["真棒！来玩一个小游戏吧。", "zh"]],
    check: CHARS.map(function (c, k) {
      var q = "哪个是" + c + "字？";
      return { answer: c, options: CHAR_OPTS[k], label: c, ask: q, askPy: "nǎ ge shì " + CPY[c][1] + " zì?", optionHtml: function (o) { return '<span class="hanzi">' + o + '</span>'; },
        prompt: [[q, "zh"]], hint: [[CPY[c][3], "zh"]], reveal: [["看，这是" + c + "字。", "zh"], ["点一点" + c + "字。", "zh"]], yes: [["对了！这是" + c + "字。", "zh"]] };
    }),
    endLine: zhEnd("说说今天认的字吗？")
  });

  /* ---------- 5. 华文: 认识部首 (the radicals named in the K1 report) ---------- */
  var RAD = [
    { g: "氵", name: "三点水", py: "sān diǎn shuǐ", ex: ["河", "海"], pic: "💧" }, { g: "木", name: "木字旁", py: "mù zì páng", ex: ["树", "林"], pic: "🌳" },
    { g: "口", name: "口字旁", py: "kǒu zì páng", ex: ["吃", "唱"], pic: "👄" }, { g: "讠", name: "言字旁", py: "yán zì páng", ex: ["说", "读"], pic: "🗣️" },
    { g: "亻", name: "单人旁", py: "dān rén páng", ex: ["你", "他"], pic: "🧍" }, { g: "艹", name: "草字头", py: "cǎo zì tóu", ex: ["花", "草"], pic: "🌱" }];
  var RCH = { 河: "hé", 海: "hǎi", 树: "shù", 林: "lín", 吃: "chī", 唱: "chàng", 说: "shuō", 读: "dú", 你: "nǐ", 他: "tā", 花: "huā", 草: "cǎo" };
  function exLine(r) { return r.ex[0] + "，" + r.ex[1] + "，都有" + r.name + "。"; }
  // A: which character has this radical (the other two cards have none of the three small marks that look alike); B: which mark is it
  var RA = [["河", ["吃", "河", "草"]], ["林", ["林", "读", "花"]], ["吃", ["树", "吃", "你"]], ["读", ["读", "树", "花"]], ["你", ["你", "河", "吃"]], ["草", ["说", "草", "林"]]];
  var RB = [["氵", ["氵", "木", "口"]], ["木", ["口", "木", "艹"]], ["口", ["口", "讠", "木"]], ["讠", ["讠", "木", "艹"]], ["亻", ["口", "亻", "艹"]], ["艹", ["氵", "口", "艹"]]];
  function radQ(r, aim, opts, kind) {
    var isA = kind === "A", q = isA ? "哪个字有" + r.name + "？" : "哪个是" + r.name + "？", ans = isA ? aim : r.g;
    return { answer: ans, options: opts, label: isA ? r.name + " " + aim : r.name, ask: q, askPy: (isA ? "nǎ ge zì yǒu " : "nǎ ge shì ") + r.py + "?",
      optionHtml: function (o) { return '<span class="hanzi">' + o + '</span>'; }, prompt: [[q, "zh"]],
      hint: [[isA ? r.name + "。" : exLine(r), "zh"]], reveal: ZTHIS, yes: [["对了！", "zh"], [r.name + "。", "zh"]] };
  }
  add("zh-k2-radicals", "zh", "k2read", {
    title: "认识部首", titleSay: [["认识部首。", "zh"]], sub: "Radicals", card: "氵木口", sticker: sticker("red", "部", "chevy-belair", "Chevy Bel Air", "pagani-zonda", "Pagani Zonda"),
    intro: [["我们来认识部首。", "zh"], ["点一点每一个。", "zh"]],
    lesson: { type: "tapAll", cls: "k2grid c3 k2rad", items: RAD.map(function (r) {
      return { id: r.g, html: '<span class="hz-pic">' + r.pic + '</span><span class="rad-ex">' + r.ex.join(" ") + '</span>', zh: { zh: r.g, py: r.py }, label: r.g, say: [[r.name + "。", "zh"], [exLine(r), "zh"]] }; }) },
    readyLine: [["真棒！来玩一个小游戏吧。", "zh"]],
    check: RA.map(function (x, i) { return radQ(RAD[i], x[0], x[1], "A"); }).concat(RB.map(function (x, i) { return radQ(RAD[i], x[0], x[1], "B"); })),
    endLine: zhEnd("说说今天的偏旁吗？")
  });

  /* ---------- 6. 华文: 读短句 ---------- */
  var ZPIC = { dog: E("🐶"), book: E("📖"), car: E("🚗"), cat: E("🐱💤"), mum: E("👩‍🍳"), noodle: E("🍜"), sun: E("☀️"), bird: E("🐦"), fish: E("🐟"), rain: E("🌧️"), school: E("🏫"), flower: E("🌸") };
  var ZS = [["dog", "小狗在跑。", "xiǎo gǒu zài pǎo."], ["book", "我喜欢看书。", "wǒ xǐ huan kàn shū."], ["car", "红车开得快。", "hóng chē kāi de kuài."], ["cat", "小猫在睡觉。", "xiǎo māo zài shuì jiào."],
    ["mum", "妈妈在做饭。", "mā ma zài zuò fàn."], ["noodle", "我爱吃面条。", "wǒ ài chī miàn tiáo."], ["sun", "太阳出来了。", "tài yáng chū lái le."], ["bird", "小鸟在唱歌。", "xiǎo niǎo zài chàng gē."],
    ["fish", "鱼在水里游。", "yú zài shuǐ lǐ yóu."], ["rain", "下雨了。", "xià yǔ le."], ["school", "我去上学。", "wǒ qù shàng xué."], ["flower", "花开了。", "huā kāi le."]];
  add("zh-k2-sentences", "zh", "k2read", {
    title: "读短句", titleSay: [["读短句。", "zh"]], sub: "Short sentences", card: "📖", sticker: sticker("yellow", "句", "porsche-cayenne", "Porsche Cayenne", "porsche-taycan", "Porsche Taycan"),
    intro: [["我们来读短句。", "zh"], ["点一点每一句。", "zh"]],
    lesson: { type: "tapAll", cls: "k2grid sentences", items: ZS.map(function (x) { return { id: x[0], html: ZPIC[x[0]], zh: { zh: x[1], py: x[2] }, label: x[1], say: [[x[1], "zh"]] }; }) },
    readyLine: [["真棒！来玩一个小游戏吧。", "zh"]],
    check: ZS.map(function (x, k) {
      var s = [x[1], "zh"], others = [ZS[(k + 4) % 12][0], ZS[(k + 7) % 12][0]];
      return { answer: x[0], options: spin([x[0]].concat(others), k + 1), label: x[1], ask: x[1], askCls: "ask-sent", askPy: x[2], optionHtml: function (o) { return ZPIC[o]; },
        prompt: [["读一读。", "zh"], ["点一点。", "zh"]], hint: [s], reveal: [ZTHIS[0], s, ZTHIS[1]], yes: [["对了！", "zh"], s] };
    }),
    endLine: zhEnd("读一读今天的句子吗？")
  });

  /* ---------- menus ---------- */
  var EN = K1.subject("en"), ZH = K1.subject("zh");
  EN.topics.push({ id: "k2read", name: "K2 Reading", say: [["K2 reading.", "en"]], acts: ["en-k2-blend", "en-k2-sight", "en-k2-sentences"] });
  ZH.topics.push({ id: "k2read", name: "K2 阅读 Reading", say: [["K2阅读。", "zh"]], acts: ["zh-k2-chars", "zh-k2-radicals", "zh-k2-sentences"] });
})();
