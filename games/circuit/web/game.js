// Circuit renderer: 18-px tiles on a pixel canvas (games/DESIGN.md). Rules in logic.js.
(() => {
  const T = {
    en: { level: 'Level', solved: 'All lit!', next: 'Next level', moves: 'Turns' },
    es: { level: 'Nivel', solved: '¡Todo encendido!', next: 'Siguiente nivel', moves: 'Giros' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  const { C } = Pixel;
  // 18-px cells: a 1-px gap, then a 16-px panel. Wires are 2 px wide on the panel's centre line.
  const TS = 18, PAD = 4, S = 16, H = S / 2, SPIN = 140; // cell, board padding, panel, panel centre, rotate ms
  const $ = id => document.getElementById(id);
  const cv = $('c'), g = cv.getContext('2d'), fx = Pixel.particles();
  // Bulb with its screw base pointing down (south); drawn rotated so the base faces the tile's one wire.
  const BULB = [
    '...oooo...',
    '..oggggo..',
    '.ohgggggo.',
    'ohgggggggo',
    'oggffffggo',
    'oggfggfggo',
    '.ogfggfgo.',
    '..ofggfo..',
    '...oggo...',
    '...bbbb...',
    '...dddd...',
    '...bbbb...',
  ];
  const BATTERY = [
    '...ssss...',
    '.kkkkkkkk.',
    '.kcyyyytk.',
    '.kcyyrytk.',
    '.kcyrrytk.',
    '.kcrrrrtk.',
    '.kcyyrrtk.',
    '.kcyyrytk.',
    '.kcyyyytk.',
    '.kcyyyytk.',
    '.kttttttk.',
    '.kkkkkkkk.',
  ];
  const BULB_OFF = { o: C.gray, g: C.black, h: C.gray, f: C.ink, b: C.gray, d: C.ink };
  const BULB_ON = { o: C.gold, g: C.cream, h: C.white, f: C.orange, b: C.silver, d: C.gray };
  const BAT = { s: C.silver, k: C.black, c: C.cream, y: C.gold, t: C.tan, r: C.black };
  const PANEL = '#200058', PANEL_SRC = C.brown, RIM = C.navy; // RAMPS.purple[0], a dim blue lit edge
  const ARM = [[7, 0, 2, 8], [8, 7, 8, 2], [7, 8, 2, 8], [0, 7, 8, 2]];      // N E S W wire rects
  const PAD_R = [[6, 0, 4, 1], [15, 6, 1, 4], [6, 15, 4, 1], [0, 6, 1, 4]]; // edge sockets
  const sc = document.createElement('canvas'), sg = sc.getContext('2d'); // tile art for the spin
  const rc = document.createElement('canvas'), rg = rc.getContext('2d');
  sc.width = sc.height = rc.width = rc.height = S;

  let level = +localStorage.getItem('circuit.level') || 1;
  let p, turns = 0, lit = new Set(), spin = {}, last = 0;
  try { p = JSON.parse(localStorage.getItem('circuit.puzzle')); turns = +localStorage.getItem('circuit.turns') || 0; } catch (_) { p = null; }
  if (!p || !p.tiles) newLevel(); else setup();

  function save() {
    localStorage.setItem('circuit.level', level);
    localStorage.setItem('circuit.puzzle', JSON.stringify(p));
    localStorage.setItem('circuit.turns', turns);
  }
  function newLevel() { p = Logic.generate(level); turns = 0; save(); setup(); }
  function setup() {
    $('level').textContent = level;
    cv.width = p.w * TS + PAD * 2; cv.height = p.h * TS + PAD * 2;
    g.imageSmoothingEnabled = false;
    lit = Logic.powered(p);
    fit();
  }
  function fit() {
    const box = $('board').getBoundingClientRect(), dpr = devicePixelRatio || 1;
    let k = Math.min((box.width - 16) / cv.width, (box.height - 16) / cv.height);
    k = Math.max(1, Math.floor(k * dpr)) / dpr; // whole device pixels per art pixel: no uneven pixels
    cv.style.width = cv.width * k + 'px'; cv.style.height = cv.height * k + 'px';
  }

  // Wires, sockets and bulb of tile i in panel coordinates (0..15).
  function art(c, i, now) {
    const on = lit.has(i), m = Logic.mask(p.tiles[i]), lamp = i !== p.src && Logic.degree(m) === 1;
    const d = Math.abs(i % p.w - p.src % p.w) + Math.abs((i / p.w | 0) - (p.src / p.w | 0));
    const pulse = on && ((now / 110 | 0) - d) % 10 === 0; // a bright ripple running out from the battery
    const hi = on ? (pulse ? C.white : C.cream) : C.gray, lo = on ? C.gold : C.gray;
    for (let b = 0; b < 4; b++) if (m & (1 << b)) {
      const [px, py, pw, ph] = PAD_R[b], [x, y, w, h] = ARM[b];
      c.fillStyle = on ? C.white : C.silver; c.fillRect(px, py, pw, ph); // pin where the wire leaves the tile
      c.fillStyle = lo; c.fillRect(x, y, w, h);
      c.fillStyle = hi; c.fillRect(x, y, w === 2 ? 1 : w, h === 2 ? 1 : h); // light side: top/left
    }
    if (Logic.degree(m) >= 3) { // solder joint: a T or a cross, never two wires crossing over
      c.fillStyle = lo; c.fillRect(6, 6, 4, 4); c.fillStyle = hi; c.fillRect(6, 6, 3, 1); c.fillRect(6, 6, 1, 3);
    }
    if (!lamp) return;
    c.save(); c.translate(H, H); c.rotate(((Math.log2(m) - 2) & 3) * Math.PI / 2);
    if (on) { // twinkling dithered halo around the glass
      c.fillStyle = C.gold;
      const ph = (now / 300 | 0) & 1;
      for (let y = -8; y < 8; y++) for (let x = -8; x < 8; x++) {
        const r = Math.hypot(x + 0.5, y + 2);
        if (r > 5.6 && r < 7.4 && ((x + y + ph) & 1)) c.fillRect(x, y, 1, 1);
      }
    }
    Pixel.sprite(c, BULB, 0, 0, on ? BULB_ON : BULB_OFF);
    c.restore();
  }

  // Copy sc onto the board rotated by angle a (nearest neighbour, so the turn stays crisp pixels).
  function blitRotated(x, y, a) {
    const src = sg.getImageData(0, 0, S, S).data, out = rg.createImageData(S, S), cs = Math.cos(a), sn = Math.sin(a);
    for (let v = 0; v < S; v++) for (let u = 0; u < S; u++) {
      const dx = u + 0.5 - H, dy = v + 0.5 - H, sx = Math.floor(cs * dx + sn * dy + H), sy = Math.floor(-sn * dx + cs * dy + H);
      if (sx < 0 || sy < 0 || sx >= S || sy >= S) continue;
      const k = (v * S + u) * 4, j = (sy * S + sx) * 4;
      for (let q = 0; q < 4; q++) out.data[k + q] = src[j + q];
    }
    rg.putImageData(out, 0, 0); g.drawImage(rc, x, y);
  }

  function drawTile(i, now) {
    const x = PAD + (i % p.w) * TS + 1, y = PAD + ((i / p.w) | 0) * TS + 1;
    g.fillStyle = i === p.src ? PANEL_SRC : PANEL; g.fillRect(x, y, S, S);       // recessed panel:
    g.fillStyle = C.black; g.fillRect(x, y, S, 1); g.fillRect(x, y, 1, S);       // shadowed top/left lip
    g.fillStyle = i === p.src ? C.tan : RIM; g.fillRect(x + 1, y + S - 1, S - 1, 1); g.fillRect(x + S - 1, y + 1, 1, S - 1); // lit bottom/right
    const t = spin[i] ? (now - spin[i]) / SPIN : 1;
    if (t < 1) {
      sg.clearRect(0, 0, S, S); art(sg, i, now);
      blitRotated(x, y, -(1 - t) * (1 - t) * Math.PI / 2); // ease out from the old orientation
    } else {
      delete spin[i];
      g.save(); g.translate(x, y); art(g, i, now); g.restore();
    }
    if (i === p.src) Pixel.sprite(g, BATTERY, x + H, y + H, BAT);
  }

  function draw(now) {
    g.fillStyle = C.black; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = C.navy; g.fillRect(0, 0, cv.width, 1); g.fillRect(0, cv.height - 1, cv.width, 1); g.fillRect(0, 0, 1, cv.height); g.fillRect(cv.width - 1, 0, 1, cv.height);
    for (let i = 0; i < p.tiles.length; i++) drawTile(i, now);
    fx.draw(g);
  }

  function centre(i) { return [PAD + (i % p.w) * TS + (TS >> 1), PAD + ((i / p.w) | 0) * TS + (TS >> 1)]; }

  cv.addEventListener('pointerdown', e => {
    if (!$('win').hidden) return;
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * cv.width - PAD, y = (e.clientY - r.top) / r.height * cv.height - PAD;
    const cx = Math.floor(x / TS), cy = Math.floor(y / TS);
    if (cx < 0 || cy < 0 || cx >= p.w || cy >= p.h) return;
    const i = cy * p.w + cx;
    p.tiles[i].r = (p.tiles[i].r + 1) & 3;
    turns++; spin[i] = performance.now();
    Juice.sfx('tap', { pitch: 0.9 + Math.random() * 0.2 }); Juice.haptic('light');
    const now = Logic.powered(p), lamps = Logic.lamps(p).filter(j => now.has(j) && !lit.has(j));
    lamps.forEach(j => fx.burst(...centre(j), [C.gold, C.cream, C.white], 10, 40));
    if (lamps.length) { Juice.sfx('coin', { pitch: 1 + Math.min(lamps.length, 5) * 0.08 }); Juice.haptic('medium'); }
    lit = now; save();
    if (Logic.isSolved(p)) setTimeout(win, 300);
  });

  function win() {
    Juice.sfx('win'); Juice.haptic('success');
    Logic.lamps(p).forEach((i, k) => setTimeout(() => fx.burst(...centre(i), [C.gold, C.white, C.red], 16, 60), k * 40));
    $('moves').textContent = `${t.moves}: ${turns}`;
    level++; // persist now: a reload after a win must open the next level, not the solved board
    localStorage.setItem('circuit.level', level); localStorage.removeItem('circuit.puzzle');
    setTimeout(() => { $('win').hidden = false; }, 600);
  }

  $('next').onclick = () => { $('win').hidden = true; Juice.sfx('whoosh'); newLevel(); };
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  addEventListener('resize', fit);
  function frame(now) { const dt = Math.min(0.033, (now - (last || now)) / 1000); last = now; fx.step(dt); draw(now); requestAnimationFrame(frame); }
  requestAnimationFrame(frame);
})();
