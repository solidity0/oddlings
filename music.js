/* Background music for the whitelist sites. Each site has its own track, made live in the browser with
   Web Audio (no audio files, nothing to license). Set musicUrl in config.js to play your own MP3 instead.
   Browsers only allow sound after a tap or key press, so the music starts on the visitor's first
   interaction; the button in the top bar turns it on or off, and the choice is remembered. */
(function () {
  'use strict';
  const cfg = window.SITE || {}, slug = cfg.slug || 'site', KEY = 'wl-music';
  if (cfg.music === false) return;

  // ---------------------------------------------------------------- tracks
  // pat strings: one char per 16th note. '.' rest, digits = scale steps above the bar's chord root
  // (0 2 4 = triad, 7 = octave), 'x' = drum hit, 'o' = soft drum hit. An array of strings cycles bar by bar.
  const TRACKS = {
    // dusty lo-fi western: plucked guitar through a tape echo, soft swung drums, vinyl crackle
    drifters: { bpm: 76, swing: 0.16, root: 57, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 5, 2, 6], vol: 0.5,
      parts: [
        { inst: 'pluck', oct: 0, vol: 0.32, echo: 0.35, pat: ['0..4..2.7..4..2.', '0..4..2.4..2..0.'] },
        { inst: 'bass', oct: -1, vol: 0.5, pat: ['0.......4.......', '0.......0...4...'] },
        { inst: 'pad', oct: 0, vol: 0.07, type: 'triangle', cut: 900 },
        { inst: 'kick', vol: 0.5, pat: 'x.......x..x....' },
        { inst: 'snare', vol: 0.18, pat: '....x.......x...' },
        { inst: 'hat', vol: 0.06, pat: 'x.x.x.x.x.x.x.xo' },
        { inst: 'crackle', vol: 0.05 }
      ] },
    // terminal synthwave: fast square arpeggio with echo, pulse bass, wide saw pad
    glyphs: { bpm: 108, root: 50, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 6], vol: 0.42,
      parts: [
        { inst: 'arp', type: 'square', oct: 1, vol: 0.13, echo: 0.4, cut: 2600, pat: '0247024702470247' },
        { inst: 'bass', type: 'sawtooth', oct: -1, vol: 0.32, cut: 700, pat: '0.0.0.0.0.0.0.0.' },
        { inst: 'pad', oct: 0, vol: 0.06, type: 'sawtooth', cut: 1400 },
        { inst: 'kick', vol: 0.45, pat: 'x...x...x...x...' },
        { inst: 'hat', vol: 0.05, pat: '..x...x...x...x.' },
        { inst: 'snare', vol: 0.14, pat: '....x.......x...' },
        // the machine talking: data blips, a dial-up chirp now and then, someone typing
        { inst: 'blip', vol: 0.07, chance: 0.6, pat: ['..x.....x..x....', '......x.....x..x'] },
        { inst: 'modem', vol: 0.05, chance: 0.55, pat: ['................', '................', 'x...............', '................'] },
        { inst: 'type', vol: 0.09, chance: 0.75, pat: ['x.......x.......', '....x.......x...'] }
      ] },
    // Ward 13: an out-of-tune music box waltz over a low drone, a slow heartbeat
    oddlings: { bpm: 80, steps: 12, root: 64, scale: [0, 2, 3, 5, 7, 8, 11], prog: [0, 3, 4, 0], vol: 0.5,
      parts: [
        { inst: 'musicbox', oct: 1, vol: 0.22, echo: 0.3, pat: ['4.2.0.7.....', '4.5.4.2.....', '2.4.2.0.....', '7.6.4.6.7...'] },
        { inst: 'drone', oct: -1, vol: 0.12 },
        { inst: 'kick', vol: 0.3, pat: 'x.o.........' }
      ] },
    // factory floor: four-on-the-floor, metal clanks on the off-beats, square bass, hiss
    afterbots: { bpm: 96, root: 48, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 0, 5, 6], vol: 0.45,
      parts: [
        { inst: 'bass', type: 'square', oct: -1, vol: 0.26, cut: 600, pat: '0..0..0.0..0..1.' },
        { inst: 'stab', oct: 0, vol: 0.09, pat: '......0.......0.' },
        { inst: 'kick', vol: 0.5, pat: 'x...x...x...x...' },
        { inst: 'clank', vol: 0.13, pat: '..x...x...x..x.x' },
        { inst: 'hat', vol: 0.05, pat: 'xxxxxxxxxxxxxxxx' },
        { inst: 'snare', vol: 0.16, pat: '....x.......x...' },
        // the bots on the line: beep-boop chatter and servo whirrs
        { inst: 'bleep', vol: 0.09, chance: 0.75, pat: ['......x.........', '..............x.', '...x............', '..........x.....'] },
        { inst: 'servo', vol: 0.08, chance: 0.65, pat: ['................', '........x.......', '................', 'x...............'] }
      ] },
    // embers and howls: deep sub drone, slow gliding howl, heartbeat, crackling fire
    'ink-pups': { bpm: 92, swing: 0.12, root: 55, scale: [0, 2, 4, 5, 7, 9, 10], prog: [0, 3, 4, 0], vol: 0.5,
      parts: [
        // a scratchy little walking tune on a plucked bass and a whistle, so the dogs have something to bark over
        { inst: 'bass', type: 'triangle', oct: -1, vol: 0.34, pat: ['0...4...2...4...', '0...4...0...7...'] },
        { inst: 'pluck', oct: 0, vol: 0.16, echo: 0.2, pat: ['..4...4...2...2.', '..4...7...4...2.'] },
        { inst: 'kick', vol: 0.32, pat: 'x.......x.......' },
        { inst: 'hat', vol: 0.035, pat: '..x...x...x...x.' },
        // the pack: a big dog and a small dog answering each other, yips, panting, a growl, and a howl chorus every few bars
        { inst: 'bark', k: 0.8, vol: 0.24, chance: 0.85, pat: ['x...............', '........x.......', 'x.......x.......', '................'] },
        { inst: 'bark', k: 1.35, vol: 0.18, chance: 0.8, pat: ['....x...........', '............x...', '................', '....x.x.........'] },
        { inst: 'yip', k: 1.1, vol: 0.12, chance: 0.6, pat: ['..........x.....', '..x.............', '..............x.', '................'] },
        { inst: 'pant', vol: 0.06, chance: 0.5, pat: ['................', '................', '................', '........x.......'] },
        { inst: 'growl', vol: 0.1, chance: 0.5, pat: ['................', 'x...............', '................', '................'] },
        { inst: 'howl', oct: 1, vol: 0.08, echo: 0.4, pat: ['................', '................', '................', '4.......2.......', '................', '................', '................', '7.......4.......'] },
        { inst: 'howl', oct: 0, vol: 0.06, echo: 0.4, pat: ['................', '................', '................', '2.......0.......', '................', '................', '................', '4.......2.......'] }
      ] },
    // spooky chiptune: square lead, triangle bass, noise drums
    grimkin: { bpm: 124, root: 55, scale: [0, 2, 3, 5, 7, 8, 11], prog: [0, 3, 4, 0], vol: 0.36,
      parts: [
        { inst: 'chip', oct: 1, vol: 0.11, pat: ['0.2.4.6.7.6.4.2.', '4...2...0...6...', '7.6.4.7.6.4.2.0.', '4.4.2.2.0.......'] },
        { inst: 'bass', type: 'triangle', oct: -1, vol: 0.4, pat: '0...0.4.0...0.4.' },
        { inst: 'kick', vol: 0.4, pat: 'x.......x.x.....' },
        { inst: 'snare', vol: 0.15, pat: '....x.......x...' },
        { inst: 'hat', vol: 0.05, pat: 'x.x.x.x.x.x.x.x.' }
      ] }
  };
  const track = TRACKS[slug] || TRACKS.drifters;

  // ---------------------------------------------------------------- synth
  // a quarter second of silence (WAV), played in a loop so iPhones treat the page as media playback
  const SILENT = 'data:audio/wav;base64,UklGRvQHAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YdAHAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
  let unlockEl = null, fxBus = null;
  let ac = null, master = null, echoIn = null, noiseBuf = null, playing = false, timer = 0, step = 0, nextT = 0, audioEl = null;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function setup() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
    master = ac.createGain(); master.gain.value = 0;
    master.connect(comp); comp.connect(ac.destination);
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
    master.gain.setTargetAtTime(track.vol * 0.8, ac.currentTime, 1.2);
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
  // each site names its music its own way; the icon shows on/off (a crossed-out speaker when off, moving bars when on)
  const NAME = { drifters: 'Jukebox', glyphs: 'audio.sys', oddlings: 'Ward radio', afterbots: 'Factory radio', 'ink-pups': 'Howls', grimkin: 'Crypt organ' }[slug] || 'Music';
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
    btn.title = playing ? 'Turn the music off' : 'Turn the music on';
  }
  btn.addEventListener('click', () => {
    if (playing) { stop(); localStorage.setItem(KEY, 'off'); }
    else { start(); localStorage.setItem(KEY, 'on'); off(); }
    if (playing && ac && ac.state !== 'running') ac.resume();
  });
  // where the button lives differs per site: in the top bar, or floating in a corner of the screen
  const FLOAT = { oddlings: 'l', afterbots: 'r' }[slug];
  const top = document.querySelector('.top');
  if (FLOAT) { btn.classList.add('mu-float', 'mu-float-' + FLOAT); document.body.appendChild(btn); }
  else if (top) top.insertBefore(btn, top.querySelector('.dc-top'));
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
