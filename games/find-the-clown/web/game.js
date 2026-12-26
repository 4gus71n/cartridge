// DOM, art and feel. Scene rules live in logic.js; sound/haptics from juice.js, look from pixel.js.
(() => {
  const C = Pixel.C;
  const T = {
    en: { find: 'Find', title: 'Find Pip!', howto: 'Pip the clown is hiding in the crowd. Tap Pip!', play: 'Play', yay: 'Yay! You found Pip!', next: 'Next' },
    es: { find: 'Busca', title: '¡Busca a Pip!', howto: 'Pip el payaso se esconde en la multitud. ¡Toca a Pip!', play: 'Jugar', yay: '¡Bien! ¡Encontraste a Pip!', next: 'Seguir' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  const $ = id => document.getElementById(id);
  const LEVEL_KEY = 'find-the-clown.level'; // every cartridge shares one origin
  let level = Math.max(1, +localStorage.getItem(LEVEL_KEY) || 1);

  // ---------- sprites: string art, 1-px ink outline added when prerendered ----------
  const PIP = ['...y...', '...r...', '..ryr..', '.rrrrr.', 'owwwwwo', 'owewewo', '.wRRRw.', '..www..',
    'yPyPyPy', '.bdbdb.', 'wbbbbbw', '..b.b..', 'rrr.rrr'];
  const PIP_COL = { y: C.gold, r: C.red, o: C.orange, w: C.white, e: C.ink, R: '#f80000', m: C.maroon, P: C.pink, b: C.purple, d: C.gold };

  const SKINS = [C.cream, C.peach, C.tan, '#7c4818'];
  const HAIRS = [C.brown, C.ink, C.gold, C.maroon, C.gray];
  const SHIRTS = [C.blue, C.green, C.sky, C.pink, C.lime, C.orange, C.lilac, C.silver, C.maroon];
  const PANTS = [C.navy, C.brown, C.gray, C.ink];
  const HAT_COL = [C.blue, C.green, C.navy, C.ink, C.tan, C.pink, C.sky];
  const CONE_COL = [C.blue, C.green, C.lilac, C.sky, C.lime];

  function personRows(L) {
    const r = ['.......', '.......', '..aaa..', '.aaaaa.', '.seses.', '.sssss.', '..sss..',
      '.ttttt.', 'ttttttt', 's.ttt.s', '..ppp..', '..p.p..', '.oo.oo.'];
    const set = (row, s) => { r[row] = s; };
    if (L.hair % 2 === 0 && L.hat !== 'tophat') for (const row of [3, 4, 5, 6]) r[row] = 'a' + r[row].slice(1, 6) + 'a';
    if (L.pattern === 'stripes') set(8, 'TTTTTTT');
    if (L.pattern === 'dots') set(8, 'tTtTtTt');
    ({
      cap: () => { set(2, '.hhhh..'); set(3, '.hhhhhh'); },
      beanie: () => { set(1, '...H...'); set(2, '..hhh..'); set(3, '.hhhhh.'); },
      tophat: () => { set(0, '..hhh..'); set(1, '..hhh..'); set(2, '..HHH..'); set(3, '.hhhhh.'); },
      sunhat: () => { set(2, '..hhh..'); set(3, 'hhhhhhh'); },
      bow: () => { set(1, '....HH.'); set(2, '..aaHH.'); },
      cone: () => { set(0, '...H...'); set(1, '...h...'); set(2, '..hHh..'); set(3, '.hhhhh.'); },
      none: () => {},
    })[L.hat]();
    const hat = L.hat === 'cone' ? CONE_COL[L.shirt % CONE_COL.length] : HAT_COL[(L.shirt + L.hair) % HAT_COL.length];
    return [r, { a: HAIRS[L.hair], s: SKINS[L.skin], e: L.skin === 3 ? C.cream : C.ink, t: SHIRTS[L.shirt],
      T: L.shirt === 7 ? C.blue : C.white, p: PANTS[L.pants], o: L.pants === 3 ? C.brown : C.ink, h: hat, H: L.hat === 'cone' ? C.white : C.gold }];
  }

  const G = { g: C.green, l: C.lime, k: C.forest, b: C.brown, t: C.tan, w: C.white, r: C.red, y: C.gold, s: C.silver,
    i: C.ice, n: C.navy, u: C.sky, p: C.pink, c: C.cream, o: C.orange, e: C.ink, a: C.gray, q: C.peach, v: C.purple, m: C.maroon };
  const PROP_ART = {
    tree: ['...lllll...', '..llggglg..', '.lgggggggg.', 'lgggglggggk', 'lggggggggkk', 'gggglgggggk', 'ggggggggggk',
      '.ggglggggk.', '.kggggggkk.', '..kkggkkk..', '....bbb....', '....bbb....', '....bbb....', '....bbb....', '...bbbbb...', '...........'],
    bush: ['..lll..', '.lgglg.', 'lgggggk', 'kgggkkk'],
    bench: ['ttttttttttt', 'bbbbbbbbbbb', 'ttttttttttt', '.a.......a.', '.a.......a.'],
    ball: ['.rr.', 'rwrr', 'rrry', '.ry.'],
    dog: ['.....tt', 't...tte', '.ttttt.', '.ttttt.', '.t.t.t.'],
    flowers: ['p.y.r', 'g.g.g', '.ggg.'],
    umbrella: ['....rrr....', '..rrwwwrr..', '.rwwrrrwwr.', 'rrrrwwwrrrr', 'r.w.r.r.w.r', '.....a.....', '.....a.....',
      '.....a.....', '.....a.....', '.....a.....', '.....a.....', '.....a.....'],
    towel: ['ppppppppp', 'wwwwwwwww', 'ppppppppp', 'wwwwwwwww'],
    castle: ['.r.....r.', 't.t.t.t.t', 'ttttttttt', '.ttttttt.', '.tttbttt.', '.tttbttt.', 'qqqqqqqqq'],
    bucket: ['a..a', 'uuuu', 'uuuu', 'uuuu', '.uu.'],
    balloons: ['.rr.uu.', 'rrrruuu', 'rrr.uuu', '.r.yyu.', '..yyyy.', '..yyyy.', '...yy..', '..a.a..', '..a.a..',
      '...aa..', '...a...', '...a...', '...a...', '...a...', '...a...'],
    drum: ['yyyyyyy', 'rwrwrwr', 'rwrwrwr', 'rwrwrwr', 'rwrwrwr', 'yyyyyyy'],
    popcorn: ['wcwcwcwcw', '.ccwcwcc.', 'rwrwrwrwr', 'rwrwrwrwr', 'rwrwrwrwr', 'rwrwrwrwr', '.rwrwrwr.', '.rwrwrwr.',
      '..aaaaa..', '..a...a..', '.aa...aa.', '.a.....a.'],
    flag: ['ryyy.', 'ryyyy', 'ryy..', 'r....', 'a....', 'a....', 'a....', 'a....', 'a....', 'aa...'],
    lamp: ['yyy', '.e.', '.e.', '.e.', '.e.', '.e.', '.e.', '.e.', '.e.', '.e.', '.e.', '.e.', '.e.', 'eee'],
    car: ['...uuuuu.....', '..uiiuiiu....', '.uuuuuuuuuuu.', 'uuuuuuuuuuuuy', 'uuuuuuuuuuuuu', '.ee.....ee...', '.ee.....ee...'],
    hydrant: ['.r.', 'rrr', '.r.', 'rrr', 'rrr'],
    pine: ['....w....', '...wgw...', '...ggg...', '..wgggw..', '..ggggg..', '.wgggggw.', '.ggggggg.', 'wgggggggw',
      'ggggggggg', '.kkkkkkk.', '....b....', '....b....', '....b....', '.........'],
    snowman: ['..eee..', '..eee..', '.wwwww.', '.wewew.', '.wwoww.', '..www..', '.wwwww.', 'wwwewww', 'wwwwwww', '.wwwww.'],
    sled: ['r......r', 'rrrrrrrr', '.a.a.a.a'],
  };
  const CAR_COLS = [C.sky, C.gold, C.lime, C.pink, C.orange];

  // Prerender rows+colours to a canvas with a 1-px ink outline. flip mirrors it.
  function bake(rows, cols, flip) {
    const w = rows[0].length, h = rows.length, cv = document.createElement('canvas');
    cv.width = w + 2; cv.height = h + 2;
    const g = cv.getContext('2d');
    const ch = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? rows[y][flip ? w - 1 - x : x] : '.');
    const at = (x, y) => ch(x, y) !== '.' && ch(x, y) !== 'S'; // balloon strings stay thin
    g.fillStyle = C.black;
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++)
      if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) g.fillRect(x + 1, y + 1, 1, 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ch(x, y) !== '.') { g.fillStyle = cols[rows[y][flip ? w - 1 - x : x]]; g.fillRect(x + 1, y + 1, 1, 1); }
    return cv;
  }
  const PIP_IMG = bake(PIP, PIP_COL);
  function art(o) {
    if (o.kind === 'clown') return PIP_IMG;
    if (o.kind === 'person') {
      const [rows, cols] = personRows(o.look);
      if (o.look.balloon >= 0) { // a balloon on a string over one shoulder
        rows.unshift('....BB.', '...BBBB', '...BBBB', '....BB.', '.....S.'); cols.B = SHIRTS[o.look.balloon];
        for (let i = 5; i < 14; i++) rows[i] = rows[i].slice(0, 6) + (rows[i][6] === '.' ? 'S' : rows[i][6]);
        cols.S = C.silver;
      }
      return bake(rows, cols, o.look.flip);
    }
    const cols = o.kind === 'car' ? { ...G, u: CAR_COLS[o.x % CAR_COLS.length] } : G;
    return bake(PROP_ART[o.kind], cols, o.kind !== 'tree' && o.x % 2 === 0);
  }

  // ---------- backdrops ----------
  function backdrop(theme, w, h, top) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'), r = Logic.rng(w * 7 + h + theme.length);
    const fill = (c, x, y, ww, hh) => { g.fillStyle = c; g.fillRect(x, y, ww, hh); };
    const speckle = (c, y0, y1, n) => { for (let i = 0; i < n; i++) fill(c, Math.floor(r() * w), y0 + Math.floor(r() * (y1 - y0)), 1, 1); };
    const dith = (c, y0, y1, lvl) => { g.fillStyle = c; for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) if (Pixel.dither(x, y) + 0.5 < lvl) g.fillRect(x, y, 1, 1); };
    const clouds = () => { for (let i = 0; i < 3; i++) { const x = Math.floor(r() * w), y = 2 + Math.floor(r() * (top - 8)); fill(C.white, x, y, 12, 2); fill(C.white, x + 3, y - 2, 6, 2); } };
    if (theme === 'park') {
      fill(C.sky, 0, 0, w, top); clouds();
      fill(C.forest, 0, top - 3, w, 3); fill(C.green, 0, top, w, h - top); dith(C.lime, top, h, 0.12);
      for (let y = top; y < h; y++) { const x = Math.round(w / 2 + Math.sin(y / 18) * w * 0.25); fill(C.cream, x - 6, y, 12, 1); fill(C.tan, x - 6, y, 1, 1); fill(C.tan, x + 5, y, 1, 1); }
      speckle(C.pink, top, h, 30); speckle(C.gold, top, h, 30);
    } else if (theme === 'beach') {
      fill(C.sky, 0, 0, w, top * 0.5); clouds(); fill(C.blue, 0, top * 0.5, w, top * 0.5 + 6);
      for (let y = Math.round(top * 0.5) + 2; y < top + 4; y += 3) for (let x = (y % 6); x < w; x += 9) fill(C.ice, x, y, 3, 1);
      fill(C.white, 0, top + 6, w, 1); fill(C.cream, 0, top + 7, w, h - top); dith(C.peach, top + 7, h, 0.2);
      speckle(C.tan, top, h, 40);
    } else if (theme === 'circus') {
      for (let x = 0; x < w; x += 8) { fill(C.red, x, 0, 4, top); fill(C.cream, x + 4, 0, 4, top); }
      fill(C.gold, 0, top - 2, w, 2); fill(C.maroon, 0, top, w, h - top); dith('#580000', top, h, 0.25);
      g.fillStyle = C.gold; const cx = w / 2, cy = (top + h) / 2, rx = w * 0.42, ry = (h - top) * 0.4;
      for (let a = 0; a < 6.283; a += 0.01) g.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), 2, 1);
      dith(C.tan, top, h, 0.03);
    } else if (theme === 'city') {
      fill(C.ice, 0, 0, w, top);
      for (let x = 0; x < w;) { const bw = 8 + Math.floor(r() * 10), bh = 8 + Math.floor(r() * (top - 6)), c = [C.gray, C.silver, C.lilac, C.tan][Math.floor(r() * 4)];
        fill(c, x, top - bh, bw - 1, bh); for (let y = top - bh + 2; y < top - 2; y += 3) for (let xx = x + 1; xx < x + bw - 2; xx += 3) fill(C.gold, xx, y, 1, 1); x += bw; }
      fill(C.silver, 0, top, w, h - top); dith(C.gray, top, h, 0.1);
      const road = Math.round((top + h) / 2);
      fill(C.gray, 0, road - 10, w, 20); fill(C.ink, 0, road - 10, w, 1); fill(C.ink, 0, road + 9, w, 1);
      for (let x = 2; x < w; x += 10) fill(C.gold, x, road, 5, 1);
      for (let y = road - 8; y < road + 8; y += 3) fill(C.white, Math.round(w * 0.7), y, 14, 2);
    } else { // snow
      fill(C.ice, 0, 0, w, top); clouds();
      for (let x = 0; x < w; x++) { const hh = 4 + Math.round(Math.sin(x / 9) * 3 + Math.sin(x / 4)); fill(C.silver, x, top - hh, 1, hh); }
      fill(C.white, 0, top, w, h - top); dith(C.ice, top, h, 0.07); speckle(C.sky, top, h, 40);
    }
    return cv;
  }

  // ---------- state ----------
  const cv = $('cv'), field = $('field'), parts = Pixel.particles();
  let px, scene = null, bg = null, startedAt = 0, hintStep = 0, found = false, foundAt = 0, playing = false;

  function build() {
    const top = Math.round(px.h * 0.13);
    scene = Logic.makeScene(level, px.w, px.h, top);
    for (const o of scene.items) { o.img = art(o); o.hop = -1e9; }
    bg = backdrop(scene.theme, px.w, px.h, top);
    hintStep = 0; found = false; startedAt = performance.now();
    $('hint').classList.remove('glow');
    $('found').textContent = level - 1;
    const c = scene.clown; // smoke tests read this to tap Pip
    const rc = cv.getBoundingClientRect();
    window.__pip = { fx: (rc.left + (c.x + 0.5) * rc.width / px.w) / innerWidth, fy: (rc.top + (c.y - 6) * rc.height / px.h) / innerHeight };
    console.log('pip', JSON.stringify(window.__pip), px.w, px.h);
  }
  px = Pixel.screen(cv, 110, p => { px = p; build(); });

  function drawPip(id, scale) {
    const c = $(id); c.width = PIP_IMG.width; c.height = PIP_IMG.height;
    c.getContext('2d').drawImage(PIP_IMG, 0, 0);
    if (scale) { c.style.width = PIP_IMG.width * scale + 'px'; c.style.height = PIP_IMG.height * scale + 'px'; }
  }
  drawPip('mini'); drawPip('introPip'); drawPip('winPip');
  $('findLabel').textContent = t.find;
  $('introTitle').textContent = t.title; $('introText').textContent = t.howto; $('play').textContent = t.play;
  $('winTitle').textContent = t.yay; $('next').textContent = t.next;

  // ---------- loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const g = px.g;
    g.drawImage(bg, 0, 0);
    if (scene) {
      for (const o of scene.items) {
        let dy = 0;
        if (o.kind === 'person' || o.kind === 'clown') dy = ((now / 350 | 0) + (o.look ? o.look.phase : 1)) % 4 === 0 ? -1 : 0;
        const ht = (now - o.hop) / 300; if (ht < 1) dy -= Math.round(Math.sin(ht * Math.PI) * 4);
        if (o.kind === 'clown' && found) dy = -Math.round(Math.abs(Math.sin((now - foundAt) / 120)) * 8);
        g.drawImage(o.img, o.x - ((o.img.width - 2) >> 1) - 1, o.y - o.img.height + 1 + dy);
      }
      if (hintStep && !found) ring(g, Logic.hintRing(scene, hintStep), now);
      if (!found && playing && now - startedAt > 20000) $('hint').classList.add('glow');
      if (found) { const c = scene.clown; if (Math.random() < 0.4) parts.burst(c.x, c.y - 8, [C.gold, C.pink, C.sky, C.lime, C.red], 4, 50, 30); }
    }
    parts.step(dt); parts.draw(g);
    requestAnimationFrame(frame);
  }
  function ring(g, { cx, cy, r }, now) {
    const pulse = Math.round(Math.sin(now / 200) * 1.5), R = r + pulse, n = Math.round(R * 6);
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + now / 1500, on = ((i + (now / 120 | 0)) % 6) < 4;
      if (!on) continue;
      g.fillStyle = i % 2 ? C.gold : C.white;
      g.fillRect(Math.round(cx + Math.cos(a) * R), Math.round(cy + Math.sin(a) * R), 2, 2);
    }
  }
  requestAnimationFrame(frame);

  // ---------- input ----------
  cv.addEventListener('pointerdown', e => {
    if (!playing || found) return;
    const rc = cv.getBoundingClientRect(), x = (e.clientX - rc.left) * px.w / rc.width, y = (e.clientY - rc.top) * px.h / rc.height;
    if (Logic.hitClown(scene, x, y)) return win(e);
    const o = Logic.itemAt(scene, x, y);
    if (o) { o.hop = performance.now(); Juice.sfx('pop', { pitch: 0.8 + Math.random() * 0.6, volume: 0.6 }); Juice.haptic('light'); }
    else { Juice.sfx('tap', { volume: 0.5 }); parts.burst(x, y, [C.white, C.ice], 6, 25, 0); }
  });

  function win(e) {
    found = true; foundAt = performance.now();
    localStorage.setItem(LEVEL_KEY, level + 1);
    Juice.sfx('win'); Juice.haptic('success');
    Juice.burst(e.clientX, e.clientY, { color: ['#f8b800', '#f878f8', '#3cbcfc', '#58d854', '#f83800'] });
    parts.burst(scene.clown.x, scene.clown.y - 8, [C.gold, C.pink, C.sky, C.lime, C.red], 40, 70, 40);
    setTimeout(() => {
      $('winStars').textContent = Pixel.ICON.star.repeat(Math.min(level, 20));
      $('win').hidden = false; Juice.sfx('coin');
    }, 1400);
  }

  $('next').onclick = () => {
    level++; $('win').hidden = true; build(); Juice.sfx('whoosh'); Juice.punch($('found'));
  };
  $('play').onclick = () => { $('intro').hidden = true; playing = true; startedAt = performance.now(); Juice.sfx('whoosh'); };
  $('hint').onclick = () => {
    if (!playing || found) return;
    hintStep = Math.min(2, hintStep + 1); $('hint').classList.remove('glow');
    Juice.sfx('coin', { pitch: hintStep === 2 ? 1.3 : 1 }); Juice.haptic('light');
  };
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
})();
