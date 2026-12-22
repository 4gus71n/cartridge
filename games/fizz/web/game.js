(() => {
  const T = {
    en: { level: 'Level', score: 'Score', won: 'Cleared!', wonText: 'Not a bubble left.', next: 'Next level',
      lost: 'Overflow', lostText: 'The bubbles reached the line.', retry: 'Try again' },
    es: { level: 'Nivel', score: 'Puntos', won: '¡Limpio!', wonText: 'No quedó ni una burbuja.', next: 'Siguiente nivel',
      lost: 'Desborde', lostText: 'Las burbujas llegaron a la línea.', retry: 'Reintentar' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  const COLORS = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#9b5de5', '#f78c3b'];
  const $ = id => document.getElementById(id);
  const cv = $('c'), g = cv.getContext('2d');
  let level = +localStorage.getItem('fizz.level') || 1, total = +localStorage.getItem('fizz.total') || 0;
  let s, k = 40, aim = null, flying = null, falling = [], last = 0;

  function start() {
    s = Logic.create(level, level * 131 + 7);
    $('level').textContent = level; $('score').textContent = total; $('over').hidden = true;
    flying = null; falling = []; resize();
  }
  function resize() {
    const box = $('board').getBoundingClientRect(), dpr = devicePixelRatio || 1;
    k = Math.min((box.width - 16) / Logic.W, (box.height - 12) / Logic.H);
    cv.width = Logic.W * k * dpr; cv.height = Logic.H * k * dpr;
    cv.style.width = Logic.W * k + 'px'; cv.style.height = Logic.H * k + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const toScreen = (x, y) => { const r = cv.getBoundingClientRect(); return [r.left + x * k, r.top + y * k]; };

  function ball(x, y, color, rad = Logic.R * 0.94) {
    const gr = g.createRadialGradient((x - 0.15) * k, (y - 0.18) * k, 1, x * k, y * k, rad * k);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, color); gr.addColorStop(1, color);
    g.fillStyle = gr; g.beginPath(); g.arc(x * k, y * k, rad * k, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.arc(x * k, y * k, rad * k, 0.2, Math.PI - 0.2); g.fill();
  }

  function angleTo(e) {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
    const a = Math.atan2(x - Logic.SHOOTER[0], Logic.SHOOTER[1] - y);
    return Math.max(-1.35, Math.min(1.35, a));
  }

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
    const res = Logic.place(s, cell[0], cell[1], color);
    const [x, y] = toScreen(...Logic.pos(s, ...cell));
    if (res.popped.length) {
      res.popped.forEach(([r, c, col], i) => setTimeout(() => {
        const [px, py] = toScreen(...Logic.pos(s, r, c));
        Juice.burst(px, py, { color: [COLORS[col], '#fff'], count: 10, speed: 220, life: 450 });
        Juice.sfx('pop', { pitch: 1 + i * 0.07, volume: 0.7 });
      }, i * 45));
      falling.push(...res.dropped.map(([r, c, col]) => { const [fx, fy] = Logic.pos(s, r, c); return { x: fx, y: fy, vx: (Math.random() - 0.5) * 3, vy: -2 - Math.random() * 2, col }; }));
      const gain = res.popped.length * 10 + res.dropped.length * 20 * Math.max(1, res.dropped.length - 2);
      Juice.floatText(x, y - 20, '+' + gain, { color: res.dropped.length ? '#ffe066' : '#fff', size: res.dropped.length > 3 ? 40 : 28 });
      Juice.haptic(res.dropped.length ? 'success' : 'medium');
      if (res.dropped.length) setTimeout(() => Juice.sfx('coin'), 200);
    } else {
      Juice.sfx('tap', { pitch: 0.7 }); Juice.haptic('light');
    }
    if (res.pushed) { Juice.sfx('hit', { volume: 0.6 }); Juice.shake(cv, 10); Juice.haptic('heavy'); }
    $('score').textContent = total + s.score; Juice.punch($('score'));
    if (Logic.cleared(s)) setTimeout(() => over(true), 600);
    else if (Logic.lost(s)) setTimeout(() => over(false), 300);
  }

  function over(won) {
    if (won) { total += s.score; level++; localStorage.setItem('fizz.level', level); localStorage.setItem('fizz.total', total); Juice.sfx('win'); Juice.haptic('success');
      for (let i = 0; i < 4; i++) setTimeout(() => Juice.burst(innerWidth * (0.2 + 0.2 * i), innerHeight * 0.3, { color: COLORS, count: 30, speed: 420 }), i * 120); }
    else { Juice.sfx('lose'); Juice.haptic('error'); Juice.shake(cv, 14); }
    $('overTitle').textContent = won ? t.won : t.lost;
    $('overText').textContent = won ? t.wonText : t.lostText;
    $('go').textContent = won ? t.next : t.retry;
    $('over').hidden = false;
  }

  function frame(now) {
    const dt = Math.min(0.033, (now - (last || now)) / 1000); last = now;
    g.clearRect(0, 0, cv.width, cv.height);
    const lineY = (Logic.LOSE_ROW - 1) * Logic.ROW_H; // a bubble reaching this row loses
    g.strokeStyle = 'rgba(239,71,111,.35)'; g.setLineDash([6, 8]); g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, lineY * k); g.lineTo(Logic.W * k, lineY * k); g.stroke(); g.setLineDash([]);
    s.grid.forEach((row, r) => row.forEach((v, c) => { if (v >= 0) ball(...Logic.pos(s, r, c), COLORS[v]); }));
    if (aim !== null && !flying) { // dotted aim line, first bounce only
      const { path } = Logic.trace(s, aim);
      g.fillStyle = 'rgba(255,255,255,.5)';
      for (let i = 1; i < Math.min(path.length, 3); i++) {
        const [ax, ay] = path[i - 1], [bx, by] = path[i], n = Math.hypot(bx - ax, by - ay) / 0.35;
        for (let j = 0; j < n; j++) { g.beginPath(); g.arc((ax + (bx - ax) * j / n) * k, (ay + (by - ay) * j / n) * k, 2.5, 0, 7); g.fill(); }
      }
    }
    if (flying) {
      flying.d = Math.min(flying.len, flying.d + 26 * dt);
      let d = flying.d, i = 0;
      while (i < flying.segs.length - 1 && d > flying.segs[i]) { d -= flying.segs[i]; i++; }
      if (i > flying.bounced) { flying.bounced = i; if (i < flying.segs.length) Juice.sfx('tap', { pitch: 1.5, volume: 0.5 }); }
      const [ax, ay] = flying.path[i], [bx, by] = flying.path[i + 1], f = flying.segs[i] ? d / flying.segs[i] : 1;
      ball(ax + (bx - ax) * f, ay + (by - ay) * f, COLORS[flying.color]);
      if (flying.d >= flying.len) land();
    }
    falling = falling.filter(b => { b.vy += 30 * dt; b.x += b.vx * dt; b.y += b.vy * dt; ball(b.x, b.y, COLORS[b.col]); return b.y < Logic.H + 1; });
    if (!flying) ball(...Logic.SHOOTER, COLORS[s.current], 0.55);
    ball(Logic.SHOOTER[0] + 1.6, Logic.SHOOTER[1] + 0.15, COLORS[s.next], 0.32);
    requestAnimationFrame(frame);
  }

  const nearShooter = e => { const [x, y] = toScreen(...Logic.SHOOTER); return Math.hypot(e.clientX - x, e.clientY - y) < k * 0.9; };
  const nearNext = e => { const [x, y] = toScreen(Logic.SHOOTER[0] + 1.6, Logic.SHOOTER[1]); return Math.hypot(e.clientX - x, e.clientY - y) < k * 0.8; };
  // Aim by dragging from anywhere; a tap (no drag) on the shooter or the next bubble swaps them.
  let downAt = null;
  cv.addEventListener('pointerdown', e => {
    if (flying || !$('over').hidden) return;
    cv.setPointerCapture(e.pointerId); downAt = [e.clientX, e.clientY, nearShooter(e) || nearNext(e)];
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
  const syncMute = () => { $('mute').textContent = Juice.muted ? '🔇' : '🔊'; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  addEventListener('resize', resize);
  start(); requestAnimationFrame(frame);
})();
