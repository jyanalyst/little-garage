/* Writing guides for the tracing canvas: stroke paths (in stroke order) for English letters on 4-line handwriting rails and for
   20 foundational 华文 characters in a 田字格. Pure data + geometry (no DOM) so tests/pools.js can check every guide in Node.
   English units: top/ascender line y=0, mid (x-height) y=40, baseline y=80, descender y=110. 华文 units: a 100 x 100 田字格.
   Each stroke is a list of [x, y] points, sampled densely, so drawing, the animated demo and the coverage check share one source. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Glyphs = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  function line(x1, y1, x2, y2) {
    var n = Math.max(2, Math.ceil(Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1)) / 3)), p = [];
    for (var i = 0; i <= n; i++) p.push([x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n]);
    return p;
  }
  // screen angles in degrees (0 = right, 90 = down); a decreasing range goes anticlockwise on screen (the way a "c" is written)
  function arc(cx, cy, rx, ry, a0, a1) {
    var n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 6)), p = [];
    for (var i = 0; i <= n; i++) { var t = (a0 + (a1 - a0) * i / n) * Math.PI / 180; p.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]); }
    return p;
  }
  function poly() { var a = [].slice.call(arguments), out = []; for (var i = 0; i < a.length - 1; i++) { var s = line(a[i][0], a[i][1], a[i + 1][0], a[i + 1][1]); out = out.concat(i ? s.slice(1) : s); } return out; }
  function join() { var out = []; [].forEach.call(arguments, function (s) { out = out.concat(out.length ? s.slice(1) : s); }); return out; }

  /* ---------- English: lowercase ---------- */
  var LOWER = {
    a: function () { return [arc(25, 60, 16, 20, -40, -400), line(41, 40, 41, 80)]; },
    b: function () { return [line(10, 0, 10, 80), arc(26, 60, 16, 20, 180, 540)]; },
    c: function () { return [arc(27, 60, 17, 20, -35, -325)]; },
    d: function () { return [arc(24, 60, 16, 20, -30, -390), line(40, 0, 40, 80)]; },
    e: function () { return [join(line(10, 60, 44, 60), arc(27, 60, 17, 20, 0, -320))]; },
    f: function () { return [join(arc(32, 14, 10, 12, -20, -180), line(22, 14, 22, 80)), line(10, 40, 36, 40)]; },
    g: function () { return [arc(25, 58, 16, 18, -30, -390), join(line(41, 40, 41, 96), arc(28, 96, 13, 12, 0, 160))]; },
    h: function () { return [line(10, 0, 10, 80), join(arc(25, 58, 15, 16, 180, 360), line(40, 58, 40, 80))]; },
    i: function () { return [line(20, 40, 20, 80), line(20, 22, 20, 27)]; },
    j: function () { return [join(line(28, 40, 28, 96), arc(18, 96, 10, 12, 0, 160)), line(28, 22, 28, 27)]; },
    k: function () { return [line(10, 0, 10, 80), line(38, 40, 10, 64), line(20, 56, 40, 80)]; },
    l: function () { return [line(15, 0, 15, 80)]; },
    m: function () { return [line(8, 40, 8, 80), join(arc(19, 54, 11, 12, 180, 360), line(30, 54, 30, 80)), join(arc(41, 54, 11, 12, 180, 360), line(52, 54, 52, 80))]; },
    n: function () { return [line(10, 40, 10, 80), join(arc(25, 56, 15, 14, 180, 360), line(40, 56, 40, 80))]; },
    o: function () { return [arc(27, 60, 17, 20, -90, -450)]; },
    p: function () { return [line(10, 40, 10, 110), arc(26, 60, 16, 20, 180, 540)]; },
    q: function () { return [arc(24, 60, 16, 20, -30, -390), line(40, 40, 40, 110)]; },
    r: function () { return [line(10, 40, 10, 80), arc(25, 56, 15, 14, 180, 310)]; },
    s: function () { return [join(arc(25, 50, 13, 10, -20, -270), arc(25, 70, 13, 10, -90, 160))]; },
    t: function () { return [line(20, 10, 20, 80), line(8, 40, 34, 40)]; },
    u: function () { return [join(line(10, 40, 10, 62), arc(24, 62, 14, 18, 180, 0), line(38, 62, 38, 40)), line(38, 40, 38, 80)]; },
    v: function () { return [poly([8, 40], [25, 80], [42, 40])]; },
    w: function () { return [poly([6, 40], [16, 80], [28, 50], [40, 80], [50, 40])]; },
    x: function () { return [line(10, 40, 40, 80), line(40, 40, 10, 80)]; },
    y: function () { return [line(10, 40, 26, 78), line(42, 40, 18, 110)]; },
    z: function () { return [poly([10, 40], [40, 40], [10, 80], [40, 80])]; }
  };
  /* ---------- English: uppercase (cap height = top line to baseline) ---------- */
  function P() { return [line(8, 0, 8, 80), join(line(8, 0, 26, 0), arc(26, 22, 16, 22, -90, 90), line(26, 44, 8, 44))]; }
  var UPPER = {
    A: function () { return [line(25, 0, 5, 80), line(25, 0, 45, 80), line(13, 50, 37, 50)]; },
    B: function () { return [line(8, 0, 8, 80), join(line(8, 0, 26, 0), arc(26, 20, 14, 20, -90, 90), line(26, 40, 8, 40)), join(line(8, 40, 28, 40), arc(28, 60, 16, 20, -90, 90), line(28, 80, 8, 80))]; },
    C: function () { return [arc(28, 40, 22, 40, -40, -320)]; },
    D: function () { return [line(8, 0, 8, 80), join(line(8, 0, 20, 0), arc(20, 40, 24, 40, -90, 90), line(20, 80, 8, 80))]; },
    E: function () { return [line(8, 0, 8, 80), line(8, 0, 40, 0), line(8, 40, 34, 40), line(8, 80, 40, 80)]; },
    F: function () { return [line(8, 0, 8, 80), line(8, 0, 40, 0), line(8, 40, 34, 40)]; },
    G: function () { return [join(arc(28, 40, 22, 40, -40, -360), line(50, 40, 30, 40))]; },
    H: function () { return [line(8, 0, 8, 80), line(42, 0, 42, 80), line(8, 40, 42, 40)]; },
    I: function () { return [line(25, 0, 25, 80), line(12, 0, 38, 0), line(12, 80, 38, 80)]; },
    J: function () { return [join(line(36, 0, 36, 60), arc(22, 60, 14, 20, 0, 160))]; },
    K: function () { return [line(8, 0, 8, 80), line(40, 0, 8, 46), line(20, 34, 42, 80)]; },
    L: function () { return [poly([8, 0], [8, 80], [40, 80])]; },
    M: function () { return [poly([6, 80], [6, 0], [28, 52], [50, 0], [50, 80])]; },
    N: function () { return [poly([8, 80], [8, 0], [42, 80], [42, 0])]; },
    O: function () { return [arc(28, 40, 22, 40, -90, -450)]; },
    P: P,
    Q: function () { return [arc(28, 40, 22, 40, -90, -450), line(32, 58, 52, 84)]; },
    R: function () { return P().concat([line(24, 44, 44, 80)]); },
    S: function () { return [join(arc(25, 20, 18, 20, -20, -270), arc(25, 60, 18, 20, -90, 160))]; },
    T: function () { return [line(4, 0, 46, 0), line(25, 0, 25, 80)]; },
    U: function () { return [join(line(8, 0, 8, 56), arc(25, 56, 17, 24, 180, 0), line(42, 56, 42, 0))]; },
    V: function () { return [poly([5, 0], [25, 80], [45, 0])]; },
    W: function () { return [poly([4, 0], [16, 80], [28, 28], [40, 80], [52, 0])]; },
    X: function () { return [line(8, 0, 42, 80), line(42, 0, 8, 80)]; },
    Y: function () { return [line(6, 0, 25, 40), poly([44, 0], [25, 40], [25, 80])]; },
    Z: function () { return [poly([6, 0], [44, 0], [6, 80], [44, 80])]; }
  };
  /* ---------- 华文: 20 foundational characters, strokes in standard order (田字格 0..100) ---------- */
  var ZH = {
    "一": { py: "yī", en: "one", strokes: [poly([14, 50], [86, 50])] },
    "二": { py: "èr", en: "two", strokes: [poly([28, 32], [72, 32]), poly([14, 70], [86, 70])] },
    "三": { py: "sān", en: "three", strokes: [poly([25, 22], [75, 22]), poly([30, 50], [70, 50]), poly([14, 80], [86, 80])] },
    "人": { py: "rén", en: "person", strokes: [poly([50, 12], [48, 40], [36, 64], [14, 88]), poly([50, 42], [64, 66], [88, 88])] },
    "大": { py: "dà", en: "big", strokes: [poly([14, 38], [86, 38]), poly([50, 10], [48, 44], [34, 68], [12, 90]), poly([52, 48], [68, 70], [90, 90])] },
    "小": { py: "xiǎo", en: "small", strokes: [poly([50, 10], [50, 84], [42, 78]), poly([30, 36], [18, 64]), poly([70, 36], [84, 62])] },
    "山": { py: "shān", en: "mountain", strokes: [poly([50, 12], [50, 82]), poly([20, 36], [20, 84], [80, 84]), poly([80, 36], [80, 84])] },
    "水": { py: "shuǐ", en: "water", strokes: [poly([50, 10], [50, 86], [42, 80]), poly([18, 40], [38, 40], [16, 74]), poly([78, 28], [56, 48]), poly([56, 46], [72, 68], [88, 86])] },
    "火": { py: "huǒ", en: "fire", strokes: [poly([28, 36], [34, 50]), poly([78, 30], [66, 50]), poly([50, 10], [50, 50], [34, 76], [14, 90]), poly([52, 56], [70, 76], [90, 90])] },
    "日": { py: "rì", en: "sun", strokes: [poly([26, 14], [26, 86]), poly([26, 14], [74, 14], [74, 86]), poly([26, 50], [74, 50]), poly([26, 86], [74, 86])] },
    "月": { py: "yuè", en: "moon", strokes: [poly([30, 12], [30, 70], [18, 90]), poly([30, 12], [72, 12], [72, 86], [62, 80]), poly([30, 38], [72, 38]), poly([30, 62], [72, 62])] },
    "口": { py: "kǒu", en: "mouth", strokes: [poly([24, 22], [24, 80]), poly([24, 22], [76, 22], [76, 80]), poly([24, 80], [76, 80])] },
    "手": { py: "shǒu", en: "hand", strokes: [poly([72, 12], [28, 24]), poly([22, 38], [78, 38]), poly([18, 60], [82, 60]), poly([50, 22], [50, 88], [40, 82])] },
    "目": { py: "mù", en: "eye", strokes: [poly([30, 10], [30, 90]), poly([30, 10], [70, 10], [70, 90]), poly([30, 37], [70, 37]), poly([30, 63], [70, 63]), poly([30, 90], [70, 90])] },
    "木": { py: "mù", en: "tree", strokes: [poly([14, 36], [86, 36]), poly([50, 10], [50, 90]), poly([50, 38], [36, 62], [14, 80]), poly([52, 40], [70, 62], [88, 78])] },
    "田": { py: "tián", en: "field", strokes: [poly([20, 16], [20, 84]), poly([20, 16], [80, 16], [80, 84]), poly([20, 50], [80, 50]), poly([50, 16], [50, 84]), poly([20, 84], [80, 84])] },
    "上": { py: "shàng", en: "up", strokes: [poly([46, 12], [46, 84]), poly([46, 46], [76, 46]), poly([14, 84], [86, 84])] },
    "下": { py: "xià", en: "down", strokes: [poly([14, 18], [86, 18]), poly([46, 18], [46, 90]), poly([52, 44], [66, 58])] },
    "中": { py: "zhōng", en: "middle", strokes: [poly([20, 30], [20, 66]), poly([20, 30], [80, 30], [80, 66]), poly([20, 66], [80, 66]), poly([50, 8], [50, 94])] },
    "心": { py: "xīn", en: "heart", strokes: [poly([20, 48], [26, 62]), poly([30, 36], [34, 70], [46, 82], [80, 82], [86, 70]), poly([50, 28], [56, 42]), poly([72, 38], [80, 54])] }
  };

  function bbox(strokes) {
    var b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    strokes.forEach(function (s) { s.forEach(function (p) { b.x0 = Math.min(b.x0, p[0]); b.x1 = Math.max(b.x1, p[0]); b.y0 = Math.min(b.y0, p[1]); b.y1 = Math.max(b.y1, p[1]); }); });
    return b;
  }
  function letterStrokes(ch) { var f = LOWER[ch] || UPPER[ch]; return f ? f() : null; }
  // An English word (or one letter) laid out on the rails: letters side by side with a small gap. Returns null for a letter with no guide.
  function english(text) {
    var x = 0, GAP = 9, all = [], letters = [];
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (ch === " ") { x += 22; continue; }
      var st = letterStrokes(ch); if (!st) return null;
      var b = bbox(st), dx = x - b.x0 + (i ? 0 : 0);
      var moved = st.map(function (s) { return s.map(function (p) { return [p[0] + dx, p[1]]; }); });
      letters.push({ ch: ch, from: all.length, n: moved.length });
      all = all.concat(moved); x += (b.x1 - b.x0) + GAP;
    }
    return { script: "en", text: text, w: Math.max(40, x - GAP), h: 110, strokes: all, letters: letters, rails: [0, 40, 80, 110] };
  }
  function chinese(ch) { var g = ZH[ch]; return g ? { script: "zh", text: ch, w: 100, h: 100, strokes: g.strokes, py: g.py, en: g.en } : null; }
  function glyph(script, text) { return script === "zh" ? chinese(text) : english(text); }

  // Evenly spaced points along all strokes (for the coverage check)
  function sample(strokes, step) {
    var out = [], len = 0;
    strokes.forEach(function (s) {
      var carry = 0; out.push(s[0]);
      for (var i = 1; i < s.length; i++) {
        var a = s[i - 1], b = s[i], d = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])); len += d;
        var t = step - carry;
        while (t <= d) { out.push([a[0] + (b[0] - a[0]) * t / d, a[1] + (b[1] - a[1]) * t / d]); t += step; }
        carry = d - (t - step);
      }
    });
    return { pts: out, length: len };
  }
  function pathLength(pts) { var L = 0; for (var i = 1; i < pts.length; i++) L += Math.sqrt(Math.pow(pts[i][0] - pts[i - 1][0], 2) + Math.pow(pts[i][1] - pts[i - 1][1], 2)); return L; }
  /* Generous check: how much of the guide the ink passed near (cover), how much of the ink stayed near the guide (onTrack),
     and ink length against guide length. tol is in glyph units. */
  function coverage(g, inkStrokes, tol) {
    var guide = sample(g.strokes, 3), ink = [], inkLen = 0, t2 = tol * tol, t2b = tol * tol * 2.6;
    (inkStrokes || []).forEach(function (s) { if (!s.length) return; inkLen += pathLength(s); ink = ink.concat(s.length > 1 ? sample([s], 3).pts : s); });
    if (!ink.length) return { cover: 0, onTrack: 0, inkRatio: 0 };
    var hit = 0, near = 0;
    guide.pts.forEach(function (p) { for (var j = 0; j < ink.length; j++) { var dx = ink[j][0] - p[0], dy = ink[j][1] - p[1]; if (dx * dx + dy * dy <= t2) { hit++; return; } } });
    ink.forEach(function (q) { for (var j = 0; j < guide.pts.length; j++) { var dx = guide.pts[j][0] - q[0], dy = guide.pts[j][1] - q[1]; if (dx * dx + dy * dy <= t2b) { near++; return; } } });
    return { cover: hit / guide.pts.length, onTrack: near / ink.length, inkRatio: inkLen / Math.max(1, guide.length) };
  }
  function passes(c, easy) { return c.cover >= (easy ? 0.45 : 0.68) && c.onTrack >= (easy ? 0.3 : 0.45) && c.inkRatio >= (easy ? 0.35 : 0.5); }

  return { LOWER: LOWER, UPPER: UPPER, ZH: ZH, english: english, chinese: chinese, glyph: glyph, sample: sample, coverage: coverage, passes: passes, bbox: bbox };
});
