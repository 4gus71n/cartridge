// Tubes renderer: pixel canvas (games/DESIGN.md). Rules in logic.js.
(() => {
  const T = {
    en: { level: 'Level', solved: 'Sorted!', next: 'Next level', moves: 'Moves', harder: 'It gets harder from here.' },
    es: { level: 'Nivel', solved: '¡Ordenado!', next: 'Siguiente nivel', moves: 'Movimientos', harder: 'Desde aquí se pone difícil.' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  const { C, RAMPS } = Pixel;
  const BALLS = ['red', 'gold', 'green', 'blue', 'purple', 'orange', 'pink', 'cyan', 'gray', 'brown'].map(k => RAMPS[k]);
  const BR = 4, BD = 2 * BR + 1, TW = BD + 4, TH = 4 * BD + 7; // ball radius/diameter, tube inner size
  const $ = id => document.getElementById(id);
  const cv = $('c'), fx = Pixel.particles();
  const ballSprites = BALLS.map(r => Pixel.sphere(BR, r, 3));

  let level = +localStorage.getItem('tubes.level') || 1;
  let state, history, moves = 0, sel = -1, fly = null, flash = {}, shake = {}, boxes = [], last = 0;
  try { state = JSON.parse(localStorage.getItem('tubes.state')); history = JSON.parse(localStorage.getItem('tubes.history')) || []; moves = history.length; } catch (_) { state = null; }
  if (!Array.isArray(state)) newLevel();

  function save() {
    localStorage.setItem('tubes.level', level);
    localStorage.setItem('tubes.state', JSON.stringify(state));
    localStorage.setItem('tubes.history', JSON.stringify(history.slice(-200)));
  }
  function newLevel() { state = Logic.generate(level); history = []; moves = 0; sel = -1; fly = null; save(); }

  // Tube rectangles in pixels: up to 6 per row, rows centred, a brick shelf under each row.
  function layout(px) {
    const n = state.length, rows = n > 6 ? 2 : 1, perRow = Math.ceil(n / rows);
    const gap = Math.min(14, Math.floor((px.w - perRow * TW) / (perRow + 1)));
    const rowH = TH + 30, top = Math.max(18, Math.floor((px.h - rows * rowH) / 2) + 8);
    boxes = state.map((_, i) => {
      const r = Math.floor(i / perRow), inRow = r === rows - 1 ? n - perRow * r : perRow, k = i - perRow * r;
      const x0 = Math.floor((px.w - (inRow * TW + (inRow - 1) * gap)) / 2);
      return { x: x0 + k * (TW + gap), y: top + r * rowH, row: r };
    });
  }

  function ballPos(i, slot) { const b = boxes[i]; return [b.x + TW / 2 | 0, b.y + TH - 3 - BR - slot * BD]; }

  function drawTube(g, i, now) {
    const b = boxes[i], dx = shake[i] ? Math.round(Math.sin(now / 20) * 2) : 0, x = b.x + dx, y = b.y;
    const done = Logic.tubeDone(state[i]), edge = flash[i] ? C.gold : done ? C.lime : i === sel ? C.pink : C.silver;
    g.fillStyle = '#0c0c24'; g.fillRect(x + 1, y, TW - 2, TH - 2); // glass
    g.fillStyle = '#1c1c44'; g.fillRect(x + 2, y + 2, 1, TH - 8);   // glint
    g.fillStyle = edge;
    g.fillRect(x, y, 1, TH - 3); g.fillRect(x + TW - 1, y, 1, TH - 3);           // walls
    g.fillRect(x + 1, y + TH - 3, 1, 1); g.fillRect(x + TW - 2, y + TH - 3, 1, 1); // stepped bottom corners
    g.fillRect(x + 2, y + TH - 2, TW - 4, 1);
    g.fillRect(x - 1, y - 1, 3, 1); g.fillRect(x + TW - 2, y - 1, 3, 1);           // rim
    const hide = fly && fly.to === i ? 1 : 0;
    state[i].forEach((c, slot) => {
      if (slot === state[i].length - 1 && (hide || i === sel)) return;
      const [bx, by] = ballPos(i, slot);
      g.drawImage(ballSprites[c], bx - BR + dx, by - BR);
    });
    if (done) { g.fillStyle = C.tan; g.fillRect(x + 2, y - 3, TW - 4, 3); g.fillStyle = C.peach; g.fillRect(x + 3, y - 3, TW - 6, 1); } // cork
  }

  function drawShelf(g, y, x0, x1) {
    for (let x = x0; x < x1; x++) for (let j = 0; j < 6; j++) {
      const brick = j === 0 || j === 3 || ((x + (j < 3 ? 0 : 4)) % 8 === 0);
      g.fillStyle = j === 0 ? C.peach : brick ? C.brown : C.orange; g.fillRect(x, y + j, 1, 1);
    }
  }

  function draw(px, now) {
    const g = px.g;
    g.fillStyle = C.black; g.fillRect(0, 0, px.w, px.h);
    layout(px);
    const rows = {};
    boxes.forEach(b => { rows[b.row] = rows[b.row] || [b.x, b.x + TW, b.y]; rows[b.row][0] = Math.min(rows[b.row][0], b.x); rows[b.row][1] = Math.max(rows[b.row][1], b.x + TW); });
    Object.values(rows).forEach(([a, z, y]) => drawShelf(g, y + TH, a - 6, z + 6));
    state.forEach((_, i) => drawTube(g, i, now));
    if (sel >= 0 && state[sel].length) { // lifted ball bobs above its tube
      const b = boxes[sel], bob = Math.round(Math.sin(now / 120) * 1.5);
      g.drawImage(ballSprites[state[sel][state[sel].length - 1]], b.x + TW / 2 - BR | 0, b.y - BD - 4 + bob);
    }
    if (fly) {
      const k = Math.min(1, (now - fly.t0) / 220), [ax, ay] = fly.a, [bx, by] = fly.b, lift = Math.min(ay, by) - 16;
      const x = ax + (bx - ax) * k, y = k < 0.5 ? ay + (lift - ay) * (k * 2) ** 0.5 : lift + (by - lift) * ((k - 0.5) * 2) ** 2;
      g.drawImage(ballSprites[fly.color], Math.round(x) - BR, Math.round(y) - BR);
      if (k >= 1) land();
    }
    fx.draw(g);
    Pixel.text(g, `${t.moves} ${moves}`, 4, px.h - 9, 1, C.gray);
  }

  function land() {
    const i = fly.to; fly = null;
    Juice.sfx('pop', { pitch: 0.8 + state[i].length * 0.12 }); Juice.haptic('light');
    if (Logic.tubeDone(state[i])) {
      const [x, y] = ballPos(i, 2);
      flash[i] = 1; setTimeout(() => delete flash[i], 400);
      Juice.sfx('coin'); Juice.haptic('success');
      fx.burst(x, y, [...BALLS[state[i][0]].slice(1), C.white], 26, 70);
    }
    if (Logic.isSolved(state)) setTimeout(win, 300);
  }

  function hit(e) {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / px.P, y = (e.clientY - r.top) / px.P;
    return boxes.findIndex(b => x >= b.x - 4 && x <= b.x + TW + 4 && y >= b.y - 22 && y <= b.y + TH + 6);
  }
  function nope(i) { shake[i] = 1; setTimeout(() => delete shake[i], 250); Juice.sfx('error'); Juice.haptic('error'); }

  cv.addEventListener('pointerdown', e => {
    const i = hit(e);
    if (i < 0 || fly || !$('win').hidden) return;
    if (sel < 0) {
      if (!state[i].length || Logic.tubeDone(state[i])) return nope(i);
      sel = i; Juice.sfx('tap', { pitch: 1.2 }); Juice.haptic('light'); return;
    }
    if (i === sel) { sel = -1; Juice.sfx('tap', { pitch: 0.8 }); return; }
    if (!Logic.canMove(state, sel, i)) return nope(i);
    const b = boxes[sel];
    fly = { a: [b.x + TW / 2, b.y - BD - 4 + BR], b: ballPos(i, state[i].length), color: state[sel][state[sel].length - 1], to: i, t0: performance.now() };
    history.push(state); moves++;
    state = Logic.move(state, sel, i);
    sel = -1; save();
  });

  function win() {
    Juice.sfx('win'); Juice.haptic('success');
    for (let k = 0; k < 5; k++) setTimeout(() => fx.burst(px.w * (0.15 + 0.175 * k), px.h * 0.35, BALLS.map(r => r[2]), 24, 90), k * 110);
    $('winText').textContent = `${t.moves}: ${moves}` + (level === 1 ? ` · ${t.harder}` : '');
    level++; newLevel();
    setTimeout(() => { $('win').hidden = false; }, 500);
  }

  $('next').onclick = () => { $('win').hidden = true; Juice.sfx('whoosh'); $('level').textContent = level; };
  $('undo').onclick = () => { if (!history.length || fly) return; state = history.pop(); moves = history.length; sel = -1; save(); Juice.sfx('tap', { pitch: 0.7 }); };
  $('restart').onclick = () => { if (!history.length || fly) return; state = history[0]; history = []; moves = 0; sel = -1; save(); Juice.sfx('whoosh'); };
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };

  const px = Pixel.screen(cv, 104);
  $('level').textContent = level;
  function frame(now) {
    const dt = Math.min(0.033, (now - (last || now)) / 1000); last = now;
    fx.step(dt); draw(px, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
