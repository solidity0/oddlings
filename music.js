/* Background music for the whitelist sites. Each site has its own track, made live in the browser with
   Web Audio (no audio files, nothing to license). Set musicUrl in config.js to play your own MP3 instead.
   Browsers only allow sound after a tap or key press, so the music starts on the visitor's first
   interaction; the button in the top bar turns it on or off, and the choice is remembered. */
(function () {
  'use strict';
  const cfg = window.SITE || {}, slug = cfg.slug || 'site', KEY = 'wl-music';
  if (cfg.music === false || slug === 'ink-pups') return; // Ink Hounds is silent

  // ---------------------------------------------------------------- tracks
  // pat strings: one char per 16th note. '.' rest, digits = scale steps above the bar's chord root
  // (0 2 4 = triad, 7 = octave), 'x' = drum hit, 'o' = soft drum hit. An array of strings cycles bar by bar.
  // No music: each site plays its collection's own sounds. 'x' = the sound happens, 'o' = a softer one;
  // chance = how often a hit actually plays, so the scene never loops the same way twice.
  const TRACKS = {
    // a freqo walking the dusty trail: boots on gravel, jingling spurs, wind, a crackling campfire
    freqos: { bpm: 70, root: 57, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0], gain: 3.5, vol: 0.6,
      parts: [
        { inst: 'step', vol: 0.22, chance: 0.9, pat: ['x.......x.......', 'x.......x.......', 'x.......x.......', '................'] },
        { inst: 'spurs', vol: 0.06, chance: 0.8, pat: ['x.......x.......', 'x.......x.......', 'x.......x.......', '................'] },
        { inst: 'wind', vol: 0.09, chance: 0.7, pat: ['x...............', '................'] },
        { inst: 'crackle', vol: 0.06 }
      ] },
    // the glyph machine thinking: data blips, typing, dial-up chirps, bursts of static
    glyphs: { bpm: 100, root: 50, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0], gain: 3, vol: 0.5,
      parts: [
        { inst: 'blip', vol: 0.08, chance: 0.6, pat: ['..x.....x..x....', '......x.....x..x'] },
        { inst: 'type', vol: 0.1, chance: 0.75, pat: ['x.......x.......', '....x.......x...'] },
        { inst: 'modem', vol: 0.05, chance: 0.6, pat: ['................', '................', 'x...............', '................'] },
        { inst: 'static', vol: 0.05, chance: 0.4, pat: ['................', '..........x.....'] },
        { inst: 'hum', vol: 0.03, pat: ['x...............', '................'] }
      ] },
    // Ward 13 at night: a heart monitor, dripping pipes, creaking doors, whispers, a giggle down the hall, an odd warble
    oddlings: { bpm: 64, root: 64, scale: [0, 1, 3, 5, 6, 8, 10], prog: [0], gain: 6, vol: 0.6,
      parts: [
        { inst: 'monitor', vol: 0.06, pat: 'x...............' },
        { inst: 'drip', vol: 0.09, echo: 0.4, chance: 0.6, pat: ['......x.........', '..........x.....'] },
        { inst: 'creak', vol: 0.1, chance: 0.45, pat: ['................', '........x.......', '................', '................'] },
        { inst: 'whisper', vol: 0.07, chance: 0.5, pat: ['................', '................', 'x...............', '................'] },
        { inst: 'giggle', vol: 0.06, echo: 0.35, chance: 0.4, pat: ['................', '................', '................', '........x.......'] },
        { inst: 'warble', vol: 0.05, echo: 0.4, chance: 0.4, pat: ['................', 'x...............', '................', '................', '................', '................', '........x.......', '................'] }
      ] },
    // the factory floor: machine hum, heavy robot footsteps, clanks, steam, beep-boop chatter, servo whirrs
    afterbots: { bpm: 88, root: 48, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0], gain: 2.6, vol: 0.55,
      parts: [
        { inst: 'hum', vol: 0.05, pat: ['x...............', '................'] },
        { inst: 'stomp', vol: 0.2, chance: 0.85, pat: ['x.......x.......', 'x.......x.......', '................', '................'] },
        { inst: 'clank', vol: 0.12, chance: 0.6, pat: ['..........x.....', '......x.......x.', '...x............', '................'] },
        { inst: 'bleep', vol: 0.1, chance: 0.8, pat: ['......x.........', '..............x.', '...x............', '..........x.....'] },
        { inst: 'servo', vol: 0.09, chance: 0.7, pat: ['................', '........x.......', '................', 'x...............'] },
        { inst: 'steam', vol: 0.06, chance: 0.5, pat: ['................', '................', 'x...............', '................'] }
      ] },
    // the pack: a big dog and a small dog answering each other, yips, panting, a growl, a whine, and a howl chorus
    'ink-pups': { bpm: 92, root: 55, scale: [0, 2, 4, 5, 7, 9, 10], prog: [0], gain: 2.3, vol: 0.6,
      parts: [
        { inst: 'bark', k: 0.8, vol: 0.26, chance: 0.85, pat: ['x...............', '........x.......', 'x.......x.......', '................'] },
        { inst: 'bark', k: 1.35, vol: 0.2, chance: 0.8, pat: ['....x...........', '............x...', '................', '....x.x.........'] },
        { inst: 'yip', k: 1.1, vol: 0.13, chance: 0.6, pat: ['..........x.....', '..x.............', '..............x.', '................'] },
        { inst: 'pant', vol: 0.07, chance: 0.6, pat: ['................', '................', '................', '........x.......'] },
        { inst: 'growl', vol: 0.12, chance: 0.5, pat: ['................', 'x...............', '................', '................'] },
        { inst: 'whine', vol: 0.06, chance: 0.4, pat: ['................', '................', '........x.......', '................'] },
        { inst: 'howl', oct: 1, vol: 0.09, echo: 0.4, pat: ['................', '................', '................', '4.......2.......', '................', '................', '................', '7.......4.......'] },
        { inst: 'howl', oct: 0, vol: 0.07, echo: 0.4, pat: ['................', '................', '................', '2.......0.......', '................', '................', '................', '4.......2.......'] }
      ] },
    // the block after dark: crickets, a flashlight clicking on, little feet scurrying away from the beam, squeaks and giggles
    grimkin: { bpm: 84, root: 55, scale: [0, 2, 3, 5, 7, 8, 11], prog: [0], gain: 6.5, vol: 0.6,
      parts: [
        { inst: 'crickets', vol: 0.035, chance: 0.8, pat: ['x.......x.......', '....x.......x...'] },
        { inst: 'click', vol: 0.05, chance: 0.6, pat: ['................', '................', 'x...............', '................'] },
        { inst: 'patter', vol: 0.14, chance: 0.75, pat: ['................', '................', '..x.............', '........x.......'] },
        { inst: 'squeak', vol: 0.07, chance: 0.5, pat: ['................', '................', '....x...........', '..........x.....'] },
        { inst: 'giggle', vol: 0.06, echo: 0.3, chance: 0.45, pat: ['................', '........x.......', '................', '................'] }
      ] }
  };
  const track = TRACKS[slug] || TRACKS.freqos;

  // ---------------------------------------------------------------- synth
  // a quarter second of silence (WAV), played in a loop so iPhones treat the page as media playback
  const SILENT = 'data:audio/wav;base64,UklGRvQHAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YdAHAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
  let unlockEl = null, fxBus = null;
  let ac = null, master = null, echoIn = null, noiseBuf = null, playing = false, timer = 0, step = 0, nextT = 0, audioEl = null;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function setup() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 10; comp.knee.value = 6; comp.attack.value = 0.002; comp.release.value = 0.2;
    master = ac.createGain(); master.gain.value = 0;
    master.connect(comp);
    // a soft clipper after the limiter: sharp clicks and footsteps can never distort
    const clip = ac.createWaveShaper(), curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(1.4 * x) / Math.tanh(1.4); }
    clip.curve = curve; comp.connect(clip); clip.connect(ac.destination);
    fxBus = ac.createGain(); fxBus.gain.value = 0.9; fxBus.connect(comp);
    // a tape-ish echo shared by the parts that ask for it
    echoIn = ac.createGain();
    const d = ac.createDelay(1.5), fb = ac.createGain(), tone = ac.createBiquadFilter();
    d.delayTime.value = (60 / track.bpm) * 0.75; fb.gain.value = 0.38; tone.type = 'lowpass'; tone.frequency.value = 2200;
    echoIn.connect(d); d.connect(tone); tone.connect(fb); fb.connect(d); tone.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 1, ac.sampleRate);
    const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  function out(part, g) { g.connect(part.bus || master); if (part.echo) { const s = ac.createGain(); s.gain.value = part.echo; g.connect(s); s.connect(echoIn); } }
  function env(g, t, a, peak, dec, sus, rel, len) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sus), t + a + dec);
    g.gain.setValueAtTime(Math.max(0.0001, peak * sus), t + len); g.gain.exponentialRampToValueAtTime(0.0001, t + len + rel);
  }
  function tone(part, t, f, len, o) {
    const g = ac.createGain(), flt = ac.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = o.cut || part.cut || 3000;
    (o.waves || [[o.type || part.type || 'triangle', 0]]).forEach(([type, det]) => {
      const osc = ac.createOscillator(); osc.type = type; osc.frequency.value = f; osc.detune.value = det;
      if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5; lg.gain.value = o.vib; l.connect(lg); lg.connect(osc.detune); l.start(t); l.stop(t + len + 2); }
      if (o.glide) { osc.frequency.setValueAtTime(f * o.glide, t); osc.frequency.exponentialRampToValueAtTime(f, t + 0.25); }
      osc.connect(flt); osc.start(t); osc.stop(t + len + (o.rel || 0.3) + 0.1);
    });
    flt.connect(g); env(g, t, o.a || 0.005, part.vol, o.dec || 0.2, o.sus == null ? 0.3 : o.sus, o.rel || 0.3, len); out(part, g);
  }
  function noise(part, t, len, type, freq, q, vol) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q || 1;
    s.connect(f); f.connect(g); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05); out(part, g);
  }
  const INST = {
    pluck: (p, t, f, sd) => tone(p, t, f, sd * 0.5, { type: 'triangle', dec: 0.25, sus: 0.05, rel: 0.4, cut: 2400 }),
    arp: (p, t, f, sd) => tone(p, t, f, sd * 0.7, { dec: 0.1, sus: 0.2, rel: 0.1 }),
    bass: (p, t, f, sd) => tone(p, t, f, sd * 1.6, { type: p.type || 'sine', dec: 0.2, sus: 0.6, rel: 0.12, cut: p.cut || 900 }),
    stab: (p, t, f, sd) => [0, 3, 7].forEach((i) => tone(p, t, f * Math.pow(2, i / 12), sd, { type: 'sawtooth', dec: 0.12, sus: 0.1, rel: 0.1, cut: 1500 })),
    musicbox: (p, t, f, sd) => { tone(p, t, f, sd * 3, { type: 'sine', a: 0.002, dec: 0.9, sus: 0.01, rel: 0.6 }); tone(Object.assign({}, p, { vol: p.vol * 0.25 }), t, f * 4.02, sd, { type: 'sine', a: 0.002, dec: 0.25, sus: 0.01, rel: 0.2 }); },
    howl: (p, t, f, sd) => tone(p, t, f, sd * 7, { type: 'sine', a: 0.6, dec: 1.2, sus: 0.6, rel: 1.6, vib: 14, glide: 0.75, cut: 1800 }),
    chip: (p, t, f, sd) => tone(p, t, f, sd * 0.9, { type: 'square', dec: 0.05, sus: 0.5, rel: 0.04, cut: 5000 }),
    kick: (p, t, v) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(p.vol * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32); o.connect(g); out(p, g); o.start(t); o.stop(t + 0.35); },
    snare: (p, t, v) => noise(p, t, 0.16, 'bandpass', 1800, 0.8, p.vol * v),
    hat: (p, t, v) => noise(p, t, 0.04, 'highpass', 7000, 0.7, p.vol * v),
    // ---- dogs
    bark: (p, t, v) => {
      const one = (at, k) => {
        const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(560 * k, at); o.frequency.exponentialRampToValueAtTime(240 * k, at + 0.13);
        f.type = 'bandpass'; f.frequency.value = 950 * k; f.Q.value = 1.6;
        g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(p.vol * v, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.17);
        o.connect(f); f.connect(g); out(p, g); o.start(at); o.stop(at + 0.2);
        noise(p, at, 0.07, 'bandpass', 1400 * k, 1.2, p.vol * v * 0.7);
      };
      const k = (p.k || 1) * (0.88 + Math.random() * 0.24); one(t, k);
      if (Math.random() < 0.5) one(t + 0.2 + Math.random() * 0.06, k * 1.04);
    },
    yip: (p, t, v) => {
      const k = (p.k || 1) * (0.9 + Math.random() * 0.2);
      [0, 0.14].slice(0, Math.random() < 0.6 ? 2 : 1).forEach((d) => {
        const at = t + d, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(1150 * k, at); o.frequency.exponentialRampToValueAtTime(720 * k, at + 0.08);
        f.type = 'bandpass'; f.frequency.value = 1900 * k; f.Q.value = 2;
        g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(p.vol * v, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
        o.connect(f); f.connect(g); out(p, g); o.start(at); o.stop(at + 0.12);
      });
    },
    pant: (p, t, v) => {
      for (let i = 0; i < 6; i++) noise(p, t + i * 0.17, 0.11, 'bandpass', i % 2 ? 1300 : 1750, 1.4, p.vol * v * (i % 2 ? 0.7 : 1));
    },
    growl: (p, t, v) => {
      const o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain(), amp = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(78, t); o.frequency.linearRampToValueAtTime(96, t + 0.9);
      lfo.frequency.value = 26; lg.gain.value = 0.5; amp.gain.value = 0.5; lfo.connect(lg); lg.connect(amp.gain);
      f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p.vol * v, t + 0.25); g.gain.setValueAtTime(p.vol * v, t + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
      o.connect(amp); amp.connect(f); f.connect(g); out(p, g);
      o.start(t); lfo.start(t); o.stop(t + 1.35); lfo.stop(t + 1.35);
    },
    whine: (p, t, v) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(850, t); o.frequency.exponentialRampToValueAtTime(1350, t + 0.25); o.frequency.exponentialRampToValueAtTime(950, t + 0.6);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p.vol * v, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
      o.connect(g); out(p, g); o.start(t); o.stop(t + 0.7);
    },
    // ---- robots
    bleep: (p, t, v) => {
      const n = 2 + Math.floor(Math.random() * 4); let at = t;
      for (let i = 0; i < n; i++) {
        const len = 0.04 + Math.random() * 0.06, o = ac.createOscillator(), g = ac.createGain();
        o.type = Math.random() < 0.5 ? 'square' : 'sine';
        const a = 500 + Math.random() * 1900; o.frequency.setValueAtTime(a, at); o.frequency.exponentialRampToValueAtTime(a * (0.6 + Math.random() * 1.2), at + len);
        g.gain.setValueAtTime(p.vol * v, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
        o.connect(g); out(p, g); o.start(at); o.stop(at + len + 0.02);
        at += len + 0.015 + Math.random() * 0.03;
      }
    },
    servo: (p, t, v) => {
      const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), up = Math.random() < 0.5;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(up ? 160 : 380, t); o.frequency.linearRampToValueAtTime(up ? 380 : 170, t + 0.35); o.frequency.linearRampToValueAtTime(up ? 300 : 210, t + 0.5);
      f.type = 'lowpass'; f.frequency.value = 1300; f.Q.value = 4;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p.vol * v, t + 0.04); g.gain.setValueAtTime(p.vol * v, t + 0.42); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      o.connect(f); f.connect(g); out(p, g); o.start(t); o.stop(t + 0.6);
      noise(p, t, 0.5, 'bandpass', 3000, 2, p.vol * v * 0.25);
    },
    // ---- the glyph machine
    blip: (p, t, v) => {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const at = t + i * 0.05, o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = 1800 + Math.floor(Math.random() * 6) * 400;
        g.gain.setValueAtTime(p.vol * v, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.035);
        o.connect(g); out(p, g); o.start(at); o.stop(at + 0.05);
      }
    },
    modem: (p, t, v) => {
      const o = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(1200, t); o.frequency.linearRampToValueAtTime(2300, t + 0.5);
      m.type = 'square'; m.frequency.value = 40 + Math.random() * 30; mg.gain.value = 380; m.connect(mg); mg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p.vol * v, t + 0.03); g.gain.setValueAtTime(p.vol * v, t + 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      o.connect(g); out(p, g); o.start(t); m.start(t); o.stop(t + 0.65); m.stop(t + 0.65);
    },
    type: (p, t, v) => {
      let at = t; const n = 3 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) { noise(p, at, 0.012, 'highpass', 3500 + Math.random() * 2000, 1, p.vol * v * (0.6 + Math.random() * 0.4)); at += 0.045 + Math.random() * 0.06; }
    },
    // ---- freqos
    step: (p, t, v) => { noise(p, t, 0.08, 'bandpass', 600 + Math.random() * 300, 1.2, p.vol * v); noise(p, t + 0.02, 0.05, 'highpass', 3000, 0.7, p.vol * v * 0.3);
      const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.08);
      g.gain.setValueAtTime(p.vol * v * 0.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); o.connect(g); out(p, g); o.start(t); o.stop(t + 0.12); },
    spurs: (p, t, v) => { for (let i = 0; i < 4; i++) { const at = t + 0.03 + i * 0.035, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = 4200 + Math.random() * 2200; g.gain.setValueAtTime(p.vol * v * (1 - i * 0.2), at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
      o.connect(g); out(p, g); o.start(at); o.stop(at + 0.1); } },
    wind: (p, t, v) => { const sN = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), len = 5;
      sN.buffer = noiseBuf; sN.loop = true; f.type = 'bandpass'; f.Q.value = 3;
      f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(900, t + 2); f.frequency.linearRampToValueAtTime(380, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(p.vol * v, t + 1.6); g.gain.linearRampToValueAtTime(0.0001, t + len);
      sN.connect(f); f.connect(g); out(p, g); sN.start(t); sN.stop(t + len + 0.1); },
    // ---- glyphs / ward machines
    static: (p, t, v) => { for (let i = 0; i < 5; i++) noise(p, t + i * 0.06 + Math.random() * 0.03, 0.04 + Math.random() * 0.05, 'bandpass', 1500 + Math.random() * 2500, 0.6, p.vol * v); },
    hum: (p, t, v) => { const len = 60 / track.bpm * 8;
      [55, 110, 165].forEach((f0, i) => { const o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
        o.type = 'sawtooth'; o.frequency.value = f0; fl.type = 'lowpass'; fl.frequency.value = 320;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(p.vol * v / (i + 1), t + 0.8); g.gain.setValueAtTime(p.vol * v / (i + 1), t + len - 0.6); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.4);
        o.connect(fl); fl.connect(g); out(p, g); o.start(t); o.stop(t + len + 0.5); }); },
    // ---- oddlings
    monitor: (p, t, v) => { [0, 0.16].forEach((d, i) => { const at = t + d, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = 988; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(p.vol * v * (i ? 0.5 : 1), at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
      o.connect(g); out(p, g); o.start(at); o.stop(at + 0.14); }); },
    drip: (p, t, v) => { const o = ac.createOscillator(), g = ac.createGain(), f0 = 1400 + Math.random() * 900;
      o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.45, t + 0.06);
      g.gain.setValueAtTime(p.vol * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); o.connect(g); out(p, g); o.start(t); o.stop(t + 0.1); },
    creak: (p, t, v) => { const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain(), len = 0.9 + Math.random() * 0.6;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(28 + Math.random() * 10, t); o.frequency.linearRampToValueAtTime(55 + Math.random() * 30, t + len);
      l.frequency.value = 9; lg.gain.value = 12; l.connect(lg); lg.connect(o.frequency);
      f.type = 'bandpass'; f.frequency.value = 700 + Math.random() * 500; f.Q.value = 7;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p.vol * v, t + 0.1); g.gain.setValueAtTime(p.vol * v, t + len - 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(f); f.connect(g); out(p, g); o.start(t); l.start(t); o.stop(t + len + 0.05); l.stop(t + len + 0.05); },
    whisper: (p, t, v) => { const n = 4 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) { const at = t + i * (0.12 + Math.random() * 0.08), sN = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), len = 0.1 + Math.random() * 0.1;
        sN.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 5; f.frequency.setValueAtTime(1200 + Math.random() * 1400, at); f.frequency.linearRampToValueAtTime(900 + Math.random() * 2000, at + len);
        g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(p.vol * v, at + len * 0.3); g.gain.linearRampToValueAtTime(0.0001, at + len);
        sN.connect(f); f.connect(g); out(p, g); sN.start(at, Math.random() * 0.5); sN.stop(at + len + 0.02); } },
    giggle: (p, t, v) => { const n = 4 + Math.floor(Math.random() * 3), f0 = 700 + Math.random() * 400;
      for (let i = 0; i < n; i++) { const at = t + i * 0.1, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(f0 * (1 - i * 0.04), at); o.frequency.exponentialRampToValueAtTime(f0 * (0.85 - i * 0.04), at + 0.07);
        f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 2;
        g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(p.vol * v, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.075);
        o.connect(f); f.connect(g); out(p, g); o.start(at); o.stop(at + 0.09); } },
    warble: (p, t, v) => { const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain(), len = 1.8;
      o.type = 'sine'; o.frequency.setValueAtTime(500 + Math.random() * 300, t); o.frequency.exponentialRampToValueAtTime(350 + Math.random() * 600, t + len);
      l.frequency.value = 6.5; lg.gain.value = 22; l.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p.vol * v, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); out(p, g); o.start(t); l.start(t); o.stop(t + len + 0.05); l.stop(t + len + 0.05); },
    // ---- afterbots
    stomp: (p, t, v) => { INST.kick(p, t, v); noise(p, t + 0.01, 0.06, 'bandpass', 2400, 6, p.vol * v * 0.5);
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = 640 + Math.random() * 200;
      g.gain.setValueAtTime(p.vol * v * 0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); o.connect(g); out(p, g); o.start(t); o.stop(t + 0.13); },
    steam: (p, t, v) => { const sN = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      sN.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 3500;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(p.vol * v, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      sN.connect(f); f.connect(g); out(p, g); sN.start(t); sN.stop(t + 0.85); },
    // ---- grimkin
    crickets: (p, t, v) => { for (let c = 0; c < 3; c++) { const at = t + c * 0.22, o = ac.createOscillator(), am = ac.createOscillator(), ag = ac.createGain(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = 4300 + Math.random() * 300; am.type = 'square'; am.frequency.value = 38; ag.gain.value = 0.5;
      am.connect(ag); const vca = ac.createGain(); vca.gain.value = 0.5; ag.connect(vca.gain);
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(p.vol * v, at + 0.02); g.gain.linearRampToValueAtTime(0.0001, at + 0.14);
      o.connect(vca); vca.connect(g); out(p, g); o.start(at); am.start(at); o.stop(at + 0.16); am.stop(at + 0.16); } },
    click: (p, t, v) => { noise(p, t, 0.012, 'highpass', 2500, 0.8, p.vol * v); noise(p, t + 0.06, 0.015, 'bandpass', 1800, 1, p.vol * v * 0.8); },
    patter: (p, t, v) => { const n = 7 + Math.floor(Math.random() * 6), gap = 0.055 + Math.random() * 0.025;
      for (let i = 0; i < n; i++) { const at = t + i * gap + Math.random() * 0.01, fade = 1 - i / (n + 2);
        noise(p, at, 0.03, 'bandpass', 700 + (i % 2) * 250 + Math.random() * 200, 2, p.vol * v * fade);
        noise(p, at + 0.005, 0.02, 'highpass', 4000, 0.7, p.vol * v * fade * 0.25); } },
    squeak: (p, t, v) => { const o = ac.createOscillator(), g = ac.createGain(), f0 = 1300 + Math.random() * 600;
      o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 1.6, t + 0.06); o.frequency.exponentialRampToValueAtTime(f0 * 1.2, t + 0.14);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p.vol * v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g); out(p, g); o.start(t); o.stop(t + 0.18); },
    // ---- game moments
    flap: (p, t, v) => { for (let i = 0; i < 6; i++) noise(p, t + i * 0.07, 0.05, 'lowpass', 900 + Math.random() * 300, 0.8, p.vol * v * (1 - i * 0.12)); },
    pop: (p, t, v) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(1500, t + 0.1);
      g.gain.setValueAtTime(p.vol * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g); out(p, g); o.start(t); o.stop(t + 0.2); },
    charge: (p, t, v) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(1600, t + 0.4);
      g.gain.setValueAtTime(p.vol * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45); o.connect(g); out(p, g); o.start(t); o.stop(t + 0.5); },
    powerdown: (p, t, v) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(700, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.7);
      g.gain.setValueAtTime(p.vol * v * 0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75); o.connect(g); out(p, g); o.start(t); o.stop(t + 0.8); },
    flashpop: (p, t, v) => { noise(p, t, 0.08, 'highpass', 2000, 0.7, p.vol * v); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(3200, t); o.frequency.exponentialRampToValueAtTime(300, t + 0.25); g.gain.setValueAtTime(p.vol * v * 0.4, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g); out(p, g); o.start(t); o.stop(t + 0.3); },
    buzz: (p, t, v) => { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'square'; o.frequency.value = 110; f.type = 'lowpass'; f.frequency.value = 1200;
      g.gain.setValueAtTime(p.vol * v, t); g.gain.setValueAtTime(p.vol * v, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.connect(f); f.connect(g); out(p, g); o.start(t); o.stop(t + 0.42); },
    hiss: (p, t, v) => { noise(p, t, 0.4, 'bandpass', 3200, 1.5, p.vol * v); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.35); g.gain.setValueAtTime(p.vol * v * 0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      o.connect(g); out(p, g); o.start(t); o.stop(t + 0.4); },
    clank: (p, t, v) => { noise(p, t, 0.09, 'bandpass', 3200, 12, p.vol * v * 2); tone(Object.assign({}, p, { vol: p.vol * v * 0.5 }), t, 1180, 0.03, { type: 'square', dec: 0.05, sus: 0.01, rel: 0.05 }); }
  };
  // chord-root scale degree + steps above it -> frequency
  function freq(bar, d, oct) {
    const sc = track.scale, i = track.prog[bar % track.prog.length] + d, o = Math.floor(i / sc.length);
    return mtof(track.root + sc[((i % sc.length) + sc.length) % sc.length] + 12 * (o + (oct || 0)));
  }
  function playStep(s, t, sd) {
    const per = track.steps || 16, bar = Math.floor(s / per), pos = s % per;
    track.parts.forEach((p) => {
      if (p.inst === 'pad' || p.inst === 'drone') {
        if (pos !== 0) return;
        const len = sd * per;
        if (p.inst === 'pad') [0, 2, 4].forEach((d) => tone(p, t, freq(bar, d, p.oct), len, { waves: [[p.type || 'sawtooth', -8], [p.type || 'sawtooth', 8]], a: len * 0.3, dec: 0.5, sus: 0.8, rel: len * 0.4, cut: p.cut || 1200 }));
        else tone(p, t, freq(bar, 0, p.oct), len, { waves: [['sawtooth', -6], ['sine', 0], ['sawtooth', 7]], a: len * 0.4, dec: 0.5, sus: 0.9, rel: len * 0.5, cut: 380 });
        return;
      }
      if (p.inst === 'crackle') { if (Math.random() < 0.55) noise(p, t + Math.random() * sd, 0.012, 'highpass', 2500, 0.5, p.vol * (0.4 + Math.random())); return; }
      const pat = Array.isArray(p.pat) ? p.pat[bar % p.pat.length] : p.pat, c = pat && pat[pos];
      if (!c || c === '.' || c === '-') return;
      if (p.chance && Math.random() > p.chance) return;
      if (c === 'x' || c === 'o') INST[p.inst](p, t, c === 'o' ? 0.45 : 1);
      else INST[p.inst](p, t, freq(bar, +c, p.oct), sd);
    });
  }
  function tick() {
    const sd = 60 / track.bpm / 4;
    while (nextT < ac.currentTime + 0.15) {
      const swing = track.swing && step % 2 ? track.swing * sd : 0;
      playStep(step, nextT + swing, sd);
      step++; nextT += sd;
    }
  }

  // ---------------------------------------------------------------- on / off
  function start() {
    if (playing) return;
    playing = true; draw();
    if (cfg.musicUrl) {
      if (!audioEl) { audioEl = new Audio(cfg.musicUrl); audioEl.loop = true; audioEl.volume = 0.5; }
      audioEl.play().catch(() => { playing = false; draw(); });
      return;
    }
    if (!ac) setup();
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* not supported */ }
    if (!unlockEl) {
      unlockEl = document.createElement('audio');
      unlockEl.src = SILENT; unlockEl.loop = true; unlockEl.setAttribute('playsinline', ''); unlockEl.preload = 'auto';
    }
    unlockEl.play().catch(() => {});
    ac.resume();
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setTargetAtTime(track.vol * (track.gain || 1) * 0.8, ac.currentTime, 1.2);
    step = 0; nextT = ac.currentTime + 0.1;
    clearInterval(timer); timer = setInterval(tick, 40); tick();
  }
  function stop() {
    if (!playing) return;
    playing = false; draw();
    if (audioEl) { audioEl.pause(); return; }
    if (!ac) return;
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setTargetAtTime(0, ac.currentTime, 0.25);
    clearInterval(timer);
    setTimeout(() => { if (!playing) { ac.suspend(); if (unlockEl) unlockEl.pause(); } }, 1200);
  }
  const wanted = () => localStorage.getItem(KEY) !== 'off';

  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'mu-btn';
  // each site names its sounds its own way; the icon shows on/off (a crossed-out speaker when off, moving bars when on)
  const NAME = { freqos: 'Trail sounds', glyphs: 'audio.sys', oddlings: 'Ward sounds', afterbots: 'Factory sounds', 'ink-pups': 'Barks', grimkin: 'Night sounds' }[slug] || 'Music';
  // a bell everyone recognises: ringing when the music is on, crossed out (like 🔕) when it's off
  const BELL = '<path d="M12 3a6 6 0 0 0-6 6v4.2L4.3 16.6A1 1 0 0 0 5.2 18h13.6a1 1 0 0 0 .9-1.4L18 13.2V9a6 6 0 0 0-6-6z" fill="currentColor"/><path d="M9.5 19.5a2.6 2.6 0 0 0 5 0z" fill="currentColor"/>';
  btn.innerHTML = '<span class="mu-ic" aria-hidden="true">'
    + '<svg class="mu-off" viewBox="0 0 24 24">' + BELL + '<path d="M3.5 3.5l17 17" stroke="var(--mu-slash-bg,#000)" stroke-width="4.2" stroke-linecap="round"/><path d="M3.5 3.5l17 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
    + '<svg class="mu-on" viewBox="0 0 24 24"><g class="mu-swing">' + BELL + '</g><path d="M2.6 8.2a8 8 0 0 1 2.3-4.4M21.4 8.2a8 8 0 0 0-2.3-4.4" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>'
    + '</span><span class="mu-t"></span>';
  btn.classList.add('mu-' + slug);
  function draw() {
    btn.classList.toggle('on', playing);
    btn.setAttribute('aria-pressed', String(playing));
    btn.querySelector('.mu-t').textContent = NAME;
    btn.setAttribute('aria-label', NAME + (playing ? ': on' : ': off'));
    btn.title = playing ? 'Turn the sounds off' : 'Turn the sounds on';
  }
  btn.addEventListener('click', () => {
    if (playing) { stop(); localStorage.setItem(KEY, 'off'); }
    else { start(); localStorage.setItem(KEY, 'on'); off(); }
    if (playing && ac && ac.state !== 'running') ac.resume();
  });
  // where the button lives differs per site: in the top bar, or floating in a corner of the screen
  const FLOAT = { oddlings: 'l', afterbots: 'r' }[slug];
  const top = document.querySelector('.top');
  // Oddlings floats only on wide screens: on phones the game fills the width and its panels would cover a floating button
  const narrow = matchMedia('(max-width:600px)');
  const dock = () => {
    const fl = FLOAT && !(slug === 'oddlings' && narrow.matches);
    btn.classList.toggle('mu-float', !!fl); btn.classList.toggle('mu-float-' + FLOAT, !!fl);
    if (fl) document.body.appendChild(btn);
    else if (top) top.insertBefore(btn, top.querySelector('.dc-top'));
  };
  dock();
  if (FLOAT && narrow.addEventListener) narrow.addEventListener('change', dock);
  draw();

  // start on the first tap or key press (browsers block sound before that), unless they turned it off
  const UNLOCK = ['touchend', 'pointerup', 'click', 'keydown'];
  function first(e) {
    if (btn.contains(e.target)) return off();
    if (!wanted()) return off();
    if (!playing) start();
    else if (ac && ac.state !== 'running') ac.resume();
    if (unlockEl && unlockEl.paused) unlockEl.play().catch(() => {});
    const ok = cfg.musicUrl ? audioEl && !audioEl.paused : ac && ac.state === 'running';
    if (ok) off();
    else if (ac) ac.resume().then(() => { if (ac.state === 'running') off(); }).catch(() => {});
  }
  function off() { UNLOCK.forEach((t) => document.removeEventListener(t, first, true)); }
  UNLOCK.forEach((t) => document.addEventListener(t, first, true));

  // quiet while the tab is in the background
  document.addEventListener('visibilitychange', () => {
    if (!playing) return;
    if (audioEl) { document.hidden ? audioEl.pause() : audioEl.play().catch(() => {}); return; }
    if (ac) { if (document.hidden) ac.suspend(); else { ac.resume(); if (unlockEl) unlockEl.play().catch(() => {}); } }
  });
  function sfx(name, o) {
    if (localStorage.getItem(KEY) === 'off' || !INST[name]) return false;
    if (!ac) setup();
    ac.resume();
    const p = Object.assign({ vol: 0.3, bus: fxBus }, o || {}), t = ac.currentTime + 0.02;
    if (name === 'howl') INST.howl(p, t, 420 * (p.k || 1), 0.22); else INST[name](p, t, 1);
    return true;
  }
  window.WLMusic = { sfx, start, stop, get playing() { return playing; }, track };
})();
