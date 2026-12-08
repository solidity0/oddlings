/* Oddlings hero: round oddling stickers around the title that lean toward your pointer. */
(function () {
  const G = window.InkGen, art = document.getElementById('hero-art'), seed = WL.rnd() % 1000000;
  const spots = [[2, 8, -12], [84, 4, 10], [-1, 74, 8], [87, 72, -9]];
  const els = spots.map(([x, y, r], i) => {
    const idx = 11 + i * 17, p = G.generatePiece(idx, seed, 'any', { animate: true });
    const s = WL.el('div', 'sticker'); s.style.cssText = `left:${x}%;top:${y}%;--r:${r}deg;transform:rotate(${r}deg)`;
    const img = WL.el('img'); img.alt = ''; img.src = WL.svgUrl(p.svg); s.appendChild(img); art.appendChild(s);
    return s;
  });
  addEventListener('pointermove', (e) => {
    els.forEach((s) => {
      const r = s.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const a = Math.atan2(dy, dx), k = Math.min(10, Math.hypot(dx, dy) / 40);
      s.style.transform = `rotate(${s.style.getPropertyValue('--r')}) translate(${Math.cos(a) * k}px,${Math.sin(a) * k}px)`;
    });
  });
})();
