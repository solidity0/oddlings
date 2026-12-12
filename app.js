/* Shared whitelist site logic: config, pass card, image save, application form.
   Each collection's play.js runs its interaction in #stage and calls WL.done(piece). */
(function () {
  'use strict';
  const cfg = window.SITE || {};
  const $ = (s) => document.querySelector(s);
  const applied = 'wl-applied-' + (cfg.slug || 'site');

  // ---------- config applied at runtime, so renaming only needs config.js ----------
  if (cfg.name) {
    document.querySelectorAll('.c-name').forEach((el) => { el.textContent = cfg.name; });
    document.title = cfg.name + ' — Whitelist';
  }
  const social = $('#social');
  [['X', cfg.xUrl], ['Discord', cfg.discordUrl]].forEach(([label, url]) => {
    if (!url) return;
    const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = label; social.appendChild(a);
  });
  if (cfg.question) $('#q-label').textContent = cfg.question;
  if (cfg.open === false) $('.eyebrow').textContent = 'Whitelist closed';

  // ---------- helpers for play.js ----------
  const toast = (msg, ms) => {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms || 2600);
  };
  const urls = [];
  const svgUrl = (svg) => { const u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); urls.push(u); return u; };
  const freeUrls = () => { while (urls.length > 40) URL.revokeObjectURL(urls.shift()); };
  const pretty = (v) => String(v).replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const rnd = () => (crypto.getRandomValues(new Uint32Array(1))[0]);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  let piece = null;

  // ---------- the trait viewer: tap any character on any site to see it big with its traits ----------
  const PICK_NOTE = {
    freqos: 'Heads up: your pick is just for fun and sharing. Every Freqo is minted at random, so the one you get on mint day may look different.',
    glyphs: 'Note: this glyph is only a preview. Every glyph is decoded fresh at mint, so yours isn’t guaranteed to match.',
    oddlings: 'For the record: this patient file is a preview. Patients are assigned at random on mint day, so yours may differ.',
    afterbots: 'Reminder: choosing a bot doesn’t reserve it. Bots roll off the line at random on mint day, so yours could be a different model.',
    'ink-pups': 'Just so you know: your favourite hound isn’t held for you. Hounds are drawn at random at mint, so the one you get may look different.',
    grimkin: 'Fair warning: your chosen Grimkin isn’t guaranteed. Every Grimkin is summoned at random on mint day, so yours may be different.'
  };
  const pickNote = PICK_NOTE[cfg.slug] || 'Your chosen character is a preview. Mints are random, so the one you get on mint day may be different.';
  let tvList = [], tvCur = 0, tvBox = null, tvPick = null;
  // rarity of a trait: the piece's own, else looked up in the site generator's trait table
  function rarityOf(p, k, v) {
    const r = (p.rarity || {})[k]; if (r) return typeof r === 'string' ? r : r.rarity || '';
    const G = WL.gen, list = G && G.TRAITS && G.TRAITS[k];
    if (Array.isArray(list)) { const t = list.find((x) => x && (x.id === v || x.name === v)); if (t && t.rarity) return t.rarity; }
    return '';
  }
  let tvMoreOpen = false;
  function tvBuild() {
    tvBox = el('div', 'tv'); tvBox.hidden = true;
    tvBox.innerHTML = '<div class="tv-card" role="dialog" aria-modal="true"><button class="tv-x" type="button" aria-label="Close">×</button>'
      + '<div class="tv-art" role="img"></div><div class="tv-info"><h3 class="tv-name"></h3><p class="tv-sub"></p>'
      // traits fold into a drop-down, so the picture, name, Choose and Prev/Next fit together while flicking through
      + '<details class="tv-more"><summary class="tv-sum"><span class="tv-sum-t"></span><span class="tv-sum-n"></span></summary><ul class="tv-traits"></ul>'
      + '<p class="tv-legend">How often each trait appears in the collection: <b class="r common">Common</b> · <b class="r uncommon">Uncommon</b> · <b class="r rare">Rare</b> · <b class="r legendary">Legendary</b></p></details>'
      + '<button type="button" class="btn primary tv-pick" hidden>Choose this one</button>'
      + '<div class="tv-nav"><button type="button" class="btn ghost tv-prev">← Prev</button><button type="button" class="btn ghost tv-next">Next →</button></div></div></div>';
    document.body.appendChild(tvBox);
    tvBox.querySelector('.tv-x').onclick = tvClose;
    // each site names its trait drop-down in its own voice
    const label = { freqos: 'Frequency readout', glyphs: 'Signal data', oddlings: 'Patient chart', afterbots: 'Diagnostics', 'ink-pups': 'Kennel record', grimkin: 'Grim details' }[cfg.slug] || 'Traits';
    tvBox.querySelector('.tv-sum-t').textContent = label;
    // once opened it stays open while you flick to the next character
    const more = tvBox.querySelector('.tv-more'); more.addEventListener('toggle', () => { tvMoreOpen = more.open; });
    tvBox.querySelector('.tv-prev').onclick = () => tvShow(tvCur - 1);
    tvBox.querySelector('.tv-next').onclick = () => tvShow(tvCur + 1);
    tvBox.querySelector('.tv-pick').onclick = () => { const p = tvList[tvCur]; tvClose(); if (tvPick) tvPick(p); };
    tvBox.addEventListener('click', (e) => { if (e.target === tvBox) tvClose(); });
    document.addEventListener('keydown', (e) => {
      if (tvBox.hidden) return;
      if (e.key === 'Escape') tvClose(); else if (e.key === 'ArrowLeft') tvShow(tvCur - 1); else if (e.key === 'ArrowRight') tvShow(tvCur + 1);
    });
  }
  function tvShow(i) {
    tvCur = (i + tvList.length) % tvList.length;
    const p = tvList[tvCur], art = tvBox.querySelector('.tv-art');
    // drawn straight into the page so it animates on phones too
    art.innerHTML = p.svg || '';
    const sv = art.querySelector('svg'); if (sv) { sv.removeAttribute('width'); sv.removeAttribute('height'); sv.setAttribute('preserveAspectRatio', 'xMidYMid meet'); }
    tvBox.querySelector('.tv-name').textContent = p.name || '';
    tvBox.querySelector('.tv-sub').textContent = p.sub || '';
    const ul = tvBox.querySelector('.tv-traits'); ul.innerHTML = '';
    Object.entries(p.traits || {}).forEach(([k, v]) => {
      if (v == null || v === '' || typeof v === 'object') return;
      const li = el('li', '', '<span class="k"></span><span class="v"></span><span class="r"></span>'), r = String(rarityOf(p, k, v)).toLowerCase();
      li.children[0].textContent = pretty(k.replace(/([a-z])([A-Z])/g, '$1 $2'));
      li.children[1].textContent = pretty(v);
      li.children[2].textContent = r; li.children[2].className = 'r ' + r;
      ul.appendChild(li);
    });
    const n = ul.children.length, more = tvBox.querySelector('.tv-more');
    more.hidden = !n; more.open = tvMoreOpen;
    tvBox.querySelector('.tv-sum-n').textContent = n + ' traits';
    tvBox.querySelector('.tv-nav').hidden = tvList.length < 2;
    tvBox.querySelector('.tv-legend').hidden = !ul.querySelector('.r:not(:empty)');
    tvBox.querySelector('.tv-pick').hidden = !tvPick;
    tvBox.querySelector('.tv-pick').textContent = piece && piece.id === p.id ? '✓ Your character' : 'Choose this one';
  }
  function viewTraits(list, i, pick) {
    if (!tvBox) tvBuild();
    tvPick = pick || null;
    tvList = list.filter(Boolean); if (!tvList.length) return;
    tvShow(i || 0); tvBox.hidden = false; document.body.classList.add('tv-lock');
    tvBox.querySelector('.tv-x').focus();
  }
  // a fresh set of the site's characters to choose from (each hero script provides WL.pool)
  function changeCharacter() {
    if (typeof WL.pool !== 'function') return;
    const list = WL.pool(12); if (piece) list.unshift(Object.assign({ sub: 'Your character now' }, piece));
    viewTraits(list, piece ? 1 : 0, choosePiece);
  }
  async function choosePiece(p) {
    const keep = { name: p.name, id: p.id || '', svg: p.svg, svgStatic: p.svgStatic || '', traits: p.traits || {}, rarity: p.rarity || null };
    if (GAME) done(keep, { keepPlaying: true, changed: true });
    else { piece = keep; saveProgress({ piece: keep }); }
    toast('Character chosen: ' + p.name);
    const a = standing.application;
    if (a && auth && cfg.sheetEndpoint) {
      try {
        const out = await call({ action: 'piece', session: auth.session, piece: keep.name, pieceId: keep.id, traits: JSON.stringify(keep.traits) });
        if (out.ok && out.application) standing.application = out.application;
      } catch (e) { /* the sheet updates next time */ }
    }
    drawAll();
  }
  function tvClose() { tvBox.hidden = true; document.body.classList.remove('tv-lock'); }
  // make an element open the viewer (keyboard too); get() returns [list, index] at tap time
  function tappable(node, get) {
    node.classList.add('tv-tap'); node.setAttribute('role', 'button'); node.tabIndex = 0;
    if (!node.title) node.title = 'See traits';
    const go = () => { const [l, i] = get(); viewTraits(l, i); };
    node.addEventListener('click', go);
    node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  }

  function done(p, opts) {
    opts = opts || {};
    piece = p;
    // never leave the page scroll-locked by a game's full-screen mode once the piece is picked
    document.documentElement.classList.remove('gk-full'); document.body.style.overflow = '';
    freeUrls();
    $('#pass-img').src = svgUrl(p.svg);
    $('#pass-name').textContent = p.name;
    $('#pass-traits').innerHTML = '';
    const pa = $('.pass-art');
    if (!pa.dataset.tv) { pa.dataset.tv = 1; tappable(pa, () => [[piece], 0]); }
    const fine = $('#pass .fine'); if (fine) fine.textContent = 'Tap the picture to see its traits. ' + pickNote;
    if (!$('#change-char') && $('#save-png')) { const b = el('button', 'btn ghost', 'Change character'); b.id = 'change-char'; b.type = 'button'; b.onclick = changeCharacter; $('#save-png').after(b); }
    $('#pass').hidden = false;
    fitArt();
    if (STEPS) { $('#tasks').hidden = false; drawAll(); } else $('#apply').hidden = false; // the application only appears once the game is passed
    if (!opts.keepPlaying || (opts.changed && WL.locked)) lockGame();
    if (!STEPS) $('#apply').classList.remove('locked');
    $('.pass-art').classList.remove('pop'); void $('.pass-art').offsetWidth; $('.pass-art').classList.add('pop');
    if (!opts.restored) {
      if (!opts.keepPlaying) setTimeout(() => $('#pass').scrollIntoView({ behavior: 'smooth', block: 'start' }), 350);
      saveProgress({ passed: true, piece: { name: p.name, id: p.id || '', svg: p.svg, svgStatic: p.svgStatic && p.svgStatic !== p.svg ? p.svgStatic : '', traits: p.traits || {}, rarity: p.rarity || null } });
    }
  }

  // once the game is passed it can't be played again: the stage is covered by a "done" card
  const LOCK_TEXT = {
    oddlings: ['GTD spot earned', 'You cleared all 3 shifts, so your guaranteed spot is locked in. Nothing more to win here. Your patient file is below.', 'See my patient file'],
    grimkin: ['GTD spot earned', 'You cleared all 3 tiers, so your guaranteed spot is locked in. Nothing more to win here. Your Grimkin is waiting below.', 'See my Grimkin']
  };
  function lockGame() {
    const stage = $('#stage'); if (!stage) return;
    WL.locked = true;
    const t = LOCK_TEXT[cfg.slug] || ['Passed', 'You passed. Your character is below.', 'See my character'];
    const r = $('#replay'); if (r) r.hidden = true;
    document.querySelectorAll('a[href="#play"]').forEach((a) => { a.href = '#pass'; a.textContent = t[2]; });
    heroReplay();
    const put = () => {
      if (stage.querySelector('.stage-done')) return;
      const d = el('div', 'stage-done', '<p class="big"></p><p class="muted"></p><button class="btn primary" type="button"></button>');
      d.children[0].textContent = t[0]; d.children[1].textContent = t[1]; d.children[2].textContent = t[2];
      d.children[2].onclick = () => $('#pass').scrollIntoView({ behavior: 'smooth', block: 'start' });
      d.children[2].classList.add('see-file');
      if (progress.hunt) { const r = el('p', 'muted lock-result'); r.textContent = 'Your result: ' + progress.hunt; d.insertBefore(r, d.children[2]); }
      // a level still to clear (e.g. Shift 3 / Tier 3 for GTD): say so and offer to resume right here
      const more = typeof WL.resumeInfo === 'function' && WL.resumeInfo();
      // games that ask for it skip the card and drop the player straight back into the level still to clear
      if (more && WL.autoResume && typeof WL.resume === 'function') { setTimeout(() => { if (WL.locked) { unseal(); WL.resume(); } }); return; }
      if (more && typeof WL.resume === 'function') {
        d.children[0].textContent = more.title; d.children[1].textContent = more.text;
        d.children[2].className = 'btn ghost';
        const go = el('button', 'btn primary resume-game', more.btn); go.type = 'button';
        go.onclick = () => { unseal(); WL.resume(); $('#play').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
        d.insertBefore(go, d.children[2]);
      }
      stage.appendChild(d);
      addReplay();
    };
    WL.refreshLock = () => { const d = stage.querySelector('.stage-done'); if (d && WL.locked) { d.remove(); put(); } };
    put();
    // games rebuild parts of the stage; keep the card on top whatever they do
    if (!stage._lockObs) { stage._lockObs = new MutationObserver(() => { put(); const d = stage.querySelector('.stage-done'); if (d && d !== stage.lastElementChild) stage.appendChild(d); }); stage._lockObs.observe(stage, { childList: true }); }
  }

  // lift the sealed card so a passed game can be played again (for fun; the application is untouched)
  // replay for fun only once the top level (GTD) is fully cleared AND the character is posted on X;
  // before that a level still to clear gets Continue instead
  const topCleared = () => typeof WL.resumeInfo === 'function' && !WL.resumeInfo();
  const posted = () => !!(progress.charPost && progress.charPost.url);
  const canReplay = () => topCleared();
  const hasApplied = () => !!standing.application || !!localStorage.getItem(applied);
  function heroReplay() {
    const a = document.querySelector('.hero-copy a[href="#pass"]'), had = document.querySelector('.hero-replay');
    if (had && !canReplay()) had.remove();
    if (!a || !WL.playForFun || !canReplay() || a.parentNode.querySelector('.hero-replay')) return;
    const b = el('button', 'btn ghost hero-replay', 'Play again'); b.type = 'button';
    b.onclick = () => { unseal(); WL.playForFun(); $('#play').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    a.after(b);
  }
  function unseal() {
    const stage = $('#stage'); if (!stage) return;
    if (stage._lockObs) { stage._lockObs.disconnect(); stage._lockObs = null; }
    const d = stage.querySelector('.stage-done'); if (d) d.remove();
    WL.locked = false;
  }
  // once passed, games that support it offer a replay just for fun (it changes nothing in the application)
  function addReplay() {
    const stage = $('#stage'), d = stage && stage.querySelector('.stage-done'), had = d && d.querySelector('.replay-fun');
    if (had && !canReplay()) had.remove();
    // GTD earned: a reminder of what's left in the application (post on X, submit the wallet) and a button to finish it
    d && d.querySelectorAll('.replay-note, .finish-app').forEach((n) => n.remove());
    if (d && topCleared()) {
      const left = [];
      if (STEPS && !posted()) left.push('post your character on X');
      if (!hasApplied()) left.push('submit your wallet');
      if (left.length) {
        const n = el('p', 'muted replay-note'); n.textContent = 'Your spot isn’t claimed yet: ' + left.join(' and ') + '.';
        const f = el('button', 'btn primary finish-app', 'Finish my application'); f.type = 'button';
        f.onclick = () => { const t = document.getElementById('tasks') || document.getElementById('apply'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
        const see = d.querySelector('.see-file'); if (see) see.className = 'btn ghost see-file';
        d.insertBefore(n, see || null); d.insertBefore(f, see || null);
      }
    }
    if (!d || !WL.playForFun || !canReplay() || d.querySelector('.replay-fun')) return;
    const b = el('button', 'btn replay-fun', 'Keep playing for fun'); b.type = 'button';
    b.onclick = () => { unseal(); WL.playForFun(); };
    d.appendChild(b);
  }

  // side by side, the picture is never taller than the details next to it (and never wider than half the card)
  function fitArt() {
    const pass = $('#pass .pass'), art = $('.pass-art'), info = $('.pass-info');
    if (!pass || $('#pass').hidden) return;
    art.style.width = art.style.height = '';
    if (getComputedStyle(pass).gridTemplateColumns.split(' ').length < 2) return; // stacked on phones: full width
    const gap = parseFloat(getComputedStyle(pass).columnGap) || 0, half = (pass.clientWidth - gap) / 2;
    // the details reflow as the picture column changes width, so settle it in a few passes
    for (let i = 0; i < 4; i++) {
      const size = Math.round(Math.min(half, info.offsetHeight));
      if (art.offsetHeight === size) break;
      art.style.width = art.style.height = size + 'px';
    }
  }
  addEventListener('resize', fitArt);
  if (document.fonts) document.fonts.ready.then(fitArt);

  // application-only sites (no game) have a requirements checklist (#tasks) instead of #play and #pass
  const GAME = !!$('#play'), STEPS = !!$('#tasks'), APP = !GAME;
  if (GAME && STEPS) $('#play').before($('#tasks'));
  if (GAME) $('#replay').addEventListener('click', () => {
    if (typeof WL.onReplay === 'function') WL.onReplay();
    $('#play').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // ---------- save the piece as a 1200px PNG (share sheet on phones, download elsewhere) ----------
  function pngBlob(svg, size) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = c.height = size;
        const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, size, size);
        x.drawImage(img, 0, 0, size, size);
        c.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png');
      };
      img.onerror = () => reject(new Error('svg'));
      img.src = svgUrl(svg);
    });
  }
  let pngReady = null;
  if (GAME) $('#save-png').addEventListener('pointerdown', () => { if (piece && !pngReady) pngReady = pngBlob(piece.svgStatic || piece.svg, 1200); });
  if (GAME) $('#save-png').addEventListener('click', async () => {
    if (!piece) return;
    const blob = await (pngReady || pngBlob(piece.svgStatic || piece.svg, 1200)).catch(() => null);
    pngReady = null;
    if (!blob) return toast('Could not make the image, try again');
    const name = (piece.name || 'piece').replace(/[^\w#-]+/g, '-') + '.png';
    const file = new File([blob], name, { type: 'image/png' });
    const touch = matchMedia('(pointer:coarse)').matches;
    if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Saved ' + name);
  });

  const form = $('#apply-form'), status = $('#status');
  // ---------- Discord login, "Your spot" and saved progress ----------
  // Login uses Discord's browser flow (no secret on the page). The Apps Script backend asks Discord who the
  // token belongs to and returns its own signed 90-day session. All six sites share one origin, so one login
  // covers all of them. Progress is kept on this device and, once connected, in the sheet for any device.
  // Application-only sites have no Discord: applicants log in by proving their X account instead (one login for all four).
  const dcOn = !!cfg.discordClientId && !STEPS, XL = !dcOn, slug = cfg.slug || 'site';
  const AUTH = XL ? 'wl-x-' + slug : 'wl-discord', PROG = 'wl-progress-' + slug;
  const readJSON = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  let auth = readJSON(AUTH);
  if (auth && auth.exp && auth.exp < Date.now()) { auth = null; localStorage.removeItem(AUTH); }
  let progress = readJSON(PROG) || {};
  // full game reset (12 Dec 2026): every saved game run, result, chosen character and character post from before this
  // is wiped once, on this device and in the synced copy, so everyone plays from level 1. X tasks, X login and the
  // form draft are kept. Bump WIPE to wipe again.
  const WIPE = 'w-2026-12-12';
  if (GAME && progress.wipe !== WIPE) {
    progress = { tasks: progress.tasks, x: progress.x, draft: progress.draft, wipe: WIPE, gtdFix: 1, at: Date.now() };
    try { localStorage.setItem(PROG, JSON.stringify(progress)); localStorage.removeItem('wl-' + slug + '-fun'); } catch (e) { /* storage blocked */ }
  }
  // #reset-game wipes this device's game run and result (never the application, character or X post), so a broken
  // save can be cleared. It can only lower progress: a passed player lands back on the level still to clear.
  if (location.hash === '#reset-game') {
    progress.game = { reset: true, at: Date.now() }; progress.hunt = ''; progress.at = Date.now(); // a dated marker, so account sync keeps it over an older run
    try { localStorage.setItem(PROG, JSON.stringify(progress)); localStorage.removeItem('wl-' + slug + '-fun'); } catch (e) { /* storage blocked */ }
    history.replaceState(null, '', location.pathname + location.search + '#play');
    setTimeout(() => toast('Game progress reset on this device.'), 800);
  }
  // one time per device: GTD results saved by earlier builds could be wrong (a for-fun replay counted as real), so they
  // are cleared. The application, character and X post stay; the player lands back on the level still to clear.
  if (!progress.gtdFix) {
    const g = progress.game || {};
    const claimed = /All 3 (shifts|tiers) cleared/.test(progress.hunt || '') || g.cleared || (g.tier === 2 && (g.caught || []).length >= 8);
    if (claimed) { progress.game = { reset: true, at: Date.now() }; progress.hunt = ''; try { localStorage.removeItem('wl-' + slug + '-fun'); } catch (e) { /* */ } }
    progress.gtdFix = 1;
    try { localStorage.setItem(PROG, JSON.stringify(progress)); } catch (e) { /* storage blocked */ }
  }
  addEventListener('hashchange', () => { if (location.hash === '#reset-game') location.reload(); }); // typed on an open page: reload so the reset runs
  const standing = { application: null, member: auth ? auth.member : null };
  const call = async (body) => {
    const res = await fetch(cfg.sheetEndpoint, { method: 'POST', body: JSON.stringify(Object.assign({ slug, collection: cfg.name }, body)) });
    return res.json();
  };
  const DC_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.3a18 18 0 0 0-5.6 0L8.6 3a19.5 19.5 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.8 19.8 0 0 0 6 3l1.3-2a12.8 12.8 0 0 1-2-1l.5-.4a14 14 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.7 19.7 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.7ZM8 15.4c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.6 8 10.6s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>';
  const X_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.8 3h3.1l-6.8 7.7 8 10.3h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.8 3h6.4l4.4 5.9L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z"/></svg>';
  // X accounts get a lettered badge (no picture is fetched from X)
  const letterAv = (t) => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="' + (cfg.accent || '#888') + '"/><text x="48" y="64" font-family="Arial,sans-serif" font-size="46" font-weight="700" text-anchor="middle" fill="#111">' + esc(t.charAt(0).toUpperCase()) + '</text></svg>');
  const avatar = (u) => String(u.id).startsWith('x-') ? (/^https:\/\/pbs\.twimg\.com\//.test(u.avatar || '') ? u.avatar : letterAv(u.username)) : u.avatar ? 'https://cdn.discordapp.com/avatars/' + u.id + '/' + u.avatar + '.png?size=96'
    : 'https://cdn.discordapp.com/embed/avatars/' + Number((BigInt(u.id) >> 22n) % 6n) + '.png';
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function connect(back) {
    const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    sessionStorage.setItem('wl-dc-state', JSON.stringify({ state, back: back || '' }));
    const q = new URLSearchParams({
      client_id: cfg.discordClientId, response_type: 'token', state, prompt: 'none',
      redirect_uri: location.origin + location.pathname.replace(/index\.html$/, ''),
      scope: cfg.discordServerId ? 'identify guilds.members.read' : 'identify'
    });
    location.href = 'https://discord.com/oauth2/authorize?' + q;
  }

  // back from Discord: the token arrives in the address bar's #fragment, which never reaches any server
  async function finishLogin() {
    const h = new URLSearchParams(location.hash.slice(1));
    if (!h.get('state')) return false;
    const saved = JSON.parse(sessionStorage.getItem('wl-dc-state') || '{}');
    sessionStorage.removeItem('wl-dc-state');
    history.replaceState(null, '', location.pathname + location.search + (saved.back || ''));
    if (h.get('state') !== saved.state) { toast('Discord login expired, try again.'); return true; }
    if (h.get('error') || !h.get('access_token')) { toast('Discord login was cancelled.'); return true; }
    const token = h.get('access_token');
    // the Discord token is kept on this device only, so server membership and roles can be re-checked live (it lasts ~7 days)
    const dc = { dcToken: token, dcExp: Date.now() + (Number(h.get('expires_in')) || 604800) * 1000 - 60000 };
    try {
      if (cfg.sheetEndpoint) {
        const out = await call({ action: 'login', token, server: cfg.discordServerId || '' });
        if (!out.ok) throw new Error(out.error);
        auth = Object.assign({ session: out.session, user: out.user, member: out.member, exp: Date.now() + 89 * 864e5 }, dc);
        standing.application = out.application; standing.member = out.member;
        mergeProgress(out.progress);
        if (out.xLink) progress.x = { handle: out.xLink, verified: true };
      } else {
        // no backend yet: read the profile straight from Discord, keep everything on this device
        const res = await fetch('https://discord.com/api/v10/users/@me', { headers: { Authorization: 'Bearer ' + token } });
        if (!res.ok) throw new Error('Could not read your Discord profile.');
        const u = await res.json();
        auth = Object.assign({ session: '', user: { id: u.id, username: u.username, name: u.global_name || u.username, avatar: u.avatar || '' }, member: null, exp: Date.now() + 6 * 864e5 }, dc);
      }
      localStorage.setItem(AUTH, JSON.stringify(auth));
      toast('Connected as ' + auth.user.name);
      if (progress.passed) pushProgress();
    } catch (err) { toast(err.message || 'Discord login failed, try again.'); }
    return true;
  }

  function logout(expired) {
    auth = null; standing.application = null; standing.member = null;
    localStorage.removeItem(AUTH);
    if (XL) { progress.x = null; req.xCode = ''; }
    drawAll();
    if (expired) toast(XL ? 'Your login expired. Verify your X again.' : 'Your Discord login expired. Connect again.');
  }

  // ----- progress: game passed, the chosen piece, and the form draft -----
  // how far a saved run has got, for both games (Oddlings: shift/file/cleared, Grimkins: tier/catches/unlocked)
  function runRank(g) {
    if (!g || g.reset) return -1;
    const lvl = typeof g.tier === 'number' ? g.tier : typeof g.shift === 'number' ? g.shift : 0;
    return lvl * 1000 + ((g.caught || []).length * 10) + (g.unlocked || g.picked ? 500 : 0) + (g.cleared ? 900 : 0);
  }
  function mergeProgress(remote) {
    if (!remote) return;
    // a synced copy saved before the game reset doesn't bring old runs back; this device's wiped state is pushed up instead
    let stale = false;
    if (GAME && remote.wipe !== WIPE) { remote = Object.assign({}, remote, { passed: false, piece: null, game: null, hunt: '', charPost: null }); stale = true; }
    const local = progress;
    const lg0 = local.game, rg0 = remote.game, runBefore = JSON.stringify(lg0 || null);
    if (!progress.passed && remote.passed) progress = Object.assign({}, remote, { draft: Object.assign({}, remote.draft, progress.draft) });
    else progress.draft = Object.assign({}, remote.draft, progress.draft);
    // X tasks done on any device count; a verified X link wins over an unverified one
    const rt = remote.tasks || {}, lt = local.tasks || {};
    progress.tasks = { follow: lt.follow || rt.follow, like: Object.assign({}, rt.like, lt.like), repost: Object.assign({}, rt.repost, lt.repost) };
    progress.x = local.x && local.x.verified ? local.x : remote.x || local.x;
    // a saved game run: the one further along wins (a fresh run started on a new device never beats real progress);
    // equal runs: the newer one. The winning run brings its result, character and character post with it.
    const lg = lg0, rg = rg0, lr = runRank(lg), rr = runRank(rg);
    const useRemote = rr > lr || (rr === lr && rg && (rg.at || 0) > ((lg && lg.at) || 0));
    progress.game = useRemote ? rg : lg || rg || null;
    if (useRemote && rr > lr) {
      progress.hunt = remote.hunt || progress.hunt;
      if (remote.passed) { progress.passed = true; progress.piece = remote.piece || progress.piece; }
      if (remote.charPost && !progress.charPost) progress.charPost = remote.charPost;
    }
    if (GAME) progress.wipe = WIPE;
    localStorage.setItem(PROG, JSON.stringify(progress));
    if (stale || lr > rr) setTimeout(pushProgress, 0);
    // the game on screen was started from the old state: reload once so the player carries on from the synced run
    if (GAME && useRemote && rr > lr && JSON.stringify(progress.game || null) !== runBefore) {
      try { sessionStorage.setItem('wl-synced', '1'); } catch (e) { /* */ }
      setTimeout(() => location.reload(), 400);
    }
  }
  let pushT = 0;
  function pushProgress() {
    if (!auth || !auth.session || !cfg.sheetEndpoint) return;
    clearTimeout(pushT);
    pushT = setTimeout(() => call({ action: 'save', session: auth.session, progress }).then((o) => { if (o && o.code === 'discord_reauth') logout(true); }).catch(() => {}), 1200);
  }
  function saveProgress(patch) {
    progress = Object.assign(progress, patch, { at: Date.now() });
    try { localStorage.setItem(PROG, JSON.stringify(progress)); } catch (e) { /* storage full: keep in memory */ }
    pushProgress();
    drawMe();
  }

  // ----- the UI: top bar button, "Your spot" panel, the Discord field in the form -----
  const topBtn = el('button', 'dc-top'); topBtn.type = 'button';
  $('.top').appendChild(topBtn);
  topBtn.addEventListener('click', () => {
    if (!XL && !auth) return connect('#me');
    if (XL && auth && STEPS) return openFile();
    const t = STEPS ? (!$('#tasks').hidden ? '#tasks' : '#play') : '#me';
    $(t).scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#me-out').addEventListener('click', () => { logout(); toast('Logged out'); });

  const STATUS = {
    'Whitelisted': ['good', "You're on the list", 'Your wallet is whitelisted. See you at mint.'],
    'GTD': ['good', 'Selected: GTD phase', 'Your wallet is whitelisted for the GTD phase: a guaranteed mint. See you at mint.'],
    'FCFS': ['good', 'Selected: FCFS phase', 'Your wallet is whitelisted for the FCFS phase: first come, first served, so mint early.'],
    'Waitlist': ['wait', 'Waitlist', "You're next in line if a spot opens up."],
    'Not selected': ['bad', 'Not selected this time', (XL ? 'Thanks for applying. Keep an eye on our X for the next round.' : 'Thanks for playing. Keep an eye on our Discord for the next round.')],
    'Under review': ['wait', 'Under review', cfg.resultsDate ? 'Results come out ' + cfg.resultsDate + '. Log in here any time to check.' : 'Log in here any time to check. Your status updates as soon as the list is out.']
  };
  function drawMe() {
    const me = $('#me');
    if (STEPS) { me.hidden = true; return; } // the 3-step panel shows sign-in and status itself
    me.hidden = !auth;
    if (!auth) return;
    const u = auth.user, a = standing.application;
    $('#me-av').src = avatar(u);
    $('#me-name').textContent = u.name;
    $('#me-user').textContent = String(u.id).startsWith('x-') ? 'Verified on X' : '@' + u.username;
    const sv = $('#me-server');
    sv.hidden = standing.member == null;
    sv.className = 'me-server ' + (standing.member ? 'in' : 'out');
    sv.innerHTML = standing.member ? 'In the Discord server' : cfg.discordUrl ? '<a href="' + esc(cfg.discordUrl) + '" target="_blank" rel="noopener">Join the Discord server</a>' : 'Not in the Discord server yet';
    let st;
    if (a) st = STATUS[a.status] || STATUS['Under review'];
    else if (!cfg.sheetEndpoint) st = ['wait', 'Applications open soon', 'Your progress is saved on this device until then.'];
    else if (APP) { const c = reqCount(); st = ['none', 'Not applied yet', c.done < c.all ? c.done + ' of ' + c.all + ' requirements done. Finish them to unlock the application.' : 'Requirements done. Send your application to get on the list.']; }
    else st = ['none', 'Not applied yet', progress.passed ? 'Your game is passed. Finish the application to get on the list.' : 'Pass the game, then apply.'];
    $('#me-status').className = 'me-status ' + st[0];
    $('#me-status').innerHTML = '<b>' + esc(st[1]) + '</b><span>' + esc(st[2]) + '</span>';
    const step = (ok, text) => '<li class="' + (ok ? 'ok' : '') + '">' + text + '</li>';
    const go = $('#me-go');
    if (APP) {
      const c = reqCount();
      $('#me-steps').innerHTML = step(true, 'X account verified') + step(c.done === c.all, 'Requirements ' + c.done + '/' + c.all) +
        step(!!a, a ? 'Applied ' + new Date(a.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Application not sent');
      go.hidden = !!a;
      if (c.done < c.all) { go.textContent = 'Finish the requirements'; go.href = '#tasks'; }
      else { go.textContent = 'Fill in the application'; go.href = '#apply'; }
      return;
    }
    $('#me-steps').innerHTML =
      step(true, 'Discord connected') +
      step(progress.passed, progress.passed ? 'Game passed' : 'Game not passed yet') +
      step(!!(progress.piece || a), progress.piece ? 'Chosen: ' + esc(progress.piece.name) : a && a.piece ? 'Chosen: ' + esc(a.piece) : 'No piece chosen yet') +
      step(!!a, a ? 'Applied ' + new Date(a.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Application not sent');
    if (a) { go.textContent = 'View my piece'; go.href = '#pass'; }
    else if (progress.passed) { go.textContent = 'Finish my application'; go.href = '#apply'; }
    else { go.textContent = 'Play'; go.href = '#play'; }
    go.hidden = a ? !progress.piece : false;
  }
  function drawField() {
    if (!dcOn) return;
    const input = $('#f-discord'), box = $('#dc-field');
    input.hidden = true; box.hidden = false;
    if (auth) {
      input.value = auth.user.username;
      box.className = 'dc-field on';
      box.innerHTML = '<img alt="" src="' + esc(avatar(auth.user)) + '"><span><b>' + esc(auth.user.name) + '</b><small>@' + esc(auth.user.username) + ' · connected</small></span><button type="button" class="dc-switch">Switch</button>';
      box.querySelector('.dc-switch').onclick = () => { logout(); connect('#apply'); };
    } else {
      input.value = '';
      box.className = 'dc-field';
      box.innerHTML = '<button type="button" class="dc-btn">' + DC_ICON + '<span></span></button><small></small>';
      box.querySelector('.dc-btn span').textContent = document.body.dataset.dcConnect || 'Connect Discord';
      box.querySelector('small').textContent = document.body.dataset.dcNote || 'Log back in any time to check if you made the list.';
      box.querySelector('.dc-btn').onclick = () => connect('#apply');
    }
    form.querySelector('.err[data-for="discord"]').textContent = '';
  }
  function drawTop() {
    if (XL) {
      topBtn.innerHTML = X_ICON + (auth ? '<span>' + esc('@' + auth.user.username) + '</span>' : '<span class="tb-long">Check my spot</span><span class="tb-short">' + (slug === 'oddlings' ? 'Spot' : 'My spot') + '</span>');
      topBtn.title = auth ? 'Your spot' : 'Verify your X to apply or check your spot';
      return;
    }
    if (!dcOn) return;
    topBtn.innerHTML = auth ? '<img alt="" src="' + esc(avatar(auth.user)) + '"><span>' + esc(auth.user.name) + '</span>' : DC_ICON + '<span>' + esc(document.body.dataset.dcLogin || 'Log in') + '</span>';
    topBtn.title = auth ? 'Your spot' : 'Log in with Discord to check your spot';
  }
  function lockForm() {
    const a = standing.application;
    if (!a) return;
    form.querySelectorAll('input,textarea,button').forEach((x) => { x.disabled = true; });
    status.className = 'status';
    status.textContent = 'You applied with this ' + (XL ? 'X account' : 'Discord') + ' on ' + new Date(a.at).toLocaleDateString() + '. Your status is at the top of the page.';
    showDone();
  }
  // the game is open to everyone: play first, and post on X only to claim a spot (the application form still
  // needs step 1). A public post before even trying the game turned most visitors away.
  function gateGame() {
    const stage = $('#stage'); if (!stage) return;
    const g = stage.querySelector('.stage-gate'); if (g) g.remove();
    document.querySelectorAll('a[href="#tasks"].gate-cta').forEach((a) => { a.href = '#play'; a.classList.remove('gate-cta'); });
  }
  function drawAll() {
    drawTop(); drawMe(); drawField();
    if (!auth || !standing.application) form.querySelectorAll('input,textarea,button').forEach((x) => { x.disabled = false; });
    if (GAME && STEPS) { $('#tasks').hidden = false; gateGame(); }
    if (STEPS) { drawReqs(); gateForm(); }
    lockForm();
    if (GAME && WL.locked) { heroReplay(); addReplay(); }
  }

  // ---------- requirements checklist (application-only sites), like Raffix ----------
  // Discord: connected, account age, server member (rules accepted), role. Checked live with Discord.
  // X: account linked by posting a one-time code (checked through X's public embed), follow, like and repost.
  // X can't confirm follows, likes or reposts without its paid API, so those count once the button is used
  // (Raffix does the same); mods can spot-check winners.
  const req = { check: null, checking: false, xCode: '', xBusy: false, xErr: '', tweet: '' };
  const tweetId = (u) => (String(u).match(/status(?:es)?\/(\d{5,25})/) || [])[1];
  const posts = (cfg.pinnedPosts || []).map((u) => ({ url: String(u), id: tweetId(u) })).filter((p) => p.id);
  const ageDays = (id) => (Date.now() - Number((BigInt(id) >> 22n) + 1420070400000n)) / 864e5;
  const fmtAge = (d) => (d >= 365 ? Math.round(d / 36.5) / 10 + ' years' : d >= 60 ? Math.round(d / 30) + ' months' : Math.floor(d) + ' days');
  const dcToken = () => (auth && auth.dcToken && auth.dcExp > Date.now() ? auth.dcToken : '');
  const roleNames = () => (cfg.discordRoles || []).map((r) => String(r).split(':').slice(1).join(':').trim() || String(r).split(':')[0]);
  const serverName = () => cfg.discordServerName || 'the ' + (cfg.name || '') + ' Discord';
  const tasks = () => (progress.tasks = progress.tasks || {});
  const linkX = cfg.linkX !== false;

  function reqItems() {
    const t = tasks(), items = [];
    if (!dcOn) items.push({ id: 'x', label: 'Verify your X account', ok: auth ? true : null, doing: !!(req.xCode && progress.x && progress.x.handle) });
    else items.push({ id: 'discord', label: 'Connect Discord', ok: !!auth });
    if (dcOn && cfg.minAccountAgeDays > 0) items.push({ id: 'age', label: 'Discord account older than ' + fmtAge(cfg.minAccountAgeDays), ok: auth ? ageDays(auth.user.id) >= cfg.minAccountAgeDays : null });
    if (dcOn && cfg.discordServerId) {
      const c = req.check;
      items.push({ id: 'member', label: 'Member of ' + serverName(), ok: auth && c && c.member != null ? c.member && !c.pending : null });
      if ((cfg.discordRoles || []).length) items.push({ id: 'role', label: 'Discord role: ' + roleNames().join(' or '), ok: auth && c && c.role != null ? c.role : null });
    }
    if (dcOn && linkX) items.push({ id: 'x', label: 'Link your X account', ok: !!(progress.x && (progress.x.verified || !cfg.sheetEndpoint) && progress.x.handle) });
    // until the collection's X account is up, its steps show as coming soon
    if (!dcOn && !cfg.xHandle) items.push({ id: 'soon', label: 'Follow ' + (cfg.name || 'us') + ' on X', hint: 'The account goes up soon.', ok: null });
    if (!dcOn && !posts.length) items.push({ id: 'soon', label: 'Like and repost the pinned post', hint: 'Coming with the account.', ok: null });
    if (cfg.xHandle) items.push({ id: 'follow', label: 'Follow @' + String(cfg.xHandle).replace(/^@/, '') + ' on X', ok: t.follow ? true : null });
    posts.forEach((p, i) => items.push({ id: 'post', post: p, n: i, label: (posts.length > 1 ? 'Like and repost post ' + (i + 1) : 'Like and repost the pinned post'), ok: (t.like || {})[p.id] && (t.repost || {})[p.id] ? true : null, doing: !!((t.like || {})[p.id] || (t.repost || {})[p.id]) }));
    return items;
  }
  function reqCount() { const it = reqItems(); return { all: it.length, done: it.filter((i) => i.ok === true).length }; }
  const reqsDone = () => { const c = reqCount(); return c.done === c.all; };

  function markTask(kind, id) {
    const t = tasks();
    if (kind === 'follow') t.follow = Date.now();
    else (t[kind] = t[kind] || {})[id] = Date.now();
    saveProgress({ tasks: t });
    drawAll();
  }

  // live Discord check: membership, rules screening and roles (the backend asks Discord; without one, the browser does)
  async function runCheck(force) {
    if (!STEPS || !dcOn || !auth || !cfg.discordServerId || req.checking) return;
    if (req.check && !force) return;
    const token = dcToken();
    if (!token) { req.check = { needToken: true }; drawAll(); return; }
    req.checking = true; drawAll();
    try {
      if (cfg.sheetEndpoint) {
        const out = await call({ action: 'check', session: auth.session, token });
        if (out.code === 'discord_reauth') { req.check = { needToken: true }; }
        else if (!out.ok) throw new Error(out.error);
        else req.check = { member: out.member, pending: out.pending, role: out.role };
      } else {
        const res = await fetch('https://discord.com/api/v10/users/@me/guilds/' + cfg.discordServerId + '/member', { headers: { Authorization: 'Bearer ' + token } });
        if (res.status === 401) req.check = { needToken: true };
        else if (res.status === 404 || res.status === 403) req.check = { member: false, pending: false, role: false };
        else if (res.ok) {
          const m = await res.json(), ids = (cfg.discordRoles || []).map((r) => String(r).split(':')[0]);
          req.check = { member: true, pending: !!m.pending, role: !ids.length || ids.some((id) => (m.roles || []).includes(id)) };
        } else throw new Error('Discord is busy, try again in a minute.');
      }
      standing.member = req.check.member;
    } catch (e) { req.check = { error: e.message || 'Could not reach Discord.' }; }
    req.checking = false; drawAll();
  }

  async function getXCode() {
    const input = $('#rq-xh'), h = String(input ? input.value : '').trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, '').split(/[/?#]/)[0];
    if (!/^[A-Za-z0-9_]{1,15}$/.test(h)) { req.xErr = 'Type your X handle, like @name.'; return drawAll(); }
    req.xErr = '';
    if (!cfg.sheetEndpoint) {
      if (dcOn) { saveProgress({ x: { handle: h, verified: false } }); return drawAll(); }
      req.xCode = localCode(h); saveProgress({ x: { handle: h, verified: false } }); return drawAll();
    }
    req.xBusy = true; drawAll();
    try {
      const out = await call({ action: 'xcode', session: auth ? auth.session : '', handle: h });
      if (!out.ok) throw new Error(out.error);
      req.xCode = out.code; saveProgress({ x: { handle: h, verified: false } });
    } catch (e) { req.xErr = e.message || 'Try again.'; }
    req.xBusy = false; drawAll();
  }
  // Before the sheet is connected the page checks the post itself. Once it is, the Apps Script checks it
  // (and asks everyone to verify once more, so every login it sees was checked by it).
  function localCode(h) {
    let a = 2166136261; const t = 'wl-x:' + slug + ':' + h.toLowerCase();
    for (let i = 0; i < t.length; i++) { a ^= t.charCodeAt(i); a = Math.imul(a, 16777619) >>> 0; }
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = '';
    for (let i = 0; i < 6; i++) { c += abc[a % 32]; a = Math.imul(a ^ (a >>> 13), 2654435761) >>> 0; }
    return slug.replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase() + '-' + c;
  }
  async function verifyLocal(handle, url) {
    const id = tweetId(url), who = (String(url).match(/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\//i) || [])[1] || handle;
    const res = await fetch('https://publish.twitter.com/oembed?omit_script=true&dnt=true&url=' + encodeURIComponent('https://twitter.com/' + who + '/status/' + id)).catch(() => null);
    if (!res) throw new Error('Could not reach X to check the post. Try again in a minute.');
    if (res.status === 404) throw new Error('Post not found. Make sure it’s public and not deleted.');
    if (!res.ok) throw new Error('Could not reach X to check the post. Try again in a minute.');
    const data = await res.json(), author = String(data.author_url || '').replace(/\/+$/, '').split('/').pop() || '';
    if (author.toLowerCase() !== handle.toLowerCase()) throw new Error('That post was made by @' + (author || '?') + ', not @' + handle + '.');
    const code = localCode(author);
    if (String(data.html || '').indexOf(code) < 0) throw new Error('The post doesn’t contain your code ' + code + '.');
    return { ok: true, handle: author, session: '', user: { id: 'x-' + author.toLowerCase(), username: author, name: '@' + author, avatar: '' } };
  }
  async function verifyX(e, again) {
    const quiet = !!again;
    const url = again || String(($('#rq-xu') || {}).value || '').trim();
    req.tweet = url;
    if (!tweetId(url)) { req.xErr = 'Paste the full link to your post, like https://x.com/you/status/123…'; return drawAll(); }
    req.xBusy = true; req.xErr = ''; drawAll();
    try {
      const out = cfg.sheetEndpoint ? await call({ action: 'xverify', session: auth ? auth.session : '', handle: progress.x.handle, url }) : await verifyLocal(progress.x.handle, url);
      if (!out.ok) throw new Error(out.error);
      if (out.user) {
        // the verified X account is the login on these sites: keep it like a Discord login
        auth = { session: out.session, user: out.user, minAge: out.minAge, exp: Date.now() + 89 * 864e5 };
        localStorage.setItem(AUTH, JSON.stringify(auth));
        standing.application = out.application || null;
        mergeProgress(out.progress);
      }
      saveProgress({ x: { handle: out.handle, verified: true, post: url } }); req.xCode = ''; req.tweet = ''; if (!quiet) toast('X account verified: @' + out.handle);
      pushProgress();
    } catch (e) { if (!quiet) req.xErr = e.message || 'Could not check the post, try again.'; }
    req.xBusy = false; drawAll();
  }

  // the pinned posts are shown as real X embeds; they're kept across redraws so they don't reload
  const embeds = new Map();
  function embedFor(p) {
    if (embeds.has(p.id)) return embeds.get(p.id);
    const box = el('div', 'rq-embed');
    box.innerHTML = '<blockquote class="twitter-tweet" data-dnt="true" data-theme="' + (getComputedStyle(document.body).getPropertyValue('--x-theme').trim() || 'dark') + '"><a href="' + esc(p.url) + '"></a></blockquote>';
    embeds.set(p.id, box);
    if (!window.twttr) { const sc = el('script'); sc.async = true; sc.src = 'https://platform.twitter.com/widgets.js'; document.head.appendChild(sc); }
    else if (window.twttr.widgets) setTimeout(() => window.twttr.widgets.load(box), 0);
    return box;
  }

  // ---------- the 3-step panel: 1 Sign in with X, 2 follow / like / repost, 3 submit the wallet ----------
  const BADGE = {
    'Under review': ['wait', 'PENDING', 'Submitted! Your wallet is in the queue for review.', 'Wallet saved. You’re in the queue.'],
    'Whitelisted': ['good', 'WHITELISTED', 'You made the list. See you at mint.', 'You’re on the list!'],
    'GTD': ['good', 'GTD', 'Selected for the GTD phase: a guaranteed mint.', 'You’re in: GTD phase!'],
    'FCFS': ['good', 'FCFS', 'Selected for the FCFS phase: first come, first served.', 'You’re in: FCFS phase!'],
    'Waitlist': ['wait', 'WAITLIST', 'You’re next in line if a spot opens up.', 'Wallet saved. You’re on the waitlist.'],
    'Not selected': ['bad', 'NOT SELECTED', 'Thanks for applying. Keep an eye on our X for the next round.', 'Not selected this time.']
  };
  // the sign-in post: the collection's own words (config postText) or a default, plus the site, the announcement and the code
  function postText(code) {
    const site = location.origin + location.pathname.replace(/index\.html$/, '');
    const tag = '#' + String(cfg.name || '').replace(/[^A-Za-z0-9]/g, '');
    // after playing, the post brags about the player's result (that spreads better than a plain sign-in post)
    const hunt = GAME && progress.hunt ? String(progress.hunt).replace(/ · /g, ', ') : '';
    const body = hunt ? 'Just played the ' + cfg.name + ' whitelist game: ' + hunt + ' 🎮 Think you can beat it? Play and apply here:'
      : cfg.postText || (cfg.name + ' whitelist is open and I’m going for a spot 👀' + (GAME ? ' Play the game and apply here:' : ' Apply here:'));
    return body + '\n\n' + site + (posts[0] ? '\n' + posts[0].url : '') + '\n\n' + (cfg.xHandle ? '@' + String(cfg.xHandle).replace(/^@/, '') + ' ' : '') + tag + ' ' + code;
  }
  const shortW = (w) => (w.length > 20 ? w.slice(0, 11) + '…' + w.slice(-6) : w);
  async function checkCharPost() {
    const url = String(($('#st-cp') || {}).value || '').trim(); req.cpUrl = url; req.cpErr = '';
    const handle = auth && auth.user ? auth.user.username : '';
    if (!tweetId(url)) { req.cpErr = 'Paste the full link to your post, like https://x.com/you/status/123…'; return drawAll(); }
    req.cpBusy = true; drawAll();
    try {
      if (cfg.sheetEndpoint) {
        const out = await call({ action: 'charpost', session: auth ? auth.session : '', url, piece: piece.name });
        if (!out.ok) throw new Error(out.error);
      } else {
        const who = (url.match(/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\//i) || [])[1] || '';
        if (handle && who && who.toLowerCase() !== handle.toLowerCase()) throw new Error('That post is from @' + who + ', not @' + handle + '.');
      }
      saveProgress({ charPost: { url, piece: piece.id || piece.name } });
      if (GAME && WL.locked) { heroReplay(); addReplay(); }
      toast('Post verified. Your wallet box is open.');
      setTimeout(openFile, 400);
    } catch (e) { req.cpErr = e.message || 'Could not check the post. Try again.'; }
    req.cpBusy = false; drawAll();
  }
  // the character as a PNG file, made ahead of time so the share menu opens straight from the tap
  let shareFile = null;
  const touch = () => matchMedia('(pointer: coarse)').matches;
  function canShareFile(file) {
    if (!touch() || !navigator.share || !navigator.canShare || typeof File === 'undefined') return false;
    try { return navigator.canShare({ files: [file || new File([new Blob(['x'], { type: 'image/png' })], 'x.png', { type: 'image/png' })] }); } catch (e) { return false; }
  }
  function prepShareFile() {
    if (!piece || !canShareFile()) return;
    const id = piece.id || piece.name;
    if (shareFile && shareFile.id === id) return;
    shareFile = { id, file: null };
    pngBlob(piece.svgStatic || piece.svg, 1200).then((blob) => {
      if (shareFile && shareFile.id === id) shareFile.file = new File([blob], String(piece.name).replace(/[^A-Za-z0-9]+/g, '-') + '.png', { type: 'image/png' });
    }).catch(() => {});
  }
  function saveCharImage() { const b = $('#save-png'); if (b) return b.click(); pngBlob(piece.svgStatic || piece.svg, 1200).then((blob) => { const a = el('a'); a.href = URL.createObjectURL(blob); a.download = String(piece.name).replace(/[^A-Za-z0-9]+/g, '-') + '.png'; a.click(); }).catch(() => toast('Could not save the image.')); }
  async function saveWallet() {
    const inp = $('#st-wallet-new'), w = String(inp ? inp.value : '').trim();
    if (!/^[A-Za-z0-9:._-]{20,120}$/.test(w)) { req.walletErr = 'Paste a full wallet address (no spaces).'; return drawAll(); }
    req.walletBusy = true; req.walletErr = ''; drawAll();
    try {
      const out = await call({ action: 'wallet', session: auth ? auth.session : '', wallet: w });
      if (!out.ok) { if (out.code === 'discord_reauth') logout(true); throw new Error(out.error); }
      standing.application = out.application; req.editWallet = false; toast('Wallet updated');
    } catch (e) { req.walletErr = e.message || 'Could not save, try again.'; }
    req.walletBusy = false; drawAll();
  }
  function drawReqs() {
    const list = $('#reqs'); if (!list) return;
    list.classList.add('st-list');
    const items = reqItems(), t = tasks(), xh = String(cfg.xHandle || '').replace(/^@/, '');
    const signed = XL ? !!auth : !!(auth && progress.x && progress.x.handle);
    const join = items.filter((i) => i.id === 'follow' || i.id === 'post' || i.id === 'soon');
    const joinOk = join.length > 0 && join.every((i) => i.ok === true);
    const a = standing.application, passed = !GAME || !!(progress.passed || piece);
    const note = $('#reqs-note'); if (note) note.textContent = '';
    list.innerHTML = '';
    const step = (n, title, state) => {
      // the same classes as the old checklist, so each site's theme styles the steps its own way
      const li = el('li', 'req st ' + (state === 'ok' ? 'ok' : state === 'off' ? 'wait st-off' : 'wait'));
      li.innerHTML = '<span class="req-n">' + n + '</span><div class="req-body"><b class="req-label st-t"></b><div class="st-c"></div></div><span class="req-mark" aria-hidden="true"></span>';
      li.querySelector('.st-t').textContent = title; list.appendChild(li);
      return li.querySelector('.st-c');
    };
    const row = (box) => { const r = el('div', 'st-row'); box.appendChild(r); return r; };
    const line = (box, cls, text) => { const p = el('p', 'st-line ' + (cls || '')); p.textContent = text; box.appendChild(p); return p; };
    const btn = (box, text, cls, fn) => { const b = el('button', 'btn ' + (cls || '')); b.type = 'button'; b.textContent = text; if (fn) b.onclick = fn; box.appendChild(b); return b; };
    const link = (box, text, href, cls, fn) => { const x = el('a', 'btn ' + (cls || '')); x.href = href; x.target = '_blank'; x.rel = 'noopener'; x.textContent = text; if (fn) x.addEventListener('click', fn); box.appendChild(x); return x; };
    const err = (box, text) => { if (text) { const e = el('small', 'req-err'); e.textContent = text; box.appendChild(e); } };

    // 1 · Sign in with X
    // signing in is a post about the collection: it spreads the word, and the code at the end proves the account is theirs
    const c1 = step(1, signed ? 'Signed in with X' : 'Post about ' + (cfg.name || 'us') + ' on X', signed ? 'ok' : 'on');
    if (signed) {
      const r = row(c1), chip = el('span', 'st-chip', '<img alt=""><span></span>');
      chip.firstChild.src = avatar(auth.user); chip.lastChild.textContent = '@' + auth.user.username; r.appendChild(chip);
      btn(r, 'Sign out', 'ghost', () => { logout(); toast('Signed out'); });
      const min = auth.minAge || 30, u = auth.user;
      if (u.ageDays != null) line(c1, 'good', '✓ Account at least ' + min + ' days old (yours: ' + u.ageDays + ')');
      else if (u.old) line(c1, 'good', '✓ Account at least ' + min + ' days old');
    } else {
      const x = progress.x || {};
      if (req.xCode && x.handle) {
        const text = postText(req.xCode);
        const h = line(c1, '', ''); h.innerHTML = '<b>1.</b> Post this from <b></b>. <b>2.</b> Paste the link to your post below.'; h.querySelectorAll('b')[1].textContent = '@' + x.handle;
        const pv = el('div', 'st-post'); pv.textContent = text; c1.appendChild(pv);
        const r = row(c1);
        link(r, 'Post it on X', 'https://x.com/intent/post?text=' + encodeURIComponent(text), 'primary');
        btn(r, 'Copy text', 'ghost', () => { navigator.clipboard && navigator.clipboard.writeText(text).then(() => toast('Copied. Paste it into a new post on X.')); });
        const r2 = row(c1), inp = el('input', 'rq-input'); inp.id = 'rq-xu'; inp.placeholder = 'Paste your post link: https://x.com/you/status/…'; inp.value = req.tweet || (x.post && x.handle && !auth ? x.post : ''); inp.autocomplete = 'off'; r2.appendChild(inp);
        btn(r2, req.xBusy ? 'Checking…' : 'Check my post', 'primary', verifyX).disabled = req.xBusy;
        line(c1, 'good', 'Posted this code before, on any device? Just paste the link to that post: no need to post again.');
        line(c1, 'fine', 'Keep the code ' + req.xCode + ' in the post: it proves the account is yours. Wrong handle? ').appendChild((() => { const b = el('button', 'st-link', 'Change it'); b.type = 'button'; b.onclick = () => { req.xCode = ''; req.xErr = ''; drawAll(); }; return b; })());
      } else {
        line(c1, '', 'Enter your X handle. You’ll get a ready-made post about ' + (cfg.name || 'us') + ' to share, then paste its link here. That’s also your login: come back any time to check your spot.');
        const r = row(c1), inp = el('input', 'rq-input'); inp.id = 'rq-xh'; inp.placeholder = '@yourhandle'; inp.value = x.handle ? '@' + x.handle : ''; inp.autocomplete = 'off'; r.appendChild(inp);
        btn(r, req.xBusy ? 'One sec…' : 'Write my post', 'primary', getXCode).disabled = req.xBusy;
      }
      err(c1, req.xErr);
    }

    // 2 · Follow, like and repost
    const c2 = step(2, 'Follow, like and repost', joinOk ? 'ok' : signed ? 'on' : 'off');
    if (!xh && !posts.length) line(c2, '', 'Our X account and announcement go up soon. This step unlocks then.');
    else {
      const p = el('p', 'st-line');
      p.innerHTML = (xh ? 'Follow us' : 'Show some love') + (posts.length ? ', then <b>like and repost</b> ' + (posts.length > 1 ? 'the pinned posts' : '<a target="_blank" rel="noopener">the announcement</a>') : '') + '.';
      const an = p.querySelector('a'); if (an) an.href = posts[0].url;
      c2.appendChild(p);
      const r = row(c2);
      if (xh) link(r, (t.follow ? '✓ ' : '') + 'Follow @' + xh, 'https://x.com/intent/follow?screen_name=' + encodeURIComponent(xh), t.follow ? 'done' : 'primary', () => markTask('follow'));
      posts.forEach((po, i) => {
        const n = posts.length > 1 ? ' ' + (i + 1) : '', liked = (t.like || {})[po.id], rt = (t.repost || {})[po.id];
        link(r, (liked ? '✓ ' : '') + 'Like' + n, 'https://x.com/intent/like?tweet_id=' + po.id, liked ? 'done' : 'primary', () => markTask('like', po.id));
        link(r, (rt ? '✓ ' : '') + 'Repost' + n, 'https://x.com/intent/retweet?tweet_id=' + po.id, rt ? 'done' : 'primary', () => markTask('repost', po.id));
      });
      line(c2, 'fine', 'X doesn’t let sites see follows, likes or reposts, so accounts are checked before the snapshot.');
    }

    // the chosen character (every site): game sites earn one, the others pick a favourite. It can be changed any time.
    const charRow = (box) => {
      if (typeof WL.pool !== 'function' || (GAME && !piece)) return;
      line(box, '', piece ? 'Your character' : 'Pick the character you’d love to mint.');
      const r = row(box);
      if (piece) {
        const chip = el('span', 'st-chip st-char', '<img alt=""><span></span>'); chip.firstChild.src = svgUrl(piece.svg); chip.lastChild.textContent = piece.name;
        tappable(chip, () => [[piece], 0]); r.appendChild(chip);
        btn(r, 'Change character', 'ghost', changeCharacter);
      } else btn(r, 'Pick your character', 'primary', changeCharacter);
      line(box, 'fine', pickNote);
    };
    // share the chosen character on X; the wallet box opens once the post checks out
    const sharedOk = () => !!(progress.charPost && progress.charPost.url);
    const shareBox = (box) => {
      if (!piece) return;
      if (sharedOk()) {
        const fr = row(box); btn(fr, 'Check my post & file', 'ghost', openFile);
        const l = line(box, 'good', '✓ Your post is verified. '); const a = el('a', '', 'See it on X'); a.href = progress.charPost.url; a.target = '_blank'; a.rel = 'noopener'; l.appendChild(a);
        return;
      }
      const text = 'Meet ' + piece.name + ', my ' + (cfg.name || '') + ' pick 👀 Hoping to bring one home on mint day.\n\n' + location.origin + location.pathname.replace(/index\.html$/, '')
        + '\n\n' + (cfg.xHandle ? '@' + String(cfg.xHandle).replace(/^@/, '') + ' ' : '') + '#' + String(cfg.name || '').replace(/[^A-Za-z0-9]/g, '');
      const h = line(box, '', ''); h.innerHTML = '<b>Share your character on X.</b> Post it (attach the image if you like), then paste the link to your post below. Keep the name <b></b> in it.';
      h.querySelectorAll('b')[1].textContent = piece.name;
      const pv = el('div', 'st-post'); pv.textContent = text; box.appendChild(pv);
      const r = row(box);
      const px = link(r, 'Post it on X', 'https://x.com/intent/post?text=' + encodeURIComponent(text), 'primary');
      // phones: the share menu sends the character PNG with the text straight to the X app
      prepShareFile();
      px.addEventListener('click', (e) => {
        const file = shareFile && shareFile.id === (piece.id || piece.name) ? shareFile.file : null;
        if (!file || !canShareFile(file)) return; // computers: X opens with the text, image attached by hand
        e.preventDefault();
        if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
        navigator.share({ files: [file], text }).then(() => toast('Now paste your post link below.'))
          .catch((err) => { if (err && err.name !== 'AbortError') location.href = px.href; });
      });
      if (canShareFile()) line(box, 'fine', 'On your phone, pick X in the share menu: your character’s picture comes attached. The text is copied too, in case X leaves it out.');
      btn(r, 'Save image', 'ghost', () => saveCharImage());
      const r2 = row(box), inp = el('input', 'rq-input'); inp.id = 'st-cp'; inp.placeholder = 'Paste your post link: https://x.com/you/status/…'; inp.value = req.cpUrl || ''; inp.autocomplete = 'off'; r2.appendChild(inp);
      btn(r2, req.cpBusy ? 'Checking…' : 'Check my post', 'primary', checkCharPost).disabled = req.cpBusy;
      err(box, req.cpErr);
    };

    // 3 · Submit the wallet
    const c3 = step(3, 'Submit your ' + (cfg.walletLabel ? cfg.walletLabel + ' ' : '') + 'wallet', a ? 'ok' : signed && joinOk && passed ? 'on' : 'off');
    if (a) {
      const S = BADGE[a.status] || BADGE['Under review'], r = row(c3);
      if (req.editWallet) {
        const inp = el('input', 'rq-input'); inp.id = 'st-wallet-new'; inp.placeholder = 'Paste your new wallet address'; inp.autocomplete = 'off'; inp.spellcheck = false; r.appendChild(inp);
        btn(r, req.walletBusy ? 'Saving…' : 'Save', 'primary', saveWallet).disabled = req.walletBusy;
        btn(r, 'Cancel', 'ghost', () => { req.editWallet = false; req.walletErr = ''; drawAll(); });
        err(c3, req.walletErr);
      } else {
        const w = el('code', 'st-wallet'); w.textContent = shortW(a.wallet || ''); w.title = a.wallet || ''; r.appendChild(w);
        const b = el('span', 'st-badge ' + S[0]); b.textContent = S[1]; r.appendChild(b);
        if (cfg.open !== false) btn(r, 'Change wallet', 'ghost', () => { req.editWallet = true; drawAll(); });
      }
      line(c3, '', S[2]);
      charRow(c3);
      const box = el('div', 'st-done ' + S[0], '<span class="st-tick"></span><span></span>');
      box.firstChild.textContent = S[0] === 'bad' ? '✕' : '✓'; box.lastChild.textContent = S[3]; c3.appendChild(box);
      btn(row(c3), 'See my application file', 'ghost', openFile);
    } else if (!passed) line(c3, '', 'Pass the game first. This step opens when you do.');
    else if (!signed || !joinOk) line(c3, '', 'Finish steps 1 and 2 first.');
    else {
      charRow(c3);
      shareBox(c3);
      if (piece && sharedOk()) {
        c3.appendChild(form);
        if (form.elements.answer) form.elements.answer.value = 'Character post: ' + progress.charPost.url;
      }
      if (!cfg.sheetEndpoint) line(c3, 'fine', 'Applications open soon. You can submit once they do.');
    }
  }

  // the application stays locked until every requirement is done
  function gateForm() {
    const apply = $('#apply'), open = reqsDone() && (!GAME || !!(progress.passed || piece));
    apply.hidden = true;
    if (!standing.application) form.querySelectorAll('input,textarea,button').forEach((x) => { x.disabled = !open; });
    if (!dcOn && auth) { form.elements.x.value = '@' + auth.user.username; form.elements.x.readOnly = true; }
    else if (linkX && progress.x && progress.x.handle) { form.elements.x.value = '@' + progress.x.handle; form.elements.x.readOnly = true; }
    else form.elements.x.readOnly = false;
  }

  // keep the form draft as they type (everything but the bot trap)
  let draftT = 0;
  form.addEventListener('input', () => {
    clearTimeout(draftT);
    draftT = setTimeout(() => saveProgress({ draft: { wallet: form.elements.wallet.value, x: form.elements.x.value, answer: form.elements.answer.value } }), 600);
  });
  function restore() {
    const d = progress.draft || {};
    ['wallet', 'x', 'answer'].forEach((k) => { if (d[k] && !form.elements[k].value) form.elements[k].value = d[k]; });
    if (!GAME && progress.piece && !piece) piece = progress.piece;
    if (GAME && progress.passed && progress.piece && !piece) {
      try { done(progress.piece, { restored: true }); } catch (e) { /* old save from an older build */ }
    }
  }

  async function startAccount() {
    if (XL && cfg.sheetEndpoint && auth && !auth.session) { auth = null; localStorage.removeItem(AUTH); }
    const returned = await finishLogin();
    restore(); drawAll();
    if (returned && auth) setTimeout(() => $(location.hash || '#me').scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
    // refresh where they stand (status can change any time the list is updated)
    if (!returned && auth && auth.session && cfg.sheetEndpoint) {
      try {
        const out = await call({ action: 'me', session: auth.session });
        if (out.ok) { standing.application = out.application; mergeProgress(out.progress); if (out.xLink) progress.x = { handle: out.xLink, verified: true }; restore(); drawAll(); }
        else if (out.code === 'discord_reauth') logout(true);
      } catch (e) { /* offline: show what we have */ }
    }
    runCheck();
  }

  // ---------- application form ----------
  const rules = {
    wallet: (v) => (/^[A-Za-z0-9:._-]{20,120}$/.test(v) ? '' : 'Paste a full wallet address (no spaces).'),
    x: (v) => (/^@?[A-Za-z0-9_]{1,15}$/.test(v) ? '' : 'Use your X handle, like @name (letters, numbers, _).'),
    discord: (v) => (XL ? '' : dcOn ? (auth ? '' : 'Connect your Discord.') : /^[A-Za-z0-9_.]{2,32}(#\d{4})?$/.test(v) ? '' : 'Use your Discord username (2–32 letters, numbers, _ or .).'),
    answer: (v) => (v.length >= 10 ? '' : 'Tell us a little more (at least 10 characters).')
  };
  function check(name) {
    const input = form.elements[name], v = input.value.trim(), msg = rules[name](v);
    input.classList.toggle('bad', !!msg);
    form.querySelector('.err[data-for="' + name + '"]').textContent = msg;
    return !msg;
  }
  if (XL) delete rules.discord;
  // the wallet step only asks for the wallet: the X handle comes from the sign-in
  if (STEPS) { delete rules.x; delete rules.answer; ['x', 'answer', 'discord'].forEach((n) => { const f = form.elements[n]; if (f) f.closest('label').hidden = true; }); }
  Object.keys(rules).forEach((n) => form.elements[n].addEventListener('blur', () => { if (form.elements[n].value) check(n); }));

  function showDone() {
    $('#done').hidden = false;
    const text = 'I just applied for the ' + (cfg.name || '') + ' whitelist. ' + location.href.split('#')[0];
    $('#share-x').href = 'https://x.com/intent/post?text=' + encodeURIComponent(text);
  }
  if (localStorage.getItem(applied) && !dcOn && !XL) {
    showDone();
    status.textContent = 'You already applied from this device.';
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.className = 'status'; status.textContent = '';
    if (GAME && !piece) { status.textContent = 'Play first to get your piece.'; return; }
    if (STEPS && !reqsDone()) { status.className = 'status bad'; status.textContent = 'Finish the requirements first.'; $('#tasks').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const ok = Object.keys(rules).map(check).every(Boolean);
    if (!ok) { status.className = 'status bad'; status.textContent = 'Fix the fields marked in red.'; return; }
    if (form.elements.website.value) return; // bot trap
    if (cfg.open === false) { status.className = 'status bad'; status.textContent = 'Applications are closed.'; return; }
    if (!cfg.sheetEndpoint) { status.className = 'status bad'; status.textContent = 'Applications open soon. Check back shortly.'; return; }
    const data = {
      collection: cfg.name, slug: cfg.slug,
      wallet: form.elements.wallet.value.trim(),
      x: form.elements.x.value.trim().replace(/^@/, ''),
      discord: XL ? '' : auth ? auth.user.username : form.elements.discord.value.trim(),
      session: auth && auth.session || '',
      answer: form.elements.answer.value.trim(),
      piece: piece ? piece.name : '', pieceId: piece ? piece.id || '' : '', traits: piece ? JSON.stringify(piece.traits || {}) : '',
      token: dcToken(), tasks: progress.tasks || {}, progress: gameProgress,
      page: location.href.split('#')[0]
    };
    const btn = $('#submit'); btn.dataset.label = btn.dataset.label || btn.textContent; btn.disabled = true; btn.textContent = 'Sending…';
    try {
      // text/plain keeps this a "simple" request, so Google Apps Script answers without a CORS preflight
      const res = await fetch(cfg.sheetEndpoint, { method: 'POST', body: JSON.stringify(data) });
      const out = await res.json().catch(() => ({ ok: res.ok }));
      if (!out.ok) {
        if (out.code === 'discord_reauth') logout(true);
        if (out.code === 'discord_token') { req.check = { needToken: true }; drawAll(); }
        throw new Error(out.error || 'Something went wrong');
      }
      localStorage.setItem(applied, '1'); setTimeout(addReplay, 0);
      if (out.application) { standing.application = out.application; drawAll(); }
      status.textContent = 'Application received.';
      showDone();
      if (!STEPS) $('#done').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      status.className = 'status bad';
      status.textContent = err.message === 'Failed to fetch' ? 'Network problem, try again.' : err.message;
    } finally { btn.textContent = btn.dataset.label; btn.disabled = !!standing.application; }
  });

  startAccount();

  // games can report how far the player got (e.g. "Tier 2 · Hard · 7 of 8 caught"); it shows on the form and goes with it
  let gameProgress = progress.hunt || '';
  function showProgress() {
    if (!gameProgress) return;
    let n = $('#game-progress');
    if (!n) { n = el('p', 'hint game-progress'); n.id = 'game-progress'; form.insertBefore(n, form.firstChild); }
    n.innerHTML = '<b>' + (cfg.slug === 'oddlings' ? 'Your shifts' : 'Your hunt') + ':</b> <span></span>'; n.lastChild.textContent = gameProgress;
  }
  // ---------- "my file": the applicant's X picture and application details, styled differently on each site ----------
  const FILE = {
    oddlings: { head: 'Ward 13 · Staff file', band: 'Night watch · Clearance', stamp: 'Classified ***Do not issue***', sep: '*'.repeat(28),
      rows: [['Full name', 'name'], ['Position', 'role'], ['Status', 'status'], '-', ['X account', 'age'], ['Shifts', 'game'], ['Patient file', 'char'], '-', ['Wallet', 'wallet'], ['Filed', 'filed']], role: 'Night watch applicant' },
    grimkin: { head: 'Hunter’s record', band: 'Crypt clearance', stamp: 'Property of the crypt', sep: '✝ ✝ ✝',
      rows: [['Hunter', 'name'], ['Standing', 'status'], ['Hunt', 'game'], ['Bound Grimkin', 'char'], '-', ['X account', 'age'], ['Wallet', 'wallet'], ['Signed', 'filed']] },
    freqos: { head: 'Wanted', band: 'For the whitelist', stamp: 'Reward: a Freqo', sep: '— ★ —',
      rows: [['Alias', 'name'], ['Status', 'status'], ['Rides with', 'char'], ['Wallet', 'wallet'], ['On X for', 'age'], ['Posted', 'filed']] },
    glyphs: { head: '> decode applicant', band: 'signal strength', stamp: 'end of transmission', sep: '-'.repeat(30), term: true,
      rows: [['handle', 'name'], ['status', 'status'], ['glyph', 'char'], ['wallet', 'wallet'], ['x_age', 'age'], ['logged', 'filed']] },
    afterbots: { head: 'Unit registration', band: 'Assembly clearance', stamp: 'Factory record · Do not remove', sep: '▮▮▮▮▮▮▮▮▮▮▮▮',
      rows: [['Operator', 'name'], ['Status', 'status'], ['Assigned bot', 'char'], ['Wallet', 'wallet'], ['X account', 'age'], ['Logged', 'filed']] },
    'ink-pups': { head: 'Kennel ledger', band: 'Entry', stamp: 'Recorded in ink', sep: '— ✦ —',
      rows: [['Name', 'name'], ['Status', 'status'], ['Hound', 'char'], ['Wallet', 'wallet'], ['X account', 'age'], ['Applied', 'filed']] }
  };
  const FILE_STATUS = { 'Under review': ['wait', 'In progress'], 'Whitelisted': ['good', 'Whitelisted'], 'GTD': ['good', 'Selected · GTD'], 'FCFS': ['good', 'Selected · FCFS'], 'Waitlist': ['wait', 'Waitlist'], 'Not selected': ['bad', 'Not selected'] };
  let fileBox = null;
  function openFile() {
    if (!auth) { const t = $('#tasks'); if (t && !t.hidden) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const F = FILE[slug] || FILE.freqos, a = standing.application, u = auth.user;
    const items = reqItems(), join = items.filter((i) => i.id === 'follow' || i.id === 'post');
    const steps = [true, join.length > 0 && join.every((i) => i.ok === true), !!(progress.charPost && progress.charPost.url), !!a];
    const level = steps.filter(Boolean).length;
    const st = a ? (FILE_STATUS[a.status] || FILE_STATUS['Under review']) : ['none', level >= 3 ? 'Ready to submit' : 'In progress'];
    const when = a && a.at ? new Date(a.at) : null;
    let h = 2166136261; for (const c of slug + u.username.toLowerCase()) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const vals = {
      name: '@' + u.username, role: F.role || '', status: st[1],
      age: u.ageDays != null ? u.ageDays + ' days' : u.old ? 'Years' : '—',
      game: GAME ? (gameProgress || (progress.passed ? 'Passed' : 'Not played yet')) : '',
      char: piece ? piece.name : 'Not chosen yet',
      wallet: a && a.wallet ? (a.wallet.length > 20 ? a.wallet.slice(0, 10) + '…' + a.wallet.slice(-6) : a.wallet) : 'Not submitted',
      filed: when ? when.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : 'Not yet'
    };
    if (!fileBox) {
      fileBox = el('div', 'file-wrap'); fileBox.hidden = true; document.body.appendChild(fileBox);
      fileBox.addEventListener('click', (e) => { if (e.target === fileBox || e.target.closest('.file-x')) closeFile(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !fileBox.hidden) closeFile(); });
    }
    fileBox.innerHTML = '<article class="file file-' + slug + (F.term ? ' file-term' : '') + '" role="dialog" aria-modal="true">'
      + '<button class="file-x" type="button" aria-label="Close">×</button>'
      + '<p class="file-head"></p><div class="file-pics"><img class="file-pic" alt=""><img class="file-char" alt="" hidden></div>'
      + '<p class="file-band"><span></span><b></b><em></em></p><p class="file-name"></p><p class="file-stamp"></p><dl class="file-rows"></dl>'
      + '<p class="file-state"></p><p class="file-no"></p></article>';
    const f = fileBox.firstChild;
    f.querySelector('.file-head').textContent = F.head;
    f.querySelector('.file-pic').src = avatar(u);
    if (piece) { const ci = f.querySelector('.file-char'); ci.src = svgUrl(piece.svgStatic || piece.svg); ci.hidden = false; }
    f.querySelector('.file-band span').textContent = F.band; f.querySelector('.file-band b').textContent = level + '/4';
    f.querySelector('.file-band em').textContent = '**' + slug.slice(0, 3).toUpperCase();
    f.querySelector('.file-name').textContent = u.username;
    f.querySelector('.file-stamp').textContent = F.stamp;
    const dl = f.querySelector('.file-rows');
    F.rows.forEach((r) => {
      if (r === '-') { const s = el('div', 'file-sep'); s.textContent = F.sep; dl.appendChild(s); return; }
      if (!vals[r[1]]) return;
      const d = el('div', 'file-row' + (r[1] === 'status' ? ' st-' + st[0] : ''), '<dt></dt><dd></dd>');
      d.firstChild.textContent = r[0]; d.lastChild.textContent = vals[r[1]]; dl.appendChild(d);
    });
    const state = f.querySelector('.file-state'); state.textContent = st[1]; state.className = 'file-state st-' + st[0];
    f.querySelector('.file-no').textContent = 'No. ' + String(h % 10000).padStart(4, '0') + '-' + String((h >>> 14) % 1000).padStart(3, '0');
    fileBox.hidden = false; document.body.classList.add('tv-lock');
    f.querySelector('.file-x').focus();
  }
  function closeFile() { fileBox.hidden = true; document.body.classList.remove('tv-lock'); }
  function reportProgress(text) { gameProgress = String(text || ''); showProgress(); saveProgress({ hunt: gameProgress }); if (STEPS && !auth) drawReqs(); }
  showProgress();
  // the character art loads after this file: redraw the steps once it's there so the character picker shows
  addEventListener('load', () => { if (STEPS) drawAll(); if (WL.locked) heroReplay(); });
  // phones keep the page for up to 10 minutes (and longer in the back/forward cache), so a fix could take a while to arrive.
  // Check the live page's build id on open and whenever the tab comes back, and reload onto the new one, never mid-game.
  (function freshness() {
    const mine = (document.querySelector('meta[name="wl-build"]') || {}).content;
    if (!mine || location.protocol === 'file:') return;
    const check = () => {
      if (document.documentElement.matches('.nw-full, .gk-full')) return; // playing full screen: leave it alone
      fetch(location.pathname, { cache: 'no-store' }).then((r) => r.text()).then((t) => {
        const live = (t.match(/name="wl-build" content="(\w+)"/) || [])[1];
        if (!live || live === mine || sessionStorage.getItem('wl-build-tried') === live) return;
        sessionStorage.setItem('wl-build-tried', live); location.reload();
      }).catch(() => {});
    };
    setTimeout(check, 1500);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    addEventListener('pageshow', (e) => { if (e.persisted) check(); });
  })();

  // signed out because the login ran out (same device): sign straight back in with the post they already made
  setTimeout(() => { const x = progress.x || {}; if (XL && !auth && x.verified && x.handle && x.post) verifyX(null, x.post); }, 900);
  try { if (sessionStorage.getItem('wl-synced')) { sessionStorage.removeItem('wl-synced'); setTimeout(() => toast('Welcome back: picked up where you left off.'), 900); } } catch (e) { /* */ }

  window.WL = { cfg, openFile: () => openFile(), done, viewTraits, tappable, changeCharacter, current: () => piece, progress: reportProgress, huntText: () => gameProgress, addReplay, unseal,
    saveGame: (g) => saveProgress({ game: g ? Object.assign({}, g, { at: Date.now() }) : null }), savedGame: () => progress.game || null, toast, svgUrl, pretty, rnd, el, stage: $('#stage'), hint: $('#play-hint'), onReplay: null };
})();
