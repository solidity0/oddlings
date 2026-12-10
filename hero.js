/* Oddlings hero: a bank of four CCTV monitors on Ward 13. Feeds drop to static now and then,
   and when the picture comes back the patient has moved. */
(function () {
  const G = window.InkGen, art = document.getElementById('hero-art'), seed = WL.rnd() % 1000000;
  const items = [];
  const cams = [0, 1, 2, 3].map((i) => {
    const p = G.generatePiece(21 + i * 13, seed, 'any', { animate: true });
    items.push({ name: 'Patient #' + p.index, sub: 'CAM 0' + (i + 1), svg: p.svg, traits: p.traits, rarity: p.rarity });
    const c = WL.el('div', 'cctv'); const img = WL.el('img'); img.alt = ''; img.src = WL.svgUrl(p.svg);
    const label = WL.el('span'); label.textContent = 'CAM 0' + (i + 1); const time = WL.el('time');
    c.append(img, label, time); art.appendChild(c); WL.tappable(c, () => [items, i]);
    return { c, img, time };
  });
  WL.gen = G;
  WL.pool = (n) => Array.from({ length: n }, () => { const idx = 1 + (WL.rnd() % 4000), p = G.generatePiece(idx, seed, 'any', { animate: true }), still = G.generatePiece(idx, seed, 'any', { animate: false });
    return { name: G.characterName(idx, seed), sub: 'Patient #' + String(idx).padStart(4, '0'), id: seed + ':' + idx, svg: p.svg, svgStatic: still.svg, traits: p.traits, rarity: p.rarity }; });
  const move = (k) => { const s = 0.7 + Math.random() * 0.5; k.img.style.transform = `translate(${(Math.random() - 0.5) * 50}%,${(s - 0.7) * 30}%) scale(${s})`; };
  cams.forEach(move);
  setInterval(() => {
    const d = new Date(), t = '03:' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0') + ' AM';
    cams.forEach((k) => { k.time.textContent = t; });
  }, 1000);
  setInterval(() => {
    const k = cams[Math.floor(Math.random() * cams.length)];
    k.c.classList.add('fuzz');
    setTimeout(() => { move(k); k.c.classList.remove('fuzz'); }, 250 + Math.random() * 300);
  }, 1600);
})();
