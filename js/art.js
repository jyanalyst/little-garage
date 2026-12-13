/* Simple SVG art for Crystal Quest: gems, slimes, treasure chests, shapes. No photos, no cars.
   Every picture keeps the old 200 x 110 frame (gems, slimes) so the lesson and check layouts fit exactly as before. */
var Art = (function () {
  "use strict";
  var COLORS = { red: "#e53935", blue: "#1e88e5", yellow: "#fdd835", green: "#43a047", orange: "#fb8c00", purple: "#8e24aa" };
  var DARK = "#3e2723";
  function col(color) { return COLORS[color] || color || COLORS.red; }
  /* a faceted gem (counting, patterns, sorting); label = a number badge */
  function gem(color, label) {
    var c = col(color);
    return '<svg class="gem" viewBox="0 0 200 110" aria-hidden="true">' +
      '<ellipse cx="100" cy="104" rx="46" ry="5" fill="rgba(0,0,0,.16)"/>' +
      '<path d="M48 40 L72 8 H128 L152 40 L100 102 Z" fill="' + c + '" stroke="' + DARK + '" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<path d="M48 40 H152 M72 8 L84 40 L100 102 M128 8 L116 40 L100 102 M84 40 L100 8 L116 40" fill="none" stroke="rgba(62,39,35,.42)" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M72 8 H100 L84 40 H48 Z" fill="#fff" opacity=".38"/><path d="M58 46 H78 L94 88 Z" fill="#fff" opacity=".26"/>' +
      '<path d="M160 18 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 z" fill="#fff59d" stroke="#f9a825" stroke-width="1.2"/>' +
      (label != null ? '<circle cx="100" cy="56" r="16" fill="#fff" stroke="' + DARK + '" stroke-width="2.5"/><text x="100" y="63.5" text-anchor="middle" font-size="20" font-weight="800" fill="' + DARK + '" font-family="sans-serif">' + label + '</text>' : '') +
      '</svg>';
  }
  function ghost() { // the empty "?" slot in a row
    return '<svg class="gem ghost" viewBox="0 0 200 110" aria-hidden="true"><path d="M48 40 L72 8 H128 L152 40 L100 102 Z" fill="#fffdf5" stroke="#a1887f" stroke-width="4" stroke-dasharray="10 8" stroke-linejoin="round"/>' +
      '<text x="100" y="68" text-anchor="middle" font-size="44" font-weight="800" fill="#a1887f" font-family="sans-serif">?</text></svg>';
  }
  function group(n, color) { // a little pile of n gems (an answer card)
    var h = '<div class="group g' + n + '">';
    for (var i = 0; i < n; i++) h += '<span class="mini">' + gem(color || ["red", "blue", "yellow", "green", "orange"][i % 5]) + '</span>';
    return h + '</div>';
  }
  /* a friendly little slime (listen and pick: big/small + colour) */
  function slime(color) {
    var c = col(color);
    return '<svg class="slime" viewBox="0 0 200 110" aria-hidden="true">' +
      '<ellipse cx="100" cy="104" rx="56" ry="5" fill="rgba(0,0,0,.16)"/>' +
      '<path d="M44 100 Q38 40 100 18 Q162 40 156 100 Q128 106 100 104 Q72 106 44 100 Z" fill="' + c + '" stroke="' + DARK + '" stroke-width="3.5"/>' +
      '<ellipse cx="78" cy="40" rx="14" ry="8" fill="#fff" opacity=".45" transform="rotate(-25 78 40)"/>' +
      '<circle cx="84" cy="62" r="8" fill="#fff"/><circle cx="116" cy="62" r="8" fill="#fff"/><circle cx="86" cy="64" r="4.5" fill="' + DARK + '"/><circle cx="118" cy="64" r="4.5" fill="' + DARK + '"/>' +
      '<path d="M90 80 Q100 88 110 80" fill="none" stroke="' + DARK + '" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="74" cy="76" r="5" fill="#ff8a80" opacity=".6"/><circle cx="126" cy="76" r="5" fill="#ff8a80" opacity=".6"/></svg>';
  }
  function sizedSlime(size, color) { return '<span class="sort-pic ' + size + '">' + slime(color) + '</span>'; }
  function shape(kind) { // castle shapes: round shield, crate, magic rune, quest sign
    var svg = {
      circle: '<circle cx="60" cy="60" r="50" fill="#8d6e63" stroke="#ffb300" stroke-width="10"/><circle cx="60" cy="60" r="34" fill="none" stroke="#6d4c41" stroke-width="3"/><circle cx="60" cy="60" r="13" fill="#ffca28" stroke="#6d4c41" stroke-width="3"/>',
      square: '<rect x="12" y="12" width="96" height="96" rx="4" fill="#bc8f5f" stroke="#5d4037" stroke-width="6"/><path d="M14 44 H106 M14 76 H106" stroke="#8d6e63" stroke-width="4"/><circle cx="22" cy="22" r="3" fill="#5d4037"/><circle cx="98" cy="22" r="3" fill="#5d4037"/><circle cx="22" cy="98" r="3" fill="#5d4037"/><circle cx="98" cy="98" r="3" fill="#5d4037"/>',
      triangle: '<path d="M60 10 L112 104 L8 104 Z" fill="#f3e5f5" stroke="#8e24aa" stroke-width="10" stroke-linejoin="round"/><path d="M60 52 l5 11 12 2 -9 8 2 12 -10 -6 -10 6 2 -12 -9 -8 12 -2 z" fill="#ffca28" stroke="#8e24aa" stroke-width="2"/>',
      rectangle: '<rect x="2" y="32" width="116" height="56" rx="6" fill="#fff3c4" stroke="#6d4c41" stroke-width="4"/><text x="60" y="69" text-anchor="middle" font-size="22" font-weight="800" fill="#6d4c41" font-family="sans-serif">QUEST</text>'
    }[kind];
    return '<svg class="shape ' + kind + '" viewBox="0 0 120 120" aria-hidden="true">' + svg + '</svg>';
  }
  function chest(kind) { // treasure chest: kind = a colour name, "big" or "small"
    var c = COLORS[kind] || "#8d6e63", size = kind === "small" ? 0.66 : 1;
    return '<svg class="chest-svg ' + kind + '" viewBox="0 0 200 170" aria-hidden="true"><g transform="translate(' + (100 - 100 * size) + ' ' + (170 - 170 * size) + ') scale(' + size + ')">' +
      '<path d="M22 74 Q22 24 100 24 Q178 24 178 74 Z" fill="' + c + '" stroke="' + DARK + '" stroke-width="4"/>' +
      '<rect x="22" y="74" width="156" height="90" rx="8" fill="#a1704a" stroke="' + DARK + '" stroke-width="4"/>' +
      '<rect x="22" y="74" width="156" height="18" fill="' + c + '" stroke="' + DARK + '" stroke-width="3"/>' +
      '<path d="M56 26 V164 M144 26 V164" stroke="#ffca28" stroke-width="9"/><path d="M56 26 V164 M144 26 V164" stroke="' + DARK + '" stroke-width="1.5" opacity=".4"/>' +
      '<rect x="86" y="84" width="28" height="34" rx="5" fill="#ffca28" stroke="' + DARK + '" stroke-width="3"/><circle cx="100" cy="98" r="4" fill="' + DARK + '"/></g></svg>';
  }
  function igloo() { // no igloo emoji on every iPad: a simple snow house
    return '<svg class="pic igloo" viewBox="0 0 120 100" aria-hidden="true"><path d="M8 92 Q8 22 60 18 Q112 22 112 92 Z" fill="#e3f2fd" stroke="#546e7a" stroke-width="4"/>' +
      '<path d="M14 64 H106 M10 80 H110 M30 40 H90 M40 40 V64 M80 40 V64 M60 64 V80 M28 64 V80 M92 64 V80" stroke="#90a4ae" stroke-width="3" fill="none"/>' +
      '<path d="M44 92 V74 Q60 58 76 74 V92 Z" fill="#37474f"/></svg>';
  }
  function ink() { // a pot of ink with a drip
    return '<svg class="pic ink" viewBox="0 0 120 120" aria-hidden="true"><rect x="40" y="14" width="40" height="18" rx="4" fill="#5d4037"/>' +
      '<path d="M28 40 Q28 32 36 32 H84 Q92 32 92 40 V104 Q92 112 84 112 H36 Q28 112 28 104 Z" fill="#cfd8dc" stroke="#37474f" stroke-width="4"/>' +
      '<path d="M32 66 H88 V104 Q88 108 84 108 H36 Q32 108 32 104 Z" fill="#1a237e"/><path d="M100 70 Q108 84 100 92 Q92 84 100 70 Z" fill="#1a237e"/></svg>';
  }
  function light(on) { // traffic light with one lamp lit: "red", "yellow" or "green" (the 儿歌 rule 红灯停, 绿灯行)
    var lamp = function (c, y) { return '<circle cx="40" cy="' + y + '" r="16" fill="' + (on === c ? COLORS[c] : "#546e7a") + '"' + (on === c ? ' stroke="#fff" stroke-width="3"' : '') + '/>'; };
    return '<svg class="pic light ' + on + '" viewBox="0 0 80 150" aria-hidden="true"><rect x="12" y="6" width="56" height="138" rx="14" fill="#263238"/>' +
      lamp("red", 34) + lamp("yellow", 75) + lamp("green", 116) + '</svg>';
  }
  /* a player's crystal crest: a small shield with a gem of the saved player colour (saved keys stay red/blue/... so progress is kept) */
  var CREST_NAME = { red: "Ruby", blue: "Sapphire", yellow: "Topaz", green: "Emerald", orange: "Amber", purple: "Amethyst" };
  function crest(color) {
    var c = col(color);
    return '<svg class="crest" viewBox="0 0 120 130" aria-hidden="true"><defs><linearGradient id="cr-' + color + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a4fb0"/><stop offset="1" stop-color="#0d1d4d"/></linearGradient></defs>' +
      '<path d="M60 4 L112 20 Q112 92 60 126 Q8 92 8 20 Z" fill="url(#cr-' + color + ')" stroke="#e8d9a8" stroke-width="5" stroke-linejoin="round"/>' +
      '<path d="M60 12 L104 26 Q104 88 60 117 Q16 88 16 26 Z" fill="none" stroke="#9fb3e8" stroke-width="2"/>' +
      '<path d="M34 52 L48 32 H72 L86 52 L60 96 Z" fill="' + c + '" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M34 52 H86 M48 32 L54 52 L60 96 M72 32 L66 52 L60 96" stroke="rgba(255,255,255,.55)" stroke-width="2" fill="none"/>' +
      '<path d="M48 32 H60 L54 52 H34 Z" fill="#fff" opacity=".45"/></svg>';
  }
  function hero(color) { return crest(color); } // kept for older callers
  return { igloo: igloo, ink: ink, light: light, gem: gem, ghost: ghost, group: group, slime: slime, sizedSlime: sizedSlime, shape: shape, chest: chest,
    crest: crest, hero: hero, CREST_NAME: CREST_NAME, COLORS: COLORS };
})();
