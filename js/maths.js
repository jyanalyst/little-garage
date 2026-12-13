/* Maths topics 1-7 for K1 (NEL: numeracy, easy end). Loaded after activities.js; adds activities and fills the Maths topics.
   Every spoken line is a [text, "en"] pair stored in the data, so tools/lines.js can find and record all of them.
   No sums: "one more" is shown with gems only (no + or = and no written sums). */
(function () {
  "use strict";

  var N = K1.EN_NUM, ACTS = K1.ACTS;
  function cap(x) { return x.charAt(0).toUpperCase() + x.slice(1); }
  function num(n) { return [N[n], "en"]; }
  function cars(n) { return [N[n] + " gems!", "en"]; }
  function numHtml(o) { return '<span class="numeral">' + o + '</span>'; }
  var GAME = ["Now a boss battle!", "en"], YES = ["Yes!", "en"], THIS = ["This one!", "en"], AGAIN = ["Let's listen again.", "en"];
  var PALETTE = ["red", "blue", "yellow", "green", "orange", "purple"];
  // one shared stop line for the new maths topics (keeps the voice budget small)
  function endLine(p) { return [["All done for today.", "en"], ["Go and tell " + p.en + " about your gems.", "en"]]; }
  function add(id, a) { a.id = id; a.subject = "ma"; a.lang = "en"; a.endLine = a.endLine || endLine; ACTS[id] = a; }

  /* 1. Count to 20: gems roll in one by one; he taps each gem and the app says the number. */
  add("m1-count20", {
    topic: "count", title: "Count to 20", titleSay: [["Count to twenty.", "en"]], card: "20", sticker: { color: "purple", mark: "20" },
    intro: [["Gems are rolling down the castle path.", "en"], ["Tap each gem and count along.", "en"]],
    lesson: { type: "drivePast", fixed: true, rounds: [[1, 10], [11, 20]].map(function (r) {
      var nums = []; for (var i = r[0]; i <= r[1]; i++) nums.push(num(i));
      return { from: r[0], to: r[1], nums: nums, end: [cars(r[1])] }; }), more: [["More gems are coming.", "en"]] },
    readyLine: [["Great counting, all the way to twenty.", "en"], GAME],
    check: [[[3, 4, 5], 6, [6, 2, 9]], [[9, 10, 11], 12, [12, 7, 15]], [[17, 18, 19], 20, [20, 13, 16]],
            [[6, 7, 8], 9, [5, 9, 12]], [[12, 13, 14], 15, [16, 11, 15]], [[14, 15, 16], 17, [17, 18, 13]],
            [[3, 4, 5], 6, [4, 6, 8]], [[9, 10, 11], 12, [10, 12, 14]], [[17, 18, 19], 20, [20, 18, 15]],
            [[6, 7, 8], 9, [9, 6, 11]], [[12, 13, 14], 15, [13, 15, 17]], [[14, 15, 16], 17, [15, 17, 19]]].map(function (x) {
      var seq = x[0], ans = x[1];
      return { label: "after " + seq[2], answer: String(ans), options: x[2].map(String), ask: "What number comes next?", optionHtml: numHtml,
        scene: { type: "seq", seq: seq },
        prompt: seq.map(num).concat([["What number comes next?", "en"]]),
        hint: [["Count on from " + N[seq[seq.length - 1]] + ".", "en"]],
        reveal: [THIS, num(ans), ["Tap the " + N[ans] + ".", "en"]],
        yes: [YES, num(ans)] };
    })
  });

  /* 2. Number match: put the right number of gems in the chest with the numeral (1-10). */
  function bay(n) { return [["Chest number " + N[n] + ".", "en"], ["Put " + N[n] + " gems in the chest.", "en"]]; }
  add("m2-match", {
    topic: "numerals", title: "Fill the chest", titleSay: [["Fill the chest.", "en"]], card: "🗝️", sticker: { color: "blue", mark: "🗝️" },
    intro: [["Put the gems in the chest.", "en"], ["Look at the number on the chest.", "en"]],
    lesson: { type: "park", rounds: [2, 3, 4, 6].map(function (n) {
      var c = []; for (var i = 1; i <= n; i++) c.push(num(i));
      return { n: n, start: bay(n), nums: c, end: [cars(n)] }; }), full: [["The chest is full.", "en"]] },
    readyLine: [["Well done. Every chest is full.", "en"], GAME],
    check: [[3, [1, 3, 5]], [5, [5, 2, 8]], [8, [4, 8, 10]], [6, [6, 9, 2]], [2, [7, 2, 4]], [10, [7, 5, 10]],
            [3, [3, 6, 9]], [5, [1, 5, 9]], [8, [8, 3, 6]], [6, [4, 6, 8]], [2, [2, 5, 9]], [10, [10, 6, 3]]].map(function (x) {
      var n = x[0];
      return { label: "chest " + n, answer: String(n), options: x[1].map(String), ask: "Which pile has " + n + " gems?", wide: true,
        optionHtml: function (o) { return Art.group(+o); }, scene: { type: "bay", n: n },
        prompt: [["Chest number " + N[n] + ".", "en"], ["Which pile has " + N[n] + " gems?", "en"]],
        hint: [["Count the gems in each pile.", "en"]],
        reveal: [THIS, cars(n), ["Tap this pile.", "en"]],
        yes: [YES, cars(n)] };
    })
  });

  /* 3. More or fewer: two piles of gems side by side within 10. */
  var Q = { more: ["Which pile has more gems?", "en"], fewer: ["Which pile has fewer gems?", "en"] };
  var HAS = { more: ["This pile has more gems.", "en"], fewer: ["This pile has fewer gems.", "en"] };
  add("m3-more", {
    topic: "more", title: "More or fewer", titleSay: [["More or fewer.", "en"]], card: "⚖️", sticker: { color: "orange", mark: "⚖️" },
    intro: [["Two piles of gems.", "en"], ["Tap each pile to count its gems.", "en"]],
    lesson: { type: "compare", rounds: [[2, 6, "more"], [7, 3, "fewer"], [8, 4, "more"], [3, 9, "fewer"]].map(function (r) {
      return { a: r[0], b: r[1], q: r[2], start: [Q[r[2]]], sayA: [cars(r[0])], sayB: [cars(r[1])], end: [HAS[r[2]]], win: (r[2] === "more") === (r[0] > r[1]) ? "L" : "R" }; }),
      next: [["Tap each pile to count its gems.", "en"]] },
    readyLine: [["Well done.", "en"], GAME],
    check: [[4, 9, "more"], [8, 3, "fewer"], [5, 1, "more"], [2, 7, "fewer"], [10, 6, "more"], [9, 4, "fewer"],
            [1, 6, "more"], [7, 2, "fewer"], [3, 8, "more"], [9, 5, "fewer"], [6, 1, "more"], [4, 10, "fewer"]].map(function (x) {
      var win = (x[2] === "more") === (x[0] > x[1]) ? "L" : "R";
      return { label: x[2] + " (" + x[0] + " or " + x[1] + ")", answer: win, options: ["L", "R"], ask: Q[x[2]][0], wide: true, parks: { L: x[0], R: x[1] },
        optionHtml: function (o) { return Art.group(o === "L" ? x[0] : x[1], o === "L" ? "blue" : "red"); },
        prompt: [Q[x[2]]], hint: [["Count the gems in each pile.", "en"]], reveal: [THIS, HAS[x[2]], ["Tap this pile.", "en"]], yes: [YES, HAS[x[2]]] };
    })
  });

  /* 4. Sorting: by colour, then big and small. Tap the chest the gem belongs in. */
  function sortLines(k) { return { right: [["Yes! The " + k + " chest.", "en"]], wrong: [["This gem is " + k + ".", "en"], ["Try the " + k + " chest.", "en"]] }; }
  var SK = {}; ["red", "blue", "yellow", "green", "big", "small"].forEach(function (k) { SK[k] = sortLines(k); });
  function gemOf(k) { return k === "big" || k === "small" ? '<span class="sort-pic ' + k + '">' + Art.gem("green") + '</span>' : '<span class="sort-pic">' + Art.gem(k) + '</span>'; }
  add("m4-sort", {
    topic: "sorting", title: "Gem chests", titleSay: [["Gem chests.", "en"]], card: "🧰", sticker: { color: "green", mark: "🎨" },
    intro: [["Help the gems find their chests.", "en"], ["Each gem goes in its own chest.", "en"]],
    lesson: { type: "sort", fixed: true, where: [["Where does this gem go?", "en"]], phases: [
      { garages: ["red", "blue"], cars: ["red", "blue", "blue", "red"], start: [["Red gems to the red chest. Blue gems to the blue chest.", "en"]] },
      { garages: ["big", "small"], cars: ["big", "small", "small", "big"], start: [["Now big and small.", "en"], ["Big gems to the big chest. Small gems to the small chest.", "en"]] }
    ], say: SK },
    readyLine: [["Every gem is in its chest.", "en"], GAME],
    check: [["yellow", ["yellow", "green"]], ["small", ["big", "small"]], ["green", ["yellow", "green"]], ["red", ["blue", "red"]], ["big", ["big", "small"]], ["blue", ["red", "blue"]],
            ["red", ["red", "yellow"]], ["blue", ["blue", "green"]], ["green", ["green", "red"]], ["yellow", ["yellow", "blue"]], ["small", ["small", "big"]], ["big", ["small", "big"]]].map(function (x) {
      var k = x[0];
      return { label: k + " gem", answer: k, options: x[1], ask: "Where does this gem go?", scene: { type: "sortGem", kind: k },
        optionHtml: function (o) { return Art.chest(o) + '<span class="opt-word">' + o + '</span>'; },
        prompt: [["Where does this gem go?", "en"]], hint: [["Look at the gem.", "en"], ["This gem is " + k + ".", "en"]],
        reveal: [THIS, ["The " + k + " chest.", "en"], ["Tap the " + k + " chest.", "en"]], yes: SK[k].right };
    })
  });
  K1.gemOf = gemOf;

  /* 5. Patterns: AB gem patterns, what comes next? */
  function rowLine(row) { return [row.map(function (c, i) { return i ? c : cap(c); }).join(", ") + ".", "en"]; }
  add("m5-pattern", {
    topic: "patterns", title: "Gem patterns", titleSay: [["Gem patterns.", "en"]], card: "🔁", sticker: { color: "red", mark: "🔁" },
    intro: [["Look at the gems in a line.", "en"], ["Tap each gem.", "en"]],
    lesson: { type: "tapAll", row: true, fixed: true, items: ["red", "blue", "red", "blue"].map(function (c, i) { return { id: "p" + i, html: Art.gem(c), label: c, say: [[c + ".", "en"]] }; }) },
    readyLine: [rowLine(["red", "blue", "red", "blue"]), ["Red comes next.", "en"], GAME],
    check: [[["red", "blue", "red", "blue"], "red", ["red", "blue", "yellow"]], [["yellow", "green", "yellow", "green", "yellow"], "green", ["yellow", "green", "red"]],
            [["blue", "orange", "blue", "orange"], "blue", ["orange", "purple", "blue"]],
            [["green", "purple", "green", "purple"], "green", ["purple", "green", "orange"]], [["red", "yellow", "red", "yellow", "red"], "yellow", ["yellow", "red", "blue"]],
            [["orange", "green", "orange", "green"], "orange", ["green", "blue", "orange"]],
            [["red", "blue", "red", "blue"], "red", ["green", "red", "blue"]], [["yellow", "green", "yellow", "green", "yellow"], "green", ["blue", "green", "purple"]],
            [["blue", "orange", "blue", "orange"], "blue", ["blue", "yellow", "orange"]],
            [["green", "purple", "green", "purple"], "green", ["red", "green", "purple"]], [["red", "yellow", "red", "yellow", "red"], "yellow", ["green", "blue", "yellow"]],
            [["orange", "green", "orange", "green"], "orange", ["orange", "purple", "green"]]].map(function (x) {
      var row = x[0], a = x[1];
      return { label: row.join("-") + "-?", answer: a, options: x[2], ask: "What comes next?", scene: { type: "row", row: row },
        optionHtml: function (o) { return Art.gem(o); },
        prompt: [rowLine(row), ["What comes next?", "en"]], hint: [["The colours take turns.", "en"]],
        reveal: [THIS, [cap(a) + " comes next.", "en"], ["Tap the " + a + " gem.", "en"]], yes: [YES, [cap(a) + " comes next.", "en"]] };
    })
  });

  /* 6. Shapes in the castle: a round shield, a crate, a magic sign, a quest sign. */
  var SHAPE = {
    circle: { a: "A circle.", about: "A round shield is a circle.", hint: "A circle is round." },
    square: { a: "A square.", about: "This box is a square.", hint: "A square has four sides, all the same." },
    triangle: { a: "A triangle.", about: "This magic sign is a triangle.", hint: "A triangle has three sides." },
    rectangle: { a: "A rectangle.", about: "This quest sign is a rectangle.", hint: "A rectangle is long, with four sides." }
  };
  add("m6-shapes", {
    topic: "shapes", title: "Castle shapes", titleSay: [["Castle shapes.", "en"]], card: "🔺", sticker: { color: "yellow", mark: "🔺" },
    intro: [["Shapes are everywhere in the castle.", "en"], ["Tap each shape.", "en"]],
    lesson: { type: "tapAll", items: ["circle", "square", "triangle", "rectangle"].map(function (k) { return { id: k, html: Art.shape(k), label: k, say: [[SHAPE[k].a, "en"], [SHAPE[k].about, "en"]] }; }) },
    readyLine: [["Well done.", "en"], GAME],
    check: [["triangle", ["triangle", "circle", "square"]], ["circle", ["square", "circle", "rectangle"]], ["rectangle", ["triangle", "square", "rectangle"]],
            ["square", ["rectangle", "circle", "square"]], ["triangle", ["square", "triangle", "rectangle"], "Find the shape with three sides."], ["circle", ["circle", "triangle", "square"], "Find the round shape."],
            ["square", ["square", "triangle", "rectangle"]], ["rectangle", ["rectangle", "circle", "triangle"]], ["triangle", ["rectangle", "triangle", "circle"]],
            ["circle", ["circle", "rectangle", "square"]], ["square", ["circle", "square", "triangle"]], ["rectangle", ["square", "rectangle", "circle"]]].map(function (x) {
      var k = x[0], find = [x[2] || "Find the " + k + ".", "en"];
      return { label: x[2] ? k + " (" + (k === "circle" ? "round" : "three sides") + ")" : k, answer: k, options: x[1], ask: find[0], optionHtml: function (o) { return Art.shape(o); },
        prompt: [find], hint: [[SHAPE[k].hint, "en"]], reveal: [THIS, [SHAPE[k].a, "en"], ["Tap the " + k + ".", "en"]], yes: [YES, [SHAPE[k].a, "en"]] };
    })
  });

  /* 7. One more: N gems in the pile, one more drops in, how many now? (objects only) */
  function parked(n) { return [n === 1 ? "One gem." : cap(N[n]) + " gems.", "en"]; }
  function now(n) { return ["Now " + N[n] + " gems!", "en"]; }
  add("m7-onemore", {
    topic: "onemore", title: "One more gem", titleSay: [["One more gem.", "en"]], card: "💎", sticker: { color: "blue", mark: "💎" },
    intro: [["Some gems are in the pile.", "en"], ["One more gem is coming.", "en"]],
    lesson: { type: "oneMore", rounds: [1, 2, 3, 4].map(function (n) {
      var c = []; for (var i = 1; i <= n + 1; i++) c.push(num(i));
      return { n: n, start: [parked(n), ["Tap the new gem to drop it in.", "en"]], nums: c, end: [now(n + 1)] }; }) },
    readyLine: [["One more, every time!", "en"], GAME],
    check: [[3, [4, 3, 6]], [4, [5, 2, 4]], [1, [2, 1, 5]], [2, [3, 2, 4]], [5, [7, 6, 5]], [6, [7, 8, 6]],
            [1, [2, 3, 4]], [2, [1, 3, 5]], [3, [4, 5, 2]], [4, [5, 6, 3]], [5, [6, 4, 8]], [6, [7, 5, 9]]].map(function (x) {
      var n = x[0], t = n + 1, c = [];
      for (var i = 1; i <= t; i++) c.push(num(i));
      return { label: n + " and one more", answer: String(t), options: x[1].map(String), ask: "How many gems now?", optionHtml: numHtml,
        n: t, scene: { type: "oneMore", n: n },
        prompt: [parked(n), ["One more drops in.", "en"], ["How many gems now?", "en"]],
        hint: [["Let's count together.", "en"]].concat(c),
        reveal: [now(t), ["Tap the " + N[t] + ".", "en"]], yes: [YES, now(t)] };
    })
  });

  // Maths topics in NEL order; the earlier count 1-5 stays in Counting next to Count to 20
  var M = K1.subject("ma");
  M.topics = [
    { id: "count", name: "Counting", say: [["Counting.", "en"]], acts: ["ma-count5", "m1-count20"] },
    { id: "numerals", name: "Numbers and how many", say: [["Numbers and how many.", "en"]], acts: ["m2-match"] },
    { id: "more", name: "More or fewer", say: [["More or fewer.", "en"]], acts: ["m3-more"] },
    { id: "sorting", name: "Sorting", say: [["Sorting.", "en"]], acts: ["m4-sort"] },
    { id: "patterns", name: "Patterns", say: [["Patterns.", "en"]], acts: ["m5-pattern"] },
    { id: "shapes", name: "Shapes", say: [["Shapes.", "en"]], acts: ["m6-shapes"] },
    { id: "onemore", name: "One more", say: [["One more.", "en"]], acts: ["m7-onemore"] }
  ];
})();
