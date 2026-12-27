// Salvador's Bubbles renderer: pixel canvas (games/DESIGN.md), rules in logic.js.
// Tap a bubble (or anywhere) to aim + fire; tapping down by the machine fires at a matching bubble.
(() => {
  const { C, RAMPS } = Pixel;
  const $ = id => document.getElementById(id);
  const cv = $('c'), fx = Pixel.particles();
  const COLORS = [null, 'red', 'gold', 'green', 'blue', 'purple', 'pink'].map(k => k && RAMPS[k]);
  const R = Logic.R;
  const SKIN = C.cream, CHEEK = '#f8b8a8', SHIRT = C.black, SLEEVE_EDGE = C.ink;

  // ---- sprites -------------------------------------------------------------------------------------------
  // Salvador: brown hair, white skin, black dino t-shirt, orange shorts. Arms are drawn in code (lever, cheer).
  const KID = [
    '....hhhhh.....',
    '..hhhhhhhhh...',
    '.hhHHhhhhhhh..',
    '.hHhhhhhhhhhh.',
    '.hhhshhhshhhh.',
    '.hhsssssssshh.',
    '.hseesssseesh.',
    '..seesssseess.',
    '..pssssssssp..',
    '..sssmmmmsss..',
    '...ssssssss...',
    '.....ssss.....',
    '...kkkkkkkk...',
    '..kkkkkkkkkk..',
    '..kkkkkkkddk..',
    '..kdkkkkdddk..',
    '..kddddddkkk..',
    '..kkdkkdkkkk..',
    '...oooooooo...',
    '...oOoooooo...',
    '...ooo..ooo...',
    '....ss..ss....',
    '...WWr..WWr...',
  ];
  const KID_HAPPY = KID.slice();
  KID_HAPPY[6] = '.hsseesseessh.';
  KID_HAPPY[7] = '..sesssssesss.';
  KID_HAPPY[9] = '..ssmmmmmmss..';
  KID_HAPPY[10] = '...ssmmmmss...';
  const KID_MAP = { h: C.brown, H: C.tan, s: SKIN, p: CHEEK, e: C.black, m: C.maroon, k: SHIRT, d: C.lime,
    o: C.orange, O: C.peach, W: C.white, r: C.red };
  const BRUSH = [
    '....cc....',
    '...cccc...',
    '..cccccc..',
    '..ccccdc..',
    '..cccddc..',
    '...cddd...',
    '...ssss...',
    '...SSSS...',
    '....tt....',
    '....tt....',
    '....tb....',
    '....bb....',
  ];
  const DOTS = { 1: [[7, 7]], 2: [[3, 3], [11, 11]], 3: [[3, 3], [7, 7], [11, 11]], 4: [[3, 3], [11, 3], [3, 11], [11, 11]],
    5: [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]], 6: [[3, 3], [11, 3], [3, 7], [11, 7], [3, 11], [11, 11]] };

  const canvas = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
  // 17-px white ball: dice dots (numbers) or a paint brush (colours) with a coloured rim.
  const ballCache = {};
  function ballImg(mode, k) {
    const key = mode + k;
    if (ballCache[key]) return ballCache[key];
    const c = canvas(17), g = c.getContext('2d');
    for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) {
      const nx = (x - 8) / 8.5, ny = (y - 8) / 8.5, d = Math.hypot(nx, ny);
      if (d > 1) continue;
      const v = -0.5 * nx - 0.55 * ny + 0.5 * Math.sqrt(1 - d * d) + Pixel.dither(x, y) * 0.25;
      g.fillStyle = v < -0.3 ? C.gray : v < 0.05 ? C.silver : C.white;
      g.fillRect(x, y, 1, 1);
    }
    if (mode === 'num') { g.fillStyle = C.black; for (const [x, y] of DOTS[k]) g.fillRect(x, y, 3, 3); }
    else Pixel.sprite(g, BRUSH, 8, 8, { c: COLORS[k][2], d: COLORS[k][1], s: C.silver, S: C.gray, t: C.tan, b: C.brown });
    return (ballCache[key] = c);
  }
  // Soap bubble for number levels: sky ring, see-through dithered inside, glint.
  const bubCache = {};
  function bubbleImg(mode, k, r) {
    const key = mode + (mode === 'num' ? 0 : k) + '-' + r;
    if (bubCache[key]) return bubCache[key];
    let c;
    if (mode === 'color') c = Pixel.sphere(r, COLORS[k], 3);
    else {
      const n = 2 * r + 1; c = canvas(n); const g = c.getContext('2d');
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const nx = (x - r) / (r + 0.5), ny = (y - r) / (r + 0.5), d = Math.hypot(nx, ny);
        if (d > 1) continue;
        if (d > 1 - 1.7 / Math.max(r, 2)) { const v = -nx - ny; g.fillStyle = v > 0.5 ? C.ice : v > -0.6 ? C.sky : '#0088d8'; }
        else g.fillStyle = '#004058';
        g.fillRect(x, y, 1, 1);
      }
      if (r >= 5) { g.fillStyle = C.white; g.fillRect(Math.round(r * 0.5), Math.round(r * 0.45), 2, 2); g.fillRect(Math.round(r * 0.5) + 3, Math.round(r * 0.35), 1, 1); }
    }
    return (bubCache[key] = c);
  }

  // ---- layout ----------------------------------------------------------------------------------------------
  let W = 0, H = 0, GROUND, MX, PIVOT, LX, KX, TOP, BOTTOM, g;
  function layout(px) {
    const oldW = W, oldTop = TOP, oldBottom = BOTTOM;
    g = px.g; W = px.w; H = px.h;
    GROUND = H - 7; MX = Math.round(W * 0.38); PIVOT = [MX, GROUND - 22];
    KX = W - 15; LX = Math.round((MX + 13 + KX - 7) / 2);
    TOP = 18; BOTTOM = GROUND - 60;
    if (s && oldW) for (const b of s.bubbles) { // keep bubbles in place proportionally on resize
      b.x = Math.round(b.x * W / oldW); b.y = Math.round(TOP + (b.y - oldTop) * (BOTTOM - TOP) / (oldBottom - oldTop));
    }
  }

  // ---- state -----------------------------------------------------------------------------------------------
  const KEY = 'salvador-bubbles.level';
  const qs = new URLSearchParams(location.search);
  let level = +qs.get('level') || +localStorage.getItem(KEY) || 1;
  let s = null, ball = 0, flying = null, hold = null, angle = 0;
  let lastAct = 0, leverAt = -1e9, happyUntil = 0, partyUntil = 0, reloadAt = 0, trail = [];
  let rings = [], floats = [], last = 0, now = 0;
  const px = Pixel.screen(cv, 104, layout);

  function start() {
    s = Logic.makeLevel(level, level * 977 + ((Math.random() * 1e6) | 0), W, TOP, BOTTOM);
    s.bubbles.forEach((b, i) => { b.born = now + 250 + i * 110; setTimeout(() => Juice.sfx('pop', { pitch: 0.7 + i * 0.08, volume: 0.35 }), 250 + i * 110); });
    ball = 0; reloadAt = now + 250 + s.bubbles.length * 110; flying = null; lastAct = now;
  }
  function reload() {
    ball = Logic.pickBall(s.bubbles);
    reloadAt = 0; lastAct = now;
    if (ball) { Juice.sfx('tap', { pitch: 0.6, volume: 0.6 }); }
  }
  // Default barrel direction: at a matching bubble, so even a random tap down below goes the right way.
  function matchIndex() { return s.bubbles.findIndex(b => b.k === ball); }

  function fire(ax, ay) {
    angle = Logic.aimAngle(PIVOT, [ax, ay]);
    flying = Logic.launch(PIVOT, angle, ball); trail = [];
    ball = 0; leverAt = now; lastAct = now;
    Juice.sfx('whoosh', { volume: 0.7 }); Juice.sfx('tap', { pitch: 0.5 }); Juice.haptic('light');
  }

  function pop(i) {
    const b = s.bubbles.splice(i, 1)[0];
    const cols = s.mode === 'color' ? [COLORS[b.k][2], COLORS[b.k][3], C.white] : [C.sky, C.ice, C.white];
    fx.burst(b.x, b.y, cols, 22, 75, 30);
    rings.push({ x: b.x, y: b.y, t: now });
    floats.push({ x: b.x, y: b.y, k: b.k, mode: s.mode, t: now });
    Juice.sfx('pop', { pitch: 0.8 + b.k * 0.12 }); Juice.haptic('medium');
    happyUntil = now + 900;
    if (!s.bubbles.length) setTimeout(party, 450);
    else reloadAt = now + 380;
  }

  function party() {
    partyUntil = now + 3000; happyUntil = partyUntil;
    Juice.sfx('win'); Juice.haptic('success');
    const all = COLORS.slice(1).map(r => r[2]);
    for (let i = 0; i < 8; i++) setTimeout(() => { fx.burst(10 + Math.random() * (W - 20), 20 + Math.random() * (BOTTOM - 20), all, 26, 80, 35); Juice.sfx('pop', { pitch: 1 + i * 0.1, volume: 0.5 }); }, i * 220);
    setTimeout(() => Juice.sfx('coin'), 900);
    level++; localStorage.setItem(KEY, level);
    setTimeout(start, 3000);
  }

  // ---- drawing helpers -------------------------------------------------------------------------------------
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  function thick(x0, y0, x1, y1, w, c) { // stamped square brush line
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    g.fillStyle = c;
    for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / n - w / 2), Math.round(y0 + (y1 - y0) * i / n - w / 2), w, w);
  }
  function circle(x, y, r, c) { g.fillStyle = c; for (let a = 0; a < 6.283; a += 0.5 / r) g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1); }
  const drawBall = (k, x, y) => g.drawImage(ballImg(s.mode, k), Math.round(x) - 8, Math.round(y) - 8);

  function drawBackdrop() {
    rect(0, 0, W, H, C.black);
    for (let i = 0; i < 26; i++) { // twinkling stars
      const x = (i * 37 + 11) % W, y = (i * 53 + 7) % Math.max(1, GROUND - 40);
      if ((i + (now / 700 | 0)) % 5) rect(x, y, 1, 1, i % 3 ? C.ink : C.gray);
    }
    for (let y = GROUND - 36; y < GROUND; y++) for (let x = 0; x < W; x++) // dithered wall glow behind the machine
      if ((y - (GROUND - 36)) / 36 + Pixel.dither(x, y) > 0.5) { g.fillStyle = '#004058'; g.fillRect(x, y, 1, 1); }
    rect(0, GROUND, W, H - GROUND, C.brown); rect(0, GROUND, W, 1, C.tan);
    for (let x = (now / 2000 | 0) % 2 * 6; x < W; x += 12) rect(x, GROUND + 3, 6, 1, '#2c1800');
  }

  function drawBubbles() {
    const hint = !flying && ball && now - lastAct > 4000;
    s.bubbles.forEach((b, i) => {
      const age = now - b.born;
      if (age < 0) return;
      let r = age < 300 ? Math.max(1, Math.round(R * Juice.ease.outBack(age / 300))) : R;
      if (b.wob && now - b.wob < 450) r += Math.round(Math.sin((now - b.wob) / 40) * 1.5 * (1 - (now - b.wob) / 450));
      let y = b.y + Math.round(Math.sin(now / 650 + b.phase) * 1.4);
      if (hint && b.k === ball) y -= Math.round(Math.abs(Math.sin(now / 160)) * 4);
      g.drawImage(bubbleImg(s.mode, b.k, r), Math.round(b.x) - r, y - r);
      if (s.mode === 'num' && r >= R - 1) {
        const str = String(b.k);
        Pixel.text(g, str, b.x - 6, y - 7, 2, C.white);
      }
      if (hint && b.k === ball && (now / 250 | 0) % 2) circle(b.x, y, R + 2, C.white);
    });
  }

  function drawMachine() {
    const top = GROUND - 20, l = MX - 13;
    // barrel aims at the finger, else at a matching bubble
    let target = angle;
    if (hold) { const a = Logic.aimFor(s.bubbles, ball, hold.x, hold.y, BOTTOM); target = Logic.aimAngle(PIVOT, [a.x, a.y]); }
    else if (!flying && ball) { const i = matchIndex(); if (i >= 0) target = Logic.aimAngle(PIVOT, [s.bubbles[i].x, s.bubbles[i].y]); }
    angle += (target - angle) * 0.2;
    const kick = Math.max(0, 1 - (now - leverAt) / 200) * 3, len = 11 - kick;
    const dx = Math.sin(angle), dy = -Math.cos(angle);
    thick(PIVOT[0], PIVOT[1], PIVOT[0] + dx * len, PIVOT[1] + dy * len, 7, C.gray);
    thick(PIVOT[0], PIVOT[1], PIVOT[0] + dx * len, PIVOT[1] + dy * len, 5, C.silver);
    thick(PIVOT[0] + dx * (len - 1), PIVOT[1] + dy * (len - 1), PIVOT[0] + dx * len, PIVOT[1] + dy * len, 7, C.white);
    thick(PIVOT[0] + dx * len, PIVOT[1] + dy * len, PIVOT[0] + dx * len, PIVOT[1] + dy * len, 3, C.ink);
    // dome
    for (let y = -6; y <= 0; y++) { const hw = Math.round(Math.sqrt(36 - y * y)); rect(MX - hw, PIVOT[1] + y + 2, hw * 2 + 1, 1, y < -3 ? C.silver : C.gray); }
    // body
    rect(l, top, 27, 20, C.red); rect(l, top, 27, 1, '#f8b8a8'); rect(l, top, 1, 20, '#f8b8a8');
    rect(l + 26, top, 1, 20, C.maroon); rect(l, top + 19, 27, 1, C.maroon); rect(l, top + 3, 27, 2, C.gold);
    for (const [x, y] of [[2, 7], [24, 7], [2, 17], [24, 17]]) rect(l + x, top + y, 1, 1, C.gold);
    // window with the loaded ball
    const wy = top + 11;
    for (let y = -8; y <= 8; y++) { const hw = Math.round(Math.sqrt(72 - y * y)); rect(MX - hw, wy + y, hw * 2 + 1, 1, y < 0 ? C.ink : C.black); }
    circle(MX, wy, 9, C.white);
    if (ball && now > reloadAt) {
      const blink = now - lastAct > 4000 && (now / 300 | 0) % 2;
      drawBall(ball, MX, wy - (blink ? 1 : 0));
    }
    rect(l + 2, GROUND, 5, 1, C.black); rect(l + 20, GROUND, 5, 1, C.black);
  }

  function drawKidAndLever() {
    // lever: base block + stick; pull = swing toward Salvador and back
    const lt = Math.min(1, (now - leverAt) / 380), pull = lt < 1 ? Math.sin(Math.PI * lt) : 0;
    const la = -0.45 + 1.15 * pull, base = [LX, GROUND - 3];
    const hx = base[0] + Math.sin(la) * 13, hy = base[1] - Math.cos(la) * 13;
    thick(base[0], base[1], hx, hy, 2, C.silver);
    rect(LX - 4, GROUND - 4, 9, 4, C.gray); rect(LX - 4, GROUND - 4, 9, 1, C.silver);
    rect(Math.round(hx) - 2, Math.round(hy) - 2, 4, 4, C.red); rect(Math.round(hx) - 2, Math.round(hy) - 2, 2, 1, '#f8b8a8');
    // Salvador
    const happy = now < happyUntil, party = now < partyUntil;
    const jump = happy ? Math.round(Math.abs(Math.sin(now / (party ? 110 : 90))) * (party ? 5 : 3)) : (now / 600 | 0) % 2;
    const sx = KX - 7, sy = GROUND - KID.length - jump; // top-left of the sprite
    const arm = (x0, y0, x1, y1) => { // sleeve then skin, 2 px thick, hand at the end
      const mx = x0 + (x1 - x0) * 0.3, my = y0 + (y1 - y0) * 0.3;
      thick(x0, y0, x1, y1, 2, SKIN); thick(x0, y0, mx, my, 3, SHIRT);
      rect(Math.round(x1) - 1, Math.round(y1) - 1, 3, 3, SKIN);
    };
    const shL = [sx + 2, sy + 13], shR = [sx + 11, sy + 13];
    if (happy) {
      const wave = Math.round(Math.sin(now / 90) * 1.5);
      arm(...shL, sx - 2, sy + 3 + wave); arm(...shR, sx + 15, sy + 3 - wave);
    } else {
      arm(...shR, sx + 13, sy + 19);
    }
    Pixel.sprite(g, happy ? KID_HAPPY : KID, KX, sy + (KID.length >> 1), KID_MAP);
    for (const y of [12, 13]) rect(sx + 3, sy + y, 1, 1, SLEEVE_EDGE); // shirt edge so black reads on black
    if (!happy) arm(...shL, hx, hy);
    rect(sx + 2, GROUND, 10, 1, '#2c1800'); // shadow
  }

  function drawFlying(dt) {
    if (!flying) return;
    const res = Logic.step(flying, s.bubbles, dt, W);
    trail.push([flying.x, flying.y]); if (trail.length > 5) trail.shift();
    trail.forEach(([x, y], i) => rect(x, y, 1 + (i > 2), 1 + (i > 2), i % 2 ? C.white : C.gray));
    for (const i of res.through) { s.bubbles[i].wob = now; Juice.sfx('tap', { pitch: 0.45, volume: 0.5 }); }
    if (res.popped >= 0) { flying = null; pop(res.popped); return; }
    if (res.gone) { flying = null; reloadAt = now + 200; return; }
    drawBall(flying.k, flying.x, flying.y);
  }

  function drawAim() {
    if (!hold || flying || !ball) return;
    const a = Logic.aimFor(s.bubbles, ball, hold.x, hold.y, BOTTOM), an = Logic.aimAngle(PIVOT, [a.x, a.y]);
    const dist = a.target >= 0 ? Math.hypot(a.x - PIVOT[0], a.y - PIVOT[1]) - R : 90;
    for (let d = 14; d < dist; d += 4) if (((d / 4 | 0) + (now / 90 | 0)) % 2) rect(PIVOT[0] + Math.sin(an) * d, PIVOT[1] - Math.cos(an) * d, 1, 1, C.white);
    if (a.target >= 0) circle(a.x, a.y, R + 2, (now / 150 | 0) % 2 ? C.white : C.gold);
  }

  function drawFx() {
    rings = rings.filter(rg => { const t = (now - rg.t) / 350; if (t >= 1) return false; circle(rg.x, rg.y, R + t * 9, t < 0.5 ? C.white : C.ice); return true; });
    floats = floats.filter(f => { // the popped number / colour drifts up
      const t = (now - f.t) / 900; if (t >= 1) return false;
      const y = Math.round(f.y - t * 16);
      if (f.mode === 'num') Pixel.text(g, String(f.k), f.x - 6, y - 7, 2, (now / 80 | 0) % 2 ? C.gold : C.white);
      else Pixel.text(g, Pixel.ICON.star, f.x - 7, y - 7, 2, COLORS[f.k][2]);
      return true;
    });
    fx.draw(g);
    // HUD: level as a star + number
    Pixel.text(g, Pixel.ICON.star, 4, 5, 1, C.gold); Pixel.text(g, String(level), 13, 5, 1, C.white);
    if (now < partyUntil) { // three big bouncing stars
      for (let i = 0; i < 3; i++) {
        const bx = Math.round(W / 2 - 22 + i * 15), by = Math.round((TOP + BOTTOM) / 2 - 7 - Math.abs(Math.sin(now / 160 + i)) * 8);
        Pixel.text(g, Pixel.ICON.star, bx + 1, by + 1, 2, C.brown); Pixel.text(g, Pixel.ICON.star, bx, by, 2, [C.gold, C.pink, C.sky][i]);
      }
    }
  }

  function frame(t) {
    now = t;
    const dt = Math.min(0.033, (t - (last || t)) / 1000); last = t;
    if (!s) start();
    if (reloadAt && now >= reloadAt && !ball && !flying && s.bubbles.length && now > partyUntil) reload();
    fx.step(dt);
    drawBackdrop(); drawBubbles(); drawAim(); drawMachine(); drawKidAndLever(); drawFlying(dt); drawFx();
    requestAnimationFrame(frame);
  }

  // ---- input: press shows the aim, release fires (a plain tap = aim + fire at once) -------------------------
  const world = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); hold = world(e); lastAct = now; });
  cv.addEventListener('pointermove', e => { if (hold) hold = world(e); });
  cv.addEventListener('pointerup', e => {
    if (!hold) return;
    const p = world(e); hold = null;
    if (flying || !ball || now < partyUntil) return;
    const a = Logic.aimFor(s.bubbles, ball, p.x, p.y, BOTTOM);
    fire(a.x, a.y);
  });
  cv.addEventListener('pointercancel', () => { hold = null; });
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  requestAnimationFrame(frame);
})();
