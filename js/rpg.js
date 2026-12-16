/* Crystal Quest 水晶勇者: the Final Fantasy-style RPG layer (no network, no names, no photos).
   - Hero: three classes (Warrior 战士, Mage 法师, Ranger 游侠), Male or Female art, Level + XP, base Max HP / ATK / DEF that
     grow on every level up, and 4 gear slots (Weapon, Armour, Shield/Off-hand, Relic). Old "warrior-only" saves load unchanged.
   - Gear comes in 3 rarities with real power: Rare (blue) < Epic (purple) < Legendary (gold), per class. The relic is shared by
     all classes. The hero's portrait and battle sprite show the best tier of the equipped Weapon / Armour.
   - Every topic has a painted boss (img/ff/boss-*.webp). The 6-question check is a side-view battle: a right answer is the
     hero's attack (6 hits always empty the boss's HP; CRIT hits deal flashy bonus damage), a wrong answer is the boss's
     attack (less damage with more DEF, Shield BLOCK can stop it) but the Crystal Shield keeps the hero at 1 HP or more.
   - A defeated boss drops one item, rolled Rare / Epic / Legendary (repeat clears, conquered topics and Luck raise the odds).
   - Hero Code: CQ1-XXXX-... (Crockford Base32 of a small payload + CRC-16/CCITT-FALSE). Byte-for-byte compatible with Math
     Game's hero-core.js, so a hero made there can be imported as a Partner Hero here, and vice versa.
   Saved on this iPad only: localStorage "ff.hero.v1" = {v:1, heroes:{<playerId>: hero}}; a Partner Hero is a separate snapshot
   in "ff.partner.v1" = {v:1, hero, at} and is never written back into "ff.hero.v1". */
var RPG = (function () {
  "use strict";
  var KEY = "ff.hero.v1", PKEY = "ff.partner.v1", IMG = "img/ff/";
  var RARITIES = ["rare", "epic", "legendary"];
  var RARITY = {
    rare: { name: "Rare", zh: "稀有", color: "#3b82f6", rank: 1 },
    epic: { name: "Epic", zh: "史诗", color: "#a855f7", rank: 2 },
    legendary: { name: "Legendary", zh: "传说", color: "#f59e0b", rank: 3 }
  };
  /* classes: Warrior is exactly the old numbers (an old save keeps working); Mage and Ranger are additive. */
  var CLASS_IDS = ["warrior", "mage", "ranger"];
  var CLASSES = {
    warrior: { name: "Warrior", zh: "战士", base: { hp: 40, atk: 8, def: 3, crit: 5, block: 0, luck: 0 }, grow: { hp: 6, atk: 2, def: 1 } },
    mage: { name: "Mage", zh: "法师", base: { hp: 30, atk: 10, def: 1, crit: 7, block: 0, luck: 2 }, grow: { hp: 4, atk: 3, def: 1 } },
    ranger: { name: "Ranger", zh: "游侠", base: { hp: 34, atk: 10, def: 2, crit: 11, block: 0, luck: 4 }, grow: { hp: 5, atk: 2, def: 1 } }
  };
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
  var XP_RIGHT = 15, XP_BOSS = 60, BAG_MAX = 40, LEVEL_MAX = 999;
  function xpNeed(lv) { return 100 + (lv - 1) * 50; }
  /* stat ranges per slot and rarity: [min, max] (a starter item takes the min). The stat key ORDER inside each st object
     is part of the Hero Code wire format (encode/decode walk Object.keys in this order), so do not reorder them.
     The relic is shared by every class; Warrior = the original Crystal Quest GEAR exactly. */
  var RELIC = {
    rare: { name: "Blue Glass Charm", zh: "蓝晶护符", st: { crit: [3, 4], luck: [4, 6] } },
    epic: { name: "Starlight Amulet", zh: "星光护身符", st: { crit: [7, 9], luck: [10, 12] } },
    legendary: { name: "Phoenix Relic", zh: "凤凰圣物", st: { crit: [12, 15], luck: [20, 25], atk: [4, 5] } }
  };
  var GEAR_BY_CLASS = {
    warrior: {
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
      relic: RELIC
    },
    mage: {
      weapon: {
        rare: { name: "Oak Apprentice Staff", zh: "橡木学徒杖", st: { atk: [5, 7], crit: [1, 2] } },
        epic: { name: "Amethyst Spell Staff", zh: "紫晶法杖", st: { atk: [12, 15], crit: [4, 6] } },
        legendary: { name: "Celestial Star Staff", zh: "天星法杖", st: { atk: [24, 28], crit: [10, 13], hp: [8, 10] } }
      },
      armour: {
        rare: { name: "Wool Apprentice Robe", zh: "学徒长袍", st: { def: [2, 3], hp: [9, 11], crit: [1, 2] } },
        epic: { name: "Violet Starweave Robe", zh: "紫星织袍", st: { def: [5, 6], hp: [22, 26], crit: [4, 5] } },
        legendary: { name: "Dragon-Crystal Archmage Robe", zh: "龙晶大法师袍", st: { def: [9, 10], hp: [42, 48], crit: [8, 9] } }
      },
      shield: {
        rare: { name: "Glass Spell Orb", zh: "玻璃法球", st: { def: [1, 2], block: [4, 5], crit: [2, 3] } },
        epic: { name: "Runed Mana Orb", zh: "符文魔力球", st: { def: [3, 4], block: [8, 9], crit: [5, 6], hp: [6, 8] } },
        legendary: { name: "Golden Sun Orb", zh: "金阳法球", st: { def: [6, 7], block: [14, 15], crit: [10, 12], hp: [12, 14] } }
      },
      relic: RELIC
    },
    ranger: {
      weapon: {
        rare: { name: "Hunter's Shortbow", zh: "猎人短弓", st: { atk: [4, 5], crit: [3, 4], luck: [1, 2] } },
        epic: { name: "Amethyst Rune Bow", zh: "紫晶符文弓", st: { atk: [10, 12], crit: [8, 10], luck: [2, 3] } },
        legendary: { name: "Celestial Skybow", zh: "天星神弓", st: { atk: [20, 23], crit: [16, 20], luck: [4, 5], hp: [10, 12] } }
      },
      armour: {
        rare: { name: "Leather Ranger Vest", zh: "皮革游侠甲", st: { def: [3, 4], hp: [8, 10], luck: [1, 2] } },
        epic: { name: "Violet Shadow Leathers", zh: "紫影皮甲", st: { def: [6, 8], hp: [18, 22], luck: [3, 4], crit: [1, 2] } },
        legendary: { name: "Dragon-Scale Pathfinder Armour", zh: "龙鳞开拓者甲", st: { def: [12, 14], hp: [36, 42], luck: [7, 8], crit: [3, 4] } }
      },
      shield: {
        rare: { name: "Plain Quiver", zh: "朴素箭袋", st: { def: [2, 3], block: [4, 5], luck: [3, 4] } },
        epic: { name: "Rune Quiver", zh: "符文箭袋", st: { def: [4, 5], block: [9, 10], luck: [7, 8], hp: [6, 8] } },
        legendary: { name: "Golden Starfall Quiver", zh: "金星箭袋", st: { def: [8, 9], block: [16, 18], luck: [13, 15], hp: [14, 16] } }
      },
      relic: RELIC
    }
  };
  var GEAR = GEAR_BY_CLASS.warrior; // alias: the Warrior code paths stay byte-identical to the original

  /* ---------- random numbers (tests can seed them) ---------- */
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var rand = Math.random, forced = null;
  function seed(n) { rand = n == null ? Math.random : mulberry(+n); }
  function between(r) { return r[0] + Math.floor(rand() * (r[1] - r[0] + 1)); }
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }

  /* ---------- class / item helpers ---------- */
  function clsOf(c) { return own(CLASSES, c) ? c : "warrior"; }
  function genderOf(g) { return g === "female" ? "female" : "male"; }
  function itemCls(it) { return own(CLASSES, it && it.cls) ? it.cls : "warrior"; }
  function tpl(cls, slot, rarity) { return GEAR_BY_CLASS[clsOf(cls)][slot][rarity]; }
  function canEquip(h, it) { return !!it && (it.slot === "relic" || itemCls(it) === clsOf(h.cls)); }

  /* ---------- storage ---------- */
  function readAll() { try { var v = JSON.parse(localStorage.getItem(KEY) || "null"); if (v && v.heroes && typeof v.heroes === "object") return v; } catch (e) {} return { v: 1, heroes: {} }; }
  function writeAll(all) { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {} }
  function pidOf(pid) { return pid || (typeof K1Store !== "undefined" && K1Store.current()) || "guest"; }
  function make(h, slot, rarity, starter, cls) {
    var c = clsOf(cls || h.cls), g = tpl(c, slot, rarity), st = {};
    Object.keys(g.st).forEach(function (k) { st[k] = starter ? g.st[k][0] : between(g.st[k]); });
    h.seq = (h.seq || 0) + 1;
    return { id: "g" + h.seq, slot: slot, rarity: rarity, st: st, cls: c };
  }
  function blank(cls, gender) {
    return { v: 1, cls: clsOf(cls), gender: genderOf(gender), level: 1, xp: 0, totalXp: 0, wins: 0, k2wins: 0, seq: 0,
      drops: { rare: 0, epic: 0, legendary: 0 }, bag: [], eq: { weapon: null, armour: null, shield: null, relic: null } };
  }
  function fresh(gender) { // starter kit: a modest Rare weapon and Rare armour of the hero's (Warrior) class, at minimum stats
    var h = blank("warrior", gender);
    var w = make(h, "weapon", "rare", true), a = make(h, "armour", "rare", true);
    h.bag.push(w, a); h.eq.weapon = w.id; h.eq.armour = a.id;
    return h;
  }
  function sane(h) { // tolerate older or hand-edited saves: never crash on a missing field; keep the 3 classes
    if (!h || typeof h !== "object") return fresh("male");
    h.v = 1;
    if (!CLASSES[h.cls]) h.cls = "warrior";
    if (!GENDERS[h.gender]) h.gender = "male";
    h.level = Math.max(1, Math.min(LEVEL_MAX, Math.floor(+h.level || 1))); h.xp = Math.max(0, Math.floor(+h.xp || 0)); h.totalXp = Math.max(0, +h.totalXp || 0); h.wins = Math.max(0, +h.wins || 0);
    h.k2wins = Math.min(h.wins, Math.max(0, Math.floor(+h.k2wins || 0))); // K2 boss wins only (old saves = 0, so a K1 grind can never farm Legendary)
    h.drops = h.drops && typeof h.drops === "object" ? h.drops : {}; RARITIES.forEach(function (r) { h.drops[r] = +h.drops[r] || 0; });
    h.bag = Array.isArray(h.bag) ? h.bag.filter(function (it) { return it && GEAR[it.slot] && RARITY[it.rarity] && it.st && typeof it.st === "object"; }) : [];
    h.bag.forEach(function (it) { it.cls = itemCls(it); }); // an item with no cls is a Warrior item (old save)
    h.eq = h.eq && typeof h.eq === "object" ? h.eq : {};
    SLOTS.forEach(function (s) {
      var it = null; for (var i = 0; i < h.bag.length; i++) if (h.bag[i].id === h.eq[s] && h.bag[i].slot === s) { it = h.bag[i]; break; }
      h.eq[s] = it && canEquip(h, it) ? it.id : null; // equip own-class only (a relic suits every class)
    });
    h.seq = Math.max(+h.seq || 0, h.bag.reduce(function (m, it) { var n = +String(it.id).slice(1); return n > m ? n : m; }, 0));
    return h;
  }
  function exists(pid) { return !!readAll().heroes[pidOf(pid)]; }
  function get(pid) { var all = readAll(), id = pidOf(pid), h = all.heroes[id]; if (!h) { h = fresh("male"); all.heroes[id] = h; writeAll(all); } return sane(h); }
  function put(pid, h) { var all = readAll(); all.heroes[pidOf(pid)] = h; writeAll(all); return h; }
  function create(pid, gender) { return put(pid, fresh(gender)); }
  function remove(pid) { var all = readAll(); delete all.heroes[pidOf(pid)]; writeAll(all); }
  function setGender(pid, g) { var h = get(pid); if (GENDERS[g]) { h.gender = g; put(pid, h); } return h; } // level, XP, stats and bag stay as they are
  /* change class (pure, mirrors Math Game hero-core setClass): keeps level, XP, wins and drop counts; every item keeps its id,
     slot and rarity and is re-rolled in the new class's range (a starter item at minimum stats stays at minimum); relics are
     shared so their stats stay; equipped slots stay equipped with the re-rolled item. Caller stores the hero. */
  function setClass(h, cls) {
    if (!own(CLASSES, cls)) return h;
    h.bag.forEach(function (it) {
      if (it.slot === "relic") { it.cls = cls; return; }
      var old = tpl(itemCls(it), it.slot, it.rarity), atMin = Object.keys(old.st).every(function (k) { return it.st[k] === old.st[k][0]; });
      var g = tpl(cls, it.slot, it.rarity), st = {};
      Object.keys(g.st).forEach(function (k) { st[k] = atMin ? g.st[k][0] : between(g.st[k]); });
      it.st = st; it.cls = cls;
    });
    h.cls = cls;
    return h;
  }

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
    return { cur: cur, diffs: out, upgrade: !cur || score(it) > score(cur), same: !!(cur && cur.id === it.id), can: canEquip(h, it) };
  }
  function equip(pid, id) {
    var h = get(pid), it = item(h, id); if (!it || !canEquip(h, it)) return null;
    var before = stats(h), t0 = tier(h); h.eq[it.slot] = it.id; put(pid, h);
    return { hero: h, before: before, after: stats(h), tierBefore: t0, tierAfter: tier(h) };
  }
  function gainXp(pid, n) {
    var h = get(pid), ups = [], from = { level: h.level, xp: h.xp, need: xpNeed(h.level) };
    n = Math.max(0, Math.floor(+n || 0));
    h.xp += n; h.totalXp += n;
    while (h.xp >= xpNeed(h.level) && h.level < LEVEL_MAX) { h.xp -= xpNeed(h.level); h.level++; ups.push(h.level); }
    if (h.level >= LEVEL_MAX) h.xp = Math.min(h.xp, xpNeed(LEVEL_MAX) - 1);
    put(pid, h);
    return { gained: n, ups: ups, from: from, level: h.level, xp: h.xp, need: xpNeed(h.level), hero: h };
  }

  /* ---------- the loot roll ----------
     Difficulty decides the gear. ctx.track "k1" (the easy quests) or "k2" (the harder ones); default "k1".
     K1 bosses drop mostly Rare, Epic only sometimes, NEVER Legendary. K2 bosses drop clearly better, and are the
     only source of Legendary gear. The Legendary "pity" (one by the 10th boss) counts K2 wins only (h.k2wins), so
     repeating the easy K1 quests can never farm Legendary gear. Luck still nudges the odds up. */
  function odds(h, ctx) { // percent chances {legendary, epic} for this win (h.wins / h.k2wins already count it)
    ctx = ctx || {}; var luck = stats(h).luck, k2 = ctx.track === "k2";
    if (k2) {
      var e = 45, l = 12;
      if (ctx.repeat || h.k2wins >= 3) { e = 55; l = 22; }
      if (ctx.conquered || h.k2wins >= 8) { e = 60; l = 32; }
      return { epic: Math.min(85, e + luck * 0.5), legendary: Math.min(70, l + luck * 0.3) };
    }
    var e1 = 18;
    if (ctx.repeat || h.wins >= 3) e1 = 26;
    if (ctx.conquered || h.wins >= 8) e1 = 32;
    return { epic: Math.min(45, e1 + luck * 0.3), legendary: 0 }; // K1: Epic only sometimes, never Legendary
  }
  function rollRarity(h, ctx) {
    ctx = ctx || {};
    if (forced && forced.rarity) return forced.rarity;
    var k2 = ctx.track === "k2";
    if (k2) {
      if (h.k2wins >= 10 && !h.drops.legendary) return "legendary"; // pity: a Legendary by the 10th K2 boss at the latest
      if (h.k2wins >= 3 && !h.drops.epic && !h.drops.legendary) return "epic"; // and an Epic by the 3rd K2 boss
    }
    var o = odds(h, ctx), r = rand() * 100;
    if (!k2) return r < o.epic ? "epic" : "rare"; // K1 never rolls Legendary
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
    ctx = ctx || {};
    var h = get(pid); h.wins++;
    if (ctx.track === "k2") h.k2wins = (h.k2wins || 0) + 1; // only K2 wins count toward the Legendary pity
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

  /* ---------- Hero Code: CQ1-XXXX-... (Crockford Base32 of a small payload + CRC-16/CCITT-FALSE) ----------
     Payload (big-endian): b0 format 1; b1 = class index << 1 | gender (0 male, 1 female); b2 = 4 slots x 2 bits (0 empty,
     1 rare, 2 epic, 3 legendary; weapon in the top bits, then armour, shield, relic); b3-4 level; b5-6 xp; b7-8 wins;
     then the stats of every equipped item in slot order and in the template's stat order, each as its offset from the
     template minimum in 4 bits (two per byte, high half first, a last odd half is 0); last 2 bytes CRC over all before.
     This is byte-for-byte the format produced by Math Game's hero-core.js. */
  var B32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  function crc16(bytes) { var c = 0xFFFF; for (var i = 0; i < bytes.length; i++) { c ^= bytes[i] << 8; for (var b = 0; b < 8; b++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; } return c; }
  function b32enc(bytes) { var out = "", acc = 0, n = 0; for (var i = 0; i < bytes.length; i++) { acc = (acc << 8) | bytes[i]; n += 8; while (n >= 5) { out += B32.charAt((acc >>> (n - 5)) & 31); n -= 5; } acc &= (1 << n) - 1; }
    if (n > 0) out += B32.charAt((acc << (5 - n)) & 31); return out; }
  function b32norm(str) { return String(str == null ? "" : str).toUpperCase().replace(/[\s\-_.]+/g, "").replace(/O/g, "0").replace(/[IL]/g, "1"); }
  function codeBody(str) { var s = b32norm(str); return s.slice(0, 3) === "CQ1" ? s.slice(3) : null; }
  function codeTemplate(cls, slot, rarity) { var g = tpl(cls, slot, rarity); return Object.keys(g.st).map(function (k) { return { k: k, r: g.st[k] }; }); }
  function encodeCode(hero) {
    var h = sane(hero), lv = Math.min(h.level, LEVEL_MAX), xp = Math.min(h.xp, xpNeed(lv) - 1), wins = Math.min(h.wins, 65535);
    var codes = 0, nibs = [];
    SLOTS.forEach(function (s, i) { var it = equipped(h, s); var r = it ? RARITY[it.rarity].rank : 0; codes |= r << (6 - 2 * i);
      if (it) codeTemplate(h.cls, s, it.rarity).forEach(function (t) { var v = it.st[t.k] || 0; nibs.push(Math.max(0, Math.min(t.r[1] - t.r[0], v - t.r[0], 15))); }); });
    var b = [1, (CLASS_IDS.indexOf(h.cls) << 1) | (h.gender === "female" ? 1 : 0), codes, lv >> 8, lv & 255, xp >> 8, xp & 255, wins >> 8, wins & 255];
    for (var i = 0; i < nibs.length; i += 2) b.push((nibs[i] << 4) | (i + 1 < nibs.length ? nibs[i + 1] : 0));
    var c = crc16(b); b.push(c >> 8, c & 255);
    return "CQ1-" + b32enc(b).replace(/(.{4})(?=.)/g, "$1-");
  }
  /* parseCode: {ok:true, hero, code} on a good code, {ok:false, error} otherwise (prefix / length / character / format / crc /
     unreadable). A typo or a hand-edited code can neither crash nor cheat: clamp level 1..LEVEL_MAX, xp < xpNeed(level), every
     stat into its template range, crit/block/luck to the caps; unused trailing bits must be 0, so a single-character edit fails. */
  function parseCode(str) {
    try {
      var body = codeBody(str);
      if (body == null) return { ok: false, error: "prefix" };
      if (!body.length || body.length > 37) return { ok: false, error: "length" };
      var vals = []; for (var i = 0; i < body.length; i++) { var v = B32.indexOf(body.charAt(i)); if (v < 0) return { ok: false, error: "character" }; vals.push(v); }
      var bytes = [], acc = 0, n = 0; vals.forEach(function (v) { acc = (acc << 5) | v; n += 5; if (n >= 8) { bytes.push((acc >>> (n - 8)) & 255); n -= 8; } acc &= (1 << n) - 1; });
      if (acc !== 0) return { ok: false, error: "length" }; // the unused bits of the last character must be 0
      if (bytes.length < 11) return { ok: false, error: "length" };
      if (bytes[0] !== 1) return { ok: false, error: "format" };
      var ci = (bytes[1] >> 1) & 3, cls = CLASS_IDS[ci] || "warrior", rs = [];
      var want = 0; SLOTS.forEach(function (s, k) { var r = (bytes[2] >> (6 - 2 * k)) & 3; rs.push(r); if (r) want += codeTemplate(cls, s, RARITIES[r - 1]).length; });
      var len = 9 + Math.ceil(want / 2) + 2;
      if (bytes.length !== len || body.length !== Math.ceil(len * 8 / 5)) return { ok: false, error: "length" };
      var crc = (bytes[len - 2] << 8) | bytes[len - 1];
      if (crc16(bytes.slice(0, len - 2)) !== crc) return { ok: false, error: "crc" };
      var nibs = []; for (var j = 9; j < len - 2; j++) { nibs.push(bytes[j] >> 4, bytes[j] & 15); }
      var h = blank(cls, (bytes[1] & 1) ? "female" : "male");
      h.level = Math.max(1, Math.min(LEVEL_MAX, (bytes[3] << 8) | bytes[4]));
      h.xp = Math.min((bytes[5] << 8) | bytes[6], xpNeed(h.level) - 1);
      h.wins = (bytes[7] << 8) | bytes[8];
      var p = 0;
      SLOTS.forEach(function (s, k) { if (!rs[k]) return; var rarity = RARITIES[rs[k] - 1], st = {};
        codeTemplate(cls, s, rarity).forEach(function (t) { var off = nibs[p++]; st[t.k] = Math.max(t.r[0], Math.min(t.r[1], t.r[0] + off)); });
        Object.keys(CAP).forEach(function (c) { if (st[c] != null) st[c] = Math.min(st[c], CAP[c]); });
        h.seq++; var it = { id: "g" + h.seq, slot: s, rarity: rarity, st: st, cls: cls }; h.bag.push(it); h.eq[s] = it.id; h.drops[rarity]++; });
      for (var L = 1; L < h.level; L++) h.totalXp += xpNeed(L); h.totalXp += h.xp;
      return { ok: true, hero: h, code: encodeCode(h) };
    } catch (e) { return { ok: false, error: "unreadable" }; }
  }
  function fromCode(str) { var r = parseCode(str); return r.ok ? r.hero : null; }

  /* ---------- Partner Hero (a snapshot to fight alongside Hero 1; NEVER written into ff.hero.v1) ---------- */
  function partner() { try { var v = JSON.parse(localStorage.getItem(PKEY) || "null"); if (v && v.hero) return sane(v.hero); } catch (e) {} return null; }
  function setPartner(hero) { try { localStorage.setItem(PKEY, JSON.stringify({ v: 1, hero: sane(hero), at: Date.now() })); } catch (e) {} return hero; }
  function clearPartner() { try { localStorage.removeItem(PKEY); } catch (e) {} }

  /* ---------- Friendly Battle maths (pure, injectable rng, so they are unit-testable) ----------
     sparStats(h, lvl): the hero's class base stats computed at level `lvl` (level-matching) plus its equipped gear, own class.
     sparHit(att, def, rng): a strike. BLOCK% of the defender can stop it; otherwise dmg = max(1, ATK - floor(DEF/2)), and a
     CRIT% of the attacker doubles it. rng() is called first for BLOCK, then for CRIT, so an injected rng is deterministic. */
  function sparStats(h, lvl) {
    var c = CLASSES[clsOf(h.cls)], L = Math.max(0, (lvl == null ? h.level : lvl) - 1);
    var s = { hp: c.base.hp + c.grow.hp * L, atk: c.base.atk + c.grow.atk * L, def: c.base.def + c.grow.def * L, crit: c.base.crit, block: c.base.block, luck: c.base.luck };
    SLOTS.forEach(function (sl) { var it = equipped(h, sl); if (it) Object.keys(it.st).forEach(function (k) { s[k] = (s[k] || 0) + it.st[k]; }); });
    Object.keys(CAP).forEach(function (k) { s[k] = Math.min(s[k], CAP[k]); });
    return s;
  }
  function sparHit(att, def, rng) {
    var r = rng || Math.random;
    if (r() * 100 < (def.block || 0)) return { dmg: 0, blocked: true, crit: false };
    var crit = r() * 100 < (att.crit || 0);
    var dmg = Math.max(1, (att.atk || 0) - Math.floor((def.def || 0) / 2));
    if (crit) dmg = dmg * 2;
    return { dmg: dmg, blocked: false, crit: crit };
  }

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
    "en/write": "owl", "en/voice": "fox", "zh/write": "knight", "zh/voice": "slime",
    /* v16 harder-K2 topics (reuse the existing painted bosses) */
    "ma/k2maths": "dragon", "en/k2word": "knight", "zh/k2cloze": "fox"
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
  function heroSrc(h, gender, t) { // Warrior keeps the original file names; Mage / Ranger are class-prefixed
    var g = gender || h.gender, tt = t || tier(h), c = clsOf(h.cls);
    return IMG + "hero-" + (c === "warrior" ? "" : c + "-") + g + "-" + tt + ".webp";
  }
  function heroImg(h, cls, gender, t) { var tt = t || tier(h), g = gender || h.gender; return '<img class="ff-hero-img ' + (cls || "") + '" src="' + heroSrc(h, g, tt) + '" data-gender="' + g + '" data-cls="' + clsOf(h.cls) + '" data-tier="' + tt + '" alt="" draggable="false">'; }
  function bossImg(id, cls) { return '<img class="ff-boss-img ' + (cls || "") + '" src="' + IMG + "boss-" + (BOSSES[id] ? id : "slime") + '.webp" data-boss="' + id + '" alt="" draggable="false">'; }
  function iconSrc(slot, rarity, cls) { var c = clsOf(cls), pre = SLOT[slot].icon; return IMG + pre + "-" + (c === "warrior" || slot === "relic" ? "" : c + "-") + rarity + ".webp"; }
  function slotName(cls, slot) { return slot === "shield" && clsOf(cls) !== "warrior" ? "Off-hand" : SLOT[slot].name; }
  function slotZh(cls, slot) { return slot === "shield" && clsOf(cls) !== "warrior" ? "副手" : SLOT[slot].zh; }
  function itemName(it) { return tpl(itemCls(it), it.slot, it.rarity).name; }
  function itemZh(it) { return tpl(itemCls(it), it.slot, it.rarity).zh; }
  function statText(k, v) { return (v > 0 ? "+" : "") + v + (PCT[k] ? "% " : " ") + STAT[k]; }
  function statLine(it) { return STATS.filter(function (k) { return it.st[k]; }).map(function (k) { return statText(k, it.st[k]); }).join(" · "); }
  function diffHtml(c) {
    if (c.same) return '<span class="ff-diff same">Equipped</span>';
    if (!c.diffs.length) return '<span class="ff-diff same">Same power</span>';
    return c.diffs.map(function (x) { return '<span class="ff-diff ' + (x.d > 0 ? "up" : "down") + '">' + statText(x.k, x.d) + (x.d > 0 ? " ▲" : " ▼") + '</span>'; }).join("");
  }
  function itemIcon(it, cls, extra) { // a square item tile with a rarity border
    return '<span class="ff-item r-' + it.rarity + ' ' + (cls || "") + '" data-rarity="' + it.rarity + '" data-slot="' + it.slot + '"' + (extra || "") + '><img src="' + iconSrc(it.slot, it.rarity, itemCls(it)) + '" alt="" draggable="false"></span>';
  }
  function rarityBadge(r) { return '<span class="ff-rar r-' + r + '">' + RARITY[r].name + ' <span lang="zh-CN">' + RARITY[r].zh + '</span></span>'; }
  function bar(v, max, cls) { var p = max > 0 ? Math.max(0, Math.min(100, Math.round(v / max * 100))) : 0; return '<span class="ff-bar ' + (cls || "") + '"><i style="width:' + p + '%"></i></span>'; }

  /* the side-view battle: FF blue HUD windows on top, the hero on the left and the topic boss on the right, on the realm's painted backdrop */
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
    var w = equipped(get(null), "weapon"), leg = !!(w && w.rarity === "legendary"); // a legendary weapon makes the hero attack clearly more dramatic
    a.classList.toggle("cq-legendary", leg); a.classList.toggle("legendary", leg);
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
    KEY: KEY, PKEY: PKEY, IMG: IMG, RARITIES: RARITIES, RARITY: RARITY, CLASS_IDS: CLASS_IDS, CLASSES: CLASSES, GENDERS: GENDERS, SLOTS: SLOTS, SLOT: SLOT, STATS: STATS, STAT: STAT, CAP: CAP, GEAR: GEAR, GEAR_BY_CLASS: GEAR_BY_CLASS,
    XP_RIGHT: XP_RIGHT, XP_BOSS: XP_BOSS, BAG_MAX: BAG_MAX, LEVEL_MAX: LEVEL_MAX, xpNeed: xpNeed, seed: seed, force: force, mulberry: mulberry,
    exists: exists, get: get, put: put, create: create, remove: remove, setGender: setGender, setClass: setClass, canEquip: canEquip, fresh: fresh, blank: blank, sane: sane, make: make,
    item: item, equipped: equipped, baseStats: baseStats, stats: stats, tier: tier, score: score, compare: compare, equip: equip, gainXp: gainXp,
    odds: odds, rollRarity: rollRarity, rollSlot: rollSlot, drop: drop,
    crc16: crc16, b32enc: b32enc, b32norm: b32norm, codeTemplate: codeTemplate, encodeCode: encodeCode, parseCode: parseCode, decodeCode: parseCode, fromCode: fromCode,
    partner: partner, setPartner: setPartner, clearPartner: clearPartner, sparStats: sparStats, sparHit: sparHit,
    BOSSES: BOSSES, BOSS_IDS: BOSS_IDS, TOPIC_BOSS: TOPIC_BOSS, bossFor: bossFor, battlePlan: battlePlan, bossHit: bossHit,
    heroSrc: heroSrc, heroImg: heroImg, bossImg: bossImg, iconSrc: iconSrc, slotName: slotName, slotZh: slotZh, itemName: itemName, itemZh: itemZh, statText: statText, statLine: statLine,
    diffHtml: diffHtml, itemIcon: itemIcon, rarityBadge: rarityBadge, bar: bar,
    arena: arena, heroAttack: heroAttack, bossAttack: bossAttack, levelUpFx: levelUpFx, defeated: defeated
  };
})();
if (typeof module === "object" && module.exports) module.exports = RPG;
