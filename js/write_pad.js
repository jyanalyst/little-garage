/* The tracing canvas (English rails and 华文 田字格). High-DPI <canvas>, Pointer Events with touch-action: none, so a finger or an
   Apple Pencil draws smoothly on iPad Safari and the page never scrolls. Two layers: the guide (rails or 田字格, dotted strokes with
   numbered start dots, the animated stroke demo) and the ink. Ink is kept in glyph units, so the generous coverage check in
   js/glyphs.js works at any size. Nothing is saved: the drawing is gone when the card closes. */
var WritePad = (function () {
  "use strict";
  var ALPHA = { full: 0.6, faded: 0.16, off: 0 };
  function create(host, o) {
    var g = Glyphs.glyph(o.script, o.text);
    if (!g) return null;
    host.innerHTML = '<div class="wp-sheet wp-' + g.script + '"><canvas class="wp-guide" aria-hidden="true"></canvas><canvas class="wp-ink" aria-label="Writing space"></canvas></div>';
    var sheet = host.firstChild, gc = sheet.children[0], ic = sheet.children[1], gx = gc.getContext("2d"), ix = ic.getContext("2d");
    var mode = o.guide || "full", easy = !!o.easy, glow = false, ink = [], cur = null, T = null, anim = 0, dead = false, peekT = 0;
    var tol = g.script === "zh" ? 13 : 14;

    function layout() {
      var r = sheet.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1), W = Math.max(50, r.width), H = Math.max(50, r.height);
      [gc, ic].forEach(function (c) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + "px"; c.style.height = H + "px"; });
      [gx, ix].forEach(function (x) { x.setTransform(dpr, 0, 0, dpr, 0, 0); });
      var s, ox, oy;
      if (g.script === "zh") { var size = Math.min(W, H) - 16; s = size / 100; ox = (W - size) / 2; oy = (H - size) / 2; }
      else { var padX = 28, padY = 16; s = Math.min((W - 2 * padX) / g.w, (H - 2 * padY) / (g.h + 8)); ox = (W - g.w * s) / 2; oy = padY + 4 * s; }
      T = { s: s, ox: ox, oy: oy, W: W, H: H };
    }
    function px(p) { return [T.ox + p[0] * T.s, T.oy + p[1] * T.s]; }
    function unpx(x, y) { return [(x - T.ox) / T.s, (y - T.oy) / T.s]; }
    function pathOf(ctx, pts, upto) {
      var n = upto == null ? pts.length : Math.max(1, Math.min(pts.length, upto));
      ctx.beginPath(); var a = px(pts[0]); ctx.moveTo(a[0], a[1]);
      for (var i = 1; i < n; i++) { var b = px(pts[i]); ctx.lineTo(b[0], b[1]); }
    }
    function drawGrid() {
      var x = gx; x.clearRect(0, 0, T.W, T.H);
      if (g.script === "zh") {
        var a = px([0, 0]), b = px([100, 100]), w = b[0] - a[0];
        x.fillStyle = "#fffdf6"; x.fillRect(a[0], a[1], w, w);
        x.lineWidth = 3; x.strokeStyle = "#d84343"; x.setLineDash([]); x.strokeRect(a[0], a[1], w, w);
        x.lineWidth = 1.5; x.setLineDash([7, 6]); x.strokeStyle = "rgba(216,67,67,.55)";
        x.beginPath(); x.moveTo(a[0], a[1] + w / 2); x.lineTo(b[0], a[1] + w / 2); x.moveTo(a[0] + w / 2, a[1]); x.lineTo(a[0] + w / 2, b[1]);
        x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.moveTo(b[0], a[1]); x.lineTo(a[0], b[1]); x.stroke(); x.setLineDash([]);
      } else {
        g.rails.forEach(function (y, i) {
          var yy = T.oy + y * T.s; x.beginPath(); x.moveTo(10, yy); x.lineTo(T.W - 10, yy);
          x.lineWidth = i === 2 ? 3 : 2; x.setLineDash(i === 1 ? [10, 8] : []); x.strokeStyle = i === 2 ? "#d84343" : i === 1 ? "rgba(59,130,246,.65)" : "rgba(59,130,246,.45)"; x.stroke();
        });
        x.setLineDash([]);
      }
    }
    function drawGuide(alpha) {
      drawGrid();
      if (alpha <= 0) return;
      var x = gx, lw = Math.max(8, (g.script === "zh" ? 7 : 8) * T.s);
      x.lineCap = "round"; x.lineJoin = "round";
      g.strokes.forEach(function (st, i) {
        if (glow) { x.save(); x.shadowColor = "rgba(255,179,0,.9)"; x.shadowBlur = 16; }
        pathOf(x, st); x.lineWidth = lw; x.strokeStyle = glow ? "rgba(255,179,0," + Math.max(alpha, 0.55) + ")" : "rgba(120,110,150," + alpha + ")";
        x.setLineDash(mode === "full" || glow ? [] : [2, lw * 0.9]); x.stroke(); x.setLineDash([]);
        if (glow) x.restore();
        if (alpha >= 0.5 || glow) { // numbered start dot (stroke order)
          var s0 = px(st[0]), r = Math.max(10, 7 * T.s);
          x.beginPath(); x.arc(s0[0], s0[1], r, 0, Math.PI * 2); x.fillStyle = "#2e9d4a"; x.fill();
          x.fillStyle = "#fff"; x.font = "bold " + Math.round(r * 1.25) + "px -apple-system, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(i + 1), s0[0], s0[1] + 1);
        }
      });
    }
    function redraw() { drawGuide(peekT ? ALPHA.full : ALPHA[mode]); drawInk(); }
    function inkWidth() { return Math.max(7, (g.script === "zh" ? 6 : 6.5) * T.s); }
    function drawInk() {
      ix.clearRect(0, 0, T.W, T.H); ix.lineCap = "round"; ix.lineJoin = "round"; ix.strokeStyle = "#1f3a93"; ix.lineWidth = inkWidth();
      ink.forEach(function (s) { if (s.length === 1) { var p = px(s[0]); ix.beginPath(); ix.arc(p[0], p[1], ix.lineWidth / 2, 0, Math.PI * 2); ix.fillStyle = "#1f3a93"; ix.fill(); } else { pathOf(ix, s); ix.stroke(); } });
    }
    // the stroke-order demo: each stroke is drawn in order with a moving pencil dot
    function replay(done) {
      cancelAnimationFrame(anim);
      if (o.instant) { redraw(); if (done) done(); return; }
      var i = 0, k = 1;
      function frame() {
        if (dead) return;
        drawGuide(Math.max(ALPHA[mode], 0.16)); drawInk();
        var x = gx; x.lineCap = "round"; x.lineJoin = "round"; x.strokeStyle = "#e0662b"; x.lineWidth = Math.max(8, 7 * T.s);
        for (var j = 0; j < i; j++) { pathOf(x, g.strokes[j]); x.stroke(); }
        var st = g.strokes[i]; pathOf(x, st, k); x.stroke();
        var tip = px(st[Math.min(k, st.length) - 1]); x.beginPath(); x.arc(tip[0], tip[1], Math.max(9, 6 * T.s), 0, Math.PI * 2); x.fillStyle = "#ffcc33"; x.fill();
        k += Math.max(1, Math.round(st.length / 26));
        if (k > st.length) { i++; k = 1; if (i >= g.strokes.length) { setTimeout(function () { if (!dead) { redraw(); if (done) done(); } }, 350); return; } }
        anim = requestAnimationFrame(frame);
      }
      anim = requestAnimationFrame(frame);
    }
    function evaluate() { return Glyphs.coverage(g, ink, tol); }
    function point(e) { var r = ic.getBoundingClientRect(); return unpx(e.clientX - r.left, e.clientY - r.top); }
    function down(e) {
      if (o.enabled && !o.enabled()) return;
      e.preventDefault();
      try { ic.setPointerCapture(e.pointerId); } catch (err) {}
      cur = { id: e.pointerId, pts: [point(e)] }; ink.push(cur.pts); drawInk();
      if (o.onStart) o.onStart();
    }
    function move(e) {
      if (!cur || e.pointerId !== cur.id) return;
      e.preventDefault();
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      if (!evs || !evs.length) evs = [e];
      var last = px(cur.pts[cur.pts.length - 1]);
      ix.lineCap = "round"; ix.lineJoin = "round"; ix.strokeStyle = "#1f3a93"; ix.lineWidth = inkWidth() * (e.pointerType === "pen" && e.pressure ? 0.75 + e.pressure * 0.5 : 1);
      ix.beginPath(); ix.moveTo(last[0], last[1]);
      evs.forEach(function (ev) { var p = point(ev); cur.pts.push(p); var q = px(p); ix.lineTo(q[0], q[1]); });
      ix.stroke();
    }
    function up(e) {
      if (!cur || (e && e.pointerId !== cur.id)) return;
      cur = null;
      if (o.onLift) o.onLift(evaluate());
    }
    ic.addEventListener("pointerdown", down);
    ic.addEventListener("pointermove", move);
    ic.addEventListener("pointerup", up);
    ic.addEventListener("pointercancel", up);
    ic.addEventListener("touchstart", function (e) { e.preventDefault(); }, { passive: false }); // no scroll, no zoom, no callout while writing
    ic.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    function onResize() { if (!dead && sheet.isConnected) { layout(); redraw(); } }
    window.addEventListener("resize", onResize);
    layout(); redraw();
    return {
      glyph: g,
      replay: replay,
      clear: function () { ink = []; cur = null; drawInk(); },
      setGuide: function (m) { mode = ALPHA[m] != null ? m : "full"; redraw(); return mode; },
      guide: function () { return mode; },
      setEasy: function (v) { easy = !!v; },
      glow: function (v) { glow = !!v; redraw(); },
      peek: function (ms) { clearTimeout(peekT); peekT = setTimeout(function () { peekT = 0; if (!dead) redraw(); }, ms || 1600); redraw(); },
      evaluate: evaluate,
      passes: function () { return Glyphs.passes(evaluate(), easy); },
      inkCount: function () { return ink.length; },
      // tests: the guide strokes in page coordinates, so a test can trace them with the mouse / a pointer
      screenStrokes: function () { var r = ic.getBoundingClientRect(); return g.strokes.map(function (s) { return s.filter(function (p, i) { return i % 2 === 0 || i === s.length - 1; }).map(function (p) { var q = px(p); return [r.left + q[0], r.top + q[1]]; }); }); },
      destroy: function () { dead = true; cancelAnimationFrame(anim); clearTimeout(peekT); window.removeEventListener("resize", onResize); }
    };
  }
  return { create: create };
})();
