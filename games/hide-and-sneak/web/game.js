// Hide & Sneak renderer: an 80s top-down house of 8-px tiles. The robber hides in the furniture (only his eyes
// show); tap to walk the cop over, standing next to his hiding spot makes him jump out and run. Rules: logic.js.
(() => {
  const T = {
    en: { found: 'Found', hint: 'Find the robber! Tap to move', got: 'Found!', empty: '?' },
    es: { found: 'Hallado', hint: '¡Encuentra al ladrón! Toca para moverte', got: '¡Te vi!', empty: '?' },
  };
  const lang = new URLSearchParams(location.search).get('lang') || (navigator.language || 'en').slice(0, 2);
  const t = T[lang] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });

  const $ = id => document.getElementById(id), C = Pixel.C, R = Pixel.RAMPS;
  const TS = 8, COP_MS = 150, ROB_MS = 95, HOP_MS = 260, KEY = 'hide-and-sneak.found';
  const h = Logic.house(), W = h.W * TS, H = h.H * TS;
  const cv = $('c'), g = cv.getContext('2d'), fx = Pixel.particles(), rnd = Logic.rng(Date.now());
  cv.width = W; cv.height = H;

  // ---------- art ----------
  const canvas = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };
  function px(b, x, y, w, hh, c) { b.fillStyle = c; b.fillRect(x, y, w, hh); }
  // Bevelled block, light from the top-left: ramp = [shadow, dark, mid, light].
  function box(b, x, y, w, hh, r, out = C.ink) {
    px(b, x, y, w, hh, out); px(b, x + 1, y + 1, w - 2, hh - 2, r[2]);
    px(b, x + 1, y + 1, w - 2, 1, r[3]); px(b, x + 1, y + 1, 1, hh - 2, r[3]);
    px(b, x + 1, y + hh - 2, w - 2, 1, r[1]); px(b, x + w - 2, y + 2, 1, hh - 3, r[1]);
  }
  const WHITE = [C.gray, C.silver, '#e4e4e4', C.white], WOOD = R.brown, DARK = ['#000', C.ink, '#383838', C.gray];

  function leaves(b, cx, cy, r) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y) / r;
      if (d > 1.05) continue;
      const v = 0.9 - d * 0.5 - (x + y) * 0.12 + Pixel.dither(x + 8, y + 8) * 0.3;
      px(b, cx + x, cy + y, 1, 1, v > 0.85 ? C.mint : v > 0.55 ? C.lime : v > 0.3 ? C.green : C.forest);
    }
  }

  const FURN_ART = {
    sofa(b) { box(b, 0, 0, 24, 4, R.green); box(b, 0, 2, 4, 6, R.green); box(b, 20, 2, 4, 6, R.green);
      box(b, 3, 3, 9, 5, R.green); box(b, 12, 3, 9, 5, R.green); },
    tv(b) { box(b, 0, 0, 7, 16, WOOD); box(b, 1, 2, 5, 12, DARK); px(b, 2, 3, 3, 10, '#0088d8'); px(b, 2, 3, 1, 3, C.ice);
      px(b, 3, 14, 1, 1, C.red); },
    armchair(b) { box(b, 0, 0, 8, 3, R.green); box(b, 0, 1, 2, 7, R.green); box(b, 6, 1, 2, 7, R.green); box(b, 2, 2, 4, 6, R.green); },
    plant(b) { box(b, 2, 4, 5, 4, R.orange); leaves(b, 4, 3, 3); px(b, 2, 1, 1, 1, C.mint); },
    counter(b) { box(b, 0, 0, 24, 8, WHITE); px(b, 3, 2, 8, 4, C.gray); px(b, 4, 3, 6, 2, C.ice); px(b, 6, 1, 2, 2, C.silver);
      px(b, 14, 3, 7, 1, C.gray); px(b, 14, 2, 3, 1, C.red); px(b, 19, 2, 2, 1, C.gold); },
    stove(b) { box(b, 0, 0, 8, 8, DARK); for (const [x, y] of [[1, 1], [4, 1], [1, 4], [4, 4]]) { px(b, x, y, 3, 3, C.gray); px(b, x + 1, y + 1, 1, 1, C.red); }
      px(b, 1, 7, 6, 1, C.silver); },
    fridge(b) { box(b, 0, 0, 8, 16, WHITE); px(b, 1, 6, 6, 1, C.gray); px(b, 6, 2, 1, 3, C.gray); px(b, 6, 8, 1, 5, C.gray);
      px(b, 2, 9, 2, 2, C.red); px(b, 3, 3, 1, 1, C.lime); },
    table(b) { for (const x of [4, 10, 16]) { box(b, x, 0, 4, 3, WOOD); box(b, x, 13, 4, 3, WOOD); }
      box(b, 1, 2, 22, 12, R.orange); for (const x of [5, 11, 17]) { px(b, x, 4, 3, 2, C.white); px(b, x, 10, 3, 2, C.white); }
      leaves(b, 12, 7, 1); px(b, 11, 8, 3, 1, C.peach); },
    sideboard(b) { box(b, 0, 1, 24, 7, WOOD); for (const x of [5, 11, 17]) px(b, x, 3, 2, 1, C.gold);
      px(b, 3, 0, 3, 3, C.cream); px(b, 4, 3, 1, 1, C.tan); box(b, 16, 0, 5, 3, R.blue); },
    aquarium(b) { box(b, 0, 0, 7, 16, DARK); px(b, 1, 1, 5, 14, '#0088d8'); px(b, 1, 1, 5, 2, C.sky);
      px(b, 2, 6, 2, 1, C.orange); px(b, 4, 10, 2, 1, C.gold); px(b, 4, 4, 1, 1, C.ice); px(b, 2, 12, 1, 1, C.ice); px(b, 1, 14, 5, 1, C.tan); },
    wardrobe(b) { box(b, 0, 0, 7, 16, WOOD); px(b, 1, 8, 5, 1, C.brown); px(b, 3, 3, 1, 3, C.gold); px(b, 3, 10, 1, 3, C.gold); },
    piano(b) { box(b, 0, 0, 7, 16, DARK); px(b, 4, 1, 2, 14, C.white); for (let y = 2; y < 15; y += 2) px(b, 4, y, 1, 1, C.ink);
      px(b, 1, 2, 2, 4, C.cream); },
    boxes(b) { for (const x of [0, 8]) { box(b, x, 0, 8, 8, R.gold); px(b, x + 3, 1, 2, 6, C.cream); } px(b, 10, 5, 3, 1, C.maroon); },
    tub(b) { box(b, 0, 0, 24, 8, WHITE); px(b, 2, 2, 20, 4, C.sky); px(b, 3, 2, 18, 1, C.ice); px(b, 20, 3, 1, 2, C.silver); px(b, 6, 4, 2, 1, C.white); },
    toilet(b) { box(b, 1, 0, 6, 3, WHITE); box(b, 1, 2, 6, 6, WHITE); px(b, 2, 4, 4, 3, C.ice); },
    hamper(b) { box(b, 1, 1, 6, 7, R.gold); for (let y = 3; y < 7; y += 2) px(b, 2, y, 4, 1, C.tan); px(b, 2, 1, 4, 1, C.cream); px(b, 5, 0, 2, 2, C.pink); },
    desk(b) { box(b, 0, 0, 16, 8, WOOD); box(b, 3, 0, 7, 4, DARK); px(b, 4, 1, 5, 2, '#0088d8'); px(b, 4, 1, 2, 1, C.ice);
      px(b, 3, 5, 7, 2, C.silver); px(b, 12, 4, 2, 2, C.white); },
    bookshelf(b) { box(b, 0, 0, 7, 24, WOOD); const cols = [C.red, C.sky, C.gold, C.green, C.lilac, C.orange];
      for (let y = 2, i = 0; y < 22; y += 5) for (let x = 1; x < 6; x++, i++) px(b, x, y, 1, 4 - (i % 2), cols[(i * 7 + y) % cols.length]); },
    closet(b) { box(b, 0, 0, 16, 8, WOOD); px(b, 8, 1, 1, 6, C.brown); px(b, 6, 3, 1, 2, C.gold); px(b, 9, 3, 1, 2, C.gold); },
    bench(b) { box(b, 0, 1, 16, 7, WOOD); px(b, 2, 3, 3, 2, C.red); px(b, 6, 3, 3, 2, C.red); px(b, 10, 3, 4, 2, C.navy); },
  };
  const furnArt = h.furn.map(f => { const c = canvas(f.w * TS, f.h * TS); FURN_ART[f.kind](c.getContext('2d')); return c; });

  // Floors, walls, rugs, windows, front door: baked once.
  const WINDOWS = ['0,3', '15,4', '0,11', '15,11', '0,20', '15,20', '0,15', '4,0', '11,0', '13,0'];
  function bake() {
    const c = canvas(W, H), b = c.getContext('2d');
    const at = (x, y) => (h.map[y] || '')[x] || ' ';
    for (let y = 0; y < h.H; y++) for (let x = 0; x < h.W; x++) {
      const ch = at(x, y), X = x * TS, Y = y * TS;
      if (ch === ' ') continue;
      if (ch === '#') {
        px(b, X, Y, TS, TS, C.orange);
        for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
          const yy = Y + j, xx = X + i;
          if (yy % 4 === 3 || (xx + ((yy >> 2) % 2) * 4) % 8 === 7) px(b, xx, yy, 1, 1, C.maroon);
          else if (yy % 4 === 0) px(b, xx, yy, 1, 1, C.peach);
        }
        if (WINDOWS.includes(x + ',' + y)) {
          const vert = x === 0 || x === h.W - 1;
          const [wx, wy, ww, wh] = vert ? [X + 2, Y, 4, TS] : [X, Y + 2, TS, 4];
          px(b, wx, wy, ww, wh, C.white); px(b, wx + 1, wy + 1, ww - 2, wh - 2, C.sky); px(b, wx + 1, wy + 1, 1, 1, C.ice);
        }
        continue;
      }
      for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
        const xx = X + i, yy = Y + j;
        let col;
        if (ch === 'K') col = ((xx >> 2) + (yy >> 2)) % 2 ? C.white : '#d8b8f8';
        else if (ch === 'B') col = i === 0 || j === 0 ? C.ice : C.sky;
        else if (ch === 'E') col = ((xx >> 2) + (yy >> 2)) % 2 ? C.orange : C.peach;
        else if (ch === '.') col = j % 2 ? C.tan : C.gold;
        else { // wood planks, 3 px tall, staggered seams
          const row = (yy / 3) | 0;
          col = yy % 3 === 2 || (xx + row * 5) % 13 === 0 ? C.orange : (row % 2 ? C.peach : '#f0a050');
        }
        px(b, xx, yy, 1, 1, col);
      }
      if (at(x, y - 1) === '#') { b.fillStyle = 'rgba(0,0,0,0.28)'; b.fillRect(X, Y, TS, 2); }
    }
    rug(b, 2 * TS + 2, 3 * TS - 2, 3 * TS - 4, 2 * TS + 2, C.forest, C.green, C.lime);
    rug(b, 3 * TS, 13 * TS, 5 * TS, 7 * TS, C.maroon, C.red, C.peach);
    px(b, 5 * TS, 28 * TS + 3, 3 * TS - 2, 5, C.forest); px(b, 5 * TS + 1, 28 * TS + 4, 3 * TS - 4, 3, C.green); // doormat
    px(b, 5 * TS + 4, 29 * TS, 2 * TS, 4, C.brown); px(b, 5 * TS + 5, 29 * TS + 1, 2 * TS - 2, 2, C.tan); // front door
    return c;
  }
  function rug(b, x, y, w, hh, dk, md, lt) {
    px(b, x, y, w, hh, dk); px(b, x + 1, y + 1, w - 2, hh - 2, md);
    for (let j = 3; j < hh - 3; j++) for (let i = 3; i < w - 3; i++)
      if (((Math.abs(((i - 3) % 6) - 2.5) + Math.abs(((j - 3) % 6) - 2.5)) | 0) === 2) px(b, x + i, y + j, 1, 1, lt);
    for (let i = 2; i < w - 2; i += 2) { px(b, x + i, y + 2, 1, 1, lt); px(b, x + i, y + hh - 3, 1, 1, lt); }
  }
  const house = bake();

  // Characters, 8×10 string art (DESIGN.md), two walking frames.
  const legs = [['.nn..nn.', '.kk..kk.'], ['..nnnn..', '..k..k..']];
  const COP = legs.map(l => ['..nnnn..', '.nnynnn.', '.kkkkkk.', '..pppp..', '..kppk..', '.bbybbb.', 'pbbbbbbp', '.bbbbbb.', ...l]);
  const rlegs = [['.gg..gg..', '.kk..kk..'], ['..gggg...', '..k..k...']];
  const ROB = rlegs.map(l => ['..kkkk...', '.kkkkkk..', '.pppppp..', '.kwkkwk..', '.pppppp.s', '.wkwkwkss', 'pkwkwkpss', '.wkwkwk.s', ...l]);
  const CC = { n: C.navy, y: C.gold, k: C.ink, p: C.peach, b: C.blue, w: C.white, g: C.gray, s: C.tan };
  function person(rows, x, y, face) {
    if (face < 0) rows = rows.map(r => [...r].reverse().join(''));
    const sil = Object.fromEntries(Object.keys(CC).map(k => [k, '#000']));
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x - 3, y + 5, 7, 2);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) Pixel.sprite(g, rows, x + dx, y + dy, sil);
    Pixel.sprite(g, rows, x, y, CC);
  }

  // ---------- state ----------
  let found = +localStorage.getItem(KEY) || 0;
  const cop = { pos: { ...Logic.COP_START }, from: { ...Logic.COP_START }, to: { ...Logic.COP_START }, at: -1e9, queue: [], pending: null, face: 1, target: -1 };
  const rob = { state: 'run', spot: -1, steps: [], from: { x: 5, y: 15 }, to: { x: 5, y: 15 }, at: 0, face: 1, hidAt: 0, hop: null };
  const wiggle = new Map(), marks = [];
  let tapped = false, mark = null, lastRustle = 0;

  $('found').textContent = found;
  $('hint').textContent = found ? '' : t.hint;
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  const NOTE = { C5: 523, D5: 587, E5: 659, G5: 784, A5: 880, C6: 1047 };
  const tune = (notes, gap = 90, vol = 0.35) => notes.forEach((n, i) => n && setTimeout(() => Juice.sfx('beep', { pitch: NOTE[n] / 1250, volume: vol }), i * gap));
  const center = f => ({ x: (f.x + f.w / 2) * TS, y: (f.y + f.h / 2) * TS });

  // Robber picks a spot away from the cop and runs there.
  function flee(now) {
    const next = Logic.chooseSpot(h, rnd, rob.spot, cop.to);
    if (rob.spot >= 0) {
      const run = Logic.escape(h, rob.spot, next, cop.to);
      const c = center(h.furn[rob.spot]);
      rob.hop = { from: { x: c.x, y: c.y }, to: { x: run.start.x * TS + 4, y: run.start.y * TS + 2 }, at: now, out: true };
      rob.from = rob.to = run.start; rob.steps = run.steps;
      rob.state = 'out'; wiggle.set(rob.spot, now);
    } else {
      rob.steps = Logic.path(h, rob.from, (x, y) => Logic.touches(h, x, y, next)) || [];
      rob.state = 'run';
    }
    rob.spot = next; rob.at = now;
  }

  function flush(now) {
    found++; localStorage.setItem(KEY, found);
    $('found').textContent = found; Juice.punch($('found'));
    if (found === 1) $('hint').textContent = '';
    const c = center(h.furn[rob.spot]);
    marks.push({ x: c.x, y: c.y - 6, at: now, text: '!', color: C.white, big: true });
    marks.push({ x: c.x, y: c.y + 12, at: now + 150, text: t.got, color: C.gold });
    fx.burst(c.x, c.y, [C.white, C.cream, C.silver, C.gold], 22, 60);
    Juice.sfx('hit'); Juice.haptic('success'); Juice.shake(cv, 5);
    setTimeout(() => tune(['G5', 'E5', 'C5', 'E5', 'G5', 'C6'], 70, 0.3), 250);
    flee(now);
  }

  // ---------- input ----------
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect(), k = r.width / W, now = performance.now();
    const tx = (e.clientX - r.left) / k / TS, ty = (e.clientY - r.top) / k / TS;
    const walking = now - cop.at < COP_MS;
    const res = Logic.tap(h, walking ? cop.to : cop.pos, tx, ty);
    tapped = true; cop.target = res.furn;
    const end = res.path[res.path.length - 1] || (walking ? cop.to : cop.pos);
    mark = { x: end.x, y: end.y, furn: res.furn, at: now };
    Juice.sfx('pop', { volume: 0.5 }); Juice.haptic('light');
    if (walking) { cop.pending = res.path; cop.queue = []; } else { cop.queue = res.path; if (!res.path.length) arrived(now); }
  });

  // ---------- update ----------
  function copStep(now) {
    if (now - cop.at < COP_MS) return;
    if (cop.pending) { cop.queue = cop.pending; cop.pending = null; }
    if (cop.to.x !== cop.pos.x || cop.to.y !== cop.pos.y) {
      cop.pos = { ...cop.to };
      if (rob.state === 'hidden' && Logic.touches(h, cop.pos.x, cop.pos.y, rob.spot)) flush(now);
      if (!cop.queue.length) arrived(now);
    }
    if (!cop.queue.length) return;
    const n = cop.queue.shift();
    cop.from = { ...cop.pos }; cop.to = n; cop.at = now;
    if (n.x !== cop.from.x) cop.face = n.x > cop.from.x ? 1 : -1;
    Juice.sfx('tap', { pitch: cop.queue.length & 1 ? 1.1 : 1.3, volume: 0.15 });
  }
  function arrived(now) {
    mark = null;
    const f = cop.target; cop.target = -1;
    if (f < 0 || (rob.state === 'hidden' && f === rob.spot) || !Logic.touches(h, cop.pos.x, cop.pos.y, f)) return;
    if (rob.spot === f) return; // he's on his way there right now
    wiggle.set(f, now);
    const c = center(h.furn[f]);
    marks.push({ x: c.x, y: c.y - 8, at: now, text: t.empty, color: C.silver });
    Juice.sfx('error', { volume: 0.35 }); Juice.haptic('light');
  }

  function robStep(now) {
    if (rob.state === 'out' && now - rob.hop.at >= HOP_MS) { rob.state = 'run'; rob.at = now; rob.hop = null; }
    if (rob.state === 'in' && now - rob.hop.at >= HOP_MS) {
      rob.state = 'hidden'; rob.hidAt = lastRustle = now; rob.hop = null; wiggle.set(rob.spot, now);
      const c = center(h.furn[rob.spot]);
      fx.burst(c.x, c.y, [C.silver, C.white], 8, 30);
      Juice.sfx('pop', { pitch: 0.7, volume: 0.4 });
      if (Logic.touches(h, cop.pos.x, cop.pos.y, rob.spot)) flush(now);
    }
    if (rob.state !== 'run' || now - rob.at < ROB_MS) return;
    rob.from = { ...rob.to };
    if (!rob.steps.length) { // next to the new spot: hop in
      const c = center(h.furn[rob.spot]);
      rob.hop = { from: { x: rob.to.x * TS + 4, y: rob.to.y * TS + 2 }, to: c, at: now, out: false };
      rob.state = 'in';
      return;
    }
    const n = rob.steps.shift();
    if (n.x !== rob.to.x) rob.face = n.x > rob.to.x ? 1 : -1;
    rob.to = n; rob.at = now;
  }

  // A long hunt: the spot rustles and he giggles, every 6 s after the first 10 s.
  function rustle(now) {
    if (rob.state !== 'hidden' || now - rob.hidAt < 10000 || now - lastRustle < 6000) return;
    lastRustle = now; wiggle.set(rob.spot, now);
    tune(['A5', 'G5', 'A5'], 80, 0.18);
  }

  // ---------- draw ----------
  function fit() {
    const box2 = $('board').getBoundingClientRect(), k = Math.min(box2.width / W, box2.height / H);
    cv.style.width = Math.floor(W * k) + 'px'; cv.style.height = Math.floor(H * k) + 'px';
  }
  addEventListener('resize', fit); fit();

  const lerp = (a, b, f) => a + (b - a) * f;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    copStep(now); robStep(now); rustle(now);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.drawImage(house, 0, 0);

    for (const f of h.furn) {
      const w0 = wiggle.get(f.id), wt = w0 === undefined ? 1 : (now - w0) / 360;
      const dx = wt < 1 ? Math.round(Math.sin(wt * Math.PI * 6) * 1.4) : 0;
      g.drawImage(furnArt[f.id], f.x * TS + dx, f.y * TS);
      if (rob.state === 'hidden' && rob.spot === f.id) eyes(f, now, dx);
    }

    if (mark && (now / 180 | 0) % 2 === 0) { // where the cop is heading
      const X = mark.x * TS, Y = mark.y * TS; g.fillStyle = C.white;
      for (const [a, b2] of [[0, 0], [6, 0], [0, 6], [6, 6]]) { g.fillRect(X + a, Y + b2, 2, 1); g.fillRect(X + a + (a ? 1 : 0), Y + b2 - (b2 ? 1 : 0), 1, 2); }
    }

    // Characters, back to front.
    const actors = [];
    const cf = Math.min(1, (now - cop.at) / COP_MS), copWalk = cf < 1 || cop.queue.length;
    actors.push({ y: lerp(cop.from.y, cop.to.y, cf), draw: () => person(COP[copWalk ? (now / 110 | 0) % 2 : 0],
      Math.round(lerp(cop.from.x, cop.to.x, cf) * TS + 4), Math.round(lerp(cop.from.y, cop.to.y, cf) * TS + 2), cop.face) });
    if (rob.state === 'run') {
      const rf = Math.min(1, (now - rob.at) / ROB_MS);
      const x = lerp(rob.from.x, rob.to.x, rf) * TS + 4, y = lerp(rob.from.y, rob.to.y, rf) * TS + 2;
      actors.push({ y: y / TS, draw: () => person(ROB[(now / 80 | 0) % 2], Math.round(x), Math.round(y), rob.face) });
    } else if (rob.hop) {
      const f = Math.min(1, (now - rob.hop.at) / HOP_MS);
      const x = lerp(rob.hop.from.x, rob.hop.to.x, f), y = lerp(rob.hop.from.y, rob.hop.to.y, f) - Math.sin(f * Math.PI) * 7;
      actors.push({ y: 99, draw: () => person(ROB[1], Math.round(x), Math.round(y), rob.hop.to.x >= rob.hop.from.x ? 1 : -1) });
    }
    actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());

    // Bouncing arrow on the cop until the first tap.
    if (!tapped) Pixel.text(g, Pixel.ICON.down, cop.pos.x * TS + 1, cop.pos.y * TS - 16 + ((now / 250 | 0) % 2) * 2, 1, C.white);

    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i], a = (now - m.at) / 900;
      if (a > 1) { marks.splice(i, 1); continue; }
      if (a < 0) continue;
      const s = m.big ? 2 : 1, wdt = Pixel.textWidth(m.text, s);
      const x = Math.max(1, Math.min(W - wdt - 1, Math.round(m.x - wdt / 2))), y = Math.max(m.big ? 2 : 10, Math.round(m.y - a * 10));
      Pixel.text(g, m.text, x + 1, y + 1, s, '#000'); Pixel.text(g, m.text, x, y, s, m.color);
    }
    fx.step(dt); fx.draw(g);
    requestAnimationFrame(frame);
  }

  // Only his eyes: a dark gap with two blinking eyes that follow the cop.
  function eyes(f, now, dx) {
    const c = center(f), x = Math.round(c.x) + dx, y = Math.round(c.y) - 1;
    px(g, x - 4, y - 1, 8, 4, '#000');
    if ((now + f.id * 977) % 2700 < 140) { px(g, x - 3, y + 1, 2, 1, C.gray); px(g, x + 1, y + 1, 2, 1, C.gray); return; }
    const look = cop.pos.x * TS + 4 < x - 6 ? 0 : cop.pos.x * TS + 4 > x + 6 ? 1 : (now / 900 | 0) % 2;
    px(g, x - 3, y, 2, 2, C.white); px(g, x + 1, y, 2, 2, C.white);
    px(g, x - 3 + look, y + 1, 1, 1, C.ink); px(g, x + 1 + look, y + 1, 1, 1, C.ink);
  }

  // Hook for smoke/bot scripts.
  window.__hs = () => ({ found, spot: rob.spot, state: rob.state, cop: cop.pos, furn: h.furn[rob.spot] });

  // Opening: the robber dashes from the hall to his first hiding spot.
  flee(performance.now());
  Juice.sfx('whoosh');
  requestAnimationFrame(frame);
})();
