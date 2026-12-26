// Hamster Home renderer: a garden hedge maze of 12-px tiles, 9 tiles across, camera follows the hamster.
// Rules (maze, taps, paths) live in logic.js. Look: games/DESIGN.md.
(() => {
  const T = { en: { yay: 'Yay!' }, es: { yay: '¡Bien!' } };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });

  const $ = id => document.getElementById(id), C = Pixel.C;
  const TS = 12, VIEW = 9, STEP_MS = 140;
  const KEY = 'hamster-maze.';
  const cv = $('c'), g = cv.getContext('2d'), fx = Pixel.particles();

  // ---- sprites (string art, see DESIGN.md) ----
  const HAM_BODY = ['.oo.....oo.', 'oeoooooooeo', 'ooooooooooo', 'oowkpppwkoo', 'opkkpppkkpo', 'oppppnppppo', '.occccccco.', '..occccco..'];
  const HAM = [[...HAM_BODY, '..ff...ff..'], [...HAM_BODY, '.ff.....ff.']];
  const HAM_BLINK = HAM[0].map((r, i) => (i === 3 ? 'oopppppppoo' : i === 4 ? 'opkkpppkkpo' : r));
  const HAM_HAPPY = HAM[0].map((r, i) => (i === 3 ? 'oopkpppkpoo' : i === 4 ? 'opkpkpkpkpo' : r));
  const HC = { o: C.orange, e: C.rose, p: C.peach, k: C.black, w: C.white, n: C.pink, r: C.rose, c: C.cream, f: C.rose };
  const SEED = ['..k..', '.kgk.', '.kwk.', 'kgkgk', 'kwkgk', '.kgk.', '..k..'];
  const SC = { k: C.ink, g: C.gray, w: C.white };
  const HOUSE = ['.....rr.....', '....rRRr....', '...rRRRRr...', '..rRRRRRRr..', '.rRRRRRRRRr.', 'rrrrrrrrrrrr',
    '.wwwwwwwwww.', '.wwwbbbbwgw.', '.wwbkkkkbww.', '.wwbkkkkbww.', '.wwbkkkkbww.', '.wwbkkkkbww.'];
  const HOC = { r: C.maroon, R: C.red, w: C.white, b: C.tan, k: C.brown, g: C.sky };

  function outlined(rows, x, y, colors, out = C.brown) {
    const sil = Object.fromEntries(Object.keys(colors).map(k => [k, out]));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) Pixel.sprite(g, rows, x + dx, y + dy, sil);
    Pixel.sprite(g, rows, x, y, colors);
  }
  for (const c of document.querySelectorAll('.seedIcon')) {
    const sg = c.getContext('2d');
    sg.fillStyle = C.white; sg.fillRect(3, 0, 1, 8); // white halo so the dark seed reads on black
    Pixel.sprite(sg, SEED, 3, 4, { k: C.silver, g: C.gray, w: C.white });
  }

  // ---- tiles, prerendered per level ----
  const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
  function bake(m) {
    const c = document.createElement('canvas');
    c.width = m.W * TS; c.height = m.H * TS;
    const b = c.getContext('2d');
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      const X = x * TS, Y = y * TS;
      if (m.grid[y][x]) { // hedge: leafy green with light top-left, dark bottom-right
        for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
          let v = 0.55 + Pixel.dither(X + i, Y + j) * 0.5 + (((hash(X + i, Y + j) >> 5) & 7) - 3.5) * 0.03;
          const open = (dx, dy) => !(m.grid[y + dy] && m.grid[y + dy][x + dx]);
          if (j < 2 && open(0, -1)) v += 0.4;
          if (i < 1 && open(-1, 0)) v += 0.25;
          if (j > TS - 3 && open(0, 1)) v -= 0.5;
          if (i > TS - 2 && open(1, 0)) v -= 0.3;
          b.fillStyle = Pixel.RAMPS.green[v < 0.3 ? 0 : v < 0.6 ? 1 : v < 0.9 ? 2 : 3];
          b.fillRect(X + i, Y + j, 1, 1);
        }
      } else { // sandy path with specks and a soft shadow under hedges
        b.fillStyle = C.cream; b.fillRect(X, Y, TS, TS);
        for (let k = 0; k < 4; k++) {
          const h = hash(x * 5 + k, y * 3 - k);
          b.fillStyle = k & 1 ? C.peach : '#e8c890';
          b.fillRect(X + (h % TS), Y + ((h >> 4) % TS), 1, 1);
        }
        if (m.grid[y - 1] && m.grid[y - 1][x]) { b.fillStyle = '#e0b878'; b.fillRect(X, Y, TS, 2); }
      }
    }
    return c;
  }

  // ---- state ----
  let level = Math.max(1, +localStorage.getItem(KEY + 'level') || 1);
  let total = +localStorage.getItem(KEY + 'seeds') || 0;
  let m, tiles, glow, queue = [], pending = null, from, to, stepAt = 0, face = 1;
  let cam = { x: 0, y: 0 }, view = { w: VIEW * TS, h: 200, k: 1 }, marks = [], target = null;
  let won = false, wonAt = 0, tapped = false, shakeAt = -1e9;

  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };

  // Tiny square-wave tunes built from the kit's 'beep' (1250 Hz × pitch).
  const NOTE = { C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, C6: 1047, E6: 1319 };
  function tune(notes, gap = 110) {
    notes.forEach((n, i) => n && setTimeout(() => Juice.sfx('beep', { pitch: NOTE[n] / 1250, volume: 0.45 }), i * gap));
  }

  function start() {
    m = Logic.create(level);
    tiles = bake(m);
    from = to = { ...m.pos }; queue = []; pending = null; target = null; won = false; marks = [];
    glow = Logic.reachable(m);
    $('level').textContent = level; $('seeds').textContent = total; $('win').hidden = true;
    fit(); snapCam();
    tune(['C5', 'E5', 'G5', 'E5', 'C6']);
  }

  function fit() {
    const box = $('board').getBoundingClientRect();
    view.k = box.width / (VIEW * TS);
    view.w = VIEW * TS; view.h = Math.max(TS * 5, Math.min(m.H * TS, Math.floor(box.height / view.k)));
    cv.width = view.w; cv.height = view.h;
    cv.style.width = box.width + 'px'; cv.style.height = view.h * view.k + 'px';
    g.imageSmoothingEnabled = false;
  }
  addEventListener('resize', () => { if (m) { fit(); snapCam(); } });

  // Hamster position in tiles (fractional while walking).
  function hamPos(now) {
    const f = Math.min(1, (now - stepAt) / STEP_MS);
    return { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f };
  }
  function camGoal(now) {
    const h = hamPos(now), goal = {};
    for (const [a, size, n] of [['x', view.w, m.W], ['y', view.h, m.H]]) {
      const world = n * TS;
      goal[a] = world <= size ? (world - size) / 2 : Math.max(0, Math.min(world - size, (h[a] + 0.5) * TS - size / 2));
    }
    return goal;
  }
  function snapCam() { if (m) cam = camGoal(performance.now()); }

  // ---- input ----
  function toTile(e) {
    const r = cv.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / view.k + Math.round(cam.x)) / TS, y: ((e.clientY - r.top) / view.k + Math.round(cam.y)) / TS };
  }
  cv.addEventListener('pointerdown', e => {
    if (won) return;
    const p = toTile(e), now = performance.now();
    // While walking, aim from the tile the hamster is heading to.
    const at = m.pos; m.pos = queue.length || now - stepAt < STEP_MS ? to : m.pos;
    const r = Logic.tap(m, p.x, p.y);
    m.pos = at;
    if (r.miss) {
      marks.push({ x: p.x * TS, y: p.y * TS, at: now, bad: true });
      Juice.sfx('tap', { pitch: 0.5, volume: 0.5 }); Juice.haptic('light');
      shakeAt = now;
      return;
    }
    tapped = true;
    target = { x: r.x, y: r.y, at: now };
    Juice.sfx('pop', { volume: 0.6 }); Juice.haptic('light');
    if (now - stepAt < STEP_MS) { pending = r.path; queue = []; } else queue = r.path;
  });

  function advance(now) {
    if (now - stepAt < STEP_MS) return;
    if (pending) { queue = pending; pending = null; }
    if (to.x !== m.pos.x || to.y !== m.pos.y) arrive(now);
    if (!queue.length || won) return;
    const next = queue.shift();
    from = { ...m.pos }; to = next; stepAt = now;
    if (next.x !== from.x) face = next.x > from.x ? 1 : -1;
    Juice.sfx('tap', { pitch: queue.length & 1 ? 1.3 : 1.5, volume: 0.25 });
  }
  function arrive(now) {
    const ev = Logic.step(m, to);
    glow = Logic.reachable(m);
    if (target && target.x === to.x && target.y === to.y) target = null;
    if (ev.includes('seed')) {
      total++; localStorage.setItem(KEY + 'seeds', total);
      $('seeds').textContent = total; Juice.punch($('seeds'));
      Juice.sfx('coin'); Juice.haptic('light');
      fx.burst((to.x + 0.5) * TS, (to.y + 0.5) * TS, [C.gold, C.white, C.cream], 14, 50);
      marks.push({ x: (to.x + 0.5) * TS, y: to.y * TS, at: now, plus: true });
    }
    if (ev.includes('exit')) celebrate(now);
  }

  function celebrate(now) {
    won = true; wonAt = now; queue = []; pending = null; target = null;
    level++; localStorage.setItem(KEY + 'level', level);
    Juice.sfx('win'); Juice.haptic('success');
    setTimeout(() => tune(['G5', 'C6', 'E6', null, 'C6', 'E6']), 450);
    const r = cv.getBoundingClientRect(), hx = (m.exit.x + 0.5) * TS - Math.round(cam.x), hy = (m.exit.y + 0.5) * TS - Math.round(cam.y);
    const cx = r.left + hx * view.k, cy = r.top + hy * view.k;
    for (let i = 0; i < 3; i++) setTimeout(() => {
      Juice.burst(cx, cy, { color: [C.gold, C.pink, C.sky, C.lime, C.white], count: 26, speed: 420 });
      fx.burst(hx + Math.round(cam.x), hy + Math.round(cam.y), [C.gold, C.pink, C.white, C.sky], 20, 70);
    }, i * 350);
    setTimeout(() => {
      $('got').textContent = `${m.got}/${m.got + m.seeds.length}`;
      $('win').hidden = false;
      Juice.punch($('next'));
    }, 1700);
  }
  $('next').onclick = () => { Juice.sfx('whoosh'); start(); };

  // ---- draw ----
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    advance(now);
    const goal = camGoal(now);
    cam.x += (goal.x - cam.x) * Math.min(1, dt * 8); cam.y += (goal.y - cam.y) * Math.min(1, dt * 8);
    const ox = Math.round(cam.x), oy = Math.round(cam.y);
    g.fillStyle = C.black; g.fillRect(0, 0, view.w, view.h);
    g.save(); g.translate(-ox, -oy);
    g.drawImage(tiles, 0, 0);

    // Out-of-reach path is dimmed with a dither, so the tappable area around the hamster glows.
    const x0 = Math.max(0, Math.floor(ox / TS)), y0 = Math.max(0, Math.floor(oy / TS));
    const x1 = Math.min(m.W, Math.ceil((ox + view.w) / TS)), y1 = Math.min(m.H, Math.ceil((oy + view.h) / TS));
    g.fillStyle = 'rgba(60,36,0,0.42)';
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (m.grid[y][x] || (!won && glow.has(y * m.W + x))) continue;
      g.fillRect(x * TS, y * TS, TS, TS);
    }

    // Home (exit) with a bobbing heart above it.
    Pixel.sprite(g, HOUSE, m.exit.x * TS + 6, m.exit.y * TS + 6, HOC);
    if (!won) Pixel.text(g, Pixel.ICON.heart, m.exit.x * TS + 3, m.exit.y * TS - 9 + ((now / 300 | 0) % 2), 1, C.pink);
    for (const s of m.seeds) {
      const bob = ((now / 250 + s.x + s.y) | 0) % 2;
      g.fillStyle = 'rgba(80,48,0,0.35)'; g.fillRect(s.x * TS + 4, s.y * TS + 10, 4, 1);
      Pixel.sprite(g, SEED, s.x * TS + 6, s.y * TS + 5 - bob, SC);
    }

    // Destination marker: blinking corner brackets.
    if (target && (now / 200 | 0) % 2 === 0) {
      const X = target.x * TS, Y = target.y * TS; g.fillStyle = C.white;
      for (const [a, b2] of [[0, 0], [TS - 3, 0], [0, TS - 3], [TS - 3, TS - 3]]) {
        g.fillRect(X + a, Y + b2, 3, 1); g.fillRect(X + a + (a ? 2 : 0), Y + b2, 1, 3);
        g.fillRect(X + a, Y + b2 + (b2 ? 2 : 0), 3, 1);
      }
    }

    // Hamster.
    const h = hamPos(now), walking = now - stepAt < STEP_MS || queue.length;
    let hx = Math.round((h.x + 0.5) * TS), hy = Math.round((h.y + 0.5) * TS) - 1;
    if (now - shakeAt < 300) hx += Math.round(Math.sin((now - shakeAt) / 30) * 1.5);
    if (won) { const tt = (now - wonAt) / 220; hy -= Math.round(Math.abs(Math.sin(tt)) * 5); }
    let rows = walking ? HAM[(now / 90 | 0) % 2] : won ? HAM_HAPPY : (now % 3200 < 140 ? HAM_BLINK : HAM[0]);
    if (face < 0) rows = rows.map(r => [...r].reverse().join(''));
    g.fillStyle = 'rgba(80,48,0,0.4)'; g.fillRect(hx - 4, hy + 5, 9, 2);
    if (!won || now - wonAt < 1500) outlined(rows, hx, hy, HC);

    // First-time hint: a bouncing arrow over a glowing tile next to the hamster.
    if (!tapped && !walking) {
      const n = Logic.neighbours(m.grid, m.pos.x, m.pos.y).find(p => p.x > m.pos.x || p.y > m.pos.y) || Logic.neighbours(m.grid, m.pos.x, m.pos.y)[0];
      if (n) {
        const fwd = Logic.path(m, m.pos, m.exit) || [n], tip = fwd[Math.min(3, fwd.length - 1)];
        Pixel.text(g, Pixel.ICON.down, tip.x * TS + 3, tip.y * TS - 6 + ((now / 250 | 0) % 2) * 2, 1, C.white);
      }
    }

    // Tap feedback: grey puff for a tap that's too far, "+1" for a seed.
    marks = marks.filter(k => now - k.at < 600);
    for (const k of marks) {
      const a = (now - k.at) / 600;
      if (k.bad) {
        g.fillStyle = C.silver; const r = 2 + Math.round(a * 4);
        for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) g.fillRect(Math.round(k.x + dx), Math.round(k.y + dy), 1, 1);
      } else Pixel.text(g, '+1', Math.round(k.x - 6), Math.round(k.y - a * 10), 1, C.gold);
    }
    fx.step(dt); fx.draw(g);
    g.restore();
    requestAnimationFrame(frame);
  }

  // Hook for tools/bot.py: state + where to tap for a tile.
  window.__hm = () => {
    const r = cv.getBoundingClientRect(), now = performance.now(), goal = camGoal(now);
    return {
      level, total, won, pos: m.pos, exit: m.exit, W: m.W, H: m.H, seeds: m.seeds.length, got: m.got,
      idle: !queue.length && !pending && now - stepAt >= STEP_MS && Math.abs(goal.x - cam.x) < 0.5 && Math.abs(goal.y - cam.y) < 0.5,
      route: Logic.path(m, m.pos, m.exit), glow: [...glow],
      client: [r.left, r.top, view.k, Math.round(cam.x), Math.round(cam.y), TS],
    };
  };

  start();
  requestAnimationFrame(frame);
})();
