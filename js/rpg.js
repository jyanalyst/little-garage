/* Crystal Quest 水晶勇者: the Final Fantasy-style RPG layer (no network, no names, no photos).
   - Hero: one class for now (Warrior; CLASSES is the place to add Mage, Ranger, ...), Male or Female art, Level + XP,
     base Max HP / ATK / DEF that grow on every level up, and 4 gear slots (Weapon, Armour, Shield, Relic).
   - Gear comes in 3 rarities with real power: Rare (blue) < Epic (purple) < Legendary (gold). The hero's portrait and battle
     sprite show the best tier of the equipped Weapon / Armour.
   - Every topic has a painted boss (img/ff/boss-*.webp). The 6-question check is a side-view battle: a right answer is the
     Warrior's attack (6 hits always empty the boss's HP; CRIT hits deal flashy bonus damage), a wrong answer is the boss's
     attack (less damage with more DEF, Shield BLOCK can stop it) but the Crystal Shield keeps the hero at 1 HP or more.
   - A defeated boss drops one item, rolled Rare / Epic / Legendary (repeat clears, conquered topics and Luck raise the odds).
   Saved on this iPad only: localStorage "ff.hero.v1" = {v: 1, heroes: {<playerId>: hero}}. */
var RPG = (function () {
  "use strict";
  var KEY = "ff.hero.v1", IMG = "img/ff/";
  var RARITIES = ["rare", "epic", "legendary"];
  var RARITY = {
    rare: { name: "Rare", zh: "稀有", color: "#3b82f6", rank: 1 },
    epic: { name: "Epic", zh: "史诗", color: "#a855f7", rank: 2 },
    legendary: { name: "Legendary", zh: "传说", color: "#f59e0b", rank: 3 }
  };
  var CLASSES = { warrior: { name: "Warrior", zh: "战士", base: { hp: 40, atk: 8, def: 3, crit: 5, block: 0, luck: 0 }, grow: { hp: 6, atk: 2, def: 1 } } };
  var GENDERS = { male: { name: "Male", zh: "男" }, female: { name: "Female", zh: "女" } };
  var SLOTS = ["weapon", "armour", "shield", "relic"];
  var SLOT = {
    weapon: { name: "Weapon", zh: "武器", icon: "wpn", ico: "⚔️" },
    armour: { name: "Armour", zh: "铠甲", icon: "arm", ico: "🛡️" },
    shield: { name: "Shield", zh: "盾牌", icon: "shd", ico: "🔰" },
    relic: { name: "Relic", zh: "护符", icon: "rel", ico: "💠" }
  };
  var STATS = ["atk", "def", "hp", "crit", "block", "luck"];
  var STAT = { atk: "ATK", def: "DEF", hp: "HP", crit: "CRIT", block: "BLOCK", luck: "LUCK" }, PCT = { crit: 1, block: 1, luck: 1 };
  var CAP = { crit: 60, block: 50, luck: 60 };
  /* stat ranges per slot and rarity: [min, max] (a starter item takes the min) */
  var GEAR = {
    weapon: {
      rare: { name: "Iron Broadsword", zh: "铁剑", st: { atk: [4, 6], crit: [2, 3] } },
      epic: { name: "Amethyst Rune Blade", zh: "紫晶符文剑", st: { atk: [10, 13], crit: [6, 8] } },
      legendary: { name: "Celestial Excalibur", zh: "天星圣剑", st: { atk: [20, 24], crit: [14, 18], hp: [10, 12] } }
    },
    armour: {
      rare: { name: "Steel Breastplate", zh: "钢铁胸甲", st: { def: [3, 4], hp: [8, 10] } },
      epic: { name: "Violet Knight Plate", zh: "紫银骑士铠", st: { def: [7, 9], hp: [18, 22], crit: [2, 3] } },
      legendary: { name: "Dragon-Crystal Paladin Armour", zh: "龙晶圣骑士铠", st: { def: [13, 16], hp: [36, 42], crit: [4, 5] } }
    },
    shield: {
      rare: { name: "Iron Round Shield", zh: "铁圆盾", st: { def: [2, 3], block: [5, 7] } },
      epic: { name: "Rune Kite Shield", zh: "符文骑士盾", st: { def: [5, 6], block: [10, 12], hp: [6, 8] } },
      legendary: { name: "Golden Aegis", zh: "黄金神盾", st: { def: [9, 11], block: [18, 22], hp: [14, 16] } }
    },
    relic: {
      rare: { name: "Blue Glass Charm", zh: "蓝晶护符", st: { crit: [3, 4], luck: [4, 6] } },
      epic: { name: "Starlight Amulet", zh: "星光护身符", st: { crit: [7, 9], luck: [10, 12] } },
      legendary: { name: "Phoenix Relic", zh: "凤凰圣物", st: { crit: [12, 15], luck: [20, 25], atk: [4, 5] } }
    }
  };
  var XP_RIGHT = 15, XP_BOSS = 60, BAG_MAX = 40;
  function xpNeed(lv) { return 100 + (lv - 1) * 50; }

  /* ---------- random numbers (tests can seed them) ---------- */
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var rand = Math.random, forced = null;
  function seed(n) { rand = n == null ? Math.random : mulberry(+n); }
  function between(r) { return r[0] + Math.floor(rand() * (r[1] - r[0] + 1)); }

  /* ---------- storage ---------- */
  function readAll() { try { var v = JSON.parse(localStorage.getItem(KEY) || "null"); if (v && v.heroes && typeof v.heroes === "object") return v; } catch (e) {} return { v: 1, heroes: {} }; }
  function writeAll(all) { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {} }
  function pidOf(pid) { return pid || (typeof K1Store !== "undefined" && K1Store.current()) || "guest"; }
  function make(h, slot, rarity, starter) {
    var g = GEAR[slot][rarity], st = {};
    Object.keys(g.st).forEach(function (k) { st[k] = starter ? g.st[k][0] : between(g.st[k]); });
    h.seq = (h.seq || 0) + 1;
    return { id: "g" + h.seq, slot: slot, rarity: rarity, st: st };
  }
  function fresh(gender) {
    var h = { v: 1, cls: "warrior", gender: gender === "female" ? "female" : "male", level: 1, xp: 0, totalXp: 0, wins: 0, seq: 0,
      drops: { rare: 0, epic: 0, legendary: 0 }, bag: [], eq: { weapon: null, armour: null, shield: null, relic: null } };
    var w = make(h, "weapon", "rare", true), a = make(h, "armour", "rare", true); // starter kit: a modest Rare sword and breastplate
    h.bag.push(w, a); h.eq.weapon = w.id; h.eq.armour = a.id;
    return h;
  }
  function sane(h) { // tolerate older or hand-edited saves: never crash on a missing field
    if (!h || typeof h !== "object") return fresh("male");
    if (!CLASSES[h.cls]) h.cls = "warrior";
    if (!GENDERS[h.gender]) h.gender = "male";
    h.level = Math.max(1, Math.floor(+h.level || 1)); h.xp = Math.max(0, Math.floor(+h.xp || 0)); h.totalXp = Math.max(0, +h.totalXp || 0); h.wins = Math.max(0, +h.wins || 0);
    h.drops = h.drops && typeof h.drops === "object" ? h.drops : {}; RARITIES.forEach(function (r) { h.drops[r] = +h.drops[r] || 0; });
    h.bag = Array.isArray(h.bag) ? h.bag.filter(function (it) { return it && GEAR[it.slot] && RARITY[it.rarity] && it.st; }) : [];
    h.eq = h.eq && typeof h.eq === "object" ? h.eq : {};
    SLOTS.forEach(function (s) { if (!h.bag.some(function (it) { return it.id === h.eq[s] && it.slot === s; })) h.eq[s] = null; });
    h.seq = Math.max(+h.seq || 0, h.bag.reduce(function (m, it) { var n = +String(it.id).slice(1); return n > m ? n : m; }, 0));
    return h;
  }
  function exists(pid) { return !!readAll().heroes[pidOf(pid)]; }
  function get(pid) { var all = readAll(), id = pidOf(pid), h = all.heroes[id]; if (!h) { h = fresh("male"); all.heroes[id] = h; writeAll(all); } return sane(h); }
  function put(pid, h) { var all = readAll(); all.heroes[pidOf(pid)] = h; writeAll(all); return h; }
  function create(pid, gender) { return put(pid, fresh(gender)); }
  function remove(pid) { var all = readAll(); delete all.heroes[pidOf(pid)]; writeAll(all); }
  function setGender(pid, g) { var h = get(pid); if (GENDERS[g]) { h.gender = g; put(pid, h); } return h; } // level, XP, stats and bag stay as they are

  /* ---------- stats ---------- */
  function item(h, id) { for (var i = 0; i < h.bag.length; i++) if (h.bag[i].id === id) return h.bag[i]; return null; }
  function equipped(h, slot) { return h.eq[slot] ? item(h, h.eq[slot]) : null; }
  function baseStats(h) { var c = CLASSES[h.cls] || CLASSES.warrior, L = h.level - 1; return { hp: c.base.hp + c.grow.hp * L, atk: c.base.atk + c.grow.atk * L, def: c.base.def + c.grow.def * L, crit: c.base.crit, block: c.base.block, luck: c.base.luck }; }
  function stats(h) {
    var s = baseStats(h);
    SLOTS.forEach(function (sl) { var it = equipped(h, sl); if (it) Object.keys(it.st).forEach(function (k) { s[k] = (s[k] || 0) + it.st[k]; }); });
    Object.keys(CAP).forEach(function (k) { s[k] = Math.min(s[k], CAP[k]); });
    return s;
  }
  function tier(h) { // the look: the best of the equipped weapon and armour
    var r = 1; ["weapon", "armour"].forEach(function (s) { var it = equipped(h, s); if (it && RARITY[it.rarity].rank > r) r = RARITY[it.rarity].rank; });
    return RARITIES[r - 1];
  }
  function score(it) { if (!it) return 0; var s = it.st; return (s.atk || 0) * 3 + (s.def || 0) * 3 + (s.hp || 0) + (s.crit || 0) * 2 + (s.block || 0) * 1.5 + (s.luck || 0); }
  function compare(h, it) { // what equipping it would change, main stats first: [{k, d}]
    var cur = equipped(h, it.slot), out = [];
    STATS.forEach(function (k) { var d = (it.st[k] || 0) - (cur ? cur.st[k] || 0 : 0); if (d) out.push({ k: k, d: d }); });
    return { cur: cur, diffs: out, upgrade: !cur || score(it) > score(cur), same: cur && cur.id === it.id };
  }
  function equip(pid, id) {
    var h = get(pid), it = item(h, id); if (!it) return null;
    var before = stats(h), t0 = tier(h); h.eq[it.slot] = it.id; put(pid, h);
    return { hero: h, before: before, after: stats(h), tierBefore: t0, tierAfter: tier(h) };
  }
  function gainXp(pid, n) {
    var h = get(pid), ups = [], from = { level: h.level, xp: h.xp, need: xpNeed(h.level) };
    h.xp += n; h.totalXp += n;
    while (h.xp >= xpNeed(h.level)) { h.xp -= xpNeed(h.level); h.level++; ups.push(h.level); }
    put(pid, h);
    return { gained: n, ups: ups, from: from, level: h.level, xp: h.xp, need: xpNeed(h.level), hero: h };
  }

  /* ---------- the loot roll ---------- */
  function odds(h, ctx) { // percent chances {legendary, epic} for this win (h.wins already counts it)
    ctx = ctx || {}; var luck = stats(h).luck, e = 20, l = 0;
    if (ctx.repeat || h.wins >= 3) { e = 45; l = 5; }
    if (ctx.conquered || h.wins >= 8) { e = 50; l = 15; }
    return { epic: Math.min(80, e + luck * 0.5), legendary: Math.min(60, l + luck * 0.3) };
  }
  function rollRarity(h, ctx) {
    if (forced && forced.rarity) return forced.rarity;
    if (h.wins >= 10 && !h.drops.legendary) return "legendary"; // pity: a Legendary by the 10th boss at the latest
    if (h.wins >= 3 && !h.drops.epic && !h.drops.legendary) return "epic"; // and an Epic by the 3rd
    var o = odds(h, ctx), r = rand() * 100;
    return r < o.legendary ? "legendary" : r < o.legendary + o.epic ? "epic" : "rare";
  }
  function rollSlot(h, rarity) { // favour slots where this drop is an upgrade, so gear feels meaningful
    if (forced && forced.slot) return forced.slot;
    var w = SLOTS.map(function (s) { var cur = equipped(h, s); if (!cur) return 3; var d = RARITY[rarity].rank - RARITY[cur.rarity].rank; return d > 0 ? 2.5 : d === 0 ? 1 : 0.4; });
    var sum = w.reduce(function (a, b) { return a + b; }, 0), r = rand() * sum;
    for (var i = 0; i < SLOTS.length; i++) { r -= w[i]; if (r < 0) return SLOTS[i]; }
    return SLOTS[SLOTS.length - 1];
  }
  function drop(pid, ctx) { // a boss was beaten: count the win, roll, keep the item in the bag (not equipped yet)
    var h = get(pid); h.wins++;
    var rarity = rollRarity(h, ctx), slot = rollSlot(h, rarity), it = make(h, slot, rarity, false);
    if (forced && forced.once) forced = null;
    h.bag.push(it); h.drops[rarity]++;
    while (h.bag.length > BAG_MAX) { // a full bag lets go of its weakest unequipped item
      var eqIds = SLOTS.map(function (s) { return h.eq[s]; }), worst = null;
      h.bag.forEach(function (x) { if (eqIds.indexOf(x.id) < 0 && x !== it && (!worst || score(x) < score(worst))) worst = x; });
      if (!worst) break; h.bag.splice(h.bag.indexOf(worst), 1);
    }
    put(pid, h);
    return { item: it, hero: h, cmp: compare(h, it) };
  }
  function force(o) { forced = o || null; } // tests: force({rarity: "legendary", slot: "weapon", once: true})

  /* ---------- bosses ---------- */
  var BOSSES = {
    slime: { name: "Emerald Slime King", zh: "翡翠史莱姆王", atk: 7 },
    golem: { name: "Crystal Golem", zh: "水晶石巨人", atk: 9 },
    owl: { name: "Arcane Owl Sage", zh: "奥术猫头鹰贤者", atk: 8 },
    fox: { name: "Nine-Tail Lantern Spirit", zh: "九尾灯笼狐", atk: 9 },
    knight: { name: "Shadow Rune Knight", zh: "暗影符文骑士", atk: 11 },
    dragon: { name: "Ember Dragon", zh: "火焰龙", atk: 12 }
  };
  var BOSS_IDS = Object.keys(BOSSES);
  var TOPIC_BOSS = {
    "en/letters": "slime", "en/initial": "owl", "en/rhymes": "fox", "en/sight": "knight", "en/listen": "golem", "en/k2read": "dragon",
    "ma/count": "golem", "ma/numerals": "slime", "ma/more": "fox", "ma/sorting": "owl", "ma/patterns": "knight", "ma/shapes": "dragon", "ma/onemore": "slime",
    "zh/story": "fox", "zh/colours": "slime", "zh/family": "owl", "zh/body": "golem", "zh/food": "fox", "zh/transport": "dragon",
    "zh/patterns": "knight", "zh/chars": "owl", "zh/songs": "golem", "zh/k2read": "dragon",
    "en/write": "owl", "en/voice": "fox", "zh/write": "knight", "zh/voice": "slime"
  };
  function hashIdx(s, n) { var x = 0; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return x % n; }
  function bossFor(sid, tid) { var id = TOPIC_BOSS[sid + "/" + tid] || BOSS_IDS[hashIdx(sid + "/" + tid, BOSS_IDS.length)], b = BOSSES[id]; return { id: id, name: b.name, zh: b.zh, atk: b.atk }; }

  /* ---------- battle maths ---------- */
  function battlePlan(h, n) { // n hero hits; boss max HP = their sum, so n right answers always win
    var s = stats(h), hits = [], max = 0;
    for (var i = 0; i < n; i++) {
      var crit = rand() * 100 < s.crit, base = s.atk + Math.floor(rand() * Math.max(2, Math.round(s.atk * 0.25)));
      var dmg = crit ? Math.round(base * 2) : base; hits.push({ dmg: dmg, crit: crit }); max += dmg;
    }
    return { hits: hits, maxHp: max, heroMax: s.hp };
  }
  function bossHit(h, boss) {
    var s = stats(h);
    if (rand() * 100 < s.block) return { dmg: 0, blocked: true };
    var raw = (boss.atk || 8) + Math.floor(rand() * 4);
    return { dmg: Math.max(1, raw - Math.floor(s.def / 2)), blocked: false };
  }

  /* ---------- art and markup ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function heroSrc(h, gender, t) { return IMG + "hero-" + (gender || h.gender) + "-" + (t || tier(h)) + ".webp"; }
  function heroImg(h, cls, gender, t) { var tt = t || tier(h), g = gender || h.gender; return '<img class="ff-hero-img ' + (cls || "") + '" src="' + heroSrc(h, g, tt) + '" data-gender="' + g + '" data-tier="' + tt + '" alt="" draggable="false">'; }
  function bossImg(id, cls) { return '<img class="ff-boss-img ' + (cls || "") + '" src="' + IMG + "boss-" + (BOSSES[id] ? id : "slime") + '.webp" data-boss="' + id + '" alt="" draggable="false">'; }
  function iconSrc(slot, rarity) { return IMG + SLOT[slot].icon + "-" + rarity + ".webp"; }
  function itemName(it) { return GEAR[it.slot][it.rarity].name; }
  function itemZh(it) { return GEAR[it.slot][it.rarity].zh; }
  function statText(k, v) { return (v > 0 ? "+" : "") + v + (PCT[k] ? "% " : " ") + STAT[k]; }
  function statLine(it) { return STATS.filter(function (k) { return it.st[k]; }).map(function (k) { return statText(k, it.st[k]); }).join(" · "); }
  function diffHtml(c) {
    if (c.same) return '<span class="ff-diff same">Equipped</span>';
    if (!c.diffs.length) return '<span class="ff-diff same">Same power</span>';
    return c.diffs.map(function (x) { return '<span class="ff-diff ' + (x.d > 0 ? "up" : "down") + '">' + statText(x.k, x.d) + (x.d > 0 ? " ▲" : " ▼") + '</span>'; }).join("");
  }
  function itemIcon(it, cls, extra) { // a square item tile with a rarity border
    return '<span class="ff-item r-' + it.rarity + ' ' + (cls || "") + '" data-rarity="' + it.rarity + '" data-slot="' + it.slot + '"' + (extra || "") + '><img src="' + iconSrc(it.slot, it.rarity) + '" alt="" draggable="false"></span>';
  }
  function rarityBadge(r) { return '<span class="ff-rar r-' + r + '">' + RARITY[r].name + ' <span lang="zh-CN">' + RARITY[r].zh + '</span></span>'; }
  function bar(v, max, cls) { var p = max > 0 ? Math.max(0, Math.min(100, Math.round(v / max * 100))) : 0; return '<span class="ff-bar ' + (cls || "") + '"><i style="width:' + p + '%"></i></span>'; }

  /* the side-view battle: FF blue HUD windows on top, the Warrior on the left and the topic boss on the right, on the realm's painted backdrop */
  function arena(o) { // o = {hero, boss:{id,name,zh}, bhp, bmax, hhp, hmax, last}
    var h = o.hero, s = stats(h), w = equipped(h, "weapon"), a = equipped(h, "armour");
    return '<div class="ff-arena" id="arena" data-boss="' + o.boss.id + '" data-bhp="' + o.bhp + '" data-bmax="' + o.bmax + '" data-hhp="' + o.hhp + '" data-hmax="' + o.hmax + '" data-tier="' + tier(h) + '" data-state="idle"' + (o.last ? ' data-last="' + o.last + '"' : '') + '>' +
      '<div class="ffa-hud ffa-hud-hero ff-win"><div class="ffa-top"><b class="ffa-lv">Lv ' + h.level + '</b> <span class="ffa-cls">' + CLASSES[h.cls].name + '</span>' +
        '<span class="ffa-gear">' + (w ? itemIcon(w, "xs") : "") + (a ? itemIcon(a, "xs") : "") + '</span></div>' +
        '<div class="ffa-hp">' + bar(o.hhp, o.hmax, "hp hero-hp") + '<span class="ffa-num">HP <b class="hhp">' + o.hhp + '</b>/<span class="hmax">' + o.hmax + '</span></span></div>' +
        '<div class="ffa-badges"><span class="b-atk">ATK <b>' + s.atk + '</b></span><span class="b-def">DEF <b>' + s.def + '</b></span><span class="b-crit">CRIT <b>' + s.crit + '%</b></span></div></div>' +
      '<div class="ffa-field">' +
        '<div class="ffa-hero' + (o.hhp <= 1 ? " guard" : "") + '">' + heroImg(h, "ffa-heroimg") + '<span class="ffa-shield" aria-hidden="true">🛡️</span><span class="ffa-pop hero-pop" aria-hidden="true"></span><span class="ffa-xp" aria-hidden="true"></span></div>' +
        '<span class="ffa-slash" aria-hidden="true"></span><span class="ffa-impact" aria-hidden="true"></span>' +
        '<div class="ffa-boss">' + bossImg(o.boss.id, "ffa-bossimg") + '<span class="ffa-pop boss-pop" aria-hidden="true"></span></div>' +
        '<span class="ffa-lvup" aria-hidden="true"></span>' +
      '</div>' +
      '<div class="ffa-hud ffa-hud-boss ff-win"><div class="ffa-top"><b class="ffa-bname">' + esc(o.boss.name) + '</b></div><div class="ffa-bzh" lang="zh-CN">' + esc(o.boss.zh) + '</div>' +
        '<div class="ffa-hp">' + bar(o.bhp, o.bmax, "hp boss-hp") + '<span class="ffa-num">HP <b class="bhp">' + o.bhp + '</b>/' + o.bmax + '</span></div></div>' +
      '<div class="ffa-win" aria-hidden="true"><span>🏆 VICTORY!</span></div></div>';
  }
  function replay(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function setState(state) {
    var a = document.getElementById("arena"); if (!a) return null;
    a.setAttribute("data-state", state); ["hero-attack", "boss-attack", "defeated"].forEach(function (s) { if (s !== state) a.classList.remove("st-" + s); }); replay(a, "st-" + state);
    return a;
  }
  function setBar(a, sel, v, max) { var i = a.querySelector(sel + " i"); if (i) i.style.width = (max > 0 ? Math.max(0, Math.min(100, Math.round(v / max * 100))) : 0) + "%"; }
  function pop(el, text, cls) { if (!el) return; el.textContent = text; el.className = el.className.replace(/\s*(crit|block|heal|shieldhold)\b/g, "") + (cls ? " " + cls : ""); replay(el, "go"); }
  function heroAttack(o) { // o = {dmg, crit, bhp, bmax, xp}
    var a = setState("hero-attack"); if (!a) return;
    a.setAttribute("data-bhp", o.bhp); a.setAttribute("data-last-dmg", o.dmg); a.setAttribute("data-crit", o.crit ? "1" : "0");
    setBar(a, ".boss-hp", o.bhp, o.bmax); var n = a.querySelector(".bhp"); if (n) n.textContent = o.bhp;
    pop(a.querySelector(".boss-pop"), o.crit ? "⚡ CRIT -" + o.dmg + "!" : "-" + o.dmg + "!", o.crit ? "crit" : "");
    replay(a.querySelector(".ffa-slash"), "go");
    if (o.xp) pop(a.querySelector(".ffa-xp"), "+" + o.xp + " XP");
  }
  function bossAttack(o) { // o = {dmg, blocked, hhp, hmax}
    var a = setState("boss-attack"); if (!a) return;
    a.setAttribute("data-hhp", o.hhp); a.setAttribute("data-last-dmg", o.dmg);
    setBar(a, ".hero-hp", o.hhp, o.hmax); var n = a.querySelector(".hhp"); if (n) n.textContent = o.hhp;
    var hero = a.querySelector(".ffa-hero"); if (hero) hero.classList.toggle("guard", o.hhp <= 1);
    pop(a.querySelector(".hero-pop"), o.blocked ? "BLOCK!" : o.held ? "-" + o.dmg + " 🛡️ Crystal Shield!" : "-" + o.dmg, o.blocked ? "block" : o.held ? "shieldhold" : "");
    replay(a.querySelector(".ffa-impact"), "go"); replay(a.querySelector(".ffa-shield"), "go");
  }
  function levelUpFx(h, hmax, hhp) { // a level up during the battle: new stats right away
    var a = document.getElementById("arena"); if (!a) return; var s = stats(h);
    var lv = a.querySelector(".ffa-lv"); if (lv) lv.textContent = "Lv " + h.level;
    [["b-atk", s.atk], ["b-def", s.def], ["b-crit", s.crit + "%"]].forEach(function (x) { var b = a.querySelector("." + x[0] + " b"); if (b) b.textContent = x[1]; });
    a.setAttribute("data-hmax", hmax); a.setAttribute("data-hhp", hhp); var m = a.querySelector(".hmax"); if (m) m.textContent = hmax; var n = a.querySelector(".hhp"); if (n) n.textContent = hhp; setBar(a, ".hero-hp", hhp, hmax);
    pop(a.querySelector(".ffa-lvup"), "LEVEL UP! Lv " + h.level);
  }
  function defeated() { setState("defeated"); }

  return {
    KEY: KEY, IMG: IMG, RARITIES: RARITIES, RARITY: RARITY, CLASSES: CLASSES, GENDERS: GENDERS, SLOTS: SLOTS, SLOT: SLOT, STATS: STATS, STAT: STAT, GEAR: GEAR,
    XP_RIGHT: XP_RIGHT, XP_BOSS: XP_BOSS, xpNeed: xpNeed, seed: seed, force: force, mulberry: mulberry,
    exists: exists, get: get, put: put, create: create, remove: remove, setGender: setGender, fresh: fresh, sane: sane,
    item: item, equipped: equipped, baseStats: baseStats, stats: stats, tier: tier, score: score, compare: compare, equip: equip, gainXp: gainXp,
    odds: odds, rollRarity: rollRarity, drop: drop,
    BOSSES: BOSSES, BOSS_IDS: BOSS_IDS, TOPIC_BOSS: TOPIC_BOSS, bossFor: bossFor, battlePlan: battlePlan, bossHit: bossHit,
    heroSrc: heroSrc, heroImg: heroImg, bossImg: bossImg, iconSrc: iconSrc, itemName: itemName, itemZh: itemZh, statText: statText, statLine: statLine,
    diffHtml: diffHtml, itemIcon: itemIcon, rarityBadge: rarityBadge, bar: bar,
    arena: arena, heroAttack: heroAttack, bossAttack: bossAttack, levelUpFx: levelUpFx, defeated: defeated
  };
})();
