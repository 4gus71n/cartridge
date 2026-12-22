(() => {
  const T = {
    en: { hint: 'Tap to launch', over: 'Lost in space', again: 'Fly again', best: 'Best', score: 'Score', perfect: 'PERFECT' },
    es: { hint: 'Toca para despegar', over: 'Perdido en el espacio', again: 'Volar otra vez', best: 'Récord', score: 'Puntos', perfect: 'PERFECTO' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  const $ = id => document.getElementById(id);
  const cv = $('c'), g = cv.getContext('2d');
  let s, cam = 0, scale = 1, trail = [], last = 0, combo = 0, best = +localStorage.getItem('orbital.best') || 0;
  const stars = Array.from({ length: 90 }, () => [Math.random(), Math.random(), Math.random() * 1.6 + 0.3]);

  function resize() {
    const dpr = devicePixelRatio || 1;
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = innerWidth / Logic.W;
  }
  const sx = x => x * scale, sy = y => (y - cam) * scale;

  function start() {
    s = Logic.create((Math.random() * 1e9) | 0);
    cam = s.planets[0].y - innerHeight / scale * 0.72;
    trail = []; combo = 0;
    $('score').textContent = 0; $('best').textContent = `${t.best} ${best}`;
    $('over').hidden = true; $('hint').hidden = false;
  }

  function onEvent(e) {
    const x = sx(s.ship.x), y = sy(s.ship.y);
    if (e === 'capture') {
      combo++;
      $('score').textContent = s.score; Juice.punch($('score'), 1.3);
      Juice.sfx('pop', { pitch: 1 + Math.min(combo, 10) * 0.06 }); Juice.haptic(s.perfect ? 'medium' : 'light');
      const p = s.planets[s.cur], hue = `hsl(${p.hue},80%,65%)`;
      Juice.burst(x, y, { color: [hue, '#fff'], count: s.perfect ? 28 : 14, speed: 260 });
      Juice.floatText(x, y - 30, s.perfect ? `+2 ${t.perfect}` : '+1', { color: s.perfect ? '#ffe066' : '#fff', size: s.perfect ? 30 : 26 });
      if (s.perfect) Juice.sfx('coin');
    } else {
      Juice.sfx(e === 'crash' ? 'hit' : 'lose'); Juice.haptic(e === 'crash' ? 'heavy' : 'error');
      if (e === 'crash') { Juice.burst(x, y, { color: ['#ff6b6b', '#ffd166', '#fff'], count: 40, speed: 380 }); Juice.shake(cv, 14); }
      best = Math.max(best, s.score); localStorage.setItem('orbital.best', best);
      $('final').textContent = `${t.score}: ${s.score} · ${t.best}: ${best}`;
      setTimeout(() => { $('over').hidden = false; }, 600);
    }
  }

  function frame(now) {
    const dt = Math.min(0.033, (now - (last || now)) / 1000); last = now;
    for (let i = 0; i < 4; i++) Logic.step(s, dt / 4);
    while (s.events.length) onEvent(s.events.shift());
    const target = s.planets[s.cur].y - innerHeight / scale * 0.72;
    cam += (target - cam) * Math.min(1, dt * 3);
    if (!s.dead) { trail.push([s.ship.x, s.ship.y]); if (trail.length > 26) trail.shift(); }
    draw();
    requestAnimationFrame(frame);
  }

  function draw() {
    g.fillStyle = '#05060a'; g.fillRect(0, 0, innerWidth, innerHeight);
    for (const [x, y, z] of stars) { // parallax: far stars (small z) scroll slower
      const yy = ((y * innerHeight - cam * scale * z * 0.15) % innerHeight + innerHeight) % innerHeight;
      g.fillStyle = `rgba(255,255,255,${0.25 + z * 0.3})`; g.fillRect(x * innerWidth, yy, z, z);
    }
    s.planets.forEach((p, i) => {
      const x = sx(p.x), y = sy(p.y);
      if (y < -200 || y > innerHeight + 200) return;
      if (i > s.cur) { g.setLineDash([4, 8]); g.strokeStyle = `hsla(${p.hue},80%,70%,.35)`; g.lineWidth = 2;
        g.beginPath(); g.arc(x, y, p.catch * scale, 0, 7); g.stroke(); g.setLineDash([]); }
      const gr = g.createRadialGradient(x - p.r * scale * 0.35, y - p.r * scale * 0.35, 2, x, y, p.r * scale);
      gr.addColorStop(0, `hsl(${p.hue},85%,72%)`); gr.addColorStop(1, `hsl(${p.hue},60%,32%)`);
      g.shadowColor = `hsl(${p.hue},80%,60%)`; g.shadowBlur = 24;
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, p.r * scale, 0, 7); g.fill(); g.shadowBlur = 0;
    });
    trail.forEach(([x, y], i) => { const k = i / trail.length; g.fillStyle = `rgba(124,198,255,${k * 0.6})`;
      g.beginPath(); g.arc(sx(x), sy(y), 1 + k * 3.5, 0, 7); g.fill(); });
    if (!s.dead) {
      const sh = s.ship, ang = sh.mode === 'fly' ? Math.atan2(sh.vy, sh.vx) : sh.a + sh.dir * Math.PI / 2;
      g.save(); g.translate(sx(sh.x), sy(sh.y)); g.rotate(ang);
      g.fillStyle = '#fff'; g.shadowColor = '#7cc6ff'; g.shadowBlur = 14;
      g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, -7); g.lineTo(-3, 0); g.lineTo(-7, 7); g.closePath(); g.fill();
      g.restore();
    }
  }

  addEventListener('pointerdown', e => {
    if (e.target.closest('button') || !$('over').hidden) return;
    if (Logic.launch(s)) { $('hint').hidden = true; Juice.sfx('whoosh'); Juice.haptic('light'); }
  });
  $('again').onclick = () => { Juice.sfx('tap'); start(); };
  const syncMute = () => { $('mute').textContent = Juice.muted ? '🔇' : '🔊'; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  addEventListener('resize', resize);
  resize(); start(); requestAnimationFrame(frame);
})();
