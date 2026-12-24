// Circuit renderer: 14-px tiles on a pixel canvas (games/DESIGN.md). Rules in logic.js.
(() => {
  const T = {
    en: { level: 'Level', solved: 'All lit!', next: 'Next level', moves: 'Turns' },
    es: { level: 'Nivel', solved: '¡Todo encendido!', next: 'Siguiente nivel', moves: 'Giros' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  const { C } = Pixel;
  const TS = 14, PAD = 3, M = TS >> 1; // tile size, board padding, tile centre
  const $ = id => document.getElementById(id);
  const cv = $('c'), g = cv.getContext('2d'), fx = Pixel.particles();
  const SPR = {
    lampOff: ['.ggg.', 'gkkkg', 'gkkkg', 'gkkkg', '.ggg.'],
    lampOn: ['.yyy.', 'ywwwy', 'ywwwy', 'ywwwy', '.yyy.'],
    battery: ['..ww..', 'rrrrrr', 'rwrrrr', 'rrrrrr', 'kkkkkk', 'kkkkkk'],
  };
  const COL = { g: C.gray, k: C.ink, y: C.gold, w: C.white, r: C.red };

  let level = +localStorage.getItem('circuit.level') || 1;
  let p, turns = 0, lit = new Set(), flash = {}, last = 0;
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
    const box = $('board').getBoundingClientRect(), k = Math.min((box.width - 24) / cv.width, (box.height - 32) / cv.height);
    cv.style.width = cv.width * k + 'px'; cv.style.height = cv.height * k + 'px';
  }

  const ARM = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  function drawTile(i, now) {
    const x = PAD + (i % p.w) * TS, y = PAD + ((i / p.w) | 0) * TS, on = lit.has(i), m = Logic.mask(p.tiles[i]);
    g.fillStyle = flash[i] ? C.ink : '#0c0c24'; g.fillRect(x + 1, y + 1, TS - 2, TS - 2);          // panel
    g.fillStyle = '#1c1c44'; g.fillRect(x + 1, y + 1, TS - 2, 1); g.fillRect(x + 1, y + 1, 1, TS - 2); // bevel light
    g.fillStyle = C.black; g.fillRect(x + 1, y + TS - 2, TS - 2, 1); g.fillRect(x + TS - 2, y + 1, 1, TS - 2);
    const wire = on ? C.gold : C.gray, edge = on ? C.cream : C.silver;
    for (let b = 0; b < 4; b++) if (m & (1 << b)) {
      const [dx, dy] = ARM[b];
      for (let k = 0; k <= M; k++) {
        const wx = x + M + dx * k, wy = y + M + dy * k;
        g.fillStyle = wire; g.fillRect(wx - 1, wy - 1, 3, 3);
        g.fillStyle = edge; g.fillRect(dx ? wx : wx - 1, dy ? wy : wy - 1, 1, 1); // 1-px highlight on the wire
      }
    }
    g.fillStyle = wire; g.fillRect(x + M - 2, y + M - 2, 4, 4);
    if (i === p.src) Pixel.sprite(g, SPR.battery, x + M, y + M, COL);
    else if (Logic.degree(p.tiles[i].m) === 1) {
      if (on && (now / 400 | 0) % 2) { g.fillStyle = C.cream; g.fillRect(x + M - 4, y + M - 4, 9, 9); } // glow pulse
      Pixel.sprite(g, on ? SPR.lampOn : SPR.lampOff, x + M, y + M, COL);
    }
  }

  function draw(now) {
    g.fillStyle = C.black; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = C.navy; g.fillRect(0, 0, cv.width, 1); g.fillRect(0, cv.height - 1, cv.width, 1); g.fillRect(0, 0, 1, cv.height); g.fillRect(cv.width - 1, 0, 1, cv.height);
    for (let i = 0; i < p.tiles.length; i++) drawTile(i, now);
    fx.draw(g);
  }

  function centre(i) { return [PAD + (i % p.w) * TS + M, PAD + ((i / p.w) | 0) * TS + M]; }

  cv.addEventListener('pointerdown', e => {
    if (!$('win').hidden) return;
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * cv.width - PAD, y = (e.clientY - r.top) / r.height * cv.height - PAD;
    const cx = Math.floor(x / TS), cy = Math.floor(y / TS);
    if (cx < 0 || cy < 0 || cx >= p.w || cy >= p.h) return;
    const i = cy * p.w + cx;
    p.tiles[i].r = (p.tiles[i].r + 1) & 3;
    turns++; flash[i] = 1; setTimeout(() => delete flash[i], 80);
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
