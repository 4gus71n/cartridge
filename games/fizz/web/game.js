// Fizz renderer: 13-px bubbles on a pixel canvas (games/DESIGN.md). Rules in logic.js (units = bubble diameters).
(() => {
  const T = {
    en: { level: 'Level', score: 'Score', won: 'Cleared!', wonText: 'Not a bubble left.', next: 'Next level',
      lost: 'Overflow', lostText: 'The bubbles reached the line.', retry: 'Try again' },
    es: { level: 'Nivel', score: 'Puntos', won: '¡Limpio!', wonText: 'No quedó ni una burbuja.', next: 'Siguiente nivel',
      lost: 'Desborde', lostText: 'Las burbujas llegaron a la línea.', retry: 'Reintentar' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  const { C, RAMPS } = Pixel;
  const U = 13, BR = 6; // pixels per unit, bubble sprite radius
  const RAMP = ['red', 'gold', 'green', 'blue', 'purple', 'orange'].map(k => RAMPS[k]);
  const BUB = RAMP.map(r => Pixel.sphere(BR, r, 3)), BUB_S = RAMP.map(r => Pixel.sphere(4, r, 3));
  const $ = id => document.getElementById(id);
  const cv = $('c'), g = cv.getContext('2d'), fx = Pixel.particles();
  cv.width = Logic.W * U; cv.height = Math.ceil(Logic.H * U); g.imageSmoothingEnabled = false;
  let level = +localStorage.getItem('fizz.level') || 1, total = +localStorage.getItem('fizz.total') || 0;
  let s, aim = null, flying = null, falling = [], texts = [], last = 0, downAt = null;
  const NEXT = [Logic.SHOOTER[0] + 1.6, Logic.SHOOTER[1] + 0.15];

  function start() {
    s = Logic.create(level, level * 131 + 7);
    $('level').textContent = level; $('score').textContent = total; $('over').hidden = true;
    flying = null; falling = []; texts = []; fit();
  }
  function fit() {
    const box = $('board').getBoundingClientRect(), k = Math.min((box.width - 16) / cv.width, (box.height - 12) / cv.height);
    cv.style.width = cv.width * k + 'px'; cv.style.height = cv.height * k + 'px';
  }
  const P = v => Math.round(v * U);
  const bubble = (x, y, c, small) => { const img = small ? BUB_S[c] : BUB[c], r = small ? 4 : BR; g.drawImage(img, P(x) - r, P(y) - r); };

  function toWorld(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * Logic.W, (e.clientY - r.top) / r.height * cv.height / U]; }
  function angleTo(e) { const [x, y] = toWorld(e); return Math.max(-1.35, Math.min(1.35, Math.atan2(x - Logic.SHOOTER[0], Logic.SHOOTER[1] - y))); }
  const near = (e, [x, y], d) => { const [wx, wy] = toWorld(e); return Math.hypot(wx - x, wy - y) < d; };

  function fire(angle) {
    const { path, cell } = Logic.trace(s, angle);
    if (!cell) return;
    const segs = []; let len = 0;
    for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); segs.push(d); len += d; }
    flying = { path, segs, len, d: 0, cell, color: s.current, bounced: 0 };
    Juice.sfx('whoosh', { volume: 0.6 }); Juice.haptic('light');
  }

  function land() {
    const { cell, color } = flying; flying = null;
    const res = Logic.place(s, cell[0], cell[1], color), [x, y] = Logic.pos(s, ...cell);
    if (res.popped.length) {
      res.popped.forEach(([r, c, col], i) => setTimeout(() => {
        const [bx, by] = Logic.pos(s, r, c);
        fx.burst(P(bx), P(by), [RAMP[col][2], RAMP[col][3], C.white], 8, 50);
        Juice.sfx('pop', { pitch: 1 + i * 0.07, volume: 0.7 });
      }, i * 45));
      falling.push(...res.dropped.map(([r, c, col]) => { const [fx_, fy] = Logic.pos(s, r, c); return { x: fx_, y: fy, vx: (Math.random() - 0.5) * 3, vy: -2 - Math.random() * 2, col }; }));
      const gain = res.popped.length * 10 + res.dropped.length * 20 * Math.max(1, res.dropped.length - 2);
      texts.push({ x: P(x), y: P(y) - 8, str: '+' + gain, c: res.dropped.length ? C.gold : C.white, life: 0.9 });
      Juice.haptic(res.dropped.length ? 'success' : 'medium');
      if (res.dropped.length) setTimeout(() => Juice.sfx('coin'), 200);
    } else { Juice.sfx('tap', { pitch: 0.7 }); Juice.haptic('light'); }
    if (res.pushed) { Juice.sfx('hit', { volume: 0.6 }); Juice.shake(cv, 10); Juice.haptic('heavy'); }
    $('score').textContent = total + s.score; Juice.punch($('score'));
    if (Logic.cleared(s)) setTimeout(() => over(true), 600);
    else if (Logic.lost(s)) setTimeout(() => over(false), 300);
  }

  function over(won) {
    if (won) {
      total += s.score; level++; localStorage.setItem('fizz.level', level); localStorage.setItem('fizz.total', total); Juice.sfx('win'); Juice.haptic('success');
      for (let i = 0; i < 4; i++) setTimeout(() => fx.burst(cv.width * (0.2 + 0.2 * i), cv.height * 0.3, RAMP.map(r => r[2]), 24, 80), i * 120);
    } else { Juice.sfx('lose'); Juice.haptic('error'); Juice.shake(cv, 14); }
    $('overTitle').textContent = won ? t.won : t.lost;
    $('overText').textContent = won ? t.wonText : t.lostText;
    $('go').textContent = won ? t.next : t.retry;
    $('over').hidden = false;
  }

  function draw(now, dt) {
    g.fillStyle = C.black; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = C.ink; for (let y = 0; y < cv.height; y += 4) for (let x = (y >> 2) % 2 * 2; x < cv.width; x += 4) g.fillRect(x, y, 1, 1); // dot grid
    g.fillStyle = C.navy; g.fillRect(0, 0, 1, cv.height); g.fillRect(cv.width - 1, 0, 1, cv.height); g.fillRect(0, 0, cv.width, 1);
    const lineY = P((Logic.LOSE_ROW - 1) * Logic.ROW_H); // a bubble reaching this row loses
    g.fillStyle = (now / 500 | 0) % 2 && s.grid[Logic.LOSE_ROW - 2].some(v => v >= 0) ? C.white : C.red;
    for (let x = 0; x < cv.width; x += 4) g.fillRect(x, lineY, 2, 1);
    s.grid.forEach((row, r) => row.forEach((v, c) => { if (v >= 0) bubble(...Logic.pos(s, r, c), v); }));
    if (aim !== null && !flying) { // aim dots, first bounce only
      const { path } = Logic.trace(s, aim);
      g.fillStyle = C.white;
      for (let i = 1; i < Math.min(path.length, 3); i++) {
        const [ax, ay] = path[i - 1], [bx, by] = path[i], n = Math.hypot(bx - ax, by - ay) / 0.4;
        for (let j = 1; j < n; j++) if ((j + (now / 80 | 0)) % 2) g.fillRect(P(ax + (bx - ax) * j / n), P(ay + (by - ay) * j / n), 1, 1);
      }
    }
    if (flying) {
      flying.d = Math.min(flying.len, flying.d + 26 * dt);
      let d = flying.d, i = 0;
      while (i < flying.segs.length - 1 && d > flying.segs[i]) { d -= flying.segs[i]; i++; }
      if (i > flying.bounced) { flying.bounced = i; Juice.sfx('tap', { pitch: 1.5, volume: 0.5 }); }
      const [ax, ay] = flying.path[i], [bx, by] = flying.path[i + 1], f = flying.segs[i] ? d / flying.segs[i] : 1;
      bubble(ax + (bx - ax) * f, ay + (by - ay) * f, flying.color);
      if (flying.d >= flying.len) land();
    }
    falling = falling.filter(b => { b.vy += 30 * dt; b.x += b.vx * dt; b.y += b.vy * dt; bubble(b.x, b.y, b.col); return b.y < Logic.H + 1; });
    // launcher: a stepped pixel base under the current bubble
    const [sx, sy] = Logic.SHOOTER;
    g.fillStyle = C.gray; g.fillRect(P(sx) - 9, P(sy) + 5, 19, 3); g.fillStyle = C.silver; g.fillRect(P(sx) - 7, P(sy) + 4, 15, 1);
    if (!flying) bubble(sx, sy, s.current);
    bubble(...NEXT, s.next, true);
    fx.draw(g);
    for (const tx of texts) Pixel.text(g, tx.str, Math.round(tx.x - Pixel.textWidth(tx.str) / 2), Math.round(tx.y), 1, tx.c);
  }

  function frame(now) {
    const dt = Math.min(0.033, (now - (last || now)) / 1000); last = now;
    fx.step(dt); texts = texts.filter(tx => { tx.y -= 14 * dt; return (tx.life -= dt) > 0; });
    draw(now, dt);
    requestAnimationFrame(frame);
  }

  // Aim by dragging from anywhere; a tap (no drag) on the launcher or the next bubble swaps them.
  cv.addEventListener('pointerdown', e => {
    if (flying || !$('over').hidden) return;
    cv.setPointerCapture(e.pointerId);
    downAt = [e.clientX, e.clientY, near(e, Logic.SHOOTER, 0.9) || near(e, NEXT, 0.8)];
    aim = downAt[2] ? null : angleTo(e);
  });
  cv.addEventListener('pointermove', e => {
    if (!downAt) return;
    if (Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 12) downAt[2] = false;
    if (!downAt[2]) aim = angleTo(e);
  });
  cv.addEventListener('pointerup', e => {
    if (!downAt) return;
    const tap = downAt[2]; downAt = null; aim = null;
    if (tap) { Logic.swap(s); Juice.sfx('tap'); Juice.haptic('light'); } else fire(angleTo(e));
  });
  cv.addEventListener('pointercancel', () => { aim = null; downAt = null; });
  $('go').onclick = () => { Juice.sfx('whoosh'); start(); };
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  addEventListener('resize', fit);
  start(); requestAnimationFrame(frame);
})();
