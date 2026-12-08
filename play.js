/* Oddlings: staring contest. Lock eyes with the oddling: keep your pointer (or finger) on its face
   while it wanders around, speeds up, darts, and blinks out to a new spot. Losing eye contact drains
   the stare meter fast. Fill it before the clock runs out. */
(function () {
  const G = window.InkGen, { stage, el, svgUrl, done, rnd, toast } = WL;
  const seed = rnd() % 1000000;
  const NEED = 7500, LIMIT = 30000;
  let index = 1 + (rnd() % 5000), p = null, raf = 0, last = 0, prog = 0, startT = 0, playing = false, won = false;
  let ptr = null, down = false, pos = { x: 0, y: 0 }, way = { x: 0, y: 0 }, nextJump = 0, nextDart = 0, dartUntil = 0, tease = 0;
  const TAUNTS = ['blink.', 'look away', 'behind you!', 'BOO', 'just one blink', 'your eyes are watering', 'catch me'];

  document.head.appendChild(el('style', null, `
    .od{display:grid;gap:12px;padding:clamp(12px,3vw,20px)}
    .od-hud{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
    .od-arena{position:relative;height:min(58vh,440px);border-radius:16px;overflow:hidden;touch-action:none;cursor:crosshair;background:radial-gradient(circle at 50% 50%,#ffffff10,#0000 70%)}
    .od-face{position:absolute;left:0;top:0;width:clamp(96px,22vw,150px);aspect-ratio:1;border-radius:50%;overflow:hidden;pointer-events:none;will-change:transform;transition:box-shadow .15s,opacity .12s}
    .od-face img{width:100%;height:100%;display:block}
    .od-face.locked{box-shadow:0 0 0 4px var(--accent),0 0 40px var(--accent)}
    .od-face.gone{opacity:0}
    .od-taunt{position:absolute;transform:translate(-50%,-140%);background:#000c;color:#fff;padding:5px 10px;border-radius:999px;font:700 12px/1.2 ui-monospace,Menlo,monospace;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .2s;z-index:3}
    .od-taunt.on{opacity:1}
    .od-cover{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;padding:16px;background:#0008;z-index:5;cursor:auto}
    .od .clock{font:700 14px/1 ui-monospace,Menlo,monospace}`));

  const box = el('div', 'od');
  box.innerHTML = '<div class="od-hud"><p class="big od-msg">Lock eyes</p><span class="clock"></span></div><div class="meter"><i></i></div>' +
    '<div class="od-arena"><div class="od-face"><img alt="Oddling"></div><span class="od-taunt"></span></div>' +
    '<button class="btn ghost od-next" type="button">Meet another oddling</button>';
  stage.appendChild(box);
  const arena = box.querySelector('.od-arena'), face = box.querySelector('.od-face'), img = face.querySelector('img'), bar = box.querySelector('.meter i'),
    msg = box.querySelector('.od-msg'), clock = box.querySelector('.clock'), taunt = box.querySelector('.od-taunt');

  const size = () => face.offsetWidth || 130;
  const rndPt = () => ({ x: Math.random() * (arena.clientWidth - size()), y: Math.random() * (arena.clientHeight - size()) });

  function cover(html, onClick) {
    arena.querySelectorAll('.od-cover').forEach((c) => c.remove());
    const c = el('div', 'od-cover', html); arena.appendChild(c);
    const b = c.querySelector('button'); if (b) b.onclick = onClick;
  }

  function load() {
    p = G.generatePiece(index, seed, 'any', { animate: true });
    img.src = svgUrl(p.svg);
    playing = won = false; prog = 0; render();
    pos = { x: (arena.clientWidth - size()) / 2, y: (arena.clientHeight - size()) / 2 }; place();
    clock.textContent = (LIMIT / 1000) + 's';
    cover('<p class="big">Staring contest</p><p class="muted">Keep your pointer on its face. Don\'t let it shake you off.<br>On a phone, keep your finger on it.</p><button class="btn primary" type="button">Start</button>', begin);
  }

  function begin() {
    arena.querySelectorAll('.od-cover').forEach((c) => c.remove());
    playing = true; startT = performance.now(); way = rndPt(); nextJump = startT + 3500; nextDart = startT + 1800; last = 0;
  }

  function place() { face.style.transform = `translate(${pos.x}px,${pos.y}px)`; }
  function render() { bar.style.width = Math.min(100, (prog / NEED) * 100) + '%'; }

  arena.addEventListener('pointermove', (e) => { const r = arena.getBoundingClientRect(); if (e.pointerType === 'mouse' || down) ptr = { x: e.clientX - r.left, y: e.clientY - r.top }; });
  arena.addEventListener('pointerdown', (e) => { down = true; const r = arena.getBoundingClientRect(); ptr = { x: e.clientX - r.left, y: e.clientY - r.top }; try { arena.setPointerCapture(e.pointerId); } catch (_) {} });
  ['pointerup', 'pointercancel'].forEach((ev) => arena.addEventListener(ev, (e) => { down = false; if (e.pointerType !== 'mouse') ptr = null; }));
  arena.addEventListener('pointerleave', () => { ptr = null; });

  function frame(t) {
    const dt = Math.min(48, t - (last || t)); last = t;
    if (playing) {
      const k = prog / NEED, s = size();
      // wander toward a waypoint; faster as you get closer to winning, with sudden darts
      let speed = (0.12 + 0.18 * k) * dt;
      if (t > nextDart) { dartUntil = t + 320; nextDart = t + 1500 + Math.random() * 1500; way = rndPt(); }
      if (t < dartUntil) speed *= 3.2;
      const dx = way.x - pos.x, dy = way.y - pos.y, d = Math.hypot(dx, dy);
      if (d < 8) way = rndPt(); else { pos.x += (dx / d) * Math.min(speed, d); pos.y += (dy / d) * Math.min(speed, d); }
      // after the first stretch it starts blinking out and reappearing somewhere else
      if (k > 0.15 && t > nextJump) {
        nextJump = t + 2200 + Math.random() * 1600;
        face.classList.add('gone');
        setTimeout(() => { pos = rndPt(); way = rndPt(); place(); face.classList.remove('gone'); }, 380);
      }
      place();
      const locked = ptr && !face.classList.contains('gone') && Math.hypot(ptr.x - (pos.x + s / 2), ptr.y - (pos.y + s / 2)) < s * 0.5;
      face.classList.toggle('locked', !!locked);
      prog = locked ? prog + dt : Math.max(0, prog - dt * 1.7);
      msg.textContent = locked ? 'Holding…' : 'Lost it! Find its eyes';
      if (t > tease) {
        taunt.textContent = TAUNTS[Math.floor(Math.random() * TAUNTS.length)];
        taunt.style.left = (pos.x + s / 2) + 'px'; taunt.style.top = pos.y + 'px';
        taunt.classList.add('on'); tease = t + 1400 + Math.random() * 900; setTimeout(() => taunt.classList.remove('on'), 700);
      }
      const leftMs = LIMIT - (t - startT);
      clock.textContent = Math.max(0, Math.ceil(leftMs / 1000)) + 's';
      if (prog >= NEED) win();
      else if (leftMs <= 0) lose();
      render();
    }
    raf = requestAnimationFrame(frame);
  }

  function lose() {
    playing = false; face.classList.remove('locked');
    cover('<p class="big">Time\'s up</p><p class="muted">It shook you off. Stay right on its face, and watch where it blinks to.</p><button class="btn primary" type="button">Try again</button>', () => { prog = 0; begin(); });
  }

  function win() {
    playing = false; won = true; face.classList.remove('locked'); render();
    toast('It blinked first. This oddling is yours.');
    const still = G.generatePiece(index, seed, 'any', { animate: false });
    setTimeout(() => done({ name: G.characterName(index, seed), id: seed + ':' + index, svg: p.svg, svgStatic: still.svg, traits: p.traits }), 500);
  }

  box.querySelector('.od-next').onclick = () => { index++; load(); };
  WL.onReplay = () => { index++; load(); };
  load(); raf = requestAnimationFrame(frame);
})();
