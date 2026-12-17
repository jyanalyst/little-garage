/* Crystal Quest 水晶勇者: menu levels by address hash (like the maths games menu), one activity per session,
   a 6-question no-fail boss battle drawn from a larger pool (right answer = the Warrior attacks, wrong answer = the boss attacks,
   but the Crystal Shield keeps the hero at 1 HP or more: never a game over), XP and levels, a Rare / Epic / Legendary gear drop
   for beating the boss (js/rpg.js), parents-only Quest Log. No network code, no timers shown, no scores. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var A = K1.ACTS, gateOpen = false, play = null, unlocked = false;
  var SCREENS = ["who", "newplayer", "home", "subjects", "subject", "topic", "play", "hero", "coop", "bookdone", "gate", "parent"];
  var pendingPartnerCode = null; // a #hero=CQ1-... deep link, shown as an "Add Partner Hero?" card once the Hero screen is up
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  /* Spam-proof taps: per-element debounce (~400ms), one fire for touch+click (iPad), optional screen busy lock.
     kind "nav" uses the shared screenBusy; answers/lesson pass their own guards. */
  var TAP_MS = 400, screenBusyUntil = 0;
  function screenBusy(ms) { screenBusyUntil = Date.now() + (ms == null ? TAP_MS : ms); }
  function isScreenBusy() { return Date.now() < screenBusyUntil; }
  function tap(el, fn, opts) {
    if (!el) return;
    opts = opts || {};
    var ms = opts.ms != null ? opts.ms : TAP_MS;
    function fire(e) {
      if (!unlocked) { unlocked = true; Speech.unlock(); }
      if (opts.nav && isScreenBusy()) return;
      var now = Date.now();
      if (el._k1TapAt && now - el._k1TapAt < ms) return;
      el._k1TapAt = now;
      if (opts.nav) screenBusy(ms);
      fn(e);
    }
    // pointerup = one event for mouse, touch, pen (avoids touchend+click double-fire on iPad)
    el.addEventListener("pointerup", function (e) {
      if (e.button != null && e.button !== 0) return;
      el._k1Ptr = Date.now();
      fire(e);
    });
    // click fallback (keyboard / older browsers); skip if pointerup just handled it
    el.addEventListener("click", function (e) {
      if (el._k1Ptr && Date.now() - el._k1Ptr < 700) return;
      fire(e);
    });
  }
  function zhText(z) { return K1Store.settings().pinyin && z.py ? '<ruby>' + esc(z.zh) + '<rt>' + esc(z.py) + '</rt></ruby>' : esc(z.zh); }
  var hearLines = null; // what the 🔊 button repeats on this screen
  function setHear(lines) { hearLines = lines; $("hearBtn").hidden = !lines; }

  /* the painted backdrop: Crystal Meadow (home, English), Crystal Sanctum (Maths), Jade Temple (华文 and K2 阅读) */
  var realm = "meadow", REALM = { en: "meadow", ma: "sanctum", zh: "jade" };
  function setRealm(sid) { realm = REALM[sid] || "meadow"; document.body.setAttribute("data-realm", realm); }
  function show(id, crumbs, back) {
    SCREENS.forEach(function (s) { $(s).classList.toggle("active", s === id); });
    document.body.setAttribute("data-screen", id);
    document.body.setAttribute("data-realm", realm);
    screenBusyUntil = 0; // new screen: allow the next intentional tap (busy only blocks mash on the same screen)
    ["goBtn","heroBtn","homeBtn","hearBtn","grownBtn","grownBtn2","playerChip","wEnBtn","wZhBtn","voiceBtn"].forEach(function (id) { var el = $(id); if (el) el._k1TapAt = 0; });
    $("backBtn").hidden = !back; $("backBtn").onclick = back ? function () { if (isScreenBusy()) return; screenBusy(); location.hash = back; } : null; // busy checked before set
    $("homeBtn").hidden = id === "home" || id === "gate" || id === "parent" || id === "who" || id === "newplayer";
    $("crumbs").innerHTML = (crumbs || []).map(esc).join(' <span class="sep">›</span> ');
    if (id !== "play") $("caption").textContent = "";
    syncKeep();
  }

  /* ---------- Level 1: main menu ---------- */
  function hero() { return RPG.get(); }
  function drawTitle() {
    var h = hero(), s = RPG.stats(h), w = RPG.equipped(h, "weapon"), a = RPG.equipped(h, "armour");
    $("titleArt").innerHTML = '<div class="ff-win home-hero" data-tier="' + RPG.tier(h) + '"><div class="hh-fig tier-' + RPG.tier(h) + '">' + RPG.heroImg(h) + '</div>' +
      '<div class="hh-info"><div class="hh-cls">' + RPG.CLASSES[h.cls].name + ' <span lang="zh-CN">' + RPG.CLASSES[h.cls].zh + '</span></div><div class="hh-lv">Lv ' + h.level + '</div>' +
      RPG.bar(h.xp, RPG.xpNeed(h.level), "xp") + '<div class="hh-xp">XP ' + h.xp + ' / ' + RPG.xpNeed(h.level) + '</div>' +
      '<div class="hh-stats"><span>HP <b>' + s.hp + '</b></span><span>ATK <b>' + s.atk + '</b></span><span>DEF <b>' + s.def + '</b></span><span>CRIT <b>' + s.crit + '%</b></span></div>' +
      '<div class="hh-gear">' + (w ? RPG.itemIcon(w, "sm") : "") + (a ? RPG.itemIcon(a, "sm") : "") + '</div></div></div>' +
      '<span class="title-vs">VS</span><div class="title-boss">' + RPG.bossImg("slime") + '</div>';
  }
  tap($("goBtn"), function () { Speech.say(K1.UI.pickRoad, null, { force: true }); location.hash = "#subjects"; }, { nav: true });
  tap($("heroBtn"), function () { Speech.say(K1.UI.stickerBook, null, { force: true }); location.hash = "#hero"; }, { nav: true });
  tap($("grownBtn"), function () { location.hash = "#gate"; }, { nav: true });
  tap($("grownBtn2"), function () { location.hash = "#gate"; }, { nav: true });
  tap($("wEnBtn"), function () { Speech.say([["Writing.", "en"]], null, { force: true }); location.hash = "#t/en/write"; }, { nav: true });
  tap($("wZhBtn"), function () { Speech.say([["写字。", "zh"]], null, { force: true }); location.hash = "#t/zh/write"; }, { nav: true });
  tap($("voiceBtn"), function () { Speech.say([["Voice quest.", "en"]], null, { force: true }); location.hash = "#voice"; }, { nav: true });
  /* Voice Quest hub: English or 华文 (the hold-to-talk activities live in each subject's "voice" topic) */
  function drawVoiceHub() {
    setRealm("");
    $("subjectTitle").textContent = "Voice Quest 🎙️";
    var box = $("topicList"); box.innerHTML = ""; box.classList.remove("many");
    [["en", "English 🎙️", [["English.", "en"]]], ["zh", "华文 说一说 🎙️", [["华文。", "zh"]]]].forEach(function (x) {
      var b = document.createElement("button"); b.type = "button"; b.className = "tile vq-tile"; b.setAttribute("data-topic", x[0] + "-voice");
      b.innerHTML = '<span class="tile-name">' + esc(x[1]) + '</span><span class="tile-go">' + RPG.bossImg(RPG.bossFor(x[0], "voice").id, "mini") + '</span>';
      tap(b, function () { Speech.say(x[2], null, { force: true }); location.hash = "#t/" + x[0] + "/voice"; }, { nav: true });
      box.appendChild(b);
    });
    show("subject", ["Home", "Voice Quest"], "#home"); setHear([["Voice quest.", "en"]]);
  }

  /* ---------- Level 2: English / Maths / Chinese ---------- */
  var SUBJ_REALM = { en: ["Crystal Meadow", "水晶草原"], ma: ["Crystal Sanctum", "水晶圣殿"], zh: ["Jade Temple", "翡翠神殿"] };
  function drawSubjects() {
    var box = $("subjectList"); box.innerHTML = "";
    K1.SUBJECTS.forEach(function (s) {
      var b = document.createElement("button"); b.type = "button"; b.className = "subject-card"; b.setAttribute("data-subject", s.id);
      var rl = SUBJ_REALM[s.id] || ["", ""];
      b.innerHTML = '<div class="sc-art realm-' + (REALM[s.id] || "meadow") + '"></div><div class="sc-name">' + esc(s.name) + '</div><div class="sc-realm">' + rl[0] + ' <span lang="zh-CN">' + rl[1] + '</span></div>';
      tap(b, function () { Speech.say(s.say, null, { force: true }); location.hash = "#s/" + s.id; }, { nav: true });
      box.appendChild(b);
    });
  }
  /* ---------- Level 3: topics of a subject (grouped by the K1 / K2 / Both track) ----------
     The grown-ups' Track setting (default K2, behind the parent gate) decides what shows here:
       K2   : the subject's K2 topics first, plus a "K1 practice" tile that opens the easy K1 topics (#s/<sid>/k1).
       K1   : the K1 topics (as before), plus a "K2 challenge" tile that opens the K2 topics (#s/<sid>/k2).
       Both : today's combined menu, every topic in order.
     A K1/K2 sub-view (#s/<sid>/k1 or /k2) shows just that half. One hero, XP and gear are shared across all of them. */
  function topicTile(box, sid, t) {
    var open = t.acts.length > 0, b = document.createElement("button"); b.type = "button";
    b.className = "tile" + (open ? "" : " soon") + (t.track === "k2" ? " k2topic" : ""); b.setAttribute("data-topic", t.id); b.disabled = !open;
    b.innerHTML = '<span class="tile-name">' + esc(t.name) + '</span>' + (open ? '<span class="tile-go">' + RPG.bossImg(RPG.bossFor(sid, t.id).id, "mini") + '</span>' : '<span class="tile-soon">Coming soon</span>');
    if (open) tap(b, function () { Speech.say(t.say, null, { force: true }); location.hash = "#t/" + sid + "/" + t.id; }, { nav: true });
    box.appendChild(b);
  }
  function navTile(box, label, hash, cls) {
    var b = document.createElement("button"); b.type = "button"; b.className = "tile tile-nav " + cls; b.setAttribute("data-nav", cls);
    b.innerHTML = '<span class="tile-name">' + esc(label) + '</span><span class="tile-go">➜</span>';
    tap(b, function () { location.hash = hash; }, { nav: true });
    box.appendChild(b);
  }
  function drawSubject(sid, group) {
    var s = K1.subject(sid); if (!s) { location.hash = "#subjects"; return; }
    setRealm(sid);
    var track = K1Store.settings().track;
    var k2t = s.topics.filter(function (t) { return t.track === "k2"; });
    var k1t = s.topics.filter(function (t) { return t.track !== "k2"; });
    var box = $("topicList"); box.innerHTML = "";
    var crumbTail = s.name, back = "#subjects", count = 0;
    if (group === "k1") {
      k1t.forEach(function (t) { topicTile(box, sid, t); }); count = k1t.length;
      crumbTail = s.name + " · K1 practice"; back = "#s/" + sid;
    } else if (group === "k2") {
      k2t.forEach(function (t) { topicTile(box, sid, t); }); count = k2t.length;
      crumbTail = s.name + " · K2 challenge"; back = "#s/" + sid;
    } else if (track === "both") {
      s.topics.forEach(function (t) { topicTile(box, sid, t); }); count = s.topics.length;
    } else if (track === "k2") {
      k2t.forEach(function (t) { topicTile(box, sid, t); }); count = k2t.length;
      if (k1t.length) { navTile(box, "🧩 K1 practice", "#s/" + sid + "/k1", "to-k1"); count++; }
    } else {
      k1t.forEach(function (t) { topicTile(box, sid, t); }); count = k1t.length;
      if (k2t.length) { navTile(box, "⭐ K2 challenge", "#s/" + sid + "/k2", "to-k2"); count++; }
    }
    box.classList.toggle("many", count > 6);
    box.classList.toggle("packed", count >= 13); // a very crowded menu (e.g. 华文 on Both) uses a 4-column grid so every tile fits with no scroll
    $("subjectTitle").textContent = s.name;
    show("subject", ["Home", crumbTail], back); setHear(s.say);
  }
  /* ---------- Level 4: activities of a topic ---------- */
  function drawTopic(sid, tid) {
    var s = K1.subject(sid), t = K1.topic(sid, tid); if (!t) { location.hash = "#subjects"; return; }
    setRealm(sid);
    $("topicTitle").textContent = t.name;
    var box = $("actList"), got = {}, counts = {}; box.innerHTML = "";
    K1Store.grouped().forEach(function (x) { got[x.act] = true; counts[x.act] = x.count; });
    t.acts.forEach(function (id) {
      var a = A[id], b = document.createElement("button"); b.type = "button"; b.className = "act-card"; b.setAttribute("data-act", id);
      var tries = K1Store.tryCount(id), badge = tries === 0
        ? '<span class="act-badge new">New</span>'
        : '<span class="act-badge tried"><span class="badge-loot" aria-hidden="true">⚔️</span>Tried ' + tries + '×</span>';
      if (a.book) b.classList.add("scroll");
      b.innerHTML = badge + '<span class="act-mark">' + esc(a.card) + '</span><span class="act-name">' + esc(a.title) + (a.sub ? '<small>' + esc(a.sub) + '</small>' : '') + '</span>' +
        (got[id] ? '<span class="act-got" title="Boss beaten">🏆' + (counts[id] > 1 ? '<b>×' + counts[id] + '</b>' : '') + '</span>' : '');
      tap(b, function () { if (a.book) openBook(id); else location.hash = "#play/" + id; }, { nav: true });
      box.appendChild(b);
    });
    (t.soon || []).forEach(function (x) { var d = document.createElement("div"); d.className = "act-card soon"; d.innerHTML = '<span class="act-mark">' + esc(x) + '</span><span class="act-name">Coming soon</span>'; box.appendChild(d); });
    drawBossBanner(sid, t, got);
    show("topic", ["Home", s.name, t.name], "#s/" + sid); setHear(t.say || null);
  }

  /* the topic's boss: every quest (activity) cleared at least once is one step toward conquering it */
  function drawBossBanner(sid, t, got) {
    var b = RPG.bossFor(sid, t.id), n = t.acts.length, done = t.acts.filter(function (id) { return got[id]; }).length, won = n > 0 && done >= n, segs = "";
    for (var i = 0; i < n; i++) segs += '<span class="bb-seg' + (i < done ? " on" : "") + '"></span>';
    var el = $("bossBanner"); el.className = "boss-banner" + (won ? " won" : ""); el.setAttribute("data-boss", b.id); el.setAttribute("data-cleared", done); el.setAttribute("data-quests", n);
    el.innerHTML = '<div class="bb-fig">' + RPG.bossImg(b.id) + (won ? '<span class="bb-crown">👑</span>' : '') + '</div><div class="bb-text"><div class="bb-label">Topic Boss</div>' +
      '<div class="bb-name">' + esc(b.name) + ' <span lang="zh-CN">' + esc(b.zh) + '</span></div><div class="bb-bar">' + segs + '</div>' +
      '<div class="bb-prog">' + (won ? "Conquered! Beat it again for rarer gear." : "Quests cleared: " + done + " of " + n) + '</div></div>';
  }

  /* ---------- the picture book (unchanged, opened as it is) ---------- */
  function openBook(id) {
    try { sessionStorage.setItem("k1.bookOpen", id); } catch (e) {}
    // the book shows a small back-to-the-app button only when opened like this (works with no browser Back, e.g. from the Home Screen)
    var back = location.href.split("#")[0].split("?")[0] + "#bookdone";
    var q = "?from=garage&back=" + encodeURIComponent(back);
    // Headless WebKit crashes on the book's real speechSynthesis path; keep test mode when the garage is under ?test=1.
    if (/[?&]test=1/.test(location.search)) q += "&test=1";
    Speech.stop(); location.href = A[id].book + q;
  }
  function bookReturn() { var v = null; try { v = sessionStorage.getItem("k1.bookOpen"); } catch (e) {} return v; }
  $("bookdoneArt").innerHTML = '<img src="img/ff/rel-epic.webp" alt="" draggable="false">';
  tap($("bookYes"), function () { var id = bookReturn() || "zh-book"; try { sessionStorage.removeItem("k1.bookOpen"); } catch (e) {}
    K1Store.addLog({ subject: "zh", topic: "story", act: id, title: A[id].title, done: true, items: [] });
    startSticker(id); });
  tap($("bookNo"), function () { try { sessionStorage.removeItem("k1.bookOpen"); } catch (e) {} location.hash = "#t/zh/story"; });

  /* ---------- an activity: intro -> lesson -> ready -> boss battle (6 drawn from the pool, no-fail) -> loot (phase "sticker") -> end ---------- */
  function startPlay(id) {
    var a = A[id]; if (!a || a.book) { location.hash = "#subjects"; return; }
    var s = K1.subject(a.subject), t = K1.topic(a.subject, a.topic); setRealm(a.subject);
    play = { id: id, a: a, boss: RPG.bossFor(a.subject, a.topic), heroHits: 0, bossHits: 0, lastHit: "", xpBattle: 0, ups: [], phase: "lesson", item: 0, miss: 0, results: [], started: true, busy: false, lessonBusy: false, lessonLocked: false, lockSeq: 0, stepSeq: 0, promptSeq: 0, lockFallbacks: 0 };
    K1Store.addTry(id); // count an attempt when the activity opens (not on remount of same play)
    show("play", [s.name, t.name, a.title], null);
    renderLesson();
  }
  function stage(html, cls) { var st = $("stage"); st.className = cls || ""; st.innerHTML = html; screenBusyUntil = 0; return st; }

  /* Lesson taps wait until the instruction has finished (same rule as the boss-battle answers).
     The timeout is the safety net when a clip never reports ended. */
  function setLessonLock(on) {
    if (play) play.lessonLocked = !!on;
    document.body.classList.toggle("lesson-locked", !!on);
    var nc = $("newCar"); if (nc) nc.classList.toggle("ready-tap", !on);
  }
  function bumpSeqs() {
    if (!play) return;
    play.stepSeq = (play.stepSeq || 0) + 1;
    play.promptSeq = (play.promptSeq || 0) + 1;
    play.lockSeq = (play.lockSeq || 0) + 1;
  }
  function sayPrompt(lines, then) {
    if (!play) return;
    var P = play, seq = ++P.promptSeq, done = false;
    setLessonLock(true);
    var t = setTimeout(function () { if (play === P) P.lockFallbacks = (P.lockFallbacks || 0) + 1; fin(); }, maxMs(lines));
    function fin() {
      if (done || play !== P || seq !== P.promptSeq) return;
      done = true; clearTimeout(t); setLessonLock(false); if (then) then();
    }
    Speech.say(lines || [], fin, { force: true });
  }
  /* Speech.say drops the callback when another line is still playing. Anything that must
     move the lesson forward uses this instead, so a dropped or stalled line still continues. */
  function afterSpeech(lines, cb, opts) {
    if (!play) { if (cb) cb(); return; }
    var P = play, seq = ++P.stepSeq, done = false;
    var t = setTimeout(function () { if (play === P) P.lockFallbacks = (P.lockFallbacks || 0) + 1; fin(); }, maxMs(lines));
    function fin() {
      if (done || play !== P || seq !== P.stepSeq) return;
      done = true; clearTimeout(t); if (cb) cb();
    }
    var ok = Speech.say(lines || [], fin, opts || { force: true });
    if (ok === false) { P.lockFallbacks = (P.lockFallbacks || 0) + 1; fin(); }
  }
  function syncKeep() {
    var b = $("keepBtn"); if (!b) return;
    b.hidden = !(play && (play.phase === "lesson" || play.phase === "check") && document.body.getAttribute("data-screen") === "play");
  }
  function keepGoing() {
    if (!play || (play.phase !== "lesson" && play.phase !== "check")) return;
    bumpSeqs(); Speech.stop();
    play.lessonBusy = false; play.sortBusy = false; play.locked = false; play.busy = false; play.moved = false;
    setLessonLock(false);
    if (play.phase === "check") {
      var it = play.checks && play.checks[play.item];
      if (it && play.results.length === play.item) play.results.push({ label: it.label, result: "kept" });
      clearKind();
      play.advancing = false; nextItem(); return;
    }
    if (document.querySelector("#stage .to-check")) { startCheck(); return; }
    if (document.querySelector("#stage .next-round") && play.onNext) { play.onNext(); return; }
    if (play.onAdvance) play.onAdvance(); else readyFlag();
  }
  tap($("keepBtn"), function () { keepGoing(); });

  function renderLesson() {
    var a = play.a, L = a.lesson;
    play.phase = "lesson"; play.onAdvance = null; play.onNext = null; setHear(a.intro); syncKeep();
    if (!L) { stage('<div class="ready-row"></div>', "lesson"); readyFlag(); return; }
    if (L.type === "tapAll") { drawTapAll(); sayPrompt(a.intro); return; }
    if (L.type === "countRounds") { play.round = 0; drawRound(); sayPrompt(a.intro); return; }
    if (Lessons[L.type]) { play.round = 0; Lessons[L.type](); if (L.type === "drivePast") sayPrompt(a.intro); return; }
    stage('<div class="ready-row"></div>', "lesson"); readyFlag();
  }
  function drawTapAll() {
    var L = play.a.lesson, head = play.a.head || "";
    // pictures shuffle each open; a fixed row (the AB pattern) stays in teaching order
    var items = (L.fixed || L.row) ? L.items.slice() : K1.shuffle(L.items);
    play.lessonItems = items;
    var st = stage(head + '<div class="board' + (L.row ? ' row' : '') + (L.cls ? ' ' + L.cls : items.length > 4 ? ' six' : '') + '">' + items.map(function (it) {
      return '<button type="button" class="lesson-item" data-item="' + it.id + '">' + it.html + '<span class="li-label">' + (it.zh ? zhText(it.zh) : esc(it.label)) + '</span></button>'; }).join("") +
      '</div><div class="ready-row"></div>', "lesson tapall");
    var seen = {};
    play.onAdvance = function () {
      [].forEach.call(document.querySelectorAll("#stage .lesson-item"), function (b) { b.classList.add("seen"); });
      L.items.forEach(function (it) { seen[it.id] = 1; });
      play.lessonBusy = false; readyFlag();
    };
    [].forEach.call(st.querySelectorAll(".lesson-item"), function (b) {
      tap(b, function () {
        var it = L.items.filter(function (x) { return x.id === b.getAttribute("data-item"); })[0];
        if (!play || play.lessonLocked || !it) return;
        // spam on the same picture while it is speaking is ignored; a new picture may interrupt
        if (seen[it.id] && play.lessonBusy) return;
        var wasNew = !seen[it.id];
        b.classList.add("seen"); b.classList.remove("bounce"); void b.offsetWidth; b.classList.add("bounce"); seen[it.id] = 1;
        play.lessonBusy = true;
        afterSpeech(it.say, function () {
          play.lessonBusy = false;
          if (Object.keys(seen).length === L.items.length) readyFlag();
        }, wasNew ? { force: true } : null);
      });
    });
  }
  function drawRound() {
    var L = play.a.lesson, n = L.rounds[play.round], c = 0;
    var st = stage('<div class="carpark">' + range(n).map(function (i) { return '<button type="button" class="park-car" data-i="' + i + '">' + Art.gem(L.colors[i % L.colors.length]) + '<span class="count-tag"></span></button>'; }).join("") +
      '</div><div class="count-big" id="countBig"></div><div class="ready-row"></div>', "lesson count");
    play.onAdvance = function () {
      [].forEach.call(document.querySelectorAll("#stage .park-car"), function (b, idx) {
        b.classList.add("seen"); var tag = b.querySelector(".count-tag"); if (tag) tag.textContent = idx + 1;
      });
      c = n; var big = $("countBig"); if (big) big.textContent = n;
      play.lessonBusy = false;
      nextOrReady(null, function () { drawRound(); sayPrompt(K1.UI.tapEachCar); });
    };
    [].forEach.call(st.querySelectorAll(".park-car"), function (b) {
      tap(b, function () {
        if (!play || play.lessonLocked || b.classList.contains("seen") || play.lessonBusy) return;
        c++; b.classList.add("seen"); b.querySelector(".count-tag").textContent = c;
        var done = c === n; play.lessonBusy = true;
        afterSpeech([[K1.EN_NUM[c], "en"]].concat(done ? [[K1.EN_NUM[n] + " gems!", "en"]] : []), function () {
          play.lessonBusy = false;
          if (!done) return;
          $("countBig").textContent = n;
          nextOrReady(null, function () { drawRound(); sayPrompt(K1.UI.tapEachCar); });
        }, { force: true });
      });
    });
  }
  /* ---------- scenes shown above the check answers ---------- */
  function sceneHtml(sc) {
    if (sc.type === "html") return '<div class="scene-pic">' + sc.html + '</div>';
    if (sc.type === "seq") return '<div class="gem-row">' + sc.seq.map(function (n, i) { return '<span class="row-car">' + Art.gem(["red", "blue", "yellow"][i % 3], n) + '</span>'; }).join("") + '<span class="row-car">' + Art.ghost() + '</span></div>';
    if (sc.type === "row") return '<div class="gem-row">' + sc.row.map(function (c) { return '<span class="row-car">' + Art.gem(c) + '</span>'; }).join("") + '<span class="row-car">' + Art.ghost() + '</span></div>';
    if (sc.type === "bay") return '<div class="bay-sign">' + sc.n + '</div>';
    if (sc.type === "sortGem") return '<div class="sort-show">' + K1.gemOf(sc.kind) + '</div>';
    if (sc.type === "oneMore") return '<div class="carpark small">' + range(sc.n).map(function (i) { return '<button type="button" class="park-car" data-i="' + i + '">' + Art.gem(["red", "blue", "yellow", "green", "orange"][i % 5]) + '</button>'; }).join("") +
      '<button type="button" class="park-car new drive-in" data-i="' + sc.n + '">' + Art.gem("purple") + '</button></div>';
    return "";
  }

  /* ---------- maths lesson types (data in js/maths.js) ---------- */
  function rowReady() { return document.querySelector("#stage .ready-row"); }
  function nextOrReady(more, redraw) {
    if (!play || play.phase !== "lesson") return;
    if (document.querySelector("#stage .next-round, #stage .to-check")) return;
    var L = play.a.lesson;
    if (play.round < L.rounds.length - 1) {
      play.onNext = function () { play.onNext = null; play.round++; redraw(); };
      var row = rowReady(); if (!row) return;
      var nx = document.createElement("button"); nx.type = "button"; nx.className = "big go next-round"; nx.innerHTML = '<span class="ico">➡️</span><span>More gems</span>';
      tap(nx, function () { if (play.onNext) play.onNext(); }, { nav: true }); row.appendChild(nx);
      if (more) Speech.say(more, null, { force: true });
    } else readyFlag();
  }
  var Lessons = {
    // gems roll in one at a time; each tap says the next number
    drivePast: function draw(again) {
      var L = play.a.lesson, R = L.rounds[play.round], k = 0, total = R.to - R.from + 1;
      var st = stage('<div class="gem-row lane">' + range(total).map(function (i) { return '<button type="button" class="row-car slot" data-i="' + i + '" style="visibility:hidden">' + Art.gem(["red", "blue", "yellow", "green", "orange"][i % 5]) + '<span class="count-tag"></span></button>'; }).join("") +
        '</div><div class="ready-row"></div>', "lesson drive");
      var slots = [].slice.call(st.querySelectorAll(".slot"));
      function arrive() { if (k >= total) return; var b = slots[k]; b.style.visibility = "visible"; b.classList.add("drive-in", "next"); }
      function fillRest() {
        while (k < total) {
          var b = slots[k]; b.style.visibility = "visible"; b.classList.add("seen"); b.classList.remove("next");
          b.querySelector(".count-tag").textContent = R.from + k; k++;
        }
      }
      play.onAdvance = function () { fillRest(); play.lessonBusy = false; nextOrReady(L.more, function () { draw(true); }); };
      slots.forEach(function (b, i) { tap(b, function () {
        if (!play || play.lessonLocked || i !== k || b.classList.contains("seen") || play.lessonBusy) return;
        b.classList.add("seen"); b.classList.remove("next"); b.querySelector(".count-tag").textContent = R.from + i; k++;
        var last = k === total; play.lessonBusy = true;
        afterSpeech([R.nums[i]].concat(last ? R.end : []), function () { play.lessonBusy = false; if (last) nextOrReady(L.more, function () { draw(true); }); }, { force: true });
        if (!last) setTimeout(arrive, Speech.test ? 0 : 350);
      }); });
      arrive(); if (again) sayPrompt(K1.UI.tapEachCar);
    },
    // tap waiting gems to put them in the numbered chest, until the chest is full
    park: function draw(again) {
      var L = play.a.lesson, R = L.rounds[play.round], c = 0;
      var st = stage('<div class="bay-wrap"><div class="bay-sign">' + R.n + '</div><div class="bay" id="bay"></div></div>' +
        '<div class="waiting">' + range(10).map(function (i) { return '<button type="button" class="wait-car" data-i="' + i + '">' + Art.gem(["red", "blue", "yellow", "green", "orange"][i % 5]) + '</button>'; }).join("") + '</div><div class="ready-row"></div>', "lesson park");
      play.onAdvance = function () {
        var waits = [].slice.call(document.querySelectorAll("#stage .wait-car")), wi = 0;
        while (c < R.n) {
          var b = waits[wi++]; var m = document.createElement("span"); m.className = "mini parked";
          m.innerHTML = b ? b.innerHTML : Art.gem("red"); $("bay").appendChild(m); if (b) b.style.visibility = "hidden"; c++;
        }
        play.lessonBusy = false; nextOrReady(null, function () { draw(true); });
      };
      [].forEach.call(st.querySelectorAll(".wait-car"), function (b) { tap(b, function () {
        if (!play || play.lessonLocked || play.lessonBusy) return;
        if (c >= R.n) { afterSpeech(L.full, null, { force: true }); return; }
        c++; var m = document.createElement("span"); m.className = "mini parked"; m.innerHTML = b.innerHTML; $("bay").appendChild(m); b.style.visibility = "hidden";
        var full = c === R.n; play.lessonBusy = true;
        afterSpeech([R.nums[c - 1]].concat(full ? R.end : []), function () { play.lessonBusy = false; if (full) nextOrReady(null, function () { draw(true); }); }, { force: true });
      }); });
      sayPrompt(again ? R.start : play.a.intro.concat(R.start));
    },
    // two piles of gems: tap each to count, then the one with more (or fewer) glows
    compare: function draw(again) {
      var L = play.a.lesson, R = L.rounds[play.round], seen = {};
      var st = stage('<p class="ask small-ask">' + esc(R.start[0][0]) + '</p><div class="options wide">' +
        '<button type="button" class="option park-pick" data-side="L">' + Art.group(R.a, "blue") + '</button><button type="button" class="option park-pick" data-side="R">' + Art.group(R.b, "red") + '</button></div><div class="ready-row"></div>', "lesson compare");
      function showWin() {
        play.lessonBusy = true;
        var w = st.querySelector('[data-side="' + R.win + '"]'); if (w) w.classList.add("yes");
        afterSpeech(R.end, function () {
          play.lessonBusy = false;
          nextOrReady(L.next, function () { draw(true); });
        }, { force: true });
      }
      play.onAdvance = function () {
        seen.L = seen.R = 1; play.lessonBusy = false;
        var w = document.querySelector('#stage [data-side="' + R.win + '"]'); if (w) w.classList.add("yes");
        nextOrReady(L.next, function () { draw(true); });
      };
      [].forEach.call(st.querySelectorAll(".park-pick"), function (b) { tap(b, function () {
        if (!play || play.lessonLocked || play.lessonBusy) return;
        var side = b.getAttribute("data-side"); seen[side] = 1; b.classList.add("seen-park");
        var both = seen.L && seen.R; play.lessonBusy = true;
        afterSpeech(side === "L" ? R.sayA : R.sayB, function () {
          play.lessonBusy = false;
          if (!both || st.querySelector(".yes")) return;
          showWin();
        }, { force: true });
      }); });
      sayPrompt(again ? R.start : play.a.intro.concat(R.start));
    },
    // one gem at a time: tap the chest it belongs in (a wrong tap just gets a friendly correction)
    sort: function () {
      var L = play.a.lesson, ph = 0, i = 0;
      function goOn() {
        if (i < L.phases[ph].cars.length) { showCar(); sayPrompt(L.where); }
        else if (ph < L.phases.length - 1) { ph++; i = 0; drawPhase(); sayPrompt(L.phases[ph].start.concat(L.where)); }
        else { var s = $("sortShow"); if (s) s.innerHTML = ""; readyFlag(); }
      }
      function showCar() {
        var P = L.phases[ph], el = $("sortShow"); if (!el) return;
        el.innerHTML = K1.gemOf(P.cars[i]); el.setAttribute("data-want", P.cars[i]);
      }
      function drawPhase() {
        var P = L.phases[ph];
        var st = stage('<div class="sort-show" id="sortShow"></div><div class="options">' + P.garages.map(function (g) { return '<button type="button" class="option garage-pick" data-g="' + g + '">' + Art.chest(g) + '<span class="opt-word">' + g + '</span></button>'; }).join("") +
          '</div><div class="ready-row"></div>', "lesson sort");
        play.onAdvance = function () { play.sortBusy = false; i++; goOn(); };
        [].forEach.call(st.querySelectorAll(".garage-pick"), function (b) { tap(b, function () {
          if (!play || play.lessonLocked || play.sortBusy) return;
          var want = P.cars[i], g = b.getAttribute("data-g");
          [].forEach.call(st.querySelectorAll(".garage-pick"), function (x) { x.classList.remove("hint"); });
          if (g !== want) { var hint = st.querySelector('[data-g="' + want + '"]'); if (hint) hint.classList.add("hint"); afterSpeech(L.say[want].wrong, null, { force: true }); return; }
          play.sortBusy = true; b.classList.add("yes");
          afterSpeech(L.say[want].right, function () {
            play.sortBusy = false; b.classList.remove("yes"); i++; goOn();
          }, { force: true });
        }); });
        showCar();
      }
      drawPhase(); sayPrompt(play.a.intro.concat(L.phases[0].start, L.where));
    },
    // n gems in the pile; the new gem waits until the instruction ends, then one tap drops it in.
    // A tap during the instruction used to hide the gem and drop the counting line (Speech.say ignored
    // while the intro was still playing), so the round never finished and there was nothing left to tap.
    oneMore: function draw(again) {
      var L = play.a.lesson, R = L.rounds[play.round]; play.moved = false; play.lessonBusy = false;
      var st = stage('<div class="onemore-wrap"><div class="carpark onemore">' + range(R.n).map(function (i) { return '<span class="park-car">' + Art.gem(["red", "blue", "yellow", "green", "orange"][i % 5]) + '</span>'; }).join("") +
        '<span class="park-car empty" id="emptyBay"></span></div><div class="newcar-lane waiting one"><p class="hint-word">New gem</p><button type="button" class="wait-car new" id="newCar" aria-label="New gem">' + Art.gem("purple") + '</button></div><div class="ready-row"></div></div>', "lesson onemore");
      function takeNewCar() {
        var e = $("emptyBay"); if (!e) return;
        e.classList.remove("empty"); e.classList.add("drive-in"); e.innerHTML = Art.gem("purple");
        var nc = $("newCar"); if (nc) { nc.classList.add("gone"); nc.style.visibility = "hidden"; }
        var hint = document.querySelector("#stage .hint-word"); if (hint) hint.hidden = true;
      }
      function finishRound() {
        play.lessonBusy = false; play.moved = false;
        nextOrReady(null, function () { draw(true); });
      }
      play.onAdvance = function () {
        takeNewCar();
        [].forEach.call(document.querySelectorAll("#stage .carpark .park-car"), function (c) { c.classList.add("seen"); });
        finishRound();
      };
      tap($("newCar"), function () {
        if (!play || play.lessonLocked || play.lessonBusy || play.moved) return;
        play.moved = true; play.lessonBusy = true;
        takeNewCar();
        var cs = [].slice.call(st.querySelectorAll(".carpark .park-car")), i = 0;
        function step() {
          if (i > 0 && cs[i - 1]) cs[i - 1].classList.add("seen");
          if (i < R.nums.length) { var line = [R.nums[i]]; i++; afterSpeech(line, step, { force: true }); }
          else afterSpeech(R.end, finishRound, { force: true });
        }
        step();
      });
      sayPrompt(again ? R.start : play.a.intro.concat(R.start));
    }
  };

  function range(n) { var r = []; for (var i = 0; i < n; i++) r.push(i); return r; }
  function readyFlag() {
    var row = document.querySelector("#stage .ready-row"); if (!row || row.querySelector(".to-check")) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "big go to-check"; b.innerHTML = '<span class="ico">⚔️</span><span>' + (play.a.lang === "zh" ? "打怪兽!" : "Boss Battle!") + '</span>';
    tap(b, function () { if (play.phase !== "lesson") return; startCheck(); }, { nav: true }); row.appendChild(b);
    Speech.say(play.a.readyLine, null, { force: true });
  }

  /* ----- the no-fail check: wrong tap = calm pause, the question again, then a hint; second miss = the answer is shown, he taps it.
     Answer taps are locked while the question (or the replay, hint, answer) is being said: the cards are dimmed a little and
     brighten when he may tap. No timer is shown. If the audio never reports its end, a fallback unlocks after a sensible maximum. */
  var Q = location.search;
  var PAUSE = (function () { var m = /[?&]pause=(\d+)/.exec(Q); return m ? +m[1] : 1500; })(); // calm pause after a wrong tap
  var seedM = /[?&]seed=(\d+)/.exec(Q); // tests: same seed draws the same 6 questions
  function maxMs(lines) { // generous upper bound for how long the lines can take to say (iPad voice is slower than the clips)
    var ms = 2500; (lines || []).forEach(function (l) { ms += 700 + String(l[0]).length * (l[1] === "zh" ? 380 : 120); });
    var m = /[?&]maxlock=(\d+)/.exec(Q); return m ? +m[1] : Math.min(ms, 25000);
  }
  function lockOpts(on) {
    if (!play) return; play.locked = on;
    var o = document.querySelector("#stage .options"); if (!o) return;
    o.classList.toggle("locked", on); o.classList.toggle("ready", !on);
    o.setAttribute("aria-busy", on ? "true" : "false");
  }
  // say lines with the answers locked; then() runs when the audio ends (or the fallback fires); answers unlock at the end of the chain
  function sayLocked(lines, then) {
    lockOpts(true);
    var P = play, my = ++P.lockSeq, done = false, t = setTimeout(function () { if (play === P) P.lockFallbacks = (P.lockFallbacks || 0) + 1; fin(); }, maxMs(lines));
    function fin() { if (done || play !== P || my !== P.lockSeq) return; done = true; clearTimeout(t); if (then) then(); else lockOpts(false); }
    Speech.say(lines, fin, { force: true });
  }
  /* the battle: a right answer is the Warrior's attack (6 planned hits empty the boss's HP; CRIT hits hit harder) and +15 XP;
     a wrong answer is the boss's attack (DEF lowers it, Shield BLOCK can stop it), but the Crystal Shield keeps the hero at 1 HP or more,
     so there is no game over, only the calm hint and answer */
  function heroStrike() {
    if (!play || !play.plan) return;
    var hit = play.plan.hits[Math.min(play.heroHits, play.plan.hits.length - 1)];
    play.heroHits++; play.lastHit = "hero-attack";
    var dmg = hit.dmg, crit = hit.crit;
    if (play.k2) {
      // K2 boss rule: a first-try answer is a full hit, after a hint it does less, after the answer was shown it's a small hit
      var mult = play.reveal ? 0.3 : play.miss ? 0.55 : 1;
      dmg = Math.max(1, Math.round(hit.dmg * mult));
      if (play.reveal || play.miss) crit = false;
    }
    play.bhp = Math.max(0, play.bhp - dmg);
    if (play.k2) { if (play.phase2 && play.item >= play.checks.length - 1) play.bhp = 0; } // Boss phase 2 always ends in victory
    else if (play.heroHits >= play.plan.hits.length) play.bhp = 0;
    var g = RPG.gainXp(null, RPG.XP_RIGHT); play.xpBattle += RPG.XP_RIGHT;
    RPG.heroAttack({ dmg: dmg, crit: crit, bhp: play.bhp, bmax: play.plan.maxHp, xp: RPG.XP_RIGHT });
    if (g.ups.length) levelUpInBattle(g);
  }
  function levelUpInBattle(g) {
    play.ups = play.ups.concat(g.ups);
    var s = RPG.stats(g.hero), grow = s.hp - play.hmax; play.hmax = s.hp; play.hhp = Math.min(s.hp, play.hhp + Math.max(0, grow)); // the new Max HP is added straight away
    RPG.levelUpFx(g.hero, play.hmax, play.hhp);
  }
  function bossStrike() {
    if (!play) return;
    var r = RPG.bossHit(RPG.get(), play.boss), before = play.hhp;
    play.bossHits++; play.lastHit = "boss-attack";
    play.hhp = Math.max(1, play.hhp - r.dmg); // the Crystal Shield: never below 1 HP
    RPG.bossAttack({ dmg: r.dmg, blocked: r.blocked, held: !r.blocked && before - r.dmg < 1, hhp: play.hhp, hmax: play.hmax });
  }
  /* K2 review: swap up to two of the drawn six for questions he needed help with last time, so they come back calmly (no score) */
  function bringBackMissed(a, picked) {
    var labels = K1Store.missedFor(a.id); if (!labels || !labels.length) return picked;
    var inPicked = {}; picked.forEach(function (c) { inPicked[c.label] = 1; });
    var bring = a.check.filter(function (c) { return labels.indexOf(c.label) >= 0 && !inPicked[c.label]; });
    var out = picked.slice();
    for (var i = 0; i < bring.length && i < 2 && out.length > i; i++) out[out.length - 1 - i] = bring[i];
    return out;
  }
  function startCheck() {
    play.phase = "check"; play.item = 0; play.results = []; play.lockSeq = 0; play.advancing = false;
    play.onAdvance = null; play.onNext = null; play.lessonBusy = false; setLessonLock(false);
    play.heroHits = 0; play.bossHits = 0; play.lastHit = "";
    play.k2 = !!play.a.k2; play.phase2 = false; play.missQ = []; document.body.removeAttribute("data-phase2");
    var rnd = seedM ? K1.mulberry(+seedM[1]) : undefined;
    var picked = K1.pick(play.a.check, K1.CHECK_N, rnd); // 6 of the pool, no repeats this run
    if (play.k2) {
      picked = bringBackMissed(play.a, picked);
      picked = picked.slice().sort(function (x, y) { return (x.diff || 2) - (y.diff || 2); }); // a K2 battle runs easier -> harder (stable for ties)
    }
    play.checks = picked;
    play.plan = RPG.battlePlan(RPG.get(), play.checks.length); play.bhp = play.plan.maxHp; play.hmax = play.plan.heroMax; play.hhp = play.hmax;
    if (play.a.voice) VoiceQuest.begin(play.a.lang); // inside the tap: audio and the mic need it on iPad (free mode if the Grok voice can't be used)
    syncKeep(); drawItem();
  }
  function drawItem() {
    var a = play.a, it = play.checks[play.item]; play.miss = 0; play.busy = false; play.reveal = false; play.advancing = false;
    clearKind();
    if (it.kind) { drawKind(a, it); return; }
    var promptHtml = a.lang === "zh" ? zhText({ zh: it.ask, py: it.askPy }) : esc(it.ask);
    var scene = it.scene ? sceneHtml(it.scene) : it.n ? '<div class="carpark small">' + range(it.n).map(function (i) { return '<button type="button" class="park-car" data-i="' + i + '">' + Art.gem(["red", "blue", "yellow", "green", "orange"][i % 5]) + '</button>'; }).join("") + '</div>' : '';
    var arenaHtml = RPG.arena({ hero: RPG.get(), boss: play.boss, bhp: play.bhp, bmax: play.plan.maxHp, hhp: play.hhp, hmax: play.hmax, last: play.lastHit });
    var st = stage(arenaHtml +
      '<div class="qcard"><p class="ask' + (it.askCls ? ' ' + it.askCls : '') + '">' + promptHtml + '</p>' + scene +
      '<div class="options locked' + (it.wide ? ' wide' : '') + '">' + it.options.map(function (o) { return '<button type="button" class="option" data-opt="' + esc(o) + '">' + it.optionHtml(o) + '</button>'; }).join("") + '</div></div>', "check");
    setHear(it.prompt);
    if (it.n) [].forEach.call(st.querySelectorAll(".park-car"), function (b, i) { // counting aloud while looking is fine, not graded (only once he may answer)
      tap(b, function () { if (play.locked || play.busy) return; b.classList.add("seen"); Speech.say([[K1.EN_NUM[i + 1], "en"]]); }); });
    [].forEach.call(st.querySelectorAll(".option"), function (b) { tap(b, function () { choose(b); }); });
    sayLocked(it.prompt);
  }
  function choose(b) {
    if (!play || play.busy || play.locked || play.advancing) return; // locked while the question or a replay is being said
    var it = play.checks[play.item], o = b.getAttribute("data-opt"), right = o === it.answer;
    var opts = [].slice.call(document.querySelectorAll("#stage .option")), rightBtn = opts.filter(function (x) { return x.getAttribute("data-opt") === it.answer; })[0];
    if (!rightBtn) return; // no matching card: Keep going is the way forward, never a dead tap
    if (play.reveal && !right) return; // after the answer is shown only the answer can be tapped
    if (right) { b.classList.remove("hint"); b.classList.add("yes"); succeed(it); return; }
    play.miss++; bossStrike();
    b.classList.add("dim", "soft-no"); b.disabled = true;
    Speech.stop(); lockOpts(true); var P = play, my = ++P.lockSeq, miss = P.miss; // calm pause: no sound, no red, cards resting
    setTimeout(function () {
      if (play !== P || my !== P.lockSeq) return;
      if (miss === 1) {
        sayLocked(it.prompt, function () { // the question again, then the hint
          if (!play.k2) rightBtn.classList.add("hint"); // K1 glows the right card; a K2 hint is a spoken clue only (no glow)
          if (it.n) countAlong(it); else sayLocked(it.hint);
        });
      } else {
        sayLocked(it.prompt, function () {
          play.reveal = true;
          opts.forEach(function (x) { if (x !== rightBtn) { x.classList.add("dim"); x.disabled = true; } });
          rightBtn.classList.remove("hint"); rightBtn.classList.add("reveal");
          sayLocked(it.reveal);
        });
      }
    }, PAUSE);
  }
  /* a right answer of any kind: the Warrior attacks (+15 XP), the item is logged, and the battle moves on when "Yes!" ends */
  function succeed(it) {
    if (!play || play.busy || play.advancing || play.phase !== "check") return;
    play.busy = true; heroStrike();
    var result = play.reveal ? "shown" : play.miss ? "hint" : "first";
    play.results.push({ label: it.label, result: result });
    if (play.k2 && (result === "hint" || result === "shown") && play.missQ.indexOf(it.label) < 0) play.missQ.push(it.label); // bring it back later
    var P = play, itemAt = P.item, went = false; // move on when "Yes!" ends, or after a fallback if the audio never reports its end
    var go = function () { if (went || play !== P || P.phase !== "check" || P.item !== itemAt) return; went = true; setTimeout(function () { if (play === P && P.phase === "check" && P.item === itemAt) nextItem(); }, Speech.test ? 0 : 400); };
    Speech.say(it.yes, go, { force: true }); setTimeout(function () { if (!went && play === P && P.item === itemAt) { P.lockFallbacks = (P.lockFallbacks || 0) + 1; go(); } }, maxMs(it.yes));
  }

  /* ---------- writing and Voice Quest cards (check items with a "kind") ----------
     trace: the canvas (js/write_pad.js). Lifting the pencil checks the work (generous); Done checks too. A miss is never a boss attack:
       first miss = the stroke demo again and a hint, second miss = the guide glows and the check gets easier (hint-then-reveal).
     build: letter / character tiles in order. A wrong tile is a boss attack (Crystal Shield: never below 1 HP), then the next tile's
       sound and a glow; a second miss shows the answer (only the right tile can be tapped).
     say: Voice Quest hold-to-talk (js/voice_quest.js): the Grok voice when allowed, otherwise the free iPad voice. Never a miss. */
  function clearKind() {
    if (!play) return;
    if (play.pad) { play.pad.destroy(); play.pad = null; }
    if (play.vqItem) { play.vqItem.cancel(); play.vqItem = null; }
    clearTimeout(play.peekT);
  }
  function free() { return play && play.phase === "check" && !play.locked && !play.busy && !play.advancing; }
  function toolBtn(id, ico, label, cls) { return '<button type="button" class="wk-tool' + (cls ? " " + cls : "") + '" id="' + id + '"><span class="wt-ico">' + ico + '</span><span class="wt-lbl">' + label + '</span></button>'; }
  function picHtml(it) { return it.pic ? '<span class="wk-pic">' + it.pic + '</span>' : ''; }
  function drawKind(a, it) {
    var arenaHtml = RPG.arena({ hero: RPG.get(), boss: play.boss, bhp: play.bhp, bmax: play.plan.maxHp, hhp: play.hhp, hmax: play.hmax, last: play.lastHit });
    var zh = a.lang === "zh", body = "";
    if (it.kind === "trace") {
      var tip = it.script === "zh" ? '<span class="wk-chip" id="wkChip">' + (it.dictation ? "🔊 听一听，写一写" : esc(it.py) + " · " + esc(it.meaning)) + '</span>' : "";
      var ask = it.script === "zh" ? (it.dictation ? "听写 🔊" : '<span class="hz-ask">' + esc(it.text) + '</span>') : esc(it.ask);
      var tools = it.script === "zh"
        ? toolBtn("wkReplay", "🔁", "笔顺 Replay") + (it.dictation ? toolBtn("wkPeek", "👀", "Peek 看一看") : toolBtn("wkGuide", "🌫️", "Fade 淡化")) + toolBtn("wkClear", "🧽", "Clear 擦掉") + toolBtn("wkMic", "🎙️", "Say it 说一说") + toolBtn("wkDone", "✅", "Done 写好了", "go")
        : toolBtn("wkReplay", "🔁", "Replay Guide") + (it.dictation ? toolBtn("wkPeek", "👀", "Peek") : toolBtn("wkGuide", "👁️", "Guide On")) + toolBtn("wkClear", "🧽", "Clear") + toolBtn("wkMic", "🎙️", "Say it") + toolBtn("wkDone", "✅", "Done", "go");
      body = '<div class="wk-head">' + picHtml(it) + '<p class="ask wk-ask" id="wkAsk">' + ask + '</p>' + tip + '</div>' +
        '<div class="options wk-area locked" data-kind="trace"><div class="wk-pad wk-pad-' + it.script + '" id="wkPad"></div><div class="wk-tools">' + tools + '</div></div>';
    } else if (it.kind === "build") {
      var slots = it.parts.map(function (x, i) { return '<span class="wb-slot' + (it.lang === "zh" ? " zh" : "") + '" data-i="' + i + '">' + (it.hidden ? "?" : "") + '</span>'; }).join("");
      var order = K1.shuffle(it.tiles.map(function (t, k) { return { t: t, k: k }; }), seedM ? K1.mulberry(+seedM[1] + play.item) : undefined);
      var ask2 = it.hidden ? (zh ? "听写 🔊" : "🔊 " + esc(it.ask)) : (zh ? zhText({ zh: it.ask, py: it.askPy }) : esc(it.ask));
      body = '<div class="wk-head">' + picHtml(it) + '<p class="ask wk-ask" id="wkAsk">' + ask2 + '</p>' + (it.hidden ? toolBtn("wkPeek", "👀", zh ? "Peek 看一看" : "Peek", "inline") : "") + toolBtn("wkMic", "🎙️", zh ? "说一说" : "Say it", "inline") + '</div>' +
        '<div class="wb-slots" id="wbSlots">' + slots + '</div>' +
        '<div class="options wb-tiles locked" data-kind="build">' + order.map(function (o) { return '<button type="button" class="option wb-tile' + (it.lang === "zh" ? " zh" : "") + '" data-t="' + esc(o.t) + '" data-k="' + o.k + '">' + esc(o.t) + '</button>'; }).join("") + '</div>';
    } else if (it.kind === "say") {
      var txt = zh ? zhText({ zh: it.text, py: it.py }) : esc(it.text);
      body = (it.talk ? '<p class="ask wk-ask vq-q">' + (zh ? zhText({ zh: it.question, py: null }) : esc(it.question)) + '</p>' : '<p class="ask wk-ask">' + (zh ? zhText({ zh: it.ask, py: it.askPy }) : esc(it.ask)) + '</p>') +
        '<div class="vq-card"><span class="vq-pic">' + it.pic + '</span><span class="vq-text' + (zh ? " zh" : "") + '">' + txt + '</span></div>' +
        '<div class="options vq-row locked" data-kind="say"><button type="button" class="vq-hold" id="vqHold" data-state="ready"><span class="vq-ring"></span><span class="vq-ico">🎙️</span><span class="vq-lbl">' + VoiceQuest.MSG[it.lang].ready + '</span></button>' +
        '<button type="button" class="vq-said big go" id="vqSaid" hidden><span class="ico">✅</span><span>' + VoiceQuest.MSG[it.lang].said + '</span></button></div><p class="vq-msg" id="vqMsg" aria-live="polite"></p>';
    }
    stage(arenaHtml + '<div class="qcard wk-card wk-' + it.kind + '" data-kind="' + it.kind + '">' + body + '</div>', "check kind-" + it.kind);
    setHear(it.kind === "say" ? it.model : it.prompt);
    if (it.kind === "trace") setupTrace(a, it);
    else if (it.kind === "build") setupBuild(a, it);
    else setupSay(a, it);
  }
  function setupTrace(a, it) {
    var P = play, zh = it.script === "zh";
    var pad = play.pad = WritePad.create($("wkPad"), { script: it.script, text: it.text, guide: it.guide, instant: Speech.test, enabled: free,
      onLift: function () { if (play === P && pad.passes()) traceDone(it, pad); } });
    if (!pad) { succeed(it); return; }
    tap($("wkReplay"), function () { if (!free()) return; pad.replay(); });
    tap($("wkClear"), function () { if (!free()) return; pad.clear(); });
    var gb = $("wkGuide");
    if (gb) tap(gb, function () {
      if (!free()) return;
      var next = zh ? { full: "faded", faded: "off", off: "full" }[pad.guide()] : pad.guide() === "off" ? "full" : "off";
      pad.setGuide(next);
      gb.querySelector(".wt-lbl").textContent = zh ? (next === "full" ? "Fade 淡化" : next === "faded" ? "Hide 藏起来" : "Show 显示") : (next === "off" ? "Guide Off" : "Guide On");
      gb.setAttribute("data-guide", next);
    });
    var pk = $("wkPeek");
    if (pk) tap(pk, function () {
      if (!free()) return;
      play.miss = Math.max(play.miss, 1); pad.peek(1800);
      var askEl = $("wkAsk"), chip = $("wkChip"), was = askEl.innerHTML;
      askEl.innerHTML = zh ? '<span class="hz-ask">' + esc(it.text) + '</span>' : esc(it.text); if (chip) chip.textContent = zh ? it.py + " · " + it.meaning : "";
      clearTimeout(play.peekT); play.peekT = setTimeout(function () { if ($("wkAsk") === askEl) { askEl.innerHTML = was; if (chip) chip.textContent = "🔊 听一听，写一写"; } }, 1800);
      Speech.say([it.sayIt], null, { force: true });
    });
    VoiceQuest.mini($("wkMic"), it.sayIt[1], it.sayIt[0]);
    tap($("wkDone"), function () {
      if (!free()) return;
      if (pad.passes()) { traceDone(it, pad); return; }
      if (!pad.inkCount()) { sayLocked(zh ? [["从绿色的点开始写。", "zh"]] : [["Start at the green dot.", "en"]]); return; }
      play.miss++;
      pad.clear();
      if (play.miss === 1) { pad.setGuide(it.guide === "faded" ? "faded" : "full"); sayLocked(it.hint, function () { pad.replay(); lockOpts(false); }); }
      else { play.reveal = true; pad.setEasy(true); pad.setGuide("full"); pad.glow(true); sayLocked(it.reveal); }
    });
    sayLocked(it.prompt, function () { if (play === P && play.pad === pad) { if (it.guide !== "faded") pad.replay(); lockOpts(false); } });
  }
  function traceDone(it, pad) {
    if (!free()) return;
    pad.glow(false);
    var card = document.querySelector("#stage .wk-card"); if (card) card.classList.add("yes");
    var askEl = $("wkAsk"); if (askEl && it.dictation) askEl.innerHTML = it.script === "zh" ? '<span class="hz-ask">' + esc(it.text) + '</span>' : esc(it.text);
    succeed(it);
  }
  function setupBuild(a, it) {
    var P = play, next = 0, tiles = [].slice.call(document.querySelectorAll("#stage .wb-tile")), zh = it.lang === "zh";
    play.wbNext = function () { return next; };
    function want() { return it.parts[next]; }
    function marks() {
      tiles.forEach(function (b) { b.classList.remove("hint", "reveal"); if (!b.classList.contains("used")) { b.classList.remove("dim"); b.disabled = false; } });
      if (next >= it.parts.length) return;
      var right = tiles.filter(function (b) { return !b.classList.contains("used") && b.getAttribute("data-t") === want(); });
      if (play.reveal) {
        tiles.forEach(function (b) { if (!b.classList.contains("used") && right.indexOf(b) < 0) { b.classList.add("dim"); b.disabled = true; } });
        if (right[0]) right[0].classList.add("reveal");
      } else if (play.miss && right[0]) right[0].classList.add("hint");
    }
    tiles.forEach(function (b) {
      tap(b, function () {
        if (!free() || b.classList.contains("used") || next >= it.parts.length) return;
        if (b.getAttribute("data-t") === want()) {
          b.classList.add("used"); b.disabled = true;
          var slot = document.querySelector('#wbSlots .wb-slot[data-i="' + next + '"]'); if (slot) { slot.textContent = want(); slot.classList.add("on"); }
          next++;
          if (next >= it.parts.length) { var card = document.querySelector("#stage .wk-card"); if (card) card.classList.add("yes"); var askEl = $("wkAsk"); if (askEl && it.hidden) askEl.innerHTML = zh ? zhText({ zh: it.answer, py: it.py }) : esc(it.answer); succeed(it); return; }
          marks(); Speech.say(it.partSay(next - 1), null, { force: true });
          return;
        }
        if (play.reveal) return;
        play.miss++; bossStrike();
        b.classList.add("soft-no"); setTimeout(function () { b.classList.remove("soft-no"); }, 650);
        if (play.miss >= 2) play.reveal = true;
        lockOpts(true); var my = ++P.lockSeq;
        setTimeout(function () {
          if (play !== P || my !== P.lockSeq) return;
          marks(); sayLocked(play.reveal ? it.reveal : it.hintFor(next));
        }, Math.min(PAUSE, 700));
      });
    });
    var pk = $("wkPeek");
    if (pk) tap(pk, function () {
      if (!free()) return;
      play.miss = Math.max(play.miss, 1);
      var askEl = $("wkAsk"), was = askEl.innerHTML; askEl.innerHTML = zh ? zhText({ zh: it.answer, py: it.py }) : esc(it.answer);
      clearTimeout(play.peekT); play.peekT = setTimeout(function () { if ($("wkAsk") === askEl && next < it.parts.length) askEl.innerHTML = was; }, 1800);
      Speech.say([it.sayIt], null, { force: true });
    });
    VoiceQuest.mini($("wkMic"), it.sayIt[1], it.sayIt[0]);
    sayLocked(it.prompt);
  }
  function setupSay(a, it) {
    var P = play;
    play.vqItem = VoiceQuest.item({ text: it.text, lang: it.lang, talk: it.talk, question: it.question, turns: it.turns, hint: it.hint },
      { hold: $("vqHold"), said: $("vqSaid"), msg: $("vqMsg"), enabled: free },
      function (how) { if (play !== P) return; play.vqHow = (play.vqHow || []).concat([how]); var c = document.querySelector("#stage .wk-card"); if (c) c.classList.add("yes"); succeed(it); });
    sayLocked(it.prompt);
  }
  function countAlong(it) { // hint for counting: the cars light up one by one while the voice counts (answers locked until the end)
    var cars = [].slice.call(document.querySelectorAll("#stage .park-car")), i = 0, lines = it.hint.slice(), first = lines.shift();
    cars.forEach(function (c) { c.classList.remove("seen"); });
    lockOpts(true);
    var P = play, my = ++P.lockSeq, done = false, t = setTimeout(function () { if (play === P) P.lockFallbacks = (P.lockFallbacks || 0) + 1; fin(); }, maxMs(it.hint));
    function fin() { if (done || play !== P || my !== P.lockSeq) return; done = true; clearTimeout(t); lockOpts(false); }
    Speech.say([first], function step() {
      if (play !== P || my !== P.lockSeq) return;
      if (i < cars.length && i < lines.length) { cars[i].classList.add("seen"); Speech.say([lines[i]], step, { force: true }); i++; }
      else if (i < lines.length) Speech.say(lines.slice(i), fin, { force: true });
      else fin();
    }, { force: true });
  }
  function nextItem() {
    if (!play || play.phase !== "check" || play.advancing) return;
    play.advancing = true;
    play.item++;
    var bossDown = play.k2 && play.bhp <= 0;
    if (play.item < play.checks.length && !bossDown) { drawItem(); return; }
    if (play.k2 && play.bhp > 0 && !play.phase2) { startPhase2(); return; } // boss still up after the planned questions
    finishActivity();
  }
  /* Boss phase 2: the K2 boss is still standing, so add a few more questions (2-4) from the same activity - the ones he
     needed help with come back first. The fight always ends in victory (the last phase-2 hit empties the boss). */
  function startPhase2() {
    play.phase2 = true; document.body.setAttribute("data-phase2", "1");
    var pool = play.a.check, used = {}; play.checks.forEach(function (c) { used[c.label] = 1; });
    var extras = [];
    play.missQ.forEach(function (lab) { var q = pool.filter(function (c) { return c.label === lab; })[0]; if (q && extras.indexOf(q) < 0) extras.push(q); });
    var unused = K1.shuffle(pool.filter(function (c) { return !used[c.label] && extras.indexOf(c) < 0; }), seedM ? K1.mulberry(+seedM[1] + 777) : undefined);
    var want = Math.max(2, Math.min(4, extras.length || 2));
    for (var i = 0; extras.length < want && i < unused.length; i++) extras.push(unused[i]);
    extras = extras.slice(0, 4).sort(function (x, y) { return (x.diff || 2) - (y.diff || 2); });
    // Safety for writing / Voice Quest (trace / build / say) and any small pool: if phase 2 can draw no extra questions, do not
    // get stuck waiting for a hit that never comes — drop the boss and finish in victory (finishActivity sets bhp to 0).
    if (!extras.length) { finishActivity(); return; }
    play.checks = play.checks.concat(extras); // play.item already points at the first extra
    // the "Boss phase 2!" cue rides in the breadcrumb bar via body[data-phase2] (set above) — the #caption element is the
    // speech subtitle, so it must not be used here
    drawItem();
  }
  function finishActivity() {
    var a = play.a; clearKind(); if (a.voice) VoiceQuest.end();
    document.body.removeAttribute("data-phase2");
    if (play.k2) { // K2 quest finished: carry the still-needed questions to next time, and a calm star + reward points (for finishing, never accuracy)
      K1Store.setMissed(a.id, play.missQ || []);
      play.rewards = K1Store.addReward(1, 10); play.starEarned = true;
    }
    K1Store.addLog({ subject: a.subject, topic: a.topic, act: a.id, title: a.title, done: true, items: play.results });
    K1Store.markFinished(a.id);
    // HP 0: the boss bursts into light, then the victory and loot screen (straight away under test)
    var P = play; P.started = false; P.phase = "victory"; P.defeated = true; P.bhp = 0; syncKeep(); RPG.defeated();
    function loot() { if (play !== P || P.phase !== "victory") return; startSticker(a.id); }
    if (Speech.test) loot(); else setTimeout(loot, 1600);
  }

  /* ---------- Victory: boss XP, the level bar, and the boss loot chest (phase "sticker": the finish is still saved with the old sticker
     records so every log and progress count keeps working), then a natural stop that points back to people ---------- */
  function topicConquered(a) { var t = K1.topic(a.subject, a.topic); return !!t && t.acts.every(function (x) { return K1Store.count(x) > 0; }); }
  function lootCardHtml(d) {
    var it = d.item, c = d.cmp;
    return '<div class="ff-loot ff-win r-' + it.rarity + '" id="lootCard" data-rarity="' + it.rarity + '" data-slot="' + it.slot + '" data-item="' + it.id + '">' +
      '<div class="fl-chest"><span class="fl-rays"></span>' + RPG.itemIcon(it, "lg") + '</div>' +
      '<div class="fl-info">' + RPG.rarityBadge(it.rarity) + '<div class="fl-name">' + esc(RPG.itemName(it)) + ' <span lang="zh-CN">' + esc(RPG.itemZh(it)) + '</span></div>' +
      '<div class="fl-slot">' + RPG.slotName(it.cls, it.slot) + ' · ' + RPG.slotZh(it.cls, it.slot) + '</div><div class="fl-stats">' + esc(RPG.statLine(it)) + '</div>' +
      '<div class="fl-cmp">' + RPG.diffHtml(c) + '</div></div></div>';
  }
  function startSticker(id) {
    var a = A[id];
    if (!play || play.id !== id) play = { id: id, a: a, boss: RPG.bossFor(a.subject, a.topic), xpBattle: 0, ups: [] };
    if (play.phase === "sticker" && play.stickerAdded) return; // spam: do not double-add
    play.phase = "sticker"; play.started = false; play.stickerAdded = true; play.stickerPut = false;
    var repeat = K1Store.count(id) > 0;
    var n = K1Store.addSticker(a.sticker, id); play.stickerCount = n;
    var s = K1.subject(a.subject), boss = play.boss || RPG.bossFor(a.subject, a.topic);
    var g = RPG.gainXp(null, RPG.XP_BOSS), ups = (play.ups || []).concat(g.ups), xpAll = (play.xpBattle || 0) + RPG.XP_BOSS;
    var d = RPG.drop(null, { repeat: repeat, conquered: topicConquered(a), track: a.k2 ? "k2" : "k1" }); play.loot = d.item; // K2 drops are clearly better (Legendary comes only from K2)
    var h = d.hero, need = RPG.xpNeed(h.level);
    show("play", [s.name, a.title, "Victory"], null);
    var head = a.book ? '<span class="v-title">📜 Story finished!</span>' :
      '<span class="v-title">🏆 VICTORY!</span><span class="v-boss">' + esc(boss.name) + ' Defeated! <span lang="zh-CN">' + esc(boss.zh) + '</span></span>';
    var xpRow = '<div class="ff-xprow ff-win" data-level="' + h.level + '" data-ups="' + ups.length + '"><span class="xr-gain">+' + xpAll + ' XP</span>' +
      '<span class="xr-lv">Lv ' + h.level + '</span>' + RPG.bar(h.xp, need, "xp") + '<span class="xr-num">' + h.xp + ' / ' + need + '</span>' +
      (ups.length ? '<span class="ff-levelup" id="levelUp">LEVEL UP! ⬆ Lv ' + h.level + '</span>' : '') + '</div>';
    var star = a.k2 ? (function () { var r = K1Store.rewards(); return ' <span class="v-star" id="vStar">⭐ Star earned · 💎 ' + r.points + ' · ⭐ ' + r.stars + '</span>'; })() : ''; // inline on the loot line, so the screen still fits
    var st = stage('<div class="victory" data-boss="' + (a.book ? "" : boss.id) + '">' + head + '</div>' + xpRow +
      '<p class="ask loot-ask">' + (a.book ? "A treasure for finishing the story!" : "The boss dropped new gear!") + star + '</p>' +
      '<div class="finish-row">' + lootCardHtml(d) + '</div>' +
      '<div class="ready-row"><button type="button" class="big go" id="equipNow"><span class="ico">⚔️</span><span>Equip Now</span></button>' +
      '<button type="button" class="big plain" id="keepBag"><span class="ico">🎒</span><span>Keep in Bag</span></button></div>', "sticker-screen loot-screen");
    var lines = a.book ? K1.UI.storyDone : ups.length ? K1.UI.levelUp.concat(K1.UI.sticker) : (n > 1 ? K1.UI.stickerAgain : K1.UI.sticker); setHear(lines);
    function done(equip) {
      if (play.stickerPut || play.phase !== "sticker") return;
      play.stickerPut = true; screenBusyUntil = 0;
      if (equip) { play.equipped = RPG.equip(null, play.loot.id); }
      endScreen();
    }
    tap($("equipNow"), function () { done(true); }, { nav: true });
    tap($("keepBag"), function () { done(false); }, { nav: true });
    Speech.say(lines, null, { force: true });
  }
  function endScreen() {
    var a = play.a, p = K1Store.person(), line = a.endLine(p);
    if (play.phase === "end") return; // already advanced
    play.phase = "end";
    var text = line.map(function (l) { return l[0]; }).join(" "), h = RPG.get(), it = play.loot;
    stage('<div class="park-scene ff-end"><span class="end-hero tier-' + RPG.tier(h) + '">' + RPG.heroImg(h) + '</span>' + (it ? '<span class="end-loot">' + RPG.itemIcon(it, "lg") + '</span>' : '') + '</div><p class="ask end-text">' + esc(text) + '</p>' +
      (a.book ? '' : '<p class="end-tell">Go tell ' + esc(p.en) + ' about the boss you beat and the loot you found! 🏆</p>') +
      '<div class="ready-row"><button type="button" class="big plain" id="endHome"><span class="ico">🏠</span><span>Home</span></button>' +
      '<button type="button" class="big plain" id="endBook"><span class="ico">🛡️</span><span>Hero &amp; Gear</span></button></div>', "end");
    setHear(line);
    tap($("endHome"), function () { play = null; location.hash = "#home"; }, { nav: true });
    tap($("endBook"), function () { play = null; location.hash = "#hero"; }, { nav: true });
    Speech.say(line, null, { force: true }); // plays once; nothing starts after it
  }

  /* ---------- Home button: ask before leaving a game under way ---------- */
  tap($("homeBtn"), function () {
    if (play && (play.phase === "lesson" || play.phase === "check")) {
      Speech.stop(); screenBusyUntil = 0; $("homeBtn")._k1TapAt = 0; // allow Home again after Keep playing
      $("leave").hidden = false; return;
    }
    play = null; location.hash = "#home";
  }, { nav: true });
  // leave dialog buttons: no nav busy (overlay must respond immediately after Home opened it)
  tap($("leaveNo"), function () { $("leave").hidden = true; screenBusyUntil = 0; $("homeBtn")._k1TapAt = 0; });
  tap($("leaveYes"), function () {
    $("leave").hidden = true;
    if (play) K1Store.addLog({ subject: play.a.subject, topic: play.a.topic, act: play.id, title: play.a.title, done: false, items: play.results || [] });
    if (play) clearKind(); VoiceQuest.end();
    play = null; Speech.stop(); location.hash = "#home";
  });
  tap($("hearBtn"), function () {
    if (!hearLines) return;
    if (Speech.speaking && Speech.speaking()) return; // deliberate replay only after current line ends
    if (play && play.phase === "check") { if (!play.locked && !play.busy && !play.reveal) sayLocked(hearLines); return; } // replay the question, answers locked
    Speech.say(hearLines); // no force: ignored while speaking
  });

  /* ---------- Hero & Gear (装备): portrait, gender, class, level, live stats, 4 equipped slots, the bag with rarity borders and one-tap Equip ---------- */
  var heroSel = null; // the item shown in the detail window
  function drawHero(flash) {
    var h = hero(), s = RPG.stats(h), tr = RPG.tier(h), need = RPG.xpNeed(h.level), rew = K1Store.rewards();
    if (!heroSel || !RPG.item(h, heroSel)) heroSel = null;
    var slots = RPG.SLOTS.map(function (sl) {
      var it = RPG.equipped(h, sl);
      return '<button type="button" class="hg-slot' + (it && it.id === heroSel ? " sel" : "") + '" data-slot="' + sl + '"' + (it ? ' data-item="' + it.id + '"' : '') + '>' +
        (it ? RPG.itemIcon(it, "md") : '<span class="ff-item empty md"><span>' + RPG.SLOT[sl].ico + '</span></span>') +
        '<span class="hg-slotname">' + RPG.slotName(h.cls, sl) + '</span></button>';
    }).join("");
    var eqIds = RPG.SLOTS.map(function (sl) { return h.eq[sl]; });
    var order = { legendary: 0, epic: 1, rare: 2 };
    var bag = h.bag.filter(function (it) { return eqIds.indexOf(it.id) < 0; }).sort(function (x, y) { return order[x.rarity] - order[y.rarity] || RPG.score(y) - RPG.score(x); });
    var bagHtml = bag.length ? bag.map(function (it) {
      var c = RPG.compare(h, it);
      return '<button type="button" class="hg-bagitem' + (it.id === heroSel ? " sel" : "") + (c.upgrade ? " up" : "") + '" data-item="' + it.id + '" data-rarity="' + it.rarity + '">' + RPG.itemIcon(it, "md") + (c.upgrade ? '<span class="hg-up">▲</span>' : '') + '</button>';
    }).join("") : '<p class="hg-empty">Beat a boss to win gear!</p>';
    var det = "", sel = heroSel && RPG.item(h, heroSel);
    if (sel) {
      var c = RPG.compare(h, sel), isEq = eqIds.indexOf(sel.id) >= 0;
      det = '<div class="hg-detail r-' + sel.rarity + '" id="hgDetail" data-item="' + sel.id + '">' + RPG.itemIcon(sel, "md") +
        '<div class="hgd-info">' + RPG.rarityBadge(sel.rarity) + '<div class="hgd-name">' + esc(RPG.itemName(sel)) + ' <span lang="zh-CN">' + esc(RPG.itemZh(sel)) + '</span></div>' +
        '<div class="hgd-stats">' + esc(RPG.statLine(sel)) + '</div><div class="hgd-cmp">' + RPG.diffHtml(c) + '</div></div>' +
        (isEq ? '<span class="hgd-on">✔ Equipped</span>' : '<button type="button" class="hg-equip" id="equipBtn">Equip</button>') + '</div>';
    } else det = '<div class="hg-detail hint" id="hgDetail"><p>Tap a piece of gear to see its power.</p></div>';
    var st = '<div class="hg-stat"><span>HP</span><b id="stHp">' + s.hp + '</b></div><div class="hg-stat"><span>ATK</span><b id="stAtk">' + s.atk + '</b></div>' +
      '<div class="hg-stat"><span>DEF</span><b id="stDef">' + s.def + '</b></div><div class="hg-stat"><span>CRIT</span><b id="stCrit">' + s.crit + '%</b></div>' +
      '<div class="hg-stat sm"><span>BLOCK</span><b>' + s.block + '%</b></div><div class="hg-stat sm"><span>LUCK</span><b>' + s.luck + '%</b></div>';
    $("heroWrap").innerHTML = '<div class="ff-win hg-left" data-tier="' + tr + '" data-gender="' + h.gender + '" data-level="' + h.level + '">' +
        '<div class="hg-portrait tier-' + tr + (flash ? " flash" : "") + '">' + RPG.heroImg(h) + '<span class="ff-rar r-' + tr + ' hg-tier">' + RPG.RARITY[tr].name + ' look</span></div>' +
        '<div class="hg-gender" role="group" aria-label="Hero">' + ["male", "female"].map(function (g) { return '<button type="button" class="hg-g' + (h.gender === g ? " on" : "") + '" data-gender="' + g + '">' + (g === "male" ? "♂ Male" : "♀ Female") + '</button>'; }).join("") + '</div>' +
        '<div class="hg-actions"><button type="button" class="hg-act" id="hgClassBtn">✨ Change Class</button><button type="button" class="hg-act" id="hgPartnerBtn">🤝 Partner Hero' + (RPG.partner() ? ' <span class="hg-act-on">●</span>' : '') + '</button></div>' +
        '<div class="hg-cls"><span class="hg-badge">⚔️ ' + RPG.CLASSES[h.cls].name + ' <span lang="zh-CN">' + RPG.CLASSES[h.cls].zh + '</span></span><b class="hg-lv">Lv ' + h.level + '</b></div>' +
        RPG.bar(h.xp, need, "xp") + '<div class="hg-xp" id="hgRewards">XP ' + h.xp + ' / ' + need + ' <span class="hg-rew">· ⭐ ' + rew.stars + ' · 💎 ' + rew.points + '</span></div>' +
        '<div class="hg-stats" id="heroStats">' + st + '</div></div>' +
      '<div class="hg-right"><div class="ff-win hg-eq"><h3>Equipped <span lang="zh-CN">装备</span></h3><div class="hg-slots">' + slots + '</div></div>' +
        '<div class="ff-win hg-bag"><h3>Bag <span lang="zh-CN">背包</span> <small>' + bag.length + '</small></h3><div class="hg-baglist">' + bagHtml + '</div></div>' + det + '</div>';
    var box = $("heroWrap");
    [].forEach.call(box.querySelectorAll(".hg-g"), function (b) { tap(b, function () { RPG.setGender(null, b.getAttribute("data-gender")); drawHero(true); }); });
    [].forEach.call(box.querySelectorAll(".hg-bagitem, .hg-slot[data-item]"), function (b) { tap(b, function () { heroSel = b.getAttribute("data-item"); drawHero(); }); });
    var eb = $("equipBtn"); if (eb) tap(eb, function () { var r = RPG.equip(null, heroSel); drawHero(r && r.tierAfter !== r.tierBefore); });
    var cb = $("hgClassBtn"); if (cb) tap(cb, function () { Coop.openClass(); });
    var pb = $("hgPartnerBtn"); if (pb) tap(pb, function () { Coop.openPartner(); });
    show("hero", ["Home", "Hero & Gear"], "#home"); setHear(K1.UI.stickerBook);
  }

  /* ---------- parent gate: press and hold 3 seconds ---------- */
  function holdable(btn, ms, done) {
    var t = null, fill = btn.querySelector(".hold-fill");
    function start(e) { e.preventDefault(); btn.classList.add("holding"); fill.style.transition = "width " + ms + "ms linear"; fill.style.width = "100%"; t = setTimeout(function () { cancel(); done(); }, ms); }
    function cancel() { clearTimeout(t); t = null; btn.classList.remove("holding"); fill.style.transition = "none"; fill.style.width = "0"; }
    btn.addEventListener("pointerdown", start); ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { btn.addEventListener(ev, cancel); });
    btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }
  holdable($("holdBtn"), 3000, function () { gateOpen = true; location.hash = "#parent"; });
  holdable($("clearBtn"), 2000, function () { K1Store.clearAll(child); drawParent(); }); // the log only: the hero and gear stay
  holdable($("delBtn"), 2000, function () { if (child) { K1Store.deletePlayer(child); RPG.remove(child); child = null; drawParent(); } });

  /* ---------- players: "Who's playing?" (names only in this iPad's localStorage; greeting by name uses the device voice) ---------- */
  var CNAME = {}; Object.keys(Art.CREST_NAME).forEach(function (k) { CNAME[k] = Art.CREST_NAME[k] + " Warrior"; }); // saved colour keys stay red/blue/..., shown as crystal crests
  function label(pl) { return pl.name || CNAME[pl.color] || "Player"; }
  function avatar(pl) { // the player's own Warrior (gender and gear tier) inside a crest of their colour
    var h = RPG.exists(pl.id) ? RPG.get(pl.id) : RPG.fresh("male");
    return '<span class="crest-ava" style="--crest:' + (Art.COLORS[pl.color] || "#1e88e5") + '">' + RPG.heroImg(h, "ava") + '</span>';
  }
  function drawWho() {
    var box = $("whoList"); box.innerHTML = "";
    K1Store.players().forEach(function (pl) {
      var b = document.createElement("button"); b.type = "button"; b.className = "who-tile"; b.setAttribute("data-player", pl.id);
      b.innerHTML = avatar(pl) + '<span class="who-lv">Lv ' + (RPG.exists(pl.id) ? RPG.get(pl.id).level : 1) + '</span><span class="who-name"></span>'; b.querySelector(".who-name").textContent = label(pl);
      tap(b, function () {
        K1Store.choose(pl.id);
        // a name can't be pre-recorded: "Hello, <name>!" is spoken by the iPad's own voice, everything else keeps its clip
        Speech.say(pl.name ? [["Hello, " + pl.name + "!", "en"]] : K1.UI.hello);
        location.hash = "#home";
      });
      box.appendChild(b);
    });
    if (K1Store.players().length < K1Store.COLORS.length) {
      var add = document.createElement("button"); add.type = "button"; add.className = "who-tile add"; add.id = "addPlayer";
      add.innerHTML = '<span class="plus">＋</span><span class="who-name">New player</span>';
      tap(add, function () { Speech.say(K1.UI.newPlayer); location.hash = "#newplayer"; });
      box.appendChild(add);
    }
    show("who", [], null); setHear(K1.UI.who);
  }
  function colorButtons(box, taken, chosen, onPick) {
    box.innerHTML = "";
    K1Store.COLORS.forEach(function (c) {
      var b = document.createElement("button"); b.type = "button"; b.className = "color-btn" + (c === chosen ? " on" : ""); b.setAttribute("data-color", c);
      b.innerHTML = Art.crest(c) + (taken.indexOf(c) >= 0 ? '<span class="taken">taken</span>' : ""); b.disabled = taken.indexOf(c) >= 0;
      b.setAttribute("aria-label", CNAME[c]);
      tap(b, function () { [].forEach.call(box.children, function (x) { x.classList.toggle("on", x === b); }); onPick(c); });
      box.appendChild(b);
    });
  }
  var newColor = null, newGender = "male";
  function genderButtons() {
    var box = $("genderPick"), f = RPG.fresh("male"); box.innerHTML = "";
    ["male", "female"].forEach(function (g) {
      var b = document.createElement("button"); b.type = "button"; b.className = "gender-btn" + (g === newGender ? " on" : ""); b.setAttribute("data-gender", g);
      b.innerHTML = RPG.heroImg(f, "", g, "rare") + '<span>' + (g === "male" ? "Male Warrior" : "Female Warrior") + '</span>';
      tap(b, function () { newGender = g; [].forEach.call(box.children, function (x) { x.classList.toggle("on", x === b); }); });
      box.appendChild(b);
    });
  }
  function drawNew() {
    newColor = null; newGender = "male"; $("newName").value = ""; $("newGo").disabled = true; genderButtons();
    colorButtons($("colorPick"), K1Store.takenColors(), null, function (c) { newColor = c; $("newGo").disabled = false; Speech.say(K1.UI.heroName[c]); });
    show("newplayer", ["Who's playing?", "New player"], "#who"); setHear(K1.UI.newPlayer);
  }
  tap($("newGo"), function () {
    if (!newColor) return; // the hero colour is required (a non-reader finds himself by it); the name is optional
    var id = K1Store.addPlayer($("newName").value, newColor), pl = K1Store.player(id); RPG.create(id, newGender);
    $("newName").blur(); Speech.say(pl.name ? [["Hello, " + pl.name + "!", "en"]] : K1.UI.hello); location.hash = "#home";
  });
  function drawChip() { var pl = K1Store.player(); var c = $("playerChip"); c.innerHTML = pl ? avatar(pl) + '<span class="lbl"></span>' : ""; if (pl) c.querySelector(".lbl").textContent = label(pl); }
  tap($("playerChip"), function () { Speech.say(K1.UI.who, null, { force: true }); location.hash = "#who"; }, { nav: true });

  /* ---------- parents: one child at a time (no ranking, no comparison, no scores) ---------- */
  var SUBNAME = { en: "English", ma: "Maths", zh: "Chinese" }, child = null;
  var sel = $("personSel");
  Object.keys(K1.PEOPLE).forEach(function (k) { var o = document.createElement("option"); o.value = k; o.textContent = K1.PEOPLE[k].en + " / " + K1.PEOPLE[k].zh; sel.appendChild(o); });
  sel.onchange = function () { K1Store.set("person", sel.value, child); };
  $("pinyinToggle").onchange = function () { K1Store.set("pinyin", $("pinyinToggle").checked, child); };
  $("trackSel").onchange = function () { K1Store.set("track", $("trackSel").value, child); }; // K1 / K2 / Both (default K2)
  $("voiceTest").onclick = function () { Speech.unlock(); Speech.say(K1.UI.home); };
  $("parentDone").onclick = function () { gateOpen = false; location.hash = K1Store.current() ? "#home" : "#who"; };
  var editColor = null;
  $("saveEdit").onclick = function () { if (!child) return; K1Store.updatePlayer(child, { name: $("editName").value, color: editColor }); drawParent(); };
  function drawProgress(id) {
    var rows = K1Store.log(id), grouped = K1Store.grouped(id), count = {}, total = 0, box = $("progress"); box.innerHTML = "";
    grouped.forEach(function (g) { count[g.act] = g.count; total += g.count; });
    K1.SUBJECTS.forEach(function (s) {
      var acts = []; s.topics.forEach(function (t) { acts = acts.concat(t.acts); });
      var done = acts.filter(function (a) { return count[a]; }).length;
      var d = document.createElement("div"); d.className = "pcard"; d.setAttribute("data-subject", s.id);
      d.innerHTML = "<h4>" + esc(s.name) + "</h4><p>" + done + " of " + acts.length + " activities finished</p><ul>" + acts.map(function (a) {
        return "<li" + (count[a] ? "" : ' class="not"') + ">" + esc(A[a].title) + (count[a] ? " ✅" + (count[a] > 1 ? " ×" + count[a] : "") : " – not yet") + "</li>"; }).join("") + "</ul>";
      box.appendChild(d);
    });
    var help = {}; rows.forEach(function (r) { (r.items || []).forEach(function (x) {
      if (x.result !== "hint" && x.result !== "shown") return; // "kept" (Keep going) is not a miss
      var k = r.title; help[k] = help[k] || { hint: {}, shown: {} }; help[k][x.result][x.label] = 1;
    }); });
    var hk = Object.keys(help);
    var h = document.createElement("div"); h.className = "pcard wide"; h.id = "helpCard";
    var hr = RPG.exists(id) ? RPG.get(id) : null, hs = hr ? RPG.stats(hr) : null;
    h.innerHTML = (hr ? '<h4 id="heroSummary">Hero: Lv ' + hr.level + " " + RPG.CLASSES[hr.cls].name + " (" + RPG.GENDERS[hr.gender].name + ") · ATK " + hs.atk + " · DEF " + hs.def + " · HP " + hs.hp +
      " · Bosses beaten " + hr.wins + " · Gear found: " + hr.drops.rare + " Rare, " + hr.drops.epic + " Epic, " + hr.drops.legendary + " Legendary</h4>" : "") +
      "<h4>Bosses beaten: " + total + " · Last played: " + esc(rows.length ? K1Store.pretty(rows[0].at) : "not yet") + " (Singapore time)</h4>" +
      "<h4>Needed help in the boss battle</h4>" + (hk.length ? "<ul>" + hk.map(function (k) { var x = help[k];
        return "<li><b>" + esc(k) + "</b>: " + (Object.keys(x.hint).length ? "hint for " + esc(Object.keys(x.hint).join(", ")) : "") +
          (Object.keys(x.shown).length ? (Object.keys(x.hint).length ? "; " : "") + "answer shown for " + esc(Object.keys(x.shown).join(", ")) : "") + "</li>"; }).join("") + "</ul>" : "<p>Nothing so far.</p>");
    box.appendChild(h);
  }
  /* Voice Quest status for grown-ups only: the mode (Grok voice or the free iPad fallback), why, and the US$5 monthly budget left */
  function drawVoiceStatus() {
    var el = $("vqStatus"); if (!el) return;
    el.innerHTML = VoiceQuest.statusText().map(function (l) { return "<span>" + esc(l) + "</span>"; }).join("<br>");
    el.setAttribute("data-mode", VoiceQuest.mode()); el.setAttribute("data-reason", VoiceQuest.reason());
    $("vqForget").hidden = !VoiceQuest.hasCode();
  }
  $("vqSave").onclick = function () { var v = $("vqCode").value; if (!v.trim()) return; $("vqCode").value = ""; VoiceQuest.setCode(v).then(drawVoiceStatus); drawVoiceStatus(); };
  $("vqForget").onclick = function () { VoiceQuest.setCode("").then(drawVoiceStatus); };
  $("vqCheck").onclick = function () { VoiceQuest.refresh().then(drawVoiceStatus); };
  function drawParent() {
    VoiceQuest.refresh().then(drawVoiceStatus); drawVoiceStatus();
    var list = K1Store.players();
    if (!child || !K1Store.player(child)) child = K1Store.current() || (list[0] && list[0].id) || null;
    var tabs = $("childTabs"); tabs.innerHTML = "";
    list.forEach(function (pl) {
      var b = document.createElement("button"); b.type = "button"; b.className = "child-tab"; b.setAttribute("role", "tab"); b.setAttribute("data-child", pl.id);
      b.setAttribute("aria-selected", pl.id === child ? "true" : "false"); b.innerHTML = avatar(pl) + '<span class="lbl"></span>'; b.querySelector(".lbl").textContent = label(pl);
      b.onclick = function () { child = pl.id; drawParent(); }; tabs.appendChild(b);
    });
    var has = !!child; [].forEach.call(document.querySelectorAll("#parent .settings, #logWrap, #clearBtn"), function (x) { x.hidden = !has; });
    var tb = document.querySelector("#logTable tbody"); tb.innerHTML = "";
    if (has) {
      var s = K1Store.settings(child), pl = K1Store.player(child); $("pinyinToggle").checked = s.pinyin; sel.value = s.person; $("trackSel").value = s.track;
      $("editName").value = pl.name; editColor = pl.color;
      colorButtons($("editColors"), K1Store.takenColors(child), pl.color, function (c) { editColor = c; });
      drawProgress(child);
      var rows = K1Store.log(child);
      $("logEmpty").hidden = rows.length > 0; $("logTable").hidden = !rows.length;
      rows.forEach(function (r) {
        var hint = (r.items || []).filter(function (x) { return x.result === "hint"; }).map(function (x) { return x.label; });
        var shown = (r.items || []).filter(function (x) { return x.result === "shown"; }).map(function (x) { return x.label; });
        var tr = document.createElement("tr");
        tr.innerHTML = "<td>" + esc(K1Store.pretty(r.at)) + "</td><td>" + esc(SUBNAME[r.subject] || r.subject) + "</td><td>" + esc(r.title) + "</td><td>" + (r.done ? "✅ Finished" : "Stopped early") +
          "</td><td>" + esc(hint.join(", ") || "–") + "</td><td>" + esc(shown.join(", ") || "–") + "</td>";
        tb.appendChild(tr);
      });
    } else { $("progress").innerHTML = '<p class="soft">No players yet.</p>'; }
    show("parent", ["Quest Log"], null); setRealm("");
  }

  /* ---------- router ---------- */
  var NEED_PLAYER = /^#(home|subjects|s\/|t\/|play\/|stickers|hero|bookdone|voice|coop|spar)/;
  function route() {
    var h = location.hash || "#who", m;
    $("leave").hidden = true;
    document.body.removeAttribute("data-phase2"); // a Boss phase 2 cue never lingers past the battle
    // a #hero=CQ1-... deep link (e.g. the other iPad's Camera app): remember the code, strip the hash, open "Add Partner Hero?"
    if (/^#hero=/.test(h)) { pendingPartnerCode = decodeURIComponent(h.slice(6)); try { history.replaceState(null, "", location.pathname + location.search + "#hero"); } catch (e) {} h = "#hero"; }
    if (h !== "#play" && !/^#play\//.test(h)) { if (play && play.phase !== "sticker" && play.phase !== "end") { clearKind(); play = null; } VoiceQuest.end(); }
    if (h !== "#coop" && h !== "#spar") Coop.end();
    if (h !== "#parent") gateOpen = false;
    if (!/^#(s|t|play)\//.test(h)) setRealm("");
    if (NEED_PLAYER.test(h) && !K1Store.current()) { location.hash = "#who"; return; }
    if (h === "#who") { Speech.stop(); drawWho(); }
    else if (h === "#newplayer") drawNew();
    else if (h === "#home") { show("home", [], null); drawChip(); drawTitle(); setHear(K1.UI.home); $("coopBtn").hidden = !RPG.partner(); }
    else if (h === "#subjects") { drawSubjects(); show("subjects", ["Home", "Pick a quest"], "#home"); setHear(K1.UI.pickRoad); }
    else if ((m = /^#s\/(\w+)(?:\/(k1|k2))?$/.exec(h))) drawSubject(m[1], m[2]);
    else if ((m = /^#t\/(\w+)\/(\w+)$/.exec(h))) drawTopic(m[1], m[2]);
    else if ((m = /^#play\/([\w-]+)$/.exec(h))) { if (!play || play.id !== m[1]) startPlay(m[1]); }
    else if (h === "#hero") { heroSel = null; drawHero(); if (pendingPartnerCode) { var pc = pendingPartnerCode; pendingPartnerCode = null; Coop.openPartner(pc); } }
    else if (h === "#coop") { if (RPG.partner()) Coop.startBoss(); else location.hash = "#hero"; }
    else if (h === "#spar") { if (RPG.partner()) Coop.startSpar(); else location.hash = "#hero"; }
    else if (h === "#voice") drawVoiceHub();
    else if (h === "#stickers" || /^#rally/.test(h)) location.hash = "#hero"; // old bookmarks: the Treasure Chest and the old rally now open Hero & Gear
    else if (h === "#gate") { show("gate", ["Grown-ups"], K1Store.current() ? "#home" : "#who"); setHear(null); }
    else if (h === "#parent") { if (gateOpen) drawParent(); else location.hash = "#gate"; }
    else if (h === "#bookdone") { setRealm("zh"); show("bookdone", ["华文 Chinese", "红车比赛"], "#t/zh/story"); setHear(K1.UI.bookAsk); }
    else location.hash = "#who";
  }
  window.addEventListener("hashchange", route);
  // coming back from the picture book (browser Back): ask whether the story was finished
  window.addEventListener("pageshow", function () { if (bookReturn()) { if (location.hash !== "#bookdone") location.hash = "#bookdone"; else route(); } });
  // two-player play (js/coop.js): the Partner Hero panel, Change Class, Co-op Boss Quest and Friendly Battle
  Coop.init({ show: show, tap: tap, esc: esc, setHear: setHear, drawHero: drawHero });
  tap($("coopBtn"), function () { Speech.say([["Co-op boss quest!", "en"]], null, { force: true }); location.hash = "#coop"; }, { nav: true });
  if (Speech.test) document.body.classList.add("k1-test");
  K1Store.migrate();
  if (bookReturn()) location.hash = "#bookdone";
  else if (!location.hash || location.hash === "#home") location.hash = "#who";
  route();

  // offline: precache the app and every clip (sw.js); not during headless tests unless &sw=1
  // quiet version label: text from js/version.js, the same constant that names the offline cache in sw.js
  if ($("appVersion")) $("appVersion").textContent = typeof CQ_VERSION === "string" ? CQ_VERSION : "";
  if ("serviceWorker" in navigator && /^https?:/.test(location.protocol) && (!Speech.test || /[?&]sw=1/.test(location.search))) {
    /* When a newer version has been installed and takes over (sw.js uses skipWaiting + clients.claim), the page that is
       already open still runs the OLD code. Reload once, but only on a calm screen (Who's playing, Home, Grown-ups),
       never in the middle of a quest, battle or story. The first install (no controller before) never reloads. */
    var hadController = !!navigator.serviceWorker.controller, reloadWanted = false;
    var calmReload = function () {
      var scr = document.body.getAttribute("data-screen");
      if (reloadWanted && (scr === "who" || scr === "home" || scr === "parent")) { reloadWanted = false; location.reload(); }
    };
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!hadController) { hadController = true; return; } // first install on this device
      reloadWanted = true; calmReload();
    });
    window.addEventListener("hashchange", function () { setTimeout(calmReload, 0); });
    navigator.serviceWorker.register("sw.js").then(function (reg) { try { reg.update(); } catch (e) {} }).catch(function () {});
  }
  if (seedM) RPG.seed(+seedM[1]); // tests: the same seed rolls the same hits and loot
  VoiceQuest.refresh(); // no network at all unless a grown-up typed a family code
  window.__k1 = { rpg: RPG, coop: Coop, PAUSE: PAUSE, get play() { return play; }, said: Speech.said, stats: Speech.stats, store: K1Store, screenBusy: isScreenBusy, TAP_MS: TAP_MS, vq: VoiceQuest, get pad() { return play && play.pad; } };
})();
