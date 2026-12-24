// Brainsword renderer + flow: quest map, fights, inn, treasure, menu. Rules live in logic.js, questions in questions.js.
(() => {
  const { C } = Pixel;
  const $ = id => document.getElementById(id);
  const BANK = Logic.loadBank(BRAINSWORD_Q), BYID = new Map(BANK.map(q => [q.id, q]));
  const K = { run: 'brainsword.run', daily: 'brainsword.dailyRun', best: 'brainsword.best', dbest: 'brainsword.dailyBest', seen: 'brainsword.seen', lang: 'brainsword.lang' };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* storage full or blocked */ } },
  };

  const T = {
    en: { tagline: 'Answer fast. Strike hard.', newRun: 'New quest', cont: 'Continue', daily: 'Daily quest', dailyCont: 'Continue daily',
      best: 'Best', furthest: 'Realm', today: 'Today', go: 'Go', fight: 'Fight!', doors: 'Choose a door', doorsText: 'A monster waits behind each one.',
      inn: 'Inn', innText: 'Spend your gold.', leave: 'Leave', treasure: 'Treasure!', next: 'Continue', boss: 'Boss', victory: 'Victory!', defeated: 'Defeated',
      victoryText: 'All four realms are free.', defeatedText: 'Your quest ends here.', realmClear: 'Realm cleared!', onward: 'Next: ', score: 'Score', menu: 'Menu',
      crit: 'CRIT!', levelUp: 'LV UP!', time: 'TIME!', potion: 'Potion', fifty: '50/50', skip: 'Skip', rest: 'Rest', gold: 'gold',
      howto: 'Answer to strike. Wrong or slow, and the monster hits you.', full: 'MAX HP', poor: 'NO GOLD', newBest: 'New best!', lv: 'LV', of: 'of',
      cats: { tech: 'Tech & web', movies: 'Movies & TV', music: 'Music', games: 'Video games', sports: 'Sports', science: 'Science', geo: 'Geography', food: 'Food', mix: 'Mixed' },
      mons: { tech: 'Glitch Bot', movies: 'Reel Ghost', music: 'Bass Toad', games: 'Joypad Imp', sports: 'Ball Golem', science: 'Flask Ooze', geo: 'Globe Owl', food: 'Taco Beast',
        boss0: 'Oak King', boss1: 'Neon Hydra', boss2: 'Frost Wyrm', boss3: 'Shadow Lich' },
      realms: ['Pixel Forest', 'Neon City', 'Frost Peaks', 'Shadow Keep'] },
    es: { tagline: 'Responde rápido. Golpea fuerte.', newRun: 'Nueva aventura', cont: 'Continuar', daily: 'Aventura diaria', dailyCont: 'Seguir la diaria',
      best: 'Récord', furthest: 'Reino', today: 'Hoy', go: 'Avanzar', fight: '¡A pelear!', doors: 'Elige una puerta', doorsText: 'Tras cada una espera un monstruo.',
      inn: 'Posada', innText: 'Gasta tu oro.', leave: 'Salir', treasure: '¡Tesoro!', next: 'Seguir', boss: 'Jefe', victory: '¡Victoria!', defeated: 'Derrota',
      victoryText: 'Los cuatro reinos son libres.', defeatedText: 'Tu aventura termina aquí.', realmClear: '¡Reino liberado!', onward: 'Sigue: ', score: 'Puntos', menu: 'Menú',
      crit: '¡CRÍTICO!', levelUp: '¡NIVEL!', time: '¡TIEMPO!', potion: 'Poción', fifty: '50/50', skip: 'Saltar', rest: 'Descanso', gold: 'oro',
      howto: 'Responde para atacar. Si fallas o tardas, el monstruo te golpea.', full: 'VIDA MÁX', poor: 'SIN ORO', newBest: '¡Nuevo récord!', lv: 'NV', of: 'de',
      cats: { tech: 'Tecnología', movies: 'Cine y series', music: 'Música', games: 'Videojuegos', sports: 'Deportes', science: 'Ciencia', geo: 'Geografía', food: 'Comida', mix: 'Mixto' },
      mons: { tech: 'Robot Fallo', movies: 'Espectro Cine', music: 'Sapo Bajo', games: 'Duende Mando', sports: 'Gólem Balón', science: 'Baba Matraz', geo: 'Búho Globo', food: 'Bestia Taco',
        boss0: 'Rey Roble', boss1: 'Hidra Neón', boss2: 'Sierpe Helada', boss3: 'Liche Sombrío' },
      realms: ['Bosque Píxel', 'Ciudad Neón', 'Picos Helados', 'Torre Sombría'] },
  };
  let lang = store.get(K.lang, (navigator.language || 'en').slice(0, 2) === 'es' ? 'es' : 'en'), t = T[lang];

  // ---- sprites: string art, one shared colour key
  const COL = { k: C.ink, w: C.white, s: C.silver, a: C.gray, r: C.red, m: C.maroon, o: C.orange, e: C.peach, y: C.gold, t: C.tan, n: C.brown,
    c: C.cream, g: C.green, l: C.lime, f: C.forest, h: C.mint, i: C.ice, b: C.sky, u: C.blue, v: C.navy, p: C.pink, x: C.rose, q: C.purple, z: C.lilac, d: '#00e8d8' };
  const SPR = {
    hero: ['...sss......', '..swwss.....', '..skkks...w.', '..sssss...w.', '...eee....w.', '.uuuuuuu..w.', 'uuuuuuuuuyy.', 'uu.yyy.uu.y.',
      '...uuu......', '..uu.uu.....', '..n...n.....', '.nn...nn....'],
    tech: ['......r.......', '......k.......', '..ssssssssss..', '..skkkkkkkks..', '..skddkkddka..', '..skddkkddka..', '..skkkkkkkka..',
      '..skkddddkka..', '..saaaaaaaaa..', '....akkkka....', '.ssaaaaaaass..', '.s.aaaaaaaa.s.', '...aa....aa...', '..kkk....kkk..'],
    movies: ['....wwwwww....', '..wwwwwwwwww..', '.wwwwwwwwwwww.', '.wwkkwwwwkkws.', '.wwkkwwwwkkws.', '.wxwwwwwwwxws.', '.wwwwkkkkwwws.',
      'kykykykykykyk.', 'kkkkkkkkkkkkk.', 'kykykykykykyk.', '.wwwwwwwwwwss.', '.wwwwwwwwwss..', '.ww.www.ww.s..', '.w...w...w....'],
    music: ['...rrrrrrrr...', '..r........r..', '.rrlll..lllrr.', '.rrlwkllwklrr.', '..lllllllllll.', '.ggggggggggggg', 'gkkkkkkkkkkkkg',
      'ggggggggggggg.', 'gglhhhhhhhlgg.', '.glhhhhhhhlg..', '.gglllllllgg..', '.ff.gg..gg.ff.', 'ff..........ff'],
    games: ['..q........q..', '..qq......qq..', '...qqqqqqqq...', '.qqzzzzzzzzqq.', 'qqzwkzzzzwkzqq', 'qqzzzzzzzzzzqq', 'qzkzzzzzzrzzzq',
      'qkkkzzzzrzyzzq', 'qzkzzzzzzyzzzq', 'qqzzzkkkkzzzqq', '.qqzzzzzzzzqq.', '..qq......qq..', '..kk......kk..'],
    sports: ['.....oooo.....', '...oooonooo...', '..ooeonnoooo..', '.ooeeonooooo..', '.owkoooonowko.', 'nnnnnnnnnnnnnn', '.oooooonooooo.',
      '.oookkkkkkooo.', '..oookkkkooo..', '...oooonooo...', '.n...oooo...n.', 'nn..........nn'],
    science: ['.....ssss.....', '......ss......', '......ll......', '.....slls.....', '....sllhls....', '...slllllls...', '..sllwkllwkls.',
      '..slllllllls..', '.sllllkkkllls.', '.slllllllllls.', '.sffffffffffs.', '..ssssssssss..', '.ll..l..l..ll.'],
    geo: ['..n........n..', '..nnnnnnnnnn..', '.nnyynnnnyynn.', '.nykynnnnykyn.', '.nnyynoonyynn.', '.nnnnnoonnnnn.', '.ntttuuuutttn.',
      '.nttugguuuttn.', '.ntuuuuuguutn.', '.nttuugguutn..', '..nttuuuutn...', '...nnnnnnn....', '...oo...oo....'],
    food: ['.....tttt.....', '...ttyyyytt...', '..tyywkyywkt..', '.tyyykkyykkyt.', '.tyyyyyyyyyyt.', 'tyyyyyyyyyyyyt', 'tkwkwkwkwkwkkt',
      'tkkkkkkkkkkkkt', 'tlglrglrglrglt', '.tyyyyyyyyyyt.', '..tttttttttt..', '..n...nn...n..'],
    boss0: ['......y.y.y.......', '......yyyyy.......', '...ggggggggggg....', '..glllggglllggg...', '.ggllgggggllgggg..', '.gggggggggggggggg.',
      'ggfggggfgggggfgggg', '.ggggnnnnnngggggg.', '...gnnnnnnnnng....', '....nrrnnnrrnn....', '....nnnnnnnnnn....', '....nnkkkkkknn....',
      '....nnkwkwkknn....', '....nnnnnnnnnn....', '...nnnnnnnnnnnn...', '..nnn.nnnnnn.nnn..', '.nn...nn..nn...nn.'],
    boss1: ['.pp......pp......pp.', 'pppp....pppp....pppp', 'pwkp....pwkp....pwkp', 'pppp....pppp....pppp', '.ppr.....ppr.....ppr', '..pp.....pp.....pp..',
      '...pp....pp....pp...', '....pp...pp...pp....', '.....pppppppppp.....', '....qqqqqqqqqqqq....', '...qqqzzzzzzzqqqq...', '..qqqzzzzzzzzzzqqq..',
      '..qqqqqqqqqqqqqqqq..', '...qq..........qq...', '..qqq..........qqq..'],
    boss2: ['..w..........w......', '..ww........ww......', '...ssssssssss.......', '..siiiiiiiiiiss.....', '.siiikiiiiiiiiss....', '.siiwkiiiiiiiiiisss.',
      'siiiiiiiiiiiiiiiiiis', 'siiiivvvvvvvvvvvvvs.', '.siivwvwvwvwvwvs....', '..svvvvvvvvvvvs.....', '...siiiiiiiiiis.....', '....siiiiiiiiiss....',
      '.....ssiiiiiiiiss...', '.......ssiiiiiiiss..', '.........sssssssss..'],
    boss3: ['.....y.y.y.y......', '.....yyyyyyy......', '....wwwwwwwww.....', '...wwwwwwwwwww....', '...wkkrwwwrkkw....', '...wkkkwwwkkkw....',
      '...wwwwwkwwwww....', '....wkwkwkwkw.....', '.....wwwwwww......', '...qqqqqqqqqqq....', '..qqqzqqqqqzqqq...', '.qqqqzqqyqqzqqqq..',
      'w.qqqqqqqqqqqqq.w.', 'ww.qqqqqqqqqqq.ww.', '...qqqqqqqqqqq....', '..qqq.qqqqq.qqq...'],
    potion: ['..sss..', '...w...', '..rrr..', '.rwrrr.', 'rwrrrrr', 'rrrrrrm', '.mmmmm.'],
    fifty: ['tcccct.', '.cnckc.', '.ccccc.', '.cknnc.', '.ccccc.', 'tcccct.'],
    skip: ['.....ww', '....wsw', '...wsw.', '..wsw..', '.wsw...', '.ww....', 'k......'],
    coin: ['.yyy.', 'ycyyy', 'ycyyt', 'yyyyt', '.ttt.'],
    nfight: ['......w', '.....ws', '....ws.', '.y.ws..', '..ys...', '.yyy...', 'y......'],
    ntreasure: ['.nnnnn.', 'nttttton', 'nnnynnn', 'ntttttn', 'ntttttn', 'nnnnnnn'],
    ninn: ['...r...', '..rrr..', '.rrrrr.', 'rrrrrrr', '.cckcc.', '.cckcc.'],
    nboss: ['.wwwww.', 'wwwwwww', 'wkkwkkw', 'wkkwkkw', 'wwwkwww', '.wwwww.', '.w.w.w.'],
  };
  // Pad rows to one width; frame 2 squashes the body one pixel (idle breathing).
  for (const k in SPR) { const w = Math.max(...SPR[k].map(r => r.length)); SPR[k] = SPR[k].map(r => r.padEnd(w, '.')); }
  const frame2 = rows => [rows[0].replace(/./g, '.'), ...rows.slice(0, -2), rows[rows.length - 1]];
  const ANIM = {}; for (const k in SPR) ANIM[k] = [SPR[k], frame2(SPR[k])];
  const tint = col => Object.fromEntries(Object.keys(COL).map(k => [k, col]));
  const GRAY = tint(C.gray), FLASH_W = tint(C.white), FLASH_R = tint(C.red);
  function spriteCanvas(rows, scale) {
    const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length; c.className = 'spr';
    Pixel.sprite(c.getContext('2d'), rows, rows[0].length >> 1, rows.length >> 1, COL);
    c.style.width = rows[0].length * scale + 'px'; c.style.height = rows.length * scale + 'px';
    return c;
  }

  // ---- realms: sky/ground colours and backdrop decorations
  const REALM = [
    { sky: ['#003800', C.forest], ground: [C.forest, C.green], deco: 'tree' },
    { sky: ['#200058', C.navy], ground: [C.ink, '#200058'], deco: 'city' },
    { sky: ['#004058', '#0088d8'], ground: [C.ice, C.white], deco: 'peak' },
    { sky: [C.black, '#200058'], ground: [C.ink, C.gray], deco: 'tower' },
  ];
  function dot(g, x, y, c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); }
  function decoration(g, kind, x, y, k) { // y = base line; k = pseudo-random 0..1
    if (kind === 'tree') {
      const hgt = 7 + (k * 4 | 0);
      for (let j = 0; j < hgt; j++) { const half = (j * 0.6 | 0) + 1; for (let i = -half; i <= half; i++) dot(g, x + i, y - 3 - hgt + j, (i + j) % 3 ? C.green : C.lime); }
      g.fillStyle = C.brown; g.fillRect(x, y - 3, 1, 3);
    } else if (kind === 'city') {
      const w = 6 + (k * 4 | 0), hgt = 10 + (k * 14 | 0);
      g.fillStyle = C.ink; g.fillRect(x - (w >> 1), y - hgt, w, hgt);
      for (let j = 2; j < hgt - 1; j += 3) for (let i = 1; i < w - 1; i += 2) if (((i * 7 + j * 3) ^ (k * 97 | 0)) % 3) dot(g, x - (w >> 1) + i, y - hgt + j, j % 2 ? C.pink : C.sky);
    } else if (kind === 'peak') {
      const hgt = 8 + (k * 8 | 0);
      for (let j = 0; j < hgt; j++) for (let i = -j; i <= j; i++) dot(g, x + i, y - hgt + j, j < 3 ? C.white : (i < 0 ? C.silver : C.gray));
    } else {
      const w = 6, hgt = 12 + (k * 8 | 0);
      g.fillStyle = C.gray; g.fillRect(x - 3, y - hgt, w, hgt);
      for (let i = 0; i < w; i += 2) dot(g, x - 3 + i, y - hgt - 1, C.gray);
      for (let j = 1; j < hgt; j += 2) dot(g, x - 3 + (j % 4 ? 1 : 4), y - hgt + j, C.ink);
      dot(g, x - 1, y - hgt + 4, C.red); dot(g, x, y - hgt + 4, C.red);
    }
  }
  function ditherBand(g, x0, y0, w, h, a, b) { // a at the top fading to b
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dot(g, x0 + x, y0 + y, y / h + Pixel.dither(x, y) * 0.6 > 0.5 ? b : a);
  }

  // ---- canvas + map geometry
  const cv = $('c'), fcv = $('f'), fx = Pixel.particles();
  let px, fpx, MW = 0, MH = 0, W = 0, H = 0, world = null, backdrop = null; // MW/MH: map canvas, W/H: fight canvas (chunkier pixels)
  const NODE_GAP = 24, HEAD = 26, BAND = HEAD + 6 * NODE_GAP, WH = 4 * BAND + 14;
  const bandTop = r => WH - (r + 1) * BAND;
  const nodePos = (r, i) => ({ x: Math.round(MW / 2 + Math.sin((r * 6 + i) * 1.15) * MW * 0.27), y: bandTop(r) + BAND - 26 - i * NODE_GAP });
  const startPos = () => ({ x: Math.round(MW / 2), y: WH - 8 });
  function buildWorld() { // static backdrop of the whole quest map, redrawn on resize
    world = document.createElement('canvas'); world.width = MW; world.height = WH;
    const g = world.getContext('2d');
    g.fillStyle = C.black; g.fillRect(0, 0, MW, WH);
    for (let r = 0; r < 4; r++) {
      const R = REALM[r], top = bandTop(r);
      ditherBand(g, 0, top, MW, BAND, R.sky[0], R.sky[1]);
      let seed = r * 31 + 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let y = top + 22; y < top + BAND; y += 9 + (rnd() * 6 | 0)) {
        decoration(g, R.deco, 3 + (rnd() * 12 | 0), y, rnd());
        decoration(g, R.deco, MW - 4 - (rnd() * 12 | 0), y + 4, rnd());
      }
      g.fillStyle = C.black; g.fillRect(0, top, MW, 1);
    }
    // the trail: dotted line through every node
    let prev = startPos();
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) {
      const p = nodePos(r, i), n = Math.max(Math.abs(p.x - prev.x), Math.abs(p.y - prev.y));
      for (let k = 0; k < n; k += 3) dot(g, Math.round(prev.x + (p.x - prev.x) * k / n), Math.round(prev.y + (p.y - prev.y) * k / n), C.cream);
      prev = p;
    }
  }
  px = Pixel.screen(cv, 104, p => { MW = p.w; MH = p.h; buildWorld(); });
  fpx = Pixel.screen(fcv, 64, p => { W = p.w; H = p.h; backdrop = null; });
  const refit = () => dispatchEvent(new Event('resize'));

  // ---- state
  let s = null, mode = 'menu', seen = store.get(K.seen, []), heroAt = startPos(), cam = 0, walking = false;
  let qStart = 0, locked = true, hiddenAt = 0, texts = [];

  const anim = { hero: 0, mon: 0, monFlash: 0, heroFlash: 0, monGone: 0, flash: 0 };
  const saveKey = () => (s && s.daily ? K.daily : K.run);
  const persist = () => { if (s && !s.over) store.set(saveKey(), s); };
  const today = () => Logic.dateKey(new Date());

  function hud() {
    if (!s) return;
    $('hp').textContent = `${s.hp}/${s.maxHp}`; $('gold').textContent = s.gold; $('score').textContent = s.score; $('lv').textContent = `${t.lv}${s.lvl}`;
    document.querySelectorAll('.item').forEach(b => {
      const it = b.dataset.item;
      b.replaceChildren(spriteCanvas(SPR[it], 4), document.createTextNode(' ' + s.items[it]));
      b.disabled = !s.items[it] || (it !== 'potion' && (mode !== 'fight' || locked));
    });
    $('go').textContent = t.go;
    $('go').hidden = mode !== 'map' || !!s.over;
  }
  function say(str, x, y, c = C.white, life = 1) { texts.push({ str, x, y, c, life }); }
  function nodeAfterHero() { // where the hero stands: the last cleared node (or the start)
    if (s.over === 'won') return nodePos(3, 5);
    if (s.realm === 0 && s.node === 0) return startPos();
    return s.node === 0 ? nodePos(s.realm - 1, 5) : nodePos(s.realm, s.node - 1);
  }

  // ---- drawing
  function drawMap(now) {
    const g = px.g, f = (now / 400 | 0) % 2;
    const target = Math.max(0, Math.min(WH - MH, heroAt.y - Math.round(MH * 0.62)));
    cam += (target - cam) * 0.12; if (Math.abs(target - cam) < 0.5) cam = target;
    const cy = Math.round(cam);
    g.drawImage(world, 0, -cy);
    for (let r = 0; r < 4; r++) {
      const name = t.realms[r].toUpperCase(), y = bandTop(r) + 6 - cy;
      g.fillStyle = C.black; g.fillRect(((MW - Pixel.textWidth(name)) >> 1) - 2, y - 2, Pixel.textWidth(name) + 4, 11);
      Pixel.text(g, name, (MW - Pixel.textWidth(name)) >> 1, y, 1, r <= s.realm ? C.gold : C.gray);
      for (let i = 0; i < 6; i++) {
        const p = nodePos(r, i), node = s.map[r][i];
        const done = r < s.realm || (r === s.realm && i < s.node) || s.over === 'won';
        const next = r === s.realm && i === s.node && !s.over;
        const icon = SPR['n' + (node.type === 'fight' ? 'fight' : node.type)];
        g.fillStyle = next ? (f ? C.white : C.gold) : done ? C.gray : C.black;
        g.fillRect(p.x - 5, p.y - 5 - cy, 11, 11);
        g.fillStyle = done ? C.ink : C.black; g.fillRect(p.x - 4, p.y - 4 - cy, 9, 9);
        Pixel.sprite(g, icon, p.x, p.y - cy, done ? GRAY : COL);
      }
    }
    const hf = walking ? (now / 120 | 0) % 2 : (now / 500 | 0) % 2;
    Pixel.sprite(g, ANIM.hero[hf], Math.round(heroAt.x), Math.round(heroAt.y - 9 - cy), COL);
  }

  function drawFight(now) {
    const g = fpx.g, f = (now / 160 | 0) % 2, F = s.fight, R = REALM[s.realm];
    const groundY = H - 12, key = `${s.realm}:${W}x${H}`;
    if (!backdrop || backdrop.key !== key) { // prerendered once per realm and size
      backdrop = document.createElement('canvas'); backdrop.width = W; backdrop.height = H; backdrop.key = key;
      const b = backdrop.getContext('2d');
      ditherBand(b, 0, 0, W, groundY, R.sky[0], R.sky[1]);
      decoration(b, R.deco, 5, groundY, 0.2); decoration(b, R.deco, W - 4, groundY, 0.1); decoration(b, R.deco, (W >> 1) + 2, groundY, 0.5);
      ditherBand(b, 0, groundY, W, H - groundY, R.ground[1], R.ground[0]);
    }
    g.drawImage(backdrop, 0, 0);
    if (anim.flash > 0) { g.fillStyle = anim.flash > 0.5 ? C.white : C.red; g.globalAlpha = Math.min(1, anim.flash) * 0.5; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    // shadows
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillRect(HX - 6 + anim.hero, groundY + 1, 12, 1);
    const mx = MX() + anim.mon, kind = F ? F.kind : lastKind, big = kind.startsWith('boss');
    if (!anim.monGone) g.fillRect(mx - (big ? 10 : 7), groundY + 1, big ? 20 : 14, 1);
    // hero
    const heroCol = anim.heroFlash > 0 && f ? FLASH_R : COL;
    Pixel.sprite(g, ANIM.hero[(now / 500 | 0) % 2], HX + anim.hero, groundY - 6, heroCol);
    // monster
    if (anim.monGone < 1) {
      const rows = ANIM[kind][(now / (big ? 260 : 320) | 0) % 2];
      const col = anim.monFlash > 0 && f ? FLASH_W : COL;
      if (anim.monGone > 0) g.globalAlpha = 1 - anim.monGone;
      Pixel.sprite(g, rows, mx, groundY - (rows.length >> 1), col);
      g.globalAlpha = 1;
    }
    // HP bars: hero left, monster right
    bar(g, 2, 2, 26, s.hp / s.maxHp, C.lime);
    if (F) bar(g, W - 28, 2, 26, F.mhp / F.mmax, C.red);
    // timer
    if (F && mode === 'fight') {
      const left = locked ? lastLeft : Math.max(0, 1 - (now - qStart) / F.limit);
      g.fillStyle = C.black; g.fillRect(0, H - 4, W, 4);
      g.fillStyle = left > 0.5 ? C.lime : left > 0.25 ? C.gold : (f ? C.red : C.orange);
      g.fillRect(0, H - 3, Math.round(W * left), 3);
    }
  }
  let lastLeft = 1, lastKind = 'tech';
  const HX = 14, MX = () => W - 16, MY = () => H - 19;
  function bar(g, x, y, w, v, col) {
    g.fillStyle = C.white; g.fillRect(x - 1, y - 1, w + 2, 5);
    g.fillStyle = C.black; g.fillRect(x, y, w, 3);
    g.fillStyle = col; g.fillRect(x, y, Math.max(0, Math.round(w * v)), 3);
  }

  let last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    for (const k of ['monFlash', 'heroFlash', 'flash']) anim[k] = Math.max(0, anim[k] - dt * 2.5);
    if (s) {
      if (mode === 'fight') {
        drawFight(now);
        if (!locked && !document.hidden && s.fight && now - qStart >= s.fight.limit) choose(-1);
      } else drawMap(now);
      const g = mode === 'fight' ? fpx.g : px.g;
      fx.step(dt); fx.draw(g);
      texts = texts.filter(x => { x.y -= 8 * dt; return (x.life -= dt) > 0; });
      for (const x of texts) Pixel.text(g, x.str, Math.round(x.x - Pixel.textWidth(x.str) / 2), Math.round(x.y), 1, x.c);
    }
    requestAnimationFrame(frame);
  }

  // ---- flow
  function setMode(m) {
    mode = m;
    document.body.classList.toggle('fight', m === 'fight');
    $('quiz').hidden = m !== 'fight';
    refit(); hud();
  }
  async function walk() {
    if (walking || mode !== 'map' || s.over) return;
    walking = true; $('go').disabled = true;
    Juice.sfx('whoosh'); Juice.haptic('light');
    const from = { ...heroAt }, to = nodePos(s.realm, s.node);
    await Juice.tween(520, k => { heroAt = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }; }, Juice.ease.inOutQuad);
    walking = false; $('go').disabled = false;
    enterNode();
  }
  function enterNode() {
    const node = Logic.currentNode(s);
    if (node.type === 'fight') showDoors(node);
    else if (node.type === 'boss') showBoss();
    else if (node.type === 'inn') showInn();
    else showTreasure();
  }
  function panel(html, cls = '') { const p = $('panel'); p.className = 'overlay ' + cls; p.innerHTML = html; p.hidden = false; return p; }
  const closePanel = () => { $('panel').hidden = true; };

  function showDoors(node) {
    const p = panel(`<h2>${t.doors}</h2><p>${t.doorsText}</p><div class="row" id="doors"></div>`);
    node.doors.forEach(cat => {
      const b = document.createElement('button');
      b.className = 'btn ghost door';
      b.append(spriteCanvas(SPR[cat], 6), Object.assign(document.createElement('span'), { textContent: t.cats[cat] }));
      b.onclick = () => { closePanel(); Juice.sfx('tap'); Logic.startFight(s, BANK, cat, seen); beginFight(); };
      p.querySelector('#doors').append(b);
    });
  }
  function showBoss() {
    const kind = 'boss' + s.realm, p = panel(`<h2>${t.boss}</h2><div id="bossArt"></div><h1>${t.mons[kind]}</h1><p>${t.cats.mix}</p><button class="btn" id="bgo">${t.fight}</button>`, 'boss');
    p.querySelector('#bossArt').append(spriteCanvas(SPR[kind], 8));
    Juice.sfx('lose', { pitch: 0.6 }); Juice.haptic('heavy'); Juice.shake(document.body, 10, 500);
    p.querySelector('#bgo').onclick = () => { closePanel(); Logic.startFight(s, BANK, null, seen); beginFight(); };
  }
  function showInn() {
    const items = ['potion', 'fifty', 'skip', 'rest'];
    const p = panel(`<h2>${t.inn}</h2><p>${t.innText}</p><p class="stat"><i class="gold">$</i> <b id="innGold"></b></p><div id="shop" class="row"></div><button class="btn ghost" id="leave">${t.leave}</button>`);
    const draw = () => {
      p.querySelector('#innGold').textContent = s.gold;
      const shop = p.querySelector('#shop'); shop.replaceChildren();
      for (const it of items) {
        const b = document.createElement('button'); b.className = 'btn ghost';
        const name = it === 'rest' ? `${t.rest} ${Pixel.ICON.heart}` : `${t[it]} (${s.items[it]})`;
        b.append(Object.assign(document.createElement('span'), { textContent: name }), Object.assign(document.createElement('span'), { textContent: `$${Logic.PRICES[it]}` }));
        b.disabled = s.gold < Logic.PRICES[it];
        b.onclick = () => {
          if (Logic.buy(s, it)) { Juice.sfx('coin'); Juice.haptic('success'); Juice.punch(b); persist(); hud(); draw(); }
          else { Juice.sfx('error'); Juice.shake(b, 6); }
        };
        shop.append(b);
      }
    };
    draw();
    p.querySelector('#leave').onclick = () => { closePanel(); Juice.sfx('tap'); Logic.advance(s); persist(); hud(); };
  }
  function showTreasure() {
    const r = Logic.openTreasure(s);
    persist(); hud();
    const p = panel(`<h2>${t.treasure}</h2><div id="tArt"></div><p>+${r.gold} ${t.gold} &nbsp; +1 ${t[r.item]}</p><button class="btn" id="tgo">${t.next}</button>`);
    p.querySelector('#tArt').append(spriteCanvas(SPR.ntreasure, 10));
    Juice.sfx('coin'); Juice.haptic('success');
    setTimeout(() => Juice.sfx('coin', { pitch: 1.3 }), 140);
    const r2 = p.querySelector('#tArt').getBoundingClientRect();
    Juice.burst(r2.left + r2.width / 2, r2.top + r2.height / 2, { color: [C.gold, C.cream, C.white], size: 6 });
    p.querySelector('#tgo').onclick = () => { closePanel(); Juice.sfx('tap'); };
  }

  function beginFight() {
    lastKind = s.fight.kind;
    Object.assign(anim, { hero: -30, mon: 30, monGone: 0 });
    setMode('fight');
    Juice.tween(300, k => { anim.hero = -30 * (1 - k); anim.mon = 30 * (1 - k); }, Juice.ease.outBack);
    Juice.sfx('whoosh');
    persist();
    showQuestion();
  }
  function showQuestion() {
    const F = s.fight, q = BYID.get(F.q.id), [text, ...opts] = q[lang];
    seen = Logic.remember(seen, q.id); store.set(K.seen, seen);
    $('qcat').textContent = `${t.cats[q.cat]} ${Pixel.ICON.star.repeat(q.d)}`; $('qmon').textContent = t.mons[F.kind];
    $('qtext').textContent = text;
    const box = $('answers'); box.replaceChildren();
    F.q.order.forEach((oi, slot) => {
      const b = document.createElement('button');
      b.className = 'btn'; b.textContent = opts[oi]; b.dataset.slot = slot;
      if (F.q.removed.includes(slot)) b.classList.add('gone');
      b.onclick = () => choose(slot);
      box.append(b);
    });
    qStart = performance.now(); locked = false;
    hud();
  }

  function choose(slot) {
    if (locked || !s.fight) return;
    locked = true;
    const ms = performance.now() - qStart, F = s.fight;
    lastLeft = Math.max(0, 1 - ms / F.limit);
    const res = Logic.answer(s, slot, ms);
    persist(); hud();
    const btns = [...$('answers').children];
    btns.forEach((b, i) => { b.disabled = true; b.classList.add(i === res.rightSlot ? 'good' : i === slot ? 'bad' : 'dim'); });
    const mx = MX(), my = MY();
    if (res.correct) {
      Juice.tween(140, k => { anim.hero = (W - 34) * Math.sin(k * Math.PI); }, Juice.ease.linear);
      setTimeout(() => {
        anim.monFlash = 1; anim.mon = 4;
        Juice.tween(200, k => { anim.mon = 4 * (1 - k); });
        fx.burst(mx, my, res.crit ? [C.gold, C.white, C.orange] : [C.white, C.silver, C.gold], res.crit ? 26 : 14, res.crit ? 70 : 50);
        say(`-${res.dmg}`, mx, my - 14, C.white);
        if (res.crit) { say(t.crit, W >> 1, 12, C.gold, 1.2); Juice.shake(cv, 8); Juice.haptic('heavy'); Juice.sfx('hit', { pitch: 1.4 }); }
        else { Juice.shake(cv, 4); Juice.haptic('medium'); Juice.sfx('hit'); }
        if (!res.crit) say(`+${res.points}`, W >> 1, 12, C.gold);
        Juice.punch($('score'));
      }, 110);
      Juice.sfx('pop', { pitch: 1 + lastLeft * 0.5 });
    } else {
      if (slot < 0) say(t.time, W >> 1, H >> 1, C.red, 1.2);
      Juice.sfx('error');
      Juice.tween(180, k => { anim.mon = -(W - 36) * Math.sin(k * Math.PI); }, Juice.ease.linear);
      setTimeout(() => {
        anim.heroFlash = 1; anim.flash = 0.45;
        fx.burst(HX, MY(), [C.red, C.maroon, C.white], 16, 40);
        say(`-${res.hurt}`, HX + 4, MY() - 14, C.red);
        Juice.shake(document.body, 10); Juice.haptic('error'); Juice.sfx('hit', { pitch: 0.7 });
        Juice.punch($('hp'));
      }, 130);
    }
    if (res.killed) setTimeout(() => killed(res), 650);
    else if (res.dead) setTimeout(() => over(false), 1300);
    else setTimeout(() => { Logic.nextQuestion(s, BANK, seen); persist(); showQuestion(); }, res.correct ? 1100 : 1600);
  }

  function killed(res) {
    const mx = MX(), my = MY();
    fx.burst(mx, my, [C.white, C.gold, C.red, C.lime], 40, 60);
    Juice.tween(400, k => { anim.monGone = k; });
    Juice.sfx('win'); Juice.haptic('success');
    say(`+${res.gold}$`, mx - 4, my - 14, C.gold, 1.4);
    setTimeout(() => Juice.sfx('coin'), 300);
    if (res.levelUp) setTimeout(() => { say(t.levelUp, W >> 1, H >> 1, C.lime, 1.6); fx.burst(HX, MY(), [C.lime, C.mint, C.white], 30, 50, -40); Juice.sfx('win', { pitch: 1.5 }); }, 500);
    if (res.bonus && !res.won) say(`+${res.bonus}`, W >> 1, 12, C.gold, 1.6);
    setTimeout(() => {
      if (res.won) return over(true);
      heroAt = nodeAfterHero();
      setMode('map');
      if (res.boss) {
        const p = panel(`<h2>${t.realmClear}</h2><p>+${res.bonus} ${t.score}</p><p>${t.onward}${t.realms[s.realm]}</p><button class="btn" id="rgo">${t.next}</button>`);
        Juice.sfx('win');
        p.querySelector('#rgo').onclick = () => { closePanel(); Juice.sfx('tap'); };
      }
    }, res.levelUp ? 1900 : 1300);
  }

  function over(won) {
    const best = store.get(K.best, { score: 0, realm: 0 }), rec = Logic.record(best, s), isBest = s.score > (best.score || 0);
    store.set(K.best, rec);
    if (s.daily) {
      const d = store.get(K.dbest, {});
      store.set(K.dbest, { date: s.daily, score: Math.max(s.score, d.date === s.daily ? d.score : 0) });
    }
    store.set(saveKey(), null);
    const reached = won ? 4 : s.realm + 1;
    setMode('map');
    const p = panel(`<h2>${won ? t.victory : t.defeated}</h2><p>${won ? t.victoryText : t.defeatedText}</p>
      <p>${t.score}: ${s.score}${isBest ? ' · ' + t.newBest : ''}<br>${t.furthest}: ${reached}/4</p><button class="btn" id="ogo">${t.menu}</button>`);
    if (won) { Juice.sfx('win'); Juice.haptic('success'); Juice.burst(innerWidth / 2, innerHeight / 3, { color: [C.gold, C.lime, C.white, C.pink], count: 60 }); }
    else { Juice.sfx('lose'); Juice.haptic('heavy'); Juice.shake(document.body, 14); }
    p.querySelector('#ogo').onclick = () => { closePanel(); s = null; menu(); };
  }

  // ---- menu
  function logo() {
    const str = 'BRAINSWORD', c = document.createElement('canvas'), w = Pixel.textWidth(str) + 2;
    c.width = w; c.height = 9; c.className = 'spr';
    const g = c.getContext('2d');
    Pixel.text(g, str, 1, 1, 1, C.brown); Pixel.text(g, str, 0, 0, 1, C.peach);
    c.style.width = Math.min(innerWidth - 48, w * 5) + 'px';
    return c;
  }
  function menu() {
    mode = 'menu';
    const m = $('menu'); m.hidden = false; m.replaceChildren();
    const best = store.get(K.best, { score: 0, realm: 0 }), d = store.get(K.dbest, {});
    const saved = Logic.load(JSON.stringify(store.get(K.run, null)));
    const dsaved = Logic.load(JSON.stringify(store.get(K.daily, null)));
    const dok = dsaved && dsaved.daily === today();
    const art = document.createElement('div'); art.className = 'row';
    art.append(spriteCanvas(SPR.hero, 6), spriteCanvas(SPR.games, 6));
    m.append(logo(), Object.assign(document.createElement('p'), { textContent: t.tagline }), art);
    const btn = (label, cls, fn) => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = label; b.onclick = fn; m.append(b); return b; };
    if (saved) btn(t.cont, '', () => resume(saved));
    btn(t.newRun, saved ? 'ghost' : '', () => start(Logic.newRun((Math.random() * 2 ** 32) >>> 0)));
    btn(dok ? t.dailyCont : t.daily, 'ghost', () => start(dok ? dsaved : Logic.newRun(Logic.dailySeed(today()), today())));
    const info = document.createElement('p'); info.className = 'small';
    info.innerHTML = `${t.best}: ${best.score || 0} · ${t.furthest}: ${Math.min(4, best.realm || 0)}/4<br>${t.today}: ${d.date === today() ? d.score : 0}`;
    const how = Object.assign(document.createElement('p'), { textContent: t.howto, className: 'small' });
    m.append(info, how);
    const row = document.createElement('div'); row.className = 'row';
    const lb = document.createElement('button'); lb.className = 'btn ghost lang'; lb.textContent = lang === 'en' ? 'ES' : 'EN';
    lb.onclick = () => { lang = lang === 'en' ? 'es' : 'en'; t = T[lang]; store.set(K.lang, lang); document.documentElement.lang = lang; Juice.sfx('tap'); menu(); };
    row.append(lb); m.append(row);
  }
  function start(run) {
    if (!run.daily) store.set(K.run, null);
    s = run; $('menu').hidden = true; closePanel();
    heroAt = nodeAfterHero(); cam = Math.max(0, Math.min(WH - MH, heroAt.y - Math.round(MH * 0.62)));
    Juice.sfx('win');
    persist(); setMode('map');
    if (s.fight) beginFight();
  }
  const resume = run => start(run);

  // ---- input
  $('go').onclick = walk;
  document.querySelectorAll('.item').forEach(b => b.onclick = () => {
    const it = b.dataset.item;
    if (!s) return;
    if (it !== 'potion' && (mode !== 'fight' || locked)) return;
    const hpBefore = s.hp;
    if (!Logic.useItem(s, it, BANK, seen)) { Juice.sfx('error'); Juice.shake(b, 6); if (it === 'potion' && s.hp >= s.maxHp && mode === 'fight') say(t.full, W >> 1, 12, C.white); return; }
    persist();
    if (it === 'potion') { Juice.sfx('pop', { pitch: 1.4 }); Juice.haptic('success'); if (mode === 'fight') { say(`+${s.hp - hpBefore}`, HX + 4, MY() - 14, C.lime); fx.burst(HX, MY(), [C.lime, C.mint], 16, 30, -30); } Juice.punch($('hp')); }
    else if (it === 'fifty') { Juice.sfx('whoosh'); s.fight.q.removed.forEach(i => $('answers').children[i].classList.add('gone')); }
    else { Juice.sfx('whoosh'); showQuestion(); }
    hud();
  });
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  // Don't let the timer run while the app is in the background.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = performance.now();
    else if (hiddenAt) { qStart += performance.now() - hiddenAt; hiddenAt = 0; }
  });

  document.documentElement.lang = lang;
  menu();
  requestAnimationFrame(frame);
})();
