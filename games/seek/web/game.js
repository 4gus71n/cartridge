// Seek: pixel canvas word search (games/DESIGN.md). Rules in logic.js, daily/streaks in daily.js.
(() => {
  const T = {
    en: { title: 'Seek', tag: 'Find the hidden words. They run in any direction, even backwards.', daily: 'Daily', practice: 'Practice',
      how: 'How to play', ok: 'Got it', hint: 'Hint', cleared: 'All found!', another: 'New puzzle', menu: 'Menu', newBest: 'New best time!',
      time: 'Time', best: 'Best', streak: 'Streak', done: 'Done', inProgress: 'In progress', dstreak: 'Daily streak',
      help1: 'Drag across a word to circle it, or tap its first letter and then its last. Words go across, down, diagonally and backwards.',
      help2: 'One new themed puzzle every day, the same for everyone. Finish it to grow your streak. HINT blinks a first letter (+20 s).' },
    es: { title: 'Busca', tag: 'Encuentra las palabras ocultas. Van en cualquier dirección, incluso al revés.', daily: 'Diaria', practice: 'Práctica',
      how: 'Cómo jugar', ok: 'Entendido', hint: 'Pista', cleared: '¡Completo!', another: 'Otra sopa', menu: 'Menú', newBest: '¡Nuevo récord!',
      time: 'Tiempo', best: 'Récord', streak: 'Racha', done: 'Hecha', inProgress: 'En curso', dstreak: 'Racha diaria',
      help1: 'Arrastra sobre una palabra para marcarla, o toca su primera letra y luego la última. Van en horizontal, vertical, diagonal y al revés.',
      help2: 'Una sopa de letras temática nueva cada día, igual para todos. Termínala para sumar a tu racha. PISTA hace parpadear una primera letra (+20 s).' },
  };
  const lang = (navigator.language || 'en').slice(0, 2) === 'es' ? 'es' : 'en';
  const t = T[lang];
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  document.title = t.title;

  const { C, RAMPS } = Pixel;
  const $ = id => document.getElementById(id);
  const N = Logic.SIZE, cv = $('c'), fx = Pixel.particles();
  const COLORS = [RAMPS.blue, RAMPS.pink, RAMPS.gold, RAMPS.purple, RAMPS.orange, RAMPS.cyan, RAMPS.red, RAMPS.green, RAMPS.brown];
  const K_DAILY = 'seek.daily', K_PRACTICE = 'seek.practice', K_STATS = 'seek.stats';
  let stats = Daily.load(K_STATS, {});

  // ---- state. game = { date?, theme, grid, placed, found: [w], elapsed, hintAt?: [r,c] }
  let mode = 'daily', game = null, phase = 'menu', today = Daily.dateKey();
  let drag = null, anchor = null, flash = null, cell = 9, ox = 0, oy = 0, rows = [];

  function dailyGame() {
    today = Daily.dateKey();
    const s = Daily.load(K_DAILY);
    if (s && s.date === today && s.lang === lang) return s;
    const p = Logic.puzzle(THEMES, Daily.dayIndex(today), Daily.seed('seek', today), lang);
    return { date: today, lang, ...p, found: [], elapsed: 0 };
  }
  function practiceGame(fresh) {
    const s = Daily.load(K_PRACTICE);
    if (!fresh && s && s.lang === lang && s.found.length < s.placed.length) return s;
    return { lang, ...Logic.randomPuzzle(THEMES, lang), found: [], elapsed: 0 };
  }
  const persist = () => Daily.save(mode === 'daily' ? K_DAILY : K_PRACTICE, game);

  // ---- layout: the grid fills the square canvas
  const px = Pixel.screen(cv, 104, p => {
    cell = Math.floor((Math.min(p.w, p.h) - 2) / N);
    ox = Math.floor((p.w - cell * N) / 2); oy = Math.floor((p.h - cell * N) / 2);
  });
  const center = (r, c) => [ox + c * cell + (cell >> 1), oy + r * cell + (cell >> 1)];

  // Thick pixel capsule from one cell to another (found words + live selection).
  function capsule(g, r0, c0, r1, c1, fill, edge) {
    const [x0, y0] = center(r0, c0), [x1, y1] = center(r1, c1);
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), h = Math.floor(cell / 2) - 1;
    for (const [col, k] of [[edge, h], [fill, h - 1]]) {
      g.fillStyle = col;
      for (let i = 0; i <= steps; i++) {
        const x = Math.round(x0 + (x1 - x0) * i / steps), y = Math.round(y0 + (y1 - y0) * i / steps);
        g.fillRect(x - k, y - k, 2 * k + 1, 2 * k + 1);
      }
    }
  }

  function wordList() {
    const box = $('words');
    box.innerHTML = '';
    for (const p of game.placed.slice().sort((a, b) => a.label.localeCompare(b.label))) {
      const s = document.createElement('span');
      s.textContent = p.label;
      if (game.found.includes(p.w)) s.className = 'got';
      box.appendChild(s);
    }
    $('count').textContent = `${game.found.length}/${game.placed.length}`;
  }
  function hud() {
    $('theme').textContent = game.theme;
    $('time').textContent = Logic.fmt(game.elapsed);
    $('streak').textContent = Daily.liveStreak(stats, Daily.dateKey());
  }

  function draw(now) {
    const g = px.g;
    g.fillStyle = C.black; g.fillRect(0, 0, px.w, px.h);
    g.fillStyle = '#0c0c0c';
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if ((r + c) & 1) g.fillRect(ox + c * cell, oy + r * cell, cell, cell);
    if (!game) return;
    game.placed.forEach((p, i) => {
      if (!game.found.includes(p.w)) return;
      const [a, b, c, d] = Logic.ends(p), ramp = COLORS[i % COLORS.length];
      capsule(g, a, b, c, d, ramp[1], ramp[0]);
    });
    if (flash && flash.until > now) {
      const ramp = flash.bad ? RAMPS.red : RAMPS.gray;
      if ((now / 70 | 0) % 2) capsule(g, ...flash.cells, ramp[1], ramp[0]);
    }
    if (drag) capsule(g, drag.r0, drag.c0, drag.r1, drag.c1, '#005800', C.lime);
    else if (anchor) capsule(g, anchor[0], anchor[1], anchor[0], anchor[1], '#005800', C.lime);
    const hint = game.hintAt && (now / 250 | 0) % 2;
    for (let r = 0; r < N; r++) {
      const row = rows[r];
      for (let c = 0; c < N; c++) {
        const ch = row[c].toUpperCase(), [x, y] = center(r, c);
        const col = hint && game.hintAt[0] === r && game.hintAt[1] === c ? C.gold : C.white;
        Pixel.text(g, ch, x - 2, y - 3, 1, col);
      }
    }
    fx.step(1 / 60); fx.draw(g);
  }

  let last = 0;
  function frame(now) {
    if (phase === 'play' && last) {
      const dt = Math.min(1, (now - last) / 1000), before = Math.floor(game.elapsed);
      game.elapsed += dt;
      if (Math.floor(game.elapsed) !== before) { $('time').textContent = Logic.fmt(game.elapsed); if (Math.floor(game.elapsed) % 5 === 0) persist(); }
    }
    last = now;
    draw(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---- input: drag a line, or tap first then last letter
  function cellAt(e) {
    const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / px.P - ox, y = (e.clientY - b.top) / px.P - oy;
    return [Math.max(0, Math.min(N - 1, Math.floor(y / cell))), Math.max(0, Math.min(N - 1, Math.floor(x / cell)))];
  }
  cv.addEventListener('pointerdown', e => {
    if (phase !== 'play') return;
    cv.setPointerCapture(e.pointerId);
    const [r, c] = cellAt(e);
    if (anchor) { const [r1, c1] = Logic.snap(anchor[0], anchor[1], r, c); drag = { r0: anchor[0], c0: anchor[1], r1, c1, tap: true }; }
    else drag = { r0: r, c0: c, r1: r, c1: c };
    Juice.sfx('tap', { volume: 0.5 });
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || drag.tap) return;
    const [r, c] = cellAt(e), [r1, c1] = Logic.snap(drag.r0, drag.c0, r, c);
    if (r1 !== drag.r1 || c1 !== drag.c1) { drag.r1 = r1; drag.c1 = c1; Juice.sfx('key', { pitch: 0.8 + Math.max(Math.abs(r1 - drag.r0), Math.abs(c1 - drag.c0)) * 0.08 }); }
  });
  const release = () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.r0 === d.r1 && d.c0 === d.c1) { anchor = anchor ? null : [d.r0, d.c0]; return; }
    anchor = null;
    attempt(d.r0, d.c0, d.r1, d.c1);
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', () => { drag = null; });

  function attempt(r0, c0, r1, c1) {
    const p = Logic.match(game.placed, r0, c0, r1, c1);
    if (!p || game.found.includes(p.w)) {
      flash = { cells: [r0, c0, r1, c1], until: performance.now() + 300, bad: !p };
      if (!p) { Juice.sfx('error', { volume: 0.5 }); Juice.haptic('light'); }
      return;
    }
    game.found.push(p.w);
    if (game.hintAt) game.hintAt = null;
    persist();
    const ramp = COLORS[game.placed.indexOf(p) % COLORS.length];
    const [a, b, c, d] = Logic.ends(p), [x0, y0] = center(a, b), [x1, y1] = center(c, d);
    for (let i = 0; i <= 4; i++) fx.burst(Math.round(x0 + (x1 - x0) * i / 4), Math.round(y0 + (y1 - y0) * i / 4), [ramp[2], ramp[3], C.white], 6, 40, 30);
    Juice.sfx('coin', { pitch: 1 + game.found.length * 0.04 }); Juice.haptic('medium');
    wordList();
    const span = [...$('words').children].find(s => s.textContent === p.label);
    if (span) Juice.punch(span);
    if (game.found.length === game.placed.length) win();
  }

  function win() {
    phase = 'won';
    let isBest = false;
    if (mode === 'daily') {
      stats = Daily.record(stats, game.date, true);
      isBest = !stats.bestTime || game.elapsed < stats.bestTime;
      if (isBest) stats.bestTime = game.elapsed;
      Daily.save(K_STATS, stats);
    }
    persist();
    Juice.sfx('win'); Juice.haptic('success'); Juice.shake(cv, 6);
    for (let k = 0; k < 6; k++) fx.burst(Math.random() * px.w, Math.random() * px.h, [C.lime, C.gold, C.pink, C.sky], 14, 70, 40);
    hud();
    setTimeout(() => showOver(isBest), 1200);
  }

  function showOver(isBest) {
    const cells = [[t.time, Logic.fmt(game.elapsed)], [t.best, stats.bestTime ? Logic.fmt(stats.bestTime) : '-'], [t.streak, Daily.liveStreak(stats, Daily.dateKey())]];
    $('statsBox').innerHTML = cells.map(([k, v]) => `<div><b>${v}</b>${k}</div>`).join('');
    $('overTheme').textContent = game.theme;
    $('newBest').hidden = !(isBest && mode === 'daily');
    $('over').hidden = false;
  }

  function start(m, fresh) {
    mode = m; drag = anchor = flash = null;
    game = m === 'daily' ? dailyGame() : practiceGame(fresh);
    rows = game.grid.map(r => [...r]);
    persist();
    ['menu', 'over', 'help'].forEach(id => { $(id).hidden = true; });
    wordList(); hud();
    Juice.sfx('whoosh');
    phase = game.found.length === game.placed.length ? 'won' : 'play';
    if (phase === 'won') setTimeout(() => showOver(false), 300);
  }

  function menu() {
    if (game && phase === 'play') persist();
    phase = 'menu';
    const d = dailyGame();
    $('dailyInfo').textContent = d.found.length === d.placed.length ? Pixel.ICON.check + ' ' + t.done : d.found.length ? t.inProgress : d.theme;
    const p = Daily.load(K_PRACTICE);
    $('practiceInfo').textContent = p && p.lang === lang && p.found.length && p.found.length < p.placed.length ? t.inProgress : '';
    $('menuStreak').textContent = `${Pixel.ICON.fire} ${t.dstreak}: ${Daily.liveStreak(stats, Daily.dateKey())}`;
    ['over', 'help'].forEach(id => { $(id).hidden = true; });
    $('menu').hidden = false;
  }

  $('hint').onclick = () => {
    if (phase !== 'play') return;
    const left = game.placed.filter(p => !game.found.includes(p.w));
    if (!left.length) return;
    const p = left[Math.floor(Math.random() * left.length)];
    game.hintAt = [p.r, p.c]; game.elapsed += 20;
    Juice.sfx('beep'); hud(); persist();
  };
  $('playDaily').onclick = () => { Juice.sfx('tap'); start('daily'); };
  $('playPractice').onclick = () => { Juice.sfx('tap'); start('practice'); };
  $('showHelp').onclick = () => { Juice.sfx('tap'); $('help').hidden = false; };
  document.querySelectorAll('.close-btn').forEach(b => { b.onclick = () => { Juice.sfx('tap'); $('help').hidden = true; }; });
  document.querySelectorAll('.to-menu').forEach(b => { b.onclick = () => { Juice.sfx('tap'); menu(); }; });
  $('again').onclick = () => { Juice.sfx('tap'); start('practice', true); };
  $('home').onclick = () => { Juice.sfx('tap'); menu(); };
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && game) persist(); });

  // Test hook for tools/bot.py: viewport centre of a cell.
  window.__seek = () => {
    const b = cv.getBoundingClientRect();
    const at = (r, c) => { const [x, y] = center(r, c); return [b.left + (x + 0.5) * px.P, b.top + (y + 0.5) * px.P]; };
    return { phase, mode, found: game ? game.found.slice() : [], stats, elapsed: game && game.elapsed,
      words: game ? game.placed.map(p => { const [a, b2, c, d] = Logic.ends(p); return { w: p.w, from: at(a, b2), to: at(c, d) }; }) : [] };
  };

  menu();
})();
