// ============================================================
// Ink Character — Generative Trait Engine v2 "Brush & Form Shading"
// Hand-drawn ink PFP style. Starburst eyes are the signature trait.
// Eye color drives the collection palette (ETH: blue default).
// v2: rendering technique rework — same trait pools/ids/rarity system as v1
//     (fully back-compatible with existing metadata/locks), but the line and
//     shading approach is rebuilt:
//       - every jittered outline (head, clothing, glasses, teeth, etc.) now
//         runs through a Catmull-Rom -> bezier smoother (smoothPath) instead
//         of straight polyline joins, so linework reads as a confident inked
//         curve rather than a faceted polygon
//       - roughLine now wobbles through two control points (a natural
//         S-curve) instead of one symmetric midpoint bump
//       - the head outline gets a genuine double ink pass: a soft, wide,
//         low-opacity underlay beneath the crisp defining line, simulating
//         brush pressure/bleed
//       - head shading (light_shade/hatch_shade/heavy_shade) is rebuilt on
//         formHatch: hatch density and weight now fall off from a fixed
//         upper-left "light" point, so shading reads as real dimensional
//         form (a lit side, a shadowed side) instead of flat uniform noise;
//         heavy_shade adds a stippled ink-halftone core shadow
// v2.1: removed the 'cap' hair trait and 'slit' eyeStyle trait — reported
//       as poor quality by user (cap silhouette read badly, slit eyes
//       merged into a single dark bar).
// v2.2: removed the 'sunglasses' accessory trait — user reported it renders
//       as an opaque bar fully covering the eyes (it's filled with the
//       contrast ink color, so it goes white on dark backgrounds and black
//       on light ones, always erasing the eye detail beneath it).
// v2.3: removed the 'teeth' mouth trait — user reported it doesn't fit
//       (renders as a plain white pill with divider lines).
// v2.4: fixed the 'scarf' clothing trait — its stripe detail was hardcoded
//       to white, which vanished against the light scarf color used on dark
//       backgrounds, leaving it looking like a bare, unfinished band. Stripes
//       now always shade darker/lighter than the scarf's own ink color.
// v2.5: removed the 'open' mouth trait (its two overlapping fill colors read
//       as one indistinct dark blob on light backgrounds). Fixed the 'collar'
//       clothing trait's tangled shoulder seam by drawing the torso + V-neck
//       notch as one continuous jittered outline instead of two separately-
//       jittered shapes that only approximately lined up.
// v2.6: the 'scarf' clothing trait now draws a torso outline underneath the
//       band + tail (it was the only clothing option with no body beneath
//       it, so it read as a scarf floating with nothing worn under it).
// v2.7: the 'robe' clothing trait now draws three visible curved folds
//       (was one center line) and boosted, more-diagonal hatch texture
//       (was 0.18 opacity at an angle nearly parallel to its own outline,
//       so it never actually read as fabric) — was a bare oval with a
//       single stray line down it.
// v2.8: removed the 'robe' clothing trait entirely — the v2.7 fix wasn't
//       enough; user asked to remove it.
// v2.9: every remaining clothing trait (none, tshirt, collar, scarf, suit,
//       tank, chains, armor) now has a second "_classic" variant using the
//       original pre-rework straight-line primitives, so both body-rendering
//       styles are available as independent trait options (16 clothing
//       options total, up from 8) rather than the new style replacing the
//       old one outright. Logic bugfixes (scarf's missing torso, collar's
//       tangled seam) apply to both variants — those were correctness fixes,
//       not stylistic differences between the two renderers.
// v3 "Launch polish" (trimmed to the additions picked from the first pass):
//   - Backgrounds: two new textures (stipple, newsprint) and eight flat colours.
//   - Silhouettes: a new cone head shape; the rare abstract shape is now a faceted shard with an inked dot
//     at every joint; a 'feature' trait (pointy ears, twin antennae tipped with starbursts).
//   - Trait balance: an 'aura' trait (cosmic head, gilded ink) that only rolls on rare draws and is
//     guaranteed on pieces stacking 5+ rare traits. Every 1/1 gets one; gilded is 1/1-only.
//   - Seed stability: new values take part of an existing slot's weight and sit right after it, and the
//     new traits roll on their own seeded streams, so pieces outside those slots keep their traits.
// Usage:
//   Node:    const { generatePiece, generateBatch } = require('./generator.js');
//   Browser: inlined into index.html by build.js -> window.InkGen
// ============================================================

// ---------- live head movement (the other generators share the original eight moves; gen 3's are below) ----------
// Originally one of: sway, nod, bobble(head), look_around, double_take, hop, tick_tock, shake, each with its own
// speed, size and timing from r (a separate seeded stream, so still art never changes). Every move is
// eased (spline) and unhurried: no snapping, no fast jitter.
// k scales distances, s scales angles (head-only compositions swing less). Returns { open, close };
// the same pair can wrap several layers (e.g. hair behind the body) and they move in step.
// v3 polish, stop motion: gen 3 animates like hand-timed stop motion instead of smooth tweening. Each head
// move is a short hand-written pose sequence (6-8 poses: key poses, breakdowns, anticipation and settle),
// held for whole frames of a 12 fps clock and snapped from pose to pose. Every value lands on a clean step
// (tilt in half degrees, travel in whole pixels) so the ink never smears between frames. Size, direction,
// tempo and phase come from the piece's own seeded stream, so a piece always moves the same way, and the
// still art never changes. Poses are [tilt, x, y, frames]: tilt in units of the piece's angle a, x/y in
// units of its travel m.
var STOP_FPS = 12;
var LIVE_HEAD_POSES = {
  sway:         [[-1,0,0,14],[-0.4,0,0,2],[0.4,0,0,2],[1,0,0,14],[0.4,0,0,2],[-0.4,0,0,2]],
  nod:          [[0,0,0,16],[0.2,0,0.5,2],[0.3,0,1,6],[0.1,0,0.3,2],[0,0,0,6],[0.2,0,0.7,2],[0,0,0,8]],
  bounce:       [[0,0,0,12],[0,0,0.25,2],[0,0,-1,3],[0,0,-0.4,2],[0,0,0.15,2],[0,0,0,10]],
  look_around:  [[0,0,0,10],[-0.3,-0.4,0,2],[-0.6,-1,0,14],[-0.2,-0.3,0,2],[0.2,0.3,0,2],[0.6,1,0,14],[0.2,0.3,0,2],[0,0,0,6]],
  curious_tilt: [[0,0,0,14],[0.6,0.1,-0.1,2],[1.4,0.3,-0.25,20],[1.1,0.2,-0.2,3],[0.4,0.1,0,2],[0,0,0,8]],
  shake:        [[0,0,0,20],[-1,0,0,2],[1,0,0,2],[-0.8,0,0,2],[0.6,0,0,2],[-0.3,0,0,2],[0,0,0,10]],
  peek:         [[0,0,0,14],[0,0,0.2,2],[0,0,-0.7,2],[0.5,0,-1.3,16],[0.2,0,-0.6,2],[0,0,0.15,2],[0,0,0,8]],
  groove:       [[-0.6,-0.6,0,4],[-0.2,-0.2,-0.2,2],[0.2,0.2,-0.2,2],[0.6,0.6,0,4],[0.2,0.2,-0.2,2],[-0.2,-0.2,-0.2,2]],
  lean_in:      [[0,0,0,12],[0.3,0.3,0.1,2],[0.9,0.9,0.3,3],[1,1,0.35,18],[0.5,0.5,0.15,2],[0,0,0,10]],
  double_take:  [[0,0,0,16],[0.6,0.3,0,2],[0,0,0,6],[0.8,0.4,-0.1,2],[1.5,0.7,-0.3,16],[0.8,0.35,-0.1,2],[0,0,0,8]],
  float:        [[0,0,0,8],[0.3,0.5,-0.5,6],[0,0,-0.8,8],[-0.3,-0.5,-0.5,6]]
};
var LIVE_HEAD_MOVES = Object.keys(LIVE_HEAD_POSES);
function liveHeadMove(r, px, py, k, s, kinds) {
  k = k || 1; s = s || 1;
  var pool = (kinds && kinds.length) ? kinds : LIVE_HEAD_MOVES;
  var kind = pool[Math.floor(r() * pool.length)];
  var a = (3 + r() * 3) * s, m = (4 + r() * 5) * k, dir = r() < 0.5 ? -1 : 1;
  var tempo = [1, 1, 1.5, 2][Math.floor(r() * 4)];          // on ones, or held longer (on twos)
  var poses = LIVE_HEAD_POSES[kind], F = 1 / STOP_FPS;
  var frames = poses.map(function (p) { return Math.max(1, Math.round(p[3] * tempo)); });
  var total = frames.reduce(function (x, y) { return x + y; }, 0), t = 0, keys = [], rv = [], tv = [];
  var q = function (v, st) { return (Math.round(v / st) * st).toFixed(st < 1 ? 1 : 0); };
  poses.forEach(function (p, i) {
    keys.push((t / total).toFixed(4)); t += frames[i];
    rv.push(q(dir * p[0] * a, 0.5) + ' ' + px.toFixed(1) + ' ' + py.toFixed(1));
    tv.push(q(dir * p[1] * m, 1) + ' ' + q(p[2] * m, 1));
  });
  var dur = (total * F).toFixed(3), begin = (Math.floor(r() * total) * F).toFixed(3);
  var anim = function (type, vals) {
    return '<animateTransform attributeName="transform" type="' + type + '" values="' + vals.join(';') + '" keyTimes="' + keys.join(';') +
      '" calcMode="discrete" dur="' + dur + 's" begin="-' + begin + 's" repeatCount="indefinite"/>';
  };
  // follow-through: things attached to the head (hair, ears, horns) trail each head move, overshoot a little and
  // settle. A damped spring chases the head pose frame by frame; the lag is its offset from the head, played on the
  // same clock (same dur and begin) inside the head group, so it adds drag without ever drifting off the head.
  // bend (optional): the part's length. Then the lag is a pure rotation about (lx, ly) - the head's sideways drag is
  // turned into an angle - so a stalk bends from its root and never slides off the head.
  var lag = function (gain, lx, ly, bend, most) {
    var per = [], f, i;
    poses.forEach(function (p, j) { for (f = 0; f < frames[j]; f++) per.push([dir * p[0] * a, dir * p[1] * m, p[2] * m]); });
    var g = per[0].slice(), v = [0, 0, 0], outR = [], outT = [], outB = [], K = 0.32, D = 0.62;
    for (var pass = 0; pass < 2; pass++) for (i = 0; i < per.length; i++) {
      for (var c = 0; c < 3; c++) { v[c] = (v[c] + (per[i][c] - g[c]) * K) * D; g[c] += v[c]; }
      if (pass && bend) { var tw = ((g[0] - per[i][0]) + Math.atan2(g[1] - per[i][1], bend) * 57.3) * gain; outB.push((most ? Math.max(-most, Math.min(most, tw)) : tw).toFixed(1)); }
      if (pass) { outR.push(((g[0] - per[i][0]) * gain).toFixed(1)); outT.push(((g[1] - per[i][1]) * gain).toFixed(1) + ' ' + ((g[2] - per[i][2]) * gain).toFixed(1)); }
    }
    var kk = [], rr = [], tt = [];
    if (bend) outT = outB.map(function () { return '0 0'; }), outR = outB;
    for (i = 0; i < per.length; i++) if (!i || outR[i] !== outR[i - 1] || outT[i] !== outT[i - 1]) { kk.push((i / per.length).toFixed(4)); rr.push(outR[i] + ' ' + lx.toFixed(1) + ' ' + ly.toFixed(1)); tt.push(outT[i]); }
    if (kk.length < 2) return { open: '<g>', close: '</g>' };
    var an = function (type, vals) { return '<animateTransform attributeName="transform" type="' + type + '" values="' + vals.join(';') + '" keyTimes="' + kk.join(';') + '" calcMode="discrete" dur="' + dur + 's" begin="-' + begin + 's" repeatCount="indefinite"/>'; };
    if (bend) return { open: '<g data-lag="1">' + an('rotate', rr), close: '</g>' };
    return { open: '<g data-lag="1">' + an('rotate', rr) + '<g>' + an('translate', tt), close: '</g></g>' };
  };
  return { kind: kind, lag: lag, open: '<g data-move="' + kind + '">' + anim('rotate', rv) + '<g>' + anim('translate', tv), close: '</g></g>' };
}

// Turns every other (tweened) animation in an animated piece into stop motion: each key pose is held,
// with one breakdown pose just before it snaps to the next, all on the shared 12 fps frame grid. Blinks,
// glows, hair, brows, mouth and the background twinkles then tick in step with the head instead of gliding.
function stopMotionAnims(svg) {
  var F = 1 / STOP_FPS, NUM = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
  var mid = function (a, b) {
    var na = a.match(NUM) || [], nb = b.match(NUM) || [];
    if (na.length !== nb.length || a.replace(NUM, '#') !== b.replace(NUM, '#')) return null;
    var i = 0; return a.replace(NUM, function () { var v = (parseFloat(na[i]) + parseFloat(nb[i])) / 2; i++; return +v.toFixed(2) + ''; });
  };
  return svg.replace(/<(animate|animateTransform)\b([^>]*?)\/>/g, function (whole, tag, at) {
    if (/calcMode="discrete"/.test(at)) return whole;
    var get = function (n) { var mm = at.match(new RegExp('\\b' + n + '="([^"]*)"')); return mm ? mm[1] : null; };
    var values = get('values'), from = get('from'), to = get('to'), dur = parseFloat(get('dur'));
    if (!(dur > 0)) return whole;
    var V;
    if (values) V = values.split(';').map(function (v) { return v.trim(); }).filter(function (v) { return v.length; });
    else if (from != null && to != null) { V = []; for (var k = 0; k <= 8; k++) { var vv = from, w = k / 8; var fa = from.match(NUM) || [], ta = to.match(NUM) || [], j = 0;
      vv = from.replace(NUM, function () { var x = parseFloat(fa[j]) + (parseFloat(ta[j]) - parseFloat(fa[j])) * w; j++; return +x.toFixed(2) + ''; }); V.push(vv); } }
    else return whole;
    if (V.length < 2) return whole;
    var kt = get('keyTimes'), T = kt ? kt.split(';').map(parseFloat) : V.map(function (_, i) { return i / (V.length - 1); });
    if (T.length !== V.length) T = V.map(function (_, i) { return i / (V.length - 1); });
    var frames = Math.max(2, Math.round(dur / F)), outT = [], outV = [];
    var push = function (tt, v) { var f = Math.round(tt * frames) / frames; if (outT.length && f <= outT[outT.length - 1]) { outV[outV.length - 1] = v; return; } outT.push(f); outV.push(v); };
    for (var i = 0; i < V.length - 1; i++) {
      push(T[i], V[i]);
      var b = mid(V[i], V[i + 1]); if (b != null && (T[i + 1] - T[i]) * frames >= 3) push(T[i + 1] - Math.max(1 / frames, (T[i + 1] - T[i]) * 0.2), b);
    }
    push(T[V.length - 1], V[V.length - 1]);
    if (outT[0] !== 0) { outT[0] = 0; }
    var rest = at.replace(/\s(values|from|to|by|keyTimes|keySplines|calcMode|dur)="[^"]*"/g, '');
    return '<' + tag + rest + ' values="' + outV.join(';') + '" keyTimes="' + outT.map(function (x) { return +x.toFixed(4); }).join(';') + '" calcMode="discrete" dur="' + (frames * F).toFixed(3) + 's"/>';
  });
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedPick(rng, pool) {
  const total = pool.reduce((s, p) => s + p.weight, 0);
  if (!total) return pool[Math.floor(rng() * pool.length)];   // only look-only values (weight 0) to choose from: all equal
  let r = rng() * total;
  for (const p of pool) { if (r < p.weight) return p; r -= p.weight; }
  return pool[pool.length - 1];
}

// ---------- trait pools ----------
const TRAITS = {
  // The look of the whole face. 'evil' and 'scary' bring their own eyes, mouth and brows: the values marked look:
  // below. Those weigh 0, so an ordinary draw never lands on them and every other piece stays as it was; a lock can
  // still ask for one on its own. See applyVibe().
  vibe: [
    { id: 'odd',   weight: 82, rarity: 'common' },
    { id: 'evil',  weight: 10, rarity: 'uncommon', feel: 'f' },
    { id: 'scary', weight: 8,  rarity: 'uncommon', feel: 'e' }
  ],
  background: [
    // v3 polish: two new textures in the same ink language. Each takes part of an existing slot's weight and
    // sits right after it (like the earring styles), so every piece outside those slots keeps its background.
    { id: 'white_dots',    weight: 12, bg: '#f5f5f5', pattern: 'dots',       rarity: 'common' },
    { id: 'mustard',       weight: 6,  bg: '#d6b04c', pattern: 'crosshatch', rarity: 'uncommon', tone: true },
    { id: 'stipple',       weight: 10, bg: '#f1f1f1', pattern: 'stipple',    rarity: 'uncommon' },
    { id: 'white_clean',   weight: 12, bg: '#f8f8f8', pattern: 'none',       rarity: 'common' },
    { id: 'sky_blue',      weight: 4,  bg: '#8ec9eb', pattern: 'dots',       rarity: 'uncommon', tone: true },
    // v3 polish: ten flat colours in all (tone: kept as-is instead of being warmed to paper). Each takes part of
    // a neighbour's weight and sits right after it, so pieces outside those slots keep their background.
    { id: 'sage',          weight: 8,  bg: '#a9b8a0', pattern: 'dots',       rarity: 'uncommon', tone: true },
    { id: 'light_hatch',   weight: 9,  bg: '#efefef', pattern: 'hatch',      rarity: 'common' },
    { id: 'eth_blue',      weight: 3,  bg: '#627eea', pattern: 'crosshatch', rarity: 'rare', tone: true },
    { id: 'newsprint',     weight: 8,  bg: '#eeeeee', pattern: 'halftone',   rarity: 'uncommon' },
    { id: 'cross_hatch',   weight: 10, bg: '#f0f0f0', pattern: 'crosshatch', rarity: 'uncommon' },
    { id: 'dusty_blue',    weight: 6,  bg: '#93a8c0', pattern: 'hatch',      rarity: 'uncommon', tone: true },
    { id: 'ink_wash',      weight: 8,  bg: '#1a1a1a', pattern: 'wash',       rarity: 'uncommon' },
    { id: 'plum',          weight: 4,  bg: '#3b2340', pattern: 'splatter',   rarity: 'rare', tone: true },
    { id: 'scribble',      weight: 6,  bg: '#f2f2f2', pattern: 'scribble',   rarity: 'uncommon' },
    { id: 'dusty_rose',    weight: 4,  bg: '#d2a39c', pattern: 'scribble',   rarity: 'uncommon', tone: true },
    { id: 'black_splat',   weight: 5,  bg: '#0a0a0a', pattern: 'splatter',   rarity: 'rare' },
    { id: 'bottle_green',  weight: 3,  bg: '#1e3a2f', pattern: 'wash',       rarity: 'rare', tone: true },
    { id: 'black_clean',   weight: 4,  bg: '#0d0d0d', pattern: 'none',       rarity: 'rare' },
    { id: 'ink_navy',      weight: 4,  bg: '#1c2640', pattern: 'stars',      rarity: 'rare', tone: true },
    { id: 'grey_wash',     weight: 4,  bg: '#888888', pattern: 'wash',       rarity: 'rare' },
    { id: 'terracotta',    weight: 4,  bg: '#c7745a', pattern: 'wash',       rarity: 'rare', tone: true },
    { id: 'chaos',         weight: 4,  bg: '#f5f5f5', pattern: 'chaos',      rarity: 'rare' },
    // True pure-black options — black_clean/black_splat above are near-black
    // (#0d0d0d/#0a0a0a) but not literally #000000. These two are.
    { id: 'matte_black',       weight: 5, bg: '#000000', pattern: 'none',     rarity: 'rare' },
    { id: 'matte_black_stars', weight: 4, bg: '#000000', pattern: 'stars',    rarity: 'rare' },
    // Pure-black versions of the existing wash/splatter patterns — ink_wash
    // and black_splat above are near-black (#1a1a1a / #0a0a0a) but not #000000.
    { id: 'matte_black_wash',  weight: 4, bg: '#000000', pattern: 'wash',     rarity: 'rare' },
    { id: 'matte_black_splat', weight: 4, bg: '#000000', pattern: 'splatter', rarity: 'rare' },
    { id: 'matte_black_red_stars', weight: 3, bg: '#000000', pattern: 'red_stars', rarity: 'rare' }
  ],
  headShape: [
    // v3 polish: the cone shape takes part of angular's weight and sits right after it, so pieces
    // outside that slot keep their head. The rare abstract shape is now a faceted shard with inked joints.
    { id: 'round',      weight: 26, rarity: 'common' },
    { id: 'oval',       weight: 22, rarity: 'common' },
    { id: 'square',     weight: 18, rarity: 'common' },
    { id: 'angular',    weight: 8,  rarity: 'uncommon' },
    { id: 'cone',       weight: 6,  rarity: 'uncommon' }, // crown tapers to a point
    { id: 'skull',      weight: 12, rarity: 'uncommon' },
    { id: 'elongated',  weight: 10, rarity: 'uncommon' },
    { id: 'wide',       weight: 8,  rarity: 'rare' },
    { id: 'sunken',     weight: 6,  rarity: 'rare' },
    { id: 'abstract',   weight: 4,  rarity: 'rare' }      // faceted shard
  ],
  headFill: [
    { id: 'outline',      weight: 30, rarity: 'common' },
    { id: 'light_shade',  weight: 26, rarity: 'common' },
    { id: 'hatch_shade',  weight: 20, rarity: 'common' },
    { id: 'heavy_shade',  weight: 14, rarity: 'uncommon' },
    { id: 'ink_black',    weight: 8,  rarity: 'rare' },
    { id: 'splatter',     weight: 4,  rarity: 'rare' }
  ],
  hair: [
    { id: 'none',        weight: 14, rarity: 'common' },
    { id: 'short_messy', weight: 16, rarity: 'common' },
    { id: 'spiky',       weight: 14, rarity: 'common', retired: true }, // removed: too pointy. Same as mohawk below
    { id: 'mohawk',      weight: 12, rarity: 'uncommon', retired: true }, // removed: never drawn; fixHair() re-rolls this slot (kept so other seeds don't move)
    { id: 'long_wild',   weight: 12, rarity: 'uncommon' },
    { id: 'dreads',      weight: 10, rarity: 'uncommon' },
    { id: 'bush',        weight: 8,  rarity: 'uncommon' },
    { id: 'bandana',     weight: 6,  rarity: 'rare' },
    { id: 'horns',       weight: 4,  rarity: 'rare' },
    { id: 'horns_red',   weight: 3,  rarity: 'rare' },
    { id: 'tentacles',   weight: 2,  rarity: 'rare' }
  ],
  eyeColor: [
    { id: 'black',  weight: 38, hex: '#111111', glow: '#444444', rarity: 'common' },
    { id: 'blue',   weight: 32, hex: '#4a6cff', glow: '#6f8eff', rarity: 'uncommon' },
    { id: 'orange', weight: 22, hex: '#f7931a', glow: '#ffb347', rarity: 'uncommon' },
    { id: 'green',  weight: 20, hex: '#2ecc40', glow: '#3cff58', rarity: 'uncommon' },
    { id: 'red',    weight: 10, hex: '#e63e3e', glow: '#ff4f4f', rarity: 'rare' },
    { id: 'white',  weight: 6,  hex: '#ffffff', glow: '#ffffff', rarity: 'rare' },
    { id: 'purple', weight: 8,  hex: '#9b3df5', glow: '#b77cfb', rarity: 'rare' }
  ],
  eyeStyle: [
    { id: 'starburst',     weight: 42, rarity: 'common' },
    { id: 'round',         weight: 22, rarity: 'common' },
    { id: 'starburst_lg',  weight: 16, rarity: 'uncommon' },
    { id: 'hollow_star',   weight: 12, rarity: 'uncommon' },
    { id: 'hollow_socket', weight: 8,  rarity: 'uncommon' },
    { id: 'x_eyes',        weight: 10, rarity: 'rare' },
    { id: 'glare',         weight: 0,  rarity: 'uncommon', look: 'evil' },
    { id: 'serpent',       weight: 0,  rarity: 'uncommon', look: 'evil' },
    { id: 'bleeding',      weight: 0,  rarity: 'uncommon', look: 'scary' },
    { id: 'void_stare',    weight: 0,  rarity: 'uncommon', look: 'scary' },
    { id: 'spiral',        weight: 6,  rarity: 'rare' }
  ],
  mouth: [
    { id: 'flat',       weight: 18, rarity: 'common' },
    { id: 'grin',       weight: 12, rarity: 'common' },  // was 20: it showed up on too many faces
    { id: 'stitched',   weight: 12, rarity: 'uncommon' },
    { id: 'snarl',      weight: 10, rarity: 'uncommon' },
    { id: 'fangs',      weight: 6,  rarity: 'rare' },
    // v3.4 mouths (single-ink line work, like the rest of the face)
    { id: 'smirk',      weight: 12, rarity: 'common' },
    { id: 'frown',      weight: 10, rarity: 'common' },
    { id: 'wobbly',     weight: 8,  rarity: 'uncommon' },
    { id: 'tongue',     weight: 5,  rarity: 'rare' },
    { id: 'pout',       weight: 8,  rarity: 'uncommon' },
    { id: 'buck_tooth', weight: 7,  rarity: 'uncommon' },
    { id: 'jagged_grin', weight: 0, rarity: 'uncommon', look: 'evil' },
    { id: 'clenched_teeth', weight: 0, rarity: 'uncommon', look: 'evil' },
    { id: 'scream',     weight: 0,  rarity: 'uncommon', look: 'scary' },
    { id: 'sewn_smile', weight: 0,  rarity: 'uncommon', look: 'scary' },
    { id: 'drool',      weight: 5,  rarity: 'rare' },
    // retired v3.3: mouthless faces read unfinished. The roll slot stays (so no other trait moves);
    // a 'none' roll is swapped for a real mouth by fixMouth()
    { id: 'none',       weight: 4,  rarity: 'rare', retired: true }
  ],
  clothing: [
    { id: 'none',        weight: 16, rarity: 'common' },
    { id: 'tshirt',      weight: 20, rarity: 'common' },
    { id: 'collar',      weight: 16, rarity: 'common' },
    { id: 'scarf',       weight: 14, rarity: 'uncommon' },
    { id: 'suit',        weight: 10, rarity: 'uncommon' },
    { id: 'tank',        weight: 8,  rarity: 'uncommon' },
    { id: 'chains',      weight: 6,  rarity: 'rare' },
    { id: 'armor',       weight: 4,  rarity: 'rare' },
    // "_classic" variants: identical silhouette/logic to the base trait above,
    // rendered with the original pre-rework straight-line primitives instead
    // of the newer bezier-smoothed ones — both body styles kept as separate,
    // independently selectable options rather than one replacing the other.
    { id: 'none_classic',    weight: 16, rarity: 'common' },
    { id: 'tshirt_classic',  weight: 20, rarity: 'common' },
    { id: 'collar_classic',  weight: 16, rarity: 'common' },
    { id: 'scarf_classic',   weight: 14, rarity: 'uncommon' },
    { id: 'suit_classic',    weight: 10, rarity: 'uncommon' },
    { id: 'tank_classic',    weight: 8,  rarity: 'uncommon' },
    { id: 'chains_classic',  weight: 6,  rarity: 'rare' },
    { id: 'armor_classic',   weight: 4,  rarity: 'rare' }
  ],
  accessory: [
    { id: 'none',         weight: 30, rarity: 'common' },
    { id: 'glasses',      weight: 20, rarity: 'common' },
    { id: 'scar',         weight: 12, rarity: 'uncommon' },
    // four earring styles share the original earring's slot and weight (4+2+2+2 = 10), so every
    // non-earring piece keeps exactly the accessory it had before for the same seed
    { id: 'earring',      weight: 4,  rarity: 'uncommon' },
    { id: 'stud',         weight: 2,  rarity: 'uncommon' },
    { id: 'double_hoop',  weight: 2,  rarity: 'uncommon' },
    { id: 'cross_earring', weight: 2, rarity: 'uncommon' },
    { id: 'nose_ring',    weight: 8,  rarity: 'uncommon' },
    { id: 'tattoo_face',  weight: 6,  rarity: 'rare' },
    { id: 'graffiti_tag', weight: 4,  rarity: 'rare' }
  ],
  // 'odd' tag lettering: ~40% of all pieces (graffiti_tag accessories always carry it).
  // Written ODD on 1/1s, odd on everything else.
  // body build (v3.2): shoulder shape under the head. Rolled on its own seeded stream (like tag),
  // so adding it changed no other trait on any existing seed.
  build: [
    { id: 'soft',  weight: 50, rarity: 'common' },
    { id: 'round', weight: 30, rarity: 'uncommon' },
    { id: 'boxy',  weight: 20, rarity: 'rare' }
  ],
  // v3 polish (each rolled on its own seeded stream, like tag/build, so no older trait moves):
  // an odd feature and a rare aura
  feature: [
    { id: 'none',          weight: 85, rarity: 'common' },
    { id: 'pointy_ears',   weight: 12, rarity: 'uncommon' },
    { id: 'twin_antennae', weight: 3,  rarity: 'rare' }  // two stalks tipped with starbursts
  ],
  // scarf colour: only scarf pieces carry one (everyone else reads 'none'); own seeded stream
  scarfColor: [
    { id: 'none',    weight: 0,  hex: null,      rarity: 'common', retired: true },
    { id: 'brick',   weight: 26, hex: '#b8432f', rarity: 'common' },
    { id: 'mustard', weight: 22, hex: '#d4a02c', rarity: 'common' },
    { id: 'teal',    weight: 20, hex: '#2a8c86', rarity: 'uncommon' },
    { id: 'cobalt',  weight: 18, hex: '#3b5bbf', rarity: 'uncommon' },
    { id: 'plum',    weight: 14, hex: '#7b3f8c', rarity: 'rare' }
  ],
  // scarf style: only scarf pieces carry one (everyone else reads 'none'); own seeded stream, so adding it
  // changed no other trait on any piece
  scarfStyle: [
    { id: 'none',      weight: 0,  rarity: 'common', retired: true },
    { id: 'knotted',   weight: 60, rarity: 'common' },     // the band with a knot and one tail
    { id: 'long_wrap', weight: 40, rarity: 'uncommon' }    // a chunky double wrap with two long fringed tails
  ],
  // mood: how a character moves when animated (stills never change). Own seeded stream, so adding it changed
  // no other trait on any piece. It picks the head moves, blink rhythm, glances, brow lift and overall tempo.
  mood: [
    { id: 'calm',    weight: 30, rarity: 'common' },     // slow sways and nods, easy blinks
    { id: 'curious', weight: 24, rarity: 'common' },     // tilts, leans in, looks around, glances side to side
    { id: 'sleepy',  weight: 18, rarity: 'uncommon' },   // heavy lids, slow drowsy nods, long blinks
    { id: 'jittery', weight: 16, rarity: 'uncommon' },   // quick darting eyes, double blinks, everything a bit faster
    { id: 'shy',     weight: 12, rarity: 'rare' }        // small movements, peeks, keeps glancing down and away
  ],
  // moment: a small thing that happens once in every 6 s loop when animated (stills never change). Own seeded stream.
  moment: [
    { id: 'none',    weight: 56, rarity: 'common' },
    { id: 'wink',    weight: 12, rarity: 'uncommon' },   // one eye closes for a beat
    { id: 'gasp',    weight: 11, rarity: 'uncommon' },   // eyes pop wide, brows jump
    { id: 'yawn',    weight: 11, rarity: 'uncommon' },   // mouth opens into a round O (the usual mouth hides), eyes squeeze
    { id: 'sparkle', weight: 10, rarity: 'rare', retired: true, becomes: 'none' }   // retired: its spark landed on the head
  ],
  // pose: how the character sits in the frame. 'front' is the classic centred bust (every piece drawn before this
  // trait keeps exactly that); the others tilt the head, move the figure off-centre, or crop in close.
  // Own seeded stream, so adding it changed no other trait on any piece.
  pose: [
    { id: 'front',      weight: 55, rarity: 'common' },
    { id: 'tilt',       weight: 15, rarity: 'common' },     // head cocked to one side
    // off_centre and lean are retired: they pushed the figure to one side of the frame, which read as lopsided.
    // Their weights stay so every other piece keeps its pose; a draw that lands on one becomes front / tilt instead.
    { id: 'off_centre', weight: 12, rarity: 'uncommon', retired: true, becomes: 'front' },
    { id: 'close_up',   weight: 10, rarity: 'uncommon' },   // cropped in tight on the face
    { id: 'lean',       weight: 8,  rarity: 'rare', retired: true, becomes: 'tilt' }
  ],
  // aura: only ever on rare draws, and guaranteed when a piece stacks several rare traits, so a rare
  // combination looks different at a glance. gilded is 1/1-only.
  aura: [
    { id: 'none',   weight: 97, rarity: 'common' },
    { id: 'cosmic', weight: 3,  rarity: 'rare' },
    { id: 'gilded', weight: 1,  rarity: 'rare' }
  ],
  tag: [
    { id: 'none', weight: 63, rarity: 'common' },
    { id: 'odd',  weight: 37, rarity: 'uncommon' }
  ],
  expression: [
    { id: 'neutral',   weight: 28, rarity: 'common' },
    { id: 'menacing',  weight: 22, rarity: 'common' },
    { id: 'goofy',     weight: 18, rarity: 'common' },
    { id: 'angry',     weight: 14, rarity: 'uncommon' },
    { id: 'dead',      weight: 10, rarity: 'uncommon' },
    { id: 'wicked',    weight: 0,  rarity: 'uncommon', look: 'evil' },
    { id: 'haunted',   weight: 0,  rarity: 'uncommon', look: 'scary' },
    { id: 'ecstatic',  weight: 8,  rarity: 'rare' }
  ],
  inkStyle: [
    { id: 'clean_line',  weight: 30, rarity: 'common' },
    { id: 'sketchy',     weight: 28, rarity: 'common' },
    { id: 'heavy_ink',   weight: 20, rarity: 'uncommon' },
    { id: 'loose',       weight: 14, rarity: 'uncommon' },
    { id: 'chaotic',     weight: 8,  rarity: 'rare' }
  ]
};

const TIER_FALLBACK = {
  common:   ['common', 'uncommon', 'rare'],
  uncommon: ['uncommon', 'rare', 'common'],
  rare:     ['rare', 'uncommon', 'common']
};
function pickByRarity(rng, pool, tier) {
  if (!tier || tier === 'any') return weightedPick(rng, pool);
  const order = TIER_FALLBACK[tier] || ['common','uncommon','rare'];
  for (const t of order) {
    const sub = pool.filter(p => p.rarity === t);
    if (sub.length) return weightedPick(rng, sub);
  }
  return weightedPick(rng, pool);
}

// ---------- drawing helpers ----------
function rj(rng, v=2) { return (rng()-0.5)*v*2; }

// smoothPath: turns a sequence of (jittered) points into a single cubic-
// bezier path (Catmull-Rom -> bezier) instead of straight polyline joins —
// the core line-quality upgrade. A jittered point set now reads as a
// confident inked curve rather than a faceted polygon. `closed` wraps the
// curve back to the first point (used for every filled/outlined shape).
function smoothPath(pts, closed) {
  if (pts.length < 2) return '';
  const n = pts.length;
  const get = i => closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = get(i-1), p1 = get(i), p2 = get(i+1), p3 = get(i+2);
    const c1x = p1[0] + (p2[0]-p0[0])/6, c1y = p1[1] + (p2[1]-p0[1])/6;
    const c2x = p2[0] - (p3[0]-p1[0])/6, c2y = p2[1] - (p3[1]-p1[1])/6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  if (closed) d += ' Z';
  return d;
}

// Perceived brightness of a hex color (0-255). Used for contrast safety
// checks — e.g. making sure light text never lands on a light background.
function hexLuma(hex) {
  const h = hex.replace('#','');
  const r = parseInt(h.substring(0,2),16), g = parseInt(h.substring(2,4),16), b = parseInt(h.substring(4,6),16);
  return 0.299*r + 0.587*g + 0.114*b;
}

function roughPath(pts, rng, jit=1.5) {
  const jp = pts.map(([x,y]) => [x+rj(rng,jit), y+rj(rng,jit)]);
  return smoothPath(jp, true);
}

function roughLine(x1,y1,x2,y2,rng,w=2) {
  // Two independently-jittered control points instead of one symmetric
  // midpoint bump — reads as a natural hand-wobbled S-curve rather than a
  // single uniform bow.
  const dx=x2-x1, dy=y2-y1;
  const c1x=x1+dx*0.33+rj(rng,w), c1y=y1+dy*0.33+rj(rng,w);
  const c2x=x1+dx*0.67+rj(rng,w), c2y=y1+dy*0.67+rj(rng,w);
  return `M${x1.toFixed(1)},${y1.toFixed(1)} C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
}

// Hand-inked lettering for the 'odd' / 'ODD' tag: each letter is a wobbly brush stroke with a faint
// second ink pass, drawn as vector paths (no font, so it looks identical on every device).
function handLettering(word,cx,baseY,color,rng,rot,sc,solid){
  sc = sc || 1.45;
  const j=(v)=>(rng()-0.5)*v;
  const glyphs=[]; let w=0;
  for(const ch of word){
    const up=ch===ch.toUpperCase();
    const h=up?15:10, adv=ch.toLowerCase()==='o'?(up?13:10):(up?12:11);
    glyphs.push({ch,up,h,x:w}); w+=adv+2;
  }
  let d='';
  for(const g of glyphs){
    const x=cx-w/2+g.x, y=baseY+j(1.2);
    if(g.ch.toLowerCase()==='o'){
      const rx=g.up?5.6:4.4, ry=g.up?7.4:4.9, ox=x+rx+0.5, oy=y-ry;
      d+=`M${(ox+rx*0.2).toFixed(1)},${(oy-ry).toFixed(1)} C${(ox+rx*1.25+j(1)).toFixed(1)},${(oy-ry+j(1)).toFixed(1)} ${(ox+rx*1.2+j(1)).toFixed(1)},${(oy+ry+j(1)).toFixed(1)} ${(ox).toFixed(1)},${(oy+ry).toFixed(1)} C${(ox-rx*1.3+j(1)).toFixed(1)},${(oy+ry+j(1)).toFixed(1)} ${(ox-rx*1.2+j(1)).toFixed(1)},${(oy-ry*1.1+j(1)).toFixed(1)} ${(ox+rx*0.45+j(1)).toFixed(1)},${(oy-ry*0.95).toFixed(1)} `;
    } else if(g.up){ // D
      const top=y-g.h;
      d+=`M${(x+1+j(0.8)).toFixed(1)},${(top).toFixed(1)} L${(x+1.4+j(0.8)).toFixed(1)},${(y).toFixed(1)} `;
      d+=`M${(x).toFixed(1)},${(top+0.5).toFixed(1)} C${(x+11+j(1.5)).toFixed(1)},${(top-1+j(1)).toFixed(1)} ${(x+12+j(1.5)).toFixed(1)},${(y+1+j(1)).toFixed(1)} ${(x+0.5).toFixed(1)},${(y-0.3).toFixed(1)} `;
    } else { // d
      const rx=4.2, ry=4.8, ox=x+rx, oy=y-ry;
      d+=`M${(ox+rx).toFixed(1)},${(oy-ry*0.6).toFixed(1)} C${(ox+rx*0.2).toFixed(1)},${(oy-ry*1.3+j(1)).toFixed(1)} ${(ox-rx*1.4+j(1)).toFixed(1)},${(oy-ry*0.4).toFixed(1)} ${(ox-rx*0.6).toFixed(1)},${(oy+ry*0.9).toFixed(1)} C${(ox+rx*0.3).toFixed(1)},${(oy+ry*1.5+j(1)).toFixed(1)} ${(ox+rx*1.1).toFixed(1)},${(oy+ry*0.4).toFixed(1)} ${(ox+rx).toFixed(1)},${(oy).toFixed(1)} `;
      d+=`M${(ox+rx+0.3+j(0.6)).toFixed(1)},${(y-15.5).toFixed(1)} Q${(ox+rx+1.2+j(1)).toFixed(1)},${(y-7).toFixed(1)} ${(ox+rx+0.6).toFixed(1)},${(y+0.4).toFixed(1)} `;
    }
  }
  const tr=`rotate(${(rot||0).toFixed(1)} ${cx.toFixed(1)} ${baseY.toFixed(1)}) translate(${cx.toFixed(1)} ${baseY.toFixed(1)}) scale(${sc}) translate(${(-cx).toFixed(1)} ${(-baseY).toFixed(1)})`;
  return `<g transform="${tr}" fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round">`
    + `<path d="${d}" stroke-width="${solid ? 3 : 2.5}" opacity="${solid ? 1 : 0.85}"/>`
    + `<path d="${d}" stroke-width="1" opacity="0.35" transform="translate(0.8 0.6)"/></g>`;
}

function roughEllipse(cx,cy,rx,ry,rng,segs=20,jit=1.5) {
  const pts=[];
  for(let i=0;i<segs;i++){
    const a=(i/segs)*Math.PI*2;
    pts.push([cx+Math.cos(a)*rx+rj(rng,jit), cy+Math.sin(a)*ry+rj(rng,jit)]);
  }
  return smoothPath(pts, true);
}

function roughRect(x,y,w,h,rng,jit=1.5) {
  return roughPath([[x,y],[x+w,y],[x+w,y+h],[x,y+h]], rng, jit);
}

// ---------- "classic" primitives (original pre-rework straight-line style) ----------
// Kept alongside the smoothed versions above so every clothing trait can offer
// BOTH body-rendering styles as separate, selectable options: the original
// straight-polyline/quadratic-bump look ("_classic" trait ids) and the newer
// bezier-smoothed organic look (the base trait ids). Nothing else about a
// classic piece changes — same silhouette, same trait logic — only the line
// quality reverts to the original technique.
function roughPathClassic(pts, rng, jit=1.5) {
  return 'M'+pts.map(([x,y])=>`${(x+rj(rng,jit)).toFixed(1)},${(y+rj(rng,jit)).toFixed(1)}`).join('L')+'Z';
}
function roughLineClassic(x1,y1,x2,y2,rng,w=2) {
  const mx=(x1+x2)/2+rj(rng,w), my=(y1+y2)/2+rj(rng,w);
  return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
}
function roughEllipseClassic(cx,cy,rx,ry,rng,segs=20,jit=1.5) {
  const pts=[];
  for(let i=0;i<=segs;i++){
    const a=(i/segs)*Math.PI*2;
    pts.push(`${(cx+Math.cos(a)*rx+rj(rng,jit)).toFixed(1)},${(cy+Math.sin(a)*ry+rj(rng,jit)).toFixed(1)}`);
  }
  return 'M'+pts.join('L')+'Z';
}
function roughRectClassic(x,y,w,h,rng,jit=1.5) {
  return roughPathClassic([[x,y],[x+w,y],[x+w,y+h],[x,y+h]], rng, jit);
}

function hatchLines(x,y,w,h,rng,step=8,angle=45,op=0.2) {
  const rad=angle*Math.PI/180, W=w+h, cx2=x+w/2, cy2=y+h/2;
  let d='';
  for(let i=-W;i<W;i+=step+(rng()-0.5)*step*0.3){
    const x1=cx2+i*Math.cos(rad)-W*Math.sin(rad), y1=cy2+i*Math.sin(rad)+W*Math.cos(rad);
    const x2=cx2+i*Math.cos(rad)+W*Math.sin(rad), y2=cy2+i*Math.sin(rad)-W*Math.cos(rad);
    if(rng()>0.08) d+=`M${x1.toFixed(1)},${y1.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  return d;
}

// formHatch: hatch-line density/weight/opacity falls off with distance from
// a fixed light-source point instead of being uniform, so the result reads
// as real dimensional shading — a lit side that stays mostly bare and a
// shadowed side that goes dense — rather than flat, randomly-scattered
// noise. Lines are bucketed into 3 opacity/weight tiers by how far into
// shadow they fall (cheap equivalent of a per-line gradient).
function formHatch(x,y,w,h,rng,step,angle,ink,lightX,lightY,maxDist,baseOp,swBase) {
  const rad=angle*Math.PI/180, W=w+h, cx2=x+w/2, cy2=y+h/2;
  const buckets=['','',''];
  for(let i=-W;i<W;i+=step+(rng()-0.5)*step*0.3){
    const x1=cx2+i*Math.cos(rad)-W*Math.sin(rad), y1=cy2+i*Math.sin(rad)+W*Math.cos(rad);
    const x2=cx2+i*Math.cos(rad)+W*Math.sin(rad), y2=cy2+i*Math.sin(rad)-W*Math.cos(rad);
    const mx=(x1+x2)/2, my=(y1+y2)/2;
    const dist=Math.hypot(mx-lightX,my-lightY);
    const shade=Math.min(1,dist/maxDist); // 0 = lit, 1 = deep shadow
    const keepP=0.15+shade*0.8; // lit side: sparse. shadow side: near-solid.
    if(rng()>keepP) continue;
    const b = shade<0.4 ? 0 : shade<0.7 ? 1 : 2;
    buckets[b]+=`M${x1.toFixed(1)},${y1.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  const opac=[baseOp*0.35, baseOp*0.85, Math.min(0.9,baseOp*1.4)];
  const sw=[swBase*0.8, swBase, swBase*1.15];
  let out='';
  for(let b=0;b<3;b++) if(buckets[b]) out+=`<path d="${buckets[b]}" stroke="${ink}" stroke-width="${sw[b].toFixed(2)}" fill="none" opacity="${opac[b].toFixed(2)}"/>`;
  return out;
}

// ---------- starburst eye (the signature trait) ----------
// Wraps an eye's markup in SMIL motion matching its shape. animOpts carries
// shared timing (blinkDur/Phase, pulseDur/Phase, spinDur/Dir) computed ONCE
// per piece so the left and right eye animate in sync instead of drifting
// independently. Returns `inner` unchanged when animation is off.
// blink by mood: easy (one quick blink), heavy (sleepy half-closed lids, slow long blink), double (two in a row)
function blinkShape(kind, at) {
  const k = (v) => (+v).toFixed(3);
  if (kind === 'heavy') return 'values="1,0.62;1,0.62;1,0.1;1,0.1;1,0.62;1,0.62" keyTimes="0;' + k(Math.min(at, 0.7)) + ';' + k(Math.min(at, 0.7) + 0.08) + ';' + k(Math.min(at, 0.7) + 0.2) + ';' + k(Math.min(at, 0.7) + 0.26) + ';1"';
  if (kind === 'double') { const a = Math.min(at, 0.84); return 'values="1,1;1,1;1,0.1;1,1;1,0.1;1,1;1,1" keyTimes="0;' + k(a) + ';' + k(a + 0.03) + ';' + k(a + 0.06) + ';' + k(a + 0.09) + ';' + k(a + 0.12) + ';1"'; }
  return at > 0.5 ? 'values="1,1;1,1;1,0.1;1,1;1,1" keyTimes="0;0.9;0.94;0.98;1"' : 'values="1,1;1,1;1,0.08;1,1;1,1" keyTimes="0;0.44;0.5;0.56;1"';
}
// the blink is an eyelid: the eye is wiped away from the top down (a clip, so nothing is painted over the face and
// it matches every skin, shading and starry head), with a lid line riding the edge, and the closed eye reads as a
// soft curved line. The eye itself never squashes (squeezing spinning spirals flat turned them into tilted slits).
// Sleepy pieces rest with heavy half-closed lids.
function eyeBlink(body, cx, cy, r, animOpts) {
  // exact stop-motion frames on the 6 s loop (already discrete, so the frame snapper leaves them alone): a crisp
  // blink is half / shut / shut / half; jittery pieces blink twice; sleepy ones rest heavy-lidded and close fully
  const F = 1 / (STOP_FPS * LOOP_SEC), at = Math.round((0.1 + Math.min(1, (+animOpts.blinkPhase || 0) / 3) * 0.7) / F) * F;
  const kind = animOpts.blinkKind, rest = kind === 'heavy' ? 0.4 : 0;
  const one = kind === 'heavy' ? [[0, 0.7], [1, 1], [4, 0.7], [5, rest]] : [[0, 0.5], [1, 1], [3, 0.5], [4, 0]];
  const steps = [[0, rest]].concat(one.map(([k, c]) => [at + k * F, c]));
  if (kind === 'double') one.forEach(([k, c]) => steps.push([at + (k + 7) * F, c]));
  const cov = steps.map((x) => x[1]), kt = steps.map((x) => (+x[0]).toFixed(4)).join(';');
  const id = (animOpts.idp || 'e') + 'l' + (animOpts.n = (animOpts.n || 0) + 1);
  const ink = animOpts.lidInk || '#e8e8e8';
  // Each pose is its own group, switched on and off by opacity. The clips never animate: a page can hold this piece
  // twice (gallery tile + viewer), url(#id) then finds the first copy's clip, and a moving clip would follow that
  // copy's clock, so the lid line landed on a wide open eye. A still clip is identical in every copy.
  const pose = (c, inner) => { const on = cov.map((v) => (v === c ? 1 : 0));
    return `<g opacity="${on[0]}"><animate attributeName="opacity" values="${on.join(';')}" keyTimes="${kt}" calcMode="discrete" dur="${LOOP_SEC}s" repeatCount="indefinite" data-exact="1"/>${inner}</g>`; };
  return [...new Set(cov)].map((c) => {
    if (c <= 0) return pose(c, body);
    if (c >= 1) return pose(c, shutLid(cx, cy, r, ink));
    return pose(c, halfLid(body, cx, cy, r, c, ink, id + 'p' + Math.round(c * 100)));
  }).join('');
}
function shutLid(cx, cy, r, ink) {
  const f = (v) => (+v).toFixed(1);
  return `<path d="M${f(cx - r * 0.85)},${f(cy + 1)} Q${cx},${f(cy + r * 0.55)} ${f(cx + r * 0.85)},${f(cy + 1)}" stroke="${ink}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
}
// the eye with its top part (cover 0..1) hidden by a still clip with a softly arched edge. No line along the edge:
// sleepy pieces rest like this, and a drawn line there read as a second pair of brows.
function halfLid(body, cx, cy, r, cover, ink, id) {
  const f = (v) => (+v).toFixed(1), R = r + 10, y = cy - R + cover * 2 * R, x0 = cx - R, x1 = cx + R, d = r * 0.3;
  return `<clipPath id="${id}"><path d="M${f(x0)},${f(y + d)} Q${f(cx)},${f(y - d)} ${f(x1)},${f(y + d)} V${f(cy + R + 30)} H${f(x0)} Z"/></clipPath><g clip-path="url(#${id})">${body}</g>`;
}
function wrapEyeAnim(inner, style, cx, cy, animOpts, r) {
  if (!animOpts || !animOpts.animate) return inner;
  const { pulseDur, pulsePhase, spinDur, spinDir } = animOpts;
  let body;
  if (style === 'spiral') body = `<g><animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="${(spinDir*360).toFixed(0)} ${cx} ${cy}" dur="${spinDur}s" repeatCount="indefinite"/>${inner}</g>`;
  else if (style === 'round') body = inner;
  else if (style === 'x_eyes') body = `<g opacity="1"><animate attributeName="opacity" values="1;0.5;1" dur="${pulseDur}s" begin="-${pulsePhase}s" repeatCount="indefinite"/>${inner}</g>`;
  // starburst / starburst_lg / hollow_star / hollow_socket: gentle breathing pulse
  else body = `<g transform="translate(${cx},${cy})"><animateTransform attributeName="transform" type="scale" additive="sum" values="1;1.06;1" dur="${pulseDur}s" begin="-${pulsePhase}s" repeatCount="indefinite"/><g transform="translate(${-cx},${-cy})">${inner}</g></g>`;
  // a contrast socket behind the eye (when the eye would vanish into the head) closes with the eye
  body = ((animOpts.sockets && animOpts.sockets[cx]) || '') + body;
  return eyeBlink(body, cx, cy, r || 12, Object.assign(animOpts, { blinkAt: style === 'round' ? 0.44 : 0.9 }));
}

function starburstEye(cx,cy,r,spikes,eyeColor,eyeGlow,rng,hollow=false,style='starburst',ink='#e8e8e8',animOpts=null,side=1) {
  let out='';
  const dull=eyeColor==='#111111', f1=(v)=>v.toFixed(1), at=(x,y)=>f1(cx+x*side)+','+f1(cy+y); // side: +x points to the nose
  if(style==='bleeding'||style==='void_stare'){
    // a torn black pit with a small light far inside. Bleeding eyes run down the cheek; the streaks sit outside the
    // eyelid, so a blink never hides them
    const R=style==='void_stare'?r+5:r+1, n=14; let d='', run='';
    for(let i=0;i<n;i++){ const a=Math.PI*2*i/n, q=R*(0.9+rng()*0.2); d+=(i?' L':'M')+f1(cx+Math.cos(a)*q)+','+f1(cy+Math.sin(a)*q*1.06); }
    if(style==='bleeding') [[-7,2.6],[0,3.6],[6,2.4]].forEach(([x,w],i)=>{
      const y0=cy+R*0.55, L=(i===1?25:13)+rng()*9, x0=cx+x+(rng()-0.5)*2, x1=x0+(rng()-0.5)*3;
      run+='<path d="M'+f1(x0-w/2)+','+f1(y0)+' L'+f1(x1-w*0.4)+','+f1(y0+L)+' a'+f1(w*0.72)+','+f1(w*0.72)+' 0 1 0 '+f1(w*0.8)+',0 L'+f1(x0+w/2)+','+f1(y0)+' Z" fill="#b3121d"/>'; });
    out+='<path d="'+d+' Z" fill="#050505" stroke="'+ink+'" stroke-width="1.6" stroke-linejoin="round"/>';
    const c=dull?'#ffffff':eyeGlow, p=style==='void_stare'?2.6:3.6;
    out+='<circle cx="'+cx+'" cy="'+cy+'" r="'+f1(p*2.6)+'" fill="'+(dull?'#ffffff':eyeGlow)+'" opacity="0.28"/><circle cx="'+cx+'" cy="'+cy+'" r="'+p+'" fill="'+c+'"/><circle cx="'+f1(cx-p*0.2)+'" cy="'+f1(cy-p*0.2)+'" r="'+f1(p*0.4)+'" fill="#ffffff"/>';
    return run+wrapEyeAnim(out, style, cx, cy, animOpts, R);
  }
  if(style==='glare'||style==='serpent'){
    const lid=dull?ink:'#0a0a0a', c=dull?'#0a0a0a':eyeColor, e=r*1.18;
    out+='<circle cx="'+cx+'" cy="'+cy+'" r="'+f1(r+6)+'" fill="'+eyeGlow+'" opacity="0.26"/>';
    // glare: cut across by a heavy lid that drops toward the nose. serpent: a long almond, its outer corner pulled up
    const d=style==='glare' ? 'M'+at(-e,-e*0.62)+' L'+at(e,e*0.12)+' Q'+at(e*0.72,e*0.84)+' '+at(0,e*0.84)+' Q'+at(-e*0.98,e*0.76)+' '+at(-e,-e*0.62)+' Z'
      : 'M'+at(-e*1.12,-e*0.5)+' Q'+at(-e*0.05,-e*0.92)+' '+at(e*1.08,e*0.42)+' Q'+at(-e*0.25,e*0.98)+' '+at(-e*1.12,-e*0.5)+' Z';
    out+='<path d="'+d+'" fill="'+c+'" stroke="'+ink+'" stroke-width="1.6" stroke-linejoin="round"/>';
    if(style==='glare'){ out+='<circle cx="'+f1(cx+side*r*0.16)+'" cy="'+f1(cy+r*0.28)+'" r="'+f1(r*0.25)+'" fill="'+lid+'"/><path d="M'+at(-e*1.08,-e*0.68)+' L'+at(e*1.08,e*0.13)+'" stroke="'+ink+'" stroke-width="3" stroke-linecap="round"/>'; }
    else out+='<path d="M'+f1(cx)+','+f1(cy-r*0.62)+' Q'+f1(cx+r*0.3)+','+f1(cy)+' '+f1(cx)+','+f1(cy+r*0.64)+' Q'+f1(cx-r*0.3)+','+f1(cy)+' '+f1(cx)+','+f1(cy-r*0.62)+' Z" fill="'+lid+'"/>';
    return wrapEyeAnim(out, style, cx, cy, animOpts, r);
  }
  const glowR=r+5;
  out+=`<circle cx="${cx}" cy="${cy}" r="${glowR+3}" fill="${eyeGlow}" opacity="0.15"/>`;
  out+=`<circle cx="${cx}" cy="${cy}" r="${glowR}" fill="${eyeGlow}" opacity="0.25"/>`;
  if(style==='spiral'){
    for(let i=0;i<3;i++){
      const rr=r*(1-i*0.28);
      out+=`<path d="${roughEllipse(cx,cy,rr,rr*0.85,rng,14,1)}" fill="none" stroke="${eyeColor}" stroke-width="1.5"/>`;
    }
    out+=`<circle cx="${cx}" cy="${cy}" r="${r*0.2}" fill="${eyeColor}"/>`;
    return wrapEyeAnim(out, style, cx, cy, animOpts, r);
  }
  if(style==='x_eyes'){
    const w=r*0.9, sw=r*0.38;
    out+=`<line x1="${(cx-w).toFixed(1)}" y1="${(cy-w).toFixed(1)}" x2="${(cx+w).toFixed(1)}" y2="${(cy+w).toFixed(1)}" stroke="${eyeColor}" stroke-width="${sw.toFixed(1)}" stroke-linecap="round"/>`;
    out+=`<line x1="${(cx+w).toFixed(1)}" y1="${(cy-w).toFixed(1)}" x2="${(cx-w).toFixed(1)}" y2="${(cy+w).toFixed(1)}" stroke="${eyeColor}" stroke-width="${sw.toFixed(1)}" stroke-linecap="round"/>`;
    return wrapEyeAnim(out, style, cx, cy, animOpts, r);
  }
  if(style==='round'){
    // Plain glowing round eye — solid disc with a dark pupil. Always gets an
    // ink-colored outline: without it, black eyeColor on a dark background
    // makes the whole eye vanish, since fill alone was the only cue.
    out+=`<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="${eyeColor}" stroke="${ink}" stroke-width="1.2"/>`;
    out+=`<circle cx="${cx}" cy="${cy}" r="${(r*0.32).toFixed(1)}" fill="#0a0a0a"/>`;
    return wrapEyeAnim(out, style, cx, cy, animOpts, r);
  }
  if(style==='hollow_socket'){
    // Hollow eye socket — a dark pit with an ink outline (so its edge is
    // always visible against a same-toned background) and an inner highlight
    // in eyeColor. If eyeColor itself is black, the highlight falls back to
    // the ink color instead so there's always a visible accent in the socket.
    const highlight = eyeColor==='#111111' ? ink : eyeColor;
    out+=`<ellipse cx="${cx}" cy="${(cy+2).toFixed(1)}" rx="${(r+2).toFixed(1)}" ry="${(r+10).toFixed(1)}" fill="#000" stroke="${ink}" stroke-width="1" opacity="0.9"/>`;
    out+=`<ellipse cx="${cx}" cy="${cy}" rx="${(r-2).toFixed(1)}" ry="${(r+6).toFixed(1)}" fill="#1a1a1a"/>`;
    out+=`<ellipse cx="${(cx-r*0.2).toFixed(1)}" cy="${(cy-r*0.4).toFixed(1)}" rx="${(r*0.3).toFixed(1)}" ry="${(r*0.4).toFixed(1)}" fill="${highlight}" opacity="0.55"/>`;
    return wrapEyeAnim(out, style, cx, cy, animOpts, r);
  }
  // starburst: inner circle + radiating spikes
  const innerR = r*0.38;
  let stard='';
  for(let i=0;i<spikes;i++){
    const a=(Math.PI*2/spikes)*i+(rng()-0.5)*0.12;
    const outerR=r*(0.85+rng()*0.3);
    const ax=cx+Math.cos(a)*outerR, ay=cy+Math.sin(a)*outerR;
    const a2=a+Math.PI/spikes;
    const bx=cx+Math.cos(a2)*innerR*0.7, by=cy+Math.sin(a2)*innerR*0.7;
    stard+=`L${ax.toFixed(1)},${ay.toFixed(1)} L${bx.toFixed(1)},${by.toFixed(1)} `;
  }
  const firstA=0, firstX=cx+Math.cos(firstA)*r, firstY=cy+Math.sin(firstA)*r;
  stard=`M${firstX.toFixed(1)},${firstY.toFixed(1)} `+stard+'Z';
  if(hollow){
    out+=`<path d="${stard}" fill="none" stroke="${eyeColor}" stroke-width="1.8" stroke-linejoin="round"/>`;
  } else {
    out+=`<path d="${stard}" fill="${eyeColor}" stroke="none"/>`;
  }
  out+=`<circle cx="${cx}" cy="${cy}" r="${innerR.toFixed(1)}" fill="${eyeColor}"/>`;
  return wrapEyeAnim(out, style, cx, cy, animOpts, r);
}

// ---------- background pattern ----------
function bgPattern(pattern, bg, rng, ink) {
  let out='';
  const W=400,H=480, isDark=hexLuma(bg)<128;   // was a string compare, which misreads coloured hex
  const dotC=isDark?'#ffffff':'#000000';
  if(pattern==='dots'){
    for(let i=0;i<60;i++){
      const x=rng()*W,y=rng()*H,r=rng()*2+0.4;
      out+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${dotC}" opacity="${(rng()*0.25+0.05).toFixed(2)}"/>`;
    }
  } else if(pattern==='hatch'){
    out+=`<path d="${hatchLines(0,0,W,H,rng,12,45)}" stroke="${dotC}" stroke-width="0.5" fill="none" opacity="0.12"/>`;
  } else if(pattern==='crosshatch'){
    out+=`<path d="${hatchLines(0,0,W,H,rng,10,45)}" stroke="${dotC}" stroke-width="0.5" fill="none" opacity="0.10"/>`;
    out+=`<path d="${hatchLines(0,0,W,H,mulberry32(rng()*99999|0),10,135)}" stroke="${dotC}" stroke-width="0.5" fill="none" opacity="0.10"/>`;
  } else if(pattern==='wash'){
    for(let i=0;i<8;i++){
      const x=rng()*W,y=rng()*H,rx=40+rng()*80,ry=20+rng()*50;
      out+=`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${dotC}" opacity="${(rng()*0.12+0.03).toFixed(2)}"/>`;
    }
  } else if(pattern==='splatter'){
    for(let i=0;i<30;i++){
      const x=rng()*W,y=rng()*H,r=rng()*5+0.5;
      out+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${dotC}" opacity="${(rng()*0.4+0.1).toFixed(2)}"/>`;
    }
    for(let i=0;i<8;i++){
      const x=rng()*W,y=rng()*H;
      out+=`<path d="${roughLine(x,y,x+(rng()-0.5)*60,y+(rng()-0.5)*60,rng,5)}" stroke="${dotC}" stroke-width="${(rng()*2+0.5).toFixed(1)}" fill="none" opacity="${(rng()*0.3+0.05).toFixed(2)}"/>`;
    }
  } else if(pattern==='scribble'){
    for(let i=0;i<6;i++){
      const x=rng()*W,y=rng()*H;
      let d=`M${x.toFixed(0)},${y.toFixed(0)}`;
      for(let j=0;j<8;j++) d+=` L${(x+(rng()-0.5)*80).toFixed(0)},${(y+(rng()-0.5)*80).toFixed(0)}`;
      out+=`<path d="${d}" stroke="${dotC}" stroke-width="0.6" fill="none" opacity="0.15"/>`;
    }
  } else if(pattern==='stars'){
    // Sparse, elegant starfield: a handful of small 4-point sparkle marks
    // plus a light scatter of plain dots. Deliberately minimal compared to
    // 'splatter'/'chaos' — this is meant to read as a clean night sky, not noise.
    const sparkleCount=4+Math.floor(rng()*3);
    for(let i=0;i<sparkleCount;i++){
      const x=rng()*W, y=rng()*H*0.9, s=2.5+rng()*3;
      out+=`<path d="M${x.toFixed(1)} ${(y-s).toFixed(1)} L${(x+s*0.28).toFixed(1)} ${(y-s*0.28).toFixed(1)} L${(x+s).toFixed(1)} ${y.toFixed(1)} L${(x+s*0.28).toFixed(1)} ${(y+s*0.28).toFixed(1)} L${x.toFixed(1)} ${(y+s).toFixed(1)} L${(x-s*0.28).toFixed(1)} ${(y+s*0.28).toFixed(1)} L${(x-s).toFixed(1)} ${y.toFixed(1)} L${(x-s*0.28).toFixed(1)} ${(y-s*0.28).toFixed(1)} Z" fill="${dotC}" opacity="${(0.55+rng()*0.35).toFixed(2)}"/>`;
    }
    const dotCount=10+Math.floor(rng()*10);
    for(let i=0;i<dotCount;i++){
      const x=rng()*W, y=rng()*H;
      out+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.5+rng()*0.7).toFixed(1)}" fill="${dotC}" opacity="${(0.3+rng()*0.35).toFixed(2)}"/>`;
    }
  } else if(pattern==='red_stars'){
    // Same sparse starfield layout as 'stars', but the sparkle marks render
    // in red instead of the standard contrast color — the plain scatter dots
    // stay neutral so the red sparkles read as the accent, not the whole sky.
    const redC='#e63e3e';
    const sparkleCount=4+Math.floor(rng()*3);
    for(let i=0;i<sparkleCount;i++){
      const x=rng()*W, y=rng()*H*0.9, s=2.5+rng()*3;
      out+=`<path d="M${x.toFixed(1)} ${(y-s).toFixed(1)} L${(x+s*0.28).toFixed(1)} ${(y-s*0.28).toFixed(1)} L${(x+s).toFixed(1)} ${y.toFixed(1)} L${(x+s*0.28).toFixed(1)} ${(y+s*0.28).toFixed(1)} L${x.toFixed(1)} ${(y+s).toFixed(1)} L${(x-s*0.28).toFixed(1)} ${(y+s*0.28).toFixed(1)} L${(x-s).toFixed(1)} ${y.toFixed(1)} L${(x-s*0.28).toFixed(1)} ${(y-s*0.28).toFixed(1)} Z" fill="${redC}" opacity="${(0.6+rng()*0.35).toFixed(2)}"/>`;
    }
    const dotCount=10+Math.floor(rng()*10);
    for(let i=0;i<dotCount;i++){
      const x=rng()*W, y=rng()*H;
      out+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.5+rng()*0.7).toFixed(1)}" fill="${dotC}" opacity="${(0.3+rng()*0.35).toFixed(2)}"/>`;
    }
  } else if(pattern==='stipple'){
    // ink stipple that thickens toward one corner: one shared tile of random dots, faded out from that
    // corner by a radial mask (thousands of separate dots made these tiles far too heavy)
    const id='st'+((rng()*1e9)>>>0), ox=rng()<0.5?0:W, oy=rng()<0.5?0:H; let d='';
    for(let i=0;i<46;i++){ const x=rng()*97, y=rng()*89, r=0.6+rng()*0.9; d+=`M${(x-r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2*r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2*r).toFixed(1)} 0z`; }
    out+=`<defs><pattern id="${id}" width="97" height="89" patternUnits="userSpaceOnUse"><path d="${d}" fill="${dotC}"/></pattern>`
       + `<radialGradient id="${id}g" gradientUnits="userSpaceOnUse" cx="${ox}" cy="${oy}" r="${(Math.hypot(W,H)*0.85).toFixed(0)}"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="0.55" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`
       + `<mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="url(#${id}g)"/></mask></defs>`;
    out+=`<rect width="${W}" height="${H}" fill="url(#${id})" mask="url(#${id}m)" opacity="0.42"/>`;
  } else if(pattern==='halftone'){
    // newsprint halftone: one shared dot <pattern> faded in diagonal bands by a gradient mask
    // (hundreds of separate dots made these tiles 3-4x heavier than any other background)
    const id='ht'+((rng()*1e9)>>>0), ang=(rng()*180).toFixed(0), off=rng();
    const a2=ang*Math.PI/180, ux=Math.cos(a2)*W*0.5, uy=Math.sin(a2)*H*0.5;
    let stops=''; for(let k=0;k<=6;k++){ const t=k/6, v=Math.pow(Math.abs(Math.sin((t+off)*Math.PI*1.6)),2); stops+=`<stop offset="${t.toFixed(2)}" stop-color="#fff" stop-opacity="${(0.15+0.85*v).toFixed(2)}"/>`; }
    out+=`<defs><pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(${ang})"><circle cx="5" cy="5" r="2.1" fill="${dotC}"/><circle cx="0" cy="0" r="1.1" fill="${dotC}"/><circle cx="10" cy="0" r="1.1" fill="${dotC}"/><circle cx="0" cy="10" r="1.1" fill="${dotC}"/><circle cx="10" cy="10" r="1.1" fill="${dotC}"/></pattern>`
       + `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${(W/2-ux).toFixed(0)}" y1="${(H/2-uy).toFixed(0)}" x2="${(W/2+ux).toFixed(0)}" y2="${(H/2+uy).toFixed(0)}">${stops}</linearGradient>`
       + `<mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="url(#${id}g)"/></mask></defs>`;
    out+=`<rect width="${W}" height="${H}" fill="url(#${id})" mask="url(#${id}m)" opacity="0.15"/>`;
  } else if(pattern==='chaos'){
    for(let i=0;i<20;i++){
      const x=rng()*W,y=rng()*H;
      let d=`M${x.toFixed(0)},${y.toFixed(0)}`;
      for(let j=0;j<12;j++) d+=` L${(rng()*W).toFixed(0)},${(rng()*H).toFixed(0)}`;
      out+=`<path d="${d}" stroke="${dotC}" stroke-width="${(rng()*1.5+0.3).toFixed(1)}" fill="none" opacity="${(rng()*0.18+0.04).toFixed(2)}"/>`;
    }
  }
  return out;
}

// ---------- hair markup ----------
// distance from (cx,cy) to the drawn head outline along angle a (ray cast against the outline's points), so hair
// can grow from the real edge of irregular heads (skulls, pears...) instead of an ideal oval it may not touch
// highest point of a closed outline (sampled points) above x; Infinity if no edge crosses x
// lowest point of a closed outline below x; -Infinity if no edge crosses x
function headBottomAt(P, x) {
  let y = -Infinity;
  for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length];
    if ((x1 - x) * (x2 - x) <= 0 && x1 !== x2) y = Math.max(y, y1 + (y2 - y1) * (x - x1) / (x2 - x1)); }
  return y;
}
// points along a drawn path made of M / C segments
function flattenPath(d) {
  const P = []; let px = 0, py = 0;
  for (const sg of d.match(/[MC][^MCZ]*/g) || []) { const n = sg.slice(1).split(/[ ,]+/).filter(Boolean).map(Number);
    if (sg[0] === 'M') { [px, py] = n; P.push([px, py]); continue; }
    for (let k = 1; k <= 20; k++) { const t = k / 20, u = 1 - t; P.push([u*u*u*px+3*u*u*t*n[0]+3*u*t*t*n[2]+t*t*t*n[4], u*u*u*py+3*u*u*t*n[1]+3*u*t*t*n[3]+t*t*t*n[5]]); }
    px = n[4]; py = n[5]; }
  return P;
}
function headTopAt(P, x) {
  let y = Infinity;
  for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length];
    if ((x1 - x) * (x2 - x) <= 0 && x1 !== x2) y = Math.min(y, y1 + (y2 - y1) * (x - x1) / (x2 - x1)); }
  return y;
}
// P: points along the drawn outline (not its curve handles, which sit outside it and left square heads' spikes floating)
function headEdgeFn(P, cx, cy) {
  if (P.length < 3) return null;
  const edge = (a) => {
    const dx = Math.cos(a), dy = Math.sin(a); let best = 0;
    for (let i = 0; i < P.length; i++) {
      const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length], ex = x2 - x1, ey = y2 - y1, den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((x1 - cx) * ey - (y1 - cy) * ex) / den, u = ((x1 - cx) * dy - (y1 - cy) * dx) / den;
      if (t > 0 && u >= 0 && u <= 1 && t > best) best = t;
    }
    return best || null;
  };
  edge.top = (x) => headTopAt(P, x);
  // where the outline crosses height y on one side (-1 left, 1 right)
  edge.side = (y, side) => { let best = null;
    for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length];
      if ((y1 - y) * (y2 - y) > 0 || y1 === y2) continue;
      const x = x1 + (x2 - x1) * (y - y1) / (y2 - y1); if ((x - cx) * side > 0 && (best === null || (x - best) * side > 0)) best = x; }
    return best; };
  return edge;
}
// Horns, bush, short messy hair and tentacles come in two cuts, about half each: the original (plain points, thin strings) and
// the fuller redrawn one. The first random draw picks the cut and is then used as usual, so an original is exactly the
// shape it always was
const originalCut = (first) => (first * 997) % 1 >= 0.5;
function hairMarkup(style,cx,cy,headRx,headRy,ink,rand,edge,ears,brow) {
  let out='';
  const first=rand(), original=originalCut(first); let used=false; const rng=()=>{ if(!used){ used=true; return first; } return rand(); };
  const sideX = (y, side, inset) => { const x = edge && edge.side(y, side); return (x == null ? cx + side * headRx : x) - side * inset; };
  // with pointy ears on, nothing grows out of the stretch of head the ears cover
  const onEar = (y) => !!ears && y > cy - 62 && y < cy + 22;
  const rootAt = (a, k, inset) => { const r = edge && edge(a); return r ? [cx + Math.cos(a) * (r - inset), cy + Math.sin(a) * (r - inset)] : [cx + Math.cos(a) * headRx * k, cy + Math.sin(a) * headRy * k]; };
  const lightInk=hexLuma(ink)>140, body=lightInk?'#17171a':ink;   // on dark scenes: dark hair drawn in light ink, like the rest of the figure (solid white read as a wig)
  const E=(a)=>(edge&&edge(a))||Math.hypot(Math.cos(a)*headRx,Math.sin(a)*headRy);
  const lock=(spine,w,lines)=>{   // spine -> smooth tapered shape, plus fine strand lines along it
    const P=[]; for(let k=0;k<spine.length-1;k++){ const p0=spine[Math.max(0,k-1)],p1=spine[k],p2=spine[k+1],p3=spine[Math.min(spine.length-1,k+2)];
      for(let q=0;q<3;q++){ const t=q/3,c=(n)=>0.5*(2*p1[n]+(p2[n]-p0[n])*t+(2*p0[n]-5*p1[n]+4*p2[n]-p3[n])*t*t+(3*p1[n]-p0[n]-3*p2[n]+p3[n])*t*t*t); P.push([c(0),c(1)]); } }
    P.push(spine[spine.length-1]);
    const n=P.length-1, at=(k,off)=>{ const a=P[Math.max(0,k-1)],b=P[Math.min(n,k+1)],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,t=k/n,h=w/2*(t<0.12?0.45+t*4.6:t<0.55?1:Math.pow(1-(t-0.55)/0.45,0.8));
      return (P[k][0]-(b[1]-a[1])/L*h*off).toFixed(1)+','+(P[k][1]+(b[0]-a[0])/L*h*off).toFixed(1); };
    const l=[],r=[]; for(let k=0;k<=n;k++){ l.push(at(k,1)); r.push(at(k,-1)); }
    let m='<path d="M'+l.join(' L')+' L'+r.reverse().join(' L')+' Z" fill="'+body+'" stroke="'+ink+'" stroke-width="'+(lightInk?0.9:0.6)+'"'+(lightInk?' stroke-opacity="0.85"':'')+' stroke-linejoin="round"/>';
    const d=(lightInk?[]:lines).map(([off,t0,t1])=>{ const q=[]; for(let k=Math.round(n*t0);k<=Math.round(n*t1);k++) q.push(at(k,off)); return 'M'+q.join(' L'); }).join(' ');
    return m+(d?'<path data-join="1" d="'+d+'" stroke="#ffffff" stroke-width="0.8" fill="none" opacity="0.4" stroke-linecap="round"/>':'');
  };
  const skin2='fill="'+body+'" stroke="'+ink+'" stroke-width="'+(lightInk?1.3:0.8)+'" stroke-linejoin="round"', mark=(d,w,o)=>'<path data-join="1" d="'+d+'" stroke="'+(lightInk?ink:'#ffffff')+'" stroke-width="'+w+'" fill="none" opacity="'+o+'" stroke-linecap="round"/>';
  const f1=(v)=>v.toFixed(1), polar=(a,r)=>[cx+Math.cos(a)*r,cy+Math.sin(a)*r], pt=(p)=>f1(p[0])+','+f1(p[1]);
  // beside pointy ears, hair keeps to the crown with a clear gap, so no spike or arm reads as a second pair of ears
  const crown=(a,lim)=>!ears||Math.abs(a+Math.PI/2)<lim;
  if(style==='spiky'){
    // a full crown of broad spikes, drawn BEHIND the head: the bases overlap under the scalp, so it reads as one head of hair
    const n=11+Math.floor(rng()*3), sp=[];
    for(let i=0;i<n;i++){
      const a=-Math.PI*0.99+(i/(n-1))*Math.PI*0.98+(rng()-0.5)*0.08, r=E(a), up=Math.max(0,-Math.sin(a)), len=22+up*14+rng()*14, hw=(13+rng()*3)/r, tip=a+Math.cos(a)*0.07+(rng()-0.5)*0.12;
      const l=polar(a-hw,E(a-hw)-7), q=polar(a+hw,E(a+hw)-7), t=polar(tip,r+len), k1=polar(a-hw*0.35,r+len*0.42), k2=polar(a+hw*0.35,r+len*0.42), m0=polar(a,r+3), m1=polar((a+tip)/2,r+len*0.55);
      if(!onEar(cy+Math.sin(a)*r)&&crown(a,0.8)) sp.push([up,`<path d="M${pt(l)} Q${pt(k1)} ${pt(t)} Q${pt(k2)} ${pt(q)} Z" ${skin2}/>`+(lightInk?'':mark(`M${pt(m0)} L${pt(m1)}`,0.9,0.38))]);
    }
    out+=sp.sort((x,y)=>x[0]-y[0]).map((x)=>x[1]).join('');
  } else if(style==='short_messy' && original){
    for(let i=0;i<16;i++){
      const a=-Math.PI+(i/15)*Math.PI;
      const e=edge&&edge(a), r1=e?e-2:headRx*0.9, r2=r1+12+rng()*12;
      const one=`<path d="${roughLine(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1,cx+Math.cos(a)*r2,cy+Math.sin(a)*r2-4,rng,3)}" stroke="${ink}" stroke-width="${(0.9+rng()*0.8).toFixed(1)}" fill="none"/>`;
      if (!onEar(cy+Math.sin(a)*r1)) out+=one;
    }
  } else if(style==='short_messy'){
    // short tousled hair, drawn BEHIND the head: overlapping tufts all brushed the same way, a few standing up
    const way=rng()<0.5?-1:1, n=15, tufts=[];
    for(let i=0;i<n;i++){
      const a=-Math.PI*0.98+(i/(n-1))*Math.PI*0.96+(rng()-0.5)*0.06, r=E(a), up=Math.max(0,-Math.sin(a)), wild=rng()<0.25, len=11+up*8+rng()*7+(wild?6:0), hw=(12+rng()*4)/r, bend=way*(0.1+rng()*0.12)*(wild?0.3:1);
      const l=polar(a-hw,E(a-hw)-7), q=polar(a+hw,E(a+hw)-7), t=polar(a+bend,r+len), k1=polar(a-hw*0.75,r+len*0.85), k2=polar(a+hw*0.7,r+len*0.7), m0=polar(a,r+2), m1=polar(a+bend*0.7,r+len*0.7), mk=polar(a,r+len*0.5);
      if(!onEar(cy+Math.sin(a)*r)&&crown(a,0.95)) tufts.push([rng(),`<path d="M${pt(l)} Q${pt(k1)} ${pt(t)} Q${pt(k2)} ${pt(q)} Z" ${skin2}/>`+(lightInk?'':mark(`M${pt(m0)} Q${pt(mk)} ${pt(m1)}`,0.8,0.36))]);
    }
    out+=tufts.sort((x,y)=>x[0]-y[0]).map((x)=>x[1]).join('');
  } else if(style==='long_wild'){
    // long loose hair: tapered locks drawn BEHIND the head, rooted under the scalp. Each follows the crown round to
    // the temple, then falls past the side of the head in its own lane, wavy, to a fine tip at its own length
    const per=lightInk?5:7, len=headRy*(1.02+rng()*0.22), lean=(rng()-0.5)*0.12;
    if(brow){
      // the front: a centre parting and two curtains lying on the forehead, so the hair grows out of the head. The
      // hairline stays above the brows. Drawn on the face, over the head outline
      const line=lightInk||brow.darkHead?brow.ink:'#ffffff', D=headRy*0.27;
      const inset=(u)=>{ let d=D*(u<0.55?1-0.1*u:Math.max(0.1,0.945-(u-0.55)*0.85)); return d; };
      for(const s of [-1,1]){
        // how deep the hair may reach at each step, then smoothed so the hairline sweeps past the brows without a kink
        const N=32, room=[]; for(let i=0;i<=N;i++){ const u=1.6*i/N, a=-Math.PI/2+lean+s*u; let d=inset(u); for(let q=0;q<14;q++){ const p=polar(a,E(a)-d); if(Math.abs(p[0]-cx)<brow.reach+3&&p[1]>brow.top-3) d*=0.88; else break; } room.push(d); }
        const low=room.map((_,i)=>Math.min(...room.slice(Math.max(0,i-3),i+4))), deep=low.map((_,i)=>{ const w=low.slice(Math.max(0,i-3),i+4); return w.reduce((x,y)=>x+y,0)/w.length; });
        const P=(u,k)=>{ const a=-Math.PI/2+lean+s*u, x=Math.max(0,Math.min(N,u/1.6*N)), i=Math.min(N-1,Math.floor(x)); return polar(a,E(a)-(deep[i]+(deep[i+1]-deep[i])*(x-i))*k); };
        const run=(k,u0,u1)=>{ const q=[]; for(let i=0;i<=16;i++) q.push(pt(P(u0+(u1-u0)*i/16,k))); return q; };
        const over=[]; for(let i=0;i<=20;i++){ const u=-0.05+1.65*i/20; over.push(pt(polar(-Math.PI/2+lean+s*u,E(-Math.PI/2+lean+s*u)+(3.2+3*Math.max(0,1-Math.abs(u)/0.3))*Math.min(1,(1.6-u)/0.35)))); }   // over the head outline, into the hair behind
        out+='<path d="M'+over.join(' L')+' L'+run(1,1.6,0).join(' L')+' Z" fill="'+body+'"/>';
        out+='<path d="M'+run(1,0,1.6).join(' L')+'" fill="none" stroke="'+(lightInk||brow.darkHead?brow.ink:ink)+'" stroke-width="'+(lightInk||brow.darkHead?1.1:1.4)+'" opacity="'+(lightInk||brow.darkHead?0.75:1)+'" stroke-linejoin="round"/>';
        for(let j=0;j<4;j++){ const k=0.16+j*0.2+(rng()-0.5)*0.06, u0=0.05+rng()*0.06, u1=0.9+rng()*0.5; out+='<path d="M'+run(k,u0,u1).join(' L')+'" fill="none" stroke="'+line+'" stroke-width="0.9" opacity="'+(lightInk?0.7:0.42)+'" stroke-linecap="round"/>'; }
      }
      return out;
    }
    for(const s of [-1,1]){
      const rim=(o,k0,k1)=>{ const q=[],n=14; for(let k=0;k<=n;k++){ const u=k0+(k1-k0)*k/n, a=-Math.PI/2+lean+s*u; q.push(pt(polar(a,E(a)+(typeof o==='number'?o:o(u))))); } return q; };
      const cap=rim((u)=>1+Math.min(1,Math.max(0,u)/0.5)*7.5*Math.min(1,(1.62-u)/0.2),-0.04,1.62);
      out+=`<path data-still="1" d="M${cap.join(' L')} L${rim(-9,1.62,-0.04).join(' L')} Z" fill="${body}"/>`;
      let wide=0; for(let k=0;k<=12;k++){ const a=-Math.PI/2+s*(0.9+k/12*1.3); wide=Math.max(wide,Math.abs(Math.cos(a))*E(a)); }
      for(let j=0;j<per+2;j++){                                       // j=0 starts at the parting and falls outermost; the last two are thin loose strands over the top
        const fly=j>=per, lane=fly?7.6+(j-per)*1.1:(per-1-j)*6/(per-1), a0=fly?lean+s*(0.12+rng()*0.5):lean+s*(-0.05+j*1.26/per+(rng()-0.5)*0.04), a1=s*1.42, sp=[];
        // close to the scalp where it starts, pushed outward as the locks beneath it join in
        for(let k=0;k<=7;k++){ const u=k/7, a=-Math.PI/2+a0+(a1-a0)*u, rr=E(a)+(k===0?-9:3.5+lane*2.3*Math.min(1,u*1.25)); sp.push([cx+Math.cos(a)*rr,cy+Math.sin(a)*rr]); }
        const [sx,sy]=sp[sp.length-1], fx=cx+s*(wide+4+lane*4.6+rng()*2), ty=cy+len+(rng()-0.5)*34-(lane>=6?14:0), ph=rng()*6.28, am=1.6+rng()*2.2, flick=s*(3+rng()*(fly?16:11));
        for(let k=1;k<=6;k++){ const u=k/6, e=1-Math.pow(1-u,2.2); sp.push([sx+(fx-sx)*e+Math.sin(ph+u*6.6)*am*u*1.4+flick*u*u*u,sy+(ty-sy)*u]); }
        out+=fly?lock(sp,2.4,[]):lock(sp,(lightInk?12:8.5)+rng()*2.5,[[-0.35,0.12,0.72+rng()*0.14],[0.45,0.3+rng()*0.15,0.86]]);
      }
    }
  } else if(style==='dreads'){
    // relaxed dreads: heavy rope locs drawn BEHIND the head (the head's fill hides their roots, so they grow from
    // under the scalp and never sit on the forehead), each falling loosely in its own lane past the head's edge
    // with a slight sway, twist marks across it, and tips roughly level
    const per=3+Math.floor(rng()*2);
    const tw=lightInk?ink:'#ffffff', two=lightInk?0.7:0.45;
    let wide=headRx; if(edge) for(let k=0;k<=24;k++){ const ang=-Math.PI/2+k/24*Math.PI; wide=Math.max(wide,Math.abs(Math.cos(ang))*edge(ang)); }
    const tipY=cy+headRy*(0.85+rng()*0.2);
    for(const s of [-1,1]) for(let j=0;j<per;j++){
      const off=0.55+(j/(per-1))*0.75+(rng()-0.5)*0.06;           // from the upper crown (j=0) round to the temple
      const w=7.5+rng()*2;
      const [bx,by]=rootAt(-Math.PI/2+s*off,0.75,14);                // hidden under the scalp
      const [hx,hy]=rootAt(-Math.PI/2+s*off,1.05,-(w*0.6+2));        // just clear of the outline
      const ex=cx+s*(wide+w*0.5+1+(per-1-j)*(w+2.5)+(rng()-0.5)*2), ty=tipY+(rng()-0.5)*10;
      const c2x=ex-s*2, c2y=hy+(ty-hy)*0.45;
      const P=(t)=>{ const u=1-t; return [u*u*u*bx+3*u*u*t*hx+3*u*t*t*c2x+t*t*t*ex, u*u*u*by+3*u*u*t*hy+3*u*t*t*c2y+t*t*t*ty]; };
      const ph=rng()*6.28, amp=1.2+rng()*1.2, wl=26+rng()*10;
      const pts=[], tm=[]; let prev=P(0), dist=0, nextMark=6+rng()*4;
      for(let k=0;k<=60;k++){ const t=k/60, c=P(t), a2=P(Math.min(1,t+0.01)), b2=P(Math.max(0,t-0.01));
        dist+=Math.hypot(c[0]-prev[0],c[1]-prev[1]); prev=c;
        let tx=a2[0]-b2[0], tyy=a2[1]-b2[1]; const L=Math.hypot(tx,tyy)||1; tx/=L; tyy/=L;
        const o=Math.sin(ph+dist/wl*2*Math.PI)*amp*Math.min(1,dist/40), x=c[0]-tyy*o, y=c[1]+tx*o;
        pts.push(x.toFixed(1)+','+y.toFixed(1));
        if(dist>=nextMark && t<0.97){ nextMark+=8+rng()*3; const hw=w*0.42;
          tm.push(`M${(x-tyy*hw-tx*2).toFixed(1)},${(y+tx*hw-tyy*2).toFixed(1)} L${(x+tyy*hw+tx*2).toFixed(1)},${(y-tx*hw+tyy*2).toFixed(1)}`); } }
      out+=`<path d="M${pts.join(' L')}" stroke="${ink}" stroke-width="${w.toFixed(1)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
        +(lightInk?`<path data-join="1" d="M${pts.join(' L')}" stroke="#17171a" stroke-width="${(w-2.2).toFixed(1)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`:'')   // dark scenes: a dark loc with a light ink outline
        +(tm.length?`<path data-join="1" d="${tm.join(' ')}" stroke="${tw}" stroke-width="1.1" fill="none" opacity="${two}" stroke-linecap="round"/>`:'');
    }
  } else if(style==='bush' && original){
    for(let i=0;i<22;i++){
      const a=-Math.PI+(i/21)*Math.PI;
      const r=headRx*(0.85+rng()*0.5);
      // a full hairline over the forehead, but level with the eyes the strands start at the edge, clear of them
      const [bx,by]=Math.sin(a)<-0.5?[cx+Math.cos(a)*headRx*0.75,cy+Math.sin(a)*headRy*0.75]:rootAt(a,0.97,0);
      const e=edge&&edge(a), out1=e?e+4+(r/headRx-0.85)*28:r;
      const one=`<path d="${roughLine(bx,by,Math.sin(a)<-0.5?cx+Math.cos(a)*r:cx+Math.cos(a)*out1,Math.sin(a)<-0.5?cy+Math.sin(a)*r-6:cy+Math.sin(a)*out1-3,rng,3)}" stroke="${ink}" stroke-width="${(0.8+rng()*1).toFixed(1)}" fill="none"/>`;
      if (Math.sin(a)<-0.5 || !onEar(by)) out+=one;
    }
  } else if(style==='bush'){
    // a big soft bush of curls, drawn BEHIND the head: one bumpy silhouette round the crown and temples, filled with little curl marks
    const from=-Math.PI*1.12, to=Math.PI*0.12, n=15, puff=21+rng()*7;
    const rim=(a)=>E(a)+puff*(0.62+0.38*Math.max(0,-Math.sin(a)));
    let d=`M${f1(cx)},${f1(cy)} L${pt(polar(from,rim(from)-10))}`;
    for(let i=0;i<n;i++){ const a0=from+(to-from)*i/n, a1=from+(to-from)*(i+1)/n, p0=polar(a0,rim(a0)-(i?4:10)), p1=polar(a1,rim(a1)-(i<n-1?4:10)), R=Math.hypot(p1[0]-p0[0],p1[1]-p0[1])*(0.52+rng()*0.08); d+=` A${f1(R)},${f1(R)} 0 0 1 ${pt(p1)}`; }
    out+=`<path d="${d} Z" ${skin2}/>`;
    let c=''; for(let i=0;i<34;i++){ const a=from+0.12+(to-from-0.24)*((i+rng()*0.8)/34), p=polar(a,E(a)+4+(rim(a)-E(a)-6)*rng()), r=2.2+rng()*2, t=rng()*6.28; c+=`M${f1(p[0]+Math.cos(t)*r)},${f1(p[1]+Math.sin(t)*r)} A${f1(r)},${f1(r)} 0 1 1 ${f1(p[0]+Math.cos(t+2)*r)},${f1(p[1]+Math.sin(t+2)*r)} `; }
    out+=mark(c.trim(),0.9,lightInk?0.6:0.42);
  } else if(style==='bandana'){
    // a folded cloth band round the real head: it runs past the outline here and is trimmed to it where it is drawn,
    // so both ends finish flush with the edge of the head (no knot or round end sticking out)
    // brow: the top of the brows and how far out they reach. The band rides up until its lower edge clears them there, stopping short of the crown
    let up=0; if(brow){ const t=Math.max(0.12,0.5-brow.reach/(2*headRx)), u=1-t, low=(u*u+t*t)*(cy-headRy*0.3+12)+2*u*t*(cy-headRy*1.2+9), mid=cy-headRy*0.75-2, crownY=edge&&isFinite(edge.top(cx))?edge.top(cx):cy-headRy; up=Math.max(0,Math.min(low-(brow.top-11),mid-(crownY+9))); }
    const y0=cy-headRy*0.3-up, xl=sideX(y0,-1,-6), xr=sideX(y0,1,-6), top=cy-headRy*1.2-up, arc=(o,lift)=>`${f1(xl)},${f1(y0+5+o)} Q${f1(cx)},${f1(top+o-(lift||0))} ${f1(xr)},${f1(y0+5+o)}`;
    out+=`<path d="M${arc(-8,3)} L${f1(xr)},${f1(y0+12)} Q${f1(cx)},${f1(top+9)} ${f1(xl)},${f1(y0+12)} Z" ${lightInk?`fill="#45454d" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"`:skin2}/>`;   // on dark heads the cloth is a mid grey, so it stands off the skin
    out+=mark(`M${arc(-3.5,2)}`,0.9,0.45)+mark(`M${arc(3.5,-1)}`,0.7,0.3);
    let dots=''; for(let i=1;i<10;i++){ const t=i/10,u=1-t,x=u*u*xl+2*u*t*cx+t*t*xr,y=u*u*(y0+5)+2*u*t*top+t*t*(y0+5); dots+=`<circle cx="${f1(x)}" cy="${f1(y)}" r="1.5" fill="${lightInk?ink:'#ffffff'}" opacity="${lightInk?0.8:0.7}"/>`; }
    out+=dots;
  } else if(style==='horns' || style==='horns_red'){
    // bone, drawn BEHIND the head so it grows out of the skull at the real outline: a thick base that leaves square to the scalp,
    // a steady taper and a curve up to the point, a shaded side and a lit edge. The original cut is short, smooth and nearly
    // straight; the other sweeps wider and carries growth rings
    const red=style==='horns_red', paint=red?'fill="#d93838" stroke="#7d1717" stroke-width="1.2" stroke-linejoin="round"':skin2;
    const shade=red?'#9c2020':lightInk?'#050506':'#000000', lit=red?'#ff9a8c':lightInk?ink:'#ffffff', ring=red?'#7d1717':lightInk?ink:'#ffffff';
    const len0=(original?46:58)+rng()*12, w0=(original?21:23)+rng()*3, spread=0.5+rng()*0.08, N=16;
    for(const side of [-1,1]){
      const a=-Math.PI/2+side*spread, len=len0*(0.95+rng()*0.1), e0=polar(a-0.12,E(a-0.12)), e1=polar(a+0.12,E(a+0.12));
      let nrm=Math.atan2(e1[1]-e0[1],e1[0]-e0[0])-Math.PI/2; const lean=Math.max(-1.05,Math.min(1.05,nrm+Math.PI/2));     // which way the scalp faces here
      const d0=-Math.PI/2+(original?lean*0.55+side*0.12:lean*0.6+side*0.4), d1=-Math.PI/2+(original?side*0.02:-side*0.22);
      const steps=[], root=polar(a,E(a)-12); let [x,y]=root;
      for(let k=0;k<=N;k++){ const t=k/N, dir=d0+(d1-d0)*Math.pow(t,original?1:0.85); steps.push([x,y,dir]); const st=(len+12)/N; x+=Math.cos(dir)*st; y+=Math.sin(dir)*st; }
      const half=(k)=>w0/2*Math.pow(1-k/N,original?0.85:0.75)+0.3, off=(k,o)=>[steps[k][0]-Math.sin(steps[k][2])*half(k)*o,steps[k][1]+Math.cos(steps[k][2])*half(k)*o];
      const line=(o,k0,k1)=>{ const q=[]; for(let k=k0;k<=k1;k++) q.push(pt(off(k,o))); return q; }, tip=pt([x,y]);
      out+=`<path d="M${line(-1,0,N-1).join(' L')} L${tip} L${line(1,0,N-1).reverse().join(' L')} Z" ${paint}/>`
        +`<path data-join="1" d="M${line(0.15,0,N-1).join(' L')} L${tip} L${line(0.92,0,N-1).reverse().join(' L')} Z" fill="${shade}" opacity="${red?0.55:0.5}"/>`
        +`<path data-join="1" d="M${line(-0.5,3,N-3).join(' L')}" stroke="${lit}" stroke-width="${red?2:1.6}" fill="none" opacity="${red?0.75:lightInk?0.4:0.45}" stroke-linecap="round"/>`;
      if(!original){ let d=''; for(const k of [4,6,8,10,12]){ const p=off(k,-0.92), q=off(k,0.92), b=half(k)*0.45, m=[(p[0]+q[0])/2-Math.cos(steps[k][2])*b,(p[1]+q[1])/2-Math.sin(steps[k][2])*b]; d+=`M${pt(p)} Q${pt(m)} ${pt(q)} `; }
        out+=`<path data-join="1" d="${d.trim()}" stroke="${ring}" stroke-width="1.1" fill="none" opacity="${red?0.7:0.5}" stroke-linecap="round"/>`; }
    }
  } else if(style==='tentacles' && original){
    const count=5+Math.floor(rng()*4);
    for(let i=0;i<count;i++){
      const a=ears?-Math.PI*0.78+(i/(count-1))*Math.PI*0.56:-Math.PI+(i/(count-1))*Math.PI*1.1;   // with ears: all from the crown
      const len=34+rng()*44;
      const [bx,by]=rootAt(a,0.95,5);   // from the edge of the head, never from inside the face
      let d=`M${bx.toFixed(1)},${by.toFixed(1)}`;
      let px=bx,py=by; const pts=[[bx,by]];
      for(let s=0;s<5;s++){
        px+=Math.cos(a)*len*0.2+(rng()-0.5)*18*(s?1:0.3);
        py+=Math.sin(a)*len*0.2-8+(rng()-0.5)*10;
        py=Math.max(py,28); // never past the top of the canvas (the frame can't rise above it)
        d+=` L${px.toFixed(1)},${py.toFixed(1)}`; pts.push([px,py]);
      }
      out+=`<path d="${d}" stroke="${ink}" stroke-width="${(3-i*0.3).toFixed(1)}" fill="none" stroke-linecap="round"/>`;
      // suckers sit along the tentacle itself, touching it
      for(let s=0;s<3;s++){
        const [ax,ay]=pts[s+2], [ox,oy]=pts[s+1], L=Math.hypot(ax-ox,ay-oy)||1, r=2+rng()*1.5, sd=a<-Math.PI/2?-1:1;
        const mx=(ax+ox)/2-(ay-oy)/L*(r+1)*sd, my=(ay+oy)/2+(ax-ox)/L*(r+1)*sd;
        out+=`<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="${ink}" stroke-width="0.8"/>`;
      }
    }
  } else if(style==='tentacles'){
    // octopus arms, drawn BEHIND the head: thick at the scalp where they crowd together, tapering through a loose bend to a
    // coiled tip. A paler underside runs along the inside of the curl and carries the suckers; the side arms hang like hair
    const count=ears?5:8+Math.floor(rng()*2), from=ears?-Math.PI*0.69:-Math.PI*1.03, span=ears?Math.PI*0.38:Math.PI*1.06, arms=[];
    const smooth=(P)=>{ let d=''; for(let k=1;k<P.length-1;k++) d+=` Q${pt(P[k])} ${pt([(P[k][0]+P[k+1][0])/2,(P[k][1]+P[k+1][1])/2])}`; return d+' L'+pt(P[P.length-1]); };
    for(let i=0;i<count;i++){
      const a=from+span*(i+0.5+(rng()-0.5)*0.35)/count, out0=Math.cos(a), side=out0<0?-1:1, long=i%2?1:0.8, len=(84+rng()*24)*long, w0=17+rng()*4, N=22;
      const curl=side*(Math.abs(out0)>0.75?-1:1)*(rng()<0.15?-1:1), bend=(rng()-0.5)*0.12, tight=0.36+rng()*0.14;
      let dir=ears?-Math.PI/2+(a+Math.PI/2)*0.6:a, [x,y]=polar(a,E(a)-12); const sp=[[x,y,dir]];   // beside ears they rise straight up
      for(let k=1;k<=N;k++){ const u=k/N, v=Math.max(0,(u-0.5)/0.5);
        const sag=Math.abs(out0)>0.6&&u<0.55?side*0.075*Math.abs(out0):0;                      // side arms sink under their own weight
        dir+=sag+bend*Math.sin(u*6)+(v?curl*tight*(0.25+v*1.25):-curl*0.035); const st=len/N*(1.25-u*0.75);
        x+=Math.cos(dir)*st; y=Math.max(24,y+Math.sin(dir)*st); sp.push([x,y,dir]); }
      const half=(k)=>w0/2*Math.pow(1-k/N,0.7)+0.9, off=(k,o)=>[sp[k][0]-Math.sin(sp[k][2])*half(k)*o*curl,sp[k][1]+Math.cos(sp[k][2])*half(k)*o*curl];
      const A=[],B=[],C=[],H=[]; for(let k=0;k<=N;k++){ A.push(off(k,-1)); B.push(off(k,1)); if(k>1&&k<N-1) C.push(off(k,0.12)); if(k>1&&k<N*0.7) H.push(off(k,-0.5)); }
      const inner=B.slice(2,N-1).reverse();
      let m=`<path d="M${pt(A[0])}${smooth(A)} L${pt(B[N])}${smooth(B.slice().reverse())} Z" ${skin2}/>`;
      m+=`<path data-join="1" d="M${pt(C[0])}${smooth(C)} L${pt(inner[0])}${smooth(inner)} Z" fill="${lightInk?'#3d3d46':'#55525a'}"/>`;
      let cups='', next=0, run=0; for(let k=3;k<N-3;k++){ run+=Math.hypot(sp[k][0]-sp[k-1][0],sp[k][1]-sp[k-1][1]); const r=half(k)*0.25; if(run<next) continue; next=run+r*2.9; const c=off(k,0.56); cups+=`M${f1(c[0]-r)},${f1(c[1])} a${f1(r)},${f1(r)} 0 1 0 ${f1(2*r)},0 a${f1(r)},${f1(r)} 0 1 0 ${f1(-2*r)},0 `; }
      m+=`<path data-join="1" d="${cups.trim()}" fill="${body}" stroke="${lightInk?ink:'#e9e3d6'}" stroke-width="0.9"/>`;
      m+=mark(`M${pt(H[0])}${smooth(H)}`,1,lightInk?0.35:0.3);
      arms.push([long+rng()*0.3,m]);
    }
    out+=arms.sort((p,q)=>q[0]-p[0]).map((p)=>p[1]).join('');
  }
  return out;
}

// ---------- clothing markup ----------
function clothingMarkup(style,cx,cy,headRy,ink,eyeHex,rng,bgHex,lift) {
  lift = lift || 0;
  // A "_classic" suffix selects the original pre-rework straight-line
  // primitives instead of the smoothed organic ones; the underlying shape
  // logic per style is identical either way.
  const classic = style.endsWith('_classic');
  const baseStyle = classic ? style.slice(0, -'_classic'.length) : style;
  const rp = classic ? roughPathClassic : roughPath;
  const rl = classic ? roughLineClassic : roughLine;
  const rr = classic ? roughRectClassic : roughRect;
  const neckX=cx, neckY=cy+headRy-4;
  const bw=140, bh=110, bx=cx-bw/2, by=neckY+30;
  let out='';
  if(baseStyle==='none') {
    return out;
  }
  // the neck itself is drawn with the body (its real width); this only keeps the outfit's random draws in step
  rr(cx-14,neckY-lift,28,32+lift,rng,1);
  if(baseStyle==='tshirt'){
    out+=`<path d="${rp([[bx-20,by],[bx+bw+20,by],[bx+bw,by+bh],[bx,by+bh]],rng,2)}" fill="none" stroke="${ink}" stroke-width="2"/>`;
    // sleeves
    out+=`<path d="M${(bx-20).toFixed(0)},${by} L${(bx-50+(rng()-0.5)*4).toFixed(0)},${(by+40+(rng()-0.5)*4).toFixed(0)} L${(classic?bx-11:bx+10).toFixed(0)},${(by+(classic?46:50)).toFixed(0)}" stroke="${ink}" stroke-width="2" fill="none"/>`;
    out+=`<path d="M${(bx+bw+20).toFixed(0)},${by} L${(bx+bw+50+(rng()-0.5)*4).toFixed(0)},${(by+40+(rng()-0.5)*4).toFixed(0)} L${(classic?bx+bw+11:bx+bw-10).toFixed(0)},${(by+(classic?46:50)).toFixed(0)}" stroke="${ink}" stroke-width="2" fill="none"/>`;
  } else if(baseStyle==='collar'){
    // Was two independently-jittered shapes (a straight V-notch line drawn
    // separately from the torso rect) whose edges were meant to meet at the
    // same seam but never quite matched — the small mismatch crossed itself
    // and read as a tangled knot at the shoulders. One continuous jittered
    // outline (torso + V-neck cut in a single path) fixes that at the root.
    // Applies to both the classic and organic variants — this was a logic
    // bug, not a stylistic difference between the two renderers.
    const cbx=cx-60, cbw=120, cby=neckY+28, cbh=bh*0.8;
    out+=`<path d="${rp([
      [cbx,cby],[cx-24,cby],[cx,cby+30],[cx+24,cby],[cbx+cbw,cby],
      [cbx+cbw,cby+cbh],[cbx,cby+cbh]
    ],rng,2)}" fill="none" stroke="${ink}" stroke-width="2"/>`;
  } else if(baseStyle==='scarf'){
    // Was band + tail only, with no torso beneath — every other clothing
    // option draws a body outline first, so a scarf piece looked cut off at
    // the neck (floating over nothing) instead of like a scarf worn over a
    // body. Add a plain torso outline first, same footprint as the other
    // styles, then layer the scarf on top of it as before. Applies to both
    // variants — this was a missing-body bug, not a stylistic difference.
    out+=`<path d="${rp([[bx-10,by],[bx+bw+10,by],[bx+bw,by+bh],[bx,by+bh]],rng,2)}" fill="none" stroke="${ink}" stroke-width="2"/>`;
    // v3 polish: the band, stripes and tail are drawn by scarfMarkup in renderFromTraits instead, where the
    // real neck width and shoulder line are known (here they floated in the gap between head and body)
  } else if(baseStyle==='suit'){
    out+=`<path d="${rp([[bx,by],[bx+bw,by],[bx+bw+20,by+bh],[bx-20,by+bh]],rng,2)}" fill="none" stroke="${ink}" stroke-width="2"/>`;
    out+=`<path d="${rl(cx-16,neckY+28,cx-30,by+bh,rng,3)}" stroke="${ink}" stroke-width="3" fill="none"/>`;
    out+=`<path d="${rl(cx+16,neckY+28,cx+30,by+bh,rng,3)}" stroke="${ink}" stroke-width="3" fill="none"/>`;
    // tie
    out+=`<path d="M${(cx-8).toFixed(0)},${(neckY+30).toFixed(0)} L${cx},${(neckY+70+(rng()-0.5)*6).toFixed(0)} L${(cx+8).toFixed(0)},${(neckY+30).toFixed(0)}" fill="${ink}"/>`;
  } else if(baseStyle==='tank'){
    out+=`<path d="${rp([[bx+20,by],[bx+bw-20,by],[bx+bw,by+bh],[bx,by+bh]],rng,2)}" fill="none" stroke="${ink}" stroke-width="2"/>`;
  } else if(baseStyle==='chains'){
    // eyeHex gives the chain an accent tied to the character's eyes, but if
    // that color is too close in brightness to the background (e.g. black
    // eyeColor on a black background), the chain nearly vanishes. Fall back
    // to the contrast ink color in that case.
    const bgLuma = bgHex ? hexLuma(bgHex) : 0;
    const eyeLuma = hexLuma(eyeHex);
    const chainColor = Math.abs(bgLuma - eyeLuma) < 60 ? ink : eyeHex;
    out+=`<path d="${rr(bx+10,by,bw-20,bh,rng,2)}" fill="none" stroke="${ink}" stroke-width="2"/>`;
    // three chains hanging from the neck, each a little longer, with the links strung along the curve
    for(let i=0;i<3;i++){
      const w=19+i*8, y0=neckY+25+i*2, drop=15+i*13, P=(t)=>[cx-w+2*w*t, y0+4*t*(1-t)*drop];
      out+=`<path d="M${(cx-w).toFixed(1)},${y0} Q${cx},${y0+2*drop} ${(cx+w).toFixed(1)},${y0}" stroke="${chainColor}" stroke-width="2" fill="none" opacity="0.8"/>`;
      const n=6+i*2;
      for(let j=1;j<n;j++){ const [x,y]=P(j/n); out+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.8" fill="none" stroke="${chainColor}" stroke-width="1.2"/>`; }
    }
  } else if(baseStyle==='armor'){
    out+=`<path d="${rp([[bx-10,by],[bx+bw+10,by],[bx+bw+20,by+bh],[bx-20,by+bh]],rng,1.5)}" fill="none" stroke="${ink}" stroke-width="2.5"/>`;
    out+=`<path d="${rp([[bx+14,by+10],[bx+bw-14,by+10],[bx+bw-4,by+bh*0.6],[cx,by+bh*0.7],[bx+4,by+bh*0.6]],rng,2)}" fill="none" stroke="${ink}" stroke-width="2"/>`;
    for(let i=0;i<4;i++){
      out+=`<path d="${rl(bx+14,by+22+i*14,bx+bw-14,by+22+i*14,rng,2)}" stroke="${ink}" stroke-width="1" fill="none"/>`;
    }
  }
  return out;
}

// ---------- accessory markup ----------
// Leftmost x of the drawn head outline at height y: the bezier outline is flattened
// into a fine polyline and intersected exactly with the horizontal line at y.
function headLeftX(d,y,cx){
  if(!d) return null;
  const segs=d.match(/[MC][^MCZ]*/g)||[]; const pts=[]; let px=0,py=0;
  for(const sg of segs){ const n=sg.slice(1).split(/[ ,]+/).filter(Boolean).map(Number);
    if(sg[0]==='M'){px=n[0];py=n[1];pts.push([px,py]);continue;}
    for(let k=1;k<=40;k++){const t=k/40,u=1-t;
      pts.push([u*u*u*px+3*u*u*t*n[0]+3*u*t*t*n[2]+t*t*t*n[4], u*u*u*py+3*u*u*t*n[1]+3*u*t*t*n[3]+t*t*t*n[5]]);}
    px=n[4];py=n[5]; }
  let best=null;
  for(let k=1;k<pts.length;k++){const [x1,y1]=pts[k-1],[x2,y2]=pts[k];
    if((y1-y)*(y2-y)>0||y1===y2) continue;
    const x=x1+(x2-x1)*(y-y1)/(y2-y1);
    if(x<cx&&(best===null||x<best)) best=x; }
  return best;
}
function accessoryMarkup(style,cx,cy,eyeL,eyeR,eyeY,eyeR2,ink,eyeHex,rng,headRy,hairId,isOneOfOne,bgHex,clothingId,headPath,low) {
  let out='';
  const cheek=(side)=>{ const y=eyeY+Math.max(low||0,eyeR2+8)+17, e=Math.min(...[y-12,y,y+13].map((v)=>Math.abs((headXAt(headPath,v,cx,side)??(cx+side*60))-cx)));
    return [cx+side*Math.max(e-14, e*0.7), y]; };
  // jewellery is metal, never the eye/accent colour that also rims the head and body:
  // gold, or silver when the accent itself is gold-ish (orange eyes)
  const silver = /^#f7|^#ff/i.test(eyeHex) && eyeHex.toLowerCase()!=='#ffffff';
  // polished metal: a bright-to-deep gradient with a hot highlight band, like real gold (or silver)
  const gid = (silver ? 'jSv' : 'jGd') + Math.round(cx) + '_' + Math.round(cy);
  const stops = silver
    ? [['0','#ffffff'],['0.35','#e4e9ee'],['0.55','#a9b2bc'],['0.78','#f4f6f8'],['1','#6f7882']]
    : [['0','#fff6c8'],['0.3','#ffd84a'],['0.55','#c8900f'],['0.78','#ffe27a'],['1','#7a4c00']];
  const jewelDefs = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">${stops.map(([o,c])=>`<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient></defs>`;
  const metal = `url(#${gid})`;
  if(style==='glasses'){
    [[eyeL,eyeY],[eyeR,eyeY]].forEach(([gx,gy])=>{
      out+=`<path d="${roughEllipse(gx,gy,eyeR2+5,eyeR2+4,rng,14,1)}" fill="none" stroke="${ink}" stroke-width="2"/>`;
    });
    out+=`<path d="${roughLine(eyeL+eyeR2+5,eyeY,eyeR-eyeR2-5,eyeY,rng,1)}" stroke="${ink}" stroke-width="1.8" fill="none"/>`;
    // the arms run to the side of the head and stop there
    for (const [ex,sd] of [[eyeL,-1],[eyeR,1]]) { const x0=ex+sd*(eyeR2+5), x1=headXAt(headPath,eyeY-2,cx,sd)??(x0+sd*15);
      if ((x1-x0)*sd>2) out+=`<path d="${roughLine(x0,eyeY,x1,eyeY-2,rng,1)}" stroke="${ink}" stroke-width="1.5" fill="none"/>`; }
  } else if(style==='scar'){
    // on one cheek: below the eye, beside the mouth, inside the face
    const [sx,sy]=cheek(rng()<0.5?-1:1);
    out+=`<path d="${roughLine(sx+2,sy-14,sx-2+(rng()-0.5)*4,sy+14,rng,1.5)}" stroke="${ink}" stroke-width="2" fill="none" opacity="0.85"/>`;
    for(let i=0;i<4;i++){
      const y=sy-9+i*6+(rng()-0.5)*1.5;
      out+=`<path d="${roughLine(sx-4,y,sx+4,y,rng,0.5)}" stroke="${ink}" stroke-width="1" fill="none"/>`;
    }
  } else if(style==='earring'){
    // hung from the head outline as actually drawn: the hoop's inner side just touches the
    // left edge at ear height on every head shape (a fixed cx-70 floated beside narrow heads
    // and sat on/inside the line of wide ones). Same two rng draws as before.
    const ey=cy+22+(rng()-0.5)*6, dy2=(rng()-0.5)*4;
    const ex=(headLeftX(headPath,ey,cx)??(cx-70))-8; // hoop just outside the face line, its edge touching it (attached, never inside)
    out+=`<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="5" fill="none" stroke="${metal}" stroke-width="2"/>`;
    out+=`<circle cx="${ex.toFixed(1)}" cy="${(ey+14+dy2).toFixed(1)}" r="3" fill="${metal}"/>`;
  } else if(style==='stud'||style==='double_hoop'||style==='cross_earring'){
    // the other earring styles hang from the same exact outline point as the hoop
    const ey=cy+22+(rng()-0.5)*6, dy2=(rng()-0.5)*4;
    const edge=headLeftX(headPath,ey,cx)??(cx-70);
    if(style==='stud'){
      // a single gem stud tucked right against the outline, with a glint
      const sx=edge-7.5; // sits against the outside of the face line
      out+=`<circle cx="${sx.toFixed(1)}" cy="${ey.toFixed(1)}" r="4.6" fill="${metal}" stroke="${ink}" stroke-width="1.4"/>`;
      out+=`<circle cx="${(sx-1.5).toFixed(1)}" cy="${(ey-1.6).toFixed(1)}" r="1.3" fill="#ffffff" opacity="0.85"/>`;
    } else if(style==='double_hoop'){
      // two hoops up the lobe: a bigger one at ear height and a smaller one just above it
      out+=`<circle cx="${(edge-9).toFixed(1)}" cy="${(ey+2).toFixed(1)}" r="6" fill="none" stroke="${metal}" stroke-width="2"/>`;
      out+=`<circle cx="${(edge-7).toFixed(1)}" cy="${(ey-11+dy2*0.5).toFixed(1)}" r="4" fill="none" stroke="${metal}" stroke-width="1.8"/>`;
    } else {
      // small ring with a dangling cross
      const rx=edge-6, top=ey+3;
      out+=`<circle cx="${rx.toFixed(1)}" cy="${ey.toFixed(1)}" r="3.2" fill="none" stroke="${metal}" stroke-width="1.8"/>`;
      out+=`<path d="M${rx.toFixed(1)},${top.toFixed(1)} L${rx.toFixed(1)},${(top+20+dy2*0.5).toFixed(1)} M${(rx-5.5).toFixed(1)},${(top+7).toFixed(1)} L${(rx+5.5).toFixed(1)},${(top+7).toFixed(1)}" stroke="${metal}" stroke-width="2.6" stroke-linecap="square" fill="none"/>`;
    }
  } else if(style==='nose_ring'){
    out+=`<path d="${roughEllipse(cx,cy+28,8,5,rng,10,0.8)}" fill="none" stroke="${metal}" stroke-width="2"/>`;
  } else if(style==='tattoo_face'){
    // abstract tribal mark — a small cluster of angular ink strokes, no symbols
    // worn on one cheek, clear of the eye, nose and mouth
    const [tx,ty]=cheek(rng()<0.5?-1:1);
    const armCount=5+Math.floor(rng()*2);
    for(let i=0;i<armCount;i++){
      const a=(Math.PI*2/armCount)*i-Math.PI/2+(rng()-0.5)*0.3, len=6+rng()*4;
      out+=`<path d="${roughLine(tx,ty,tx+Math.cos(a)*len,ty+Math.sin(a)*len,rng,0.8)}" stroke="${ink}" stroke-width="1.5" fill="none" opacity="0.8"/>`;
    }
    out+=`<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="2.2" fill="${ink}" opacity="0.8"/>`;
  } else if(style==='graffiti_tag'){
    // Text color: red is 1/1-exclusive (20% chance, only rollable when
    // isOneOfOne). Everyone else splits between chain color (bitcoin/eth,
    // picked independently of the UI chain toggle) and the piece's own ink.
    const bucket=rng();
    let textColor=ink;
    if(isOneOfOne && bucket<0.2) textColor='#e63e3e';
    else if(bucket<0.4) textColor=rng()<0.5?'#f7931a':'#627eea';
    // Hard contrast safety net: whatever bucket fired, check the result
    // against the ACTUAL background brightness and force it to the correct
    // contrasting ink color if it would wash out (e.g. light text on a
    // light/white background never happens, regardless of which color path
    // produced it).
    if (bgHex) {
      const bgLuma = hexLuma(bgHex), txtLuma = hexLuma(textColor);
      const bgIsLight = bgLuma > 140;
      if (bgIsLight && txtLuma > 140) textColor = '#111111';
      else if (!bgIsLight && txtLuma < 90) textColor = '#e8e8e8';
    }
    // Top-of-head placement is allowed, but only for hairstyles where the
    // dead-center zone above the head is actually clear. 'none' has no hair
    // at all; 'horns' sit at ±0.5*headRx leaving the center gap open. Every
    // other style (spiky, cap, bandana, etc.) covers that zone to
    // varying degrees, so those fall back to the neck/collar placement that
    // fixed the original overlap bug.
    const TOP_SAFE_HAIR=['none','horns','horns_red'];
    let tx, ty, rot;
    if(TOP_SAFE_HAIR.includes(hairId)){
      tx=cx+(rng()-0.5)*8;
      ty=cy-(headRy||80)-18+(rng()-0.5)*6;
      rot=(rng()-0.5)*10;
    } else {
      tx=cx+(rng()-0.5)*8;
      // chains clothing draws its last decorative row at roughly cy+headRy+44,
      // right where the tag used to land — push it lower to clear that row.
      const clearance = (clothingId==='chains' || clothingId==='chains_classic') ? 78 : 46;
      ty=cy+(headRy||80)+clearance+(rng()-0.5)*8;
      rot=(rng()-0.5)*8;
    }
    // lettering itself is drawn scattered in the sky by renderFromTraits (see skyTags)
  }
  if(/earring|stud|double_hoop|nose_ring/.test(style)){
    const key=out.replace(/(stroke|fill)="(?:#(?!ffffff)[0-9a-f]{6}|url\(#[^)]*\))"/gi,(m,k)=>k+'="'+(bgHex&&hexLuma(bgHex)<90?'#000000':'#1a1a1a')+'"')
      .replace(/stroke-width="([\d.]+)"/g,(m,w)=>'stroke-width="'+(+w+2.2).toFixed(1)+'"')
      .replace(/fill="#ffffff"[^/]*\/>/g,'/>');
    // small specular glints on the metal
    const glints=[...out.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="none" stroke="url/g)].map(m=>`<circle cx="${(+m[1]-(+m[3])*0.55).toFixed(1)}" cy="${(+m[2]-(+m[3])*0.6).toFixed(1)}" r="1.1" fill="#ffffff" opacity="0.9"/>`).join('');
    out=jewelDefs+'<g opacity="0.85">'+key+'</g>'+out+glints;
  }
  return out;
}

// ---------- face expression modifier ----------
// Brows are centred over each eye (lx / rx) and sit on browY, a short fixed gap above the top of that eye style
// (they used to sit at a fixed cx±30, off-centre on most heads, and well above the eyes).
function expressionMod(expr,lx,rx,eyeY,browY,ink,rng,eyes,band) {
  let out='';
  const f=(v)=>v.toFixed(0);
  if(expr==='wicked'){
    // thick tapering brows driving down to the nose, with a faint frown between them. Under a headband the outer tips tuck in
    const tip=band===2?[-8,-3.5]:band?[-11,-5.5]:[-16,-10];   // 2: the narrow faceted head
    [[lx,1],[rx,-1]].forEach(([bx,s])=>{
      const p=(x,y)=>(bx+x*s).toFixed(1)+','+(browY+y).toFixed(1);
      out+='<path d="M'+p(...tip)+' Q'+p(0,band?-5:-7)+' '+p(13,1)+' L'+p(12,5)+' Q'+p(-2,-1.5)+' '+p(...tip)+' Z" fill="'+ink+'" stroke="'+ink+'" stroke-width="1.6" stroke-linejoin="round"/>';
    });
    const mx=(lx+rx)/2;
    [-1,1].forEach((s)=>{ out+='<path d="M'+(mx+s*2.2).toFixed(1)+','+(browY+0.5).toFixed(1)+' q'+(-s*0.8)+',2.5 '+(s*0.3)+',4.5" stroke="'+ink+'" stroke-width="1" fill="none" stroke-linecap="round" opacity="0.45"/>'; });
  } else if(expr==='haunted'){
    // jagged brows pressing down, broken by a notch, and sleepless creases under the eyes (not across blood)
    [[lx,1],[rx,-1]].forEach(([bx,s])=>{
      const p=(x,y)=>(bx+x*s).toFixed(1)+','+(browY+y).toFixed(1), q=(x,y)=>(bx+x*s).toFixed(1)+','+(eyeY+y).toFixed(1);
      out+='<path d="M'+(band===2?p(-9,-2.5):band?p(-11,-3):p(-14,-6))+' L'+p(-6,band?-5:-7)+' L'+p(-3,-3)+' L'+p(1,-6)+' L'+p(12,3)+'" stroke="'+ink+'" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
      if(eyes!=='bleeding') out+='<path d="M'+q(-12,20)+' Q'+q(-2,26)+' '+q(9,22)+'" stroke="'+ink+'" stroke-width="1.3" fill="none" stroke-linecap="round" opacity="0.7"/>';
    });
  } else if(expr==='menacing'){
    // heavy brow lines, slanting down toward the nose
    [[lx,1],[rx,-1]].forEach(([bx,dir])=>{
      out+=`<path d="${roughLine(bx-12,browY-3*dir,bx+12,browY+3*dir,rng,2)}" stroke="${ink}" stroke-width="2.5" fill="none"/>`;
    });
  } else if(expr==='angry'){
    [[lx,1],[rx,-1]].forEach(([bx,dir])=>{
      out+=`<path d="${roughLine(bx-12,browY-4*dir,bx+12,browY+4*dir,rng,2)}" stroke="${ink}" stroke-width="3" fill="none"/>`;
    });
    // forehead vein, centred between the eyes
    const mx=(lx+rx)/2;
    out+=`<path d="M${f(mx-4)},${f(browY-16)} Q${f(mx+8+(rng()-0.5)*4)},${f(browY-6)} ${f(mx+2)},${f(browY+2)}" stroke="${ink}" stroke-width="1.5" fill="none"/>`;
  } else if(expr==='dead'){
    // tired brows above the eyes, drooping toward the outer ends
    [[lx,1],[rx,-1]].forEach(([bx,dir])=>{
      out+=`<path d="${roughLine(bx-12,browY+4*dir,bx+12,browY-4*dir,rng,1)}" stroke="${ink}" stroke-width="2" fill="none"/>`;
    });
  } else if(expr==='ecstatic'){
    // arched brows, raised a little
    [lx,rx].forEach((bx)=>{
      out+=`<path d="M${f(bx-12)},${f(browY)} Q${f(bx)},${f(browY-12)} ${f(bx+12)},${f(browY)}" stroke="${ink}" stroke-width="2" fill="none"/>`;
    });
  } else if(expr==='goofy'){
    // one brow level, the other raised
    out+=`<path d="${roughLine(lx-12,browY+2,lx+12,browY-2,rng,2)}" stroke="${ink}" stroke-width="2" fill="none"/>`;
    out+=`<path d="${roughLine(rx-12,browY-8,rx+12,browY-4,rng,2)}" stroke="${ink}" stroke-width="2" fill="none"/>`;
  } else {
    // neutral brows
    [lx,rx].forEach((bx)=>{
      out+=`<path d="${roughLine(bx-12,browY,bx+12,browY,rng,1)}" stroke="${ink}" stroke-width="2" fill="none"/>`;
    });
  }
  return out;
}


// animate only: brows come alive - they lift, hold, settle, and give a small twitch later in the cycle.
// Timing comes from its own seeded stream, so stills and every other animation stay exactly the same.
function liveBrows(markup, r, amp) {
  const dur = (5 + r() * 3).toFixed(2), at = (r() * 5).toFixed(2), a = amp.toFixed(1), t = (amp * 0.4).toFixed(1);
  return '<g><animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 -' + a + ';0 -' + a + ';0 0;0 0;0 -' + t + ';0 0;0 0" keyTimes="0;0.3;0.36;0.5;0.56;0.72;0.75;0.78;1" dur="' + dur + 's" begin="-' + at + 's" repeatCount="indefinite"/>' + markup + '</g>';
}
// animate only: every hair strand moves on its own - each sways about its own root (where it leaves the scalp) at
// its own pace and phase, so the hair ripples instead of moving as one block. How far depends on the style:
// tentacles writhe, long hair and dreads swing, spikes quiver, horns stay rigid. A tentacle's suckers
// move with their tentacle. Own seeded stream: stills never change, and both copies of the hair (plain and
// face-ink) get identical motion because they are drawn from the same seed.
// animate only: ears and horns mostly hold still, then flick - a quick twitch about their root with a little
// overshoot and settle - every few seconds, each at its own pace and phase (the stop-motion pass snaps it to frames).
function liveFlick(markup, x, y, amp, r) {
  const t = (v) => (+v).toFixed(2), dir = r() < 0.5 ? 1 : -1, a = amp * (0.7 + r() * 0.6), dur = t(3.2 + r() * 3.4), at = t(r() * 6);
  const v = [0, 0, a * dir, -a * dir * 0.45, a * dir * 0.2, 0, 0].map((d) => t(d) + ' ' + t(x) + ' ' + t(y)).join(';');
  return '<g>' + markup + '<animateTransform attributeName="transform" type="rotate" values="' + v + '" keyTimes="0;0.62;0.67;0.73;0.79;0.85;1" dur="' + dur + 's" begin="-' + at + 's" repeatCount="indefinite"/></g>';
}
function liveHair(markup, id, cx, cy, headRx, headRy, seed) {
  if (!markup || id === 'none') return markup;
  if (/^(horns|bandana)/.test(id)) return markup; // a bandana is tied on, and horns are bone: they hold still and only move with the head
  const r = mulberry32(seed), t = (v) => (+v).toFixed(2), sp = '0.45 0 0.55 1';
  // each strand swings on its own, big enough to read through the stop-motion steps and out of step with the head
  const AMP = { tentacles: [3.5, 6.5], long_wild: [1.6, 3.4], dreads: [3, 5.5], bush: [0.8, 1.6], short_messy: [2, 4.5], spiky: [1.5, 3.2], bandana: [2, 4] }[id] || [3, 6];
  if (/^<path[^>]* fill="none"/.test(markup)) { if (id === 'bush') AMP.splice(0, 2, 3, 5); else if (id === 'short_messy') AMP.splice(0, 2, 4, 7); else if (id === 'tentacles') AMP.splice(0, 2, 8, 12); }   // thin strings swing further than full hair
  // split into top-level elements; a path starts a strand, anything else (suckers, beads) joins the strand before it
  const els = []; let depth = 0, from = 0;
  markup.replace(/<(\/?)(\w+)[^>]*?(\/?)>/g, (tag, close, name, self, at) => {
    if (!close && depth === 0) from = at;
    if (!close && !self) depth++;
    if (close) depth--;
    if (depth === 0) els.push(markup.slice(from, at + tag.length));
    return tag;
  });
  if (!els.length) return markup;
  const strands = [];
  for (const el of els) { if ((/^<path\b/.test(el) && !/ data-join=/.test(el)) || !strands.length) strands.push([el]); else strands[strands.length - 1].push(el); }
  return strands.map((g) => {
    const m = / d="M ?(-?[\d.]+)[ ,](-?[\d.]+)/.exec(g[0]);
    if (!m || / data-still=/.test(g[0])) return g.join('');
    const x = t(m[1]), y = t(m[2]), a = AMP[0] + r() * (AMP[1] - AMP[0]), dir = r() < 0.5 ? 1 : -1, dur = t(2.4 + r() * 2.2), at = t(r() * 4);
    const v = [0, a * dir, 0, -a * dir * (0.6 + r() * 0.4), 0].map((d) => t(d) + ' ' + x + ' ' + y).join(';');
    return '<g>' + g.join('') + '<animateTransform attributeName="transform" type="rotate" values="' + v + '" keyTimes="0;0.25;0.5;0.75;1" calcMode="spline" keySplines="' + [sp, sp, sp, sp].join(';') + '" dur="' + dur + 's" begin="-' + at + 's" repeatCount="indefinite"/></g>';
  }).join('');
}
// animate only: mouths talk in bursts (opening and closing about their centre) with a rest between, each piece at
// its own pace; thin line mouths also wobble a little so the motion reads
function liveMouth(markup, id, cx, cy, seed) {
  if (!markup) return markup;
  const r = mulberry32(seed), t = (v) => (+v).toFixed(2), mx = t(cx), my = t(cy + 46);
  const dur = t(2.4 + r() * 1.6), at = t(r() * 3), keys = '0;0.1;0.2;0.3;0.4;0.5;0.62;1';
  const toothy = /clenched|scream|sewn|grin|fangs|snarl|buck_tooth|stitched|tongue|drool/.test(id);
  const v = ['1 1']; for (let i = 0; i < 5; i++) v.push(i % 2 ? t(1 - r() * 0.04) + ' ' + t(toothy ? 0.82 + r() * 0.08 : 0.8 + r() * 0.1) : t(1.03 + r() * 0.05) + ' ' + t(toothy ? 1.12 + r() * 0.1 : 1.3 + r() * 0.35)); v.push('1 1', '1 1');
  const wob = toothy ? '' : '<animateTransform attributeName="transform" type="rotate" additive="sum" values="0;' + t(4 + r() * 3) + ';0;' + t(-(3 + r() * 3)) + ';0;0" keyTimes="0;0.15;0.3;0.45;0.62;1" dur="' + dur + 's" begin="-' + at + 's" repeatCount="indefinite"/>';
  return '<g transform="translate(' + mx + ' ' + my + ')"><g><animateTransform attributeName="transform" type="scale" values="' + v.join(';') + '" keyTimes="' + keys + '" dur="' + dur + 's" begin="-' + at + 's" repeatCount="indefinite"/>' + wob +
    '<g transform="translate(' + t(-cx) + ' ' + t(-(cy + 46)) + ')">' + markup + '</g></g></g>';
}
// ---------- mouth markup ----------
function mouthMarkup(style,cx,cy,ink,rng) {
  const my=cy+46;
  let out='';
  const q2=(a,b,c,t)=>(1-t)*(1-t)*a+2*(1-t)*t*b+t*t*c, n1=(v)=>v.toFixed(1), dark='#0a0a0a', bone='#f4efe2';
  if(style==='jagged_grin'){
    // a wide crescent packed with pointed teeth, top and bottom set between each other
    const W=28, up=(t)=>[cx-W+2*W*t, q2(my-9,my+9,my-9,t)], lo=(t)=>[cx-W+2*W*t, q2(my-9,my+31,my-9,t)], P=(a)=>n1(a[0])+','+n1(a[1]);
    out+='<path d="M'+P(up(0))+' Q'+cx+','+(my+9)+' '+P(up(1))+' Q'+cx+','+(my+31)+' '+P(up(0))+' Z" fill="'+dark+'" stroke="'+ink+'" stroke-width="2.2" stroke-linejoin="round"/>';
    const tooth=(edge,far,a,b,k)=>{ const m=(a+b)/2+(rng()-0.5)*0.02, x=edge(m), y=far(m); return 'M'+P(edge(a))+' L'+n1(x[0])+','+n1(x[1]+(y[1]-x[1])*k)+' L'+P(edge(b))+' Z '; };
    let d=''; for(let i=0;i<7;i++) d+=tooth(up,lo,0.09+i*0.1171,0.09+(i+1)*0.1171,0.72); for(let i=0;i<6;i++) d+=tooth(lo,up,0.148+i*0.1171,0.148+(i+1)*0.1171,0.62);
    out+='<path d="'+d+'" fill="'+bone+'" stroke="'+dark+'" stroke-width="0.8" stroke-linejoin="round"/>';
  } else if(style==='clenched_teeth'){
    // bared and biting down: two rows of points locked together, the corners dragged down
    const W=25, n=8, top=(x)=>my-7+Math.pow(Math.abs(x)/W,2)*7, bot=(x)=>my+9+Math.pow(Math.abs(x)/W,2)*1;
    const d='M'+n1(cx-W)+','+n1(my+2)+' Q'+n1(cx-W*0.6)+','+n1(my-7)+' '+cx+','+n1(my-7)+' Q'+n1(cx+W*0.6)+','+n1(my-7)+' '+n1(cx+W)+','+n1(my+2)+' L'+n1(cx+W-2)+','+n1(my+10)+' Q'+cx+','+n1(my+8)+' '+n1(cx-W+2)+','+n1(my+10)+' Z';
    out+='<path d="'+d+'" fill="'+bone+'" stroke="'+ink+'" stroke-width="2.2" stroke-linejoin="round"/>';
    let z='M'+n1(cx-W+1)+','+n1(my+5); for(let i=1;i<=n*2;i++){ const x=-W+1+i*(2*W-2)/(n*2); z+=' L'+n1(cx+x)+','+n1(i%2?top(x)+3.5:i===n*2?my+5:bot(x)-3); }
    out+='<path d="'+z+'" stroke="'+dark+'" stroke-width="1.9" fill="none" stroke-linejoin="round"/>';
  } else if(style==='scream'){
    // stretched open, ringed with teeth
    const Rx=14, Ry=15, y0=my+8, pt=(a,k)=>n1(cx+Math.cos(a)*Rx*k)+','+n1(y0+Math.sin(a)*Ry*k); let e='', d='';
    for(let i=0;i<16;i++) e+=(i?' L':'M')+pt(Math.PI*2*i/16,0.96+rng()*0.09);
    out+='<path d="'+e+' Z" fill="'+dark+'" stroke="'+ink+'" stroke-width="2.4" stroke-linejoin="round"/>';
    for(const s of [-1,1]) for(let i=0;i<4;i++){ const a=s*Math.PI/2+(i-1.5)*0.5; d+='M'+pt(a-0.24,0.95)+' L'+pt(a+(rng()-0.5)*0.06,0.46+rng()*0.1)+' L'+pt(a+0.24,0.95)+' Z '; }
    out+='<path d="'+d+'" fill="'+bone+'"/>';
  } else if(style==='sewn_smile'){
    // cut cheek to cheek and sewn shut with crossed thread
    const W=29, y=(t)=>q2(my-10,my+17,my-10,t);
    out+='<path d="M'+(cx-W)+','+(my-10)+' Q'+cx+','+(my+17)+' '+(cx+W)+','+(my-10)+' Q'+cx+','+(my+22)+' '+(cx-W)+','+(my-10)+' Z" fill="'+dark+'" stroke="'+ink+'" stroke-width="1.8" stroke-linejoin="round"/>';
    for(let i=0;i<8;i++){ const t=0.09+i*0.117, x=cx-W+2*W*t, yy=y(t)+1.2, l=5+rng()*1.4, k=i%2?2.6:-2.6; out+='<path d="M'+n1(x-k)+','+n1(yy-l)+' L'+n1(x+k)+','+n1(yy+l)+'" stroke="'+ink+'" stroke-width="1.6" stroke-linecap="round"/>'; }
  } else if(style==='flat'){
    out+=`<path d="${roughLine(cx-20,my,cx+20,my,rng,2)}" stroke="${ink}" stroke-width="2" fill="none"/>`;
  } else if(style==='grin'){
    out+=`<path d="M${(cx-24).toFixed(0)},${my} Q${cx},${(my+18).toFixed(0)} ${(cx+24).toFixed(0)},${my}" stroke="${ink}" stroke-width="2" fill="none"/>`;
    out+=`<path d="M${(cx-22).toFixed(0)},${my} L${(cx+22).toFixed(0)},${my}" stroke="${ink}" stroke-width="1" fill="none"/>`;
  } else if(style==='stitched'){
    out+=`<path d="${roughLine(cx-24,my,cx+24,my,rng,1.5)}" stroke="${ink}" stroke-width="2" fill="none"/>`;
    for(let i=0;i<7;i++){
      const sx=cx-21+i*7;
      out+=`<path d="${roughLine(sx-2,my-5,sx+2,my+5,rng,1)}" stroke="${ink}" stroke-width="1.2" fill="none"/>`;
    }
  } else if(style==='snarl'){
    out+=`<path d="M${(cx-24).toFixed(0)},${(my-4).toFixed(0)} Q${(cx+4).toFixed(0)},${(my+8).toFixed(0)} ${(cx+24).toFixed(0)},${(my-8).toFixed(0)}" stroke="${ink}" stroke-width="2" fill="none"/>`;
    out+=`<rect x="${(cx-22).toFixed(0)}" y="${(my-4).toFixed(0)}" width="${(8+rng()*8).toFixed(0)}" height="7" rx="1" fill="white" stroke="${ink}" stroke-width="1"/>`;
  } else if(style==='fangs'){
    out+=`<path d="M${(cx-26).toFixed(0)},${my} Q${cx},${(my+10).toFixed(0)} ${(cx+26).toFixed(0)},${my}" stroke="${ink}" stroke-width="2" fill="none"/>`;
    [[cx-10,my],[cx+10,my]].forEach(([fx,fy])=>{
      out+=`<path d="M${fx},${fy} L${(fx-4).toFixed(0)},${(fy+12).toFixed(0)} L${(fx+4).toFixed(0)},${(fy+12).toFixed(0)}Z" fill="white" stroke="${ink}" stroke-width="1"/>`;
    });
  } else if(style==='smirk'){
    // lopsided: flat on one side, curling up at the other corner, with a little dimple
    const sd=rng()<0.5?-1:1;
    out+=`<path d="M${cx-20*sd},${my+2} Q${cx+4*sd},${my+6} ${cx+20*sd},${my-6}" stroke="${ink}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    out+=`<path d="M${cx+19*sd},${my-9} q${3*sd},2 ${2*sd},6" stroke="${ink}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
  } else if(style==='frown'){
    out+=`<path d="M${cx-18},${my+6} Q${cx},${my-8} ${cx+18},${my+6}" stroke="${ink}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    out+=`<path d="M${cx-21},${my+5} l-3,3 M${cx+21},${my+5} l3,3" stroke="${ink}" stroke-width="1.3" fill="none" stroke-linecap="round" opacity="0.8"/>`;
  } else if(style==='wobbly'){
    // nervous zig-zag line
    let d=`M${cx-22},${my}`;
    for(let i=1;i<=8;i++) d+=` L${cx-22+i*5.5},${(my+(i%2?-3.5:3.5)+(rng()-0.5)*1.5).toFixed(1)}`;
    out+=`<path d="${d}" stroke="${ink}" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
  } else if(style==='tongue'){
    // cheeky smile with the tongue poking out (tongue drawn in ink outline, hatched, so it works on any head)
    out+=`<path d="M${cx-20},${my-2} Q${cx},${my+12} ${cx+20},${my-2}" stroke="${ink}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    out+=`<path d="M${cx+2},${my+4} q0,13 8,13 q8,0 7,-15" stroke="${ink}" stroke-width="1.8" fill="none" stroke-linejoin="round"/>`;
    out+=`<path d="M${cx+9.5},${my+7} l0,6" stroke="${ink}" stroke-width="1.1" opacity="0.7"/>`;
  } else if(style==='pout'){
    // small pursed lips: a squashed ink ring with a crease line
    out+=`<ellipse cx="${cx}" cy="${my+2}" rx="8" ry="6" fill="none" stroke="${ink}" stroke-width="2.2"/>`;
    out+=`<path d="M${cx-4},${my+2} L${cx+4},${my+2}" stroke="${ink}" stroke-width="1.2" stroke-linecap="round" opacity="0.8"/>`;
  } else if(style==='buck_tooth'){
    // wide smile with two big front teeth hanging over the lip
    out+=`<path d="M${cx-22},${my-2} Q${cx},${my+10} ${cx+22},${my-2}" stroke="${ink}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    out+=`<path d="M${cx-8},${my+3.5} L${cx-8},${my+13} L${cx+8},${my+13} L${cx+8},${my+3.5}" fill="white" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>`;
    out+=`<path d="M${cx},${my+5} L${cx},${my+13}" stroke="${ink}" stroke-width="1.3"/>`;
  } else if(style==='drool'){
    // slack crooked line with a drip falling from one corner
    out+=`<path d="M${cx-20},${my-1} Q${cx-4},${my+4} ${cx+18},${my+2}" stroke="${ink}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    out+=`<path d="M${cx+15},${my+3} q-1,8 0,12 a3,3 0 1 0 3,0 q1,-5 -1,-12" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linejoin="round"/>`;
  }
  return out;
}

// ---------- head fill / shading ----------
function headFillMarkup(style,headPath,cx,cy,headRx,headRy,ink,rng) {
  if(style==='outline') return '';
  let out='';
  let hk=5381; for (let i=0;i<headPath.length;i++) hk=((hk*33)^headPath.charCodeAt(i))>>>0;
  const clipId='hf_'+hk.toString(36);   // named after this exact head: a name shared by many pieces made a gallery clip one face's shading to another's outline
  out+=`<clipPath id="${clipId}"><path d="${headPath}"/></clipPath>`;
  out+=`<g clip-path="url(#${clipId})">`;
  // Fixed key-light convention: light sits above-left of the head, so shading
  // reads as one consistent lit side / shadow side across every piece —
  // classic ink-illustration form shading rather than flat noise.
  const lightX=cx-headRx*0.55, lightY=cy-headRy*0.85;
  const maxDist=Math.hypot(headRx,headRy)*2.1;
  if(style==='light_shade'){
    out+=formHatch(cx-headRx,cy-headRy,headRx*2,headRy*2,rng,10,65,ink,lightX,lightY,maxDist,0.22,0.6);
  } else if(style==='hatch_shade'){
    out+=formHatch(cx-headRx,cy-headRy,headRx*2,headRy*2,rng,7,60,ink,lightX,lightY,maxDist,0.26,0.7);
    out+=formHatch(cx-headRx,cy-headRy,headRx*2,headRy*2,mulberry32((rng()*99999)|0),16,148,ink,lightX,lightY,maxDist,0.15,0.5);
  } else if(style==='heavy_shade'){
    out+=formHatch(cx-headRx,cy-headRy,headRx*2,headRy*2,rng,5,60,ink,lightX,lightY,maxDist,0.34,0.85);
    out+=formHatch(cx-headRx,cy-headRy,headRx*2,headRy*2,mulberry32((rng()*99999)|0),6,152,ink,lightX,lightY,maxDist,0.22,0.65);
    // stippled ink-halftone core shadow, deep in the shaded (lower-right) zone
    const shadowX=cx+headRx*0.5, shadowY=cy+headRy*0.7, coreR=headRx*0.95;
    for(let i=0;i<40;i++){
      const sx=cx+(rng()-0.5)*headRx*1.7, sy=cy+(rng()-0.5)*headRy*1.7;
      const d=Math.hypot(sx-shadowX,sy-shadowY);
      if(d>coreR) continue;
      out+=`<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${(0.5+rng()*0.9).toFixed(1)}" fill="${ink}" opacity="${Math.max(0.05,(0.5-d/(coreR*2))).toFixed(2)}"/>`;
    }
  } else if(style==='ink_black'){
    // Was filling with `ink` (the CONTRAST color) — on a dark background that's
    // near-white, making the head render light grey instead of black, and
    // erasing contrast for the nose/mouth (also drawn in ink) on top of it.
    // Genuinely dark fill, independent of background, fixes both.
    out+=`<path d="${headPath}" fill="#0a0a0a" opacity="0.92"/>`;
  } else if(style==='splatter'){
    for(let i=0;i<20;i++){
      const sx=cx+(rng()-0.5)*headRx*1.6, sy=cy+(rng()-0.5)*headRy*1.6, sr=rng()*6+1;
      out+=`<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr.toFixed(1)}" fill="${ink}" opacity="${(rng()*0.4+0.1).toFixed(2)}"/>`;
    }
  }
  out+='</g>';
  return out;
}

// ---------- ink style (stroke weight + jitter) ----------
function inkParams(style,rng) {
  if(style==='clean_line') return { sw:1.8, jit:1.2 };
  if(style==='sketchy')    return { sw:2.0+(rng()-0.5)*0.4, jit:2.2 };
  if(style==='heavy_ink')  return { sw:3.0+(rng()-0.5)*0.6, jit:1.8 };
  if(style==='loose')      return { sw:1.6+(rng()-0.5)*0.6, jit:3.5 };
  if(style==='chaotic')    return { sw:2.2+(rng()-0.5)*1.0, jit:4.5 };
  return { sw:2, jit:2 };
}


// ---------- v3 polish: silhouettes, odd features, compositions, auras ----------
// Head outlines beyond the ellipse/box/angular trio: the cone is a polar profile around (cx, cy) (wx/wy scale
// the ellipse radius at angle a; sin a > 0 is the lower half), the abstract shard a set of doubled corners. The face zone (eyes at cy-12, mouth near
// cy+48) always stays inside the outline, so every face feature still lands on the head.
function headOutline(id, cx, cy, rx, ry, rng, jit, corners) {
  const N = 28, pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    let wx = 1, wy = 1;
    if (id === 'cone')   { if (s < 0) { wx = 1 - 0.5 * s * s; wy = 1 + 0.2 * s * s; } }
    pts.push([cx + c * rx * wx, cy + s * ry * wy]);
  }
  if (id === 'abstract') {
    // a faceted shard: irregular vertices, each doubled so the smoother keeps a sharp corner there
    pts.length = 0;
    const angs = [-90, -38, 4, 52, 96, 138, 182, 228];
    for (const d of angs) {
      const a = (d + rj(rng, 9)) * Math.PI / 180, r = 0.88 + rng() * 0.24;
      const p = [cx + Math.cos(a) * rx * r + rj(rng, jit), cy + Math.sin(a) * ry * Math.max(0.92, r) + rj(rng, jit)];
      pts.push(p, [p[0] + 0.01, p[1] + 0.01]);   // jittered once, then doubled: a clean corner, no tiny loop
      if (corners) corners.push(p);
    }
    return smoothPath(pts, true);
  }
  return roughPath(pts, rng, jit);
}

// x where the drawn head outline crosses height y, on the left (side -1) or right (side 1)
function headXAt(d, y, cx, side) {
  if (side < 0) return headLeftX(d, y, cx);
  const segs = d.match(/[MC][^MCZ]*/g) || []; const pts = []; let px = 0, py = 0;
  for (const sg of segs) { const n = sg.slice(1).split(/[ ,]+/).filter(Boolean).map(Number);
    if (sg[0] === 'M') { px = n[0]; py = n[1]; pts.push([px, py]); continue; }
    for (let k = 1; k <= 40; k++) { const t = k / 40, u = 1 - t;
      pts.push([u*u*u*px+3*u*u*t*n[0]+3*u*t*t*n[2]+t*t*t*n[4], u*u*u*py+3*u*u*t*n[1]+3*u*t*t*n[3]+t*t*t*n[5]]); }
    px = n[4]; py = n[5]; }
  let best = null;
  for (let k = 1; k < pts.length; k++) { const [x1, y1] = pts[k-1], [x2, y2] = pts[k];
    if ((y1 - y) * (y2 - y) > 0 || y1 === y2) continue;
    const x = x1 + (x2 - x1) * (y - y1) / (y2 - y1);
    if (x > cx && (best === null || x > best)) best = x; }
  return best;
}

// small 8-point ink spark (the starburst motif, used for sparks and antenna tips)
function sparkMark(x, y, r, fill, ink, rot) {
  let d = '';
  for (let i = 0; i < 16; i++) { const a = rot + (i / 16) * Math.PI * 2, rr = i % 2 ? r * 0.34 : (i % 4 ? r * 0.7 : r);
    d += (i ? 'L' : 'M') + (x + Math.cos(a) * rr).toFixed(1) + ',' + (y + Math.sin(a) * rr).toFixed(1); }
  return `<path d="${d}Z" fill="${fill}" stroke="${ink}" stroke-width="0.9" stroke-linejoin="round"/>`;
}

// scarf worn around the neck: a band that hugs the neck under the chin and flares onto the shoulders, with a
// knot and a hanging tail. Drawn unscaled from the real neck width (nw) and shoulder line (sy), so it sits
// on the body on every head shape and build instead of floating between head and shoulders.
// animate only: a scarf tail swings gently about where it leaves the knot, each at its own pace (own stream)
function scarfSwing(markup, x, y, amp, r) {
  const t = (v) => (+v).toFixed(2), dir = r() < 0.5 ? 1 : -1, a = amp * (0.75 + r() * 0.5), dur = t(2.6 + r() * 1.8), at = t(r() * 4);
  const v = [0, a * dir, 0, -a * dir * 0.7, 0].map((d) => t(d) + ' ' + t(x) + ' ' + t(y)).join(';');
  return '<g>' + markup + '<animateTransform attributeName="transform" type="rotate" values="' + v + '" keyTimes="0;0.25;0.5;0.75;1" calcMode="spline" keySplines="0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1" dur="' + dur + 's" begin="-' + at + 's" repeatCount="indefinite"/></g>';
}
// long wrap: two puffy rolls wound round the neck, then two long tails hanging down the chest (one over the
// other) with stripes across them and a fringe at each end
function scarfWrapMarkup(cx, neckY, sy, nw, Wb, ink, rng, classic, col, live) {
  const rp = classic ? roughPathClassic : roughPath, rl = classic ? roughLineClassic : roughLine;
  const fill = col || ink, stripe = col ? shadeColor(col, hexLuma(col) > 140 ? -30 : 38) : shadeColor(ink, ink === '#e8e8e8' ? -35 : 35);
  const t = neckY - 2, b = sy + 16, W1 = nw + 9, W2 = Math.min(Wb * 0.5, nw + 44), side = rng() < 0.5 ? -1 : 1;
  let out = '';
  const tail = (x0, lean, len, wid) => {   // a hanging tail with cross stripes and fringe, rooted at (x0, b - 6)
    const y0 = b - 6, x1 = x0 + lean, y1 = y0 + len;
    let m = `<path d="${rp([[x0 - wid, y0], [x0 + wid, y0], [x1 + wid * 0.92, y1], [x1 - wid * 0.92, y1]], rng, 1.1)}" fill="${fill}" fill-opacity="${col ? 0.96 : 0.88}" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`;
    for (const f of [0.55, 0.7]) { const yy = y0 + len * f, xx = x0 + lean * f; m += `<path d="${rl(xx - wid * 0.9, yy, xx + wid * 0.9, yy + 1, rng, 0.5)}" stroke="${stripe}" stroke-width="2.6" fill="none" opacity="0.8"/>`; }
    let fr = ''; for (let i = -2; i <= 2; i++) fr += `<path d="${rl(x1 + i * wid * 0.4, y1, x1 + i * wid * 0.42 + lean * 0.06, y1 + 9 + rng() * 3, rng, 0.4)}" stroke="${ink}" stroke-width="1.3" fill="none"/>`;
    return { m, fr, x1, y1 };
  };
  // back tail first (it sits under the front one), then the rolls, then the front tail over everything
  const back = tail(cx + side * W1 * 0.15, side * (10 + rng() * 6), 70 + rng() * 14, 9);
  const front = tail(cx - side * W1 * 0.35, -side * (6 + rng() * 6), 84 + rng() * 16, 10);
  const sway = (tl, rootX, amp) => { if (!live) return tl.m + tl.fr; const r = mulberry32(((rootX * 977) ^ (neckY * 131)) >>> 0); return scarfSwing(tl.m + scarfSwing(tl.fr, tl.x1, tl.y1, 9, r), rootX, b - 6, amp, r); };
  out += sway(back, cx + side * W1 * 0.15, 4);
  const roll = (y, w, h) => `<path d="${rp([[cx - w, y - h * 0.4], [cx, y + h * 0.15], [cx + w, y - h * 0.4], [cx + w + 4, y + h * 0.35], [cx, y + h * 0.95], [cx - w - 4, y + h * 0.35]], rng, 1.2)}" fill="${fill}" fill-opacity="${col ? 0.96 : 0.88}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>`;
  out += roll(t + 13, W1 + 4, 25) + roll(b - 8, (W1 + W2) / 2, 18);
  for (const y of [t + 14, b - 6]) out += `<path d="M${(cx - W1).toFixed(1)},${(y + 2).toFixed(1)} Q${cx},${(y + 11).toFixed(1)} ${(cx + W1).toFixed(1)},${(y + 2).toFixed(1)}" stroke="${stripe}" stroke-width="1.8" fill="none" opacity="0.6"/>`;
  out += sway(front, cx - side * W1 * 0.35, 3);
  return out;
}
function scarfMarkup(cx, neckY, sy, nw, Wb, ink, rng, classic, col, live) {
  const rp = classic ? roughPathClassic : roughPath, rl = classic ? roughLineClassic : roughLine;
  const t = neckY + 2, b = sy + 12, W1 = nw + 5, W2 = Math.min(Wb * 0.46, nw + 38), side = rng() < 0.5 ? -1 : 1;
  const fill = col || ink;   // the scarf's own colour (older metadata without one keeps the ink-coloured scarf)
  const stripe = col ? shadeColor(col, hexLuma(col) > 140 ? -30 : 38) : shadeColor(ink, ink === '#e8e8e8' ? -35 : 35);
  let out = '';
  const band = rp([[cx - W1, t], [cx, t + 5], [cx + W1, t], [cx + W1 + 6, (t + b) / 2], [cx + W2, b - 4], [cx + W2 * 0.55, b + 6], [cx, b + 10], [cx - W2 * 0.55, b + 6], [cx - W2, b - 4], [cx - W1 - 6, (t + b) / 2]], rng, 1.2);
  out += `<path d="${band}" fill="${fill}" fill-opacity="${col ? 0.95 : 0.86}" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`;
  // stripes follow the curve of the band, shaded off the band's own ink so they show on light or dark
  for (let i = 1; i <= 3; i++) {
    const f = i / 4, y = t + 4 + (b - t) * f, w = (W1 + 6 + (W2 - W1 - 6) * f * f) * 0.86;   // inside the band's edges
    out += `<path d="M${(cx - w).toFixed(1)},${(y - 2).toFixed(1)} Q${cx},${(y + 8 + f * 6).toFixed(1)} ${(cx + w).toFixed(1)},${(y - 2).toFixed(1)}" stroke="${stripe}" stroke-width="1.6" fill="none" opacity="0.55"/>`;
  }
  // knot and tail hanging onto the chest on one side
  const kx = cx + side * W1 * 0.7, ky = b - 2;
  out += `<path d="${rp([[kx - 8, ky - 6], [kx + 8, ky - 6], [kx + 9, ky + 6], [kx - 9, ky + 6]], rng, 1)}" fill="${fill}" stroke="${ink}" stroke-width="1.5"/>`;
  const tx = kx + side * (14 + rng() * 8), ty = ky + 58 + rng() * 14;
  let tl = `<path d="${rp([[kx - 7, ky + 4], [kx + 7, ky + 4], [tx + 7 + side * 2, ty], [tx - 7 + side * 2, ty]], rng, 1.2)}" fill="${fill}" fill-opacity="${col ? 0.95 : 0.86}" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`;
  tl += `<path d="${rl(kx - 4 + side, ky + 20, tx - 4 + side * 2, ty - 10, rng, 0.6)}" stroke="${stripe}" stroke-width="1.4" fill="none" opacity="0.5"/>`;
  for (let i = -1; i <= 1; i++) tl += `<path d="${rl(tx + i * 4 + side * 2, ty, tx + i * 4 + side * 3, ty + 7, rng, 0.4)}" stroke="${ink}" stroke-width="1.3" fill="none"/>`;
  // animate: the tail swings from the knot; drawn before the knot so the knot covers its root
  if (live) { const kn = out.lastIndexOf('<path'); out = out.slice(0, kn) + scarfSwing(tl, kx, ky + 4, 5, mulberry32(((kx * 977) ^ (ky * 131)) >>> 0)) + out.slice(kn); }
  else out += tl;
  return out;
}

// ---------- render from explicit trait objects (used by UI lock system) ----------

// crisp spark crackle (animate only): discrete on/off bursts like a lightning strobe, never a smooth fade
function sparkFlash(inner, d, b, lo) {
  const v = `${lo};${lo};1;0.1;1;0.3;1;0.15;${lo};${lo}`;
  return `<g opacity="${lo}"><animate attributeName="opacity" values="${v}" keyTimes="0;0.5;0.53;0.56;0.6;0.63;0.67;0.7;0.76;1" dur="${d.toFixed(2)}s" begin="-${b.toFixed(2)}s" calcMode="discrete" repeatCount="indefinite"/>${inner}</g>`;
}

// ---------- living background (animate on) ----------
// Added only to the animated variant, so the still art is byte-identical. Small dots / stars twinkle,
// soft clouds and haze drift, and an ambient layer (a slow drifting light and a few rising motes)
// sits behind the character. Timing comes from its own seeded stream, so no trait ever moves.
function liveBg(m, seed, index, hints) {
  hints = hints || {};
  const r = mulberry32((((seed ?? 0) * 7717) + (index | 0) * 313 + 9) >>> 0);
  let tw = 0, dr = 0, fl = 0, rn = 0;
  const num = (a, k) => { const x = new RegExp('\\b' + k + '="(-?[\\d.]+)"').exec(a); return x ? +x[1] : NaN; };
  const op = (a) => { const o = num(a, 'opacity'); return isNaN(o) ? 1 : o; };
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };
  const t = (v) => v.toFixed(2);
  // dots / stars twinkle (or drift down as snow); moons, suns and halos breathe
  m = m.replace(/<circle\b([^>]*?)\/>/g, (all, a) => {
    const rad = num(a, 'r'), o = op(a);
    if (isNaN(rad)) return all;
    if (rad <= 4.5 && !hints.noTwinkle) {
      if (tw >= 80) return all;
      tw++;
      const d = 1.8 + r() * 3, b = r() * 6;
      if (hints.fall) {
        const fd = 5 + r() * 5, fx = (r() - 0.5) * 30;
        return `<circle${a}><animateTransform attributeName="transform" type="translate" values="0 -60;${t(fx)} 60" dur="${t(fd)}s" begin="-${t(b)}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;${o};${o};0" keyTimes="0;0.15;0.85;1" dur="${t(fd)}s" begin="-${t(b)}s" repeatCount="indefinite"/></circle>`;
      }
      return `<circle${a}><animate attributeName="opacity" values="${o};${t(o * 0.2)};${o}" dur="${t(d)}s" begin="-${t(b)}s" repeatCount="indefinite"/></circle>`;
    }
    if (rad >= 12 && rad <= 80) {
      return `<circle${a}><animate attributeName="r" values="${rad};${t(rad * 1.06)};${rad}" dur="${t(3.5 + r() * 2.5)}s" begin="-${t(r() * 3)}s" repeatCount="indefinite"/></circle>`;
    }
    return all;
  });
  // soft clouds / haze / fog drift
  m = m.replace(/<ellipse\b([^>]*?)\/>/g, (all, a) => {
    if (op(a) > 0.6 || dr >= 20) return all;
    dr++;
    const dx = Math.round((10 + r() * 22) * (r() < 0.5 ? -1 : 1));
    return `<ellipse${a}><animateTransform attributeName="transform" type="translate" values="0 0;${dx} 0;0 0" dur="${t(12 + r() * 14)}s" begin="-${t(r() * 10)}s" repeatCount="indefinite"/></ellipse>`;
  });
  // small lit windows flicker now and then
  m = m.replace(/<rect\b([^>]*?)\/>/g, (all, a) => {
    const w = num(a, 'width'), h = num(a, 'height'), f = /\bfill="(#[0-9a-fA-F]{6})"/.exec(a);
    if (!(w <= 26 && h <= 26) || !f || lum(f[1]) < 140 || fl >= 30) return all;
    fl++;
    const o = op(a), k = 0.3 + r() * 0.5;
    return `<rect${a}><animate attributeName="opacity" values="${o};${o};${t(o * 0.2)};${o};${t(o * 0.35)};${o};${o}" keyTimes="0;${t(k)};${t(k + 0.03)};${t(k + 0.06)};${t(k + 0.09)};${t(k + 0.12)};1" dur="${t(4 + r() * 6)}s" repeatCount="indefinite"/></rect>`;
  });
  // rain streaks fall
  m = m.replace(/<line\b([^>]*?)\/>/g, (all, a) => {
    if (rn >= 60) return all;
    rn++;
    const o = op(a), d = 0.7 + r() * 0.5, b = r() * 2;
    return `<line${a}><animateTransform attributeName="transform" type="translate" values="9 -40;-9 40" dur="${t(d)}s" begin="-${t(b)}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;${o};${o};0" keyTimes="0;0.2;0.8;1" dur="${t(d)}s" begin="-${t(b)}s" repeatCount="indefinite"/></line>`;
  });
  // rolling waves (smooth T-curves) sway sideways
  m = m.replace(/<path\b([^>]*?\bd="[^"]*\bT [^"]*"[^>]*?)\/>/g, (all, a) =>
    `<path${a}><animateTransform attributeName="transform" type="translate" values="0 0;-28 2;0 0" dur="${t(4.5 + r() * 3)}s" begin="-${t(r() * 4)}s" repeatCount="indefinite"/></path>`);
  // lightning: the bolt strikes, flickers and fades
  if (hints.flash) m = `<g opacity="0.08"><animate attributeName="opacity" values="0.08;0.08;1;0.25;1;0.08;0.08" keyTimes="0;0.55;0.57;0.6;0.63;0.72;1" dur="${t(4 + r() * 3)}s" repeatCount="indefinite"/>${m}</g>`;
  return m;
}
// scene motion helpers (animate on): kinds can be combined, e.g. 'drift sweep'
function sceneWrap(m, kinds, seed, index, W, H, X, Y) {
  W = W || 600; H = H || 600; X = X || 0; Y = Y || 0;
  const r = mulberry32((((seed ?? 0) * 4093) + (index | 0) * 151 + 29) >>> 0), t = (v) => v.toFixed(2);
  const has = (k) => (' ' + kinds + ' ').indexOf(' ' + k + ' ') >= 0;
  let out = m;
  // drift / jitter move the whole background: draw it 4% larger so its edges never come into view
  // (a 6-7px drift used to uncover a strip down the side, white in GIFs)
  if (has('drift') || has('jitter')) { const cx = X + W / 2, cy = Y + H / 2; out = '<g transform="translate(' + t(cx) + ' ' + t(cy) + ') scale(1.04) translate(' + t(-cx) + ' ' + t(-cy) + ')">' + out + '</g>'; }
  if (has('drift')) out = `<g><animateTransform attributeName="transform" type="translate" values="0 0;${t(W * 0.014)} ${t(-H * 0.008)};${t(-W * 0.01)} ${t(H * 0.006)};0 0" dur="${t(16 + r() * 8)}s" begin="-${t(r() * 10)}s" repeatCount="indefinite"/>${out}</g>`;
  if (has('breathe')) out = `<g opacity="1"><animate attributeName="opacity" values="1;0.72;1" dur="${t(3.5 + r() * 2.5)}s" begin="-${t(r() * 3)}s" repeatCount="indefinite"/>${out}</g>`;
  if (has('jitter')) out = `<g><animateTransform attributeName="transform" type="translate" values="0 0;${t(W * 0.005)} ${t(-H * 0.003)};${t(-W * 0.004)} ${t(H * 0.002)};${t(W * 0.002)} ${t(H * 0.005)};0 0" dur="0.7s" calcMode="discrete" repeatCount="indefinite"/>${out}</g>`;
  if (has('sweep')) out += `<rect x="${X}" y="${Y}" width="${W}" height="${t(H * 0.06)}" fill="#ffffff" opacity="0.07"><animateTransform attributeName="transform" type="translate" values="0 ${t(-H * 0.08)};0 ${t(H * 1.02)}" dur="${t(4 + r() * 3)}s" begin="-${t(r() * 4)}s" repeatCount="indefinite"/></rect>`;
  if (has('rise')) for (let i = 0; i < 6; i++) { const x = X + r() * W, d = 5 + r() * 5, b = r() * 8; out += `<circle cx="${t(x)}" cy="${t(Y + H * 0.92)}" r="${t(W * (0.004 + r() * 0.006))}" fill="none" stroke="#e8f0ec" stroke-width="${t(W * 0.0025)}" opacity="0"><animate attributeName="opacity" values="0;0.6;0" dur="${t(d)}s" begin="-${t(b)}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="0 0;${t((r() - 0.5) * W * 0.04)} ${t(-H * 0.35)}" dur="${t(d)}s" begin="-${t(b)}s" repeatCount="indefinite"/></circle>`; }
  return out;
}
function ambientBg(x, y, w, h, uid, seed, index) {
  const r = mulberry32((((seed ?? 0) * 9907) + (index | 0) * 211 + 3) >>> 0);
  const id = 'amb' + String(uid).replace(/\W/g, '');
  // (the drifting soft light was removed: on dark scenes it read as a white glow around the head)
  let s = ''; r();
  for (let i = 0; i < 9; i++) {
    const cx = x + r() * w, cy = y + h * (0.55 + r() * 0.45), rise = h * (0.45 + r() * 0.4), d = (7 + r() * 7).toFixed(1), b = (r() * 12).toFixed(1);
    s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(w * (0.003 + r() * 0.003)).toFixed(2)}" fill="#ffffff" opacity="0">`
      + `<animate attributeName="opacity" values="0;0.45;0" dur="${d}s" begin="-${b}s" repeatCount="indefinite"/>`
      + `<animateTransform attributeName="transform" type="translate" values="0 0;${(r() * 30 - 15).toFixed(1)} ${(-rise).toFixed(1)}" dur="${d}s" begin="-${b}s" repeatCount="indefinite"/></circle>`;
  }
  return s;
}

function renderFromTraits(picks, index, seed, opts) {
  const isOneOfOne = !!(opts && opts.isOneOfOne);
  const animate = !!(opts && opts.animate);
  const { background, headShape, headFill, hair, eyeColor, eyeStyle, mouth, clothing, accessory, expression, inkStyle } = picks;
  const rng = mulberry32((seed ?? 0) * 100003 + index);
  // consume the same 11 picks worth of rng so downstream salted streams line up
  for (let i = 0; i < 11; i++) rng();

  // Animation timing is computed from a SEPARATE seeded stream (offset well
  // clear of the trait-picking/rendering streams above) so turning animation
  // on/off never changes which traits were picked — same safety pattern used
  // for the glyph engine. Both eyes share these values so they move in sync.
  let eyeAnimOpts = null;
  const mm0 = MOOD_MOTION[(picks.mood && picks.mood.id) || 'calm'] || MOOD_MOTION.calm;
  const moodRng = mulberry32(((seed ?? 0) * 8191 + index * 211 + 57) >>> 0);
  const moment = animate ? ((picks.moment && picks.moment.id) || 'none') : 'none';
  const mAt = 0.8 + moodRng() * 3.6;   // when in the loop the moment happens
  if (animate) {
    const animRng = mulberry32((seed ?? 0) * 70001 + index * 9973 + 3);
    eyeAnimOpts = {
      animate: true,
      blinkDur: (3.2 + animRng() * 2.6).toFixed(2),
      blinkPhase: (animRng() * 3).toFixed(2),
      pulseDur: (2.2 + animRng() * 1.8).toFixed(2),
      pulsePhase: (animRng() * 2).toFixed(2),
      spinDur: (6 + animRng() * 6).toFixed(2),
      spinDir: animRng() < 0.5 ? 1 : -1,
      blinkKind: mm0.blink
    };
  }

  const W=400, H=480;
  const cx=200, cy=210;
  const isDark = hexLuma(background.bg) < 128;   // was a string compare, which misreads coloured hex
  const ink = isDark ? '#e8e8e8' : '#111111';
  const { sw, jit } = inkParams(inkStyle.id, rng);

  let headRx=70, headRy=80;
  if(headShape.id==='oval')      { headRx=60; headRy=90; }
  if(headShape.id==='square')    { headRx=70; headRy=78; }  // was 72x72: read squat once the rough outline flattened it
  if(headShape.id==='angular')   { headRx=74; headRy=78; }
  if(headShape.id==='skull')     { headRx=66; headRy=82; }
  if(headShape.id==='elongated') { headRx=54; headRy=96; }
  if(headShape.id==='wide')      { headRx=82; headRy=76; }  // was 88x68: looked squashed flat
  if(headShape.id==='sunken')    { headRx=64; headRy=76; }
  if(headShape.id==='abstract')  { headRx=72+rng()*12; headRy=80+rng()*10; }  // was up to 92x100: the biggest ones swallowed the frame
  if(headShape.id==='cone')      { headRx=66; headRy=86; }
  headRy+=10;  // heads read squashed (the rough outline flattens them): a bit taller across the board

  let headPath; const headCorners = [];
  if(headShape.id==='square'){
    headPath=roughPath([[cx-headRx,cy-headRy],[cx+headRx,cy-headRy],[cx+headRx,cy+headRy],[cx-headRx,cy+headRy]],rng,jit);
  } else if(headShape.id==='angular'){
    headPath=roughPath([[cx,cy-headRy],[cx+headRx,cy-headRy*0.3],[cx+headRx*0.9,cy+headRy],[cx,cy+headRy*1.05],[cx-headRx*0.9,cy+headRy],[cx-headRx,cy-headRy*0.3]],rng,jit);
  } else if(headShape.id==='cone' || headShape.id==='abstract'){
    headPath=headOutline(headShape.id,cx,cy,headRx,headRy,rng,jit,headCorners);
  } else {
    headPath=roughEllipse(cx,cy,headRx,headRy,rng,24,jit);
  }

  // The smooth head outline bulges past its corner points (square/angular heads reach well
  // below cy+headRy), which left those heads sitting straight on the shoulders with no neck.
  // Measure the real bottom of the drawn head and hang the neck/body/clothing from that.
  let headBottom=-Infinity, headTop=Infinity; const headPoly=[];
  { const segs=headPath.match(/[MC][^MCZ]*/g)||[]; let px=0,py=0;
    for(const sg of segs){ const n=sg.slice(1).split(/[ ,]+/).filter(Boolean).map(Number);
      if(sg[0]==='M'){px=n[0];py=n[1];headBottom=Math.max(headBottom,py);headTop=Math.min(headTop,py);headPoly.push([px,py]);continue;}
      for(let t=0;t<=1;t+=0.05){const u=1-t,yy=u*u*u*py+3*u*u*t*n[1]+3*u*t*t*n[3]+t*t*t*n[5];headBottom=Math.max(headBottom,yy);headTop=Math.min(headTop,yy);headPoly.push([u*u*u*px+3*u*u*t*n[0]+3*u*t*t*n[2]+t*t*t*n[4],yy]);}
      px=n[4];py=n[5]; } }
  // pointed or slanted head bottoms: the head is narrower than the neck at its lowest point, so the neck's top
  // corners hung in the air. Raise the neck top to where the head is neck-wide (the head is drawn over it).
  const neckLiftFor = (half, top) => { const l = headBottomAt(headPoly, cx - half), r = headBottomAt(headPoly, cx + half);
    if (!isFinite(l) || !isFinite(r)) return 0; const lift = Math.round(top - (Math.min(l, r) - 6)); return lift > 6 ? lift : 0; };
  let neckLift = 0;
  // v3 polish traits (older metadata has none of these: they fall back to the original look)
  const featureId = picks.feature ? picks.feature.id : 'none';
  const auraId = picks.aura ? picks.aura.id : 'none';
  const antennaUp = featureId==='twin_antennae';
  const bodyRy=headBottom-cy>headRy+3?headBottom-cy:headRy;
  const eyeY=cy-12;
  const eyeOffX=headRx*0.38;
  const eyeL=cx-eyeOffX, eyeR2_pos=cx+eyeOffX;
  const eyeSpikes=eyeStyle.id==='starburst_lg'?14:10;
  const eyeR=eyeStyle.id==='starburst_lg'?16:12;
  const hollow=eyeStyle.id==='hollow_star';

  // Square canvas (NFT-standard 1:1): the 400-wide stage is centred in a 480x480 frame.
  // The centre pattern is drawn exactly as before (same rng stream); the side strips get
  // their own clipped copy of the pattern from a separate seeded rng.
  const SW=H, OX=(SW-W)/2, sid=`sq${(seed??0)}_${index}`;
  // v3 portrait crop: head-and-shoulders framing (the whole stage is still drawn; the viewBox zooms in)
  // zoom adapts to the character: big heads and tall/wide hair get a looser crop so nothing is cut off
  const hairTall = ['tentacles','long_wild','dreads','bush','horns','horns_red','spiky'].includes(hair.id);
  const tallHair = hairTall || antennaUp || headShape.id==='cone';
  // tighter than before so the head is bigger in frame and less of the long body shows below it
  let VB = Math.min(440, 366 + Math.max(0, headRy - 90) * 1.6 + Math.max(0, headRx - 72) * 1.2 + (tallHair ? 34 : 0));
  // frame from the real head and shoulders: always show the hair above the head and a good stretch of body below
  // the shoulders (big heads used to push the shoulders to the bottom edge, leaving almost no body)
  const topNeed = cy - headRy - (hair.id === 'tentacles' ? 150 : antennaUp ? 100 : tallHair ? 66 : 30) /* tentacles reach ~140 above the head, antenna tips ~72 plus their wobble */, shoulderY = cy + bodyRy + 22, botNeed = shoulderY + 130;
  VB = Math.min(H, Math.max(VB, botNeed - topNeed, (bodyRy * 2) / 0.45));   // head never fills more than ~45% of the frame
  let VB_Y = Math.max(0, (cy - 30) - VB / 2);
  if (VB_Y + VB < botNeed) VB_Y = botNeed - VB;            // slide down so the body shows...
  if (VB_Y > topNeed) VB_Y = Math.max(0, topNeed);         // ...but never cut the hair off
  VB_Y = Math.min(VB_Y, H - VB);
  let VB_X = cx - VB / 2;
  // pose framing (own stream; 'front' leaves the frame exactly as it was)
  const poseRaw = (picks.pose && picks.pose.id) || 'front', poseId = poseRaw === 'off_centre' ? 'front' : poseRaw === 'lean' ? 'tilt' : poseRaw, poseR = mulberry32(((seed ?? 0) * 6007 + index * 173 + 89) >>> 0);
  const poseSide = poseR() < 0.5 ? -1 : 1, poseTilt = poseId === 'tilt' ? (6 + poseR() * 4) * poseSide : 0;
  if (poseId === 'close_up') {
    // keep the normal frame's top edge (which already clears the tallest hair) and trim from the bottom and
    // sides only, so a close-up never cuts hair, horns or antennae off at the top
    VB = VB * 0.84;
    VB_X = cx - VB / 2;
  }
  const accent=eyeColor.hex, lightBg=!isDark;
  // v3 polish: the spot colour for new marks (antenna tips, compositions, cosmic sparkles). Black eyes would make it
  // near-black and invisible on dark scenes, so those use a soft graphite / bone tone instead.
  const spot = hexLuma(accent) < 50 ? (lightBg ? '#3a3a3a' : '#d8d2c4') : accent;
  // stark whites become warm paper; darks stay as they are
  const paper = lightBg && background.bg !== '#888888' && !background.tone ? '#F1EBDF' : background.bg;
  // flat colour backgrounds: head and body shadows take the background's own hue (a warm brown shadow on a cool
  // blue read as dirty grey); paper backgrounds keep the warm ink-wash brown
  const toneShade = lightBg && background.tone ? shadeColor(background.bg, -55) : null;
  const mixHex = (a, b, t) => '#' + [0, 2, 4].map((o) => Math.round(parseInt(a.substr(1 + o, 2), 16) * (1 - t) + parseInt(b.substr(1 + o, 2), 16) * t).toString(16).padStart(2, '0')).join('');
  const toneSkin = toneShade ? mixHex('#FBF7EF', background.bg, 0.1) : null, shadeOp = (paperOp) => toneShade ? paperOp + 0.1 : paperOp;
  let svg=`<svg width="${SW}" height="${H}" viewBox="${VB_X} ${VB_Y} ${VB} ${VB}" xmlns="http://www.w3.org/2000/svg">`;
  svg+=`<rect x="${-OX}" width="${SW}" height="${H}" fill="${paper}"/>`;
  // one pattern enlarged to fill the square: the old side strips had their own copy, cut off in a straight line
  { const bp0 = bgPattern(background.pattern, background.bg, rng, ink), bp = bp0 && `<g transform="translate(${cx} ${H/2}) scale(${(SW/W).toFixed(3)}) translate(${-cx} ${-H/2})">${bp0}</g>`;
    svg += animate ? sceneWrap((sr => bp.replace(/<path d="M[^"]*(?: L[^"]*){7} Z"[^>]*\/>/g, (m) => sparkFlash(m, 1.8 + sr() * 2.6, sr() * 4, 0.45)))(mulberry32((((seed ?? 0) * 5113) + index * 97 + 17) >>> 0)), '', seed, index, SW, H, -OX, 0) : bp; } // the scene holds still (only its sparks twinkle): a drifting, pulsing backdrop ticked out of step with the character and read as lag
  // accent glow behind the figure (spot colour = eye colour) + paper grain on its own rng stream
  svg+=`<defs><radialGradient id="ag${sid}" cx="50%" cy="46%" r="58%"><stop offset="0" stop-color="${accent}" stop-opacity="${lightBg?0.22:0.3}"/><stop offset="0.6" stop-color="${accent}" stop-opacity="${lightBg?0.07:0.1}"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs>`;
  svg+=`<rect x="${-OX}" width="${SW}" height="${H}" fill="url(#ag${sid})"/>`;
  { const g=mulberry32((seed??0)*100003+index+777); let d='';
    for(let i=0;i<260;i++) d+=`M${(g()*SW-OX).toFixed(0)} ${(g()*H).toFixed(0)}h1.2v1.2h-1.2z`;
    svg+=`<path d="${d}" fill="${lightBg?'#5a4a3a':'#ffffff'}" opacity="${lightBg?0.12:0.07}"/>`; }
  // 'odd' / 'ODD' tag: small hand-lettered words scattered in the sky around the head (never on the figure)
  if ((picks.tag && picks.tag.id === 'odd') || accessory.id === 'graffiti_tag') {
    const tr = mulberry32((seed??0)*100003+index+98), word = isOneOfOne ? 'ODD' : 'odd';
    // always the whole word, fully opaque and in a colour that stands out from the background, so 'odd' always reads
    // (it used to be split into scattered letters half the time and drawn faint). The old random draws are kept so
    // the rest of the piece is unchanged.
    tr(); const apart = false, marks = [word], n = 1, placed = [];
    const bgL = hexLuma(background.bg), far = (c) => Math.abs(hexLuma(c) - bgL);
    const tagCol = far(accent) >= 95 && far(accent) >= far(ink) * 0.6 ? accent : ink;
    // the whole word (not just its centre) keeps a clear gap from the head, hair, ears and horns: every corner of
    // the word's box must sit outside a wide ellipse round the head. If no spot clears it, the roomiest spot is used.
    const hx = headRx + (hair.id === 'tentacles' ? 92 : 56), hy = headRy + (hair.id === 'tentacles' ? 118 : 62), wHalf = 27, wTop = 24;
    const room = (x, y) => Math.min(...[[x - wHalf, y], [x + wHalf, y], [x - wHalf, y - wTop], [x + wHalf, y - wTop], [x, y - wTop / 2]].map(([px, py]) => ((px-cx)/hx)**2 + ((py-(cy-12))/hy)**2));
    let best = null;
    for (let t = 0; t < 160 && placed.length < n; t++) {
      let x = VB_X + 26 + tr() * (VB - 52), y = VB_Y + 24 + tr() * (cy + headRy * 0.55 - VB_Y - 24);
      x = Math.max(VB_X + wHalf + 6, Math.min(VB_X + VB - wHalf - 6, x)); y = Math.max(VB_Y + wTop + 6, y);
      const rm = room(x, y);
      if (rm < 1) { if (!best || rm > best[2]) best = [x, y, rm]; if (t < 159) continue; [x, y] = best; }
      placed.push([x, y]);
      tr(); tr();
      svg += `<g data-tag="odd">` + handLettering(marks[placed.length-1], x, y, tagCol, tr, (tr()-0.5)*24, 1.15 + tr()*0.2, true) + `</g>`;
    }
  }
  if (animate) svg = liveBg(svg, seed, index) + ambientBg(VB_X, VB_Y, VB, VB, sid, seed, index);
  const figStart=svg.length;
  // v3 polish: gilded's gold-leaf flecks sit behind the figure
  if (auraId === 'gilded') {  } else if (auraId === 'gilded') {
    // gold leaf flecks scattered over the scene (the figure's ink turns gold at the end)
    const gg = mulberry32((seed??0)*100003+index+707), gold = lightBg ? '#b8860b' : '#e0bb52'; let d = '';
    for (let i = 0; i < 34; i++) { const x = VB_X + gg()*VB, y = VB_Y + gg()*VB, w = 1.5 + gg()*4.5, h = 1 + gg()*3; d += `M${x.toFixed(1)} ${y.toFixed(1)}l${w.toFixed(1)} ${(gg()-0.5).toFixed(1)}l${(-gg()).toFixed(1)} ${h.toFixed(1)}l${(-w).toFixed(1)} ${(gg()-0.5).toFixed(1)}z`; }
    svg += `<path d="${d}" fill="${gold}" opacity="0.75"/>`;
  }
  // shadow / glow without SVG filters (filters render soft inside <img> on mobile Safari):
  // stacked offset copies of the head silhouette with widening strokes read as a soft shadow
  const headShadowStart = svg.length;
  { const sc = lightBg ? (toneShade || '#3b2f22') : accent, dx = lightBg ? 7 : 0, dy = lightBg ? 9 : 0;
    // one crisp offset silhouette (the old stack of wide faint strokes read as blur)
    const layers = lightBg ? [[0,0.13]] : [[6,0.2]];
    for (const [w,o] of layers) svg+=`<path d="${headPath}" fill="${sc}" stroke="${sc}" stroke-width="${w}" stroke-linejoin="round" opacity="${o}" transform="translate(${dx} ${dy})"/>`; }
  const headShadowEnd = svg.length;   // animated: the head's drop shadow moves with the head (it stayed behind)
  svg+=`<g>`;
  let shoulderAt = () => null;   // height of the drawn shoulder line at x
  // v3.1 body: solid neck + rounded shoulders matching the head (same base fill, wash shading,
  // accent rim and soft shadow), sized to the head; clothing linework is drawn on top of it
  { const skin = lightBg ? (toneSkin || '#FBF7EF') : '#151515', shade = lightBg ? (toneShade || '#2b241d') : '#000';
    const neckY = cy + bodyRy - 4, sy = neckY + 26, { Wb, r, sl = 0 } = buildDims(picks.build ? picks.build.id : 'soft', headRx), bot = H + 40; // shoulders per 'build' trait
    const nw = Math.max(12, headRx * 0.2);
    const f = (v) => v.toFixed(1), ti = Wb * 0.32;
    neckLift = neckLiftFor(Math.max(16, nw + 3), neckY);  // sloped builds: flat only across the collar, then down to the shoulder
    // the drawn shoulder line itself, so fill, rim, shadow and clothing all end exactly where the ink does
    const bust = roughPath(!sl ? [[cx-Wb,bot],[cx-Wb,sy+r],[cx-Wb+r*0.3,sy+r*0.3],[cx-Wb+r,sy],[cx+Wb-r,sy],[cx+Wb-r*0.3,sy+r*0.3],[cx+Wb,sy+r],[cx+Wb,bot]] : [[cx-Wb,bot],[cx-Wb,sy+sl+r],[cx-Wb+r*0.3,sy+sl+r*0.25],[cx-Wb+r,sy+sl*0.75],[cx-ti,sy],[cx+ti,sy],[cx+Wb-r,sy+sl*0.75],[cx+Wb-r*0.3,sy+sl+r*0.25],[cx+Wb,sy+sl+r],[cx+Wb,bot]],mulberry32((seed??0)*100003+index+55),jit*0.6);
    { const bp = flattenPath(bust); shoulderAt = (x) => { const y = headTopAt(bp, x); return isFinite(y) ? y : null; }; }
    const neck = `M${(cx-nw).toFixed(1)},${(neckY-8-neckLift).toFixed(1)} L${(cx+nw).toFixed(1)},${(neckY-8-neckLift).toFixed(1)} L${(cx+nw+3).toFixed(1)},${(sy+6).toFixed(1)} L${(cx-nw-3).toFixed(1)},${(sy+6).toFixed(1)} Z`;
    const sc = lightBg ? (toneShade || '#3b2f22') : accent, dx = lightBg ? 7 : 0, dy = lightBg ? 9 : 0;
    for (const [w,o] of (lightBg ? [[0,0.12]] : [[6,0.18]])) svg+=`<path d="${bust}" fill="${sc}" stroke="${sc}" stroke-width="${w}" stroke-linejoin="round" opacity="${o}" transform="translate(${dx} ${dy})"/>`;
    svg+=`<path d="${bust}" fill="none" stroke="${accent}" stroke-width="${(sw*3.2).toFixed(1)}" stroke-linejoin="round" opacity="0.75" transform="translate(-3.5 -2.5)"/>`;
    svg+=`<path d="${bust}" fill="${skin}"/><path d="${neck}" fill="${skin}"/>`;
    // clothing linework is clipped to the body, so no top edge pokes out past the shoulders (scarves are drawn
    // separately, over it)
    svg+=`<clipPath id="cl${sid}"><path d="${bust}"/></clipPath>`;
    svg+=`<clipPath id="bw${sid}"><path d="${bust}"/><path d="${neck}"/></clipPath><g clip-path="url(#bw${sid})">`
       + `<linearGradient id="nk${sid}"><stop offset="0" stop-color="${shade}" stop-opacity="0.25"/><stop offset="0.3" stop-color="${shade}" stop-opacity="0.08"/><stop offset="1" stop-color="${shade}" stop-opacity="0.6"/></linearGradient><path d="${neck}" fill="${skin}"/><path d="${neck}" fill="url(#nk${sid})"/>`   // the neck goes in first, so the shoulders cover its base
       + `<path d="${bust}" fill="${skin}"/>`
       + roundForm(bust, 'fb'+sid, { shade, accent, light: lightBg ? 0.7 : 0.16, rim: lightBg ? 0.35 : 0.5, k: lightBg ? 0.8 : 1, body: true }) + '</g>';
    svg+=`<path d="${bust}" fill="none" stroke="${ink}" stroke-width="${sw}" stroke-linejoin="round" opacity="0.9"/>`;
  }
  { const nw = Math.max(12, headRx * 0.2), ny = cy + bodyRy - 12 - neckLift, sy = cy + bodyRy + 22, f = (v) => v.toFixed(1), yl = shoulderAt(cx-nw-2) ?? sy, yr = shoulderAt(cx+nw+2) ?? sy;   // they stop on the shoulder line
    svg += `<path d="M${f(cx-nw)},${f(ny)} L${f(cx-nw-2)},${f(yl)} M${f(cx+nw)},${f(ny)} L${f(cx+nw+2)},${f(yr)}" stroke="${ink}" stroke-width="${sw}" fill="none" opacity="0.9"/>`; }
  // soft cast shadow of the head, only where it falls on the neck and body (it used to hang in the air either side)
  svg+=`<g clip-path="url(#bw${sid})"><ellipse cx="${cx+6}" cy="${(cy+bodyRy+7).toFixed(1)}" rx="${(headRx*0.72).toFixed(1)}" ry="14" fill="${lightBg?'#2a2119':'#000'}" opacity="${lightBg?0.2:0.45}"/></g>`;
  // loose ink hatching on the body's shadow side (every outfit), so clothed bodies aren't flat blanks
  { const g = mulberry32((seed??0)*100003+index+171), bx0 = cx + 30, by0 = cy + bodyRy + 70;
    let hd = ''; for (let i = 0; i < 8; i++) { const x = bx0 + i * 6 + (g()-0.5)*4, y = by0 + i * 4 + (g()-0.5)*4; hd += `M${x.toFixed(1)},${y.toFixed(1)} l${(-10+(g()-0.5)*3).toFixed(1)},${(30+(g()-0.5)*8).toFixed(1)} `; }
    svg += `<path d="${hd}" stroke="${ink}" stroke-width="1" fill="none" opacity="0.28" clip-path="url(#cl${sid})"/>`; }
  // clothing linework was drawn for the old, wider shoulders: narrow it by the same ratio so it stays on the body
  { const k = buildDims(picks.build ? picks.build.id : 'soft', headRx).Wb / Math.max(88, headRx * 1.38);
    svg+=`<g clip-path="url(#cl${sid})"><g transform="translate(${cx} 0) scale(${k.toFixed(3)} 1) translate(${-cx} 0)">`+clothingMarkup(clothing.id, cx, cy, bodyRy, ink, eyeColor.hex, mulberry32((seed??0)*100003+index+5), background.bg, neckLift)+'</g></g>'; }
  if (/^scarf/.test(clothing.id)) {
    const neckY = cy + bodyRy - 4, sy = neckY + 26, Wb = buildDims(picks.build ? picks.build.id : 'soft', headRx).Wb, nw = Math.max(12, headRx * 0.2);
    const wrap = picks.scarfStyle && picks.scarfStyle.id === 'long_wrap';
    const scarfAt = svg.length;
    svg += (wrap ? scarfWrapMarkup : scarfMarkup)(cx, neckY, sy, nw, Wb, ink, mulberry32((seed??0)*100003+index+59), clothing.id.endsWith('_classic'), picks.scarfColor && picks.scarfColor.hex, animate);
    // the scarf rounds the neck: its own colour, lighter on the lit side and deeper on the shadow side
    { const hx = picks.scarfColor && picks.scarfColor.hex;
      if (hx) svg = svg.slice(0, scarfAt) + `<linearGradient id="sf${sid}" gradientUnits="userSpaceOnUse" x1="${(cx-nw*2.4).toFixed(1)}" y1="${neckY.toFixed(1)}" x2="${(cx+nw*2.6).toFixed(1)}" y2="${(neckY+46).toFixed(1)}"><stop offset="0" stop-color="${shadeColor(hx,22)}"/><stop offset="0.4" stop-color="${hx}"/><stop offset="1" stop-color="${shadeColor(hx,-52)}"/></linearGradient>` + svg.slice(scarfAt).split(`fill="${hx}"`).join(`fill="url(#sf${sid})"`); }
  }
  // accent rim light (only the outer edge shows: the head base fill covers the inner half)
  const headMark = svg.length; // live: everything from here to the accessories moves with the head
  const hm = animate ? liveHeadMove(mulberry32(((seed??0)*7717+index*131+3019)>>>0), cx, cy+headRy, mm0.k, mm0.s, mm0.kinds) : null;
  // hair drags behind the head by turning about the middle of it, so it only ever slips along the scalp and never lifts off;
  // an ear turns about its own root
  const lagWrap = (m, gain, x, y, len) => { if (!hm || !gain) return m; const l = hm.lag(gain, x ?? cx, y ?? cy, len || headRy * 1.7, 4.5); return l.open + m + l.close; };
  const hairGain = /^(horns|bandana)/.test(hair.id) ? 0 : 0.9; // horns are rigid (part of the skull); soft hair trails the head
  const darkHead = headFill.id==='ink_black' || auraId==='cosmic';
  const headSkin = darkHead ? (lightBg ? '#1a1a1a' : '#0c0c0c') : (lightBg?(toneSkin||'#FBF7EF'):'#151515');
  // v3 polish odd features that sit BEHIND the head (ears, antennae): the head's own fill covers their roots
  // dreads and every style that leaves from the edge of the head: the head itself trims the roots, none poke into the face
  const stringBush = hair.id === 'bush' && originalCut(mulberry32((seed??0)*100003+index+7)());   // the original bush starts on the forehead, so it is drawn on the face
  const hairBehind = /^(dreads|short_messy|long_wild|spiky|tentacles|bush|horns|horns_red)$/.test(hair.id) && !stringBush;
  // gilded on a light scene: the bronze line colour made muddy brown hair, so the hair is black with gold strands
  const goldHair = auraId === 'gilded' && lightBg;
  const drawHair = (id, x, y, rx, ry, c, ...rest) => { if (!goldHair || id === 'bandana' || c !== ink) return hairMarkup(id, x, y, rx, ry, c, ...rest);
    return hairMarkup(id, x, y, rx, ry, '#15120e', ...rest).replace(/stroke="#ffffff"([^>]*?) opacity="[\d.]+"/g, 'stroke="#e0b04a"$1 opacity="0.8"'); };
  // the coloured glow line behind the head. Long hair hangs in front of it: drawn over the hair, it cut the hair off the head
  const headGlow = `<path d="${headPath}" fill="none" stroke="${accent}" stroke-width="${(sw*3.2).toFixed(1)}" stroke-linejoin="round" opacity="0.75" transform="translate(-3.5 -2.5)"/>`;
  if (hair.id === 'long_wild') svg += headGlow;
  if (hairBehind) { const dl = (m) => animate ? liveHair(m, hair.id, cx, cy, headRx, headRy, ((seed??0)*5813+index*197+29)>>>0) : m;
    svg += lagWrap(dl(drawHair(hair.id, cx, cy, headRx, headRy, ink, mulberry32((seed??0)*100003+index+7), headEdgeFn(headPoly, cx, cy), featureId==='pointy_ears')), hairGain); }
  if (featureId==='pointy_ears') {
    const er = mulberry32((seed??0)*100003+index+611), ey = eyeY + 4 + rj(er, 4);
    const flick = mulberry32(((seed??0)*7919+index*131+617)>>>0); // own stream: stills never change
    for (const side of [-1, 1]) {
      const ex = headXAt(headPath, ey, cx, side) ?? (cx + side * headRx), o = side, earAt = svg.length;
      const d = roughPath([[ex - o*14, ey - 18], [ex + o*10, ey - 26], [ex + o*30, ey - 44 + rj(er, 4)], [ex + o*16, ey - 6], [ex + o*6, ey + 16], [ex - o*12, ey + 14]], er, 1.2);
      svg += `<path d="${d}" fill="none" stroke="${accent}" stroke-width="${(sw*3.2).toFixed(1)}" stroke-linejoin="round" opacity="0.75" transform="translate(-3.5 -2.5)"/>`;
      { const es = darkHead || !lightBg ? '#000' : (toneShade || '#2b241d'), n = side < 0 ? 'l' : 'r';   // hollow toward the head; the far ear sits in shadow
        svg += `<linearGradient id="er${n}${sid}" x1="${side < 0 ? 0 : 1}" y1="0" x2="${side < 0 ? 1 : 0}" y2="1"><stop offset="0.15" stop-color="${es}" stop-opacity="${side < 0 ? 0 : 0.12}"/><stop offset="1" stop-color="${es}" stop-opacity="${side < 0 ? 0.4 : 0.55}"/></linearGradient>`
          + `<path d="${d}" fill="${headSkin}"/><path d="${d}" fill="url(#er${n}${sid})" stroke="${ink}" stroke-width="${sw}" stroke-linejoin="round"/>`; }
      const inner = `M${(ex + o*4).toFixed(1)},${(ey + 8).toFixed(1)} Q${(ex + o*16).toFixed(1)},${(ey - 8).toFixed(1)} ${(ex + o*20).toFixed(1)},${(ey - 30).toFixed(1)}`;
      svg += `<path d="${inner}" stroke="${darkHead && !isDark ? '#e6e0d2' : ink}" stroke-width="${(sw*0.7).toFixed(1)}" fill="none" opacity="0.7"/>`;
      if (animate) svg = svg.slice(0, earAt) + lagWrap(liveFlick(svg.slice(earAt), ex, ey + 10, 9, flick), 0.9, ex, ey, headRy);
    }
  } else if (antennaUp) {
    const ar = mulberry32((seed??0)*100003+index+613), antAt = svg.length;
    const stalks = [-headRx*0.34, headRx*0.34];
    for (const off of stalks) {
      // root each stalk just inside the real head outline at its x (pointed or slanted heads sit lower there than headTop)
      const bx = cx + off, edgeY = headTopAt(headPoly, bx), by = Math.max(headTop + 12, isFinite(edgeY) ? edgeY + 9 : headTop + 12), lean = off * 0.5 + rj(ar, 8), tx = bx + lean, ty = headTop - 46 - ar()*14;
      const stalk = `M${bx.toFixed(1)},${by.toFixed(1)} Q${(bx + lean*0.2 + rj(ar, 8)).toFixed(1)},${((by+ty)/2).toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`;
      const one = `<path d="${stalk}" stroke="${ink}" stroke-width="${(sw*1.1).toFixed(1)}" fill="none" stroke-linecap="round"/>`
        + `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="11" fill="${spot}" opacity="0.28"/>` + sparkMark(tx, ty, 9, spot, ink, ar() * 3);
      // antennae wobble after the head moves, bending from the root so the base stays on the head
      if (animate && hm) { const l = hm.lag(1.6, bx, by, Math.hypot(tx - bx, ty - by)); svg += l.open + one + l.close; } else svg += one;
    }
  }
  if (hair.id !== 'long_wild') svg += headGlow;
  svg+=`<path d="${headPath}" fill="${lightBg?(toneSkin||'#FBF7EF'):'#151515'}"/>`;
  svg+=headFillMarkup(headFill.id, headPath, cx, cy, headRx, headRy, ink, mulberry32((seed??0)*100003+index+6));
  // rounded form shading that follows the head's own outline, and a small shadow cast by the nose
  const headForm = (id, light) => roundForm(headPath, id + sid, { shade: lightBg ? (toneShade || '#2b241d') : '#000', accent, light, rim: darkHead || !lightBg ? 0.5 : 0.35 });
  svg+=`<clipPath id="hw${sid}"><path d="${headPath}"/></clipPath><g clip-path="url(#hw${sid})">`
     + headForm('fh', darkHead || !lightBg ? 0.2 : 0.85)
     + `<path d="M${cx+1},${cy+4} L${cx+17},${cy+33} Q${cx+6},${cy+38} ${cx-3},${cy+31} Z" fill="${lightBg?(toneShade||'#2b241d'):'#000'}" opacity="0.16"/></g>`;
  if (auraId === 'cosmic') {
    // the head is a window onto a night sky: deep ink, a scatter of stars, a few accent sparkles
    const gc = mulberry32((seed??0)*100003+index+709); let d = '';
    for (let i = 0; i < 70; i++) { const x = cx + (gc()-0.5)*headRx*2.2, y = cy + (gc()-0.5)*headRy*2.2, r = 0.4 + gc()*gc()*1.6; d += `M${(x-r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2*r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2*r).toFixed(1)} 0z`; }
    let sp = ''; for (let i = 0; i < 4; i++) sp += sparkMark(cx + (gc()-0.5)*headRx*1.5, cy - headRy*0.2 + (gc()-0.5)*headRy*1.4, 2.5 + gc()*3, i % 2 ? spot : '#f1ebdf', 'none', gc());
    svg += `<g clip-path="url(#hw${sid})"><rect x="${cx-headRx*1.3}" y="${cy-headRy*1.3}" width="${headRx*2.6}" height="${headRy*2.6}" fill="#0b0a1c" opacity="0.94"/>`
         // (no tinted nebula oval: it read as a coloured stain on the lower face)
         + `<path d="${d}" fill="#f1ebdf" opacity="0.8"/>${sp}${headForm('fc', 0.2)}</g>`;
  }
  svg+=`<path d="${headPath}" fill="none" stroke="${ink}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  // abstract shard heads: an inked dot at every joint, like the facets are pinned together
  for (const [jx, jy] of headCorners) svg += `<circle cx="${jx.toFixed(1)}" cy="${jy.toFixed(1)}" r="${(sw*1.15).toFixed(1)}" fill="${ink}"/>`;
  // an ink-black head on a light scene hides dark-ink features: draw them in a light "chalk" ink on
  // the head (hair is redrawn in that ink, clipped to the head, so strands outside stay dark)
  const faceInk = darkHead && !isDark ? '#e6e0d2' : ink;
  // hair strands (dreads, long hair...) are masked off around the mouth so they never cover it
  svg+=`<mask id="hm${sid}" maskUnits="userSpaceOnUse" x="${-OX}" y="0" width="${SW}" height="${H}"><rect x="${-OX}" width="${SW}" height="${H}" fill="#fff"/><ellipse cx="${cx}" cy="${cy+48}" rx="36" ry="21" fill="#000"/></mask><g mask="url(#hm${sid})">`;
  const hairLive = (m) => animate ? liveHair(m, hair.id, cx, cy, headRx, headRy, ((seed??0)*5813+index*197+29)>>>0) : m;
  const headEdge = headEdgeFn(headPoly, cx, cy);
  const bandAt = svg.length;   // a headband is slotted in here once the brows are placed, so it can sit clear of them
  if (hair.id==='bandana') {}
  else if (!hairBehind) svg+=lagWrap(hairLive(drawHair(hair.id, cx, cy, headRx, headRy, ink, mulberry32((seed??0)*100003+index+7), headEdge, featureId==='pointy_ears')), hairGain);
  if(faceInk!==ink && stringBush) /* the only style that starts on the face; the rest leave from its edge */ svg+=`<g clip-path="url(#hw${sid})">`+lagWrap(hairLive(drawHair(hair.id, cx, cy, headRx, headRy, faceInk, mulberry32((seed??0)*100003+index+7), headEdge, featureId==='pointy_ears')), hairGain)+'</g>';
  svg+='</g>';
  const rngN=mulberry32((seed??0)*100003+index+9);
  const noseType=Math.floor(rngN()*3);
  if(noseType===0){
    svg+=`<path d="${roughLine(cx-6,cy+18,cx,cy+28,rngN,2)}" stroke="${faceInk}" stroke-width="${(sw*0.75).toFixed(1)}" fill="none"/>`;
    svg+=`<path d="${roughLine(cx,cy+28,cx+6,cy+18,rngN,2)}" stroke="${faceInk}" stroke-width="${(sw*0.75).toFixed(1)}" fill="none"/>`;
  } else if(noseType===1){
    svg+=`<path d="M${cx},${cy+14} Q${(cx+10).toFixed(0)},${cy+30} ${cx},${cy+30} Q${(cx-10).toFixed(0)},${cy+30} ${cx},${cy+14}" stroke="${faceInk}" stroke-width="${(sw*0.7).toFixed(1)}" fill="none"/>`;
  } else {
    svg+=`<circle cx="${(cx-6).toFixed(0)}" cy="${cy+26}" r="3" fill="${faceInk}" opacity="0.6"/>`;
    svg+=`<circle cx="${(cx+6).toFixed(0)}" cy="${cy+26}" r="3" fill="${faceInk}" opacity="0.6"/>`;
  }
  // outline/light_shade/hatch_shade/heavy_shade/splatter are ALL fundamentally
  // transparent heads — only ink_black has genuine opaque fill. So the actual
  // backdrop behind the eyes, in most cases, is just the piece's own page
  // background showing straight through. If eyeColor's brightness is close to
  // that backdrop's brightness (dark eyes on a dark background, light eyes on
  // a light one), the eye can vanish outright — not merely get lost in clutter.
  // The clearing disc color must contrast with the EYE itself (light backing
  // for dark eyes, dark backing for light eyes) — using the background's own
  // color here, as the previous version did, only helped with visual clutter
  // and did nothing for this more fundamental case, since a same-color disc
  // can't create contrast against itself.
  const eyeLuma = hexLuma(eyeColor.hex);
  // every head now has an opaque base fill (near-white on light scenes, near-black on dark ones),
  // so the eyes sit on the HEAD, not the page background: compare against that
  const effectiveBackdropLuma = darkHead ? hexLuma('#0a0a0a') : hexLuma(lightBg ? '#FBF7EF' : '#151515');
  const needsClearing = Math.abs(eyeLuma - effectiveBackdropLuma) < 70;
  let eyeClearing = '';
  if (needsClearing) {
    // a solid, inked socket so the eye reads as an eye (a 40% tint left white eyes looking empty)
    const clearingColor = eyeLuma < 128 ? '#e8e8e8' : '#141414';
    const clearR = eyeR * 1.45;
    const sock = (x) => `<ellipse cx="${x}" cy="${eyeY}" rx="${clearR.toFixed(1)}" ry="${(clearR*0.95).toFixed(1)}" fill="${clearingColor}" stroke="${ink}" stroke-width="1.6" opacity="0.92"/>`;
    eyeClearing = sock(eyeL) + sock(eyeR2_pos);
    if (eyeAnimOpts) { eyeAnimOpts.sockets = { [eyeL]: sock(eyeL), [eyeR2_pos]: sock(eyeR2_pos) }; eyeClearing = ''; }   // animated: drawn inside each eye's blink
  }
  svg+=eyeClearing;
  // brows: centred over each eye, a clear gap above the highest part of the eye (measured per eye style:
  // starburst / round / spiral / x ~12px above centre, large starburst ~16, hollow sockets ~20),
  // above the grey/dark socket ring when there is one, and above glasses frames (eyeR+4)
  const eyeTop = eyeStyle.id === 'hollow_socket' ? 20 : eyeStyle.id === 'void_stare' ? 18 : eyeStyle.id === 'starburst_lg' ? 16 : 12;
  const browY = eyeY - Math.max(Math.max(eyeTop, eyeR + 8) + 5, // eyeR+8: the soft glow ring around every eye
     needsClearing ? eyeR * 1.45 * 0.95 + 5 : 0, accessory.id === 'glasses' ? eyeR + 4 + 7 : 0);
  // sleepy pieces rest with the lid part way down when animated: the brow comes down with it, or it hangs far above
  const browDrop = animate && mm0.blink === 'heavy' && accessory.id !== 'glasses' ? Math.max(0, (eyeY - 15) - browY) : 0;
  if (hair.id==='bandana') svg = svg.slice(0, bandAt) + `<g clip-path="url(#hw${sid})">`+drawHair(hair.id, cx, cy, headRx, headRy, faceInk, mulberry32((seed??0)*100003+index+7), headEdge, false,
      { top: browY - (expression.id === 'wicked' ? 15 : expression.id === 'haunted' ? 11 : expression.id === 'goofy' ? 9 : expression.id === 'ecstatic' ? 7 : 5), reach: Math.max(cx - eyeL, eyeR2_pos - cx) + 12 })+'</g>' + svg.slice(bandAt);
  if (hair.id==='long_wild') svg = svg.slice(0, bandAt) + drawHair(hair.id, cx, cy, headRx, headRy, ink, mulberry32((seed??0)*100003+index+7), headEdge, false,
      { top: browY - (expression.id === 'wicked' ? 11 : expression.id === 'haunted' ? 9 : expression.id === 'goofy' ? 10 : expression.id === 'ecstatic' ? 8 : 6), reach: Math.max(cx - eyeL, eyeR2_pos - cx) + 14, ink: faceInk, darkHead: faceInk !== ink }) + svg.slice(bandAt);
  { const brows = expressionMod(expression.id, eyeL, eyeR2_pos, eyeY, browY + browDrop, faceInk, mulberry32((seed??0)*100003+index+8), eyeStyle.id, hair.id==='bandana' ? (headShape.id==='abstract' ? 2 : 1) : 0);
    const bl = animate && expression.id !== 'dead' ? liveBrows(brows, mulberry32((seed??0)*100003+index+4441), hair.id==='bandana' && /^(wicked|haunted)$/.test(expression.id) ? Math.min(mm0.brow, 1.5) : mm0.brow) : brows;
    svg += moment === 'gasp' ? '<g>' + momentAnim('translate', '0 0', '0 -7', mAt, 0.7) + bl + '</g>' : bl; }
  const glanceOn = animate && mm0.glance && expression.id !== 'dead';
  // wink / yawn moments close the lid the same way as the blink (a wipe from the top, never a squash)
  const momentLid = (m, x, left, cover, len) =>
    `<g>${momentAnim(null, '1', '0', mAt, len, 'opacity')}${m}</g><g opacity="0">${momentAnim(null, '0', '1', mAt, len, 'opacity')}`
    + (cover >= 1 ? shutLid(x, eyeY, eyeR, faceInk) : halfLid(m, x, eyeY, eyeR, cover, faceInk, 'mo' + sid + (left ? 'L' : 'R'))) + '</g>';
  const eyeEv = (m, x, left) => {
    if (moment === 'wink' && !left) return momentLid(m, x, left, 1, 0.5);
    if (moment === 'gasp') return `<g transform="translate(${x} ${eyeY})">` + momentAnim('scale', '1 1', '1.3 1.3', mAt, 0.7) + `<g transform="translate(${-x} ${-eyeY})">${m}</g></g>`;
    if (moment === 'yawn') return momentLid(m, x, left, 0.62, 1.1);
    return m;
  };
  if (glanceOn) svg += '<g>' + liveGlance(mm0.glance, moodRng);
  if (eyeAnimOpts) Object.assign(eyeAnimOpts, { lidInk: faceInk, idp: 'bl' + sid });
  svg+=eyeEv(starburstEye(eyeL,eyeY,eyeR,eyeSpikes,eyeColor.hex,eyeColor.glow,mulberry32((seed??0)*100003+index+10),hollow,eyeStyle.id,faceInk,eyeAnimOpts), eyeL, true);
  svg+=eyeEv(starburstEye(eyeR2_pos,eyeY,eyeR,eyeSpikes,eyeColor.hex,eyeColor.glow,mulberry32((seed??0)*100003+index+11),hollow,eyeStyle.id,faceInk,eyeAnimOpts,-1), eyeR2_pos, false);
  if (glanceOn) svg += '</g>';
  { const mm = mouthMarkup(mouth.id, cx, cy, faceInk, mulberry32((seed??0)*100003+index+12)); if (moment === 'yawn') svg += '<g>' + momentAnim(null, '1', '0', mAt, 1.1, 'opacity'); svg += animate && expression.id !== 'dead' ? liveMouth(mm, mouth.id, cx, cy, ((seed??0)*6271+index*151+41)>>>0) : mm; if (moment === 'yawn') svg += '</g>' + `<g opacity="0">${momentAnim(null, '0', '1', mAt, 1.1, 'opacity')}` /* the O starts at the usual mouth line, clear of a nose ring (cy+33) */ + `<ellipse cx="${cx}" cy="${cy + 53}" rx="8.5" ry="11" fill="#1d1216" stroke="${faceInk}" stroke-width="2.4"/>` + `<path d="M${cx - 4.5} ${cy + 59.5} Q${cx} ${cy + 55} ${cx + 4.5} ${cy + 59.5}" fill="none" stroke="#c96a72" stroke-width="2" stroke-linecap="round" opacity="0.85"/></g>`; }
  svg+=accessoryMarkup(accessory.id, cx, cy, eyeL, eyeR2_pos, eyeY, eyeR, /scar|tattoo/.test(accessory.id)?faceInk:ink, eyeColor.hex, mulberry32((seed??0)*100003+index+13), headRy, hair.id, isOneOfOne, background.bg, clothing.id, headPath, eyeStyle.id === 'hollow_socket' ? 24 : needsClearing ? eyeR * 1.45 : 0);
  // the head, its shadow and everything on it move as one: a static tilt (pose) about the neck, and the live head move
  { const to = poseTilt ? `<g transform="rotate(${poseTilt.toFixed(1)} ${cx} ${(cy + headRy).toFixed(1)})">` : '';
    const open = to + (animate ? hm.open : ''), close = (animate ? hm.close : '') + (to ? '</g>' : '');
    if (open) svg = svg.slice(0, headShadowStart) + open + svg.slice(headShadowStart, headShadowEnd) + close + svg.slice(headShadowEnd, headMark) + open + svg.slice(headMark) + close; }
  svg+='</g>';
  // gilded (1/1 only): every line of the figure is drawn in gold ink, or deep bronze on light backgrounds where gold goes muddy
  if (auraId === 'gilded') {
    const gold = lightBg ? '#5c3d0a' : '#e3bd55', goldFace = darkHead ? '#e3bd55' : gold;
    let fig = svg.slice(figStart);
    for (const c of new Set([ink, faceInk])) fig = fig.split(`"${c}"`).join(`"${c === faceInk && c !== ink ? goldFace : gold}"`);
    svg = svg.slice(0, figStart) + fig;
  }
  // brush-weight linework: thicken every stroke in the figure (the crop adds a further 1.33x)
  svg=svg.slice(0,figStart)+svg.slice(figStart).replace(/stroke-width="([\d.]+)"/g,(m,w)=>`stroke-width="${(parseFloat(w)*1.25).toFixed(2)}"`);
  if (moment === 'sparkle') {   // a spark pings beside the head once per loop
    const sx = cx + headRx * 0.95 + 14, sy = cy - headRy * 0.75;
    svg += `<g opacity="0">` + momentAnim(null, '0', '1', mAt, 0.6, 'opacity') + `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="22" fill="${spot}" opacity="0.3"/>` + sparkMark(sx, sy, 19, spot, ink, 0.4) + '</g>';
  }
  if (animate) svg = stopMotionAnims(snapLoops(svg, mm0.tempo));   // clean 6 s loops, mood tempo, then v3 polish: every tween becomes held, frame-snapped poses
  svg+='</svg>';
  return svg;
}

// rounded form shading, lit from the upper left: one gradient fill per shape (no filters, no stacked layers,
// so it stays smooth on wide pale heads and cheap to animate) plus a thin accent bounce light on the shadow edge
function roundForm(path, id, o) {
  const st = (at, c, op) => `<stop offset="${at}" stop-color="${c}" stop-opacity="${op}"/>`;
  const geo = o.body ? 'cx="0.3" cy="0.2" r="0.85"' : 'cx="0.34" cy="0.27" r="0.84"';
  const k = o.k ?? 1, deep = [0.1, 0.27, 0.48, 0.66].map((v) => (v * k).toFixed(2));
  return `<radialGradient id="${id}" ${geo}>` + st(0, '#fff', o.light) + st(0.42, '#fff', 0) + st(0.42, o.shade, 0) + st(0.58, o.shade, deep[0]) + st(0.72, o.shade, deep[1]) + st(0.87, o.shade, deep[2]) + st(1, o.shade, deep[3]) + '</radialGradient>'
    + `<linearGradient id="${id}r" x1="0.4" y1="0.4" x2="1" y2="1">` + st(0.35, o.accent, 0) + st(0.8, o.accent, 1) + '</linearGradient>'
    + `<path d="${path}" fill="url(#${id})"/><path d="${path}" fill="none" stroke="url(#${id}r)" stroke-width="9" opacity="${o.rim}"/>`;
}

// ---------- main composer ----------
// Eye colors in this list can ONLY appear on 1/1 pieces. They stay in the
// normal TRAITS.eyeColor pool (so pickByRarity's tier math still works for
// 1/1s and locks still function normally), but any non-1/1 draw that lands
// on one of these rerolls to a different color from the same tier fallback.
const ONE_OF_ONE_ONLY_EYE_COLORS = ['white'];
function pickEyeColorForPiece(rng, tier, isOneOfOne) {
  if (isOneOfOne) return pickOneOfOneEyeColor(rng);
  let choice = pickByRarity(rng, TRAITS.eyeColor, tier);
  if (ONE_OF_ONE_ONLY_EYE_COLORS.includes(choice.id)) {
    const pool = TRAITS.eyeColor.filter(e => !ONE_OF_ONE_ONLY_EYE_COLORS.includes(e.id));
    choice = pickByRarity(rng, pool, tier);
  }
  return choice;
}

// Hair options in this list can ONLY appear on 1/1 pieces — same pattern as
// ONE_OF_ONE_ONLY_EYE_COLORS above. horns_red stays in the normal TRAITS.hair
// pool (so tier math and locks keep working), but any non-1/1 draw that
// lands on it rerolls to a different hair from the same tier fallback.
const ONE_OF_ONE_ONLY_HAIR = ['horns_red'];
function pickHairForPiece(rng, tier, isOneOfOne) {
  let choice = pickByRarity(rng, TRAITS.hair, tier);
  if (!isOneOfOne && ONE_OF_ONE_ONLY_HAIR.includes(choice.id)) {
    const pool = TRAITS.hair.filter(h => !ONE_OF_ONE_ONLY_HAIR.includes(h.id));
    choice = pickByRarity(rng, pool, tier);
  }
  return choice;
}

// Tag trait uses its own rng stream so adding it never shifts any other pick.
function pickTag(seed, index, accessoryId, lockIds) {
  if (accessoryId === 'graffiti_tag') return TRAITS.tag[1];
  const pool = lockIds && lockIds.length ? TRAITS.tag.filter(t => lockIds.includes(t.id)) : TRAITS.tag;
  return weightedPick(mulberry32((seed ?? 0) * 100003 + index + 97), pool.length ? pool : TRAITS.tag);
}

function fixHair(hair, seed, index) {
  if (!hair || !hair.retired) return hair;
  const live = TRAITS.hair.filter(h => !h.retired && !ONE_OF_ONE_ONLY_HAIR.includes(h.id));
  // mohawk retired first, when spiky was still in the list: it re-rolls over that same list, so its seeds keep their hair
  if (hair.id === 'mohawk') hair = weightedPick(mulberry32((seed ?? 0) * 100003 + index + 419), TRAITS.hair.filter(h => h.id === 'spiky' || live.includes(h)));
  return hair.retired ? weightedPick(mulberry32((seed ?? 0) * 100003 + index + 433), live) : hair;
}
function fixMouth(mouth, seed, index) {
  if (!mouth || !mouth.retired) return mouth;
  return weightedPick(mulberry32((seed ?? 0) * 100003 + index + 313), TRAITS.mouth.filter(m => !m.retired));
}
function pickBuild(seed, index, lockIds) {
  const pool = lockIds && lockIds.length ? TRAITS.build.filter(t => lockIds.includes(t.id)) : TRAITS.build;
  return weightedPick(mulberry32((seed ?? 0) * 100003 + index + 131), pool.length ? pool : TRAITS.build);
}
// ---------- v3 polish pickers: each on its own seeded stream (salts 223/229), so adding them
// moved no older trait on any seed. They ignore the rarity-tier filter, like tag and build: every pool
// keeps its full spread, so a rare-tier or 1/1 batch can never collapse onto one value.
// antennae only share a head with hair that leaves the crown clear; anything standing up there crowds them. Antennae are
// the rarer trait, so the other hair goes; when the hair was chosen on
// purpose (locked, or part of a 1/1 signature) the antennae go instead
const CLEAR_CROWN_HAIR = ['none', 'long_wild', 'dreads', 'bandana'];
function fixAntennaHair(picks, hairChosen) {
  if (picks.feature.id !== 'twin_antennae' || CLEAR_CROWN_HAIR.includes(picks.hair.id)) return picks;
  if (hairChosen) picks.feature = TRAITS.feature.find(t => t.id === 'none'); else picks.hair = TRAITS.hair.find(t => t.id === 'none');
  return picks;
}
function lockedPool(pool, lockIds) { const sub = lockIds && lockIds.length ? pool.filter(t => lockIds.includes(t.id)) : pool; return sub.length ? sub : pool; }
function pickFeature(seed, index, hairId, lockIds) {
  const r = mulberry32((seed ?? 0) * 100003 + index + 223);
  // hairId stays in the signature for any future hair/feature conflict (none today)
  return weightedPick(r, lockedPool(TRAITS.feature, lockIds));
}
// scarf colour (salt 233): rolled only for scarf pieces, 'none' for everyone else
function pickScarfColor(seed, index, clothingId, lockIds) {
  if (!/^scarf/.test(clothingId || '')) return TRAITS.scarfColor[0];
  const live = TRAITS.scarfColor.filter(t => !t.retired);
  return weightedPick(mulberry32((seed ?? 0) * 100003 + index + 233), lockedPool(live, lockIds));
}
// scarf style (salt 239): rolled only for scarf pieces, 'none' for everyone else
function pickScarfStyle(seed, index, clothingId, lockIds) {
  if (!/^scarf/.test(clothingId || '')) return TRAITS.scarfStyle[0];
  const live = TRAITS.scarfStyle.filter(t => !t.retired);
  return weightedPick(mulberry32((seed ?? 0) * 100003 + index + 239), lockedPool(live, lockIds));
}
function pickPose(seed, index, lockIds) {
  const live = lockIds && lockIds.length ? TRAITS.pose.filter(t => !t.retired) : TRAITS.pose;
  const p = weightedPick(mulberry32((seed ?? 0) * 100003 + index + 271), lockedPool(live, lockIds));
  return p.retired ? TRAITS.pose.find(t => t.id === p.becomes) : p;
}
// The whole-face look (salt 641, its own stream). An evil or scary piece trades its eyes, mouth and brows for that
// look's own; what the user locked, and a 1/1 signature, stay. The rest leans the same way: no dull black eyes, no
// glasses or nose ring over the face, no sleepy lids, and evil often grows horns.
function applyVibe(picks, seed, index, locks, signature, tier) {
  const lk = locks || {}, set = (k) => !!(lk[k] && lk[k].length), r = mulberry32((seed ?? 0) * 100003 + index + 641);
  const plain = signature || (tier === 'common' && !set('vibe'));
  picks.vibe = plain ? TRAITS.vibe[0] : weightedPick(r, lockedPool(TRAITS.vibe, lk.vibe));
  const look = picks.vibe.id; if (look === 'odd') return picks;
  const own = (k) => { const x = r(), pool = TRAITS[k].filter(t => t.look === look); if (!set(k)) picks[k] = pool[Math.floor(x * pool.length)]; };
  own('eyeStyle'); own('mouth'); own('expression');
  const a = r(), b = r(), c = r(), to = (k, id) => { if (!set(k)) picks[k] = TRAITS[k].find(t => t.id === id); };
  if (picks.eyeColor.id === 'black') to('eyeColor', a < 0.6 ? 'red' : 'orange');
  if (look === 'evil' && b < 0.35) to('hair', 'horns');
  if (c < 0.3) to('headFill', 'ink_black');
  if (/^(glasses|nose_ring)$/.test(picks.accessory.id)) to('accessory', b < 0.5 ? 'scar' : 'none');
  return picks;
}
// mood and moment for an evil or scary face: nothing sleepy or bashful, no yawn or wink across the new eyes and mouths
function vibeMotion(picks, locks) {
  const lk = locks || {}; if (!picks.vibe || picks.vibe.id === 'odd') return picks;
  if (!(lk.mood && lk.mood.length) && /^(sleepy|shy)$/.test(picks.mood.id)) picks.mood = TRAITS.mood.find(t => t.id === (picks.vibe.id === 'evil' ? 'calm' : 'jittery'));
  if (!(lk.moment && lk.moment.length) && /^(yawn|wink)$/.test(picks.moment.id)) picks.moment = TRAITS.moment.find(t => t.id === 'none');
  return picks;
}
// the pools as they were before the looks: favorites saved then still open the same
const TRAITS_BEFORE_VIBE = {}; for (const k of Object.keys(TRAITS)) if (k !== 'vibe') TRAITS_BEFORE_VIBE[k] = Array.isArray(TRAITS[k]) ? TRAITS[k].filter(t => !t.look) : TRAITS[k];
function pickMood(seed, index, lockIds) {
  return weightedPick(mulberry32((seed ?? 0) * 100003 + index + 251), lockedPool(TRAITS.mood, lockIds));
}
// dead-eyed pieces can't wink, gasp or yawn, so they get no moment
function pickMoment(seed, index, expressionId, lockIds) {
  const pool = expressionId === 'dead' ? TRAITS.moment.filter(t => t.id === 'none' || t.id === 'sparkle') : TRAITS.moment;
  // a retired draw (sparkle) becomes 'none', so every other piece keeps the moment it had
  const m = weightedPick(mulberry32((seed ?? 0) * 100003 + index + 263), lockedPool(pool.filter(t => !t.retired || !(lockIds && lockIds.length)), lockIds));
  return m.retired ? TRAITS.moment.find(t => t.id === m.becomes) : m;
}
// one-shot event on the 6 s loop: 'rest' value except for a short window starting at time `at` (seconds)
function momentAnim(type, rest, peak, at, len, attr) {
  const L = LOOP_SEC, a = Math.max(0, Math.min(L - len - 0.1, at)), k = (t) => (t / L).toFixed(4);
  const head = attr ? 'animate attributeName="' + attr + '"' : 'animateTransform attributeName="transform" type="' + type + '" additive="sum"';
  return '<' + head + ' values="' + [rest, peak, rest].join(';') + '" keyTimes="0;' + k(a) + ';' + k(a + len) + '" calcMode="discrete" dur="' + L + 's" repeatCount="indefinite"/>';
}
// per-mood motion: head move kinds, head size (k) and turn (s), tempo (all timings x), brow lift, blink shape, glance
const MOOD_MOTION = {
  calm:    { kinds: ['sway', 'nod', 'float', 'groove'], k: 0.8, s: 0.8, tempo: 1.15, brow: 3, blink: 'easy', glance: 'slow' },
  curious: { kinds: ['curious_tilt', 'look_around', 'lean_in', 'peek', 'double_take'], k: 1.1, s: 1.2, tempo: 1, brow: 5, blink: 'easy', glance: 'scan' },
  sleepy:  { kinds: ['nod', 'float'], k: 0.9, s: 0.7, tempo: 1.5, brow: 1.2, blink: 'heavy', glance: null },
  jittery: { kinds: ['shake', 'bounce', 'double_take', 'look_around'], k: 1.2, s: 1.3, tempo: 0.7, brow: 4, blink: 'double', glance: 'dart' },
  shy:     { kinds: ['peek', 'sway', 'nod'], k: 0.55, s: 0.6, tempo: 1.1, brow: 2, blink: 'easy', glance: 'away' }
};
// eyes glance together: held looks with quick snaps between, the way a stop-motion puppet's eyes move
function liveGlance(kind, r) {
  const t = (v) => (+v).toFixed(2), sx = r() < 0.5 ? -1 : 1;
  const P = {
    slow: [[0,0,10],[2.2*sx,0,8],[0,0,6]],
    scan: [[0,0,4],[-3,0,4],[0,0,1],[3,0,4],[0,-1,3],[0,0,2]],
    dart: [[0,0,3],[2.5*sx,0,1],[-2.5*sx,0.5,1.5],[0,0,2],[1.5*sx,-1,1],[0,0,2]],
    away: [[0,0,4],[3*sx,2.5,6],[1.5*sx,1.5,1],[0,0,3],[3*sx,2.5,4],[0,0,2]]
  }[kind];
  let tot = P.reduce((a, p) => a + p[2], 0), acc = 0;
  const keys = [], vals = [];
  P.forEach((p) => { keys.push(t(acc / tot)); vals.push(t(p[0]) + ' ' + t(p[1])); acc += p[2]; });
  const dur = t(tot * (0.55 + r() * 0.2)), at = t(r() * tot);
  return '<animateTransform attributeName="transform" type="translate" values="' + vals.join(';') + '" keyTimes="' + keys.join(';') + '" calcMode="discrete" dur="' + dur + 's" begin="-' + at + 's" repeatCount="indefinite"/>';
}
// clean loops: every repeating timer is snapped to divide the 6 s loop (on the 12 fps grid), and positive delays
// become the matching negative phase, so a piece's motion repeats exactly every 6 s and a 6 s GIF joins seamlessly.
// tempo (from the mood) scales every timing first: >1 slower, <1 quicker.
var LOOP_SEC = 6;
function snapLoops(svg, tempo) {
  var frames = Math.round(LOOP_SEC * STOP_FPS), divs = [];
  for (var n = 1; n <= frames; n++) if (frames % n === 0) divs.push(n);
  return svg.replace(/<(animate|animateTransform)\b([^>]*?)\/>/g, function (whole, tag, at) {
    if (/data-exact=/.test(at)) return whole.replace(' data-exact="1"', '');   // blinks are already exact frames: mood tempo must not squeeze them
    if (!/repeatCount="indefinite"/.test(at)) return whole;
    var dm = at.match(/\bdur="([\d.]+)s"/); if (!dm) return whole;
    var d = parseFloat(dm[1]) * (tempo || 1), want = LOOP_SEC / d, best = 1;
    divs.forEach(function (n) { if (Math.abs(Math.log(n / want)) < Math.abs(Math.log(best / want))) best = n; });
    var nd = LOOP_SEC / best;
    at = at.replace(/\bdur="[\d.]+s"/, 'dur="' + (+nd.toFixed(4)) + 's"');
    at = at.replace(/\bbegin="(-?)([\d.]+)s"/, function (m, neg, b) { var ph = (parseFloat(b) * nd / parseFloat(dm[1])) % nd; if (!neg) ph = (nd - ph) % nd; return 'begin="-' + (+ph.toFixed(4)) + 's"'; });
    return '<' + tag + at + '/>';
  });
}
// rare traits a piece is wearing (signature-level traits only; tag is decoration)
const RARE_COUNT_KEYS = ['background','headShape','headFill','hair','eyeColor','eyeStyle','mouth','clothing','accessory','expression','inkStyle','build','feature'];
function rareCount(picks) { return RARE_COUNT_KEYS.reduce((n, k) => n + (picks[k] && picks[k].rarity === 'rare' ? 1 : 0), 0); }
// A piece stacking this many rare traits always gets an aura, so a rare combination looks rare at a
// glance instead of reading as an ordinary character with a different eye colour.
const AURA_RARE_STACK = 5;   // about 1 piece in 28; another ~3% roll an aura on their own
const ONE_OF_ONE_ONLY_AURAS = ['gilded'];
// 1/1s always carry an aura, split evenly between the two (never one value for every 1/1)
const ONE_OF_ONE_AURA_WEIGHTS = [
  { id: 'gilded', weight: 50 }, { id: 'cosmic', weight: 50 }
];
function pickAura(seed, index, isOneOfOne, rares, lockIds) {
  const r = mulberry32((seed ?? 0) * 100003 + index + 229);
  if (lockIds && lockIds.length) return weightedPick(r, lockedPool(TRAITS.aura, lockIds));
  if (isOneOfOne) { const w = weightedPick(r, ONE_OF_ONE_AURA_WEIGHTS); return TRAITS.aura.find(a => a.id === w.id); }
  const regular = TRAITS.aura.filter(a => !ONE_OF_ONE_ONLY_AURAS.includes(a.id));
  if (rares >= AURA_RARE_STACK) return weightedPick(r, regular.filter(a => a.rarity === 'rare'));
  return weightedPick(r, regular);
}
// every trait key a piece carries, in display order
const TRAIT_KEYS = ['vibe','background','headShape','headFill','hair','eyeColor','eyeStyle','mouth','clothing','scarfColor','scarfStyle','build','feature','accessory','expression','tag','inkStyle','aura','mood','moment','pose'];
// half-width and corner radius of the shoulders for each build (none of them as wide as the old,
// squat 1.38x-head bust, so no build reads compressed)
function buildDims(buildId, headRx) {
  if (buildId === 'round') { const Wb = Math.max(80, headRx * 1.18); return { Wb, r: Math.min(Wb * 0.92, 82) }; }
  // boxy: broad but not a block — rounder corners and shoulders that slope down from the neck
  if (buildId === 'boxy')  return { Wb: Math.max(86, headRx * 1.26), r: 40, sl: 18 };
  return { Wb: Math.max(84, headRx * 1.25), r: 60 };
}

function generatePiece(index, seed, tier, opts) {
  const rng = mulberry32((seed ?? 0) * 100003 + index);
  const t = tier || 'any';
  const isOneOfOne = !!(opts && opts.isOneOfOne);

  // 1/1s get a direct shot at a full signature combo before the normal
  // per-trait picks happen at all.
  const sigOverride = maybeSignatureCombo(rng, isOneOfOne);

  const background = sigOverride ? sigOverride.background : (isOneOfOne ? pickOneOfOneBackground(rng) : pickByRarity(rng, TRAITS.background, t));
  const headShape   = sigOverride ? sigOverride.headShape  : pickByRarity(rng, TRAITS.headShape, t);
  const headFill    = sigOverride ? sigOverride.headFill   : (isOneOfOne ? pickOneOfOneHeadFill(rng) : pickByRarity(rng, TRAITS.headFill, t));
  const hair        = sigOverride ? sigOverride.hair       : pickHairForPiece(rng, t, isOneOfOne);
  const eyeColor    = sigOverride ? sigOverride.eyeColor   : pickEyeColorForPiece(rng, t, isOneOfOne);
  const resolvedBackground = sigOverride ? sigOverride.background : resolveEyeBackgroundConflict(background, eyeColor, rng);
  const eyeStyle    = sigOverride ? sigOverride.eyeStyle   : pickByRarity(rng, TRAITS.eyeStyle, t);
  const mouth       = sigOverride ? sigOverride.mouth      : pickByRarity(rng, TRAITS.mouth, t);
  const clothing    = sigOverride ? sigOverride.clothing   : pickByRarity(rng, TRAITS.clothing, t);
  const accessory   = sigOverride ? sigOverride.accessory  : pickByRarity(rng, TRAITS.accessory, t);
  let expression    = sigOverride ? sigOverride.expression : pickByRarity(rng, TRAITS.expression, t);
  const inkStyle    = sigOverride ? sigOverride.inkStyle   : pickByRarity(rng, TRAITS.inkStyle, t);

  let picks = { background: resolvedBackground, headShape, headFill, hair, eyeColor, eyeStyle, mouth, clothing, accessory, expression, inkStyle };
  // Non-1/1 pieces can never exactly reproduce a signature combo — if the
  // natural picks happen to land on one, expression mutates to break it.
  if (!isOneOfOne) picks = breakSignatureMatch(picks, rng, false);
  picks = applyVibe(picks, seed, index, null, !!sigOverride, t);
  picks.tag = pickTag(seed, index, picks.accessory.id);
  picks.build = pickBuild(seed, index);
  picks.mouth = fixMouth(picks.mouth, seed, index);
  picks.hair = fixHair(picks.hair, seed, index);
  picks.feature = pickFeature(seed, index, picks.hair.id);
  picks = fixAntennaHair(picks, !!sigOverride);
  picks.scarfColor = pickScarfColor(seed, index, picks.clothing.id);
  picks.scarfStyle = pickScarfStyle(seed, index, picks.clothing.id);
  picks.aura = pickAura(seed, index, isOneOfOne, rareCount(picks));
  picks.mood = pickMood(seed, index);
  picks.moment = pickMoment(seed, index, picks.expression.id);
  picks = vibeMotion(picks);
  picks.pose = pickPose(seed, index);

  const svg = renderFromTraits(picks, index, seed, { isOneOfOne });
  const traits = {}, rarity = {};
  TRAIT_KEYS.forEach(k => { traits[k] = picks[k].id; rarity[k] = picks[k].rarity; });
  return { index, svg, tier: t, traits, rarity };
}

function generateBatch(count, seed, tier) {
  const out = [];
  for (let i = 1; i <= count; i++) out.push(generatePiece(i, seed, tier));
  return out;
}

function shadeColor(hex, percent) {
  const num = parseInt(hex.replace('#',''), 16);
  let r=(num>>16)&0xff, g=(num>>8)&0xff, b=num&0xff;
  const t=percent<0?0:255, p=Math.abs(percent)/100;
  r=Math.round((t-r)*p)+r; g=Math.round((t-g)*p)+g; b=Math.round((t-b)*p)+b;
  return '#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('');
}

// ---------- eye color / background conflict resolution ----------
// White starburst eyes are nearly invisible against the light/white backgrounds
// — the glow and the fill both read as white-on-white. When that combo would
// occur, the background rerolls to one of the dark/mid options instead. Eye
// color is left alone (it's the more central trait); only background moves.
const LIGHT_BACKGROUND_IDS = ['white_dots','white_clean','light_hatch','cross_hatch','scribble','chaos','stipple','newsprint','sage','dusty_blue','terracotta','mustard','dusty_rose','sky_blue','eth_blue'];
const DARK_BACKGROUND_FALLBACK_IDS = ['ink_wash','black_splat','black_clean','grey_wash','matte_black','matte_black_stars','matte_black_wash','matte_black_splat','matte_black_red_stars','ink_navy','plum','bottle_green'];
function resolveEyeBackgroundConflict(background, eyeColor, rng) {
  if (eyeColor.id === 'white' && LIGHT_BACKGROUND_IDS.includes(background.id)) {
    const pool = TRAITS.background.filter(b => DARK_BACKGROUND_FALLBACK_IDS.includes(b.id));
    return weightedPick(rng, pool);
  }
  return background;
}

// ---------- 1/1-exclusive signature combos ----------
// A full, exact 11-trait combination reserved for 1/1s. Regular generation
// can never land on the exact same combo — if it would, one low-impact trait
// (expression) mutates to break the match. 1/1 generation gets a real,
// direct chance to hit the signature outright, bypassing the usual per-trait
// randomization for that piece. Add more entries here for future signatures.
const ONE_OF_ONE_SIGNATURE_COMBOS = [
  {
    name: 'ghostwriter',
    background: 'black_clean', headShape: 'elongated', headFill: 'hatch_shade', hair: 'long_wild',
    eyeColor: 'white', eyeStyle: 'starburst_lg', mouth: 'grin', clothing: 'suit',
    accessory: 'glasses', expression: 'goofy', inkStyle: 'heavy_ink'
  },
  {
    name: 'ghostwriter_starlit',
    background: 'matte_black_stars', headShape: 'elongated', headFill: 'hatch_shade', hair: 'long_wild',
    eyeColor: 'white', eyeStyle: 'starburst_lg', mouth: 'grin', clothing: 'suit',
    accessory: 'glasses', expression: 'goofy', inkStyle: 'heavy_ink'
  }
];
const SIGNATURE_TRAIT_KEYS = ['background','headShape','headFill','hair','eyeColor','eyeStyle','mouth','clothing','accessory','expression','inkStyle'];

// Resolves a signature's id strings into actual trait objects from TRAITS.
function resolveSignatureCombo(sig) {
  const out = {};
  SIGNATURE_TRAIT_KEYS.forEach(k => { out[k] = TRAITS[k].find(t => t.id === sig[k]); });
  return out;
}

// 1/1s get a flat chance (per signature) to land on that exact combo directly.
function maybeSignatureCombo(rng, isOneOfOne) {
  if (!isOneOfOne) return null;
  for (const sig of ONE_OF_ONE_SIGNATURE_COMBOS) {
    if (rng() < 0.06) return resolveSignatureCombo(sig); // ~6% chance per signature
  }
  return null;
}

// Checks a picked trait-id set against every signature; true if it's an exact match.
function matchesAnySignature(traitIds) {
  return ONE_OF_ONE_SIGNATURE_COMBOS.some(sig =>
    SIGNATURE_TRAIT_KEYS.every(k => traitIds[k] === sig[k])
  );
}

// If a NON-1/1 piece's naturally-picked traits exactly match a signature,
// mutate expression (a low-visual-impact trait) to any other value so the
// exact combo stays 1/1-exclusive. Skipped if expression is explicitly
// locked by the user — an explicit lock is a deliberate choice and wins.
function breakSignatureMatch(picks, rng, expressionLocked) {
  const ids = {}; SIGNATURE_TRAIT_KEYS.forEach(k => ids[k] = picks[k].id);
  if (!matchesAnySignature(ids)) return picks;
  if (expressionLocked) return picks;
  const alt = TRAITS.expression.filter(e => e.id !== picks.expression.id);
  if (alt.length) picks.expression = weightedPick(rng, alt);
  return picks;
}

const ONE_OF_ONE_EXCLUDED = [];

// 1/1 eye color gets its own curated weighting instead of just "whatever is
// rare-tier." Red and blue lead, orange has real presence, black gets a
// modest slot (it's the base/default look for the general collection, so it
// stays a minority here rather than dominating), purple is deliberately
// scarce (5%), white sits between. Regular (non-1/1) generation is untouched
// — this table only governs 1/1 selection.
const ONE_OF_ONE_EYE_WEIGHTS = [
  { id: 'red',    weight: 27 },
  { id: 'blue',   weight: 27 },
  { id: 'orange', weight: 22 },
  { id: 'black',  weight: 11 },
  { id: 'white',  weight: 8  },
  { id: 'purple', weight: 12 },
  { id: 'green',  weight: 14 }
];
function pickOneOfOneEyeColor(rng) {
  const total = ONE_OF_ONE_EYE_WEIGHTS.reduce((s,w)=>s+w.weight,0);
  let r = rng()*total;
  for (const w of ONE_OF_ONE_EYE_WEIGHTS) {
    if (r < w.weight) return TRAITS.eyeColor.find(e=>e.id===w.id);
    r -= w.weight;
  }
  return TRAITS.eyeColor.find(e=>e.id===ONE_OF_ONE_EYE_WEIGHTS[ONE_OF_ONE_EYE_WEIGHTS.length-1].id);
}

// 1/1 background gets its own curated weighting too — matte_black_stars leads
// heavily (70%), with the remaining 30% spread across the other true-black
// and near-black options. Regular generation is untouched.
// 75% dark (spread across every dark option), 25% grey / paper
const ONE_OF_ONE_BACKGROUND_WEIGHTS = [
  { id: 'matte_black_stars',     weight: 11 },
  { id: 'matte_black_red_stars', weight: 10  },
  { id: 'matte_black_wash',      weight: 10  },
  { id: 'matte_black_splat',     weight: 10  },
  { id: 'matte_black',           weight: 9  },
  { id: 'ink_wash',              weight: 6  },
  { id: 'plum',                  weight: 3  },
  { id: 'black_splat',           weight: 6  },
  { id: 'bottle_green',          weight: 3  },
  { id: 'black_clean',           weight: 4  },
  { id: 'ink_navy',              weight: 3  },
  { id: 'white_dots',            weight: 3  },
  { id: 'grey_wash',             weight: 2  },
  { id: 'terracotta',            weight: 2  },
  { id: 'white_clean',           weight: 1  },
  { id: 'sky_blue',              weight: 1  },
  { id: 'newsprint',             weight: 2  },
  { id: 'light_hatch',           weight: 3  },
  { id: 'eth_blue',              weight: 1  },
  { id: 'cross_hatch',           weight: 2  },
  { id: 'stipple',               weight: 1  },
  { id: 'scribble',              weight: 3  },
  { id: 'chaos',                 weight: 4  }
];
function pickOneOfOneBackground(rng) {
  const total = ONE_OF_ONE_BACKGROUND_WEIGHTS.reduce((s,w)=>s+w.weight,0);
  let r = rng()*total;
  for (const w of ONE_OF_ONE_BACKGROUND_WEIGHTS) {
    if (r < w.weight) return TRAITS.background.find(b=>b.id===w.id);
    r -= w.weight;
  }
  return TRAITS.background.find(b=>b.id===ONE_OF_ONE_BACKGROUND_WEIGHTS[0].id);
}

// 1/1 head fill gets its own curated weighting too — 'outline' (a fully
// transparent head, just the silhouette) is common-tier for the general
// collection, which structurally excluded it from 1/1s entirely under plain
// rare-tier forcing. It leads heavily here instead; the rest spread across
// the shaded/solid options for variety.
const ONE_OF_ONE_HEADFILL_WEIGHTS = [
  { id: 'outline',     weight: 20 },
  { id: 'hatch_shade', weight: 18 },
  { id: 'light_shade', weight: 18 },
  { id: 'heavy_shade', weight: 16 },
  { id: 'ink_black',   weight: 14 },
  { id: 'splatter',    weight: 14 }
];
function pickOneOfOneHeadFill(rng) {
  const total = ONE_OF_ONE_HEADFILL_WEIGHTS.reduce((s,w)=>s+w.weight,0);
  let r = rng()*total;
  for (const w of ONE_OF_ONE_HEADFILL_WEIGHTS) {
    if (r < w.weight) return TRAITS.headFill.find(h=>h.id===w.id);
    r -= w.weight;
  }
  return TRAITS.headFill.find(h=>h.id===ONE_OF_ONE_HEADFILL_WEIGHTS[0].id);
}
const CHAIN_THEMES = { bitcoin: '#fe8b00', ethereum: '#3860fd', robinhood: '#00ba05' };


// ---------- unique character names ----------
// Every piece in a collection gets its own name. Names are a bijective shuffle of
// FIRST x LAST (an affine permutation mod N, keyed by the seed), so within one
// collection no two pieces can ever share a name. Past N pieces a roman numeral
// is appended (II, III, ...), which keeps them unique at any supply.
const NAME_PARTS = (function () {
  // real-sounding names: everyday first names (or street nicknames / dog names) with real surnames
  const FIRST = ["Barnaby", "Bartholomew", "Clementine", "Cornelius", "Dudley", "Eugene", "Fern", "Fitz", "Gertie", "Gus", "Horace", "Ignatius", "Juniper", "Lolly", "Mortimer", "Murray", "Nell", "Ozzie", "Percy", "Pip", "Prudence", "Rupert", "Sybil", "Tilly", "Ursula", "Wilbur", "Winnie", "Archie", "Bertie", "Dot", "Elmer", "Ferdinand", "Gladys", "Hubert", "Ida", "Mavis", "Neville", "Opal", "Quincy", "Reggie", "Rosco", "Sid", "Thaddeus", "Vernon", "Wally", "Zelda", "Agatha", "Basil", "Clem", "Doris", "Ernest", "Flossie", "Gideon", "Hattie", "Jethro", "Lionel", "Myrtle", "Norbert", "Ollie", "Phineas"];
  const LAST = ["Applegate", "Bramble", "Buckley", "Cobb", "Dabney", "Figg", "Gribble", "Hobbs", "Huckabee", "Jolley", "Kettle", "Lark", "Marlowe", "Mudge", "Nibley", "Oddie", "Plum", "Pickett", "Quill", "Rudd", "Scruggs", "Snodgrass", "Tuttle", "Wiggins", "Winkle", "Blythe", "Bunting", "Chubb", "Doolittle", "Fudge", "Goodbody", "Hopwood", "Inkster", "Jessop", "Kipling", "Littlejohn", "Merriweather", "Noakes", "Otterbury", "Peabody", "Pocket", "Ramsbottom", "Sprout", "Thistlewood", "Underhill", "Wigglesworth", "Bottomley", "Crabtree", "Dimmock", "Fairweather", "Pickering", "Finch", "Pruitt", "Tibbs", "Higgins", "Pettigrew", "Crumb", "Popplewell", "Sidebottom", "Twitchell"];
  return { first: FIRST, last: LAST };
})();
function characterName(index, seed) {
  const F = NAME_PARTS.first, L = NAME_PARTS.last, N = F.length * L.length;
  let h = ((seed >>> 0) ^ 0x9e3779b9) >>> 0;
  const next = () => { h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = (h ^ (h + Math.imul(h ^ (h >>> 7), 0x297a2d39))) >>> 0; return (h ^ (h >>> 14)) >>> 0; };
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  let a = (next() % (N - 1)) + 1; while (gcd(a, N) !== 1) a = (a % (N - 1)) + 1;
  const b = next() % N;
  const i0 = Math.max(0, (index | 0) - 1), k = i0 % N, cycle = Math.floor(i0 / N);
  const m = (a * k + b) % N;
  // second mixing round (bijective per row/column) so neighbouring pieces don't read alphabetically
  const nF = F.length, nL = L.length;
  let c = (next() % (nF - 1)) + 1; while (gcd(c, nF) !== 1) c = (c % (nF - 1)) + 1;
  let d = (next() % (nL - 1)) + 1; while (gcd(d, nL) !== 1) d = (d % (nL - 1)) + 1;
  // first names cycle through the whole list before any repeats (k mod nF is a bijection), and each
  // block of nF pieces gets a fresh surname shuffle: (k mod nF, k div nF) -> (first, last) stays one-to-one
  void m;
  const fi = (c * (k % nF) + b) % nF;
  let e = (next() % (nL - 1)) + 1; while (gcd(e, nL) !== 1) e = (e % (nL - 1)) + 1; // coprime, so surnames spread evenly
  const li = (d * Math.floor(k / nF) + e * fi + b) % nL;
  const roman = (n) => { let r = '', v = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]; for (const [x, s] of v) while (n >= x) { r += s; n -= x; } return r; };
  return F[fi] + ' ' + L[li] + (cycle ? ' ' + roman(cycle + 1) : '');
}

const api = { characterName, generatePiece, generateBatch, TRAITS, TIER_FALLBACK,
  renderFromTraits,
  mulberry32, weightedPick, pickByRarity, shadeColor,
  smoothPath, roughPath, roughLine, roughEllipse, roughRect, hatchLines, formHatch,
  ONE_OF_ONE_EXCLUDED, CHAIN_THEMES, pickTag, pickBuild, fixMouth, fixHair,
  ONE_OF_ONE_EYE_WEIGHTS, pickOneOfOneEyeColor,
  ONE_OF_ONE_BACKGROUND_WEIGHTS, pickOneOfOneBackground,
  ONE_OF_ONE_HEADFILL_WEIGHTS, pickOneOfOneHeadFill,
  ONE_OF_ONE_ONLY_EYE_COLORS, pickEyeColorForPiece,
  ONE_OF_ONE_ONLY_HAIR, pickHairForPiece,
  pickFeature, applyVibe, vibeMotion, TRAITS_BEFORE_VIBE, fixAntennaHair, pickAura, pickScarfColor, pickScarfStyle, pickMood, pickMoment, pickPose, MOOD_MOTION, LOOP_SEC, rareCount, AURA_RARE_STACK, ONE_OF_ONE_ONLY_AURAS, ONE_OF_ONE_AURA_WEIGHTS, TRAIT_KEYS,
  LIGHT_BACKGROUND_IDS, DARK_BACKGROUND_FALLBACK_IDS, resolveEyeBackgroundConflict,
  ONE_OF_ONE_SIGNATURE_COMBOS, SIGNATURE_TRAIT_KEYS, resolveSignatureCombo,
  maybeSignatureCombo, matchesAnySignature, breakSignatureMatch };
// Browser detection: check for a real DOM (`document` with createElement) rather
// than inferring Node from "no module var" — some sandboxed preview environments
// define a stray `module` object for their own bundling, which would otherwise
// misdirect this export to module.exports and silently skip window.InkGen.
const hasRealDOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
if (hasRealDOM && typeof window !== 'undefined') {
  window.InkGen = api;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
