// Fuse renderer: 12-px tiles on a pixel canvas (games/DESIGN.md). Rules in logic.js.
(() => {
  const T = {
    en: { level: 'Level', score: 'Score', power: 'Bombs · Range', bomb: 'Bomb', died: 'Boom!', diedText: 'Caught in the blast.', retry: 'Try again',
      clear: 'Cleared!', clearText: 'Every critter caught.', next: 'Next level' },
    es: { level: 'Nivel', score: 'Puntos', power: 'Bombas · Alcance', bomb: 'Bomba', died: '¡Bum!', diedText: 'Te alcanzó la explosión.', retry: 'Reintentar',
      clear: '¡Superado!', clearText: 'Atrapaste a todos los bichos.', next: 'Siguiente nivel' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  const { C } = Pixel;
  const TS = 12, BW = Logic.W * TS, BH = Logic.H * TS;
  const $ = id => document.getElementById(id);
  const cv = $('c'), g = cv.getContext('2d'), fx = Pixel.particles();
  cv.width = BW; cv.height = BH; g.imageSmoothingEnabled = false;

  const COL = { w: C.white, k: C.ink, r: C.red, b: C.blue, s: C.sky, p: C.lilac, q: C.purple, e: C.white, x: C.black, g: C.gold, o: C.orange, y: C.silver };
  const SPR = {
    hero: [[
      '....rr....', '...wwww...', '..wwwwww..', '.wwkwwkww.', '.wwkwwkww.', '..wwwwww..',
      '...bbbb...', '..bbssbb..', '.wbbbbbbw.', '..bb..bb..', '.kk....kk.'], [
      '....rr....', '...wwww...', '..wwwwww..', '.wwkwwkww.', '.wwkwwkww.', '..wwwwww..',
      '...bbbb...', '..bbssbb..', '.wbbbbbbw.', '.bb....bb.', 'kk......kk']],
    critter: [[
      '...pppp...', '.pppppppp.', 'pppppppppp', 'ppeepeeppp', 'ppexpexppp', 'pppppppppp', 'qqqqqqqqqq', 'qq.qq.qq.q'], [
      '...pppp...', '.pppppppp.', 'pppppppppp', 'pppeepeepp', 'pppexpexpp', 'pppppppppp', 'qqqqqqqqqq', '.qq.qq.qq.']],
    bomb: ['......g...', '.....k....', '...kkkk...', '..kkkkkk..', '.kkyykkkk.', '.kkykkkkk.', '.kkkkkkkk.', '.kkkkkkkk.', '..kkkkkk..', '...kkkk...'],
    iconBomb: ['...g..', '..k...', '.kkkk.', 'kykkkk', 'kkkkkk', '.kkkk.'],
    iconFire: ['..o...', '.oo.o.', '.ogoo.', 'ogggo.', 'ogwgo.', '.ooo..'],
  };

  // Static tiles prerendered once.
  function tile(paint) { const c = document.createElement('canvas'); c.width = c.height = TS; const tg = c.getContext('2d'); paint((x, y, col) => { tg.fillStyle = col; tg.fillRect(x, y, 1, 1); }); return c; }
  const FLOOR = tile(dot => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) dot(x, y, Pixel.dither(x, y) > 0.35 ? '#003800' : C.forest); });
  const PILLAR = tile(dot => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++)
    dot(x, y, x === 0 || y === 0 ? C.silver : x === TS - 1 || y === TS - 1 ? C.ink : Pixel.dither(x, y) > 0.4 ? C.silver : C.gray); });
  const CRATE = tile(dot => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const row = y >> 2, mortar = y % 4 === 3 || (x + (row % 2) * 6) % TS === 0;
    dot(x, y, mortar ? C.brown : (y % 4 === 0 || (x + (row % 2) * 6) % TS === 1) ? C.peach : C.orange); } });

  let level = +localStorage.getItem('fuse.level') || 1, total = +localStorage.getItem('fuse.total') || 0;
  let s, dir = null, last = 0, texts = [];

  function start() {
    s = Logic.create(level, level * 31);
    texts = [];
    $('level').textContent = level; $('over').hidden = true; hud(); fit();
  }
  function hud() { $('score').textContent = total + s.score; $('power').textContent = `${s.player.max} · ${s.player.range}`; }
  function fit() {
    const box = $('board').getBoundingClientRect();
    let k = Math.min((box.width - 12) / BW, (box.height - 8) / BH);
    if (k >= 2) k = Math.floor(k); // whole-pixel scale when there's room
    cv.style.width = BW * k + 'px'; cv.style.height = BH * k + 'px';
  }
  const mid = v => Math.round((v + 0.5) * TS);

  function onEvent(e) {
    if (e === 'drop') { Juice.sfx('tap', { pitch: 0.7 }); Juice.haptic('light'); }
    else if (e === 'die') { Juice.sfx('lose'); Juice.haptic('heavy'); fx.burst(mid(s.player.x), mid(s.player.y), [C.white, C.blue, C.red], 30, 70); setTimeout(() => over(false), 800); }
    else if (e === 'clear') { Juice.sfx('win'); Juice.haptic('success'); setTimeout(() => over(true), 600); }
    else if (e.boom) {
      Juice.sfx('hit', { pitch: 0.8 + Math.random() * 0.3 }); Juice.haptic('medium'); Juice.shake(cv, 6 + e.cells.length / 2);
      for (const [x, y] of e.cells) fx.burst(mid(x), mid(y), [C.gold, C.orange, C.red], 5, 40, -30);
    } else if (e.kill) {
      const [x, y] = e.kill.map(mid);
      Juice.sfx('pop', { pitch: 1.3 }); fx.burst(x, y, [C.lilac, C.purple, C.white], 18, 60);
      texts.push({ x, y: y - 8, str: '+100', c: C.gold, life: 0.9 });
    } else if (e.item) {
      Juice.sfx('coin'); Juice.haptic('success'); Juice.punch($('power'), 1.4);
      texts.push({ x: mid(s.player.x), y: mid(s.player.y) - 10, str: e.item === 'bomb' ? '+1 BOMB' : '+1 FIRE', c: C.white, life: 0.9 });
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

  function draw(now) {
    const f = (now / 160 | 0) % 2;
    for (let y = 0; y < Logic.H; y++) for (let x = 0; x < Logic.W; x++) {
      const c = s.grid[Logic.idx(x, y)];
      g.drawImage(c === 1 ? PILLAR : c === 2 ? CRATE : FLOOR, x * TS, y * TS);
      if (c === 0 && y > 0 && s.grid[Logic.idx(x, y - 1)] !== 0) { g.fillStyle = '#002000'; g.fillRect(x * TS, y * TS, TS, 2); } // drop shadow
      const item = s.items[Logic.idx(x, y)];
      if (item) {
        g.fillStyle = f ? C.blue : C.navy; g.fillRect(x * TS + 1, y * TS + 1, TS - 2, TS - 2);
        Pixel.sprite(g, item === 'bomb' ? SPR.iconBomb : SPR.iconFire, x * TS + 6, y * TS + 6, COL);
      }
    }
    for (const fl of s.flames) { // outer orange, gold, white core; flickers
      const x = fl.x * TS, y = fl.y * TS, j = f;
      g.fillStyle = C.red; g.fillRect(x + j, y + j, TS - 2 * j, TS - 2 * j);
      g.fillStyle = C.orange; g.fillRect(x + 2, y + 2, TS - 4, TS - 4);
      g.fillStyle = C.gold; g.fillRect(x + 3 + j, y + 3 + j, TS - 6 - 2 * j, TS - 6 - 2 * j);
      g.fillStyle = C.white; g.fillRect(x + 5, y + 5, 2, 2);
    }
    for (const b of s.bombs) {
      const fast = b.t < 0.8, spark = (now / (fast ? 60 : 140) | 0) % 2;
      Pixel.sprite(g, SPR.bomb, b.x * TS + 6, b.y * TS + 6 + (spark && fast ? -1 : 0), Object.assign({}, COL, { g: spark ? C.gold : C.red }));
    }
    s.enemies.forEach((e, i) => Pixel.sprite(g, SPR.critter[(f + i) % 2], mid(e.x), mid(e.y) + 1, COL));
    if (!s.dead) {
      const moving = s.player.x !== s.player.tx || s.player.y !== s.player.ty;
      Pixel.sprite(g, SPR.hero[moving ? f : 0], mid(s.player.x), mid(s.player.y), COL);
    }
    fx.draw(g);
    for (const tx of texts) Pixel.text(g, tx.str, Math.round(tx.x - Pixel.textWidth(tx.str) / 2), Math.round(tx.y), 1, tx.c);
  }

  function frame(now) {
    const dt = Math.min(0.033, (now - (last || now)) / 1000); last = now;
    if ($('over').hidden) { Logic.tick(s, dt, dir); while (s.events.length) onEvent(s.events.shift()); }
    fx.step(dt);
    texts = texts.filter(tx => { tx.y -= 14 * dt; return (tx.life -= dt) > 0; });
    draw(now);
    requestAnimationFrame(frame);
  }

  // Thumb pad: direction = the axis the touch is furthest along, so sliding the thumb steers.
  const dpad = $('dpad'), keys = { up: '.u', down: '.d', left: '.l', right: '.r' };
  function steer(e) {
    const r = dpad.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
    const nd = Math.hypot(dx, dy) < 14 ? null : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (nd && nd !== dir) Juice.haptic('light');
    dir = nd;
    for (const [d, sel] of Object.entries(keys)) dpad.querySelector(sel).classList.toggle('on', d === dir);
  }
  dpad.addEventListener('pointerdown', e => { dpad.setPointerCapture(e.pointerId); steer(e); });
  dpad.addEventListener('pointermove', e => { if (dpad.hasPointerCapture(e.pointerId)) steer(e); });
  const release = () => { dir = null; dpad.querySelectorAll('i').forEach(i => i.classList.remove('on')); };
  dpad.addEventListener('pointerup', release); dpad.addEventListener('pointercancel', release);
  $('bomb').addEventListener('pointerdown', e => { e.preventDefault(); if (!Logic.dropBomb(s)) Juice.sfx('error'); });
  $('go').onclick = () => { Juice.sfx('whoosh'); start(); };
  const syncMute = () => { $('mute').textContent = Juice.muted ? '🔇' : '🔊'; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  addEventListener('resize', fit);
  start(); requestAnimationFrame(frame);
})();
