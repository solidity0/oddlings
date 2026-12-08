/* Oddlings: staring contest. Hold to stare for 5 seconds while the oddling tries to make you look away. */
(function () {
  const G = window.InkGen, { stage, el, svgUrl, done, rnd } = WL;
  const seed = rnd() % 1000000;
  let index = 1 + (rnd() % 5000), p = null, held = false, prog = 0, last = 0, raf = 0, won = false, tease = 0;
  const NEED = 5000;
  const TAUNTS = ['…', 'blink.', 'you blinked?', 'look behind you', 'BOO', 'your eyes are watering', 'just one blink', '👁 👁'];

  document.head.appendChild(el('style', null, `
    .od{display:grid;gap:14px;padding:clamp(14px,3vw,24px);justify-items:center}
    .od-face{width:min(70vw,320px);aspect-ratio:1;border-radius:20px;overflow:hidden;border:2px solid #ffffff22;transition:transform .12s ease-out;background:#000;position:relative}
    .od-face img{width:100%;height:100%;display:block;pointer-events:none}
    .od-face.staring{border-color:var(--accent);box-shadow:0 0 50px -8px var(--accent)}
    .od-taunt{position:absolute;left:50%;top:10px;transform:translateX(-50%);background:#000c;color:#fff;padding:6px 12px;border-radius:999px;font:700 13px/1.2 ui-monospace,Menlo,monospace;white-space:nowrap;opacity:0;transition:opacity .2s}
    .od-taunt.on{opacity:1}
    .od .meter{width:min(80vw,360px)}
    .od-hold{min-width:220px;min-height:58px;font-size:17px;touch-action:none;-webkit-touch-callout:none}
    .od-hold.on{background:var(--accent-2);border-color:var(--accent-2);color:#111}
    .od-blink{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .08s}
    .od-blink.on{opacity:1}`));

  const box = el('div', 'od');
  box.innerHTML = '<p class="big">Don\'t look away</p><div class="od-face"><img alt="Oddling"><span class="od-taunt"></span><span class="od-blink"></span></div>' +
    '<div class="meter"><i></i></div><button class="btn primary od-hold" type="button">Hold to stare</button>' +
    '<button class="btn ghost od-next" type="button">Meet another oddling</button>';
  stage.appendChild(box);
  const face = box.querySelector('.od-face'), img = face.querySelector('img'), bar = box.querySelector('.meter i'),
    btn = box.querySelector('.od-hold'), taunt = box.querySelector('.od-taunt'), blink = box.querySelector('.od-blink');

  function load() {
    p = G.generatePiece(index, seed, 'any', { animate: true });
    img.src = svgUrl(p.svg); prog = 0; won = false; render();
  }
  function render() { bar.style.width = Math.min(100, (prog / NEED) * 100) + '%'; }

  // the face leans toward your pointer, as if it's watching you back
  stage.addEventListener('pointermove', (e) => {
    const r = face.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / r.width, dy = (e.clientY - (r.top + r.height / 2)) / r.height;
    if (!held) face.style.transform = `perspective(600px) rotateY(${dx * 14}deg) rotateX(${-dy * 14}deg)`;
  });

  function frame(t) {
    const dt = Math.min(64, t - (last || t)); last = t;
    if (held) {
      prog += dt;
      // distractions get bolder as you get closer
      const k = prog / NEED;
      face.style.transform = `translate(${(Math.random() - 0.5) * 10 * k}px,${(Math.random() - 0.5) * 10 * k}px) rotate(${(Math.random() - 0.5) * 6 * k}deg) scale(${1 + 0.06 * k})`;
      if (t > tease) { taunt.textContent = TAUNTS[Math.floor(Math.random() * TAUNTS.length)]; taunt.classList.add('on'); tease = t + 700 + Math.random() * 600; setTimeout(() => taunt.classList.remove('on'), 550); }
      if (Math.random() < 0.004 + 0.01 * k) { blink.classList.add('on'); setTimeout(() => blink.classList.remove('on'), 90); }
      if (prog >= NEED) return win();
    } else if (prog > 0) prog = Math.max(0, prog - dt * 2.5);
    render();
    raf = requestAnimationFrame(frame);
  }

  function press(e) {
    if (won) return; e.preventDefault();
    held = true; btn.classList.add('on'); btn.textContent = 'Staring…'; face.classList.add('staring');
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
  }
  function release() {
    if (!held || won) return;
    held = false; btn.classList.remove('on'); btn.textContent = 'Hold to stare'; face.classList.remove('staring'); face.style.transform = '';
    if (prog > 300) WL.toast('You looked away! Hold the button the whole time.');
  }
  btn.addEventListener('pointerdown', press);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => btn.addEventListener(ev, release));
  btn.addEventListener('contextmenu', (e) => e.preventDefault());

  function win() {
    won = true; held = false; cancelAnimationFrame(raf);
    btn.classList.remove('on'); btn.textContent = 'You won'; btn.disabled = true; face.style.transform = ''; render();
    WL.toast('It blinked first. This oddling is yours.');
    const still = G.generatePiece(index, seed, 'any', { animate: false });
    setTimeout(() => done({ name: G.characterName(index, seed), id: seed + ':' + index, svg: p.svg, svgStatic: still.svg, traits: p.traits }), 600);
  }

  box.querySelector('.od-next').onclick = () => { if (held) return; index++; btn.disabled = false; btn.textContent = 'Hold to stare'; cancelAnimationFrame(raf); load(); last = 0; raf = requestAnimationFrame(frame); };
  WL.onReplay = () => box.querySelector('.od-next').click();
  load(); raf = requestAnimationFrame(frame);
})();
