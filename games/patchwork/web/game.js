// Patchwork: pixel jigsaw (games/DESIGN.md). Cut rules in logic.js, pictures in scenes.js, daily/streaks in daily.js.
(() => {
  const T = {
    en: { title: 'Patchwork', tag: 'A new pixel-art jigsaw every day. Drag the pieces into place.', daily: 'Daily', practice: 'Practice',
      easy: 'Easy', normal: 'Normal', hard: 'Hard', how: 'How to play', ok: 'Got it', peek: 'Peek', spread: 'Spread', done: 'Complete!',
      another: 'Another', menu: 'Menu', newBest: 'New best time!', time: 'Time', best: 'Best', streak: 'Streak', finished: 'Done',
      inProgress: 'In progress', dstreak: 'Daily streak',
      help1: 'Drag pieces from the pile onto the board. A piece clicks in when it is close to its spot. Edge pieces have flat sides.',
      help2: 'Hold PEEK to see the picture. SPREAD lays the loose pieces out again. Finish the daily to grow your streak.',
      scenes: ['Mountain lake', 'Night city', 'Palm beach', 'Green valley', 'Ringed planet', 'Desert', 'Coral reef'] },
    es: { title: 'Retazos', tag: 'Un rompecabezas de pixel art nuevo cada día. Arrastra las piezas a su lugar.', daily: 'Diario', practice: 'Práctica',
      easy: 'Fácil', normal: 'Normal', hard: 'Difícil', how: 'Cómo jugar', ok: 'Entendido', peek: 'Ver', spread: 'Ordenar', done: '¡Completo!',
      another: 'Otro', menu: 'Menú', newBest: '¡Nuevo récord!', time: 'Tiempo', best: 'Récord', streak: 'Racha', finished: 'Hecho',
      inProgress: 'En curso', dstreak: 'Racha diaria',
      help1: 'Arrastra las piezas de la pila al tablero. Una pieza encaja sola cuando está cerca de su lugar. Las del borde tienen lados rectos.',
      help2: 'Mantén VER para mirar la imagen. ORDENAR vuelve a repartir las piezas sueltas. Termina el diario para sumar a tu racha.',
      scenes: ['Lago de montaña', 'Ciudad de noche', 'Playa', 'Valle verde', 'Planeta anillado', 'Desierto', 'Arrecife'] },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  document.title = t.title;

  const { C } = Pixel;
  const $ = id => document.getElementById(id);
  const cv = $('c'), fx = Pixel.particles();
  const K_DAILY = 'patchwork.daily', K_PRACTICE = 'patchwork.practice', K_STATS = 'patchwork.stats';
  let stats = Daily.load(K_STATS, {});

  // game = { date?, kind, seed, size, pos: [{x, y, placed}], elapsed }   (pos relative to the board, art px)
  let mode = 'daily', game = null, phase = 'menu', cu = null, art = null, pieces = [], order = [];
  let held = null, peek = false, bx = 0, by = 0, tray = null, winAt = 0;

  function dailyGame() {
    const key = Daily.dateKey(), s = Daily.load(K_DAILY);
    if (s && s.date === key) return s;
    const day = Daily.dayIndex(key);
    return { date: key, kind: day % Scenes.NAMES.length, seed: Daily.seed('patchwork', key), size: 'normal', pos: null, elapsed: 0 };
  }
  // A size button resumes an unfinished board of that size; 'Another' asks for a fresh one.
  function practiceGame(size, fresh) {
    const s = Daily.load(K_PRACTICE);
    if (!fresh && s && s.size === size && !(s.pos && Logic.done(s.pos))) return s;
    return { kind: Math.floor(Math.random() * Scenes.NAMES.length), seed: (Math.random() * 2 ** 32) >>> 0, size: size || 'normal', pos: null, elapsed: 0 };
  }
  const persist = () => Daily.save(mode === 'daily' ? K_DAILY : K_PRACTICE, game);

  // ---- screen: pick a pixel size so the 96×120 board plus a tray fit
  const box = cv.getBoundingClientRect();
  const P0 = Math.max(1, Math.floor(Math.min(box.width / 100, box.height / 196)));
  const px = Pixel.screen(cv, box.width / P0, p => {
    bx = Math.floor((p.w - Logic.IW) / 2); by = 3;
    if (cu) layoutTray();
  });
  function layoutTray() {
    const m = Logic.margin(cu), top = Logic.IH + 6;
    tray = { x: -bx - Math.floor(m / 2), y: top - m, w: px.w + m, h: Math.max(cu.ph + 2 * m, px.h - by - top + m) };
  }

  // ---- piece sprites: bevelled loose look, flat placed look, black shadow
  function buildPieces() {
    const g = art.getContext('2d', { willReadFrequently: true }), src = g.getImageData(0, 0, Logic.IW, Logic.IH).data;
    pieces = [];
    for (let r = 0; r < cu.rows; r++) for (let c = 0; c < cu.cols; c++) {
      const mk = Logic.mask(cu, r, c), [hx, hy] = Logic.home(cu, r, c);
      const make = kind => {
        const cnv = document.createElement('canvas'); cnv.width = mk.w; cnv.height = mk.h;
        const cg = cnv.getContext('2d'), img = cg.createImageData(mk.w, mk.h), d = img.data;
        const on = (x, y) => x >= 0 && y >= 0 && x < mk.w && y < mk.h && mk.data[y * mk.w + x];
        for (let y = 0; y < mk.h; y++) for (let x = 0; x < mk.w; x++) {
          if (!on(x, y)) continue;
          const i = (y * mk.w + x) * 4, s = ((hy + y) * Logic.IW + hx + x) * 4;
          let rgb = kind === 'shadow' ? [0, 0, 0] : [src[s], src[s + 1], src[s + 2]];
          if (kind === 'loose') {
            if (!on(x - 1, y) || !on(x, y - 1)) rgb = rgb.map(v => Math.min(255, v + 90));       // light edge top-left
            else if (!on(x + 1, y) || !on(x, y + 1)) rgb = rgb.map(v => v * 0.35);              // dark edge bottom-right
          }
          d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255;
        }
        cg.putImageData(img, 0, 0);
        return cnv;
      };
      pieces.push({ mk, loose: make('loose'), flat: make('flat'), shadow: make('shadow'), home: [hx, hy], edge: Logic.sides(cu, r, c).includes(0) });
    }
  }
  // Ghost of the picture for the board: every other pixel, darkened.
  let ghost = null;
  function buildGhost() {
    ghost = document.createElement('canvas'); ghost.width = Logic.IW; ghost.height = Logic.IH;
    const g = ghost.getContext('2d'); g.drawImage(art, 0, 0);
    const img = g.getImageData(0, 0, Logic.IW, Logic.IH), d = img.data;
    for (let y = 0; y < Logic.IH; y++) for (let x = 0; x < Logic.IW; x++) { const i = (y * Logic.IW + x) * 4; if ((x + y) & 1) d[i + 3] = 0; else { d[i] *= 0.55; d[i + 1] *= 0.55; d[i + 2] *= 0.55; } }
    g.putImageData(img, 0, 0);
  }

  // ---- HUD
  const left = () => game.pos.filter(p => !p.placed).length;
  function hud() {
    $('scene').textContent = t.scenes[game.kind] + (mode === 'daily' ? ` #${Daily.dayIndex(game.date) + 1}` : '');
    $('time').textContent = Logic.fmt(game.elapsed);
    $('left').textContent = `${game.pos.length - left()}/${game.pos.length}`;
    $('streak').textContent = Daily.liveStreak(stats, Daily.dateKey());
  }

  // ---- render
  function draw(now) {
    const g = px.g;
    g.fillStyle = C.black; g.fillRect(0, 0, px.w, px.h);
    if (!game) return;
    const ox = bx, oy = by;
    // board frame + slots
    g.fillStyle = C.gray; g.fillRect(ox - 2, oy - 2, Logic.IW + 4, 1); g.fillRect(ox - 2, oy + Logic.IH + 1, Logic.IW + 4, 1);
    g.fillRect(ox - 2, oy - 2, 1, Logic.IH + 4); g.fillRect(ox + Logic.IW + 1, oy - 2, 1, Logic.IH + 4);
    g.fillStyle = '#101010'; g.fillRect(ox, oy, Logic.IW, Logic.IH);
    g.fillStyle = '#202020';
    for (let c = 1; c < cu.cols; c++) for (let y = 0; y < Logic.IH; y += 2) g.fillRect(ox + c * cu.pw, oy + y, 1, 1);
    for (let r = 1; r < cu.rows; r++) for (let x = 0; x < Logic.IW; x += 2) g.fillRect(ox + x, oy + r * cu.ph, 1, 1);
    if (peek) g.drawImage(ghost, ox, oy);
    if (phase === 'won') { g.drawImage(art, ox, oy); sparkle(g, now); fx.step(1 / 60); fx.draw(g); return; }
    game.pos.forEach((p, i) => { if (p.placed) g.drawImage(pieces[i].flat, ox + pieces[i].home[0], oy + pieces[i].home[1]); });
    for (const i of order) {
      const p = game.pos[i];
      if (p.placed) continue;
      const lift = held && held.i === i ? 2 : 1, x = ox + Math.round(p.x), y = oy + Math.round(p.y);
      g.drawImage(pieces[i].shadow, x + lift, y + lift);
      g.drawImage(pieces[i].loose, x - (lift - 1), y - (lift - 1));
    }
    fx.step(1 / 60); fx.draw(g);
  }
  function sparkle(g, now) {
    const k = Math.min(1, (now - winAt) / 900), x = bx + Math.round(k * (Logic.IW + 30)) - 15;
    g.fillStyle = 'rgba(252,252,252,.55)';
    for (let y = 0; y < Logic.IH; y++) { const sx = x - Math.round(y * 0.25); if (sx >= bx && sx < bx + Logic.IW - 2) g.fillRect(sx, by + y, 3, 1); }
  }

  let last = 0;
  function frame(now) {
    if (phase === 'play' && last && !document.hidden) {
      const before = Math.floor(game.elapsed);
      game.elapsed += Math.min(1, (now - last) / 1000);
      if (Math.floor(game.elapsed) !== before) { $('time').textContent = Logic.fmt(game.elapsed); if (Math.floor(game.elapsed) % 5 === 0) persist(); }
    }
    last = now;
    draw(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---- input
  const artXY = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / px.P - bx, (e.clientY - b.top) / px.P - by]; };
  function hit(x, y) {
    for (let k = order.length - 1; k >= 0; k--) {
      const i = order[k], p = game.pos[i];
      if (p.placed) continue;
      const lx = Math.floor(x - p.x), ly = Math.floor(y - p.y), mk = pieces[i].mk;
      // a little slack around the shape so small pieces are easy to grab
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
        const X = lx + dx, Y = ly + dy;
        if (X >= 0 && Y >= 0 && X < mk.w && Y < mk.h && mk.data[Y * mk.w + X]) return i;
      }
    }
    return -1;
  }
  cv.addEventListener('pointerdown', e => {
    if (phase !== 'play') return;
    const [x, y] = artXY(e), i = hit(x, y);
    if (i < 0) return;
    cv.setPointerCapture(e.pointerId);
    held = { i, dx: x - game.pos[i].x, dy: y - game.pos[i].y };
    order = order.filter(k => k !== i).concat(i);
    Juice.sfx('tap', { volume: 0.6 }); Juice.haptic('light');
  });
  cv.addEventListener('pointermove', e => {
    if (!held) return;
    const [x, y] = artXY(e), p = game.pos[held.i], s = pieces[held.i].mk;
    p.x = Math.max(-bx - s.m, Math.min(px.w - bx - s.w + s.m, x - held.dx));
    p.y = Math.max(-by - s.m, Math.min(px.h - by - s.h + s.m, y - held.dy));
  });
  const drop = () => {
    if (!held) return;
    const i = held.i, p = game.pos[i]; held = null;
    if (Logic.snaps(cu, i, p.x, p.y)) {
      [p.x, p.y] = pieces[i].home; p.placed = true;
      const cx = bx + p.x + pieces[i].mk.w / 2, cy = by + p.y + pieces[i].mk.h / 2;
      fx.burst(cx, cy, [C.white, C.sky, C.ice], 10, 40, 20);
      Juice.sfx('coin', { pitch: 1 + (game.pos.length - left()) / game.pos.length * 0.5 }); Juice.haptic('medium');
      hud(); Juice.punch($('left'));
      if (Logic.done(game.pos)) win();
    } else Juice.sfx('pop', { volume: 0.4, pitch: 0.7 });
    persist();
  };
  cv.addEventListener('pointerup', drop);
  cv.addEventListener('pointercancel', drop);

  function win() {
    phase = 'won'; winAt = performance.now();
    let isBest = false;
    if (mode === 'daily') {
      stats = Daily.record(stats, game.date, true);
      isBest = !stats.bestTime || game.elapsed < stats.bestTime;
      if (isBest) stats.bestTime = game.elapsed;
      Daily.save(K_STATS, stats);
    }
    persist(); hud();
    Juice.sfx('win'); Juice.haptic('success'); Juice.shake(cv, 6);
    for (let k = 0; k < 8; k++) fx.burst(bx + Math.random() * Logic.IW, by + Math.random() * Logic.IH, [C.gold, C.white, C.sky, C.pink], 12, 60, 40);
    setTimeout(() => showOver(isBest), 1400);
  }
  function showOver(isBest) {
    const cells = [[t.time, Logic.fmt(game.elapsed)], [t.best, stats.bestTime ? Logic.fmt(stats.bestTime) : '-'], [t.streak, Daily.liveStreak(stats, Daily.dateKey())]];
    $('statsBox').innerHTML = cells.map(([k, v]) => `<div><b>${v}</b>${k}</div>`).join('');
    $('newBest').hidden = !(isBest && mode === 'daily');
    $('over').hidden = false;
  }

  function start(m, size, fresh) {
    mode = m;
    game = m === 'daily' ? dailyGame() : practiceGame(size, fresh);
    const [cols, rows] = Logic.SIZES[game.size];
    cu = Logic.cut(cols, rows, Logic.rng(game.seed ^ 0x5bd1e995));
    art = Scenes.paint(game.kind, game.seed);
    buildPieces(); buildGhost(); layoutTray();
    if (!game.pos) game.pos = Logic.scatter(cu, tray, Logic.rng(game.seed));
    order = game.pos.map((_, i) => i);
    held = null; peek = false;
    persist();
    ['menu', 'over', 'help'].forEach(id => { $(id).hidden = true; });
    phase = Logic.done(game.pos) ? 'won' : 'play';
    hud();
    Juice.sfx('whoosh');
    if (phase === 'won') { winAt = performance.now(); setTimeout(() => showOver(false), 500); }
  }

  function menu() {
    if (game && phase === 'play') persist();
    phase = 'menu';
    const d = dailyGame();
    $('dailyInfo').textContent = d.pos && Logic.done(d.pos) ? Pixel.ICON.check + ' ' + t.finished : d.pos && d.pos.some(p => p.placed) ? t.inProgress : t.scenes[d.kind];
    $('menuStreak').textContent = `${Pixel.ICON.fire} ${t.dstreak}: ${Daily.liveStreak(stats, Daily.dateKey())}`;
    ['over', 'help'].forEach(id => { $(id).hidden = true; });
    $('menu').hidden = false;
  }

  const peekOn = e => { if (phase !== 'play') return; e.preventDefault(); peek = true; Juice.sfx('beep', { volume: 0.4 }); };
  const peekOff = () => { peek = false; };
  $('peek').addEventListener('pointerdown', peekOn);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => $('peek').addEventListener(ev, peekOff));
  $('spread').onclick = () => {
    if (phase !== 'play') return;
    const fresh = Logic.scatter(cu, tray, Math.random);
    game.pos.forEach((p, i) => { if (!p.placed) { p.x = fresh[i].x; p.y = fresh[i].y; } });
    // edge pieces on top: they're the usual place to start
    order = order.filter(i => !pieces[i].edge).concat(order.filter(i => pieces[i].edge));
    Juice.sfx('whoosh'); persist();
  };
  $('playDaily').onclick = () => { Juice.sfx('tap'); start('daily'); };
  document.querySelectorAll('.size').forEach(b => { b.onclick = () => { Juice.sfx('tap'); start('practice', b.dataset.size); }; });
  $('showHelp').onclick = () => { Juice.sfx('tap'); $('help').hidden = false; };
  document.querySelectorAll('.close-btn').forEach(b => { b.onclick = () => { Juice.sfx('tap'); $('help').hidden = true; }; });
  document.querySelectorAll('.to-menu').forEach(b => { b.onclick = () => { Juice.sfx('tap'); menu(); }; });
  $('again').onclick = () => { Juice.sfx('tap'); start('practice', game.size, true); };
  $('home').onclick = () => { Juice.sfx('tap'); menu(); };
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && game) persist(); });

  // Test hook for tools/bot.py: viewport points to grab each loose piece and to drop it home.
  window.__patch = () => {
    if (!game) return { phase };
    const b = cv.getBoundingClientRect(), V = (x, y) => [b.left + (bx + x) * px.P, b.top + (by + y) * px.P];
    const grab = i => { const mk = pieces[i].mk, p = game.pos[i]; let gx = mk.w >> 1, gy = mk.h >> 1;
      if (!mk.data[gy * mk.w + gx]) for (let k = 0; k < mk.data.length; k++) if (mk.data[k]) { gx = k % mk.w; gy = (k / mk.w) | 0; break; }
      return { from: V(p.x + gx + 0.5, p.y + gy + 0.5), to: V(pieces[i].home[0] + gx + 0.5, pieces[i].home[1] + gy + 0.5) }; };
    return { phase, mode, left: left(), stats, elapsed: game.elapsed, top: order[order.length - 1],
      loose: order.filter(i => !game.pos[i].placed).reverse().map(i => ({ i, ...grab(i) })) };
  };

  menu();
})();
