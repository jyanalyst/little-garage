/* Voice Quest: time accounting and the free-mode "did he say it?" check. Pure logic (no DOM) so it is unit-tested in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VQLimits = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var RATE = 24000;
  var HOLD_MIN_MS = 350; // a shorter press is a tap, not a turn: nothing is sent
  var HOLD_MAX_MS = 20000; // auto-release so a stuck finger can't bill forever
  var WRAP_MARGIN_S = 25; // stop using the paid voice this many billed seconds before the session grant ends

  function sgtDayKey(nowMs) { return new Date(nowMs + 8 * 3600 * 1000).toISOString().slice(0, 10); }
  function sgtMonthKey(nowMs) { return new Date(nowMs + 8 * 3600 * 1000).toISOString().slice(0, 7); }

  // Billed audio = audio sent + audio received (push-to-talk: silence is never sent, so never billed).
  function SessionClock(grantSeconds) { this.grant = grantSeconds; this.sentSamples = 0; this.receivedSamples = 0; }
  SessionClock.prototype.addSent = function (n) { this.sentSamples += n; };
  SessionClock.prototype.addReceived = function (n) { this.receivedSamples += n; };
  SessionClock.prototype.billedSeconds = function () { return (this.sentSamples + this.receivedSamples) / RATE; };
  SessionClock.prototype.nearlyOver = function () { return this.billedSeconds() >= Math.max(this.grant * 0.6, this.grant - WRAP_MARGIN_S); };
  SessionClock.prototype.isOver = function () { return this.billedSeconds() >= this.grant; };
  SessionClock.prototype.reportSeconds = function () { return Math.ceil(this.billedSeconds()); };

  // Device-side month counter. The server is the real limit; this only avoids pointless calls. Stores a month key and a number.
  function SoftCap(storage, capSeconds, key) { this.storage = storage; this.cap = capSeconds; this.key = key || 'vq.used'; }
  SoftCap.prototype._read = function (nowMs) {
    try {
      var v = JSON.parse(this.storage.getItem(this.key) || 'null');
      if (v && v.month === sgtMonthKey(nowMs) && isFinite(v.secs)) return v.secs;
    } catch (e) { /* corrupt: start again */ }
    return 0;
  };
  SoftCap.prototype.used = function (nowMs) { return this._read(nowMs == null ? Date.now() : nowMs); };
  SoftCap.prototype.remaining = function (nowMs) { return Math.max(0, this.cap - this._read(nowMs == null ? Date.now() : nowMs)); };
  SoftCap.prototype.add = function (seconds, nowMs) {
    var t = nowMs == null ? Date.now() : nowMs, secs = this._read(t) + Math.max(0, seconds || 0);
    try { this.storage.setItem(this.key, JSON.stringify({ month: sgtMonthKey(t), secs: secs })); } catch (e) { /* private mode */ }
  };

  // Free iPad mode with SpeechRecognition: a generous match between what the iPad heard and the target.
  // English: share of the target's words that were heard. 华文: share of the target's characters. Nothing is stored.
  function norm(s, lang) {
    s = String(s || '').toLowerCase();
    if (lang === 'zh') return s.replace(/[^\u3400-\u9fff]/g, '');
    return s.replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function matchScore(heard, target, lang) {
    var h = norm(heard, lang), t = norm(target, lang);
    if (!t) return 0;
    if (lang === 'zh') {
      var hs = {}, n = 0, tc = t.split('');
      h.split('').forEach(function (c) { hs[c] = 1; });
      tc.forEach(function (c) { if (hs[c]) n++; });
      return n / tc.length;
    }
    var hw = {}, m = 0, tw = t.split(' ');
    h.split(' ').forEach(function (w) { hw[w] = 1; });
    tw.forEach(function (w) { if (hw[w]) m++; });
    return m / tw.length;
  }
  function heardIt(alternatives, target, lang) {
    var best = 0;
    (alternatives || []).forEach(function (a) { best = Math.max(best, matchScore(a, target, lang)); });
    return best >= (lang === 'zh' ? 0.5 : 0.6);
  }

  return { RATE: RATE, HOLD_MIN_MS: HOLD_MIN_MS, HOLD_MAX_MS: HOLD_MAX_MS, sgtDayKey: sgtDayKey, sgtMonthKey: sgtMonthKey,
    SessionClock: SessionClock, SoftCap: SoftCap, matchScore: matchScore, heardIt: heardIt };
});
