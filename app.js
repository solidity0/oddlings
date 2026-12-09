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

  function done(p, opts) {
    opts = opts || {};
    piece = p;
    freeUrls();
    $('#pass-img').src = svgUrl(p.svg);
    $('#pass-name').textContent = p.name;
    const list = $('#pass-traits'); list.innerHTML = '';
    Object.entries(p.traits || {}).slice(0, 12).forEach(([k, v]) => {
      if (v == null || v === '' || v === 'none') return;
      const li = el('li'); li.innerHTML = '<b></b><span></span>';
      li.firstChild.textContent = pretty(k.replace(/([a-z])([A-Z])/g, '$1 $2')); li.lastChild.textContent = pretty(v);
      list.appendChild(li);
    });
    $('#pass').hidden = false;
    fitArt();
    $('#apply').hidden = false; // the form only appears once the game is passed
    $('#apply').classList.remove('locked');
    $('.pass-art').classList.remove('pop'); void $('.pass-art').offsetWidth; $('.pass-art').classList.add('pop');
    if (!opts.restored) {
      setTimeout(() => $('#pass').scrollIntoView({ behavior: 'smooth', block: 'start' }), 350);
      saveProgress({ passed: true, piece: { name: p.name, id: p.id || '', svg: p.svg, svgStatic: p.svgStatic && p.svgStatic !== p.svg ? p.svgStatic : '', traits: p.traits || {} } });
    }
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

  $('#replay').addEventListener('click', () => {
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
  $('#save-png').addEventListener('pointerdown', () => { if (piece && !pngReady) pngReady = pngBlob(piece.svgStatic || piece.svg, 1200); });
  $('#save-png').addEventListener('click', async () => {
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
  const dcOn = !!cfg.discordClientId, slug = cfg.slug || 'site';
  const AUTH = 'wl-discord', PROG = 'wl-progress-' + slug;
  const readJSON = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  let auth = dcOn ? readJSON(AUTH) : null;
  if (auth && auth.exp && auth.exp < Date.now()) { auth = null; localStorage.removeItem(AUTH); }
  let progress = readJSON(PROG) || {};
  const standing = { application: null, member: auth ? auth.member : null };
  const call = async (body) => {
    const res = await fetch(cfg.sheetEndpoint, { method: 'POST', body: JSON.stringify(Object.assign({ slug, collection: cfg.name }, body)) });
    return res.json();
  };
  const DC_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.3a18 18 0 0 0-5.6 0L8.6 3a19.5 19.5 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.8 19.8 0 0 0 6 3l1.3-2a12.8 12.8 0 0 1-2-1l.5-.4a14 14 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.7 19.7 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.7ZM8 15.4c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.6 8 10.6s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>';
  const avatar = (u) => u.avatar ? 'https://cdn.discordapp.com/avatars/' + u.id + '/' + u.avatar + '.png?size=96'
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
    try {
      if (cfg.sheetEndpoint) {
        const out = await call({ action: 'login', token, server: cfg.discordServerId || '' });
        if (!out.ok) throw new Error(out.error);
        auth = { session: out.session, user: out.user, member: out.member, exp: Date.now() + 89 * 864e5 };
        standing.application = out.application; standing.member = out.member;
        mergeProgress(out.progress);
      } else {
        // no backend yet: read the profile straight from Discord, keep everything on this device
        const res = await fetch('https://discord.com/api/v10/users/@me', { headers: { Authorization: 'Bearer ' + token } });
        if (!res.ok) throw new Error('Could not read your Discord profile.');
        const u = await res.json();
        auth = { session: '', user: { id: u.id, username: u.username, name: u.global_name || u.username, avatar: u.avatar || '' }, member: null, exp: Date.now() + 6 * 864e5 };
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
    drawAll();
    if (expired) toast('Your Discord login expired. Connect again.');
  }

  // ----- progress: game passed, the chosen piece, and the form draft -----
  function mergeProgress(remote) {
    if (!remote) return;
    if (!progress.passed && remote.passed) progress = Object.assign({}, remote, { draft: Object.assign({}, remote.draft, progress.draft) });
    else progress.draft = Object.assign({}, remote.draft, progress.draft);
    localStorage.setItem(PROG, JSON.stringify(progress));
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
  if (dcOn) $('.top').appendChild(topBtn);
  topBtn.addEventListener('click', () => (auth ? $('#me').scrollIntoView({ behavior: 'smooth', block: 'start' }) : connect('#me')));
  $('#me-out').addEventListener('click', () => { logout(); toast('Logged out'); });

  const STATUS = {
    'Whitelisted': ['good', "You're on the list", 'Your wallet is whitelisted. See you at mint.'],
    'Waitlist': ['wait', 'Waitlist', "You're next in line if a spot opens up."],
    'Not selected': ['bad', 'Not selected this time', 'Thanks for playing. Keep an eye on our Discord for the next round.'],
    'Under review': ['wait', 'Under review', cfg.resultsDate ? 'Results come out ' + cfg.resultsDate + '. Log in here any time to check.' : 'Log in here any time to check. Your status updates as soon as the list is out.']
  };
  function drawMe() {
    const me = $('#me');
    me.hidden = !auth;
    if (!auth) return;
    const u = auth.user, a = standing.application;
    $('#me-av').src = avatar(u);
    $('#me-name').textContent = u.name;
    $('#me-user').textContent = '@' + u.username;
    const sv = $('#me-server');
    sv.hidden = standing.member == null;
    sv.className = 'me-server ' + (standing.member ? 'in' : 'out');
    sv.innerHTML = standing.member ? 'In the Discord server' : cfg.discordUrl ? '<a href="' + esc(cfg.discordUrl) + '" target="_blank" rel="noopener">Join the Discord server</a>' : 'Not in the Discord server yet';
    let st;
    if (a) st = STATUS[a.status] || STATUS['Under review'];
    else if (!cfg.sheetEndpoint) st = ['wait', 'Applications open soon', 'Your progress is saved on this device until then.'];
    else st = ['none', 'Not applied yet', progress.passed ? 'Your game is passed. Finish the application to get on the list.' : 'Pass the game, then apply.'];
    $('#me-status').className = 'me-status ' + st[0];
    $('#me-status').innerHTML = '<b>' + esc(st[1]) + '</b><span>' + esc(st[2]) + '</span>';
    const step = (ok, text) => '<li class="' + (ok ? 'ok' : '') + '">' + text + '</li>';
    $('#me-steps').innerHTML =
      step(true, 'Discord connected') +
      step(progress.passed, progress.passed ? 'Game passed' : 'Game not passed yet') +
      step(!!(progress.piece || a), progress.piece ? 'Chosen: ' + esc(progress.piece.name) : a && a.piece ? 'Chosen: ' + esc(a.piece) : 'No piece chosen yet') +
      step(!!a, a ? 'Applied ' + new Date(a.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Application not sent');
    const go = $('#me-go');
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
    if (!dcOn) return;
    topBtn.innerHTML = auth ? '<img alt="" src="' + esc(avatar(auth.user)) + '"><span>' + esc(auth.user.name) + '</span>' : DC_ICON + '<span>' + esc(document.body.dataset.dcLogin || 'Log in') + '</span>';
    topBtn.title = auth ? 'Your spot' : 'Log in with Discord to check your spot';
  }
  function lockForm() {
    const a = standing.application;
    if (!a) return;
    form.querySelectorAll('input,textarea,button').forEach((x) => { x.disabled = true; });
    status.className = 'status';
    status.textContent = 'You applied with this Discord on ' + new Date(a.at).toLocaleDateString() + '. Your status is at the top of the page.';
    showDone();
  }
  function drawAll() { drawTop(); drawMe(); drawField(); if (!auth || !standing.application) form.querySelectorAll('input,textarea,button').forEach((x) => { x.disabled = false; }); lockForm(); }

  // keep the form draft as they type (everything but the bot trap)
  let draftT = 0;
  form.addEventListener('input', () => {
    clearTimeout(draftT);
    draftT = setTimeout(() => saveProgress({ draft: { wallet: form.elements.wallet.value, x: form.elements.x.value, answer: form.elements.answer.value } }), 600);
  });
  function restore() {
    const d = progress.draft || {};
    ['wallet', 'x', 'answer'].forEach((k) => { if (d[k] && !form.elements[k].value) form.elements[k].value = d[k]; });
    if (progress.passed && progress.piece && !piece) {
      try { done(progress.piece, { restored: true }); } catch (e) { /* old save from an older build */ }
    }
  }

  async function startAccount() {
    const returned = await finishLogin();
    restore(); drawAll();
    if (returned && auth) setTimeout(() => $(location.hash || '#me').scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
    // refresh where they stand (status can change any time the list is updated)
    if (!returned && auth && auth.session && cfg.sheetEndpoint) {
      try {
        const out = await call({ action: 'me', session: auth.session });
        if (out.ok) { standing.application = out.application; mergeProgress(out.progress); restore(); drawAll(); }
        else if (out.code === 'discord_reauth') logout(true);
      } catch (e) { /* offline: show what we have */ }
    }
  }

  // ---------- application form ----------
  const rules = {
    wallet: (v) => (/^[A-Za-z0-9:._-]{20,120}$/.test(v) ? '' : 'Paste a full wallet address (no spaces).'),
    x: (v) => (/^@?[A-Za-z0-9_]{1,15}$/.test(v) ? '' : 'Use your X handle, like @name (letters, numbers, _).'),
    discord: (v) => (dcOn ? (auth ? '' : 'Connect your Discord.') : /^[A-Za-z0-9_.]{2,32}(#\d{4})?$/.test(v) ? '' : 'Use your Discord username (2–32 letters, numbers, _ or .).'),
    answer: (v) => (v.length >= 10 ? '' : 'Tell us a little more (at least 10 characters).')
  };
  function check(name) {
    const input = form.elements[name], v = input.value.trim(), msg = rules[name](v);
    input.classList.toggle('bad', !!msg);
    form.querySelector('.err[data-for="' + name + '"]').textContent = msg;
    return !msg;
  }
  Object.keys(rules).forEach((n) => form.elements[n].addEventListener('blur', () => { if (form.elements[n].value) check(n); }));

  function showDone() {
    $('#done').hidden = false;
    const text = 'I just applied for the ' + (cfg.name || '') + ' whitelist. ' + location.href.split('#')[0];
    $('#share-x').href = 'https://x.com/intent/post?text=' + encodeURIComponent(text);
  }
  if (localStorage.getItem(applied) && !dcOn) {
    showDone();
    status.textContent = 'You already applied from this device.';
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.className = 'status'; status.textContent = '';
    if (!piece) { status.textContent = 'Play first to get your piece.'; return; }
    const ok = Object.keys(rules).map(check).every(Boolean);
    if (!ok) { status.className = 'status bad'; status.textContent = 'Fix the fields marked in red.'; return; }
    if (form.elements.website.value) return; // bot trap
    if (cfg.open === false) { status.className = 'status bad'; status.textContent = 'Applications are closed.'; return; }
    if (!cfg.sheetEndpoint) { status.className = 'status bad'; status.textContent = 'Applications open soon. Check back shortly.'; return; }
    const data = {
      collection: cfg.name, slug: cfg.slug,
      wallet: form.elements.wallet.value.trim(),
      x: form.elements.x.value.trim().replace(/^@/, ''),
      discord: auth ? auth.user.username : form.elements.discord.value.trim(),
      session: auth && auth.session || '',
      answer: form.elements.answer.value.trim(),
      piece: piece.name, pieceId: piece.id || '', traits: JSON.stringify(piece.traits || {}),
      page: location.href.split('#')[0]
    };
    const btn = $('#submit'); btn.dataset.label = btn.dataset.label || btn.textContent; btn.disabled = true; btn.textContent = 'Sending…';
    try {
      // text/plain keeps this a "simple" request, so Google Apps Script answers without a CORS preflight
      const res = await fetch(cfg.sheetEndpoint, { method: 'POST', body: JSON.stringify(data) });
      const out = await res.json().catch(() => ({ ok: res.ok }));
      if (!out.ok) { if (out.code === 'discord_reauth') logout(true); throw new Error(out.error || 'Something went wrong'); }
      localStorage.setItem(applied, '1');
      if (out.application) { standing.application = out.application; drawMe(); lockForm(); }
      status.textContent = 'Application received.';
      showDone();
      $('#done').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      status.className = 'status bad';
      status.textContent = err.message === 'Failed to fetch' ? 'Network problem, try again.' : err.message;
    } finally { btn.textContent = btn.dataset.label; btn.disabled = !!standing.application; }
  });

  startAccount();

  window.WL = { cfg, done, toast, svgUrl, pretty, rnd, el, stage: $('#stage'), hint: $('#play-hint'), onReplay: null };
})();
