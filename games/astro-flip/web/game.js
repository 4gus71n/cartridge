// Astro Flip renderer + input. Physics and rules live in logic.js.
(() => {
  const T = {
    en: { title: 'Astro Flip', best: 'Best', play: 'Launch', again: 'Play again', over: 'Game over', score: 'Score',
      how: 'Tap left or right half to flip. Hold right to pull the plunger. Hit C-O-M-E-T for multiball.',
      nudgeOff: 'Shake nudge: off', nudgeOn: 'Shake nudge: on', ball: 'Ball', newBest: 'New best!',
      multiball: 'Multiball', tilt: 'Tilt', save: 'Ball saved', orbit: 'Orbit', hold: 'Hold right to launch', warn: 'Careful' },
    es: { title: 'Astro Flip', best: 'Récord', play: 'Lanzar', again: 'Otra vez', over: 'Fin del juego', score: 'Puntos',
      how: 'Toca la mitad izquierda o derecha para usar los flippers. Mantén la derecha para tirar del resorte. C-O-M-E-T da multibola.',
      nudgeOff: 'Sacudir: no', nudgeOn: 'Sacudir: sí', ball: 'Bola', newBest: '¡Nuevo récord!',
      multiball: 'Multibola', tilt: 'Tilt', save: 'Bola salvada', orbit: 'Órbita', hold: 'Mantén la derecha', warn: 'Cuidado' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  const $ = id => document.getElementById(id);
  const { C, RAMPS } = Pixel;
  const BEST_KEY = 'astro-flip.best'; // every cartridge shares one origin
  let best = +localStorage.getItem(BEST_KEY) || 0;
  $('best0').textContent = best;

  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };

  // ---- screen: integer pixel scale that fits the 120×212 table plus a HUD strip.
  const HUD = 22, cv = $('c'), g = cv.getContext('2d');
  let P = 1, w = 0, h = 0, ox = 0, oy = 0, table = null;
  function fit() {
    const W = innerWidth, Hh = innerHeight;
    // ponytail: fractional scale fills 9:16 phones; pixels can differ by one device px in size.
    P = Math.min(W / Logic.W, Hh / (Logic.H + HUD + 4));
    w = Math.floor(W / P); h = Math.floor(Hh / P);
    cv.width = w; cv.height = h; g.imageSmoothingEnabled = false;
    ox = (w - Logic.W) >> 1;
    oy = Math.max(HUD, HUD + ((h - HUD - Logic.H) >> 1));
    if (oy + Logic.H > h) oy = h - Logic.H;
    table = drawTable();
  }

  // ---- static table art, prerendered once per resize.
  function distSeg(x, y, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    const u = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)) : 0;
    return Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u);
  }
  function capsule(gg, a, b, r, colorAt) {
    const x0 = Math.floor(Math.min(a[0], b[0]) - r - 1), x1 = Math.ceil(Math.max(a[0], b[0]) + r + 1);
    const y0 = Math.floor(Math.min(a[1], b[1]) - r - 1), y1 = Math.ceil(Math.max(a[1], b[1]) + r + 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = distSeg(x + 0.5, y + 0.5, a, b);
      if (d <= r + 0.35) { gg.fillStyle = colorAt(x, y, d / (r + 0.35)); gg.fillRect(x, y, 1, 1); }
    }
  }
  function drawTable() {
    const c = document.createElement('canvas'); c.width = Logic.W; c.height = Logic.H;
    const gg = c.getContext('2d');
    // Playfield: deep space, dithered purple glow towards the bottom, a few stars.
    for (let y = 0; y < Logic.H; y++) for (let x = 0; x < Logic.W; x++) {
      const v = y / Logic.H * 0.9 + Pixel.dither(x, y) * 0.5;
      gg.fillStyle = v > 0.75 ? '#200058' : v > 0.45 ? '#100030' : '#05001a';
      gg.fillRect(x, y, 1, 1);
    }
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) { gg.fillStyle = [C.white, C.ice, C.rose, C.lilac][i % 4]; gg.fillRect(rnd() * 107 | 0, rnd() * 200 | 0, 1, 1); }
    // Ringed planet behind the bumpers (decor only).
    // Ring: back half, planet, front half (ellipse rx 21, ry 4).
    const ring = front => { for (let a = 0; a < 120; a++) { const th = a / 120 * 6.283, y = Math.sin(th);
      if ((y > 0) === front) gg.fillRect(Math.round(56 + Math.cos(th) * 21), Math.round(140 + y * 4 + Math.cos(th) * 2), 1, 1); } };
    gg.fillStyle = '#a8006c'; ring(false);
    gg.drawImage(Pixel.sphere(12, RAMPS.purple, 1, 3), 56 - 12, 140 - 12);
    gg.fillStyle = C.pink; ring(true);
    // Arrows painted on the playfield: orbit lane + bank.
    Pixel.text(gg, Pixel.ICON.up, 8, 92, 1, C.gold);
    Pixel.text(gg, 'ASTRO', 56 - (Pixel.textWidth('ASTRO') >> 1), 160, 1, '#6844fc');
    // Inlane/outlane lamps.
    gg.fillStyle = C.tan; gg.fillRect(7, 150, 2, 2); gg.fillRect(103, 150, 2, 2);
    // Walls: neon cyan with a lighter top-left edge.
    for (const wl of Logic.walls) {
      if (wl.oneWay) continue;
      const col = wl.tag === 'sling' ? RAMPS.pink : RAMPS.blue;
      capsule(gg, wl.a, wl.b, wl.r, (x, y, d) => (d > 0.7 ? col[1] : col[2]));
    }
    // Slingshot faces.
    for (const s of [Logic.slingL, Logic.slingL.map(p => [2 * Logic.CX - p[0], p[1]])]) {
      gg.fillStyle = '#58004c';
      const minY = Math.min(...s.map(p => p[1])), maxY = Math.max(...s.map(p => p[1]));
      for (let y = minY + 2; y < maxY - 1; y++) for (let x = 0; x < Logic.W; x++) if (inTri(x + 0.5, y + 0.5, s)) {
        if (distSeg(x + 0.5, y + 0.5, s[0], s[2]) > 2.2 && distSeg(x + 0.5, y + 0.5, s[0], s[1]) > 1.6 && distSeg(x + 0.5, y + 0.5, s[1], s[2]) > 1.6) gg.fillRect(x, y, 1, 1);
      }
    }
    // Plunger lane floor marks.
    gg.fillStyle = C.gray; for (let y = 120; y < 196; y += 6) gg.fillRect(111, y, 1, 2);
    return c;
  }
  function inTri(x, y, [a, b, c]) {
    const s = (p, q) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
    const d1 = s(a, b), d2 = s(b, c), d3 = s(c, a);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  }

  // ---- dynamic sprites
  const bumperImg = Logic.BUMPERS.map((_, i) => Pixel.sphere(5, [RAMPS.gold, RAMPS.cyan, RAMPS.red][i], 3, i));
  const ballImg = Pixel.sphere(2, RAMPS.gray, 3);
  const LETTERS = 'COMET';
  const fx = Pixel.particles();
  let floats = [], banner = null, flash = [0, 0, 0], kickFlash = 0;

  function say(text, color = C.pink, ms = 1400) { banner = { text: text.toUpperCase(), color, until: performance.now() + ms }; }

  let s = null, state = 'menu';
  function start() {
    s = Logic.create();
    state = 'play'; floats = []; banner = null;
    $('start').hidden = true; $('over').hidden = true;
    Juice.sfx('whoosh');
    say(t.hold, C.ice, 2200);
  }
  $('play').onclick = e => { e.stopPropagation(); start(); };
  $('again').onclick = e => { e.stopPropagation(); start(); };

  // ---- events from the simulation → sound, haptics, particles
  const TONES = { lane: 'coin', target: 'beep', orbit: 'coin', sling: 'tap' };
  function handle(ev) {
    const X = ev.x, Y = ev.y;
    switch (ev.type) {
      case 'bumper':
        flash[ev.i] = 1;
        Juice.sfx('pop', { pitch: 0.9 + ev.i * 0.15 }); Juice.haptic('light');
        fx.burst(X, Y, [C.gold, C.cream, C.white], 8, 50, 0);
        break;
      case 'sling': kickFlash = 1; Juice.sfx('tap', { pitch: 0.7 }); Juice.haptic('light'); break;
      case 'lane': case 'target': case 'orbit':
        Juice.sfx(TONES[ev.type]); Juice.haptic('light');
        fx.burst(X, Y, [C.pink, C.rose, C.white], 10, 40, 30);
        if (ev.type === 'orbit') say(t.orbit, C.gold, 900);
        break;
      case 'bank': Juice.sfx('win'); Juice.haptic('success'); fx.burst(X, Y, [C.gold, C.pink, C.sky, C.white], 40, 90, 40); break;
      case 'multiball': say(t.multiball, C.gold, 2200); Juice.shake(cv, 8); break;
      case 'mult': say('X' + ev.mult, C.lime, 1200); Juice.sfx('win', { pitch: 1.3 }); break;
      case 'flip': Juice.sfx('key', { pitch: 0.6 }); break;
      case 'launch': Juice.sfx('whoosh'); Juice.haptic('medium'); break;
      case 'nudge': Juice.shake(cv, 6); Juice.sfx('hit'); Juice.haptic('medium'); if (ev.warn === 2) say(t.warn, C.orange, 900); break;
      case 'tilt': say(t.tilt, C.red, 2500); Juice.sfx('error'); Juice.haptic('error'); break;
      case 'save': say(t.save, C.lime, 1500); Juice.sfx('coin'); break;
      case 'drain': Juice.sfx('lose'); Juice.haptic('error'); Juice.shake(cv, 10); break;
      case 'over': gameOver(); break;
    }
    if (ev.pts && ev.type !== 'sling') floats.push({ x: X, y: Y, text: '+' + ev.pts, life: 0.9 });
  }

  function gameOver() {
    state = 'over';
    const isBest = s.score > best;
    best = Math.max(best, s.score);
    localStorage.setItem(BEST_KEY, best);
    $('final').textContent = `${t.score}: ${s.score}`;
    $('bestLine').textContent = isBest && s.score > 0 ? t.newBest : `${t.best}: ${best}`;
    $('best0').textContent = best;
    setTimeout(() => { $('over').hidden = false; }, 700);
  }

  // ---- input: each pointer owns one side until it lifts (two thumbs, two flippers).
  const owners = new Map();
  function press(side, down) {
    if (state !== 'play') return;
    if (side === 1 && s.balls.some(Logic.inLane) && (down || s.plunging)) Logic.plunge(s, down);
    Logic.flip(s, side, down);
  }
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    const side = e.clientX < innerWidth / 2 ? 0 : 1;
    owners.set(e.pointerId, side); press(side, true);
  });
  const lift = e => {
    if (!owners.has(e.pointerId)) return;
    const side = owners.get(e.pointerId); owners.delete(e.pointerId);
    if (![...owners.values()].includes(side)) press(side, false);
  };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  const KEYS = { ArrowLeft: 0, KeyZ: 0, ShiftLeft: 0, ArrowRight: 1, Slash: 1, ShiftRight: 1, ArrowDown: 1, Space: 1 };
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.code in KEYS) { e.preventDefault(); press(KEYS[e.code], true); }
    if (e.code === 'KeyN' && state === 'play') Logic.nudge(s, 1);
  });
  addEventListener('keyup', e => { if (e.code in KEYS) press(KEYS[e.code], false); });

  // ---- motion: shake the phone to nudge. Android WebView fires devicemotion with no setup; iOS 13+
  // needs DeviceMotionEvent.requestPermission() from a tap, so there it's an opt-in button. No events = no nudge.
  let lastNudge = 0, lp = 0, sensed = false;
  function onMotion(e) {
    let ax = e.acceleration && e.acceleration.x;
    if (ax == null) { // some devices only report gravity-included values: high-pass them
      const raw = e.accelerationIncludingGravity && e.accelerationIncludingGravity.x;
      if (raw == null) return;
      lp = lp * 0.85 + raw * 0.15; ax = raw - lp;
    }
    sensed = true;
    const dir = Logic.shakeDir(ax), now = performance.now();
    if (dir && state === 'play' && now - lastNudge > 450) { lastNudge = now; Logic.nudge(s, dir); }
  }
  const DM = typeof DeviceMotionEvent !== 'undefined' ? DeviceMotionEvent : null;
  if (DM) addEventListener('devicemotion', onMotion);
  // iOS gates motion behind requestPermission() from a tap: offer an opt-in button there. Android's WebView
  // also has the function but grants silently and fires anyway, so no button.
  if (DM && typeof DM.requestPermission === 'function' && !/Android/i.test(navigator.userAgent)) setTimeout(() => {
    if (sensed) return;
    const btn = $('nudge'); btn.hidden = false; btn.textContent = t.nudgeOff;
    btn.onclick = e => {
      e.stopPropagation();
      DM.requestPermission().then(r => {
        if (r === 'granted') { btn.textContent = t.nudgeOn; btn.disabled = true; Juice.haptic('light'); }
      }).catch(() => {});
    };
  }, 1000);

  // ---- render
  const X = x => ox + Math.round(x), Y = y => oy + Math.round(y);
  function render(now) {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.drawImage(table, ox, oy);
    if (!s) s = Logic.create(); // attract mode: show the table behind the menu
    // Rollover lanes.
    Logic.LANES.forEach((x, i) => {
      const lit = s.lanes[i];
      g.fillStyle = lit ? C.gold : C.brown; g.fillRect(X(x) - 1, Y(44), 3, 3);
      Pixel.text(g, '·', X(x) - 3, Y(32), 1, lit ? C.cream : C.gray);
    });
    // Drop targets.
    Logic.TARGETS.forEach((tg, i) => {
      const x = X(tg.a[0]), y = Y(tg.a[1]) - 2;
      // Down = its letter lights up gold; up = pink block over a dim letter.
      if (s.targets[i]) { g.fillStyle = '#300030'; g.fillRect(x, y + 3, 7, 1); Pixel.text(g, LETTERS[i], x + 1, y + 5, 1, C.gold); return; }
      g.fillStyle = C.pink; g.fillRect(x, y, 7, 4); g.fillStyle = C.rose; g.fillRect(x, y, 7, 1);
      g.fillStyle = '#a8006c'; g.fillRect(x, y + 3, 7, 1);
      Pixel.text(g, LETTERS[i], x + 1, y + 5, 1, '#6844fc');
    });
    // Bumpers.
    Logic.BUMPERS.forEach((b, i) => {
      const x = X(b.a[0]), y = Y(b.a[1]);
      if (flash[i] > 0) { g.fillStyle = C.white; g.fillRect(x - 6, y - 1, 13, 3); g.fillRect(x - 1, y - 6, 3, 13); }
      g.fillStyle = flash[i] > 0 ? C.white : C.ink;
      for (let a = 0; a < 24; a++) g.fillRect(Math.round(x + Math.cos(a / 24 * 6.283) * 6), Math.round(y + Math.sin(a / 24 * 6.283) * 6), 1, 1);
      g.drawImage(bumperImg[i], x - 5, y - 5);
      flash[i] = Math.max(0, flash[i] - 0.08);
    });
    // Flippers.
    for (const f of s.flippers) {
      const tp = Logic.tip(f), a = [f.p[0] + ox, f.p[1] + oy], b = [tp[0] + ox, tp[1] + oy];
      capsule(g, a, b, Logic.FL.r + 0.6, (x, y, d) => (d > 0.75 ? C.maroon : y < (a[1] + b[1]) / 2 ? C.white : C.peach));
      g.fillStyle = C.gold; g.fillRect(Math.round(a[0]) - 1, Math.round(a[1]) - 1, 2, 2);
    }
    // Plunger spring.
    const pull = s.plunging ? s.charge : 0, top = Y(Logic.PLUNGER.y) + Math.round(pull * 8);
    g.fillStyle = C.silver; g.fillRect(X(109), top, 6, 2);
    g.fillStyle = C.gray; for (let y = top + 3; y < Y(Logic.H); y += 2) g.fillRect(X(110), y, 4, 1);
    // Balls.
    for (const b of s.balls) {
      const bx = X(b.x), by = Y(b.y) + (Logic.inLane(b) ? Math.round(pull * 8) : 0);
      g.fillStyle = '#100030'; g.fillRect(bx - 1, by + 2, 3, 1);
      g.drawImage(ballImg, bx - 2, by - 2);
    }
    // Particles + floating scores (world space).
    g.save(); g.translate(ox, oy); fx.draw(g); g.restore();
    for (const f of floats) Pixel.text(g, f.text, X(f.x) - (Pixel.textWidth(f.text) >> 1), Y(f.y) - Math.round((0.9 - f.life) * 20), 1, f.life > 0.3 ? C.white : C.gray);
    // HUD.
    g.fillStyle = '#000'; g.fillRect(0, 0, w, Math.max(0, oy - 1) || 0);
    const hudY = Math.max(1, oy - 20); // two rows on the left; the mute button owns the top right
    Pixel.text(g, String(s.score), ox + 1, hudY, 1, C.white);
    const info = `${t.ball.toUpperCase()} ${Math.min(s.ball, Logic.BALLS)}/${Logic.BALLS}  X${s.mult}`;
    Pixel.text(g, info, ox + 1, hudY + 9, 1, s.multiball ? C.gold : C.lilac);
    // Banner.
    if (banner && now < banner.until && (now / 140 | 0) % 4 !== 0) {
      const sc = Pixel.textWidth(banner.text, 2) <= 104 ? 2 : 1, tw = Pixel.textWidth(banner.text, sc);
      const bx = X(Logic.CX) - (tw >> 1), by = Y(94) - sc * 3;
      g.fillStyle = '#000'; g.fillRect(bx - 3, by - 3, tw + 6, 7 * sc + 6);
      g.fillStyle = banner.color; g.fillRect(bx - 3, by - 3, tw + 6, 1); g.fillRect(bx - 3, by + 7 * sc + 2, tw + 6, 1);
      Pixel.text(g, banner.text, bx, by, sc, banner.color);
    }
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (state === 'play') {
      Logic.step(s, dt);
      for (const ev of s.events) handle(ev);
      s.events.length = 0;
    }
    fx.step(dt);
    floats = floats.filter(f => (f.life -= dt) > 0);
    render(now);
    requestAnimationFrame(frame);
  }
  addEventListener('resize', fit);
  fit();
  // Debug/screenshot hooks (smoke + poster capture).
  window.__astro = { get s() { return s; }, start, Logic, multiball: () => say(t.multiball, C.gold, 1e9) };
  requestAnimationFrame(frame);
})();
