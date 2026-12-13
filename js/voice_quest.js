/* Voice Quest: hold-to-talk inside Crystal Quest (ported from the Zoomy speaking buddy, now retired).
   Two engines behind one small API, so an exercise never stops working:
   1. Grok voice (paid, capped): the xAI realtime voice "luna" over a WebSocket with push-to-talk (turn_detection: { type: null },
      PCM16 at 24 kHz both ways; only audio actually sent and received is billed). Used only when this app runs next to its own
      /api server (Vercel), a grown-up has typed the family code, and the server says the US$5 monthly budget is not used up.
      The browser only ever gets a short-lived token; the long-lived key stays on the server.
   2. Free iPad voice (US$0, always there): prompts are said by the recorded clips / the iPad's own voice; the child holds the
      button while he talks and the iPad's speech recognition (when the browser has it) gives a generous "you said it" check,
      or, with no recognition, he says it aloud and taps "I said it!". Same XP, same boss battle, same loot.
   The engine switches quietly (cap reached, no key, static hosting such as GitHub Pages, offline, no mic, a dropped socket).
   The child never sees money, minutes or error walls; the mode and the budget show only in the Grown-ups Quest Log.
   Privacy: no audio, words or transcripts are stored or sent anywhere by this code except the live audio to the realtime voice;
   realtime transcript events are ignored, and nothing is logged. */
var VoiceQuest = (function () {
  "use strict";
  var PCM = window.VQPcm, LIM = window.VQLimits;
  var RATE = PCM.RATE;
  var REALTIME_URL = "wss://api.x.ai/v1/realtime?model=grok-voice-latest";
  var TOKEN_PROTOCOL_PREFIX = "xai-client-secret.";
  var VOICE = "luna";
  var MIN_GRANT = 10;
  var Q = location.search, TEST = /[?&]test=1/.test(Q), FORCE_FREE = /[?&]vq=free/.test(Q);
  var store = (function () { try { localStorage.setItem("vq.t", "1"); localStorage.removeItem("vq.t"); return localStorage; } catch (e) { return { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} }; } })();
  var CODE_KEY = "vq.code";

  var st = { mode: "free", reason: "not_set_up", server: null, checking: null, lastUsage: null };
  var soft = new LIM.SoftCap(store, 3750, "vq.used");
  var session = null; // the live paid session (one per boss battle), or null
  var SRClass = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var srBroken = false;

  var MSG = {
    en: { ready: "Hold to talk", holding: "I'm listening…", thinking: "The Crystal Sage is thinking…", speaking: "The Crystal Sage is talking…",
      hint: "Hold the button while you talk!", again: "Your turn! Say it too.", tryAgain: "Good try! Listen, then say it again.",
      saidHint: "Say it aloud, then tap \"I said it!\"", wait: "Getting ready…", locked: "Listen first…", heard: "I heard you!", said: "I said it!" },
    zh: { ready: "按住说话", holding: "我在听…", thinking: "水晶贤者在想…", speaking: "水晶贤者在说话…",
      hint: "说话的时候要按住按钮哦！", again: "你也说一说！", tryAgain: "说得很好！再听一次，再说一次。",
      saidHint: "大声说一说，然后点“我说了！”", wait: "准备中…", locked: "先听一听…", heard: "我听到了！", said: "我说了！" }
  };
  var REASON = {
    not_set_up: "Grok voice not set up on this iPad (no family code)",
    static: "no voice server on this site (static hosting such as GitHub Pages)",
    offline: "offline", cap_month: "monthly $5 API cap reached", cap_day: "today's voice allowance used (back tomorrow)",
    bad_code: "family code not accepted", locked: "too many wrong codes, try again in 15 minutes", not_configured: "voice server has no API key yet",
    no_mic: "microphone not allowed", unsupported: "this browser can't run the Grok voice", session_used: "this battle's voice allowance used",
    error: "voice server unavailable", forced: "free mode forced by a test setting", dropped: "the Grok voice connection dropped"
  };

  /* ---------------- server status (grown-ups only) ---------------- */
  function code() { return store.getItem(CODE_KEY) || ""; }
  function setFree(reason) { st.mode = "free"; st.reason = reason; }
  function headers() { return { "Content-Type": "application/json", "X-Family-Code": code() }; }
  function post(path, payload, extra) {
    var ctl = window.AbortController ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, 6000) : 0;
    var opts = { method: "POST", headers: headers(), body: JSON.stringify(payload || {}), cache: "no-store" };
    if (ctl) opts.signal = ctl.signal;
    if (extra) Object.keys(extra).forEach(function (k) { opts[k] = extra[k]; });
    return fetch(path, opts).then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
  }
  function noteServer(j) {
    if (!j || !j.month) return;
    st.server = j;
    if (isFinite(j.month.capSeconds)) { soft.cap = j.month.capSeconds; }
  }
  function readJson(r) { return r.json().catch(function () { return null; }); }
  function reasonFor(r, j) {
    if (r.status === 402) return "cap_month";
    if (r.status === 429) return j && j.error === "too_many_tries" ? "locked" : "cap_day";
    if (r.status === 401) return "bad_code";
    if (r.status === 500 && j && j.error === "not_configured") return "not_configured";
    if (r.status === 404 || r.status === 405 || r.status === 501 || !j) return "static";
    return "error";
  }
  // Checks whether the paid voice may be used. Never throws; anything unexpected means the free mode.
  function refresh() {
    if (FORCE_FREE) { setFree("forced"); return Promise.resolve(st); }
    if (!code()) { setFree("not_set_up"); return Promise.resolve(st); }
    if (navigator.onLine === false) { setFree("offline"); return Promise.resolve(st); }
    if (st.checking) return st.checking;
    st.checking = post("api/status").then(function (r) {
      var ctype = (r.headers && r.headers.get && r.headers.get("content-type")) || "";
      if (!/json/.test(ctype)) { setFree(r.ok ? "static" : reasonFor(r, null)); return st; }
      return readJson(r).then(function (j) {
        if (!r.ok) { setFree(reasonFor(r, j)); return st; }
        noteServer(j);
        if (j.capReached === "month") setFree("cap_month");
        else if (j.capReached === "day" || j.remainingSeconds < MIN_GRANT) setFree("cap_day");
        else { st.mode = "grok"; st.reason = ""; }
        return st;
      });
    }, function () { setFree(navigator.onLine === false ? "offline" : "static"); return st; })
      .then(function (x) { st.checking = null; return x; });
    return st.checking;
  }
  function statusText() {
    var lines = [];
    if (st.mode === "grok") {
      var m = st.server && st.server.month, d = st.server && st.server.day;
      lines.push("Voice mode: Grok voice (luna)" + (m ? " — US$" + m.remainingUsd.toFixed(2) + " of US$" + m.budgetUsd.toFixed(2) + " left this month (about " + Math.floor(m.remainingSeconds / 60) + " min)" : ""));
      if (d) lines.push("Today: about " + Math.floor(d.remainingSeconds / 60) + " min of Grok voice left (daily soft cap " + Math.round(d.capSeconds / 60) + " min).");
    } else {
      lines.push("Voice mode: Free iPad fallback — " + (REASON[st.reason] || st.reason || "free"));
      var mm = st.server && st.server.month;
      if (mm) lines.push("This month: US$" + mm.spentUsd.toFixed(2) + " of US$" + mm.budgetUsd.toFixed(2) + " used.");
    }
    lines.push("Speech recognition on this iPad: " + (SRClass && !srBroken ? "available (hold-to-talk check)" : "not available (child says it aloud, then taps \"I said it!\")") + ".");
    return lines;
  }
  function setCode(c) { if (c && String(c).trim()) store.setItem(CODE_KEY, String(c)); else store.removeItem(CODE_KEY); return refresh(); }

  /* ---------------- paid session (Grok voice) ---------------- */
  function instructions(lang) {
    if (lang === "zh") return "# 角色\n你是“水晶贤者”，奇幻冒险游戏里一位温柔、平静的阅读老师。你在和新加坡一位五岁的小勇士说话，他在学习读华文（幼儿园 K2）。旁边有一位大人陪着。\n\n" +
      "# 说话方式\n- 说普通话，说得慢、清楚，用很简单的词。每次只说一两句短句。\n- 绝对不要说“错”“不对”“不是”。这里没有错的答案。如果听不清楚，不要乱猜，就说：“我没听清楚，我们一起说：”然后把句子说一遍。\n" +
      "- 不要问名字、学校、地址或任何私人的事。如果他说了，不要重复。\n- 不要分数、计时或考试。不要催他。除非任务要求，不要问新问题。";
    return "# Role\nYou are the Crystal Sage, a kind, calm reading coach in a fantasy quest game. You are talking with a 5-year-old Warrior in Singapore who is learning to read (kindergarten, K2). A grown-up sits beside the child.\n\n" +
      "# How to talk\n- Speak slowly and clearly, with simple words. One or two short sentences per turn.\n- Never say \"wrong\", \"no\", \"incorrect\" or \"mistake\". There are no wrong answers. If you are not sure what the child said, do not guess: say \"I didn't quite hear that. Let's say it together:\" and say the target once.\n" +
      "- Never ask for names, school, address or other private details. If the child shares one, do not repeat it.\n- No scores, timers or quizzes. Never rush. Do not ask new questions unless the task says so.\n- Speak English (you may add one Chinese word if the child uses Chinese).";
  }
  function taskFor(spec) {
    if (spec.lang === "zh") return spec.talk
      ? "\n\n# 现在的任务\n你给小朋友看了一张图，问：“" + spec.question + "” 一个好的完整回答是：“" + spec.text + "”。当他只说一个词或几个字时，把他的意思说成一句完整的短句（合适的话就用这个好回答），再请他也说一遍：“你也说说看？”。当他跟着说了，就用一句短话轻轻称赞，然后停下。不要问新问题。"
      : "\n\n# 现在的任务\n小朋友在大声读这句话：“" + spec.text + "”。他读完后：先用一句短话温暖地称赞，再慢慢地把这句话读一遍给他听，然后停下。";
    return spec.talk
      ? "\n\n# Task now\nYou showed the child a picture and asked: \"" + spec.question + "\" A good full answer is: \"" + spec.text + "\". When the child answers with a word or a few words, say their idea back as ONE short full sentence (use the good answer if it fits) and invite them to copy: \"Can you say it too?\". When they copy you, cheer softly in one short sentence and stop. Do not ask a new question."
      : "\n\n# Task now\nThe child is reading this sentence aloud: \"" + spec.text + "\". After the child speaks: praise warmly in one short sentence, then say the sentence slowly once so they can hear it, then stop.";
  }
  function sessionConfig(lang, spec) {
    return {
      voice: VOICE,
      instructions: instructions(lang) + (spec ? taskFor(spec) : ""),
      turn_detection: { type: null }, // push-to-talk: the turn is committed when the button is released
      audio: { input: { format: { type: "audio/pcm", rate: RATE } }, output: { format: { type: "audio/pcm", rate: RATE }, speed: 0.9 } }
    };
  }
  function makeContext() { var AC = window.AudioContext || window.webkitAudioContext; try { return new AC({ sampleRate: RATE }); } catch (e) { return new AC(); } }
  function unlockPlayback(ctx) {
    try { var b = ctx.createBuffer(1, 1, RATE), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) {}
    if (ctx.state === "suspended" && ctx.resume) ctx.resume().catch(function () {});
  }
  function openMic(ctx, onBlock) {
    return navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
      var source = ctx.createMediaStreamSource(stream), mute = ctx.createGain(); mute.gain.value = 0; mute.connect(ctx.destination);
      function finish(node) { source.connect(node); node.connect(mute); return { stream: stream, source: source, node: node, mute: mute }; }
      if (ctx.audioWorklet && window.AudioWorkletNode) {
        return ctx.audioWorklet.addModule("js/capture-worklet.js").then(function () {
          var node = new AudioWorkletNode(ctx, "vq-capture", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
          node.port.onmessage = function (e) { onBlock(e.data); }; return finish(node);
        });
      }
      var sp = ctx.createScriptProcessor(2048, 1, 1); sp.onaudioprocess = function (e) { onBlock(new Float32Array(e.inputBuffer.getChannelData(0))); };
      return finish(sp);
    });
  }
  function grokSupported() { return !!((window.AudioContext || window.webkitAudioContext) && window.WebSocket && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }

  // Called from the tap that starts a Voice Quest boss battle (the tap is needed for audio and the mic on iPad).
  function begin(lang) {
    end();
    if (st.mode !== "grok") return false;
    if (!grokSupported()) { setFree("unsupported"); return false; }
    if (soft.remaining() < MIN_GRANT) { setFree("cap_month"); return false; }
    var ctx = makeContext(); unlockPlayback(ctx);
    var s = session = { lang: lang, ctx: ctx, ws: null, mic: null, sid: null, clock: null, ready: false, failed: false, done: false, waiters: [],
      item: null, holding: false, responseOpen: false, pendingCommit: false, nextStart: 0, sources: [], heldSamples: 0,
      resampler: new PCM.Resampler(ctx.sampleRate, RATE), chunker: new PCM.Chunker(), timers: {} };
    Promise.all([
      openMic(ctx, function (b) { onMicBlock(s, b); }).then(function (m) { s.mic = m; return null; }, function () { return "no_mic"; }),
      post("api/token").then(function (r) { return readJson(r).then(function (j) { return { r: r, j: j }; }); }, function () { return { r: null, j: null }; })
    ]).then(function (res) {
      if (session !== s) return;
      var micErr = res[0], tr = res[1];
      if (!tr.r) return fallback(s, navigator.onLine === false ? "offline" : "error");
      if (!tr.r.ok) { if (tr.j && tr.j.month) noteServer(tr.j); return fallback(s, reasonFor(tr.r, tr.j)); }
      var j = tr.j || {};
      if (j.month) noteServer({ month: j.month, day: j.day, remainingSeconds: j.remainingSeconds });
      s.sid = j.sid; s.clock = new LIM.SessionClock(j.grantSeconds || 0);
      if (micErr) return fallback(s, "no_mic");
      if (typeof j.token !== "string") return fallback(s, "error");
      connect(s, j.token);
    });
    return true;
  }
  function connect(s, token) {
    var ws;
    try { ws = new WebSocket(REALTIME_URL, [TOKEN_PROTOCOL_PREFIX + token]); } catch (e) { return fallback(s, "error"); }
    s.ws = ws; var opened = false;
    s.timers.open = setTimeout(function () { if (!opened) fallback(s, "error"); }, 8000);
    ws.onopen = function () {
      opened = true; clearTimeout(s.timers.open);
      send(s, { type: "session.update", session: sessionConfig(s.lang, s.item && s.item.spec) });
      s.timers.ready = setTimeout(function () { markReady(s); }, 1500);
    };
    ws.onmessage = function (ev) { onServerEvent(s, ev); };
    ws.onerror = function () { if (!opened) fallback(s, "error"); };
    ws.onclose = function () { if (session === s && !s.done) fallback(s, "dropped"); };
  }
  function send(s, obj) { if (s.ws && s.ws.readyState === 1) s.ws.send(JSON.stringify(obj)); }
  function markReady(s) {
    if (s.ready || session !== s) return;
    s.ready = true; clearTimeout(s.timers.ready);
    var w = s.waiters; s.waiters = []; w.forEach(function (f) { f(); });
  }
  function onServerEvent(s, ev) {
    if (session !== s || typeof ev.data !== "string") return;
    var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    switch (m.type) {
      case "session.updated": markReady(s); break;
      case "input_audio_buffer.committed": if (s.pendingCommit) { s.pendingCommit = false; clearTimeout(s.timers.commit); startResponse(s); } break;
      case "response.output_audio.delta": onAudioDelta(s, m.delta); break;
      case "response.done": onResponseDone(s); break;
      case "error": if (s.responseOpen || s.pendingCommit) { s.pendingCommit = false; turnFailed(s); } break;
      default: break; // transcripts and everything else are deliberately ignored
    }
  }
  function startResponse(s) {
    s.responseOpen = true; s.firstDelta = true; ui(s.item, "thinking");
    send(s, { type: "response.create" });
    arm(s, 15000, function () { if (s.responseOpen) turnFailed(s); });
  }
  function arm(s, ms, fn) { clearTimeout(s.timers.dog); s.timers.dog = setTimeout(fn, ms); }
  function onAudioDelta(s, b64) {
    if (!b64 || !s.responseOpen) return;
    var i16 = PCM.base64ToInt16(b64); if (!i16.length) return;
    s.clock.addReceived(i16.length);
    if (s.firstDelta) { s.firstDelta = false; ui(s.item, "speaking"); }
    arm(s, 20000, function () { if (s.responseOpen) onResponseDone(s); });
    var f = PCM.int16ToFloat(i16), buf = s.ctx.createBuffer(1, f.length, RATE);
    if (buf.copyToChannel) buf.copyToChannel(f, 0); else buf.getChannelData(0).set(f);
    var src = s.ctx.createBufferSource(); src.buffer = buf; src.connect(s.ctx.destination);
    var lead = s.nextStart > s.ctx.currentTime ? 0 : 0.15, at = Math.max(s.ctx.currentTime + lead, s.nextStart);
    src.start(at); s.nextStart = at + buf.duration; s.sources.push(src);
  }
  function stopPlayback(s) { s.sources.forEach(function (x) { try { x.stop(); } catch (e) {} }); s.sources = []; s.nextStart = 0; }
  function onResponseDone(s) {
    if (!s.responseOpen) return;
    s.responseOpen = false; clearTimeout(s.timers.dog);
    var wait = Math.max(0, (s.nextStart - s.ctx.currentTime) * 1000) + 120;
    clearTimeout(s.timers.drain);
    s.timers.drain = setTimeout(function () { turnDone(s); }, TEST ? Math.min(wait, 200) : wait);
  }
  function turnDone(s) {
    if (session !== s || s.done) return;
    var it = s.item; if (!it) return;
    it.turnsDone++;
    var over = s.clock.nearlyOver();
    if (it.turnsDone >= it.spec.turns) { it.finish("grok"); if (over) retire(s, "session_used"); return; }
    if (over) { retire(s, "session_used"); freeReady(it, true); return; }
    ui(it, "ready", MSG[it.spec.lang].again);
  }
  // a turn that never answered: never leave the child stuck; carry on in the free mode
  function turnFailed(s) { stopPlayback(s); var it = s.item; retire(s, "dropped"); if (it && !it.finished) freeReady(it, true); }
  function onMicBlock(s, block) {
    if (session !== s || !(s.holding || s.catchLate)) return;
    var i16 = PCM.floatToInt16(s.resampler.process(block)), cs = s.chunker.push(i16);
    for (var i = 0; i < cs.length; i++) sendChunk(s, cs[i]);
  }
  function sendChunk(s, i16) { s.heldSamples += i16.length; s.clock.addSent(i16.length); send(s, { type: "input_audio_buffer.append", audio: PCM.int16ToBase64(i16) }); }
  function grokHoldStart(s, it) {
    if (s.holding || s.responseOpen || s.pendingCommit) return;
    if (window.Speech) Speech.stop();
    if (s.catchLate) { // a new press while the last hold is still waiting for late mic audio: drop that unfinished hold
      s.catchLate = false; clearTimeout(s.timers.late);
      if (s.heldSamples > 0) send(s, { type: "input_audio_buffer.clear" });
      s.clock.sentSamples -= s.heldSamples;
    }
    s.holding = true; s.heldSamples = 0; s.holdStart = performance.now();
    s.resampler = new PCM.Resampler(s.ctx.sampleRate, RATE); s.chunker = new PCM.Chunker();
    ui(it, "holding");
    s.timers.hold = setTimeout(function () { grokHoldEnd(s, it); }, LIM.HOLD_MAX_MS);
  }
  // Mic blocks arrive from the audio thread a little late. If the finger was held long enough but no mic audio has
  // reached the page yet (the mic / worklet had not warmed up), keep collecting for a short moment before judging,
  // so a real hold is not thrown away as "Hold the button while you talk!". Nothing is sent or billed meanwhile.
  var LATE_GRACE_MS = 700;
  function grokHoldEnd(s, it) {
    if (!s.holding) return;
    s.holding = false; clearTimeout(s.timers.hold);
    var ms = performance.now() - s.holdStart;
    if (ms >= LIM.HOLD_MIN_MS && s.heldSamples === 0 && s.chunker.buf.length === 0 && !s.catchLate) {
      s.catchLate = true; s.lateMs = ms;
      s.timers.late = setTimeout(function () { if (s.catchLate) finishHold(s, it, s.lateMs); }, LATE_GRACE_MS);
      return;
    }
    finishHold(s, it, ms);
  }
  function finishHold(s, it, ms) {
    s.catchLate = false; clearTimeout(s.timers.late);
    var rest = s.chunker.flush();
    if (ms < LIM.HOLD_MIN_MS || s.heldSamples + rest.length < (LIM.HOLD_MIN_MS / 1000) * RATE * 0.6) {
      if (s.heldSamples > 0) send(s, { type: "input_audio_buffer.clear" });
      s.clock.sentSamples -= s.heldSamples;
      return ui(it, "ready", MSG[it.spec.lang].hint);
    }
    if (rest.length) sendChunk(s, rest);
    send(s, { type: "input_audio_buffer.commit" });
    s.pendingCommit = true; ui(it, "thinking");
    s.timers.commit = setTimeout(function () { if (s.pendingCommit) { s.pendingCommit = false; startResponse(s); } }, 1200);
  }
  function fallback(s, reason) { var it = s.item; retire(s, reason); if (it && !it.finished) freeReady(it, false); }
  // stop the paid session (mic off, socket closed, usage reported) and use the free mode for the rest of this battle
  function retire(s, reason) {
    if (session === s) { teardown(s); setFree(reason); }
  }
  function reportUsage(s) {
    if (!s.sid || s.reported) return;
    s.reported = true;
    var secs = s.clock ? s.clock.reportSeconds() : 0;
    soft.add(secs); st.lastUsage = secs;
    post("api/usage", { sid: s.sid, seconds: secs }, { keepalive: true }).then(readJson).then(function (j) { if (j && j.month) noteServer(j); }).catch(function () {});
  }
  function teardown(s) {
    if (s.done) return;
    s.done = true;
    Object.keys(s.timers).forEach(function (k) { clearTimeout(s.timers[k]); });
    stopPlayback(s);
    try { if (s.ws) s.ws.close(); } catch (e) {}
    if (s.mic) {
      try { s.mic.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      try { s.mic.node.disconnect(); s.mic.source.disconnect(); } catch (e) {}
    }
    try { s.ctx.close(); } catch (e) {}
    reportUsage(s);
    if (session === s) session = null;
  }
  function end() {
    if (session) { var s = session; teardown(s); if (st.mode === "grok") refresh(); }
  }

  /* ---------------- free iPad voice ---------------- */
  function freeHoldStart(it) {
    if (it.free.listening) return;
    if (window.Speech) Speech.stop();
    it.free.listening = true; it.free.heard = []; it.free.err = null; it.free.holdStart = performance.now();
    ui(it, "holding");
    if (SRClass && !srBroken) {
      try {
        var r = new SRClass(); it.free.rec = r;
        r.lang = it.spec.lang === "zh" ? "zh-CN" : "en-US"; r.interimResults = false; r.maxAlternatives = 3; r.continuous = true;
        r.onresult = function (e) { for (var i = 0; i < e.results.length; i++) for (var k = 0; k < e.results[i].length; k++) it.free.heard.push(e.results[i][k].transcript); };
        r.onerror = function (e) { it.free.err = (e && e.error) || "error"; };
        r.onend = function () { if (it.free.waitEnd) { var f = it.free.waitEnd; it.free.waitEnd = null; f(); } };
        r.start();
      } catch (e) { it.free.err = "start"; it.free.rec = null; }
    }
    it.free.holdT = setTimeout(function () { freeHoldEnd(it); }, LIM.HOLD_MAX_MS);
  }
  function freeHoldEnd(it) {
    if (!it.free.listening) return;
    it.free.listening = false; clearTimeout(it.free.holdT);
    var ms = performance.now() - it.free.holdStart, L = MSG[it.spec.lang], r = it.free.rec;
    if (ms < LIM.HOLD_MIN_MS) { if (r) try { r.abort(); } catch (e) {} it.free.rec = null; return ui(it, "ready", L.hint); }
    if (!r) { // no speech recognition here: holding the button while talking counts, the child said it aloud
      if (!SRClass || srBroken) return it.finish("free");
    }
    ui(it, "thinking");
    var done = false;
    function judge() {
      if (done || it.finished) return; done = true; clearTimeout(it.free.judgeT); it.free.rec = null;
      var bad = it.free.err && /not-allowed|service-not-allowed|audio-capture|network|start/.test(it.free.err);
      if (bad) { srBroken = true; return freeReady(it, false); }
      if (LIM.heardIt(it.free.heard, it.spec.text, it.spec.lang)) return it.finish("free-heard");
      it.free.tries++;
      if (it.free.tries >= 2) return it.finish("free"); // brave try: never a fail state
      ui(it, "ready", L.tryAgain);
      if (window.Speech) Speech.say(it.spec.hint, null, { force: true });
    }
    it.free.waitEnd = judge;
    it.free.judgeT = setTimeout(judge, 2500);
    try { r.stop(); } catch (e) { judge(); }
  }
  // show the free controls for this item ("I said it!" is always offered when there is no working recognition)
  function freeReady(it, quiet) {
    it.engine = "free";
    var L = MSG[it.spec.lang], noSR = !SRClass || srBroken;
    if (it.ui.said) it.ui.said.hidden = false;
    ui(it, "ready", noSR ? L.saidHint : (quiet ? "" : ""));
  }

  /* ---------------- one Voice Quest item (the app calls this for each "say" card) ---------------- */
  function ui(it, state, msg) {
    if (!it || it.finished) return;
    it.state = state;
    var L = MSG[it.spec.lang], hold = it.ui.hold;
    if (hold) {
      hold.setAttribute("data-state", state);
      var lbl = hold.querySelector(".vq-lbl"); if (lbl) lbl.textContent = state === "holding" ? L.holding : state === "wait" ? L.wait : L.ready;
    }
    document.body.setAttribute("data-vq", state);
    if (it.ui.msg) it.ui.msg.textContent = msg != null ? msg : state === "thinking" ? L.thinking : state === "speaking" ? L.speaking : state === "holding" ? L.holding : state === "wait" ? L.wait : "";
  }
  function item(spec, els, onDone) {
    var it = { spec: spec, ui: els, turnsDone: 0, finished: false, engine: null, state: "", free: { tries: 0 } };
    it.finish = function (how) {
      if (it.finished) return; it.finished = true;
      if (it.ui.hold) it.ui.hold.setAttribute("data-state", "done");
      document.body.setAttribute("data-vq", "done");
      if (session && session.item === it) session.item = null;
      onDone(how);
    };
    var s = session;
    if (s && !s.done) {
      s.item = it; it.engine = "grok";
      if (s.ready) send(s, { type: "session.update", session: { instructions: instructions(s.lang) + taskFor(spec) } });
      else { ui(it, "wait"); s.waiters.push(function () { if (!it.finished && s.item === it) { send(s, { type: "session.update", session: { instructions: instructions(s.lang) + taskFor(spec) } }); ui(it, "ready"); } });
        setTimeout(function () { if (!it.finished && it.engine === "grok" && !s.ready && session === s) fallback(s, "error"); }, TEST ? 4000 : 9000); }
      if (s.ready) ui(it, "ready");
    } else freeReady(it, true);
    function enabled() { return !it.finished && (!els.enabled || els.enabled()); }
    var hold = els.hold;
    if (hold) {
      hold.addEventListener("pointerdown", function (e) {
        if (!enabled()) { if (els.msg && !it.finished) els.msg.textContent = MSG[spec.lang].locked; return; }
        e.preventDefault(); try { hold.setPointerCapture(e.pointerId); } catch (err) {}
        if (it.engine === "grok" && session && session.item === it) { if (session.ready) grokHoldStart(session, it); return; }
        freeHoldStart(it);
      });
      var up = function () { if (it.engine === "grok" && session && session.item === it) grokHoldEnd(session, it); else freeHoldEnd(it); };
      ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (n) { hold.addEventListener(n, up); });
      hold.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    }
    if (els.said) els.said.addEventListener("click", function () { if (!enabled()) return; if (it.engine === "grok" && session && session.item === it && (session.holding || session.responseOpen || session.pendingCommit)) return; it.finish("said"); });
    return { cancel: function () { it.finished = true; clearTimeout(it.free.holdT); clearTimeout(it.free.judgeT); if (it.free.rec) try { it.free.rec.abort(); } catch (e) {} if (session && session.item === it) session.item = null; }, it: it };
  }

  // "Speak it aloud" on reading and writing cards: always the free mode (no cost), never graded, just warm words
  function mini(btn, lang, text) {
    var rec = null, t0 = 0;
    btn.addEventListener("pointerdown", function (e) {
      e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      if (window.Speech) Speech.stop();
      t0 = performance.now(); btn.classList.add("on");
      if (SRClass && !srBroken) { try { rec = new SRClass(); rec.lang = lang === "zh" ? "zh-CN" : "en-US"; rec.onerror = function () {}; rec.start(); } catch (err) { rec = null; } }
    });
    function up() {
      if (!btn.classList.contains("on")) return;
      btn.classList.remove("on"); if (rec) try { rec.abort(); } catch (e) {} rec = null;
      if (performance.now() - t0 < LIM.HOLD_MIN_MS) { if (window.Speech) Speech.say([[text, lang]], null, { force: true }); return; } // a tap: hear it
      if (window.Speech) Speech.say(lang === "zh" ? [["说得真好！", "zh"]] : [["Lovely! You said it.", "en"]], null, { force: true });
    }
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (n) { btn.addEventListener(n, up); });
    btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }

  window.addEventListener("pagehide", end);
  document.addEventListener("visibilitychange", function () { if (document.hidden) end(); });

  return { refresh: refresh, begin: begin, end: end, item: item, mini: mini, statusText: statusText, setCode: setCode, hasCode: function () { return !!code(); },
    mode: function () { return st.mode; }, reason: function () { return st.reason; }, state: st, hasRecognition: function () { return !!SRClass && !srBroken; },
    _session: function () { return session; }, MSG: MSG, REASON: REASON, sessionConfig: sessionConfig };
})();
