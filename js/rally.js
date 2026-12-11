/* Curling Rally: two drivers share one iPad and one race track (pass-and-play, or solo). Each driver answers their own level of
   maths (K1 car-maths or P3), and each car moves forward only on its own driver's turn: in 2-driver mode each lane has
   3 stops (one per turn of that driver), so after Driver 1's turn only Driver 1's car moves on, and both cars cross the
   finish line together on the last turn; solo, the one lane has 6 stops. At the finish both Curlings cheer. Nothing is
   scored, timed, ranked or called wrong. A finished rally grows the Curling (egg, baby, child, grown-up) and unlocks outfits.
   Storage (this iPad only, localStorage): k1.rally.v1 = {v:1, d:[{level,colour,wear,nick,active,rallies} x2], log:[...]}.
   Driver names are "Driver 1" / "Driver 2" unless a nickname is typed on this iPad (never shipped in the code).
   Art: img/curlings/*.webp (the same Curling set as the maths game; no new images, no credits spent). */
var K1Rally = (function () {
  "use strict";
  var KEY = "k1.rally.v1", ctx = null, S = null, armed = false; // S = the rally under way (null on the setup screen)
  var COLOURS = ["sky", "rose", "mint", "peach", "lilac", "butter"];
  var CARCOL = { sky: "blue", rose: "red", mint: "green", peach: "orange", lilac: "purple", butter: "yellow" };
  var GROWN = { sky: "sumi", rose: "tiko", mint: "sumi", peach: "tiko", lilac: "meri", butter: "tiko" };
  var WEAR = ["hat-party", "bow-pink", "scarf-knit", "glasses-gold", "backpack-explorer", "crown-flowers"]; // unlocked in this order, one per finished rally
  var WEAR_NAME = { "hat-party": "party hat", "bow-pink": "pink bow", "scarf-knit": "knit scarf", "glasses-gold": "gold glasses", "backpack-explorer": "explorer backpack", "crown-flowers": "flower crown" };
  var STAGE_AT = { baby: 1, child: 3, grown: 6 }; // finished rallies needed
  var STAGE_NAME = { egg: "Egg", baby: "Baby", child: "Child", grown: "Grown-up" };
  var LEVEL = { k1: { tag: "K1", age: "age 5" }, p3: { tag: "P3", age: "age 9" } };
  var STOPS = 6, TURNS_EACH = 3;
  function laneStops() { return S.two ? TURNS_EACH : STOPS; } // stops to the finish in each lane: 3 each with two drivers (3 turns each), 6 solo
  // where things sit on each picture (percent of the picture box): head top, eyes, neck, back; same placements as the maths game
  var ANCH = { // [x%, y%, width%] on the Curling picture: head = top of the head, eyes = middle of the two eyes (width = eye gap / 0.45), neck = just under the chin (width = about 1.6 x eye gap), back = where the backpack tucks in behind the body
    baby: { head: [57, 9], eyes: [59, 38, 66], neck: [59, 49, 48], back: [84, 57] },
    cheer: { head: [50, 8], eyes: [49, 38, 59], neck: [49, 49, 42], back: [82, 60] },
    child: { head: [46, 14], eyes: [45, 39, 55], neck: [45, 50, 40], back: [85, 60] },
    sumi: { head: [33, 10], eyes: [32, 39, 47], neck: [32, 50, 34], back: [20, 56] },
    tiko: { head: [64, 11], eyes: [65, 39, 60], neck: [65, 50, 43], back: [88, 56] },
    meri: { head: [64, 12], eyes: [65, 40, 58], neck: [65, 51, 42], back: [88, 58] } };
  // dy = nudge down (% of the picture height); clip hides the party hat's elastic loop so the cone sits on the head
  var ACC = { "hat-party": { at: "head", w: 27, dx: 0, dy: 2.5, ty: -76, rot: 8, clip: "inset(0 0 24% 0)" }, "crown-flowers": { at: "head", w: 44, dx: 0, dy: 5, ty: -35, rot: 0 },
    "bow-pink": { at: "head", w: 26, dx: 14, dy: 4, ty: -30, rot: 12 }, "glasses-gold": { at: "eyes", k: 1, dx: 0, dy: 1.5, ty: -50, rot: 0 },
    "scarf-knit": { at: "neck", k: 1, dx: 0, dy: 3, ty: -22, rot: 0 }, "backpack-explorer": { at: "back", w: 40, dx: 0, dy: 0, ty: -50, rot: 0, behind: true } };

  /* ---------- helpers ---------- */
  var Q = location.search;
  function param(name, d) { var m = new RegExp("[?&]" + name + "=(\\d+)").exec(Q); return m ? +m[1] : d; }
  var TEST = /[?&]test=1/.test(Q);
  var PAUSE = param("pause", 1300);              // calm pause after a miss (tests shorten it)
  var TICK = TEST ? 25 : 650;                     // gap between counted cars in a hint
  var ADVANCE = TEST ? 40 : 1000;                 // pause after a finished turn while the cars drive
  var seedM = /[?&]seed=(\d+)/.exec(Q), started = 0, FORCE = (/[?&]rtype=(\w+)/.exec(Q) || [])[1] || "";
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function jget(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function slotDefault(i) { return { level: i === 0 ? "k1" : "p3", colour: i === 0 ? "sky" : "peach", wear: "", nick: "", active: true, rallies: 0 }; }
  function cleanNick(n) { return String(n || "").replace(/[^\p{L}\p{M} '\-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 12); }
  function load() {
    var v = jget(KEY), out = { v: 1, d: [slotDefault(0), slotDefault(1)], log: [] };
    if (v && Array.isArray(v.d)) [0, 1].forEach(function (i) {
      var x = v.d[i]; if (!x || typeof x !== "object") return; var d = out.d[i];
      if (LEVEL[x.level]) d.level = x.level;
      if (COLOURS.indexOf(x.colour) >= 0) d.colour = x.colour;
      d.rallies = Math.max(0, Math.min(9999, x.rallies | 0));
      d.wear = WEAR.indexOf(x.wear) >= 0 && WEAR.indexOf(x.wear) < d.rallies ? x.wear : "";
      d.nick = cleanNick(x.nick); d.active = x.active !== false;
    });
    if (v && Array.isArray(v.log)) out.log = v.log.slice(0, 100);
    if (out.d[0].colour === out.d[1].colour) out.d[1].colour = COLOURS.filter(function (c) { return c !== out.d[0].colour; })[1];
    return out;
  }
  function save(s) { jset(KEY, s); }
  function stageOf(r) { return r >= STAGE_AT.grown ? "grown" : r >= STAGE_AT.child ? "child" : r >= STAGE_AT.baby ? "baby" : "egg"; }
  function nameOf(s, i) { return s.d[i].nick || "Driver " + (i + 1); }
  function nextStageText(r) {
    if (r < STAGE_AT.baby) return "Hatches after your first rally";
    function more(n) { return n + " more " + (n === 1 ? "rally" : "rallies"); }
    if (r < STAGE_AT.child) return "Grows into a child after " + more(STAGE_AT.child - r);
    if (r < STAGE_AT.grown) return "Grows up after " + more(STAGE_AT.grown - r);
    return "All grown up";
  }

  /* ---------- Curling pictures ---------- */
  function figFile(stage, colour, pose) {
    if (stage === "egg") return "egg";
    if (pose === "sleep") return "sleep-" + colour;
    if (stage === "grown") return "grown-" + GROWN[colour];
    if (stage === "child") return "child-" + colour;
    return (pose === "cheer" ? "cheer-" : "baby-") + colour;
  }
  function anchKey(stage, colour, pose) {
    if (stage === "egg" || pose === "sleep") return null;
    if (stage === "grown") return GROWN[colour];
    if (stage === "child") return "child";
    return pose === "cheer" ? "cheer" : "baby";
  }
  function fig(stage, colour, pose, wear, h, extra) { // h = picture height in px
    var f = figFile(stage, colour, pose), ak = anchKey(stage, colour, pose), an = ak && ANCH[ak], acc = "";
    if (wear && an && ACC[wear]) {
      var s = ACC[wear], pt = an[s.at], width = s.w || pt[2] * (s.k || 1);
      acc = '<img class="rr-acc' + (s.behind ? " behind" : "") + '" src="img/curlings/acc-' + wear + '.webp" alt="" draggable="false" data-wear="' + wear + '" style="left:' + (pt[0] + s.dx) + '%;top:' + (pt[1] + (s.dy || 0)) + '%;' + (s.clip ? 'clip-path:' + s.clip + ';' : '') + 'width:' + width + '%;transform:translate(-50%,' + s.ty + '%) rotate(' + s.rot + 'deg)">';
    }
    return '<span class="rr-fig ' + (extra || "") + '" data-art="' + f + '" style="height:' + h + 'px"><img class="rr-img" src="img/curlings/' + f + '.webp" alt="" draggable="false">' + acc + '</span>';
  }
  function figOf(s, i, pose, h, extra) { var d = s.d[i]; return fig(stageOf(d.rallies), d.colour, pose, d.wear, h, extra); }

  /* ---------- setup screen ---------- */
  function openSetup() {
    leave(); var s = load(); drawSetup(s);
    ctx.show("rally", ["Home", "Curling Rally"], "#home");
    ctx.setHear(null);
  }
  function card(s, i) {
    var d = s.d[i], other = s.d[1 - i], stage = stageOf(d.rallies), open = WEAR.slice(0, d.rallies);
    var h = '<div class="rr-card' + (d.active ? "" : " asleep") + '" data-slot="' + i + '"><div class="rr-card-top"><span class="rr-driver">' + esc(nameOf(s, i)) + '</span><span class="rr-levels">';
    ["k1", "p3"].forEach(function (l) { h += '<button type="button" class="rr-lvl' + (d.level === l ? " on" : "") + '" data-lvl="' + l + '"' + (d.active ? "" : " disabled") + '>' + LEVEL[l].tag + '<small>' + LEVEL[l].age + '</small></button>'; });
    h += '</span></div>';
    if (!d.active) {
      h += '<div class="rr-prev">' + fig(stage, d.colour, "sleep", "", 124) + '</div><p class="rr-note">Resting today. The rally is just for the other driver.</p>' +
        '<button type="button" class="rr-wake" data-act="wake">☀️ Join the rally</button></div>';
      return h;
    }
    h += '<div class="rr-prev">' + figOf(s, i, null, 124) + '</div><p class="rr-note">' + STAGE_NAME[stage] + ' · ' + esc(nextStageText(d.rallies)) + '</p><div class="rr-colours" role="group" aria-label="Curling colour">';
    COLOURS.forEach(function (c) {
      var taken = other.active && other.colour === c;
      h += '<button type="button" class="rr-col' + (d.colour === c ? " on" : "") + '" data-colour="' + c + '" aria-label="' + c + ' Curling"' + (taken ? " disabled" : "") + '><img src="img/curlings/baby-' + c + '.webp" alt="" draggable="false"></button>';
    });
    h += '</div><div class="rr-wears" role="group" aria-label="Outfit"><button type="button" class="rr-wear none' + (!d.wear ? " on" : "") + '" data-wear="" aria-label="No outfit">✕</button>';
    WEAR.forEach(function (w, k) {
      var ok = k < open.length;
      h += '<button type="button" class="rr-wear' + (d.wear === w ? " on" : "") + (ok ? "" : " locked") + '" data-wear="' + w + '" aria-label="' + esc(WEAR_NAME[w]) + (ok ? "" : " (not yet)") + '"' + (ok ? "" : " disabled") + '><img src="img/curlings/acc-' + w + '.webp" alt="" draggable="false">' + (ok ? "" : '<span class="lk">🔒</span>') + '</button>';
    });
    h += '</div><div class="rr-row"><input class="rr-nick" type="text" maxlength="12" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" placeholder="Nickname (optional)" value="' + esc(d.nick) + '" aria-label="Nickname, kept on this iPad only">' +
      '' + (other.active ? '<button type="button" class="rr-rest" data-act="rest">😴 Not today</button>' : "") + '</div></div>';
    return h;
  }
  function drawSetup(s) {
    var box = $("rallySetup"), both = s.d[0].active && s.d[1].active;
    box.innerHTML = '<div class="rr-cards">' + card(s, 0) + card(s, 1) + '</div>' +
      '<div class="rr-startrow"><button type="button" id="rrStart" class="big go rr-start"><span class="ico">🏁</span><span>' + (both ? "Start the rally" : "Start solo") + '</span></button></div>' +
      '<p class="rr-foot">Take turns on one iPad. No points, no winner.</p>';
    [].forEach.call(box.querySelectorAll(".rr-card"), function (el) {
      var i = +el.getAttribute("data-slot");
      function edit(fn) { var cur = load(); fn(cur.d[i], cur); save(cur); drawSetup(cur); }
      [].forEach.call(el.querySelectorAll(".rr-lvl"), function (b) { ctx.tap(b, function () { edit(function (d) { d.level = b.getAttribute("data-lvl"); }); }); });
      [].forEach.call(el.querySelectorAll(".rr-col"), function (b) { ctx.tap(b, function () { edit(function (d) { d.colour = b.getAttribute("data-colour"); }); }); });
      [].forEach.call(el.querySelectorAll(".rr-wear"), function (b) { ctx.tap(b, function () { edit(function (d) { d.wear = b.getAttribute("data-wear"); }); }); });
      var rest = el.querySelector(".rr-rest"); if (rest) ctx.tap(rest, function () { edit(function (d, all) { if (all.d[1 - i].active) d.active = false; }); });
      var wake = el.querySelector(".rr-wake"); if (wake) ctx.tap(wake, function () { edit(function (d, all) { d.active = true; if (all.d[1 - i].colour === d.colour) d.colour = COLOURS.filter(function (c) { return c !== all.d[1 - i].colour; })[0]; }); });
      var nick = el.querySelector(".rr-nick");
      if (nick) {
        var saveNick = function () { var cur = load(); cur.d[i].nick = cleanNick(nick.value); save(cur); var t = el.querySelector(".rr-driver"); if (t) t.textContent = nameOf(cur, i); };
        nick.addEventListener("input", saveNick); nick.addEventListener("change", saveNick);
      }
    });
    ctx.tap($("rrStart"), function () { var a = document.activeElement; if (a && a.blur) a.blur(); armed = true; ctx.go("#rally/play"); }, { nav: true });
  }

  /* ---------- the questions ---------- */
  var N = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven"];
  var PAL = ["red", "blue", "yellow", "green", "orange"];
  function ri(a, b) { return a + Math.floor(S.rnd() * (b - a + 1)); }
  function sh(list) { return ctx.K1.shuffle(list, S.rnd); }
  function carsHtml(n, cls, pal) {
    var h = '<div class="rr-park ' + (cls || "") + '" data-n="' + n + '">';
    for (var i = 0; i < n; i++) h += '<span class="rr-pc" data-i="' + i + '">' + ctx.Art.car(pal ? pal : PAL[i % 5]) + '</span>';
    return h + '</div>';
  }
  function grp(n, colour) { var h = '<span class="rr-grp g' + n + '">'; for (var i = 0; i < n; i++) h += '<span class="rr-mini">' + ctx.Art.car(colour) + '</span>'; return h + '</span>'; }
  function numOpt(n) { return { id: String(n), html: '<span class="rr-num">' + n + '</span>' }; }
  function near(n, lo, hi, k) { // k other numbers close to n, all different, within lo..hi
    var c = []; for (var x = n - 3; x <= n + 3; x++) if (x !== n && x >= lo && x <= hi) c.push(x);
    return sh(c).slice(0, k);
  }
  var YES = [["Yes!", "en"]];
  function carsLine(n) { return n === 1 ? ["One car.", "en"] : [N[n] + " cars!", "en"]; }
  var K1T = {
    count: function () {
      var n = ri(1, 10), opts = sh([n].concat(near(n, 1, 10, 2)));
      return { type: "count", label: "count " + n, ask: "How many cars?", say: [["How many cars?", "en"]], scene: carsHtml(n, "count"),
        options: opts.map(numOpt), answer: String(n), yes: YES, reveal: [["This one!", "en"], carsLine(n)],
        hintSteps: function (c) { var st = [{ say: [["Let's count together.", "en"]], wait: TEST ? 20 : 1200 }]; for (var k = 1; k <= n; k++) (function (k) { st.push({ fn: function () { c.mark(".rr-pc", k - 1); }, say: [[N[k], "en"]], wait: TICK }); })(k); return st; } };
    },
    more: function () {
      var a = ri(1, 8), b = ri(1, 8); while (b === a) b = ri(1, 8);
      var fewer = S.rnd() < 0.5, ans = fewer ? (a < b ? "A" : "B") : (a > b ? "A" : "B"), word = fewer ? "fewer" : "more";
      function opt(id, n, col) { return { id: id, html: grp(n, col) + '<span class="rr-badge" data-n="' + n + '">' + n + '</span>' }; }
      return { type: "more", label: word + " " + a + " v " + b, ask: "Which car park has " + word + " cars?", say: [["Which car park has " + word + " cars?", "en"]], scene: "",
        options: [opt("A", a, "red"), opt("B", b, "blue")], answer: ans, wide: true, yes: YES,
        reveal: [["This one!", "en"], ["This car park has " + word + " cars.", "en"]],
        hintSteps: function (c) { return [{ say: [["Let's count together.", "en"]], wait: TEST ? 20 : 1200 }, { fn: function () { c.badge(0); }, say: [[N[a], "en"]], wait: TICK * 2 }, { fn: function () { c.badge(1); }, say: [[N[b], "en"]], wait: TICK * 2 }]; } };
    },
    bond: function () {
      var a = ri(1, 4), good = [a, 5 - a], bad = sh([[2, 2], [3, 1], [3, 3], [2, 4], [4, 3], [1, 3], [4, 4]]).slice(0, 2), list = sh([good, bad[0], bad[1]]);
      return { type: "bond", label: "make 5 (" + good[0] + "+" + good[1] + ")", ask: "Which two groups make five cars?", say: [["Which two groups make five cars?", "en"]],
        scene: '<div class="rr-target" aria-label="five"><span>5</span><small>cars</small></div>',
        options: list.map(function (p) { return { id: p[0] + "-" + p[1], html: '<span class="rr-pair">' + grp(p[0], "red") + '<span class="rr-gap"></span>' + grp(p[1], "blue") + '</span><span class="rr-badge" data-n="' + (p[0] + p[1]) + '">' + (p[0] + p[1]) + '</span>' }; }),
        answer: good[0] + "-" + good[1], wide: true, yes: YES, reveal: [["This one!", "en"], ["five cars!", "en"]],
        hintSteps: function (c) { return [{ say: [["Let's count all the cars.", "en"]], wait: TEST ? 20 : 1400 }, { fn: function () { c.badge(0); }, wait: TICK * 2 }, { fn: function () { c.badge(1); }, wait: TICK * 2 }, { fn: function () { c.badge(2); }, wait: TICK * 2 }]; } };
    },
    onemore: function () {
      var less = S.rnd() < 0.5, n = less ? ri(3, 10) : ri(2, 9), res = less ? n - 1 : n + 1, other = less ? (n - 2 >= 1 ? n - 2 : n + 1) : n + 2;
      var opts = sh([res, n, other]);
      var scene = '<div class="rr-onemore">' + carsHtml(n, "parked") + (less ? "" : '<span class="rr-incoming">' + ctx.Art.ghost() + '</span>') + '</div>';
      return { type: "onemore", label: (less ? "one less from " : "one more to ") + n, ask: less ? "One car drives away. How many cars now?" : "One more car drives in. How many cars now?",
        say: [["Some cars are parked.", "en"], [less ? "One car drives away." : "One more car is coming.", "en"], ["How many cars now?", "en"]], scene: scene,
        options: opts.map(numOpt), answer: String(res), yes: YES, reveal: [["This one!", "en"], carsLine(res)],
        hintSteps: function (c) {
          var st = [{ say: [["Let's count together.", "en"]], wait: TEST ? 20 : 1200 }];
          for (var k = 1; k <= n; k++) (function (k) { st.push({ fn: function () { c.mark(".rr-pc", k - 1); }, say: [[N[k], "en"]], wait: TICK }); })(k);
          if (less) st.push({ fn: function () { c.fade(".rr-pc", n - 1); }, say: [["One less.", "en"]], wait: TICK * 2 });
          else st.push({ fn: function () { c.arrive(ctx.Art.car("purple")); }, say: [["One more.", "en"], [N[res], "en"]], wait: TICK * 2 });
          return st; } };
    }
  };
  /* P3 */
  var THINGS = [["stickers", "Ana", "Ben"], ["marbles", "Cara", "Dev"], ["cards", "Eli", "Fay"], ["pencils", "Gus", "Hana"], ["shells", "Ivan", "Jia"], ["coins", "Kai", "Lena"]];
  function barSvg(kind, a, b) { // a > b. total: a and b side by side; diff: two bars with the gap marked; part: whole a, part b, rest ?
    var W = 300, H = 118, u = (W - 20) / (a + b), s = '<svg class="rr-bar" viewBox="0 0 ' + W + " " + H + '" aria-hidden="true">', x0 = 10;
    function seg(x, y, w, fill, text, dash) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="30" rx="5" fill="' + fill + '" stroke="#37474f" stroke-width="2.5"' + (dash ? ' stroke-dasharray="6 4"' : "") + '/><text x="' + (x + w / 2) + '" y="' + (y + 21) + '" text-anchor="middle" font-size="19" font-weight="800" fill="#263238" font-family="sans-serif">' + text + '</text>'; }
    function brace(x1, x2, y, text) { return '<path d="M' + x1 + " " + (y + 10) + " V" + y + " H" + x2 + " V" + (y + 10) + '" fill="none" stroke="#546e7a" stroke-width="2.5"/><text x="' + ((x1 + x2) / 2) + '" y="' + (y - 5) + '" text-anchor="middle" font-size="21" font-weight="800" fill="#c62828" font-family="sans-serif">' + text + '</text>'; }
    if (kind === "total") { var wa = a * u, wb = b * u; s += brace(x0, x0 + wa + wb, 26, "?") + seg(x0, 46, wa, "#bbdefb", a) + seg(x0 + wa, 46, wb, "#ffe0b2", b); }
    else if (kind === "diff") { var uu = (W - 20) / a, wa2 = a * uu, wb2 = b * uu; s += seg(x0, 14, wa2, "#bbdefb", a) + seg(x0, 60, wb2, "#ffe0b2", b) + seg(x0 + wb2, 60, wa2 - wb2, "#fff", "?", true); }
    else { var ub = (W - 20) / a, wb3 = b * ub; s += brace(x0, x0 + a * ub, 28, a) + seg(x0, 48, wb3, "#ffe0b2", b) + seg(x0 + wb3, 48, a * ub - wb3, "#fff", "?", true); }
    return s + '</svg>';
  }
  var P3T = {
    story: function () {
      var t = THINGS[ri(0, THINGS.length - 1)], kind = ["total", "diff", "part"][ri(0, 2)], a = ri(14, 48), b = ri(8, a - 4);
      if (kind === "total") { var tot = a + b; a = ri(12, 45); b = ri(10, 40); }
      var thing = t[0], X = t[1], Y = t[2], story, key, tip;
      if (kind === "total") { story = X + " has " + a + " " + thing + ". " + Y + " has " + b + " " + thing + ". How many " + thing + " do they have <mark>altogether</mark>?"; tip = "“Altogether” means put the two parts together."; }
      else if (kind === "diff") { story = X + " has " + a + " " + thing + ". " + Y + " has " + b + " " + thing + ". <mark>How many more</mark> " + thing + " does " + X + " have than " + Y + "?"; tip = "“How many more” means compare two bars. The gap is the answer."; }
      else { story = "There are " + a + " " + thing + " in a box. " + b + " are red. <mark>The rest</mark> are blue. How many are blue?"; tip = "“The rest” means one part of the whole."; }
      var hi = Math.max(a, b), lo = Math.min(a, b), opts = sh(["total", "diff", "part"]);
      return { type: "story", label: "bar model: " + kind, ask: story, say: null, scene: "", wide: true, bars: true,
        options: opts.map(function (k) { return { id: k, html: barSvg(k, hi, lo) }; }), answer: kind, yes: YES, reveal: [],
        hintHtml: tip };
    },
    times: function () {
      var a = ri(2, 9), b = ri(3, 10), p = a * b, v = ri(0, 3), ans, ask, rows, cols, tip;
      if (v === 0) { ans = p; ask = a + " × " + b + " = ?"; rows = a; cols = b; tip = a + " rows of " + b + " dots."; }
      else if (v === 1) { ans = a; ask = p + " ÷ " + b + " = ?"; rows = a; cols = b; tip = "Share " + p + " dots into rows of " + b + ". How many rows?"; }
      else if (v === 2) { ans = p; ask = a + " boxes hold " + b + " cars each. How many cars in all?"; rows = a; cols = b; tip = a + " boxes of " + b + " cars."; }
      else { ans = b; ask = p + " cars share equally into " + a + " boxes. How many cars in each box?"; rows = a; cols = b; tip = a + " boxes. Put one car in each box again and again."; }
      var cand = [ans + 1, ans - 1, ans + a, ans - a, ans + b, ans - b, ans + 10, ans - 10, ans * 2].filter(function (x) { return x > 0 && x !== ans; }), seen = {}, uniq = [];
      cand.forEach(function (x) { if (!seen[x]) { seen[x] = 1; uniq.push(x); } });
      var dots = '<svg class="rr-dots" viewBox="0 0 ' + (cols * 14 + 8) + " " + (rows * 14 + 8) + '" aria-hidden="true">'; for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) dots += '<circle cx="' + (12 + c * 14) + '" cy="' + (12 + r * 14) + '" r="4.6" fill="' + (r % 2 ? "#1e88e5" : "#fb8c00") + '"/>'; dots += "</svg>";
      return { type: "times", label: ask.replace(" = ?", ""), ask: ask, say: null, scene: "", options: sh([ans].concat(sh(uniq).slice(0, 2))).map(numOpt), answer: String(ans), yes: YES, reveal: [], hintHtml: '<span class="rr-tip">' + esc(tip) + "</span>" + dots };
    },
    sums: function () {
      var v = ri(0, 4), a, b, ans, op, steps = [], nb;
      if (v === 0) { a = ri(26, 79); b = ri(15, 69); op = "+"; }
      else if (v === 1) { a = ri(120, 640); b = ri(23, 78); op = "+"; }
      else if (v === 2) { a = ri(150, 560); b = ri(110, 380); op = "+"; }
      else if (v === 3) { a = ri(240, 780); b = ri(23, 88); op = "−"; }
      else { a = ri(500, 900); b = ri(150, 480); op = "−"; }
      ans = op === "+" ? a + b : a - b;
      var parts = [Math.floor(b / 100) * 100, Math.floor((b % 100) / 10) * 10, b % 10].filter(function (x) { return x > 0; }), cur = a;
      parts.forEach(function (p) { var nx = op === "+" ? cur + p : cur - p; steps.push(cur + " " + op + " " + p + " = " + nx); cur = nx; });
      var cand = [ans + 10, ans - 10, ans + 1, ans - 1, ans + 100, ans - 100].filter(function (x) { return x > 0 && x !== ans; });
      return { type: "sums", label: a + " " + op + " " + b, ask: a + " " + op + " " + b + " = ?", say: null, scene: "", options: sh([ans].concat(sh(cand.slice(0, 4)).slice(0, 2))).map(numOpt), answer: String(ans), yes: YES, reveal: [],
        hintHtml: '<span class="rr-tip">Split ' + b + ' into parts and go step by step:</span><span class="rr-steps">' + steps.map(function (x) { return '<span class="rr-step">' + x + '</span>'; }).join('<span class="rr-arrow">→</span>') + '</span>' };
    }
  };
  function plan(level, count) { // a varied list of question types for one driver (each type before any repeats)
    var types = level === "k1" ? ["count", "more", "bond", "onemore"] : ["story", "times", "sums"], out = [];
    if (FORCE && types.indexOf(FORCE) >= 0) types = [FORCE]; // test hook: ?rtype=count
    while (out.length < count) out = out.concat(sh(types));
    return out.slice(0, count);
  }
  function makeQ(level, type) { return (level === "k1" ? K1T : P3T)[type](); }

  /* ---------- the rally ---------- */
  function slots(s) { return [0, 1].filter(function (i) { return s.d[i].active; }); }
  function open() {
    if (S && S.live) return;
    if (!armed) { ctx.go("#rally"); return; } // a reload or an old link never starts a rally by itself
    armed = false;
    var s = load(), act = slots(s);
    if (!act.length) { ctx.go("#rally"); return; }
    var rnd = seedM ? ctx.K1.mulberry(+seedM[1] + started) : Math.random; started++;
    S = { s: s, act: act, two: act.length === 2, rnd: rnd, i: 0, pos: [0, 0], results: [], timers: [], seq: 0, phase: "intro", live: true, busy: false, locked: false, miss: 0, reveal: false };
    var per = {}; act.forEach(function (i) { per[i] = plan(s.d[i].level, act.length === 2 ? TURNS_EACH : STOPS); });
    var cnt = {}; S.turns = [];
    for (var k = 0; k < STOPS; k++) { var slot = act[k % act.length]; cnt[slot] = (cnt[slot] || 0); S.turns.push({ slot: slot, level: s.d[slot].level, type: per[slot][cnt[slot]++] }); }
    ctx.show("rallyplay", ["Home", "Curling Rally"], null);
    $("rallyTrack").innerHTML = trackHtml(); setCars(); setLane();
    next();
  }
  function trackHtml() {
    return S.act.map(function (i) {
      var d = S.s.d[i], marks = "";
      var n = laneStops();
      for (var k = 0; k <= n; k++) marks += k === n ? '<span class="rr-finish" aria-label="finish line"></span>' : '<span class="rr-stop' + (k === 0 ? " start" : "") + '" data-stop="' + k + '" style="left:calc(var(--pl) + var(--cw) / 2 + (100% - var(--cw) - var(--pl) - var(--pr)) * ' + k + ' / ' + n + ')">' + (k ? "🚩" : "") + '</span>';
      return '<div class="rr-lane" data-slot="' + i + '"><div class="rr-tag"><span class="rr-tagname">' + esc(nameOf(S.s, i)) + '</span><small>' + LEVEL[d.level].tag + '</small></div>' +
        '<div class="rr-bed">' + marks + '<div class="rr-rcar" data-slot="' + i + '">' + '<span class="rr-ride">' + figOf(S.s, i, null, 84) + '</span></div></div></div>'; // only the Curling (with its outfit) races along the lane, no car
    }).join("");
  }
  function setCars() { // each car sits at its own driver's stop count
    var n = laneStops();
    [].forEach.call($("rallyTrack").querySelectorAll(".rr-lane"), function (l) {
      var slot = +l.getAttribute("data-slot"), p = S.pos[slot], c = l.querySelector(".rr-rcar");
      if (c) c.style.left = "calc(var(--pl) + (100% - var(--cw) - var(--pl) - var(--pr)) * " + p + " / " + n + ")"; // --pl/--pr: room at the start and at the finish for outfits that stick out sideways
      [].forEach.call(l.querySelectorAll(".rr-stop"), function (m) { m.classList.toggle("reached", +m.getAttribute("data-stop") > 0 && +m.getAttribute("data-stop") <= p); });
    });
  }
  function setLane() {
    var cur = S.turns[S.i];
    [].forEach.call($("rallyTrack").querySelectorAll(".rr-lane"), function (l) { l.classList.toggle("turn", !!cur && S.phase !== "done" && +l.getAttribute("data-slot") === cur.slot && S.two); });
  }
  function later(fn, ms) { var me = S, seq = S.seq; var t = setTimeout(function () { if (S !== me || S.seq !== seq) return; fn(); }, ms); S.timers.push(t); return t; }
  function clearT() { if (S) { S.timers.forEach(clearTimeout); S.timers = []; } }
  function say(lines) { if (lines && lines.length) ctx.Speech.say(lines, null, { force: true }); }
  function maxMs(lines) { var m = /[?&]maxlock=(\d+)/.exec(Q); if (m) return +m[1]; var ms = 2500; (lines || []).forEach(function (l) { ms += 700 + String(l[0]).length * 120; }); return Math.min(ms, 12000); }
  function lock(on) { if (!S) return; S.locked = on; var o = $("rrOpts"); if (o) { o.classList.toggle("locked", on); o.setAttribute("aria-busy", on ? "true" : "false"); } }
  function msg(text) { var m = $("rrMsg"); if (m) m.textContent = text || ""; }
  function cur() { return S.turns[S.i]; }

  function next() {
    S.seq++; clearT(); S.busy = false; S.miss = 0; S.reveal = false; S.q = null;
    if (S.i >= S.turns.length) { finish(); return; }
    var t = cur(), prev = S.turns[S.i - 1];
    setLane();
    if (S.two && (!prev || prev.slot !== t.slot)) handoff(t); else ask(t);
  }
  function handoff(t) {
    S.phase = "handoff"; ctx.syncKeep(); lock(false);
    $("rallyQ").innerHTML = '<div class="rr-hand" data-slot="' + t.slot + '">' + figOf(S.s, t.slot, null, 130) + '<p class="rr-handtxt">' + esc(nameOf(S.s, t.slot)) + ' · ' + LEVEL[t.level].tag + '</p><button type="button" id="rrReady" class="big go rr-ready"><span class="ico">🚗</span><span>My turn</span></button></div>';
    ctx.setHear(null);
    ctx.tap($("rrReady"), function () { if (S.phase === "handoff") ask(cur()); });
    if (t.level === "k1") say([["Your turn!", "en"]]);
  }
  function ask(t) {
    S.seq++; clearT(); S.phase = "turn"; S.busy = false; S.miss = 0; S.reveal = false; ctx.syncKeep();
    var q = t.q = makeQ(t.level, t.type); S.q = q;
    $("rallyQ").innerHTML = '<div class="rr-q ' + (t.level === "k1" ? "k1" : "p3") + (q.bars ? " bars" : "") + '"><p class="rr-ask' + (t.level === "p3" && !q.bars && q.ask.length < 20 ? " eq" : "") + '">' + (t.level === "k1" ? esc(q.ask) : q.ask) + '</p>' + (q.scene ? '<div class="rr-scene">' + q.scene + '</div>' : "") +
      '<p id="rrMsg" class="rr-msg" aria-live="polite"></p><div id="rrOpts" class="rr-opts' + (q.wide ? " wide" : "") + ' locked">' +
      q.options.map(function (o) { return '<button type="button" class="rr-opt" data-opt="' + esc(o.id) + '">' + o.html + '</button>'; }).join("") + '</div><div id="rrHint" class="rr-hint"></div></div>';
    [].forEach.call($("rallyQ").querySelectorAll(".rr-opt"), function (b) { ctx.tap(b, function () { choose(b); }); });
    ctx.setHear(q.say);
    if (q.say) { // K1: the question is said first; answers wake up when it ends (or after a safety timeout, so nothing can get stuck)
      S.locked = true; var me = S, seq = S.seq, done = false;
      var fin = function () { if (done || S !== me || S.seq !== seq) return; done = true; lock(false); };
      later(fin, maxMs(q.say)); ctx.Speech.say(q.say, fin, { force: true });
    } else lock(false);
  }
  function result(t, how) { S.results.push({ slot: t.slot, level: t.level, type: t.type, label: t.q ? t.q.label : t.type, result: how }); }
  function choose(b) {
    if (!S || S.phase !== "turn" || S.busy || S.locked) return;
    var t = cur(), q = t.q, id = b.getAttribute("data-opt"), right = id === q.answer;
    if (S.reveal && !right) return;
    if (right) {
      S.busy = true; b.classList.remove("hint"); b.classList.add("yes"); msg("Yes! 🎉"); result(t, S.reveal ? "shown" : S.miss ? "hint" : "first");
      if (t.level === "k1") say(q.yes); advance(); return;
    }
    S.miss++; b.classList.add("dim", "soft-no"); b.disabled = true; ctx.Speech.stop(); lock(true); msg("Not yet! Let's look together. 🙂");
    if (t.level === "k1") say([["Not yet!", "en"]]);
    var miss = S.miss; later(function () { if (miss === 1) hint(t, q); else reveal(t, q); }, PAUSE);
  }
  function hint(t, q) {
    var h = $("rrHint"); if (h && q.hintHtml) { h.innerHTML = q.hintHtml; h.classList.add("show"); }
    [].forEach.call(document.querySelectorAll("#rallyQ mark"), function (m) { m.classList.add("on"); });
    if (q.hintSteps) {
      msg("Let's count together. 🙂"); [].forEach.call(document.querySelectorAll("#rallyQ .rr-badge"), function (x) { x.classList.remove("show"); });
      runSteps(q.hintSteps(ctrl()), function () { lock(false); msg(""); });
    } else { msg(""); lock(false); }
  }
  function reveal(t, q) {
    S.reveal = true; var opts = [].slice.call(document.querySelectorAll("#rallyQ .rr-opt"));
    opts.forEach(function (x) { if (x.getAttribute("data-opt") === q.answer) { x.classList.add("reveal"); x.classList.remove("hint"); } else { x.classList.add("dim"); x.disabled = true; } });
    [].forEach.call(document.querySelectorAll("#rallyQ .rr-badge"), function (x) { x.classList.add("show"); });
    msg("This one! 👆");
    if (t.level === "k1") say(q.reveal);
    lock(false);
  }
  function ctrl() { // what a hint can do on screen
    return {
      mark: function (sel, k) { var e = document.querySelectorAll("#rallyQ " + sel)[k]; if (e) e.classList.add("seen"); },
      fade: function (sel, k) { var e = document.querySelectorAll("#rallyQ " + sel)[k]; if (e) e.classList.add("leaving"); },
      badge: function (k) { var e = document.querySelectorAll("#rallyQ .rr-badge")[k]; if (e) e.classList.add("show"); },
      arrive: function (carHtml) { var e = document.querySelector("#rallyQ .rr-incoming"); if (e) { e.innerHTML = carHtml; e.classList.add("here"); } }
    };
  }
  function runSteps(steps, done) {
    var k = 0, me = S, seq = S.seq;
    (function go() {
      if (S !== me || S.seq !== seq) return;
      if (k >= steps.length) { done(); return; }
      var st = steps[k++]; if (st.fn) st.fn(); if (st.say) say(st.say);
      later(go, st.wait || TICK);
    })();
  }
  /* a turn is finished (answered, or "Keep going"): only this driver's own car drives on one stop */
  function advance() {
    var slot = cur().slot; S.pos[slot] = Math.min(laneStops(), S.pos[slot] + 1); S.phase = "moving"; ctx.syncKeep(); setCars();
    var lane = $("rallyTrack").querySelector('.rr-lane[data-slot="' + cur().slot + '"] .rr-rcar'); if (lane) { lane.classList.remove("hop"); void lane.offsetWidth; lane.classList.add("hop"); }
    S.i++; later(next, ADVANCE);
  }
  function keep() {
    if (!S) return;
    if (S.phase === "handoff") { ask(cur()); return; }
    if (S.phase !== "turn" || S.busy) return;
    S.busy = true; ctx.Speech.stop(); result(cur(), "kept"); msg(""); advance();
  }
  function keepVisible() { return !!S && S.live && (S.phase === "turn" || S.phase === "handoff") && document.body.getAttribute("data-screen") === "rallyplay"; }

  /* ---------- the finish: both Curlings cheer; the Curlings grow ---------- */
  function finish() {
    S.phase = "done"; S.live = false; ctx.syncKeep(); setLane(); ctx.setHear(null);
    var s = load(), grew = [], at = ctx.store.now(), rows = [];
    S.act.forEach(function (i) {
      var d = s.d[i], before = d.rallies, after = before + 1, mine = S.results.filter(function (r) { return r.slot === i; });
      d.rallies = after;
      grew.push({ slot: i, hatched: stageOf(before) !== stageOf(after), stage: stageOf(after), from: stageOf(before), wear: after <= WEAR.length ? WEAR[after - 1] : "" });
      rows.push({ slot: i, level: d.level, items: mine.map(function (r) { return { type: r.type, label: r.label, result: r.result }; }) });
    });
    s.log.unshift({ at: at, rows: rows }); s.log = s.log.slice(0, 100); save(s); S.s = s; S.grew = grew;
    var cheer = S.act.map(function (i) {
      var g = grew.filter(function (x) { return x.slot === i; })[0], d = s.d[i];
      var egg = g.from === "egg";
      return '<div class="rr-cheerer" data-slot="' + i + '"><span class="rr-swap">' + (egg ? fig("egg", d.colour, null, "", 160, "wob") : fig(g.stage, d.colour, "cheer", d.wear, 160, "dance")) + '</span><p class="rr-cname">' + esc(nameOf(s, i)) + '</p></div>';
    }).join("");
    var notes = grew.map(function (g) {
      var out = []; if (g.hatched) out.push(g.from === "egg" ? "Hatched! 🐣" : "Grew into a " + STAGE_NAME[g.stage].toLowerCase() + "! 🌱");
      if (g.wear) out.push('New outfit: <img class="rr-newacc" src="img/curlings/acc-' + g.wear + '.webp" alt="" draggable="false"> ' + esc(WEAR_NAME[g.wear]));
      return out.length ? '<p class="rr-grow" data-slot="' + g.slot + '"><b>' + esc(nameOf(s, g.slot)) + ':</b> ' + out.join(" · ") + '</p>' : "";
    }).join("");
    var conf = ""; for (var k = 0; k < 14; k++) conf += '<i style="left:' + (4 + k * 7) + '%;animation-delay:' + ((k * 137) % 900) + 'ms">' + ["🎉", "⭐", "🏁", "✨"][k % 4] + '</i>';
    $("rallyQ").innerHTML = '<div class="rr-win"><div class="rr-confetti" aria-hidden="true">' + conf + '</div><div class="rr-cheer">' + cheer + '</div>' +
      '<p class="rr-big">We did it together! 🏁</p>' + notes +
      '<div class="rr-endrow"><button type="button" id="rrAgain" class="big go rr-end"><span class="ico">🚗</span><span>Race again</span></button><button type="button" id="rrHome" class="big plain rr-end"><span class="ico">🏠</span><span>Home</span></button></div></div>';
    ctx.tap($("rrAgain"), function () { ctx.go("#rally"); }, { nav: true });
    ctx.tap($("rrHome"), function () { ctx.go("#home"); }, { nav: true });
    // an egg wobbles, then hatches into a cheering baby
    grew.forEach(function (g) {
      if (g.from !== "egg") return; var d = s.d[g.slot];
      later(function () { var el = document.querySelector('.rr-cheerer[data-slot="' + g.slot + '"] .rr-swap'); if (el) el.innerHTML = fig(g.stage, d.colour, "cheer", d.wear, 160, "dance hatch"); }, TEST ? 60 : 1500);
    });
    say([["We did it together!", "en"], ["Well done.", "en"]]);
  }

  /* ---------- leaving, the grown-ups card ---------- */
  function leave() { if (S) { S.seq++; clearT(); S.live = false; } S = null; }
  function parentCard() {
    var s = load(), box = $("rallyParent"); if (!box) return;
    var h = '<h4>Curling Rally</h4><ul>';
    [0, 1].forEach(function (i) {
      var d = s.d[i], help = {}, had = 0;
      s.log.forEach(function (e) { (e.rows || []).forEach(function (r) { if (r.slot !== i) return; had++; (r.items || []).forEach(function (x) { if (x.result === "hint" || x.result === "shown") help[x.type] = (help[x.type] || 0) + 1; }); }); });
      var hk = Object.keys(help);
      h += '<li data-slot="' + i + '"><b>' + esc(nameOf(s, i)) + '</b> (' + LEVEL[d.level].tag + '): ' + d.rallies + ' rally' + (d.rallies === 1 ? "" : " rallies") + ' completed · Curling: ' + STAGE_NAME[stageOf(d.rallies)] + ' · outfits unlocked: ' + Math.min(d.rallies, WEAR.length) + ' of ' + WEAR.length +
        (hk.length ? '<br><span class="soft small">Needed a hint or the answer shown: ' + hk.map(function (k) { return esc(k) + " ×" + help[k]; }).join(", ") + '</span>' : "") + '</li>';
    });
    box.innerHTML = h + '</ul><p class="soft small">Rally finishes only, no scores. Nicknames stay on this iPad.</p>';
  }
  function init(c) { ctx = c; }
  function sample(level, type, n, seed) { // for the tests: n questions of one type from a fixed seed
    var keep = S, out = []; S = { rnd: ctx.K1.mulberry(seed || 1) };
    for (var i = 0; i < n; i++) { var q = makeQ(level, type); out.push({ type: q.type, label: q.label, ask: q.ask, say: q.say, answer: q.answer, options: q.options.map(function (o) { return o.id; }), scene: q.scene, hintHtml: q.hintHtml || "", hasSteps: !!q.hintSteps }); }
    S = keep; return out;
  }
  function lineList(level, type, n, seed) { // every spoken line the K1 questions can use (for tools/rally_lines.js)
    var keep = S, qs = []; S = { rnd: ctx.K1.mulberry(seed || 1) }; for (var i = 0; i < n; i++) qs.push(makeQ(level, type)); S = keep;
    var noop = { mark: function () {}, fade: function () {}, badge: function () {}, arrive: function () {} }, lines = [];
    qs.forEach(function (q) { [q.say, q.yes, q.reveal].forEach(function (l) { (l || []).forEach(function (x) { lines.push(x); }); }); if (q.hintSteps) q.hintSteps(noop).forEach(function (st) { (st.say || []).forEach(function (x) { lines.push(x); }); }); });
    return lines;
  }
  return { init: init, openSetup: openSetup, open: open, leave: leave, abandon: leave, keep: keep, keepVisible: keepVisible, parentCard: parentCard,
    inRound: function () { return !!S && S.live && (S.phase === "turn" || S.phase === "handoff" || S.phase === "moving"); },
    state: function () { return S; }, sample: sample, lineList: lineList, FIXED_LINES: [["Your turn!", "en"], ["Not yet!", "en"], ["We did it together!", "en"], ["Well done.", "en"]], TYPES: { k1: ["count", "more", "bond", "onemore"], p3: ["story", "times", "sums"] }, sample: sample, TYPES: { k1: ["count", "more", "bond", "onemore"], p3: ["story", "times", "sums"] }, WEAR: WEAR, COLOURS: COLOURS, KEY: KEY };
})();
