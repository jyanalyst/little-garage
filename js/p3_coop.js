/* Crystal Quest 水晶勇者: the Partner Hero's question pool for Co-op Boss Quests and Friendly Battles.
   Singapore MOE Primary 3 level, multiple choice (4 text options, no audio). Topics: times tables 6-9 and division,
   3-digit add / subtract, 1-step and 2-step word problems (roles only - "a baker", "the class", "a shop" - never a real
   name), fractions (equivalent, compare), money, time, length / mass / volume, English vocabulary (synonyms, meaning in
   context) and grammar (tense, subject-verb agreement, prepositions).
   Each item: { id, topic, q, opts:[4 unique strings, answer among them], a, hint }. Deterministic shuffle so a test can
   reproduce a battle; coop.js never repeats an item within one battle. No DOM, no network, loadable in Node for tests. */
var P3 = (function () {
  "use strict";
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(list, rnd) {
    var a = list.slice(), rand = rnd || Math.random, i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(rand() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  var items = [], seqn = 0;
  function rot(arr, k) { k = ((k % arr.length) + arr.length) % arr.length; return arr.slice(k).concat(arr.slice(0, k)); }
  /* add(topic, question, answer, distractors[, hint]): builds a 4-option item. Options are made unique; the answer sits in a
     different place for each item (a fixed rotation by its sequence number) so it is never always first. Everything is
     deterministic - no clocks, no random at build time. */
  function add(topic, q, a, ds, hint) {
    a = String(a);
    var opts = [a], i;
    for (i = 0; i < ds.length; i++) { var d = String(ds[i]); if (opts.indexOf(d) < 0) opts.push(d); }
    var numeric = /^\-?\d+$/.test(a), n = 1;
    while (opts.length < 4 && numeric && n < 60) { var cand = String(Number(a) + n); if (opts.indexOf(cand) < 0 && Number(cand) >= 0) opts.push(cand); n++; }
    if (opts.length < 4) return; // a non-numeric item must supply enough distractors; skip a malformed one rather than ship 3 options
    opts = opts.slice(0, 4);
    seqn++;
    items.push({ id: "p3-" + seqn, topic: topic, q: q, opts: rot(opts, seqn % 4), a: a, hint: hint || "" });
  }

  /* ---- times tables 6-9 ---- */
  [6, 7, 8, 9].forEach(function (t) {
    for (var m = 3; m <= 9; m++) {
      var a = t * m;
      add("times-tables", "What is " + t + " × " + m + "?", a, [a + t, a - t, a + 1], "Count up in " + t + "s: " + t + ", " + (2 * t) + ", " + (3 * t) + " …");
    }
  });
  /* ---- division (the other way round) ---- */
  [[48, 6], [54, 6], [42, 7], [63, 7], [56, 8], [72, 8], [64, 8], [81, 9], [54, 9], [36, 6], [49, 7], [45, 9], [40, 8], [35, 7], [66, 6], [77, 7]].forEach(function (p) {
    var a = p[0] / p[1];
    add("division", "What is " + p[0] + " ÷ " + p[1] + "?", a, [a + 1, a - 1, a + 2], p[1] + " × ? = " + p[0] + ". Think of the " + p[1] + " times table.");
  });
  /* ---- 3-digit addition ---- */
  [[234, 125], [347, 216], [408, 273], [156, 338], [529, 164], [275, 318], [643, 129], [182, 457], [390, 285], [466, 227], [318, 254], [705, 188], [249, 136], [512, 379]].forEach(function (p) {
    var a = p[0] + p[1];
    add("add-3digit", "What is " + p[0] + " + " + p[1] + "?", a, [a + 10, a - 10, a + 100], "Add the ones, then the tens, then the hundreds.");
  });
  /* ---- 3-digit subtraction ---- */
  [[456, 123], [538, 245], [602, 158], [714, 386], [345, 176], [800, 265], [523, 147], [671, 289], [430, 185], [905, 318], [562, 234], [748, 359], [410, 127], [633, 248]].forEach(function (p) {
    var a = p[0] - p[1];
    add("sub-3digit", "What is " + p[0] + " − " + p[1] + "?", a, [a + 10, a - 10, a - 100], "Take away the ones, then the tens, then the hundreds.");
  });

  /* ---- 1-step word problems (roles only, never a real name) ---- */
  add("word-1step", "A baker makes 8 trays of buns with 6 buns on each tray. How many buns is that?", 48, [42, 54, 36], "8 groups of 6 = 8 × 6.");
  add("word-1step", "The class shares 72 crayons equally among 9 children. How many crayons does each child get?", 8, [7, 9, 6], "72 ÷ 9.");
  add("word-1step", "A shop sells 7 boxes of pencils. Each box holds 9 pencils. How many pencils in all?", 63, [54, 72, 56], "7 × 9.");
  add("word-1step", "A library has 245 books on one shelf and 138 on another. How many books altogether?", 383, [373, 393, 283], "245 + 138.");
  add("word-1step", "A farmer picks 420 apples and sells 185. How many apples are left?", 235, [245, 225, 335], "420 − 185.");
  add("word-1step", "A baker bakes 6 cakes each day. How many cakes in a week (7 days)?", 42, [48, 36, 49], "6 × 7.");
  add("word-1step", "The class puts 56 chairs into rows of 8. How many rows are there?", 7, [8, 6, 9], "56 ÷ 8.");
  add("word-1step", "A shop has 500 balloons and gives away 274. How many balloons are left?", 226, [236, 216, 326], "500 − 274.");
  add("word-1step", "A gardener plants 9 rows of 7 flowers. How many flowers in all?", 63, [56, 72, 54], "9 × 7.");
  add("word-1step", "A team scores 128 points in the first game and 136 in the second. How many points in all?", 264, [254, 274, 164], "128 + 136.");
  /* ---- 2-step word problems ---- */
  add("word-2step", "A shop has 3 boxes of 8 apples. It sells 10 apples. How many apples are left?", 14, [24, 4, 34], "3 × 8 = 24, then 24 − 10.");
  add("word-2step", "A baker makes 48 buns and packs them into bags of 6, then gives 2 bags away. How many bags are left?", 6, [8, 5, 7], "48 ÷ 6 = 8, then 8 − 2.");
  add("word-2step", "The class collects 25 red and 35 blue stickers, then shares them among 6 children. How many each?", 10, [12, 8, 9], "25 + 35 = 60, then 60 ÷ 6.");
  add("word-2step", "A shop has 200 cups. It sells 4 boxes of 25 cups. How many cups are left?", 100, [75, 125, 150], "4 × 25 = 100, then 200 − 100.");
  add("word-2step", "A library lends 9 books to each of 7 classes, then 5 are returned. How many books are still out?", 58, [63, 53, 68], "9 × 7 = 63, then 63 − 5.");
  add("word-2step", "A farmer has 6 baskets of 9 eggs and breaks 4 eggs. How many good eggs are left?", 50, [54, 46, 58], "6 × 9 = 54, then 54 − 4.");
  add("word-2step", "A team wins 7 games worth 8 points each and loses 1 game worth 0. How many points in all?", 56, [48, 64, 49], "7 × 8 = 56, add the lost game's 0.");
  add("word-2step", "A shop buys 320 pens and 180 pencils, then sells 250. How many are left?", 250, [300, 200, 240], "320 + 180 = 500, then 500 − 250.");
  add("word-2step", "A baker shares 36 cookies among 4 plates, then adds 3 cookies to each plate. How many on each plate?", 12, [9, 15, 11], "36 ÷ 4 = 9, then 9 + 3.");
  add("word-2step", "The class has 8 tables with 5 chairs each, then 6 chairs are taken away. How many chairs are left?", 34, [40, 30, 46], "8 × 5 = 40, then 40 − 6.");

  /* ---- fractions (equivalent, compare) ---- */
  add("fractions", "Which fraction is equal to 1/2?", "3/6", ["2/3", "1/3", "2/5"], "3 is half of 6.");
  add("fractions", "Which fraction is equal to 1/3?", "2/6", ["2/4", "1/6", "2/5"], "2 is a third of 6.");
  add("fractions", "Which fraction is the same as 2/4?", "1/2", ["1/4", "3/4", "2/3"], "Divide the top and bottom by 2.");
  add("fractions", "Which is larger: 3/5 or 2/5?", "3/5", ["2/5", "they are equal", "cannot tell"], "Same bottom number, so compare the tops.");
  add("fractions", "Which is smaller: 1/4 or 1/3?", "1/4", ["1/3", "they are equal", "both are 1"], "The more equal parts, the smaller each part.");
  add("fractions", "Which fraction is equal to 2/3?", "4/6", ["3/6", "2/6", "4/8"], "Multiply top and bottom by 2.");
  add("fractions", "Which fraction is equal to 3/4?", "6/8", ["4/8", "3/8", "5/8"], "Multiply top and bottom by 2.");
  add("fractions", "Which is larger: 5/8 or 3/8?", "5/8", ["3/8", "they are equal", "4/8"], "Same bottom number, compare the tops.");
  add("fractions", "Which fraction is equal to 1/4?", "2/8", ["2/6", "1/8", "3/8"], "2 is a quarter of 8.");
  add("fractions", "Which is larger: 1/2 or 2/5?", "1/2", ["2/5", "they are equal", "1/5"], "1/2 = 5/10 and 2/5 = 4/10.");
  add("fractions", "Which fraction is the same as 4/8?", "1/2", ["1/4", "3/4", "3/8"], "Divide top and bottom by 4.");
  add("fractions", "Which is smaller: 2/7 or 5/7?", "2/7", ["5/7", "they are equal", "7/7"], "Same bottom number, compare the tops.");

  /* ---- money (dollars & cents) ---- */
  add("money", "What is $3.45 + $2.30?", "$5.75", ["$5.65", "$5.85", "$6.75"], "Add the dollars, then the cents.");
  add("money", "What is $10.00 − $4.65?", "$5.35", ["$5.45", "$6.35", "$5.25"], "Take $4.65 from $10.00.");
  add("money", "How many cents are there in $2.40?", "240", ["204", "24", "2400"], "$1 = 100 cents.");
  add("money", "How much is 3 pens at $1.20 each?", "$3.60", ["$3.20", "$4.20", "$3.40"], "3 × $1.20.");
  add("money", "A toy costs $8.90. You pay $10. What is the change?", "$1.10", ["$1.90", "$2.10", "$1.00"], "$10.00 − $8.90.");
  add("money", "What is $6.25 + $1.75?", "$8.00", ["$7.90", "$8.10", "$7.00"], "25c + 75c = $1.");
  add("money", "How many 50-cent coins make $4.50?", "9", ["8", "10", "7"], "$4.50 ÷ $0.50.");
  add("money", "What is $5.00 − $2.85?", "$2.15", ["$2.25", "$3.15", "$2.05"], "Count up from $2.85 to $5.00.");
  add("money", "A book is $7.40 and a bookmark is $0.95. How much altogether?", "$8.35", ["$8.25", "$8.45", "$7.35"], "$7.40 + $0.95.");
  add("money", "How much is 4 stickers at 35 cents each?", "$1.40", ["$1.20", "$1.60", "$1.35"], "4 × 35c = 140c.");
  add("money", "What is half of $9.00?", "$4.50", ["$4.00", "$5.50", "$3.50"], "$9.00 ÷ 2.");
  add("money", "You have $20. You spend $12.75. How much is left?", "$7.25", ["$7.35", "$8.25", "$7.15"], "$20.00 − $12.75.");

  /* ---- time (am/pm, durations) ---- */
  add("time", "What time is 3 hours after 10:00 am?", "1:00 pm", ["1:00 am", "7:00 am", "3:00 pm"], "10, 11, 12 noon, then 1 pm.");
  add("time", "How many minutes are there in 2 hours?", "120", ["100", "90", "60"], "1 hour = 60 minutes.");
  add("time", "What time is 30 minutes after 8:45 am?", "9:15 am", ["9:05 am", "8:15 am", "9:45 am"], "8:45 + 15 mins = 9:00, + 15 more.");
  add("time", "How many minutes from 2:15 pm to 3:00 pm?", "45", ["30", "15", "60"], "From 2:15 to 3:00.");
  add("time", "Which is in the morning?", "7:30 am", ["7:30 pm", "9:00 pm", "11:00 pm"], "am means before noon.");
  add("time", "How many hours from 9:00 am to 5:00 pm?", "8", ["7", "9", "6"], "Count on from 9 am to 5 pm.");
  add("time", "What time is 15 minutes before 6:00 pm?", "5:45 pm", ["6:15 pm", "5:15 pm", "5:55 pm"], "6:00 − 15 minutes.");
  add("time", "How many seconds are there in 3 minutes?", "180", ["150", "120", "300"], "1 minute = 60 seconds.");
  add("time", "A film starts at 4:00 pm and lasts 2 hours. When does it end?", "6:00 pm", ["6:00 am", "2:00 pm", "8:00 pm"], "4 pm + 2 hours.");
  add("time", "How many minutes in one and a half hours?", "90", ["60", "120", "75"], "60 + 30.");

  /* ---- length / mass / volume ---- */
  add("measure", "How many centimetres are there in 2 metres?", "200", ["20", "2000", "120"], "1 m = 100 cm.");
  add("measure", "How many grams are there in 3 kilograms?", "3000", ["300", "30", "3300"], "1 kg = 1000 g.");
  add("measure", "How many millilitres are there in 1 litre?", "1000", ["100", "10", "1100"], "1 L = 1000 ml.");
  add("measure", "A rope is 150 cm long. How long is that in metres and centimetres?", "1 m 50 cm", ["15 m", "1 m 5 cm", "150 m"], "100 cm = 1 m.");
  add("measure", "Which is heavier: 2 kg or 1800 g?", "2 kg", ["1800 g", "they are equal", "cannot tell"], "2 kg = 2000 g.");
  add("measure", "How many centimetres are there in half a metre?", "50", ["5", "500", "25"], "Half of 100 cm.");
  add("measure", "A bottle holds 2 litres. How many 500 ml cups can it fill?", "4", ["3", "5", "2"], "2000 ml ÷ 500 ml.");
  add("measure", "Which is longer: 1 m or 90 cm?", "1 m", ["90 cm", "they are equal", "cannot tell"], "1 m = 100 cm.");
  add("measure", "How many grams are there in half a kilogram?", "500", ["50", "5000", "250"], "Half of 1000 g.");
  add("measure", "A jug has 1500 ml of water. How much is that in litres and millilitres?", "1 L 500 ml", ["15 L", "1 L 50 ml", "150 ml"], "1000 ml = 1 L.");
  add("measure", "Three boxes each weigh 250 g. What is the total mass?", "750 g", ["500 g", "1000 g", "650 g"], "3 × 250 g.");
  add("measure", "A pencil is 12 cm and a crayon is 8 cm. How much longer is the pencil?", "4 cm", ["20 cm", "6 cm", "2 cm"], "12 cm − 8 cm.");

  /* ---- English vocabulary (synonyms / meaning in context) ---- */
  add("vocab", "Which word means the same as 'happy'?", "glad", ["angry", "tired", "sad"], "A synonym has a similar meaning.");
  add("vocab", "Which word means the same as 'big'?", "large", ["tiny", "quick", "loud"], "Big and large mean nearly the same.");
  add("vocab", "Which word is the opposite of 'begin'?", "end", ["start", "open", "go"], "The opposite of begin is end.");
  add("vocab", "Which word means the same as 'quick'?", "fast", ["slow", "heavy", "quiet"], "Quick and fast are synonyms.");
  add("vocab", "The soup was piping hot. 'Piping hot' means the soup was ___.", "very hot", ["a little warm", "cold", "frozen"], "Piping hot = very hot.");
  add("vocab", "Which word means the same as 'tired'?", "sleepy", ["awake", "hungry", "happy"], "Tired and sleepy are close in meaning.");
  add("vocab", "Which word is the opposite of 'empty'?", "full", ["light", "small", "open"], "Empty ↔ full.");
  add("vocab", "She was thrilled to win. 'Thrilled' means very ___.", "excited", ["bored", "upset", "sleepy"], "Thrilled = very excited.");
  add("vocab", "Which word means the same as 'shout'?", "yell", ["whisper", "walk", "sit"], "Shout and yell are synonyms.");
  add("vocab", "Which word is the opposite of 'ancient'?", "modern", ["old", "huge", "dark"], "Ancient means very old; modern means new.");
  add("vocab", "The path was narrow. 'Narrow' is the opposite of ___.", "wide", ["long", "short", "deep"], "Narrow ↔ wide.");
  add("vocab", "Which word means the same as 'brave'?", "bold", ["afraid", "shy", "weak"], "Brave and bold are synonyms.");

  /* ---- English grammar (tense, subject-verb agreement, prepositions) ---- */
  add("grammar", "Choose the correct word: 'She ___ to school every day.'", "walks", ["walk", "walking", "walked"], "A singular subject takes 'walks'.");
  add("grammar", "Choose the correct word: 'They ___ playing in the park now.'", "are", ["is", "am", "be"], "They go with 'are'.");
  add("grammar", "Choose the correct word: 'Yesterday we ___ a film.'", "watched", ["watch", "watches", "watching"], "Yesterday means past tense.");
  add("grammar", "Choose the correct word: 'The book is ___ the table.'", "on", ["in", "at", "of"], "Something resting on a surface is 'on'.");
  add("grammar", "Choose the correct word: 'He ___ his homework already.'", "has", ["have", "having", "haves"], "He goes with 'has'.");
  add("grammar", "Choose the correct word: 'The cat is hiding ___ the box.'", "under", ["on", "of", "since"], "Below something is 'under'.");
  add("grammar", "Choose the correct word: 'My friends ___ coming tomorrow.'", "are", ["is", "was", "am"], "Friends is plural, so 'are'.");
  add("grammar", "Choose the correct word: 'Last week she ___ to the zoo.'", "went", ["go", "goes", "going"], "Last week means past tense.");
  add("grammar", "Choose the correct word: 'We will meet ___ 3 o'clock.'", "at", ["on", "in", "to"], "A clock time takes 'at'.");
  add("grammar", "Choose the correct word: 'The dog ___ loudly every night.'", "barks", ["bark", "barking", "barked"], "The dog (singular) takes 'barks'.");
  add("grammar", "Choose the correct word: 'There ___ five apples in the basket.'", "are", ["is", "was", "am"], "Five apples is plural, so 'are'.");
  add("grammar", "Choose the correct word: 'She jumped ___ the puddle.'", "over", ["under", "at", "since"], "Jumping across the top is 'over'.");

  return {
    items: items,
    byTopic: function (t) { return items.filter(function (x) { return x.topic === t; }); },
    shuffle: shuffle, mulberry: mulberry,
    deal: function (n, seed) { return shuffle(items, seed == null ? undefined : mulberry(seed)).slice(0, n == null ? items.length : n); }
  };
})();
if (typeof module === "object" && module.exports) module.exports = P3;
