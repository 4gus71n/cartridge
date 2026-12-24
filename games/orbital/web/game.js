// Orbital renderer: draws into a low-res canvas scaled up with image-rendering: pixelated (retro look).
(() => {
  const T = {
    en: { hint: 'Tap to launch', over: 'Lost in space', again: 'Fly again', best: 'Best', score: 'Score', perfect: 'PERFECT', ufo: 'Abducted!', belt: 'Hit a rock!' },
    es: { hint: 'Toca para despegar', over: 'Perdido en el espacio', again: 'Volar otra vez', best: 'Récord', score: 'Puntos', perfect: 'PERFECTO', ufo: '¡Abducido!', belt: '¡Chocaste una roca!' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  const $ = id => document.getElementById(id);
  const cv = $('c');

  const { C, RAMPS } = Pixel;
  const PLANETS = [RAMPS.purple, RAMPS.blue, RAMPS.green, RAMPS.gold, RAMPS.red, RAMPS.pink];
  const SPRITES = {
    ufo: ['...ccc...', '..cwwwc..', '.ggggggg.', 'gLgLgLgLg', '.ggggggg.'],
    rock: [['.bbb.', 'bbbbd', 'bbbdd', '.bdd.'], ['.bb..', 'bbbd.', 'bbbdd', '.ddd.'], ['..bb.', '.bbbd', 'bbbdd', 'bddd.']],
    ship: ['.c.....', 'wwc....', '.wwwwc.', '.wwwwwr', '.wwwwc.', 'wwc....', '.c.....'],
  };
  const COL = { c: C.sky, w: C.white, g: C.silver, L: C.gold, b: C.tan, d: C.brown, r: C.red };
  const seed = +new URLSearchParams(location.search).get('seed') || 0; // ?seed=N replays a run (debug, screenshots)

  let s, cam = 0, scale = 1, cw = 0, ch = 0, trail = [], texts = [], stars = [], last = 0, combo = 0;
  const fx = Pixel.particles();
  let best = +localStorage.getItem('orbital.best') || 0;
  const planetCache = new Map();

  function onResize(screen) {
    cw = screen.w; ch = screen.h;
    scale = cw / Logic.W;
    planetCache.clear();
    stars = Array.from({ length: Math.round(cw * ch / 160) }, () => ({ x: Math.random() * cw, y: Math.random() * ch, z: Math.random(),
      c: [C.white, C.ice, C.rose, C.cream][Math.floor(Math.random() * 4)], tw: Math.random() < 0.2 }));
  }
  const px = x => Math.round(x * scale), py = y => Math.round((y - cam) * scale);

  // Ship rotated by nearest-neighbour inverse mapping, snapped to 16 directions so it doesn't shimmer.
  function ship(x, y, ang) {
    ang = Math.round(ang / (Math.PI / 8)) * (Math.PI / 8);
    const S = SPRITES.ship, c = Math.cos(-ang), sn = Math.sin(-ang);
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const sx = Math.round(dx * c - dy * sn) + 3, sy = Math.round(dx * sn + dy * c) + 3;
      const ch_ = S[sy] && S[sy][sx];
      if (ch_ && ch_ !== '.') { g.fillStyle = COL[ch_]; g.fillRect(x + dx, y + dy, 1, 1); }
    }
  }

  function planetSprite(p) {
    if (!planetCache.has(p)) {
      const R = Math.max(3, Math.round(p.r * scale)), pal = PLANETS[Math.floor(p.hue / 60) % 6];
      planetCache.set(p, { c: Pixel.sphere(R, pal, p.look, p.hue), R, pal });
    }
    return planetCache.get(p);
  }

  function start() {
    s = Logic.create(seed || (Math.random() * 1e9) | 0);
    cam = s.planets[0].y - ch / scale * 0.72;
    trail = []; texts = []; combo = 0; planetCache.clear();
    $('over').hidden = true; $('hint').hidden = false;
  }

  function onEvent(e) {
    const x = px(s.ship.x), y = py(s.ship.y);
    if (e === 'capture') {
      combo++;
      const pal = PLANETS[Math.floor(s.planets[s.cur].hue / 60) % 6];
      Juice.sfx('coin', { pitch: 1 + Math.min(combo, 10) * 0.06 }); Juice.haptic(s.perfect ? 'medium' : 'light');
      fx.burst(x, y, [pal[3], pal[2], C.white], s.perfect ? 30 : 14, 60);
      texts.push({ x, y: y - 8, str: s.perfect ? `+2 ${t.perfect}` : '+1', c: s.perfect ? C.gold : C.white, life: 0.9 });
      if (s.perfect) Juice.sfx('pop', { pitch: 1.6 });
    } else {
      Juice.sfx(e === 'crash' ? 'hit' : 'lose'); Juice.haptic(e === 'crash' ? 'heavy' : 'error');
      if (e === 'crash') { fx.burst(x, y, [C.red, C.gold, C.white, C.silver], 50, 90); Juice.shake(cv, 14); }
      best = Math.max(best, s.score); localStorage.setItem('orbital.best', best);
      $('over').querySelector('h2').textContent = s.hitBy ? t[s.hitBy] : t.over;
      $('final').textContent = `${t.score}: ${s.score} · ${t.best}: ${best}`;
      setTimeout(() => { $('over').hidden = false; }, 700);
    }
  }

  function frame(now) {
    const dt = Math.min(0.033, (now - (last || now)) / 1000); last = now;
    for (let i = 0; i < 4; i++) Logic.step(s, dt / 4);
    while (s.events.length) onEvent(s.events.shift());
    const target = s.planets[s.cur].y - ch / scale * 0.72;
    cam += (target - cam) * Math.min(1, dt * 3);
    if (!s.dead) { trail.push([s.ship.x, s.ship.y]); if (trail.length > 22) trail.shift(); }
    fx.step(dt);
    texts = texts.filter(tx => { tx.y -= 18 * dt; return (tx.life -= dt) > 0; });
    draw(now);
    requestAnimationFrame(frame);
  }

  function draw(now) {
    g.fillStyle = C.black; g.fillRect(0, 0, cw, ch);
    for (const st of stars) {
      if (st.tw && (now / 300 + st.x) % 3 < 1) continue;
      const y = Math.round(((st.y - cam * scale * (0.05 + st.z * 0.2)) % ch + ch) % ch);
      g.fillStyle = st.c; g.globalAlpha = 0.35 + st.z * 0.65; g.fillRect(Math.round(st.x), y, 1, 1);
    }
    g.globalAlpha = 1;
    s.planets.forEach((p, i) => {
      const x = px(p.x), y = py(p.y);
      if (y < -120 || y > ch + 120) return;
      const sp = planetSprite(p);
      if (i > s.cur) { // dotted catch zone
        const R = p.catch * scale, n = Math.round(R * 6.28 / 4);
        g.fillStyle = sp.pal[1];
        for (let k = 0; k < n; k++) { const a = k / n * 6.28 + now / 4000; g.fillRect(Math.round(x + Math.cos(a) * R), Math.round(y + Math.sin(a) * R), 1, 1); }
      }
      g.drawImage(sp.c, x - sp.R, y - sp.R);
      Logic.hazards(p, s.t).forEach((h, k) => {
        const hx = px(h.x), hy = py(h.y);
        if (p.hazard.kind === 'ufo') Pixel.sprite(g, SPRITES.ufo, hx, hy, Object.assign({}, COL, { L: (now / 150 | 0) % 2 ? C.gold : C.red }));
        else Pixel.sprite(g, SPRITES.rock[k % 3], hx, hy, COL);
      });
    });
    trail.forEach(([x, y], i) => {
      const k = i / trail.length;
      g.fillStyle = k > 0.7 ? C.ice : k > 0.35 ? C.sky : C.blue;
      if (i % 2 || k > 0.5) g.fillRect(px(x), py(y), 1, 1);
    });
    if (!s.dead) {
      const sh = s.ship, ang = sh.mode === 'fly' ? Math.atan2(sh.vy, sh.vx) : sh.a + sh.dir * Math.PI / 2;
      const x = px(sh.x), y = py(sh.y);
      if (sh.mode === 'fly') { // engine flame flicker
        g.fillStyle = (now / 60 | 0) % 2 ? C.gold : C.red;
        g.fillRect(Math.round(x - Math.cos(ang) * 5), Math.round(y - Math.sin(ang) * 5), 2, 2);
      }
      ship(x, y, ang);
    }
    fx.draw(g);
    for (const tx of texts) Pixel.text(g, tx.str, Math.round(tx.x - Pixel.textWidth(tx.str) / 2), Math.round(tx.y), 1, tx.c);
    Pixel.text(g, s.score, 5, 5, 2, C.white);
    Pixel.text(g, `HI ${best}`, 5, 22, 1, C.silver);
  }

  addEventListener('pointerdown', e => {
    if (e.target.closest('button') || !$('over').hidden) return;
    if (Logic.launch(s)) { $('hint').hidden = true; Juice.sfx('whoosh'); Juice.haptic('light'); }
  });
  $('again').onclick = () => { Juice.sfx('tap'); start(); };
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  const { g } = Pixel.screen(cv, 110, onResize);
  start(); requestAnimationFrame(frame);
})();
