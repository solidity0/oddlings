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

  function done(p) {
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
    setTimeout(() => $('#pass').scrollIntoView({ behavior: 'smooth', block: 'start' }), 350);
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

  // ---------- application form ----------
  const form = $('#apply-form'), status = $('#status');
  const rules = {
    wallet: (v) => (/^[A-Za-z0-9:._-]{20,120}$/.test(v) ? '' : 'Paste a full wallet address (no spaces).'),
    x: (v) => (/^@?[A-Za-z0-9_]{1,15}$/.test(v) ? '' : 'Use your X handle, like @name (letters, numbers, _).'),
    discord: (v) => (/^[A-Za-z0-9_.]{2,32}(#\d{4})?$/.test(v) ? '' : 'Use your Discord username (2–32 letters, numbers, _ or .).'),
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
  if (localStorage.getItem(applied)) {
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
      discord: form.elements.discord.value.trim(),
      answer: form.elements.answer.value.trim(),
      piece: piece.name, pieceId: piece.id || '', traits: JSON.stringify(piece.traits || {}),
      page: location.href.split('#')[0]
    };
    const btn = $('#submit'); btn.dataset.label = btn.dataset.label || btn.textContent; btn.disabled = true; btn.textContent = 'Sending…';
    try {
      // text/plain keeps this a "simple" request, so Google Apps Script answers without a CORS preflight
      const res = await fetch(cfg.sheetEndpoint, { method: 'POST', body: JSON.stringify(data) });
      const out = await res.json().catch(() => ({ ok: res.ok }));
      if (!out.ok) throw new Error(out.error || 'Something went wrong');
      localStorage.setItem(applied, '1');
      status.textContent = 'Application received.';
      showDone();
      $('#done').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      status.className = 'status bad';
      status.textContent = err.message === 'Failed to fetch' ? 'Network problem, try again.' : err.message;
    } finally { btn.disabled = false; btn.textContent = btn.dataset.label; }
  });

  window.WL = { cfg, done, toast, svgUrl, pretty, rnd, el, stage: $('#stage'), hint: $('#play-hint'), onReplay: null };
})();
