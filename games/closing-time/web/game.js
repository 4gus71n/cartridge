// Closing Time: art, UI and feel. Rules and text live in logic.js.
(() => {
  const L = Logic, C = Pixel.C, RP = Pixel.RAMPS;
  const SAVE = 'closing-time.save', LANG = 'closing-time.lang', BEST = 'closing-time.best';
  const $ = id => document.getElementById(id);
  const q = new URLSearchParams(location.search).get('lang');
  let lang = q || localStorage.getItem(LANG) || ((navigator.language || 'en').startsWith('es') ? 'es' : 'en');
  if (!['en', 'es'].includes(lang)) lang = 'en';
  const UI = {
    en: { title: 'Closing Time', sub: 'You fell asleep in a mall massage chair. Now the mall is closed. Get out.', new: 'New game', cont: 'Continue',
      other: 'Español', keypad: 'Security keypad', win: 'You escaped!', moves: n => `${n} actions. `, best: n => `Best: ${n}.`, again: 'Play again',
      with: 'with', to: 'to', walk: 'Walk to', hint: 'Hint', rosa: 'Rosa', bernie: 'Bernie', screen: '' },
    es: { title: 'Hora de Cierre', sub: 'Te dormiste en un sillón masajeador del mall. Ahora el mall está cerrado. Salí de ahí.', new: 'Nueva partida', cont: 'Continuar',
      other: 'English', keypad: 'Teclado de seguridad', win: '¡Te escapaste!', moves: n => `${n} acciones. `, best: n => `Récord: ${n}.`, again: 'Jugar otra vez',
      with: 'con', to: 'a', walk: 'Ir a', hint: 'Pista', rosa: 'Rosa', bernie: 'Bernie', screen: '' },
  };
  const t = k => UI[lang][k];
  const tr = o => o[lang];

  // ---------------------------------------------------------------- drawing helpers (art pixels)
  const cv = $('scene'), main = cv.getContext('2d');
  let G = main;
  const R = (x, y, w, h, c) => { G.fillStyle = c; G.fillRect(x, y, w, h); };
  const P = (x, y, c) => R(x, y, 1, 1, c);
  // Dithered mix: a share `k` (0..1) of the pixels get c1, the rest c2 (c2 null = leave as is).
  function D(x, y, w, h, c1, c2, k) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (Pixel.dither(i, j) + 0.5 < k) P(i, j, c1); else if (c2) P(i, j, c2);
    }
  }
  const text = (s, x, y, c) => Pixel.text(G, s, x, y, 1, c);
  function spr(rows, cx, by, map, flip) {
    const w = rows[0].length, ox = Math.round(cx - w / 2), oy = by - rows.length;
    rows.forEach((row, j) => { for (let i = 0; i < w; i++) { const ch = row[flip ? w - 1 - i : i]; if (ch !== '.') P(ox + i, oy + j, map[ch]); } });
  }
  function ring(cx, cy, r0, r1, c, c2) {
    for (let y = -r1; y <= r1; y++) for (let x = -r1; x <= r1; x++) {
      const d = Math.hypot(x, y); if (d >= r0 && d <= r1 + 0.3) P(cx + x, cy + y, c2 && x + y > 1 ? c2 : c);
    }
  }
  const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

  // ---------------------------------------------------------------- characters
  const PLAYER_TOP = [
    '...hhh...', '..hhhhh..', '.hhhhhhh.', '.hhhssss.', '.hhsskss.', '..hsssss.', '..hssss..', '...ss....',
    '..rrrrr..', '.rrrrrrr.', '.rrrrrrr.', '.rr.rrrr.', '.rr.rrrr.', '.ss.rrrr.', '...rrrr..', '...dddd..'];
  const LEGS = [
    ['...bbbb..', '...bb.bb.', '...bb.bb.', '...bb.bb.', '...bb.bb.', '..www.www'],
    ['...bbbb..', '..bb..bb.', '..bb...bb', '.bb....bb', '.bb....bb', 'www....ww'],
  ];
  const PMAP = { h: C.brown, s: C.peach, k: C.black, r: C.red, d: C.maroon, b: '#0088d8', w: C.white };
  const ROSA = [
    '...hhhh...', '..hhhhhh..', '.ghhhhhhg.', '.gssssssg.', '.gskssksg.', '..ssssss..', '..ssppss..', '...ssss...',
    '..cccccc..', '.cccccccc.', 'cccccccccc', 'cc.cccc.cc', 'cc.cccc.cc', 'ss.cccc.ss', '...cccc...', '...wwww...',
    '...cccc...', '...cc.cc..', '...cc.cc..', '...cc.cc..', '...cc.cc..', '..kkk.kkk.'];
  const ROSA_UP = ['s.cccccc.s', 'cccccccccc', '..cccccc..', '..cccccc..', '...cccc...'];
  const RMAP = { h: C.ink, g: C.silver, s: C.tan, k: C.black, p: C.pink, c: '#008888', w: C.white };

  function drawPlayer(now) {
    const legs = walk && (now / 140 | 0) % 2 ? LEGS[1] : LEGS[0];
    spr(PLAYER_TOP.concat(legs), Math.round(s.x), Math.round(s.y), PMAP, face < 0);
  }
  function drawRosa(now) {
    const dancing = !s.flags.unplugged, beat = (now / 300 | 0) % 2;
    let rows = ROSA.slice();
    if (dancing && beat) rows.splice(9, 5, ...ROSA_UP);
    const x = 63, y = 92 - (dancing && beat ? 1 : 0);
    spr(rows, x, y, RMAP, !dancing ? true : beat);
    // mop
    const mx = dancing ? (beat ? 70 : 56) : 56;
    R(mx, y - 18, 1, 18, C.tan); R(mx - 2, y - 1, 5, 2, C.silver);
    if (dancing) { R(64 + (beat ? -8 : 7), y - 24 - beat, 1, 3, C.mint); P(65 + (beat ? -8 : 7), y - 24 - beat, C.mint); }
  }
  function drawBernie(now) {
    const has = s.flags.keycard;
    R(54, 50, 18, 28, C.ink); R(55, 51, 1, 26, C.gray);          // chair back
    R(56, 76, 20, 4, C.ink); R(64, 80, 2, 6, C.gray); R(58, 86, 14, 1, C.gray); // seat + stem
    R(58, 62, 14, 14, C.navy); R(59, 62, 1, 13, C.blue);          // torso
    R(60, 68, 14, 9, C.navy); R(61, 68, 12, 1, C.blue);           // belly
    R(65, 66, 2, 2, C.gold);                                       // badge
    R(60, 50, 11, 12, C.brown); R(60, 50, 11, 3, C.navy); R(58, 50, 15, 2, C.navy); R(61, 48, 9, 2, C.navy); P(64, 49, C.gold); // head + cap
    R(63, 56, 3, 1, C.black); R(67, 56, 3, 1, C.black); R(64, 59, 4, 1 + ((now / 900 | 0) % 2), C.black); // closed eyes, snoring mouth
    R(72, 76, 14, 4, C.navy); R(84, 80, 4, 6, C.navy); R(84, 86, 6, 2, C.black); // legs forward
    if (has) { R(62, 64, 8, 3, C.tan); P(63, 64, C.white); P(67, 65, C.white); R(58, 64, 3, 4, C.brown); R(71, 64, 3, 4, C.brown); }
    else { R(52, 66, 4, 10, C.navy); R(51, 76, 4, 3, C.brown); R(49, 78, 6, 4, C.white); R(49, 79, 6, 1, C.blue); }
    const z = (now / 60) % 60;
    for (let i = 0; i < 2; i++) { const zz = (z + i * 30) % 60; Pixel.text(G, 'Z', 70 + zz / 6 | 0, 44 - zz / 2 | 0, 1, zz < 40 ? C.white : C.gray); }
  }
  function drawMannequin() {
    R(32, 80, 13, 3, C.silver); R(32, 82, 13, 1, C.gray); R(38, 74, 1, 6, C.gray);
    R(35, 52, 7, 22, C.ink); R(37, 52, 3, 10, C.white); P(38, 54, C.red); P(38, 55, C.red); R(34, 53, 2, 14, C.ink); R(41, 53, 2, 14, C.ink);
    R(36, 44, 5, 7, C.silver); R(37, 44, 3, 1, C.white); R(38, 51, 1, 1, C.silver);
  }

  // ---------------------------------------------------------------- rooms
  function floorChecker(y, c1, c2, tw, th) {
    R(0, y, 128, 112 - y, c1);
    for (let j = 0; y + j * th < 112; j++) for (let i = 0; i * tw < 128; i++) if ((i + j) % 2) R(i * tw, y + j * th, tw, th, c2);
  }
  function arrow(x, y, dir, now) { if ((now / 500 | 0) % 2) Pixel.text(G, dir, x, y, 1, C.white); }

  const ART = {
    relax: {
      key: () => '',
      bg() {
        R(0, 0, 128, 74, RP.purple[0]);
        for (let x = 4; x < 108; x += 16) D(x, 0, 8, 72, C.purple, null, 0.25);
        for (const x of [16, 100]) { R(x - 3, 0, 6, 2, C.gray); D(x - 8, 2, 16, 20, C.lilac, null, 0.18); }
        R(26, 2, 75, 12, C.black); R(26, 13, 75, 1, C.gold); text('RELAXORAMA', 29, 4, C.gold);
        R(60, 16, 22, 20, C.ink); R(61, 17, 20, 18, C.cream);          // poster: meditating figure
        R(69, 19, 4, 4, C.peach); R(67, 23, 8, 6, C.lilac); R(64, 29, 14, 3, C.lilac); R(63, 32, 16, 1, C.red); P(66, 21, C.red); P(76, 21, C.red);
        floorChecker(74, RP.pink[0], RP.pink[0], 8, 4);
        for (let y = 76; y < 112; y += 4) for (let x = (y / 4 % 2) * 4; x < 128; x += 8) P(x, y, RP.pink[1]);
        R(0, 72, 128, 2, C.ink);
        R(4, 66, 10, 10, C.orange); R(4, 66, 10, 1, C.peach); for (let i = 0; i < 14; i++) P(3 + (hash(i, 1) % 12), 52 + (hash(i, 2) % 14), i % 2 ? C.green : C.lime);
        R(7, 60, 4, 6, C.green);
        // massage chair (oxblood leather)
        D(18, 83, 40, 3, C.black, null, 0.6);
        R(19, 38, 16, 8, C.maroon); R(20, 39, 14, 1, C.red); R(19, 45, 16, 1, RP.red[0]);
        R(20, 46, 14, 26, C.maroon); R(21, 47, 1, 24, C.red); R(33, 46, 1, 26, RP.red[0]);
        for (let y = 50; y < 70; y += 5) R(23, y, 9, 1, RP.red[0]);
        R(22, 64, 26, 10, C.maroon); R(23, 64, 24, 1, C.red); R(22, 73, 26, 1, RP.red[0]);
        R(30, 58, 18, 5, C.ink); R(30, 58, 18, 1, C.gray); R(44, 55, 4, 3, C.gray); P(45, 56, C.red); P(46, 56, C.lime);
        R(46, 72, 12, 10, C.maroon); R(46, 72, 12, 1, C.red); R(57, 72, 1, 10, RP.red[0]);
        R(28, 74, 14, 8, C.gray); R(28, 74, 14, 1, C.silver); R(26, 82, 20, 2, C.silver);
        // bracelet rack
        R(83, 46, 2, 34, C.silver); R(77, 79, 14, 2, C.gray); R(75, 40, 18, 8, C.white); R(77, 42, 14, 1, C.red); R(77, 44, 9, 1, C.gray);
        R(78, 52, 12, 1, C.silver); R(78, 62, 12, 1, C.silver);
        // exit: half-open grate to the hall
        R(108, 18, 2, 56, C.silver); R(110, 18, 18, 56, RP.blue[0]); D(110, 44, 18, 30, C.ink, null, 0.5);
        for (let y = 18; y < 42; y += 3) R(110, y, 18, 2, C.gray); R(110, 42, 18, 2, C.silver);
      },
      objs: now => [{ y: 60, draw() {
        if (!s.flags.bracelet) for (const [x, y] of [[79, 53], [83, 53], [87, 53], [79, 63], [87, 63]]) { R(x, y, 3, 4, C.gold); P(x + 1, y + 1, RP.purple[0]); P(x + 1, y + 2, RP.purple[0]); }
        else for (const [x, y] of [[79, 53], [87, 53], [79, 63], [87, 63]]) { R(x, y, 3, 4, C.gold); P(x + 1, y + 1, RP.purple[0]); P(x + 1, y + 2, RP.purple[0]); }
        if (!s.flags.quarter && (now / 400 | 0) % 3 === 0) { P(38, 64, C.white); P(37, 64, C.silver); P(39, 64, C.silver); }
      } }],
      fx: now => arrow(121, 90, Pixel.ICON.right, now),
    },
    atrium: {
      key: () => s.flags.officeOpen ? 'o' : '',
      bg() {
        R(0, 0, 128, 74, RP.blue[0]);
        R(0, 0, 128, 18, C.black); for (let i = 0; i < 24; i++) P(hash(i, 3) % 128, hash(i, 4) % 17, i % 3 ? C.gray : C.white);
        for (let x = 0; x < 128; x += 16) R(x, 0, 1, 18, C.ink);
        R(0, 18, 128, 2, C.silver); R(0, 20, 128, 2, C.gray); D(0, 22, 128, 8, C.ink, null, 0.5);
        // security door + keypad
        R(3, 25, 22, 49, C.silver); R(5, 27, 18, 47, s.flags.officeOpen ? C.black : C.gray);
        if (!s.flags.officeOpen) { R(7, 30, 14, 9, C.navy); R(12, 32, 4, 5, C.gold); P(13, 33, C.navy); R(19, 50, 2, 3, C.silver); R(6, 45, 16, 1, C.silver); }
        else D(5, 60, 18, 14, C.ink, null, 0.4);
        R(25, 45, 6, 9, C.ink); for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) P(26 + i * 3, 48 + j * 2, C.silver);
        // main doors, chained
        R(47, 23, 36, 51, C.silver); R(49, 25, 15, 49, C.navy); R(66, 25, 15, 49, C.navy);
        for (let i = 0; i < 12; i++) { P(51 + i, 40 - i, C.blue); P(68 + i, 44 - i, C.blue); P(52 + i, 60 - i, C.blue); }
        D(49, 60, 32, 14, C.ink, null, 0.35); R(64, 25, 2, 49, C.gray);
        R(61, 46, 2, 10, C.silver); R(67, 46, 2, 10, C.silver);
        for (let i = 0; i < 8; i++) R(58 + i * 2, 50 + (i % 2), 2, 1, i % 2 ? C.gray : C.silver);
        R(63, 53, 5, 5, C.gold); R(64, 51, 3, 2, C.silver); P(65, 55, C.brown);
        // arcade entrance
        R(85, 21, 36, 11, C.black); R(85, 31, 36, 1, RP.pink[1]);
        text('PIXEL', 86, 23, s.flags.power ? C.pink : RP.pink[0]);
        R(89, 32, 28, 42, RP.pink[0]); R(91, 34, 24, 40, C.black);
        R(98, 52, 8, 14, RP.pink[0]); R(99, 54, 6, 5, RP.blue[0]); D(99, 54, 6, 5, C.lime, null, 0.15);
        // floor
        floorChecker(74, C.ink, C.black, 8, 5);
        R(0, 72, 128, 2, C.gray);
      },
      objs: now => [
        { y: 82, draw: drawMannequin },
        { y: 102, draw() {
          R(62, 74, 4, 14, C.silver); R(58, 72, 12, 3, C.silver); R(58, 74, 12, 1, C.gray);
          for (let i = 0; i < 6; i++) { const k = ((now / 90 | 0) + i * 5) % 14; P(60 + i * 2 - (i < 3 ? k / 5 : -k / 5) | 0, 70 + Math.abs(k - 7) - 7 + 8, C.ice); }
          R(44, 86, 40, 2, C.silver); R(42, 88, 2, 4, C.silver); R(84, 88, 2, 4, C.silver);
          R(44, 88, 40, 4, C.blue); for (let i = 0; i < 5; i++) if ((now / 250 + i) % 4 < 1) P(46 + hash(i, 9) % 36, 88 + i % 4, C.ice);
          R(62, 88, 4, 2, C.silver);
          if (s.flags.askedArcade && !s.flags.earring && (now / 300 | 0) % 2) { P(52, 90, C.gold); P(53, 90, C.cream); }
          R(42, 92, 44, 10, C.gray); R(42, 92, 44, 1, C.silver); for (let i = 0; i < 6; i++) R(45 + i * 8, 95, 1, 6, C.ink); R(42, 101, 44, 1, C.ink);
        } },
      ],
      fx(now) {
        const lit = (now / 600 | 0) % 2;
        P(27, 46, s.flags.officeOpen ? C.lime : lit ? C.red : C.maroon);
        arrow(1, 90, Pixel.ICON.left, now); arrow(121, 90, Pixel.ICON.right, now);
      },
    },
    food: {
      key: () => '',
      bg() {
        R(0, 0, 128, 74, RP.brown[0]); R(0, 8, 128, 2, C.tan); R(0, 54, 128, 18, C.brown);
        for (let x = 0; x < 128; x += 6) R(x, 54, 1, 18, RP.brown[0]);
        // pretzel stand
        R(8, 28, 34, 16, C.ink); R(10, 30, 30, 8, C.black); for (let i = 0; i < 6; i++) R(12 + i * 5, 32, 3, 1, C.white), R(12 + i * 5, 35, 2, 1, C.gray);
        R(8, 11, 34, 9, C.gold); R(8, 19, 34, 1, C.tan);
        for (const x of [16, 28]) { ring(x, 15, 1, 2.6, C.brown); ring(x + 4, 15, 1, 2.6, C.brown); }
        for (let i = 0; i < 10; i++) { R(6 + i * 4, 20, 4, 8, i % 2 ? C.red : C.cream); R(7 + i * 4, 28, 2, 1, i % 2 ? C.red : C.cream); }
        R(5, 42, 40, 3, C.silver); R(6, 45, 38, 29, C.maroon); R(6, 52, 38, 2, C.cream); R(6, 45, 38, 1, C.red);
        R(30, 39, 11, 3, C.gray);
        // soda machine
        R(46, 30, 14, 44, C.red); R(46, 30, 14, 1, C.peach); R(58, 30, 2, 44, C.maroon);
        R(48, 34, 8, 8, C.white); R(50, 36, 4, 1, C.red); R(50, 38, 4, 1, C.red); R(50, 40, 4, 1, C.red);
        for (let i = 0; i < 4; i++) R(55, 46 + i * 3, 2, 2, C.silver); R(48, 62, 7, 6, C.black); R(49, 46, 4, 2, C.ink);
        // outlet
        R(79, 49, 6, 8, C.white); R(79, 56, 6, 1, C.silver); R(80, 51, 1, 2, C.ink); R(83, 51, 1, 2, C.ink);
        // loading dock
        R(98, 20, 28, 54, C.gray); R(100, 24, 24, 50, C.silver); for (let y = 26; y < 68; y += 3) R(100, y, 24, 1, C.gray);
        for (let i = 0; i < 12; i++) R(100 + i * 2, 68, 2, 6, i % 2 ? C.black : C.gold);
        R(104, 14, 16, 5, C.red); R(105, 16, 14, 1, C.white);
        R(94, 42, 6, 10, C.ink); R(96, 44, 2, 5, C.gray);
        // floor + wet floor sign
        floorChecker(74, C.tan, C.brown, 8, 4); R(0, 72, 128, 2, C.ink);
        D(44, 96, 34, 10, C.ice, null, 0.08);
        R(36, 84, 7, 11, C.gold); R(37, 84, 5, 1, C.cream); R(38, 87, 3, 4, C.black); P(39, 88, C.gold); R(35, 95, 9, 1, C.tan);
      },
      objs: now => [
        { y: 60, draw() {
          if (!s.flags.pretzel) { ring(33, 38, 1, 2.2, C.tan, C.brown); ring(37, 38, 1, 2.2, C.tan, C.brown); P(33, 36, C.white); P(37, 37, C.white); }
          if (!s.flags.unplugged) { R(81, 52, 3, 3, C.ink); R(82, 55, 1, 6, C.ink); }
        } },
        { y: 92, draw: drawRosa },
        { y: 93, draw() {
          R(77, 70, 16, 18, C.gray); R(77, 70, 16, 1, C.silver); R(77, 78, 16, 1, C.silver); R(92, 70, 1, 18, C.ink);
          R(86, 80, 7, 8, C.gold); R(86, 80, 7, 1, C.cream); R(90, 58, 1, 22, C.tan);
          R(78, 88, 3, 3, C.black); R(89, 88, 3, 3, C.black);
          if (!s.flags.key) { R(79, 74, 1, 3, C.silver); ring(79, 78, 1, 2, C.gold); P(77, 80, C.silver); P(82, 79, C.gold); }
          // boombox on the cart
          R(78, 63, 14, 7, C.ink); R(80, 61, 10, 1, C.silver); R(80, 61, 1, 2, C.silver); R(89, 61, 1, 2, C.silver);
          ring(81, 66, 0, 2, C.gray); ring(88, 66, 0, 2, C.gray); P(81, 66, C.black); P(88, 66, C.black); R(84, 64, 2, 1, C.red);
          if (s.flags.unplugged) { R(92, 68, 4, 1, C.ink); R(95, 68, 2, 2, C.ink); }
          else if ((now / 300 | 0) % 2) { R(82, 59, 1, 2, C.gold); P(83, 59, C.gold); R(87, 57, 1, 2, C.gold); P(88, 57, C.gold); }
        } },
      ],
      fx(now) {
        P(97, 46, s.won ? C.lime : (now / 600 | 0) % 2 ? C.red : C.maroon);
        arrow(1, 90, Pixel.ICON.left, now);
      },
    },
    arcade: {
      key: () => s.flags.power ? 'p' : '',
      bg() {
        const on = s.flags.power;
        R(0, 0, 128, 76, C.black);
        R(0, 8, 128, 1, on ? C.pink : RP.pink[0]); R(0, 11, 128, 1, on ? C.sky : RP.blue[0]); R(0, 14, 128, 1, on ? C.gold : C.brown);
        R(0, 40, 7, 36, RP.blue[0]); D(0, 60, 7, 16, C.ink, null, 0.5);
        R(0, 76, 128, 36, RP.purple[0]);
        for (let y = 76; y < 112; y++) for (let x = 0; x < 128; x++) { const h = hash(x >> 1, y >> 1) % 61; if (h === 0) P(x, y, C.pink); else if (h === 1) P(x, y, C.sky); else if (h === 2) P(x, y, C.gold); }
        // Galaxy Goose cabinet
        R(13, 32, 20, 48, C.purple); R(31, 32, 2, 48, RP.purple[0]); R(13, 32, 1, 48, C.lilac);
        R(12, 26, 22, 7, C.gold); R(12, 32, 22, 1, C.tan); R(16, 28, 4, 2, C.white); R(19, 27, 2, 1, C.white); P(21, 28, C.orange);
        R(15, 35, 16, 15, C.ink); R(16, 36, 14, 12, C.black);
        R(12, 52, 22, 6, C.lilac); R(12, 57, 22, 1, C.purple); R(17, 49, 1, 4, C.ink); R(16, 48, 3, 2, C.red); R(24, 54, 2, 1, C.gold); R(28, 54, 2, 1, C.sky);
        R(19, 64, 8, 8, C.ink); R(21, 66, 1, 3, C.gold); R(24, 66, 1, 3, C.gold);
        // claw machine (always lit)
        R(42, 22, 28, 8, C.pink); R(42, 29, 28, 1, RP.pink[1]); text('CLAW', 43, 22, C.black);
        R(42, 30, 2, 52, RP.pink[1]); R(68, 30, 2, 52, RP.pink[1]);
        R(44, 30, 24, 28, RP.blue[0]); D(44, 30, 24, 28, '#0088d8', null, 0.12);
        const balls = [[52, 55, 'purple'], [57, 54, 'green'], [62, 55, 'gold'], [55, 51, 'blue'], [60, 51, 'pink'], [65, 52, 'orange'], [58, 48, 'red'], [64, 48, 'cyan']];
        for (const [x, y, rp] of balls) G.drawImage(sph(3, rp), x - 3, y - 3);
        R(45, 46, 7, 12, C.ice); R(46, 47, 5, 11, RP.blue[0]);
        R(42, 58, 28, 24, RP.pink[1]); R(42, 58, 28, 1, C.pink); R(46, 66, 8, 8, C.black); R(60, 64, 2, 4, C.gold); R(58, 70, 6, 2, C.pink);
        // change machine
        R(79, 36, 12, 40, C.silver); R(89, 36, 2, 40, C.gray); text('$', 82, 39, C.green); R(83, 52, 4, 1, C.ink); R(81, 68, 8, 4, C.ink); P(86, 58, C.lime);
        // breaker panel
        R(101, 29, 14, 22, C.gray); R(101, 29, 14, 1, C.silver); R(114, 29, 1, 22, C.ink); R(112, 38, 2, 3, C.gold);
        R(104, 32, 5, 6, C.gold); P(106, 33, C.black); P(105, 34, C.black); P(106, 35, C.black); P(107, 36, C.black); P(106, 37, C.black);
        if (on) R(104, 45, 2, 2, C.lime); else R(104, 45, 2, 2, C.maroon);
        if (!on) { // darkness everywhere except the glowing claw and change machines
          for (let y = 0; y < 112; y++) for (let x = 0; x < 128; x++) {
            const lit = (x >= 40 && x < 72 && y >= 20 && y < 84) || (x >= 77 && x < 93 && y >= 34 && y < 78);
            const glow = Math.max(0, 1 - Math.hypot(x - 56, y - 60) / 46);
            if (!lit && Pixel.dither(x, y) + 0.5 > glow * 0.9 + 0.1) P(x, y, C.black);
          }
        }
      },
      objs: now => [{ y: 60, draw() {
        const sway = Math.round(Math.sin(now / 700) * 4);
        R(56 + sway, 30, 1, 8, C.silver); R(54 + sway, 38, 5, 2, C.silver); P(53 + sway, 40, C.silver); P(59 + sway, 40, C.silver); P(53 + sway, 41, C.gray); P(59 + sway, 41, C.gray);
        if (!s.flags.yoyo) { G.drawImage(sph(2, 'red'), 46, 42); P(48, 41, C.white); }
        if (s.flags.power) {
          const f = (now / 200 | 0) % 2, gx = 18 + ((now / 80 | 0) % 10);
          R(16, 36, 14, 12, RP.blue[0]); for (let i = 0; i < 4; i++) P(16 + hash(i, now / 500 | 0) % 14, 36 + i * 3, C.white);
          R(gx, 41, 3, 2, C.white); P(gx + 3, 41 - f, C.white); P(gx + 3, 40, C.orange);
          R(17, 45, 12, 1, C.lime); R(17, 47, 8, 1, C.lime);
        }
      } }],
      fx: now => arrow(1, 90, Pixel.ICON.left, now),
    },
    office: {
      key: () => '',
      bg() {
        R(0, 0, 128, 76, C.ink); for (let x = 0; x < 128; x += 20) R(x, 0, 1, 76, C.black); R(0, 44, 128, 1, C.black);
        R(36, 8, 76, 30, C.black); R(36, 8, 76, 1, C.gray); R(36, 37, 76, 1, C.gray);
        R(82, 56, 40, 3, C.tan); R(82, 58, 40, 1, C.brown); R(84, 59, 36, 15, C.brown); R(86, 62, 14, 1, RP.brown[0]); R(92, 64, 2, 1, C.tan);
        R(108, 44, 2, 12, C.gray); R(104, 42, 8, 3, C.gray); D(100, 45, 16, 11, C.gold, null, 0.15);
        for (let i = 0; i < 3; i++) { R(4 + i * 8, 26, 7, 56, '#0088d8'); R(4 + i * 8, 26, 1, 56, C.sky); for (let j = 0; j < 3; j++) R(6 + i * 8, 30 + j * 2, 4, 1, RP.blue[0]); R(9 + i * 8, 50, 1, 4, C.silver); }
        R(14, 40, 4, 3, C.gold);
        R(120, 40, 8, 36, RP.blue[0]); D(120, 40, 8, 36, C.ink, null, 0.3);
        floorChecker(76, C.gray, C.ink, 8, 4); R(0, 76, 128, 1, C.black);
        D(100, 76, 28, 20, RP.blue[0], null, 0.3);
      },
      objs: now => [
        { y: 60, draw() {
          for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
            const x = 39 + i * 18, y = 11 + j * 13, n = j * 4 + i;
            R(x, y, 16, 11, RP.cyan[0]); D(x, y, 16, 11, RP.cyan[1], null, 0.2 + ((now / 120 + n) % 7 < 1 ? 0.3 : 0));
            R(x, y + ((now / 60 + n * 3) % 11 | 0), 16, 1, RP.cyan[2]);
            if (n === 2) { R(x + 7, y + 3, 2, 2, C.peach); R(x + 6, y + 5, 4, 4, C.red); }
          }
          R(93, 51, 5, 5, C.white); R(98, 52, 1, 2, C.white); R(94, 52, 3, 1, C.brown);
        } },
        { y: 88, draw: drawBernie },
      ],
      fx: now => arrow(121, 90, Pixel.ICON.right, now),
    },
  };
  const sphCache = {};
  const sph = (r, rp) => sphCache[r + rp] || (sphCache[r + rp] = Pixel.sphere(r, RP[rp], 3));

  const bgCache = new Map();
  function background(room) {
    const k = room + ART[room].key();
    if (!bgCache.has(k)) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 112;
      G = c.getContext('2d'); ART[room].bg(); G = main; bgCache.set(k, c);
    }
    return bgCache.get(k);
  }

  // ---------------------------------------------------------------- exterior (title + ending)
  function exterior(ctx, withPlayer, now) {
    G = ctx;
    R(0, 0, 128, 112, C.black); D(0, 20, 128, 30, C.navy, null, 0.35); D(0, 0, 128, 20, C.navy, null, 0.12);
    for (let i = 0; i < 30; i++) P(hash(i, 7) % 128, hash(i, 8) % 40, i % 4 ? C.gray : C.white);
    ring(104, 14, 0, 5, C.cream); ring(106, 12, 0, 4, C.black);
    R(10, 40, 108, 46, C.gray); R(10, 40, 108, 2, C.silver); R(8, 38, 112, 2, C.silver);
    R(22, 46, 84, 11, C.black); text('GALLERIA', 36, 48, (now / 700 | 0) % 5 ? C.pink : RP.pink[1]);
    R(40, 60, 48, 26, C.navy); for (let i = 0; i < 12; i++) P(43 + i * 2, 80 - i * 1.5 | 0, C.blue); R(63, 60, 2, 26, C.silver);
    for (let i = 0; i < 8; i++) R(56 + i * 2, 70 + (i % 2), 2, 1, i % 2 ? C.gray : C.silver); R(62, 72, 5, 4, C.gold);
    for (const x of [14, 98]) { R(x, 60, 18, 14, C.ink); D(x + 1, 61, 16, 12, RP.purple[0], null, 0.5); }
    R(0, 86, 128, 26, C.ink); for (let x = 4; x < 128; x += 20) R(x, 98, 10, 1, C.gold);
    R(120, 50, 1, 36, C.silver); R(116, 50, 6, 2, C.silver); D(110, 52, 18, 34, C.cream, null, 0.08);
    if (withPlayer) { spr(PLAYER_TOP.concat(LEGS[0]), 30, 100, PMAP, false); P(33, 78, C.white); }
    G = main;
  }

  // ---------------------------------------------------------------- item icons (12×12)
  const ICONS = {
    quarter(g) { g.drawImage(sph(5, 'gray'), 1, 1); },
    token(g) { g.drawImage(sph(5, 'gold'), 1, 1); R(5, 4, 2, 4, C.brown); R(4, 5, 4, 2, C.brown); },
    bracelet() { ring(6, 6, 3, 4.6, C.gold, C.tan); R(5, 1, 3, 2, C.gray); },
    yoyo(g) { g.drawImage(sph(4, 'red'), 1, 3); R(5, 7, 1, 1, C.white); for (let i = 0; i < 5; i++) P(6 + i, 6 - i, C.white); },
    magyoyo(g) { g.drawImage(sph(4, 'red'), 1, 3); for (let i = 0; i < 5; i++) P(6 + i, 6 - i, C.white); ring(9, 3, 1, 2.4, C.gold); },
    earring() { ring(6, 5, 3, 4, C.gold, C.tan); R(5, 9, 2, 2, C.pink); P(5, 9, C.rose); },
    key() { ring(3, 6, 1, 2.4, C.silver, C.gray); R(5, 6, 6, 1, C.silver); R(8, 7, 1, 2, C.silver); R(10, 7, 1, 2, C.silver); R(1, 1, 3, 2, C.red); },
    pretzel() { ring(4, 6, 1, 3, C.tan, C.brown); ring(8, 6, 1, 3, C.tan, C.brown); P(4, 3, C.white); P(8, 4, C.white); P(6, 8, C.white); },
    keycard() { R(1, 2, 10, 8, C.white); R(1, 4, 10, 2, C.blue); R(2, 7, 2, 2, C.peach); R(5, 7, 5, 1, C.gray); },
  };
  function icon(canvas, id) {
    const g = canvas.getContext('2d'); g.clearRect(0, 0, 12, 12); G = g; ICONS[id](g); G = main;
  }

  // ---------------------------------------------------------------- state + UI
  let s = null, verb = null, item = null, walk = null, face = 1, fade = 0, flash = 0;
  let queue = [], cur = null, curTimer = 0, onDrain = null, dialogWho = null;
  const fx = Pixel.particles();

  function setLang(l) {
    lang = l; localStorage.setItem(LANG, l); document.documentElement.lang = l;
    $('tName').textContent = t('title'); $('tSub').textContent = t('sub');
    $('bNew').textContent = t('new'); $('bCont').textContent = t('cont'); $('bLang').textContent = t('other');
    $('kTitle').textContent = t('keypad'); $('bAgain').textContent = t('again'); document.title = t('title');
    renderVerbs(); renderInv(); renderSentence(); if (s) $('room').textContent = tr(L.ROOMS[s.room].name);
    if (cur) showLine(cur);
  }

  function renderVerbs() {
    const box = $('verbs'); box.innerHTML = '';
    for (const v of Object.keys(L.VERBS)) {
      const b = document.createElement('button'); b.className = 'btn ghost' + (verb === v ? ' on' : ''); b.textContent = tr(L.VERBS[v]);
      b.onclick = () => { verb = verb === v ? null : v; if (!['use', 'give'].includes(verb)) item = null; Juice.sfx('tap'); renderVerbs(); renderInv(); renderSentence(); };
      box.appendChild(b);
    }
    const h = document.createElement('button'); h.className = 'btn ghost'; h.textContent = t('hint');
    h.onclick = () => { Juice.sfx('beep'); lines([L.hint(s)]); }; box.appendChild(h);
  }

  function renderInv(fresh) {
    const box = $('inv'); box.innerHTML = '';
    const list = s ? s.inv : [];
    for (let i = 0; i < Math.max(5, list.length); i++) {
      const b = document.createElement('button'); b.className = 'slot'; const id = list[i];
      if (id) {
        b.dataset.item = id; b.setAttribute('aria-label', tr(L.ITEMS[id]));
        if (item === id) b.classList.add('on');
        const c = document.createElement('canvas'); c.width = c.height = 12; b.appendChild(c); icon(c, id);
        b.onclick = () => tapItem(id);
        if (fresh && fresh.includes(id)) requestAnimationFrame(() => { Juice.punch(b, 1.3); const r = b.getBoundingClientRect(); Juice.burst(r.left + r.width / 2, r.top + r.height / 2, { color: [C.gold, C.white, C.pink], count: 14, speed: 200 }); });
      }
      box.appendChild(b);
    }
  }

  function sentenceText(target) {
    const parts = [tr(L.VERBS[verb || (item ? 'use' : 'look')] || L.VERBS.look)];
    if (!verb && !item) parts[0] = t('walk');
    if (item) parts.push(tr(L.ITEMS[item]), (verb === 'give' ? t('to') : t('with')));
    if (target) parts.push(target);
    return parts.join(' ');
  }
  function renderSentence(target) {
    $('sentence').textContent = (verb || item || target) ? sentenceText(target) : '';
  }

  function tapItem(id) {
    if (walk || dialogWho) return;
    if (item && item !== id) { run('use', 'inv:' + id, tr(L.ITEMS[id])); return; }
    if (verb === 'look' || verb === 'take' || verb === 'talk') { run(verb, 'inv:' + id, tr(L.ITEMS[id])); return; }
    if (item === id) item = null; else { item = id; if (!verb) verb = 'use'; }
    Juice.sfx('pop'); renderVerbs(); renderInv(); renderSentence();
  }

  // ---- messages
  const COLORS = { me: C.white, rosa: C.mint, bernie: C.sky, screen: C.lime };
  function lines(list, done) {
    queue.push(...list.filter(l => l));
    if (done) onDrain = done;
    if (!cur) nextLine();
  }
  function nextLine() {
    clearTimeout(curTimer);
    cur = queue.shift() || null;
    if (!cur) { $('msg').innerHTML = ''; const d = onDrain; onDrain = null; if (d) d(); return; }
    showLine(cur);
    curTimer = setTimeout(nextLine, 1600 + tr(cur).length * 45);
  }
  function showLine(l) {
    const box = $('msg'); box.innerHTML = '';
    const who = t(l.who);
    if (l.who !== 'me' && who) { const w = document.createElement('span'); w.className = 'who'; w.style.color = C.gold; w.textContent = who + ':'; box.appendChild(w); }
    const sp = document.createElement('span'); sp.style.color = COLORS[l.who]; sp.textContent = tr(l); box.appendChild(sp);
    if (queue.length) { const m = document.createElement('span'); m.className = 'more blink'; m.textContent = Pixel.ICON.down; box.appendChild(m); }
  }
  $('msg').addEventListener('pointerdown', () => { if (cur) nextLine(); });

  // ---- actions
  function run(v, target, label) {
    const before = s.inv.slice();
    const r = L.act(s, v, target, item || undefined);
    verb = null; item = null;
    apply(r, before, label);
  }
  function apply(r, before, label) {
    queue = []; cur = null; clearTimeout(curTimer);
    const fresh = s.inv.filter(i => !before.includes(i));
    if (r.sfx) Juice.sfx(r.sfx);
    if (r.shake) { Juice.shake(cv, 6); Juice.haptic('medium'); }
    if (fresh.length) { Juice.haptic('success'); fx.burst(s.x, s.y - 20, [C.gold, C.white, C.pink], 18, 40, 30); }
    if (r.power) { flash = 1; Juice.shake(cv, 4); }
    if (r.goto) { fade = 1; $('room').textContent = tr(L.ROOMS[s.room].name); }
    renderVerbs(); renderInv(fresh); renderSentence(); persist();
    if (r.keypad) openKeypad();
    if (r.dialog) openDialog(r.dialog);
    lines(r.say, r.win ? finish : null);
  }

  // ---- scene taps
  function scenePoint(e) {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * 128 / r.width, (e.clientY - r.top) * 112 / r.height];
  }
  function hotspotAt(x, y) {
    let best = null;
    for (const h of L.ROOMS[s.room].hotspots) {
      const [hx, hy, w, hh] = h.r;
      if (x >= hx && x < hx + w && y >= hy && y < hy + hh && (!best || w * hh < best.r[2] * best.r[3])) best = h;
    }
    return best;
  }
  cv.addEventListener('pointerdown', e => {
    if (!s || dialogWho || !$('keypad').hidden) return;
    const [x, y] = scenePoint(e), h = hotspotAt(x, y);
    if (h) {
      const door = h.exit || (h.id === 'office' && s.flags.officeOpen);
      const v = verb || (item ? 'use' : door ? 'walk' : 'look');
      const label = tr(h.name);
      $('sentence').textContent = (verb || item) ? sentenceText(label) : (door ? t('walk') : tr(L.VERBS.look)) + ' ' + label;
      Juice.sfx('tap');
      const cx = h.r[0] + h.r[2] / 2;
      walk = { x: h.at[0], y: h.at[1], then: () => { face = cx < s.x ? -1 : 1; if (door && v === 'walk') face = cx < 64 ? -1 : 1; run(v === 'walk' ? 'use' : v, h.id, label); } };
    } else if (y >= 76) {
      walk = { x: Math.max(4, Math.min(124, x)), y: Math.max(80, Math.min(108, y)), then: null };
      if (s.room === 'atrium' && walk.x > 40 && walk.x < 88 && walk.y > 84 && walk.y < 104) walk.y = 106;
      verb = null; item = null; renderVerbs(); renderInv(); renderSentence();
    }
  });

  // ---- dialog
  function openDialog(who) {
    dialogWho = who; $('verbs').hidden = true; $('inv').hidden = true; $('dialog').hidden = false; renderDialog();
  }
  function renderDialog() {
    const box = $('dialog'); box.innerHTML = '';
    for (const o of L.dialogOptions(s, dialogWho)) {
      const b = document.createElement('button'); b.className = 'btn ghost'; b.textContent = tr(o.q);
      b.onclick = () => {
        Juice.sfx('tap');
        const before = s.inv.slice(), r = L.choose(s, dialogWho, o.id);
        if (r.end) closeDialog(); else renderDialog();
        apply(r, before);
      };
      box.appendChild(b);
    }
  }
  function closeDialog() { dialogWho = null; $('verbs').hidden = false; $('inv').hidden = false; $('dialog').hidden = true; }

  // ---- keypad
  let code = '';
  function openKeypad() {
    code = ''; $('keyDisp').textContent = '____'; $('keypad').hidden = false;
    const box = $('keys'); box.innerHTML = '';
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', Pixel.ICON.close]) {
      const b = document.createElement('button'); b.className = 'btn' + (k.length > 1 || k === 'C' ? ' ghost' : ''); b.textContent = k; b.dataset.key = k;
      b.onclick = () => {
        if (k === Pixel.ICON.close) { $('keypad').hidden = true; Juice.sfx('tap'); return; }
        if (k === 'C') { code = ''; } else if (code.length < 4) { code += k; Juice.sfx('beep', { pitch: 0.8 + +k * 0.05 }); Juice.haptic('light'); }
        $('keyDisp').textContent = code.padEnd(4, '_');
        if (code.length === 4) setTimeout(() => {
          const r = L.enterCode(s, code);
          if (!r.ok) { Juice.shake($('keyDisp'), 8); code = ''; $('keyDisp').textContent = '____'; }
          else $('keypad').hidden = true;
          Juice.haptic(r.ok ? 'success' : 'error');
          apply(r, s.inv.slice());
        }, 250);
      };
      box.appendChild(b);
    }
  }

  // ---- flow
  function persist() { if (s && !s.won) localStorage.setItem(SAVE, L.save(s)); }
  function start(saved) {
    s = saved || L.newState();
    if (!saved) s.seen.relax = 1;
    verb = null; item = null; walk = null; closeDialog(); fade = 1;
    $('title').hidden = true; $('end').hidden = true;
    $('room').textContent = tr(L.ROOMS[s.room].name);
    renderVerbs(); renderInv(); renderSentence(); persist();
    queue = []; cur = null;
    lines(saved ? [L.hint(s)] : L.OPENING);
    Juice.sfx('whoosh');
  }
  function finish() {
    localStorage.removeItem(SAVE);
    const best = Math.min(s.moves, +localStorage.getItem(BEST) || Infinity); localStorage.setItem(BEST, best);
    $('eTitle').textContent = t('win');
    $('eText').textContent = L.ENDING.map(tr).join(' ');
    $('eStats').textContent = t('moves')(s.moves) + t('best')(best);
    $('end').hidden = false; endShown = performance.now();
    Juice.sfx('win'); Juice.haptic('success');
  }
  let endShown = 0;
  function showTitle() {
    const saved = L.load(localStorage.getItem(SAVE));
    $('bCont').hidden = !saved; $('title').hidden = false;
  }
  $('bNew').onclick = () => { Juice.sfx('tap'); start(null); };
  $('bCont').onclick = () => { Juice.sfx('tap'); start(L.load(localStorage.getItem(SAVE))); };
  $('bLang').onclick = () => { Juice.sfx('tap'); setLang(lang === 'en' ? 'es' : 'en'); };
  $('bAgain').onclick = () => { Juice.sfx('tap'); start(null); };
  $('bMenu').onclick = () => { Juice.sfx('tap'); persist(); showTitle(); };
  const syncMute = () => { $('bMute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  $('bMute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  syncMute();

  // ---- frame loop
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!$('title').hidden) { exterior($('titleArt').getContext('2d'), false, now); }
    if (!$('end').hidden) exterior($('endArt').getContext('2d'), true, now);
    if (s) {
      if (walk) {
        const dx = walk.x - s.x, dy = walk.y - s.y, d = Math.hypot(dx, dy), step = 46 * dt;
        if (Math.abs(dx) > 0.5) face = dx < 0 ? -1 : 1;
        if (d <= step) { s.x = walk.x; s.y = walk.y; const w = walk; walk = null; if (w.then) w.then(); }
        else { s.x += dx / d * step; s.y += dy / d * step; }
      }
      main.imageSmoothingEnabled = false;
      main.drawImage(background(s.room), 0, 0);
      const art = ART[s.room];
      const list = art.objs(now).concat([{ y: s.y, draw: () => drawPlayer(now) }]).sort((a, b) => a.y - b.y);
      for (const o of list) o.draw(now);
      art.fx(now);
      fx.step(dt); fx.draw(main);
      if (flash > 0) { main.globalAlpha = flash; R(0, 0, 128, 112, C.white); main.globalAlpha = 1; flash -= dt * 3; }
      if (fade > 0) { main.globalAlpha = fade; R(0, 0, 128, 112, C.black); main.globalAlpha = 1; fade -= dt * 4; }
    }
    requestAnimationFrame(frame);
  }
  setLang(lang);
  showTitle();
  requestAnimationFrame(frame);
  window.__ct = { get s() { return s; }, L, get walking() { return !!walk; }, get cur() { return cur; }, skip: () => { queue = []; nextLine(); },
    tap: (x, y) => { const r = cv.getBoundingClientRect(); return [r.left + x * r.width / 128, r.top + y * r.height / 112]; } };
})();
