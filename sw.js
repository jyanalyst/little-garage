/* Offline cache (same pattern as the picture book's sw.js): bump VERSION whenever any file changes. */
importScripts("js/version.js"); // CQ_VERSION lives in js/version.js (shared with the on-screen version label)
var VERSION = "quest-" + CQ_VERSION + "-1";
var FILES = ["./", "index.html", "css/k1.css", "css/ff.css", "css/coop.css", "css/write.css", "js/version.js", "js/store.js", "js/speech.js", "js/art.js", "js/rpg.js", "js/p3_coop.js", "js/coop.js", "js/activities.js", "js/maths.js", "js/english.js", "js/chinese.js", "js/k2_reading.js", "js/k2.js", "js/glyphs.js", "js/write_pad.js", "js/writing.js", "js/pcm.js", "js/voice_limits.js", "js/voice_quest.js", "js/capture-worklet.js", "js/app.js",
  "audio/manifest.js", "audio/silence.mp3", "icon.svg", "icon.png", "manifest.webmanifest",
  /* Crystal Quest painted art (img/ff/) */
  "img/ff/bg-meadow.webp", "img/ff/bg-sanctum.webp", "img/ff/bg-jade.webp",
  "img/ff/hero-male-rare.webp", "img/ff/hero-male-epic.webp", "img/ff/hero-male-legendary.webp",
  "img/ff/hero-female-rare.webp", "img/ff/hero-female-epic.webp", "img/ff/hero-female-legendary.webp",
  "img/ff/wpn-rare.webp", "img/ff/wpn-epic.webp", "img/ff/wpn-legendary.webp", "img/ff/arm-rare.webp", "img/ff/arm-epic.webp", "img/ff/arm-legendary.webp",
  "img/ff/shd-rare.webp", "img/ff/shd-epic.webp", "img/ff/shd-legendary.webp", "img/ff/rel-rare.webp", "img/ff/rel-epic.webp", "img/ff/rel-legendary.webp",
  "img/ff/boss-slime.webp", "img/ff/boss-golem.webp", "img/ff/boss-owl.webp", "img/ff/boss-fox.webp", "img/ff/boss-knight.webp", "img/ff/boss-dragon.webp",
  /* v14 Mage and Ranger art: 12 class sprites + 18 class gear icons (relic icons stay shared above) */
  "img/ff/hero-mage-male-rare.webp", "img/ff/hero-mage-male-epic.webp", "img/ff/hero-mage-male-legendary.webp",
  "img/ff/hero-mage-female-rare.webp", "img/ff/hero-mage-female-epic.webp", "img/ff/hero-mage-female-legendary.webp",
  "img/ff/hero-ranger-male-rare.webp", "img/ff/hero-ranger-male-epic.webp", "img/ff/hero-ranger-male-legendary.webp",
  "img/ff/hero-ranger-female-rare.webp", "img/ff/hero-ranger-female-epic.webp", "img/ff/hero-ranger-female-legendary.webp",
  "img/ff/wpn-mage-rare.webp", "img/ff/wpn-mage-epic.webp", "img/ff/wpn-mage-legendary.webp",
  "img/ff/arm-mage-rare.webp", "img/ff/arm-mage-epic.webp", "img/ff/arm-mage-legendary.webp",
  "img/ff/shd-mage-rare.webp", "img/ff/shd-mage-epic.webp", "img/ff/shd-mage-legendary.webp",
  "img/ff/wpn-ranger-rare.webp", "img/ff/wpn-ranger-epic.webp", "img/ff/wpn-ranger-legendary.webp",
  "img/ff/arm-ranger-rare.webp", "img/ff/arm-ranger-epic.webp", "img/ff/arm-ranger-legendary.webp",
  "img/ff/shd-ranger-rare.webp", "img/ff/shd-ranger-epic.webp", "img/ff/shd-ranger-legendary.webp"];
/* Precache every recorded clip listed in the manifest, so the whole app works offline from the first visit. */
try {
  importScripts("audio/manifest.js");
  var mf = (self.K1_AUDIO && self.K1_AUDIO.files) || {};
  Object.keys(mf).forEach(function (k) { var f = mf[k]; if (f && FILES.indexOf(f) < 0) FILES.push(f); });
} catch (err) { /* no manifest: clips are cached as they are played */ }
self.addEventListener("install", function (e) { e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); })); self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  // drop this app's older caches (the garage-* names from before the Crystal Quest rename, and older quest-* versions)
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return (k.indexOf("garage-") === 0 || k.indexOf("quest-") === 0) && k !== VERSION; }).map(function (k) { return caches.delete(k); })); }));
  self.clients.claim();
});
/* Safari asks for audio with a Range header; answer from the cached file with a 206 slice. */
function rangeResponse(req, resp) {
  var m = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") || "");
  if (!m) return resp;
  return resp.arrayBuffer().then(function (buf) {
    var size = buf.byteLength, start = m[1] ? +m[1] : size - +m[2], end = m[1] && m[2] ? +m[2] : size - 1;
    if (!m[1]) end = size - 1;
    if (start >= size) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
    end = Math.min(end, size - 1);
    return new Response(buf.slice(start, end + 1), { status: 206, headers: {
      "Content-Type": resp.headers.get("Content-Type") || "audio/mpeg", "Content-Range": "bytes " + start + "-" + end + "/" + size,
      "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes" } });
  });
}
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  if (/\/api\//.test(new URL(e.request.url).pathname)) return; // Voice Quest server calls are never cached
  var isRange = e.request.headers.has("range");
  // ignoreSearch: index.html?test=1 etc. still comes from the cache when offline
  e.respondWith(caches.open(VERSION).then(function (c) { return c.match(e.request.url, { ignoreSearch: true }); }).then(function (r) {
    if (r) return isRange ? rangeResponse(e.request, r) : r;
    return fetch(e.request);
  }));
});
