/* Crystal Quest 水晶勇者: two-player play on one iPad - Co-op Boss Quest and Friendly Battle - plus the Partner Hero panel and
   the Change Class flow. No network, no names (the second player is only ever "Partner Hero"), no timers, no harsh game over.
   - Partner Hero: Hero 1 pastes / types a CQ1 code (or opens #hero=CQ1-...), sees a confirm card, and adds it. The partner is a
     snapshot in localStorage "ff.partner.v1" (RPG.setPartner) and is NEVER written into Hero 1's own save.
   - Co-op Boss Quest: Hero 1 + Partner Hero on the left, a topic boss on the right, alternating turns (H1, P, H1, P, ...).
     Hero 1 answers a real K1/K2 question; the Partner answers a P3 question (js/p3_coop.js). 8 planned hits = the boss's HP, so
     8 right answers always win; after 8 turns the turns keep alternating until it falls. Every WRONG answer is a boss strike on
     the active hero and ALWAYS costs at least 1 HP - a Crystal Shield BLOCK only SOFTENS the hit, it no longer stops it, and
     there is no 1 HP floor in co-op (coopHit), so a hero's HP can reach 0. A hero at 0 HP sits out calmly ("Resting 💤" / 休息):
     they take no more turns and the partner takes EVERY remaining turn and can still finish the boss (the planned-hit boss HP
     always leaves the fight winnable by one hero, so it never gets stuck). If BOTH heroes reach 0 the fight ends calmly ("The
     heroes need a rest. Try again?") with nothing saved - no victory, no drop, and no XP removed for the misses. A victory still
     gives Hero 1 XP (+15 each right answer, +60 for the boss) and one drop plus the K2 star; the partner is untouched. A calm
     hint comes first, then the answer is revealed on the 2nd miss; K2 keeps the reduced boss damage (x0.55 / x0.3).
   - Friendly Battle (spar): Hero 1 vs the Partner Hero, level-matched by default. A right answer strikes the other hero
     (dmg = max(1, ATK - floor(DEF/2)); BLOCK can stop it, CRIT doubles it); a WRONG answer now costs the answering hero their
     OWN HP (at least 1) and can reach 0. The first hero to 0 HP (by a strike or by their own wrong answer) just gets
     "Good fight!" - no XP, no gear, nothing saved. The pure maths live in RPG.sparStats / RPG.sparHit.
   - Solo boss fights (js/app.js / js/rpg.js) are unchanged: solo keeps the Crystal Shield 1 HP floor (RPG.bossHit is shared,
     but the solo call site still applies Math.max(1, ...), so solo heroes never drop below 1 HP). */
var Coop = (function () {
  "use strict";
  var api = null, C = null;
  var rng = Math.random;
  function seed(n) { rng = n == null ? Math.random : P3.mulberry(n); }
  function testMode() { return typeof Speech !== "undefined" && Speech.test; }
  function esc(s) { return api && api.esc ? api.esc(s) : String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function say(lines) { if (typeof Speech !== "undefined" && lines) try { Speech.say(lines, null, { force: true }); } catch (e) {} }

  function init(deps) { api = deps || {}; buildOverlays(); }

  /* ---------- a small hero card (sprite, class, gender, level, 4 gear tiles, stats) ---------- */
  function heroCardHtml(h, who) {
    var s = RPG.stats(h), tiles = RPG.SLOTS.map(function (sl) {
      var it = RPG.equipped(h, sl);
      return '<span class="cq-tile">' + (it ? RPG.itemIcon(it, "sm") : '<span class="ff-item empty sm"><span>' + RPG.SLOT[sl].ico + '</span></span>') +
        '<small>' + esc(RPG.slotName(h.cls, sl)) + '</small></span>';
    }).join("");
    return '<div class="cq-herocard ff-win" data-cls="' + h.cls + '" data-gender="' + h.gender + '" data-level="' + h.level + '">' +
      '<div class="cq-hc-top"><span class="cq-hc-fig tier-' + RPG.tier(h) + '">' + RPG.heroImg(h, "cq-hc-img") + '</span>' +
        '<div class="cq-hc-info"><div class="cq-hc-name">' + esc(who || "Partner Hero") + '</div>' +
        '<div class="cq-hc-cls">' + esc(RPG.CLASSES[h.cls].name) + ' <span lang="zh-CN">' + esc(RPG.CLASSES[h.cls].zh) + '</span> · ' + (h.gender === "female" ? "♀" : "♂") + ' · Lv ' + h.level + '</div>' +
        '<div class="cq-hc-stats"><span>HP <b>' + s.hp + '</b></span><span>ATK <b>' + s.atk + '</b></span><span>DEF <b>' + s.def + '</b></span><span>CRIT <b>' + s.crit + '%</b></span></div></div></div>' +
      '<div class="cq-hc-gear">' + tiles + '</div></div>';
  }

  /* ---------- Partner Hero overlay (also shows Hero 1's own "My Hero Code") ---------- */
  var partnerOv = null, classOv = null;
  function buildOverlays() {
    if (!partnerOv) {
      partnerOv = document.createElement("div"); partnerOv.id = "partnerOv"; partnerOv.className = "overlay cq-ov"; partnerOv.hidden = true;
      partnerOv.innerHTML = '<div class="panel cq-panel" id="partnerPanel"></div>';
      document.body.appendChild(partnerOv);
    }
    if (!classOv) {
      classOv = document.createElement("div"); classOv.id = "classOv"; classOv.className = "overlay cq-ov"; classOv.hidden = true;
      classOv.innerHTML = '<div class="panel cq-panel" id="classPanel"></div>';
      document.body.appendChild(classOv);
    }
  }
  function closeOv(ov) { if (ov) ov.hidden = true; }
  function on(el, fn) { if (!el) return; if (api && api.tap) api.tap(el, fn); else el.addEventListener("click", fn); }

  function openPartner(code) {
    buildOverlays();
    drawPartner(code ? { tab: "check", code: code } : null);
    partnerOv.hidden = false;
  }
  function drawPartner(opts) {
    opts = opts || {};
    var h1 = RPG.get(null), myCode = RPG.encodeCode(h1), p = RPG.partner();
    var head = '<div class="cq-panel-head"><h2>Partner Hero <span lang="zh-CN">伙伴勇者</span></h2>' +
      '<button type="button" class="cq-x" id="cqClose" aria-label="Close">✕</button></div>';
    var mine = '<div class="cq-mycode"><span class="cq-mc-label">My Hero Code <span lang="zh-CN">我的勇者码</span></span>' +
      '<code id="myHeroCode">' + esc(myCode) + '</code><button type="button" class="cq-mini" id="cqCopy">Copy</button></div>';
    var body;
    if (p && !opts.tab) {
      body = '<p class="cq-note">Your Partner Hero is ready. Fight together or have a friendly spar.</p>' +
        heroCardHtml(p, "Partner Hero") +
        '<div class="cq-actions">' +
          '<button type="button" class="big go" id="cqCoop"><span class="ico">🤝</span><span>Co-op Boss Quest</span></button>' +
          '<button type="button" class="big book" id="cqSpar"><span class="ico">⚔️</span><span>Friendly Battle</span></button>' +
          '<button type="button" class="big plain" id="cqRemove"><span class="ico">🗑️</span><span>Remove Partner</span></button>' +
        '</div>' +
        '<details class="cq-replace"><summary>Add a different partner</summary>' + importHtml() + '</details>';
    } else {
      body = '<p class="cq-note">Paste or type a friend\'s Hero Code (it starts with <b>CQ1-</b>) to add them as your Partner Hero.</p>' + importHtml();
    }
    $("partnerPanel").innerHTML = head + mine + body + '<div id="cqConfirm" class="cq-confirm" hidden></div>';
    on($("cqClose"), function () { closeOv(partnerOv); });
    on($("cqCopy"), function () { try { navigator.clipboard.writeText(myCode); } catch (e) {} var b = $("cqCopy"); if (b) b.textContent = "Copied!"; });
    bindImport();
    if (p && !opts.tab) {
      on($("cqCoop"), function () { closeOv(partnerOv); location.hash = "#coop"; });
      on($("cqSpar"), function () { closeOv(partnerOv); location.hash = "#spar"; });
      on($("cqRemove"), function () { if (confirm("Remove your Partner Hero? Your own hero and gear stay.")) { RPG.clearPartner(); drawPartner(); refreshHome(); if (api.drawHero) api.drawHero(); } });
    }
    if (opts.tab === "check" && opts.code) { var inp = $("cqCodeInput"); if (inp) inp.value = opts.code; checkCode(opts.code); }
  }
  function importHtml() {
    return '<div class="cq-import"><input id="cqCodeInput" type="text" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" placeholder="CQ1-...">' +
      '<button type="button" class="cq-mini go" id="cqCheck">Check code</button></div><p class="cq-err" id="cqErr" aria-live="polite"></p>';
  }
  function bindImport() {
    var chk = $("cqCheck"); if (chk) chk.addEventListener("click", function () { var v = $("cqCodeInput") ? $("cqCodeInput").value : ""; checkCode(v); }); /* plain click: checking is repeatable, so no tap debounce (a quick retype-and-recheck must work) */
  }
  function checkCode(code) {
    var err = $("cqErr"), box = $("cqConfirm");
    var r = RPG.parseCode(code);
    if (!r.ok) {
      if (box) { box.hidden = true; box.innerHTML = ""; }
      if (err) err.textContent = "That code doesn’t look right - check the letters and try again.";
      return;
    }
    if (err) err.textContent = "";
    var hero = r.hero;
    box.hidden = false;
    box.innerHTML = '<p class="cq-note">Add this hero as your Partner Hero?</p>' + heroCardHtml(hero, "Partner Hero") +
      '<div class="cq-actions two"><button type="button" class="big go" id="cqAdd"><span class="ico">🤝</span><span>Add Partner Hero</span></button>' +
      '<button type="button" class="big plain" id="cqCancel"><span class="ico">✖️</span><span>Cancel</span></button></div>';
    on($("cqAdd"), function () { RPG.setPartner(hero); refreshHome(); if (api.drawHero) api.drawHero(); drawPartner(); });
    on($("cqCancel"), function () { box.hidden = true; box.innerHTML = ""; var inp = $("cqCodeInput"); if (inp) inp.value = ""; });
  }
  function refreshHome() { var b = $("coopBtn"); if (b) b.hidden = !RPG.partner(); }

  /* ---------- Change Class overlay (confirm, re-forges gear; level and XP stay) ---------- */
  function openClass() {
    buildOverlays(); drawClass(null); classOv.hidden = false;
  }
  function drawClass(pending) {
    var h = RPG.get(null);
    var btns = RPG.CLASS_IDS.map(function (c) {
      return '<button type="button" class="cq-classbtn' + (h.cls === c ? " on" : "") + (pending === c ? " pick" : "") + '" data-cls="' + c + '"' + (h.cls === c ? " disabled" : "") + '>' +
        '<span class="cq-cb-name">' + esc(RPG.CLASSES[c].name) + '</span><span class="cq-cb-zh" lang="zh-CN">' + esc(RPG.CLASSES[c].zh) + '</span></button>';
    }).join("");
    var confirm = pending ? '<div class="cq-classconfirm" id="classConfirm"><p>Change to <b>' + esc(RPG.CLASSES[pending].name) + '</b>? Your gear is re-forged for the new class. Level, XP, wins and gear rarity all stay.</p>' +
      '<div class="cq-actions two"><button type="button" class="big go" id="classYes"><span class="ico">✨</span><span>Yes, change class</span></button>' +
      '<button type="button" class="big plain" id="classNo"><span class="ico">✖️</span><span>Cancel</span></button></div></div>' : '';
    $("classPanel").innerHTML = '<div class="cq-panel-head"><h2>Change Class <span lang="zh-CN">转职</span></h2><button type="button" class="cq-x" id="classX" aria-label="Close">✕</button></div>' +
      '<p class="cq-note">Current: <b>' + esc(RPG.CLASSES[h.cls].name) + '</b>. Pick a new class to re-forge your gear.</p>' +
      '<div class="cq-classrow">' + btns + '</div>' + confirm;
    on($("classX"), function () { closeOv(classOv); });
    [].forEach.call($("classPanel").querySelectorAll(".cq-classbtn"), function (b) {
      if (b.disabled) return;
      on(b, function () { drawClass(b.getAttribute("data-cls")); });
    });
    if (pending) {
      on($("classYes"), function () { var hh = RPG.get(null); RPG.setClass(hh, pending); RPG.put(null, hh); closeOv(classOv); if (api.drawHero) api.drawHero(true); });
      on($("classNo"), function () { drawClass(null); });
    }
  }

  /* ---------- question pools ---------- */
  function trackOf() { try { return (typeof K1Store !== "undefined" && K1Store.settings().track) || "k2"; } catch (e) { return "k2"; } }
  function k1Pool(track) {
    var out = [], A = (typeof K1 !== "undefined" && K1.ACTS) || {};
    Object.keys(A).forEach(function (id) {
      var a = A[id]; if (!a || !Array.isArray(a.check)) return;
      if (track === "k1" && a.k2) return;   // K1 track: only the easy K1 questions
      if (track === "k2" && !a.k2) return;  // K2 track: only the harder K2 questions (no easy K1 mixing in)
      a.check.forEach(function (it) {
        // self-contained multiple-choice only: skip writing / voice items (kind) and counting items that need the on-screen gems (n / scene)
        if (it && Array.isArray(it.options) && it.options.length >= 2 && it.answer != null && typeof it.optionHtml === "function" && !it.kind && !it.n && !it.scene) out.push({ a: a, it: it });
      });
    });
    if (!out.length && track !== "both") return k1Pool("both"); // safety: never leave Hero 1 with no questions
    return out;
  }
  function nextK1() {
    if (!C.k1 || !C.k1.length) C.k1 = P3.shuffle(k1Pool(C.track), rng);
    for (var i = 0; i < C.k1.length; i++) { var q = C.k1[i]; var key = "k1:" + q.a.id + ":" + q.it.label + ":" + q.it.answer; if (!C.used[key]) { C.used[key] = 1; q._key = key; return q; } }
    C.used = {}; var r = C.k1[0]; return r; // pool exhausted (very long battle): allow reuse
  }
  function nextP3() {
    if (!C.p3 || !C.p3.length) C.p3 = P3.shuffle(P3.items, rng);
    for (var i = 0; i < C.p3.length; i++) { var it = C.p3[i]; if (!C.used["p3:" + it.id]) { C.used["p3:" + it.id] = 1; return it; } }
    C.used = {}; return C.p3[0];
  }

  /* ---------- a planned hero hit (boss max HP = the sum of the first 8, so 8 right answers always win) ---------- */
  function planHit(s) {
    var crit = rng() * 100 < s.crit, base = s.atk + Math.floor(rng() * Math.max(2, Math.round(s.atk * 0.25)));
    return { dmg: crit ? Math.round(base * 2) : base, crit: crit };
  }
  function bossStrikeDmg(s, boss, r) {
    r = r || rng;
    var blocked = r() * 100 < s.block;                 // the block roll stays first, so a seeded rng keeps its order
    var raw = (boss.atk || 8) + Math.floor(r() * 4);
    var hit = Math.max(1, raw - Math.floor(s.def / 2));
    if (blocked) hit = Math.max(1, Math.round(hit * 0.5)); // a Crystal Shield block now only SOFTENS the hit (half), it never stops it - still at least 1 HP
    return { dmg: hit, blocked: blocked };
  }
  // Co-op damage: a wrong answer always costs at least 1 HP and there is NO 1 HP floor, so a hero's HP can reach 0.
  // (Solo keeps its own Math.max(1, ...) floor in js/app.js - this helper is co-op only and is not used by solo.)
  function coopHit(hp, dmg) { return Math.max(0, hp - Math.max(1, dmg)); }

  /* ---------- Co-op Boss Quest ---------- */
  function startBoss() {
    var p = RPG.partner(); if (!p) { location.hash = "#hero"; return; }
    seed(seedFromUrl());
    var h1 = RPG.get(null), bid = RPG.BOSS_IDS[Math.floor(rng() * RPG.BOSS_IDS.length)], b = RPG.BOSSES[bid];
    var s1 = RPG.stats(h1), s2 = RPG.stats(p);
    C = { mode: "boss", track: trackOf(), h1: h1, h2: p, s1: s1, s2: s2, boss: { id: bid, name: b.name, zh: b.zh, atk: b.atk },
      turn: 0, used: {}, plan: [], rightH1: 0, miss: 0, reveal: false, over: false, result: "",
      hp1: s1.hp, hp1max: s1.hp, hp2: s2.hp, hp2max: s2.hp, last: "" };
    for (var i = 0; i < 8; i++) C.plan.push(planHit(i % 2 === 0 ? s1 : s2));
    C.bmax = C.plan.reduce(function (a, h) { return a + h.dmg; }, 0); C.bhp = C.bmax;
    api.show("coop", ["Home", "Co-op Boss Quest"], "#hero");
    nextTurn(true);
  }
  function heroHp(side) { return side === "h1" ? C.hp1 : C.hp2; }
  function otherSide(side) { return side === "h1" ? "h2" : "h1"; }
  function resting(side) { return C && C.mode === "boss" && heroHp(side) <= 0; } // a hero at 0 HP sits out the rest of a Co-op Boss Quest
  // Turn order (H1, P, H1, P, ...). If the natural hero for this turn is resting at 0 HP, the partner takes the turn instead -
  // the plan index stays = C.turn, so the planned-hit boss HP still empties and one hero alone can always finish the fight.
  function activeSide() {
    var nat = C.turn % 2 === 0 ? "h1" : "h2";
    if (!C || C.mode !== "boss") return nat;
    var oth = otherSide(nat);
    return resting(nat) && !resting(oth) ? oth : nat;
  }

  /* ---------- Friendly Battle (spar) ---------- */
  function startSpar() {
    var p = RPG.partner(); if (!p) { location.hash = "#hero"; return; }
    seed(seedFromUrl());
    var h1 = RPG.get(null);
    var match = C && C.mode === "spar" ? C.levelMatch : true; // keep the toggle across redraws
    C = { mode: "spar", track: trackOf(), h1: h1, h2: p, levelMatch: match !== false, turn: 0, used: {}, miss: 0, reveal: false, over: false, result: "", last: "" };
    applySparStats();
    api.show("coop", ["Home", "Friendly Battle"], "#hero");
    nextTurn(true);
  }
  function applySparStats() {
    var lvl = C.levelMatch ? Math.min(C.h1.level, C.h2.level) : null;
    C.s1 = RPG.sparStats(C.h1, lvl == null ? C.h1.level : lvl);
    C.s2 = RPG.sparStats(C.h2, lvl == null ? C.h2.level : lvl);
    C.hp1 = C.hp1max = C.s1.hp; C.hp2 = C.hp2max = C.s2.hp;
  }

  function seedFromUrl() { var m = /[?&]seed=(\d+)/.exec(location.search); return m ? +m[1] : null; }

  /* ---------- rendering ---------- */
  function fighterHtml(h, who, side, hp, hpmax, active, guard, rest) {
    return '<div class="cq-fighter cq-f-' + side + (active ? " active" : "") + (guard ? " guard" : "") + (rest ? " resting" : "") + '" data-side="' + side + '">' +
      '<div class="cq-fig tier-' + RPG.tier(h) + '">' + RPG.heroImg(h, "cq-figimg") + '<span class="cq-slash" aria-hidden="true"></span><span class="cq-impact" aria-hidden="true"></span><span class="cq-pop cq-pop-' + side + '" aria-hidden="true"></span>' +
        (rest ? '<span class="cq-rest">Resting 💤 <span lang="zh-CN">休息</span></span>' : '') + '</div>' +
      '<div class="cq-name">' + esc(who) + ' <small>Lv ' + h.level + '</small></div>' +
      '<div class="cq-hpline">' + RPG.bar(hp, hpmax, "hp cq-hp-" + side) + '<span class="cq-hpnum">HP <b class="cq-hp-' + side + '-n">' + hp + '</b>/' + hpmax + '</span></div></div>';
  }
  function bossHtml() {
    return '<div class="cq-fighter cq-f-boss' + (C.last === "boss" ? " active" : "") + '">' +
      '<div class="cq-fig cq-bossfig">' + RPG.bossImg(C.boss.id, "cq-bossimg") + '<span class="cq-slash" aria-hidden="true"></span><span class="cq-impact" aria-hidden="true"></span><span class="cq-pop cq-pop-boss" aria-hidden="true"></span></div>' +
      '<div class="cq-name">' + esc(C.boss.name) + ' <span lang="zh-CN">' + esc(C.boss.zh) + '</span></div>' +
      '<div class="cq-hpline">' + RPG.bar(C.bhp, C.bmax, "hp boss-hp cq-bhp") + '<span class="cq-hpnum">HP <b class="cq-bhp-n">' + C.bhp + '</b>/' + C.bmax + '</span></div></div>';
  }
  function arenaHtml() {
    var side = activeSide();
    if (C.mode === "boss") {
      return '<div class="cq-arena ff-arena cq-coop" id="cqArena" data-state="idle">' +
        '<div class="cq-leftcol">' +
          fighterHtml(C.h1, "Hero 1", "h1", C.hp1, C.hp1max, side === "h1", C.hp1 > 0 && C.hp1 <= 1, C.hp1 <= 0) +
          fighterHtml(C.h2, "Partner Hero", "h2", C.hp2, C.hp2max, side === "h2", C.hp2 > 0 && C.hp2 <= 1, C.hp2 <= 0) +
        '</div><span class="cq-vs">VS</span>' + bossHtml() +
        '<div class="cq-wintag" aria-hidden="true"><span>🏆 VICTORY!</span></div></div>';
    }
    return '<div class="cq-arena ff-arena cq-spar" id="cqArena" data-state="idle">' +
      fighterHtml(C.h1, "Hero 1", "h1", C.hp1, C.hp1max, side === "h1", false) +
      '<span class="cq-vs">VS</span>' +
      fighterHtml(C.h2, "Partner Hero", "h2", C.hp2, C.hp2max, side === "h2", false) +
      '<div class="cq-wintag" aria-hidden="true"><span>🤝 Good fight!</span></div></div>';
  }
  function bannerHtml() {
    var side = activeSide(), who = side === "h1" ? "Hero 1" : "Partner Hero";
    var tag = side === "h1" ? (C.track === "k2" ? "K2" : C.track === "k1" ? "K1" : "K1/K2") : "P3";
    var p2 = C.mode === "boss" && C.plan && C.turn >= C.plan.length ? ' <span class="cq-phase2">Boss phase 2!</span>' : '';
    return '<div class="cq-banner cq-banner-' + side + '" data-side="' + side + '"><b>' + esc(who) + '’s Turn</b> <span class="cq-tag">' + esc(tag) + '</span>' + p2 + '</div>';
  }
  function questionHtml() {
    var side = activeSide(), q = C.cur;
    if (side === "h1") {
      var it = q.it, a = q.a;
      return '<div class="cq-qcard"><p class="cq-ask">' + esc(it.ask) + '</p>' +
        '<div class="cq-opts' + (it.wide ? " wide" : "") + '">' + it.options.map(function (o) {
          return '<button type="button" class="cq-opt" data-opt="' + esc(o) + '">' + it.optionHtml(o) + '</button>'; }).join("") + '</div></div>';
    }
    return '<div class="cq-qcard"><p class="cq-ask cq-ask-p3">' + esc(q.q) + '</p>' +
      '<div class="cq-opts cq-opts-text">' + q.opts.map(function (o) {
        return '<button type="button" class="cq-opt" data-opt="' + esc(o) + '">' + esc(o) + '</button>'; }).join("") + '</div></div>';
  }
  function toolsHtml() {
    if (C.mode === "spar") return '<div class="cq-tools"><label class="cq-toggle"><input type="checkbox" id="cqLevelMatch"' + (C.levelMatch ? " checked" : "") + '> Level matching <small>(fair fight)</small></label></div>';
    return '<div class="cq-tools"><span class="cq-xpnote">Hero 1 earns XP and loot · Partner Hero is just visiting</span></div>';
  }
  function render() {
    var w = $("coopWrap"); if (!w) return;
    w.innerHTML = arenaHtml() + bannerHtml() + questionHtml() + toolsHtml();
    [].forEach.call(w.querySelectorAll(".cq-opt"), function (b) { on(b, function () { answer(b.getAttribute("data-opt"), b); }); });
    if (C.mode === "spar") { var lm = $("cqLevelMatch"); if (lm) lm.addEventListener("change", function () { C.levelMatch = lm.checked; applySparStats(); C.turn = 0; C.miss = 0; C.reveal = false; C.over = false; nextTurn(true); }); }
    if (testMode() && C.showAtkFrame) { applyAtkFrame(); C.showAtkFrame = false; } // keep one static slash/impact frame for screenshots after the re-render
  }
  function currentAnswer() { var side = activeSide(); return side === "h1" ? C.cur.it.answer : C.cur.a; }
  function currentHint() { var side = activeSide(); return side === "h1" ? C.cur.it.hint : [[C.cur.hint, "en"]]; }
  function currentPrompt() { var side = activeSide(); return side === "h1" ? C.cur.it.prompt : [[C.cur.q, "en"]]; }

  function nextTurn(first) {
    C.miss = 0; C.reveal = false; C.busy = false;
    var side = activeSide();
    C.cur = side === "h1" ? nextK1() : nextP3();
    render();
    say(currentPrompt());
  }

  function markReveal() {
    C.reveal = true;
    var ans = currentAnswer();
    [].forEach.call($("coopWrap").querySelectorAll(".cq-opt"), function (b) {
      if (b.getAttribute("data-opt") === ans) b.classList.add("reveal");
      else { b.classList.add("dim"); b.disabled = true; }
    });
  }
  function popFx(sel, text, cls) { var el = $("coopWrap") && $("coopWrap").querySelector(sel); if (!el) return; el.textContent = text; el.className = "cq-pop " + sel.replace(".", "").split(" ")[0] + (cls ? " " + cls : ""); el.classList.remove("go"); void el.offsetWidth; el.classList.add("go"); }
  function setBar(cls, v, max) { var w = $("coopWrap"); if (!w) return; var i = w.querySelector("." + cls + " i"); if (i) i.style.width = (max > 0 ? Math.max(0, Math.min(100, Math.round(v / max * 100))) : 0) + "%"; var n = w.querySelector("." + cls + "-n"); if (n) n.textContent = v; }

  /* ---------- fight animation (lunge, slash, impact) + the legendary weapon flourish ----------
     In test mode advance() -> nextTurn() -> render() wipes #coopWrap at once, so the arena classes are gone before a test can see
     them. We therefore also stamp the last attack on persistent elements (document.body and #coop) with data-cq-attack ("h1>boss"),
     data-cq-kind ("hit"/"boss-hit"/"miss") and data-cq-legendary ("1"/"0") - those survive the re-render and are what tests check. */
  function replay(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function fighterEl(sideSel) { var w = $("coopWrap"); return w ? w.querySelector(".cq-f-" + sideSel) : null; }
  function legendaryWeapon(h) { var w = h && RPG.equipped(h, "weapon"); return !!(w && w.rarity === "legendary"); }
  function stamp(attack, kind, leg) {
    [document.body, $("coop")].forEach(function (el) {
      if (!el) return;
      el.setAttribute("data-cq-attack", attack); el.setAttribute("data-cq-kind", kind); el.setAttribute("data-cq-legendary", leg ? "1" : "0");
    });
  }
  function clearAttackClasses() { // v19: drop the previous attack's classes, so a hero who was just hit by the boss can still lunge on the next answer
    var w = $("coopWrap"); if (!w) return;
    [".cq-lunge", ".cq-hit", ".cq-strike"].forEach(function (sel) { [].forEach.call(w.querySelectorAll(sel), function (el) { el.classList.remove(sel.slice(1)); }); });
    [".cq-slash", ".cq-impact", ".cq-bolt"].forEach(function (sel) { [].forEach.call(w.querySelectorAll(sel), function (el) { el.classList.remove("go"); }); });
    var a = $("cqArena"); if (a) { a.classList.remove("cq-legendary", "legendary", "cq-atk-low", "cq-atk-high"); }
  }
  function animateAttack(from, to, leg) { // from/to are "h1" | "h2" | "boss"; leg = legendary flourish
    clearAttackClasses();
    var a = $("cqArena");
    // the boss aims at the hero it strikes: the lower stacked hero (h2) or the upper one (h1)
    if (a && from === "boss" && C && C.mode === "boss") a.classList.add(to === "h2" ? "cq-atk-low" : "cq-atk-high");
    if (a && C && C.mode === "spar" && from !== "boss") { var fe = fighterEl(from); if (fe) fe.classList.add("cq-strike"); }
    if (a) { a.classList.toggle("cq-legendary", !!leg); a.classList.toggle("legendary", !!leg); a.setAttribute("data-cq-attack", from + ">" + to); }
    var fa = fighterEl(from); if (fa) replay(fa, "cq-lunge");
    var fd = fighterEl(to);
    if (fd) {
      replay(fd, "cq-hit");
      var fig = fd.querySelector(".cq-fig");
      if (fig) { if (from !== "boss") replay(fig.querySelector(".cq-slash"), "go"); replay(fig.querySelector(".cq-impact"), "go"); } // a slash belongs to a hero's strike; a boss hit is just the impact + a shake
    }
  }
  function attackFx(from, to, kind, leg) { C.lastAtk = { from: from, to: to, kind: kind, leg: !!leg }; stamp(from + ">" + to, kind, leg); animateAttack(from, to, leg); if (testMode()) C.showAtkFrame = true; }
  function missFx(side) { // Friendly Battle wrong answer: the answering hero loses their own HP; v19 shows a clear hit reaction on that hero (nothing lands on the other hero)
    C.lastAtk = { from: side, to: "none", kind: "miss", leg: false }; stamp(side + ">none", "miss", false);
    clearAttackClasses();
    var f = fighterEl(side); if (f) { replay(f, "cq-hit"); var fig = f.querySelector(".cq-fig"); if (fig) replay(fig.querySelector(".cq-impact"), "go"); }
  }
  var ATK_MS = 1000; // v19: an attack plays for about 1 s; answer taps are locked meanwhile
  function lockForAttack() { // lock the answer buttons while the attack plays, then unlock (never stays locked)
    if (testMode() || !C) return;
    var cc = C; cc.busy = true;
    setTimeout(function () { if (C === cc && !cc.over) cc.busy = false; }, ATK_MS);
  }
  function applyAtkFrame() { // test mode only: put a static slash/impact frame on the freshly rendered arena so screenshots still show the hit
    var la = C && C.lastAtk; if (!la || la.kind === "miss") return;
    var a = $("cqArena"); if (a) { a.classList.toggle("cq-legendary", la.leg); a.classList.toggle("legendary", la.leg); a.setAttribute("data-cq-attack", la.from + ">" + la.to); }
    var fd = fighterEl(la.to); if (!fd) return;
    var fig = fd.querySelector(".cq-fig"); if (!fig) return;
    var sl = fig.querySelector(".cq-slash"), im = fig.querySelector(".cq-impact");
    if (sl && la.from !== "boss") sl.classList.add("go"); if (im) im.classList.add("go");
  }

  function advance() { C.turn++; var fn = function () { if (!C.over) nextTurn(); }; if (testMode()) fn(); else setTimeout(fn, ATK_MS); } // v19: let the ~1 s attack finish before the next turn redraws the arena

  function answer(opt, btn) {
    if (!C || C.over || C.busy) return;
    var side = activeSide(), correct = opt === currentAnswer();
    if (C.reveal && !correct) return;
    if (correct) { C.busy = true; if (btn) btn.classList.add("yes"); strike(side); return; }
    // wrong answer
    C.miss++;
    if (btn) { btn.classList.add("dim"); btn.disabled = true; }
    if (C.mode === "boss") {
      var down = bossWrong(side); // the boss strikes the active hero for at least 1 HP (no 1 HP floor); true if that hero just reached 0
      if (down) {
        C.busy = true;
        if (resting(otherSide(side))) { bossRest(); return; }  // both heroes are now resting -> a calm end, nothing saved
        markResting(side);                                     // this hero sits out; the partner finishes the fight
        say([["Time for a rest. Your partner fights on!", "en"]]);
        advance();                                             // next turn: activeSide() skips the resting hero, so the partner gets it
        return;
      }
    } else {
      var downS = sparWrong(side); // Friendly Battle: a wrong answer costs the answering hero their OWN HP (at least 1), no strike on the other hero
      if (downS) { C.busy = true; sparOver(); return; }
    }
    say(currentHint());
    if (C.miss >= 2) markReveal();
    lockForAttack(); // v19: taps stay locked while the boss's (or the miss) attack plays
  }

  function strike(side) {
    if (C.mode === "boss") {
      // every turn ends on a correct answer that lands its planned hit; the first 8 hits sum to the boss's HP, so 8 right
      // answers always empty it. Should a very long battle run past the plan, extra hits are generated so it always falls.
      var hit = C.plan[C.turn] || planHit(side === "h1" ? C.s1 : C.s2);
      C.last = "boss";
      // K2 boss rule for Hero 1 (the Partner Hero's P3 turns always land a full hit, so co-op stays winnable and no-fail)
      var dmg = hit.dmg, crit = hit.crit;
      if (C.track === "k2" && side === "h1") { var mult = C.reveal ? 0.3 : C.miss ? 0.55 : 1; dmg = Math.max(1, Math.round(hit.dmg * mult)); if (C.reveal || C.miss) crit = false; }
      attackFx(side, "boss", "hit", legendaryWeapon(side === "h1" ? C.h1 : C.h2)); // the active hero lunges, a slash crosses, the boss takes the hit
      C.bhp = Math.max(0, C.bhp - dmg);
      setBar("cq-bhp", C.bhp, C.bmax);
      popFx(".cq-pop-boss", crit ? "⚡ CRIT -" + dmg + "!" : "-" + dmg + "!", crit ? "crit" : "");
      if (side === "h1") C.rightH1++;
      if (C.bhp <= 0) { bossVictory(); return; }
      advance();
    } else {
      var att = side === "h1" ? C.s1 : C.s2, defSide = side === "h1" ? "h2" : "h1", def = side === "h1" ? C.s2 : C.s1;
      var r = RPG.sparHit(att, def, rng);
      attackFx(side, defSide, "hit", legendaryWeapon(side === "h1" ? C.h1 : C.h2)); // the attacking hero lunges at the other hero, slash/impact on the defender
      if (defSide === "h2") C.hp2 = Math.max(0, C.hp2 - r.dmg); else C.hp1 = Math.max(0, C.hp1 - r.dmg);
      setBar("cq-hp-h2", C.hp2, C.hp2max); setBar("cq-hp-h1", C.hp1, C.hp1max);
      popFx(".cq-pop-" + defSide, r.blocked ? "BLOCK!" : (r.crit ? "⚡ CRIT -" + r.dmg + "!" : "-" + r.dmg), r.blocked ? "block" : r.crit ? "crit" : "");
      if (C.hp1 <= 0 || C.hp2 <= 0) { sparOver(); return; }
      advance();
    }
  }
  function bossWrong(side) { // returns true if this hero has just dropped to 0 HP (and so sits out the rest of the fight)
    var s = side === "h1" ? C.s1 : C.s2, r = bossStrikeDmg(s, C.boss);
    C.last = side;
    attackFx("boss", side, "boss-hit", false); // the boss lunges at the hero who missed; that hero shows a small hit reaction (never legendary)
    if (side === "h1") C.hp1 = coopHit(C.hp1, r.dmg); else C.hp2 = coopHit(C.hp2, r.dmg); // no 1 HP floor in co-op: always costs >=1 HP, HP can reach 0
    var hp = side === "h1" ? C.hp1 : C.hp2;
    setBar("cq-hp-" + side, hp, side === "h1" ? C.hp1max : C.hp2max);
    popFx(".cq-pop-" + side, (r.blocked ? "🛡️ -" : "-") + r.dmg, r.blocked ? "block" : "shieldhold"); // a Crystal Shield block only softens the hit now; it still costs HP
    var w = $("coopWrap"), f = w && w.querySelector(".cq-f-" + side); if (f && hp > 0 && hp <= 1) f.classList.add("guard");
    return hp <= 0;
  }
  function markResting(side) { // dim the fallen hero's card and show a calm "Resting 💤" tag right away (the next render redraws it too)
    var w = $("coopWrap"), f = w && w.querySelector(".cq-f-" + side);
    if (!f) return;
    f.classList.add("resting"); f.classList.remove("active", "guard");
    var fig = f.querySelector(".cq-fig");
    if (fig && !fig.querySelector(".cq-rest")) { var t = document.createElement("span"); t.className = "cq-rest"; t.innerHTML = 'Resting 💤 <span lang="zh-CN">休息</span>'; fig.appendChild(t); }
  }
  function sparWrong(side) { // Friendly Battle: a wrong answer costs the answering hero a little of their OWN HP (at least 1); HP can reach 0
    var mx = side === "h1" ? C.hp1max : C.hp2max, dmg = Math.max(1, Math.round(mx * 0.12));
    if (side === "h1") C.hp1 = Math.max(0, C.hp1 - dmg); else C.hp2 = Math.max(0, C.hp2 - dmg);
    var hp = side === "h1" ? C.hp1 : C.hp2;
    C.last = side;
    missFx(side); // still a calm miss on the arena marks: nothing lands on the other hero
    setBar("cq-hp-" + side, hp, mx);
    popFx(".cq-pop-" + side, "-" + dmg, "shieldhold");
    return hp <= 0;
  }

  function bossVictory() {
    C.over = true; C.result = "victory";
    var a = $("cqArena"); if (a) a.setAttribute("data-state", "victory");
    var gain = C.rightH1 * RPG.XP_RIGHT + RPG.XP_BOSS, g = RPG.gainXp(null, gain);
    if (C.track === "k2" && typeof K1Store !== "undefined") try { K1Store.addReward(1, 10); } catch (e) {} // a calm star for the K2 co-op win
    var d = RPG.drop(null, { repeat: true, track: C.track === "k2" ? "k2" : "k1" }), h = g.hero, need = RPG.xpNeed(h.level); // co-op drops follow the track of the fight
    var w = $("coopWrap");
    w.innerHTML = '<div class="cq-victory" id="coopVictory">' +
      '<div class="cq-v-head"><span class="cq-v-title">🏆 VICTORY!</span><span class="cq-v-boss">' + esc(C.boss.name) + ' Defeated! <span lang="zh-CN">' + esc(C.boss.zh) + '</span></span></div>' +
      '<div class="ff-xprow ff-win" data-level="' + h.level + '"><span class="xr-gain">+' + gain + ' XP</span><span class="xr-lv">Lv ' + h.level + '</span>' + RPG.bar(h.xp, need, "xp") + '<span class="xr-num">' + h.xp + ' / ' + need + '</span>' + (g.ups.length ? '<span class="ff-levelup">LEVEL UP! ⬆ Lv ' + h.level + '</span>' : '') + '</div>' +
      '<p class="cq-note">' + (C.track === "k2" ? '<span class="v-star" id="cqStar">⭐ Star earned!</span> ' : '') + 'The boss dropped new gear for Hero 1! Your Partner Hero fought well and leaves unchanged.</p>' +
      '<div class="cq-loot ff-win r-' + d.item.rarity + '" id="coopLoot" data-rarity="' + d.item.rarity + '"><div class="cq-loot-ico">' + RPG.itemIcon(d.item, "lg") + '</div>' +
        '<div class="cq-loot-info">' + RPG.rarityBadge(d.item.rarity) + '<div class="cq-loot-name">' + esc(RPG.itemName(d.item)) + ' <span lang="zh-CN">' + esc(RPG.itemZh(d.item)) + '</span></div>' +
        '<div class="cq-loot-stats">' + esc(RPG.statLine(d.item)) + '</div><div class="cq-loot-cmp">' + RPG.diffHtml(d.cmp) + '</div></div></div>' +
      '<div class="cq-actions two"><button type="button" class="big go" id="coopEquip"><span class="ico">⚔️</span><span>Equip Now</span></button>' +
      '<button type="button" class="big plain" id="coopKeep"><span class="ico">🎒</span><span>Keep in Bag</span></button></div></div>';
    C.loot = d.item;
    on($("coopEquip"), function () { RPG.equip(null, C.loot.id); leave(); });
    on($("coopKeep"), function () { leave(); });
    say([["Victory! The boss dropped new gear for Hero 1.", "en"]]);
  }
  function sparOver() {
    C.over = true; C.result = "goodfight";
    var a = $("cqArena"); if (a) a.setAttribute("data-state", "goodfight");
    var w1 = C.hp1 > 0, both = w1 && C.hp2 > 0;
    var w = $("coopWrap");
    w.innerHTML = '<div class="cq-goodfight" id="coopGoodFight"><div class="cq-gf-row">' +
      '<span class="cq-gf-fig tier-' + RPG.tier(C.h1) + '">' + RPG.heroImg(C.h1, "cq-gf-img") + '<small>Hero 1</small></span>' +
      '<span class="cq-gf-vs">🤝</span>' +
      '<span class="cq-gf-fig tier-' + RPG.tier(C.h2) + '">' + RPG.heroImg(C.h2, "cq-gf-img") + '<small>Partner Hero</small></span></div>' +
      '<p class="cq-gf-title">Good fight! <span lang="zh-CN">打得好！</span></p>' +
      '<p class="cq-note">A friendly spar - no XP, no gear changes, nothing saved. Play again?</p>' +
      '<div class="cq-actions two"><button type="button" class="big go" id="coopAgain"><span class="ico">🔁</span><span>Rematch</span></button>' +
      '<button type="button" class="big plain" id="coopDone"><span class="ico">🛡️</span><span>Back to Hero &amp; Gear</span></button></div></div>';
    on($("coopAgain"), function () { startSpar(); });
    on($("coopDone"), function () { leave(); });
    say([["Good fight!", "en"]]);
  }
  function bossRest() { // BOTH heroes reached 0 HP: a calm end, nothing saved (no victory, no drop, no XP removed), just Try again / Home
    C.over = true; C.result = "rest";
    var a = $("cqArena"); if (a) a.setAttribute("data-state", "rest");
    var w = $("coopWrap");
    w.innerHTML = '<div class="cq-goodfight cq-restend" id="coopRest"><div class="cq-gf-row">' +
      '<span class="cq-gf-fig cq-rest-fig tier-' + RPG.tier(C.h1) + '">' + RPG.heroImg(C.h1, "cq-gf-img") + '<small>Hero 1 💤</small></span>' +
      '<span class="cq-gf-vs">💤</span>' +
      '<span class="cq-gf-fig cq-rest-fig tier-' + RPG.tier(C.h2) + '">' + RPG.heroImg(C.h2, "cq-gf-img") + '<small>Partner Hero 💤</small></span></div>' +
      '<p class="cq-gf-title">The heroes need a rest. <span lang="zh-CN">勇者们需要休息。</span></p>' +
      '<p class="cq-note">Nothing was lost - your hero, gear and XP are all safe. Try again?</p>' +
      '<div class="cq-actions two"><button type="button" class="big go" id="coopRetry"><span class="ico">🔁</span><span>Try again <span lang="zh-CN">再试一次</span></span></button>' +
      '<button type="button" class="big plain" id="coopHome"><span class="ico">🏠</span><span>Home <span lang="zh-CN">主页</span></span></button></div></div>';
    on($("coopRetry"), function () { startBoss(); });
    on($("coopHome"), function () { C = null; location.hash = "#home"; });
    say([["The heroes need a rest. Try again?", "en"]]);
  }
  function leave() { C = null; location.hash = "#hero"; }
  function end() { C = null; }

  return {
    init: init, openPartner: openPartner, openClass: openClass, refreshHome: refreshHome,
    startBoss: startBoss, startSpar: startSpar, end: end,
    coopHit: coopHit, bossStrikeDmg: bossStrikeDmg, resting: resting,
    state: function () { return C; }, active: activeSide, answer: function () { return C ? currentAnswer() : null; },
    // test hooks (no effect on normal play): submit an answer for the active hero, or set a hero's HP to drive the sit-out / 0 HP paths
    _answer: function (opt) { answer(opt, null); },
    _right: function () { if (C) answer(currentAnswer(), null); },
    _wrong: function () { if (!C) return; var side = activeSide(), ans = currentAnswer(), opts = side === "h1" ? C.cur.it.options : C.cur.opts; for (var i = 0; i < opts.length; i++) if (opts[i] !== ans) { answer(opts[i], null); return; } },
    _setHp: function (hp1, hp2) { if (!C) return; if (hp1 != null) C.hp1 = hp1; if (hp2 != null) C.hp2 = hp2; }
  };
})();
if (typeof module === "object" && module.exports) module.exports = Coop;
