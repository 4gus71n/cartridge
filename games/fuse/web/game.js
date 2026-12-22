(() => {
  const T = {
    en: { level: 'Level', score: 'Score', power: 'Bombs · Range', died: 'Boom!', diedText: 'Caught in the blast.', retry: 'Try again',
      clear: 'Cleared!', clearText: 'Every critter caught.', next: 'Next level' },
    es: { level: 'Nivel', score: 'Puntos', power: 'Bombas · Alcance', died: '¡Bum!', diedText: 'Te alcanzó la explosión.', retry: 'Reintentar',
      clear: '¡Superado!', clearText: 'Atrapaste a todos los bichos.', next: 'Siguiente nivel' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  const $ = id => document.getElementById(id);
  const cv = $('c'), g = cv.getContext('2d');
  let level = +localStorage.getItem('fuse.level') || 1;
  let s, ts = 40, dir = null, last = 0, total = +localStorage.getItem('fuse.total') || 0;

  function start() {
    s = Logic.create(level, level * 31);
    $('level').textContent = level; $('over').hidden = true;
    hud(); resize();
  }
  function hud() { $('score').textContent = total + s.score; $('power').textContent = `${s.player.max} · ${s.player.range}`; }

  function resize() {
    const box = $('board').getBoundingClientRect(), dpr = devicePixelRatio || 1;
    ts = Math.floor(Math.min((box.width - 16) / Logic.W, (box.height - 8) / Logic.H));
    cv.width = ts * Logic.W * dpr; cv.height = ts * Logic.H * dpr;
    cv.style.width = ts * Logic.W + 'px'; cv.style.height = ts * Logic.H + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const screen = (x, y) => { const r = cv.getBoundingClientRect(); return [r.left + (x + 0.5) * ts, r.top + (y + 0.5) * ts]; };

  function onEvent(e) {
    if (e === 'drop') { Juice.sfx('tap', { pitch: 0.7 }); Juice.haptic('light'); }
    else if (e === 'die') { Juice.sfx('lose'); Juice.haptic('heavy'); setTimeout(() => over(false), 700); }
    else if (e === 'clear') { Juice.sfx('win'); Juice.haptic('success'); setTimeout(() => over(true), 500); }
    else if (e.boom) {
      Juice.sfx('hit', { pitch: 0.8 + Math.random() * 0.3 }); Juice.haptic('medium'); Juice.shake(cv, 6 + e.cells.length / 2);
      for (const [x, y] of e.cells) Juice.burst(...screen(x, y), { color: ['#ffb347', '#ff6b35', '#ffe066'], count: 6, speed: 160, life: 400, gravity: -200 });
    } else if (e.kill) {
      const [x, y] = screen(...e.kill);
      Juice.sfx('pop', { pitch: 1.3 }); Juice.burst(x, y, { color: ['#c77dff', '#fff'], count: 20 }); Juice.floatText(x, y - 20, '+100', { color: '#ffe066' });
    } else if (e.item) {
      const [x, y] = screen(s.player.x, s.player.y);
      Juice.sfx('coin'); Juice.haptic('success'); Juice.floatText(x, y - 20, e.item === 'bomb' ? '+💣' : '+🔥'); Juice.punch($('power'), 1.4);
    }
    hud();
  }

  function over(won) {
    if (won) { total += s.score; level++; localStorage.setItem('fuse.level', level); localStorage.setItem('fuse.total', total); }
    $('overTitle').textContent = won ? t.clear : t.died;
    $('overText').textContent = won ? t.clearText : t.diedText;
    $('go').textContent = won ? t.next : t.retry;
    $('over').hidden = false;
  }

  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
  function draw(now) {
    const W = Logic.W, H = Logic.H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = s.grid[Logic.idx(x, y)], px = x * ts, py = y * ts;
      g.fillStyle = (x + y) % 2 ? '#1a1e27' : '#1d212b'; g.fillRect(px, py, ts, ts);
      if (c === 1) { g.fillStyle = '#3a4152'; rr(px + 2, py + 2, ts - 4, ts - 4, 6); g.fillStyle = '#4a5368'; rr(px + 2, py + 2, ts - 4, ts / 3, 6); }
      if (c === 2) { g.fillStyle = '#a0612b'; rr(px + 3, py + 3, ts - 6, ts - 6, 5); g.strokeStyle = '#7a4519'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(px + 5, py + ts / 2); g.lineTo(px + ts - 5, py + ts / 2); g.stroke(); }
      const item = s.items[Logic.idx(x, y)];
      if (item) { g.font = `${ts * 0.6}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(item === 'bomb' ? '💣' : '🔥', px + ts / 2, py + ts / 2 + Math.sin(now / 200) * 2); }
    }
    for (const f of s.flames) {
      const k = f.t / 0.5; g.fillStyle = `rgba(255,${120 + 100 * k | 0},40,${0.4 + 0.6 * k})`;
      g.shadowColor = '#ff8a3d'; g.shadowBlur = 16; rr(f.x * ts + 2, f.y * ts + 2, ts - 4, ts - 4, ts / 3); g.shadowBlur = 0;
    }
    for (const b of s.bombs) {
      const pulse = 1 + Math.sin(now / (40 + b.t * 60)) * 0.08, cx = (b.x + 0.5) * ts, cy = (b.y + 0.5) * ts;
      g.fillStyle = '#111'; g.beginPath(); g.arc(cx, cy, ts * 0.36 * pulse, 0, 7); g.fill();
      g.fillStyle = b.t < 0.7 && (now / 80 | 0) % 2 ? '#ff4d4d' : '#ffe066'; g.beginPath(); g.arc(cx + ts * 0.22, cy - ts * 0.28, ts * 0.08, 0, 7); g.fill();
    }
    const blob = (m, body, wob) => {
      const cx = (m.x + 0.5) * ts, cy = (m.y + 0.5) * ts + Math.sin(now / 120 + wob) * 1.5;
      g.fillStyle = body; g.beginPath(); g.arc(cx, cy, ts * 0.38, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(cx - ts * 0.12, cy - ts * 0.06, ts * 0.1, 0, 7); g.arc(cx + ts * 0.12, cy - ts * 0.06, ts * 0.1, 0, 7); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.arc(cx - ts * 0.1, cy - ts * 0.05, ts * 0.045, 0, 7); g.arc(cx + ts * 0.14, cy - ts * 0.05, ts * 0.045, 0, 7); g.fill();
    };
    s.enemies.forEach((e, i) => blob(e, '#9b5de5', i));
    if (!s.dead) blob(s.player, '#06d6a0', 0);
  }

  function frame(now) {
    const dt = Math.min(0.033, (now - (last || now)) / 1000); last = now;
    if ($('over').hidden) { Logic.tick(s, dt, dir); while (s.events.length) onEvent(s.events.shift()); }
    draw(now);
    requestAnimationFrame(frame);
  }

  // Thumb pad: the direction is whichever axis the touch is furthest along, so sliding the thumb steers.
  const dpad = $('dpad'), knob = $('knob');
  function steer(e) {
    const r = dpad.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
    const nd = Math.hypot(dx, dy) < 14 ? null : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (nd && nd !== dir) Juice.haptic('light');
    dir = nd;
    const [kx, ky] = dir ? Logic.DIRS[dir] : [0, 0];
    knob.style.transform = `translate(${kx * 40}px,${ky * 40}px)`;
  }
  dpad.addEventListener('pointerdown', e => { dpad.setPointerCapture(e.pointerId); steer(e); });
  dpad.addEventListener('pointermove', e => { if (dpad.hasPointerCapture(e.pointerId)) steer(e); });
  const release = () => { dir = null; knob.style.transform = ''; };
  dpad.addEventListener('pointerup', release); dpad.addEventListener('pointercancel', release);
  $('bomb').addEventListener('pointerdown', e => { e.preventDefault(); if (Logic.dropBomb(s)) Juice.punch($('bomb'), 0.9); else Juice.sfx('error'); });
  $('go').onclick = () => { Juice.sfx('whoosh'); start(); };
  const syncMute = () => { $('mute').textContent = Juice.muted ? '🔇' : '🔊'; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  addEventListener('resize', resize);
  start(); requestAnimationFrame(frame);
})();
