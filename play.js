/* Oddlings: night watch on Ward 13. Four CCTV feeds, one patient in each room.
   Whenever a feed glitches, the patient in it may creep one step closer to the camera. Spot who moved and flash that camera
   to drive them back. Flashing an empty threat is a false alarm (3 and the ward wakes up). If anyone reaches the camera and
   moves again, they're out. The night speeds up as it goes. Survive until 6 AM, then take one patient file. */
(function () {
  const G = window.InkGen, { stage, el, svgUrl, done, rnd, toast } = WL;
  const seed = rnd() % 1000000;
  const FEEDS = 4, ALARMS = 3, RECHARGES = [800, 1450, 1700]; // the flash recharges slower in later shifts, so you have to pick who to flash
  const RECHARGE_NOW = () => RECHARGES[shift] || 800;
  // three shifts, like GRIMKIN's tiers but gentler. Clearing Shift 2 opens the application; clearing Shift 3 is GTD.
  //   night: length (ms) · gap: time between glitches at midnight / how much shorter by 6 AM · move: chance a glitch hides a step · two: chance two feeds drop at once
  const SHIFTS = [
    { name: 'Shift 1 · Easy', night: 50000, gap: [2800, 900], move: [0.4, 0.2], two: [0.03, 0.12] },
    { name: 'Shift 2 · Hard', night: 66000, gap: [2200, 1150], move: [0.52, 0.32], two: [0.2, 0.4] }, // tuned up: it played too close to Shift 1
    { name: 'Shift 3 · Difficult', night: 72000, gap: [2150, 1250], move: [0.55, 0.35], two: [0.2, 0.45] }
  ];
  let shift = 0, picked = false, cleared = false, fun = false;
  const saved = WL.savedGame && WL.savedGame();
  if (saved && typeof saved.shift === 'number') { shift = Math.min(2, saved.shift); picked = !!saved.picked; cleared = !!saved.cleared; }
  const save = () => { if (!fun && WL.saveGame) WL.saveGame({ shift, picked, cleared }); };
  // how big and where each patient sits at each step toward the camera (0 = back of the room, 3 = right at the camera)
  const STEP = [{ s: 0.34, y: 34 }, { s: 0.58, y: 32 }, { s: 0.86, y: 27 }, { s: 1.22, y: 22 }]; // each step closer is a clear jump in size
  const sfx = (n, o) => { if (window.WLMusic) WLMusic.sfx(n, o); };
  let next = 1 + (rnd() % 5000), feeds = [], t0 = 0, last = 0, playing = false, alarms = 0, charge = 0, nextGlitch = 0;

  document.head.appendChild(el('style', null, `
    .nw{position:absolute;inset:0;display:flex;flex-direction:column;background:#050505;color:#d9d4c7;font:14px/1.3 'Courier Prime',ui-monospace,monospace}
    .nw-hud{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid #ffffff14;font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:12px}
    .nw-clock{font-size:18px;color:#fff}.nw-alarm b{color:var(--accent)}
    .nw-charge{display:inline-block;vertical-align:middle;width:70px;height:8px;border:1px solid #d9d4c7;position:relative}.nw-charge i{position:absolute;inset:0;background:#d9d4c7;transform-origin:left}
    .nw-grid{flex:1;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:6px;padding:6px;min-height:0}
    .nw-feed{position:relative;overflow:hidden;background:#0d0f0d;cursor:crosshair;border:1px solid #ffffff12;isolation:isolate;touch-action:manipulation;container:nwf/size}
    .nw-room{position:absolute;inset:0;background:
      linear-gradient(#0000 70%,#ffffff07 70% 71%,#0000 71%),
      linear-gradient(90deg,#0000 30%,#ffffff06 30% 30.6%,#0000 30.6% 69.4%,#ffffff06 69.4% 70%,#0000 70%),
      radial-gradient(ellipse at 50% 30%,#2a2e29,#101210 70%)}
    .nw-room::before{content:'';position:absolute;left:39%;top:10%;width:22%;height:60%;border:2px solid #ffffff10;border-bottom:0;background:#080908}
    .nw-odd{position:absolute;left:50%;top:0;width:62%;aspect-ratio:1;margin-left:-31%;transform-origin:50% 0;
      -webkit-mask:radial-gradient(circle at 50% 45%,#000 38%,#0000 70%);mask:radial-gradient(circle at 50% 45%,#000 38%,#0000 70%)}
    .nw-odd img{width:100%;height:100%;display:block;filter:grayscale(.9) contrast(1.35) brightness(.72)}
    .nw-scan{position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(#0000 0 2px,#00000038 2px 3px);mix-blend-mode:multiply}
    .nw-tint{position:absolute;inset:0;pointer-events:none;background:#3cff7a;mix-blend-mode:color;opacity:.18}
    .nw-label{position:absolute;left:6px;top:6px;font-size:11px;letter-spacing:.08em;color:#e9e4d8;text-shadow:0 0 4px #000;pointer-events:none}
    .nw-label::before{content:'';display:inline-block;width:7px;height:7px;border-radius:50%;background:#e5372b;margin-right:5px;animation:rec 1.2s steps(2) infinite}
    @keyframes rec{50%{opacity:0}}
    .nw-door{position:absolute;left:0;right:0;bottom:0;padding:4px;text-align:center;font-weight:700;font-size:11px;letter-spacing:.14em;text-transform:uppercase;background:var(--accent);color:#fff;display:none;animation:rec .5s steps(2) infinite}
    .nw-feed.door .nw-door{display:block}
    .nw-static{position:absolute;inset:0;pointer-events:none;opacity:0;background:
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.95' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E") 0 0/160px,
      #444}
    .nw-feed.glitch .nw-static{opacity:1;animation:stat .12s steps(3) infinite}
    .nw-feed.glitch .nw-odd{visibility:hidden}
    @keyframes stat{to{background-position:57px 93px,0 0}}
    .nw-feed.blip{animation:blip .25s steps(3)}
    @keyframes blip{33%{transform:translateX(-3px);filter:hue-rotate(90deg)}66%{transform:translateX(2px)}}
    .nw-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
    .nw-feed.flashed .nw-flash{animation:fl .35s ease-out}
    @keyframes fl{from{opacity:.95}to{opacity:0}}
    .nw-stamp{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-12deg);padding:4px 10px;border:3px solid var(--accent);color:var(--accent);font-weight:700;letter-spacing:.12em;text-transform:uppercase;font-size:clamp(12px,2.6vw,18px);opacity:0;pointer-events:none;background:#000a}
    .nw-feed.stamped .nw-stamp{animation:stp .9s ease-out}
    @keyframes stp{0%{opacity:0;transform:translate(-50%,-50%) rotate(-12deg) scale(1.6)}15%{opacity:1;transform:translate(-50%,-50%) rotate(-12deg) scale(1)}80%{opacity:1}100%{opacity:0}}
    .nw-end .big{margin:0;line-height:1.1;text-wrap:balance}.nw-kick{display:block;font-size:.5em;letter-spacing:.22em;text-transform:uppercase;opacity:.65;margin-bottom:6px}
    .nw-end .muted{text-wrap:pretty}
    @media(max-width:560px){.nw-end .big{font-size:28px}.nw-diff{display:block;font-size:.62em;margin-top:4px;opacity:.85}.nw-dot{display:none;font-style:normal}.nw-end .nw-prize-card b{display:table;margin:0 auto 8px}.nw-end .muted{font-size:13px;line-height:1.5}}
    .nw-end{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;background:#000e;text-align:center;overflow:auto}
    .nw-files{display:grid;grid-template-columns:repeat(4,minmax(0,150px));gap:10px}
    .nw-file{background:#e9e4d8;color:#1b1a17;padding:8px 8px 10px;border-radius:2px;text-align:left;cursor:pointer;border:0;font:12px/1.3 'Courier Prime',ui-monospace,monospace;position:relative;box-shadow:0 6px 16px #000a;transition:transform .15s}
    .nw-file:hover{transform:translateY(-4px) rotate(-1deg)}
    .nw-file img{width:100%;aspect-ratio:1;display:block;margin-bottom:6px;filter:grayscale(.3) contrast(1.1);border:1px solid #1b1a1733}
    .nw-file b{display:block;font-size:13px}
    .nw-file em{display:block;margin-top:8px;padding:6px;background:#1b1a17;color:#e9e4d8;font:700 11px/1 'Courier Prime',ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;text-align:center}
    .nw-file:hover em{background:#c1121f}
    .nw-file s{position:absolute;right:6px;top:10px;text-decoration:none;border:2px solid #c1121f;color:#c1121f;font-weight:700;font-size:10px;padding:2px 4px;transform:rotate(8deg);letter-spacing:.1em;text-transform:uppercase;background:#e9e4d8cc}
    @media(max-width:560px){.nw-files{grid-template-columns:repeat(2,minmax(0,150px))}.nw-hud{font-size:10px}.nw-clock{font-size:15px}.nw-charge{width:44px}}
    /* tall cameras (phones): the room is a square as tall as the feed, centred with its sides trimmed, so the patient and
       doorway fill the feed top to bottom instead of sitting small at the top. Wide cameras (computers) are unchanged. */
    @container nwf (max-aspect-ratio:1/1){.nw-room{left:50%;right:auto;width:100cqh;margin-left:-50cqh}.nw-odd{width:62cqh;margin-left:-31cqh}}
    /* phones held upright: the four cameras stack in one column, so each feed is wide like on a computer. A feed wider than
       the room (4:3) draws the room at the feed's full height, centred, with its edge colour carried out to the sides. */
    @media (max-width:560px) and (orientation:portrait){.nw-grid{grid-template-columns:1fr;grid-template-rows:repeat(4,minmax(0,1fr));gap:5px;padding:5px}}
    .nw-feed{background:#101210}
    @container nwf (min-aspect-ratio:4/3){.nw-room{left:50%;right:auto;width:133cqh;margin-left:-66.5cqh}.nw-odd{width:82cqh;margin-left:-41cqh}}`));

  // the game info folds away under a "Game info" bar; tap to open it
  (function () {
    const hint = document.getElementById('play-hint'); if (!hint || hint.closest('.gi')) return;
    const d = el('details', 'gi'); d.innerHTML = '<summary><span>Game info</span><i aria-hidden="true"></i></summary>';
    hint.before(d); d.appendChild(hint);
  })();
  stage.style.height = 'min(78vh,620px)';
  const scene = el('div', 'nw');
  scene.innerHTML = '<div class="nw-hud"><span class="nw-shift"></span><span class="nw-clock">12:00 AM</span><span>Flash <span class="nw-charge"><i></i></span></span><span class="nw-alarm">False alarms <b>0</b> / ' + ALARMS + '</span></div><div class="nw-grid"></div>';
  stage.appendChild(scene);
  const shiftEl = scene.querySelector('.nw-shift');
  const prizeEl = el('b', 'nw-prize'); shiftEl.after(prizeEl);
  // ---- full screen while a shift runs (like Grimkins): the four feeds fill the screen, with a slim bar underneath
  // holding Pause. Esc pauses too, and leaving the tab pauses on its own. Pausing covers the feeds, so it can't be used
  // to study who moved.
  const bar = el('div', 'nw-bar', '<button type="button" class="nw-pause">❚❚ Pause</button><span>Tap a camera to flash it</span>');
  document.head.appendChild(el('style', null, `
    .nw-bar{display:none}
    html.nw-full,html.nw-full body{overflow:hidden!important;overscroll-behavior:none;height:100%}
    html.nw-full .panel,html.nw-full main,html.nw-full section{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;filter:none!important;transform:none!important;contain:none!important}
    html.nw-full #stage{position:fixed!important;left:0;right:0;top:0;bottom:calc(52px + env(safe-area-inset-bottom));height:auto!important;min-height:0;margin:0;z-index:1000;border-radius:0;border:0;box-shadow:none}
    html.nw-full .nw-hud{padding-top:max(10px,env(safe-area-inset-top))}
    html.nw-full .nw-bar{display:flex;align-items:center;justify-content:center;gap:14px;position:fixed;left:0;right:0;bottom:0;z-index:1001;box-sizing:border-box;
      height:calc(52px + env(safe-area-inset-bottom));padding:0 12px env(safe-area-inset-bottom);background:#050505;border-top:1px solid #c1121f66;
      font:700 11px/1 'Courier Prime',ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:#8f897c}
    html.nw-full .toast{bottom:auto;top:calc(max(10px,env(safe-area-inset-top)) + 40px);z-index:1100}
    .nw-pause{background:#e9e4d8;color:#0b0b0a;border:0;padding:9px 14px;font:700 12px/1 'Courier Prime',ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;cursor:pointer;box-shadow:3px 3px 0 #c1121f}
    .nw.paused .nw-grid{filter:blur(14px) brightness(.4)}
    .nw-prize{color:var(--accent);border:1px solid currentColor;padding:1px 5px;font-size:.85em;letter-spacing:.08em;white-space:nowrap}.nw-prize:empty{display:none}
    /* centred, but scrolls from the top when taller than the stage (justify-content:center would cut the top off) */
    .nw-end{justify-content:flex-start!important}.nw-end>:first-child{margin-top:auto}.nw-end>:last-child{margin-bottom:auto}
    @media(max-width:560px){.nw-end{gap:8px!important;padding:12px!important}.nw-shifts li{padding:4px 7px;font-size:10px}.nw-shifts{gap:5px}.nw-end .nw-prize-card{margin:0 auto 4px}}
    .nw-shifts{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:4px 0 0;padding:0;list-style:none}
    .nw-shifts li{border:1px dashed #e9e4d855;padding:5px 9px;font:700 11px/1 'Courier Prime',monospace;letter-spacing:.1em;text-transform:uppercase;color:#b5ae9f}
    .nw-shifts li.on{border:1px solid var(--bone);color:var(--bone)}.nw-shifts li.ok{text-decoration:line-through;opacity:.55}
    .nw-tag{background:var(--accent);color:#fff;padding:1px 5px;margin-left:4px;letter-spacing:.08em}
    .nw-prize-card{margin:2px auto 10px;max-width:34em;font-size:13px}.nw-prize-card b{display:inline-block;background:var(--accent);color:#fff;padding:2px 8px;margin-right:6px;letter-spacing:.1em;text-transform:uppercase}`));
  stage.after(bar);
  let savedY = 0, pausedAt = 0;
  function enterFull() {
    if (document.documentElement.classList.contains('nw-full')) return;
    savedY = scrollY; document.documentElement.classList.add('nw-full');
  }
  function exitFull() {
    if (!document.documentElement.classList.contains('nw-full')) return;
    document.documentElement.classList.remove('nw-full');
    const top = document.querySelector('.top');
    window.scrollTo({ top: stage.getBoundingClientRect().top + scrollY - (top ? top.offsetHeight : 0) - 8 || savedY, behavior: 'instant' });
  }
  function pause() {
    if (!playing) { exitFull(); return; }
    playing = false; pausedAt = performance.now(); scene.classList.add('paused'); exitFull();
    const b = end('<p class="big">Paused</p><p class="muted"></p><button class="btn primary" type="button">Back to the monitors</button>');
    b.querySelector('.muted').textContent = SHIFTS[shift].name + (prizeEl.textContent ? ' · playing for ' + prizeEl.textContent : '') + ' · ' + clock.textContent + ' · false alarms ' + alarms + ' / ' + ALARMS + '.';
    b.querySelector('button').onclick = () => resume(b);
  }
  function resume(b) {
    // the night carries on exactly where it stopped: every timer moves on by the paused time
    const d = performance.now() - pausedAt;
    t0 += d; nextGlitch += d; feeds.forEach((f) => { if (f.glitchEnd) f.glitchEnd += d; if (f.moveAt) f.moveAt += d; });
    b.remove(); scene.classList.remove('paused'); enterFull(); last = 0; playing = true;
  }
  bar.querySelector('.nw-pause').onclick = pause;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && playing) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
  const grid = scene.querySelector('.nw-grid'), clock = scene.querySelector('.nw-clock'), alarmEl = scene.querySelector('.nw-alarm b'), chargeEl = scene.querySelector('.nw-charge i');

  function place(f) {
    const st = STEP[f.step];
    f.odd.style.transform = `translate(${f.dx}%, ${st.y}%) scale(${st.s})`;
    f.el.classList.toggle('door', f.step === 3);
  }

  function makeFeeds() {
    grid.innerHTML = ''; feeds = [];
    for (let i = 0; i < FEEDS; i++) {
      const index = next++, p = G.generatePiece(index, seed, 'any', { animate: true });
      const f = el('div', 'nw-feed');
      f.innerHTML = '<div class="nw-room"></div><div class="nw-odd"><img alt=""></div><div class="nw-tint"></div><div class="nw-scan"></div><div class="nw-static"></div><div class="nw-flash"></div><span class="nw-label"></span><span class="nw-stamp">Contained</span><span class="nw-door">Too close</span>';
      f.querySelector('img').src = svgUrl(p.svg);
      f.querySelector('.nw-label').textContent = 'CAM 0' + (i + 1) + ' · ROOM ' + (130 + i);
      grid.appendChild(f);
      const feed = { el: f, odd: f.querySelector('.nw-odd'), index, p, step: 0, dx: (Math.random() - 0.5) * 40, glitchEnd: 0, moveAt: 0, pending: 0 };
      f.addEventListener('pointerdown', (e) => { e.preventDefault(); flash(feed); });
      feeds.push(feed); place(feed);
    }
  }

  function flash(f) {
    if (!playing) return;
    if (charge > 0) { toast('Flash is recharging.'); return; }
    charge = RECHARGE_NOW();
    sfx('flashpop', { vol: 0.2 });
    f.el.classList.remove('flashed'); void f.el.offsetWidth; f.el.classList.add('flashed');
    if (f.step > 0) {
      f.step = 0; f.dx = (Math.random() - 0.5) * 40;
      f.el.classList.add('glitch'); f.glitchEnd = performance.now() + 300; f.moveAt = 0; f.pending = 0; place(f); // they're thrown back under the static
      f.el.classList.remove('stamped'); void f.el.offsetWidth; f.el.classList.add('stamped'); sfx('hiss', { vol: 0.18 });
    } else {
      alarms++; alarmEl.textContent = alarms; sfx('buzz', { vol: 0.12 });
      f.el.classList.remove('blip'); void f.el.offsetWidth; f.el.classList.add('blip');
      if (alarms >= ALARMS) return lose('False alarm number ' + ALARMS + '. You woke the whole ward.');
      toast('False alarm. Nobody moved in that room.');
    }
  }

  // the static hides the move: afterwards you only see that the patient is bigger, closer, somewhere else in the room
  function glitch(f, now, level) {
    const len = 380 + Math.random() * 260;
    f.el.classList.add('glitch'); f.glitchEnd = now + len; sfx('static', { vol: 0.12 });
    const S = SHIFTS[shift];
    f.pending = Math.random() < (S.move[0] + S.move[1] * level) * (1 + 0.05 * level) ? 1 : 0; // up to 5% likelier near 6 AM
    f.moveAt = now + len / 2;
  }

  function frame(t) {
    const dt = Math.min(48, t - (last || t)); last = t;
    if (playing) {
      const S = SHIFTS[shift], NIGHT = S.night, into = t - t0, level = Math.min(1, into / NIGHT);
      const hour = Math.floor(level * 6);
      clock.textContent = (hour === 0 ? 12 : hour) + ':' + String(Math.floor((level * 360) % 60)).padStart(2, '0') + ' AM';
      charge = Math.max(0, charge - dt); chargeEl.style.transform = `scaleX(${1 - charge / RECHARGE_NOW()})`;
      if (into >= NIGHT) win();
      else {
        if (t >= nextGlitch) {
          // glitches come faster as the night goes on, and later two feeds can drop at once
          const free = feeds.filter((f) => !f.glitchEnd);
          const n = Math.random() < S.two[0] + S.two[1] * level ? 2 : 1;
          free.sort(() => Math.random() - 0.5).slice(0, n).forEach((f) => glitch(f, t, level));
          nextGlitch = t + (S.gap[0] - S.gap[1] * level) * (1 - 0.05 * level) * (0.7 + Math.random() * 0.6); // and up to 5% more often
        }
        for (const f of feeds) {
          if (f.moveAt && t >= f.moveAt) {
            f.moveAt = 0;
            // only a real move changes the picture: after the static the patient is bigger. A glitch with no move leaves them exactly as they were.
            if (f.pending) {
              if (f.step === 3) { lose('A patient got right up to the camera at ' + clock.textContent + '.'); break; }
              f.step++;
              f.dx = (Math.random() - 0.5) * (f.step === 3 ? 16 : 46);
              place(f);
            }
          }
          if (f.glitchEnd && t >= f.glitchEnd) { f.glitchEnd = 0; f.el.classList.remove('glitch'); }
        }
      }
    }
    requestAnimationFrame(frame);
  }

  function end(html) { scene.querySelectorAll('.nw-end').forEach((n) => n.remove()); const b = el('div', 'nw-end', html); scene.appendChild(b); return b; }

  function lose(why) {
    playing = false; exitFull(); sfx('giggle', { vol: 0.16 }); sfx('powerdown', { vol: 0.16 });
    feeds.forEach((f) => { f.el.classList.remove('glitch'); f.glitchEnd = 0; f.moveAt = 0; });
    const b = end('<p class="big">Shift over</p><p class="muted"></p><button class="btn primary" type="button"></button>');
    b.querySelector('.muted').textContent = why + ' Watch for the patient who got bigger after the static.';
    b.querySelector('button').textContent = 'Retry ' + SHIFTS[shift].name.split(' · ')[0];
    b.querySelector('button').onclick = start;
  }

  // the patient files from tonight's rooms; tapping one picks (or swaps) your character
  function files(b, after) {
    const wrap = b.querySelector('.nw-files');
    feeds.forEach((f, i) => {
      const btn = el('button', 'nw-file'); btn.type = 'button';
      btn.innerHTML = '<img alt=""><s>Contained</s><b></b><span></span><em>Take this file →</em>';
      btn.querySelector('img').src = svgUrl(f.p.svg);
      btn.querySelector('b').textContent = G.characterName(f.index, seed);
      btn.querySelector('span').textContent = 'Patient #' + String(f.index).padStart(4, '0') + ' · Room ' + (130 + i);
      btn.onclick = () => {
        const still = G.generatePiece(f.index, seed, 'any', { animate: false });
        after({ name: G.characterName(f.index, seed), id: seed + ':' + f.index, svg: f.p.svg, svgStatic: still.svg, traits: f.p.traits, rarity: f.p.rarity });
      };
      wrap.appendChild(btn);
    });
  }
  const goApply = () => { const t = document.getElementById('tasks') || document.getElementById('apply'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  function win() {
    exitFull();
    playing = false; sfx('monitor', { vol: 0.14 }); sfx('charge', { vol: 0.12 });
    const was = shift;
    if (was === 0) {
      shift = 1; save();
      const b = end('<p class="big">6:00 AM. Shift 1 done.</p><p class="muted">Nice work. The next night is busier: feeds drop faster and sometimes two at once.</p><button class="btn primary" type="button">Start Shift 2</button>');
      b.querySelector('button').onclick = start;
      return;
    }
    if (was === 1) {
      shift = 2; save();
      if (picked || fun) {
        const b = end('<p class="big">6:00 AM. Shift 2 done.</p><p class="muted">' + (fun ? 'Just for fun, so your application is untouched.' : 'Your application is already open.') + ' Clear Shift 3 for a guaranteed spot.</p><button class="btn primary" type="button">Start Shift 3</button>');
        b.querySelector('button').onclick = start;
        return;
      }
      const b = end('<p class="big">6:00 AM. Shift 2 done.</p><p class="muted">Your application is open: FCFS spot, with a 70% chance to mint at GTD. Tap one file to take it home.</p><div class="nw-files"></div>');
      files(b, (p) => {
        picked = true; save();
        if (WL.progress) WL.progress('Shift 2 cleared · FCFS spot · 70% chance to mint at GTD');
        done(p, { keepPlaying: true });
        const c = end('<p class="big">File taken. Application open.</p><p class="muted">Keep going: clear Shift 3 for a guaranteed spot (GTD). Or apply now and come back for it any time.</p><div class="row" style="justify-content:center;gap:10px;flex-wrap:wrap"><button class="btn primary nw-go" type="button">Start Shift 3</button><button class="btn ghost nw-apply" type="button">Go to my application</button></div>');
        c.querySelector('.nw-go').onclick = start;
        c.querySelector('.nw-apply').onclick = goApply;
      });
      return;
    }
    // Shift 3 cleared
    if (!fun) { cleared = true; save(); if (WL.progress) WL.progress('All 3 shifts cleared · GTD'); }
    const b = end('<p class="big">6:00 AM. All three shifts done.</p><p class="muted">' + (fun ? 'Your application is safe. Keep your patient file, or tap one of these to swap it.' : 'Guaranteed spot (GTD) earned. Keep your patient file, or tap one of these to swap it.') + '</p><div class="nw-files"></div><button class="btn ghost nw-keep" type="button">Keep my file</button>');
    files(b, (p) => { fun = false; done(p); WL.toast('Patient file swapped'); });
    b.querySelector('.nw-keep').onclick = () => { fun = false; const cur = WL.current(); if (cur) done(cur, { restored: true }); else b.remove(); };
  }

  function start() {
    makeFeeds(); alarms = 0; alarmEl.textContent = '0'; charge = 0; clock.textContent = '12:00 AM';
    const S = SHIFTS[shift]; shiftEl.textContent = S.name;
    const prize = fun ? ['Just for fun', 'No spot at stake: your application is untouched.'] : [
      ['No spot yet', 'Clear this shift to unlock Shift 2.'],
      ['FCFS spot', 'Clear this shift to open your application: first come, first served, with a 70% chance to mint at GTD.'],
      ['GTD spot', 'Clear this shift for a guaranteed spot (GTD).']][shift];
    prizeEl.textContent = fun ? '' : prize[0];
    const tips = ['A quiet night to learn the ward.', 'Busier: feeds drop faster, sometimes two at once.', 'The worst night: patients move more often and the static never lets up.'];
    const b = end('<p class="big"></p><p class="muted">Four cameras, one patient per room. When a feed glitches, the patient in it may creep closer to the camera.<br>Patients only move in the static: if someone looks bigger afterwards, tap that camera to flash them back. Tapping a room where nobody moved is a false alarm (' + ALARMS + ' and the shift is over).<br>If someone right at the camera moves again, they\'re out. Hold until 6 AM.</p><p class="muted nw-tip"></p><button class="btn primary" type="button">Clock in</button>');
    const [sn, sd] = S.name.split(' · '); // 'Shift 3', 'Difficult'
    b.querySelector('.big').innerHTML = '<span class="nw-kick">Night watch</span>' + sn + ' <span class="nw-diff"><i class="nw-dot">· </i>' + sd + '</span>';
    b.querySelector('.nw-tip').textContent = tips[shift];
    const sp = el('p', 'nw-prize-card', '<b></b> <span></span>'); sp.firstChild.textContent = prize[0]; sp.lastChild.textContent = prize[1];
    // the three shifts with what each is worth, like the Grimkins tier list
    const list = el('ul', 'nw-shifts', SHIFTS.map((X, j) => '<li class="' + (j < shift && !fun ? 'ok' : j === shift ? 'on' : '') + '">' + X.name + (j ? ' <b class="nw-tag">' + (j === 1 ? 'FCFS' : 'GTD') + '</b>' : '') + '</li>').join(''));
    b.querySelector('.big').after(list); list.after(sp);
    b.querySelector('button').onclick = () => { b.remove(); scene.classList.remove('paused'); enterFull(); playing = true; t0 = performance.now(); last = 0; nextGlitch = t0 + 1500; };
  }
  WL.onReplay = () => { fun = true; shift = 0; start(); };
  // after passing: replay for fun from Shift 1. The passed game, chosen file and application all stay.
  WL.playForFun = () => { fun = true; shift = 0; start(); };
  // back after a reload with the application open but Shift 3 still to clear: reopen the game there

  // the "Shift complete" card: while a shift is still to clear it offers to resume at that shift
  // GTD is earned only by clearing Shift 3; the result line kept with the application is the backup if the game save was lost
  const gtd = () => cleared || /All 3 shifts cleared/.test((WL.huntText && WL.huntText()) || '');
  WL.resumeInfo = () => gtd() ? null : { title: 'Shift 2 cleared', text: 'Your application is open. Shift 3 is still waiting: clear it for a guaranteed spot (GTD).', btn: 'Continue to Shift 3' };
  WL.resume = () => { fun = false; picked = true; shift = Math.max(shift, 2); start(); };
  // applied but no GTD yet: whenever the done card would show (a reload, progress synced from another device), go straight back to Shift 3
  WL.autoResume = true;
  if (WL.refreshLock) WL.refreshLock();
  requestAnimationFrame(() => { start(); requestAnimationFrame(frame); });
})();
