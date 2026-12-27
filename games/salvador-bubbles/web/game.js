// Salvador's Bubbles renderer: 16-bit style pixel canvas (~200 px across), rules in logic.js.
// Steer with the wheel (drag left/right), fire by pulling the lever down (a tap on the lever pulls it too).
(() => {
  const $ = id => document.getElementById(id);
  const cv = $('c'), fx = Pixel.particles();
  const R = Logic.R, BR = Logic.BALL_R;
  const OUT = '#1a0a1e';
  // 5-step ramps, dark → light, per kind (colour levels) and for metal/wood/ivory.
  const COLORS = [null,
    ['#5a0c1c', '#a0182c', '#e0303c', '#ff7060', '#ffc0a8'],
    ['#6a4000', '#b07800', '#f0c000', '#ffe050', '#fff8b0'],
    ['#0a4020', '#18803a', '#38c040', '#80e868', '#d0ffb0'],
    ['#0a1e60', '#1848b0', '#3088f0', '#70c0ff', '#c8ecff'],
    ['#300a58', '#5c20a0', '#9048e0', '#c088ff', '#ecd0ff'],
    ['#5c0a40', '#a0206c', '#f050a8', '#ff90cc', '#ffd8ee']];
  const METAL = ['#303040', '#606878', '#9098a8', '#c8d0d8', '#ffffff'];
  const WOOD = ['#3a1a08', '#6a3410', '#a05a20', '#d08a40', '#f0c070'];
  const IVORY = ['#6a5040', '#b09880', '#e0d0b8', '#fff4e0', '#ffffff'];
  const RED = COLORS[1], GOLD = COLORS[2];
  const SKIN = '#ffe0c8', SHIRT = '#1c1c24';

  // ---- sprites -------------------------------------------------------------------------------------------
  // Salvador: brown hair, white skin, black dino t-shirt, orange shorts. Arms are drawn in code.
  const KID = [
    '.....xxxxxxxx.......',
    '...xxhhHHHHhhxx.....',
    '..xhhHHhhhhhhhhx....',
    '.xhhHhhhhhhhhhhhx...',
    '.xhhhhhhhhhhhhhjhx..',
    'xhhhhjhhhhhjhhhhjhx.',
    'xhhhjsshhhjsshhhjhx.',
    'xhhjsssssssssssjjhx.',
    'xhjssssssssssssssjx.',
    'xhsswwesssswwessSjx.',
    'xhsswwesssswwessSSx.',
    '.xsssssssssssssssSx.',
    '.xsppsssssssssppsSx.',
    '.xssssssmmmmsssssSx.',
    '..xssssssmmssssSSx..',
    '...xxsssssssssSxx...',
    '.....xxSSSSSSxx.....',
    '...xxkkkSSSSkkkxx...',
    '..xkkkkkkkkkkkkkkx..',
    '..xkKkkkkkkkkkkkkx..',
    '..xkKkkkkkkkkkkkkx..',
    '..xkKkkkkkkkkkkkkx..',
    '..xkKkkkkkkkkkkkkx..',
    '..xkKkkkkkkkkkkkkx..',
    '..xkkkkkkkkkkkkkkx..',
    '..xOooooooooooooOx..',
    '..xoLoooooooooooOx..',
    '..xooooooxxoooooOx..',
    '...xoooox..xoooox...',
    '....xssx....xssx....',
    '....xSsx....xsSx....',
    '...xWWWrx..xWWWrx...',
    '...xxxxxx..xxxxxx...',
  ];
  const put = (row, col, str) => row.slice(0, col) + str + row.slice(col + str.length);
  const KID_HAPPY = KID.slice();
  KID_HAPPY[9] = put(put(KID[9], 4, 'ses'), 11, 'ses');   // ^ ^ eyes
  KID_HAPPY[10] = put(put(KID[10], 4, 'ese'), 11, 'ese');
  KID_HAPPY[13] = put(KID[13], 7, 'mmmmmm');               // big open smile
  KID_HAPPY[14] = put(KID[14], 8, 'mttm');
  const KID_MAP = { x: OUT, h: '#7a4220', H: '#a86430', j: '#4a2410', s: SKIN, S: '#f0b898', p: '#ff9a9a',
    w: '#ffffff', e: '#1a1030', m: '#a0283c', t: '#ff7088', k: SHIRT, K: '#3a3a4c',
    o: '#ff8a1c', O: '#c85a10', L: '#ffb860', W: '#ffffff', r: '#e03030' };
  const DINO = [
    '......ddd.',
    '.....ddedd',
    'd....ddddd',
    'dd..dddD..',
    '.ddddddD..',
    '..d..d....',
  ];
  const DINO_MAP = { d: '#5ad84a', D: '#2a9a3a', e: SHIRT };
  const BRUSH = [
    '.....xxx.....',
    '....xcccx....',
    '...xccccCx...',
    '..xcccccCCx..',
    '..xccccCCCx..',
    '..xcccCCCCx..',
    '...xcCCCCx...',
    '...xsssssx...',
    '...xSSSSSx...',
    '....xsssx....',
    '.....xtx.....',
    '.....xtx.....',
    '.....xtx.....',
    '.....xbx.....',
    '.....xbx.....',
    '.....xxx.....',
  ];
  const DOTS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };

  const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // Banded 16-bit sphere: 5-step ramp lit from the top-left, dark outline, specular glint.
  function sphere(r, ramp, outline = OUT, glint = true) {
    const n = 2 * r + 1, c = canvas(n), g = c.getContext('2d');
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const nx = (x - r) / (r + 0.5), ny = (y - r) / (r + 0.5), d = Math.hypot(nx, ny);
      if (d > 1) continue;
      if (d > 1 - 1.1 / r) g.fillStyle = outline;
      else {
        const v = -0.5 * nx - 0.6 * ny + 0.65 * Math.sqrt(1 - d * d) + Pixel.dither(x, y) * 0.08;
        g.fillStyle = ramp[Math.max(0, Math.min(4, Math.floor((v + 0.25) * 4)))];
      }
      g.fillRect(x, y, 1, 1);
    }
    if (glint && r >= 4) {
      g.fillStyle = '#ffffff';
      const gx = Math.round(r * 0.55), gy = Math.round(r * 0.45), s = Math.max(1, Math.round(r / 6));
      g.fillRect(gx, gy, s + 1, s); g.fillRect(gx + s + 2, gy - 1, 1, 1);
    }
    return c;
  }
  // Soap bubble: rainbow rim, see-through tint, white crescent.
  function soap(r) {
    const n = 2 * r + 1, c = canvas(n), g = c.getContext('2d');
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const nx = (x - r) / (r + 0.5), ny = (y - r) / (r + 0.5), d = Math.hypot(nx, ny);
      if (d > 1) continue;
      const a = Math.atan2(ny, nx) * 180 / Math.PI;
      if (d > 1 - 2.2 / r) g.fillStyle = `hsl(${(a + 400) % 360}, 90%, ${d > 1 - 1.1 / r ? 72 : 84}%)`;
      else if (d > 0.62 && d < 0.8 && a > -160 && a < -110) g.fillStyle = '#ffffff';
      else g.fillStyle = d > 0.75 ? 'rgba(150,210,255,0.32)' : 'rgba(150,210,255,0.16)';
      g.fillRect(x, y, 1, 1);
    }
    if (r >= 6) { g.fillStyle = '#ffffff'; g.fillRect(Math.round(r * 0.45), Math.round(r * 0.75), 2, 2); }
    return c;
  }
  const cache = {};
  const memo = (key, make) => cache[key] || (cache[key] = make());
  const bubbleImg = (mode, k, r) => memo(`b${mode}${mode === 'num' ? 0 : k}-${r}`, () => mode === 'num' ? soap(r) : sphere(r, COLORS[k]));
  function ballImg(mode, k) {
    return memo(`ball${mode}${k}`, () => {
      const c = sphere(BR, IVORY, '#2a1a1a', false), g = c.getContext('2d');
      if (mode === 'num') {
        for (const [i, j] of DOTS[k]) {
          const x = BR + i * 6, y = BR + j * 6;
          g.fillStyle = '#20142e'; g.fillRect(x - 2, y - 1, 4, 2); g.fillRect(x - 1, y - 2, 2, 4);
          g.fillStyle = '#5a4a70'; g.fillRect(x - 1, y - 1, 1, 1);
        }
      } else {
        const ramp = COLORS[k];
        Pixel.sprite(g, BRUSH, BR, BR, { x: OUT, c: ramp[3], C: ramp[2], s: '#d0d8e0', S: '#808898', t: '#c08040', b: '#804020' });
      }
      return c;
    });
  }
  function cloud(w) { // puffy cloud from overlapping discs, lit from above
    const h = Math.round(w * 0.45), c = canvas(w, h), g = c.getContext('2d');
    const puffs = [[0.25, 0.62, 0.22], [0.45, 0.42, 0.28], [0.68, 0.55, 0.24], [0.85, 0.7, 0.15], [0.5, 0.72, 0.25]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let best = -1;
      for (const [px_, py, pr] of puffs) { const d = Math.hypot(x / w - px_, (y / h - py) * 0.45) / pr; if (d < 1) best = Math.max(best, 1 - d - (y / h - py) * 0.6); }
      if (best < 0) continue;
      g.fillStyle = y > h * 0.78 ? '#7a6ab0' : best > 0.55 ? '#ffffff' : best > 0.25 ? '#e8e0ff' : '#b8a8e8';
      g.fillRect(x, y, 1, 1);
    }
    return c;
  }
  const CLOUDS = [cloud(46), cloud(34), cloud(56)];

  // ---- layout ----------------------------------------------------------------------------------------------
  let W = 0, H = 0, GROUND, HORIZON, MX, MTOP, PIVOT, LX, KX, WX, WY, TOP, BOTTOM, g, bg;
  const WR = 24, LEVER_LEN = 28;
  function layout(px) {
    const oldW = W, oldTop = TOP, oldBottom = BOTTOM;
    g = px.g; W = px.w; H = px.h;
    GROUND = H - 16; HORIZON = GROUND - 44;
    WX = Math.max(WR + 4, Math.round(W * 0.15)); WY = GROUND - 30;
    MX = Math.round(W * 0.46); MTOP = GROUND - 34; PIVOT = [MX, MTOP - 3];
    KX = W - 20; LX = KX - 34;
    TOP = 34; BOTTOM = Math.max(GROUND - 110, TOP + 150);
    bg = paintBackground();
    if (s && oldW) for (const b of s.bubbles) { // keep bubbles in place proportionally on resize
      b.x = Math.round(b.x * W / oldW); b.y = Math.round(TOP + (b.y - oldTop) * (BOTTOM - TOP) / (oldBottom - oldTop));
    }
  }
  // Static backdrop, painted once per size: dusk sky gradient, stars, moon, two hill layers, grass.
  function paintBackground() {
    const c = canvas(W, H), b = c.getContext('2d');
    const SKY = ['#0b0630', '#160c48', '#24145e', '#3a1e78', '#58288a', '#80348e', '#b04a8c', '#e0708a'];
    for (let y = 0; y < HORIZON; y++) {
      const t = y / HORIZON * (SKY.length - 1), i = Math.floor(t), f = t - i;
      for (let x = 0; x < W; x++) { b.fillStyle = SKY[Math.min(SKY.length - 1, f + Pixel.dither(x, y) > 0.5 ? i + 1 : i)]; b.fillRect(x, y, 1, 1); }
    }
    const rand = Logic.rng(3);
    for (let i = 0; i < 70; i++) {
      const x = rand() * W | 0, y = rand() * HORIZON * 0.55 | 0;
      b.fillStyle = rand() < 0.3 ? '#ffffff' : '#a898e0'; b.fillRect(x, y, 1, 1);
    }
    const moon = sphere(13, ['#a08860', '#c8b080', '#ecdcb0', '#fff4d8', '#ffffff'], '#3a2858', false);
    b.drawImage(moon, Math.round(W * 0.62), 50);
    const hill = (base, amp, f1, f2, top, fill) => {
      for (let x = 0; x < W; x++) {
        const y = Math.round(base - amp * (0.6 * Math.sin(x * f1 + 1) + 0.4 * Math.sin(x * f2 + 2)));
        b.fillStyle = top; b.fillRect(x, y, 1, 2); b.fillStyle = fill; b.fillRect(x, y + 2, 1, GROUND - y);
      }
    };
    hill(HORIZON - 6, 12, 0.045, 0.11, '#6a4a9a', '#3a2a6a');
    hill(HORIZON + 14, 6, 0.07, 0.023, '#2a7a6a', '#163c48');
    b.fillStyle = '#90e070'; b.fillRect(0, GROUND, W, 1);
    b.fillStyle = '#58c048'; b.fillRect(0, GROUND + 1, W, 2);
    for (let y = GROUND + 3; y < H; y++) for (let x = 0; x < W; x++) {
      b.fillStyle = ((x >> 3) + (y >> 2)) % 2 ? '#7a4a28' : '#6a3c20'; b.fillRect(x, y, 1, 1);
    }
    for (let x = 3; x < W; x += 7) { b.fillStyle = '#90e070'; b.fillRect(x, GROUND - 1, 1, 1); b.fillRect(x + 2, GROUND - 2, 1, 2); }
    return c;
  }

  // ---- state -----------------------------------------------------------------------------------------------
  const KEY = 'salvador-bubbles.level';
  const qs = new URLSearchParams(location.search);
  let level = +qs.get('level') || +localStorage.getItem(KEY) || 1;
  let s = null, ball = 0, flying = null, angle = 0, lastTick = 0;
  let lastAct = 0, leverAt = -1e9, leverPull = 0, happyUntil = 0, partyUntil = 0, reloadAt = 0, trail = [];
  let wheelGrab = null, leverGrab = null;
  let rings = [], floats = [], last = 0, now = 0;
  const cloudX = [10, 90, 150];
  const px = Pixel.screen(cv, 200, layout);

  function start() {
    s = Logic.makeLevel(level, level * 977 + ((Math.random() * 1e6) | 0), W, TOP, BOTTOM);
    s.bubbles.forEach((b, i) => { b.born = now + 250 + i * 110; setTimeout(() => Juice.sfx('pop', { pitch: 0.7 + i * 0.08, volume: 0.35 }), 250 + i * 110); });
    ball = 0; reloadAt = now + 250 + s.bubbles.length * 110; flying = null; lastAct = now;
  }
  function reload() {
    ball = Logic.pickBall(s.bubbles);
    reloadAt = 0; lastAct = now;
    if (ball) Juice.sfx('tap', { pitch: 0.6, volume: 0.6 });
  }
  const canFire = () => !flying && ball && now > reloadAt && now > partyUntil;
  function fire() {
    flying = Logic.launch(PIVOT, angle, ball); trail = [];
    ball = 0; leverAt = now; lastAct = now;
    Juice.sfx('whoosh', { volume: 0.7 }); Juice.sfx('hit', { volume: 0.35 }); Juice.haptic('medium');
  }

  function pop(i) {
    const b = s.bubbles.splice(i, 1)[0];
    const cols = s.mode === 'color' ? [COLORS[b.k][2], COLORS[b.k][3], '#ffffff'] : ['#70c0ff', '#ff90cc', '#ffe050', '#ffffff'];
    fx.burst(b.x, b.y, cols, 34, 130, 60);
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
    const all = COLORS.slice(1).map(r => r[3]);
    for (let i = 0; i < 8; i++) setTimeout(() => { fx.burst(20 + Math.random() * (W - 40), 40 + Math.random() * (BOTTOM - 40), all, 40, 150, 70); Juice.sfx('pop', { pitch: 1 + i * 0.1, volume: 0.5 }); }, i * 220);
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
  const blit = (img, x, y) => g.drawImage(img, Math.round(x - (img.width >> 1)), Math.round(y - (img.height >> 1)));
  function outlinedText(str, x, y, size, fill, low) { // dark outline + 2-tone fill, centred on x
    const w = Pixel.textWidth(str, size), l = Math.round(x - w / 2), t = Math.round(y);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) Pixel.text(g, str, l + dx, t + dy, size, OUT);
    Pixel.text(g, str, l, t, size, fill);
    if (low) { g.save(); g.beginPath(); g.rect(l, t + 4 * size, w, 4 * size); g.clip(); Pixel.text(g, str, l, t, size, low); g.restore(); }
  }

  function drawSky(dt) {
    g.drawImage(bg, 0, 0);
    CLOUDS.forEach((c, i) => {
      cloudX[i] += (3 + i * 2) * dt;
      if (cloudX[i] > W + 10) cloudX[i] = -c.width - 10;
      g.drawImage(c, Math.round(cloudX[i]), 30 + i * 46);
    });
    for (let i = 0; i < 8; i++) { // a few twinkling stars on top
      const x = (i * 47 + 13) % W, y = (i * 29 + 9) % 90;
      if ((i + (now / 400 | 0)) % 4 === 0) { rect(x - 1, y, 3, 1, '#ffffff'); rect(x, y - 1, 1, 3, '#ffffff'); }
    }
  }

  function drawBubbles() {
    const hint = !flying && ball && now - lastAct > 4000;
    s.bubbles.forEach(b => {
      const age = now - b.born;
      if (age < 0) return;
      let r = age < 300 ? Math.max(1, Math.round(R * Juice.ease.outBack(age / 300))) : R;
      if (b.wob && now - b.wob < 450) r += Math.round(Math.sin((now - b.wob) / 40) * 2.5 * (1 - (now - b.wob) / 450));
      let y = b.y + Math.round(Math.sin(now / 650 + b.phase) * 2);
      if (hint && b.k === ball) y -= Math.round(Math.abs(Math.sin(now / 160)) * 7);
      blit(bubbleImg(s.mode, b.k, r), b.x, y);
      if (s.mode === 'num' && r >= R - 2) outlinedText(String(b.k), b.x, y - 10, 3, '#ffffff', '#a8dcff');
      if (hint && b.k === ball && (now / 250 | 0) % 2) { circle(b.x, y, R + 3, '#ffffff'); circle(b.x, y, R + 4, '#ffe050'); }
    });
  }

  function drawAim() { // dotted guide straight out of the barrel (bounces off the walls), only when a ball is loaded
    if (!ball || flying || now < partyUntil) return;
    let x = PIVOT[0], y = PIVOT[1], vx = Math.sin(angle), vy = -Math.cos(angle);
    for (let d = 0; d < 150; d += 2) {
      x += vx * 2; y += vy * 2;
      if (x < 2 || x > W - 2) vx = -vx;
      if (d > 26 && ((d / 6 | 0) + (now / 100 | 0)) % 2 === 0) rect(x - 1, y - 1, 2, 2, d < 110 ? '#ffffff' : '#a898e0');
    }
  }

  function drawMachine() {
    const kick = Math.max(0, 1 - (now - leverAt) / 200) * 5, len = 22 - kick;
    const dx = Math.sin(angle), dy = -Math.cos(angle), ex = PIVOT[0] + dx * len, ey = PIVOT[1] + dy * len;
    const perp = [-dy, dx];
    // barrel
    thick(PIVOT[0], PIVOT[1], ex, ey, 12, OUT);
    thick(PIVOT[0], PIVOT[1], ex, ey, 10, METAL[2]);
    thick(PIVOT[0] - perp[0] * 3, PIVOT[1] - perp[1] * 3, ex - perp[0] * 3, ey - perp[1] * 3, 2, METAL[4]);
    thick(PIVOT[0] + perp[0] * 3, PIVOT[1] + perp[1] * 3, ex + perp[0] * 3, ey + perp[1] * 3, 2, METAL[1]);
    const band = (f, w, c) => { const cx = PIVOT[0] + dx * len * f, cy = PIVOT[1] + dy * len * f; thick(cx - perp[0] * 5, cy - perp[1] * 5, cx + perp[0] * 5, cy + perp[1] * 5, w, c); };
    band(0.5, 2, RED[2]);
    band(1, 4, OUT); band(1, 2, METAL[3]); // muzzle lip
    // glass dome on top
    blit(memo('dome', () => sphere(12, METAL)), MX, MTOP);
    // body
    const l = MX - 22, w = 45, h = GROUND - MTOP;
    rect(l - 1, MTOP - 1, w + 2, h + 1, OUT);
    for (let y = 0; y < h; y++) { const t = y / h; rect(l, MTOP + y, w, 1, t < 0.08 ? RED[4] : t < 0.45 ? RED[3] : t < 0.85 ? RED[2] : RED[1]); }
    rect(l, MTOP, 1, h, RED[4]); rect(l + w - 1, MTOP, 1, h, RED[1]);
    rect(l, MTOP + 4, w, 3, GOLD[2]); rect(l, MTOP + 4, w, 1, GOLD[4]); rect(l, MTOP + 6, w, 1, GOLD[1]);
    for (const [x, y] of [[3, 10], [w - 5, 10], [3, h - 5], [w - 5, h - 5]]) { rect(l + x, MTOP + y, 2, 2, GOLD[3]); rect(l + x + 1, MTOP + y + 1, 1, 1, GOLD[0]); }
    // window with the loaded ball
    const wy = MTOP + 19;
    blit(memo('win', () => sphere(14, ['#081020', '#0c1830', '#102040', '#183058', '#204070'], OUT, false)), MX, wy);
    if (ball && now > reloadAt) {
      const bob = now - lastAct > 4000 && (now / 300 | 0) % 2;
      blit(ballImg(s.mode, ball), MX, wy - (bob ? 2 : 0));
    }
    g.globalAlpha = 0.45; rect(MX - 8, wy - 9, 3, 1, '#ffffff'); rect(MX - 10, wy - 7, 2, 3, '#ffffff'); g.globalAlpha = 1;
    // feet
    for (const fxp of [l + 3, l + w - 11]) { rect(fxp - 1, GROUND - 1, 10, 4, OUT); rect(fxp, GROUND - 1, 8, 2, METAL[1]); }
  }

  function drawWheel() {
    const rot = angle * 2.4, grab = !!wheelGrab;
    // pedestal
    rect(WX - 4, WY, 9, GROUND - WY, OUT); rect(WX - 3, WY, 7, GROUND - WY, METAL[1]); rect(WX - 2, WY, 2, GROUND - WY, METAL[3]);
    rect(WX - 11, GROUND - 3, 23, 5, OUT); rect(WX - 10, GROUND - 3, 21, 3, METAL[2]); rect(WX - 10, GROUND - 3, 21, 1, METAL[4]);
    // spokes (behind the rim)
    for (let i = 0; i < 3; i++) {
      const a = rot + i * 2.094 - Math.PI / 2, ex = WX + Math.cos(a) * (WR - 3), ey = WY + Math.sin(a) * (WR - 3);
      thick(WX, WY, ex, ey, 5, OUT); thick(WX, WY, ex, ey, 3, METAL[3]);
    }
    // wooden rim with grip notches that turn with the wheel
    for (let y = -WR; y <= WR; y++) for (let x = -WR; x <= WR; x++) {
      const d = Math.hypot(x, y);
      if (d > WR + 0.5 || d < WR - 6.5) continue;
      const a = Math.atan2(y, x);
      let c;
      if (d > WR - 0.5 || d < WR - 5.5) c = OUT;
      else {
        const light = -Math.cos(a + 2.36) * 0.5 + (WR - 3 - d) * -0.12 + 0.5;
        c = WOOD[Math.max(0, Math.min(4, Math.round(1 + light * 3)))];
        if (Math.abs(((a - rot) * 6 / Math.PI % 1 + 1) % 1 - 0.5) > 0.44) c = WOOD[0];
      }
      g.fillStyle = c; g.fillRect(WX + x, WY + y, 1, 1);
    }
    // red grip on top shows the turn
    const ga = rot - Math.PI / 2;
    blit(memo('grip', () => sphere(4, RED)), WX + Math.cos(ga) * (WR - 3), WY + Math.sin(ga) * (WR - 3));
    blit(memo('hub', () => sphere(7, GOLD)), WX, WY);
    if (grab || (now - lastAct > 4000 && ball && (now / 300 | 0) % 2)) circle(WX, WY, WR + 2, '#ffffff');
  }

  function drawKidAndLever() {
    // lever: base box + stick; pull 0 = up, 1 = down toward Salvador
    if (!leverGrab) { const lt = (now - leverAt) / 380; leverPull = lt < 1 ? Math.max(leverPull * 0.8, Math.sin(Math.PI * lt)) : leverPull * 0.8; }
    const la = -0.3 + 1.2 * leverPull, bx = LX, by = GROUND - 6;
    const hx = bx + Math.sin(la) * LEVER_LEN, hy = by - Math.cos(la) * LEVER_LEN;
    thick(bx, by, hx, hy, 5, OUT); thick(bx, by, hx, hy, 3, METAL[2]); thick(bx - 1, by, hx - 1, hy, 1, METAL[4]);
    rect(bx - 9, GROUND - 9, 19, 10, OUT); rect(bx - 8, GROUND - 8, 17, 8, METAL[1]); rect(bx - 8, GROUND - 8, 17, 2, METAL[3]);
    rect(bx - 6, GROUND - 4, 2, 2, GOLD[2]); rect(bx + 5, GROUND - 4, 2, 2, GOLD[2]);
    const blink = canFire() && now - lastAct > 4000 && (now / 300 | 0) % 2;
    blit(memo('knob', () => sphere(6, RED)), hx, hy);
    if (blink || leverGrab) circle(hx, hy, 9, '#ffffff');
    // Salvador
    const happy = now < happyUntil, party = now < partyUntil;
    const jump = happy ? Math.round(Math.abs(Math.sin(now / (party ? 110 : 90))) * (party ? 9 : 5)) : (now / 600 | 0) % 2;
    const sx = KX - 10, sy = GROUND - KID.length - jump;
    rect(sx + 3, GROUND, 14, 2, '#3a2010'); // shadow
    const arm = (x0, y0, x1, y1) => { // outline, skin, sleeve, hand
      thick(x0, y0, x1, y1, 5, OUT); thick(x0, y0, x1, y1, 3, SKIN);
      thick(x0, y0, x0 + (x1 - x0) * 0.35, y0 + (y1 - y0) * 0.35, 4, SHIRT);
      rect(Math.round(x1) - 3, Math.round(y1) - 3, 6, 6, OUT); rect(Math.round(x1) - 2, Math.round(y1) - 2, 4, 4, SKIN);
    };
    const shL = [sx + 3, sy + 19], shR = [sx + 16, sy + 19];
    if (happy) { const wave = Math.round(Math.sin(now / 90) * 2); arm(...shL, sx - 4, sy + 5 + wave); arm(...shR, sx + 23, sy + 5 - wave); }
    else arm(...shR, sx + 19, sy + 27);
    Pixel.sprite(g, happy ? KID_HAPPY : KID, KX, sy + (KID.length >> 1), KID_MAP);
    Pixel.sprite(g, DINO, sx + 11, sy + 22, DINO_MAP);
    if (!happy) arm(...shL, hx, hy);
  }

  function drawFlying(dt) {
    if (!flying) return;
    const res = Logic.step(flying, s.bubbles, dt, W);
    trail.push([flying.x, flying.y]); if (trail.length > 6) trail.shift();
    trail.forEach(([x, y], i) => rect(x - 1, y - 1, 1 + (i >> 1), 1 + (i >> 1), i % 2 ? '#ffffff' : '#c8d0ff'));
    for (const i of res.through) { s.bubbles[i].wob = now; Juice.sfx('tap', { pitch: 0.45, volume: 0.5 }); }
    if (res.popped >= 0) { flying = null; pop(res.popped); return; }
    if (res.gone) { flying = null; reloadAt = now + 200; return; }
    blit(ballImg(s.mode, flying.k), flying.x, flying.y);
  }

  function drawFx() {
    rings = rings.filter(rg => { const t = (now - rg.t) / 350; if (t >= 1) return false; circle(rg.x, rg.y, R + t * 14, t < 0.5 ? '#ffffff' : '#a8dcff'); circle(rg.x, rg.y, R + t * 10, '#ff90cc'); return true; });
    floats = floats.filter(f => {
      const t = (now - f.t) / 900; if (t >= 1) return false;
      const y = Math.round(f.y - 10 - t * 26);
      if (f.mode === 'num') outlinedText(String(f.k), f.x, y, 3, (now / 80 | 0) % 2 ? '#ffe050' : '#ffffff');
      else outlinedText(Pixel.ICON.star, f.x, y, 3, COLORS[f.k][3], COLORS[f.k][2]);
      return true;
    });
    fx.draw(g);
    outlinedText(Pixel.ICON.star + level, 24, 10, 2, '#ffe050', '#f0a000');
    if (now < partyUntil) {
      for (let i = 0; i < 3; i++) {
        const bx = Math.round(W / 2 + (i - 1) * 40), by = Math.round((TOP + BOTTOM) / 2 - 14 - Math.abs(Math.sin(now / 160 + i)) * 16);
        outlinedText(Pixel.ICON.star, bx, by, 4, ['#ffe050', '#ff90cc', '#70c0ff'][i], ['#f0a000', '#f050a8', '#3088f0'][i]);
      }
    }
  }

  function frame(t) {
    now = t;
    const dt = Math.min(0.033, (t - (last || t)) / 1000); last = t;
    if (!s) start();
    if (reloadAt && now >= reloadAt && !ball && !flying && s.bubbles.length && now > partyUntil) reload();
    fx.step(dt);
    drawSky(dt); drawBubbles(); drawAim(); drawWheel(); drawMachine(); drawKidAndLever(); drawFlying(dt); drawFx();
    requestAnimationFrame(frame);
  }

  // ---- input: wheel (drag sideways to steer) and lever (pull down, or tap, to fire). Multi-touch friendly. --
  const world = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
  cv.addEventListener('pointerdown', e => {
    const p = world(e);
    if (p.y < GROUND - 80) return; // the sky does nothing: aim with the wheel
    lastAct = now;
    if (p.x < MX - 23 && !wheelGrab) {
      cv.setPointerCapture(e.pointerId);
      wheelGrab = { id: e.pointerId, x0: p.x, a0: angle };
      Juice.sfx('tap', { pitch: 1.4, volume: 0.4 });
    } else if (p.x > MX + 23 && !leverGrab) {
      cv.setPointerCapture(e.pointerId);
      leverGrab = { id: e.pointerId, x0: p.x, y0: p.y, fired: false, moved: false };
    }
  });
  cv.addEventListener('pointermove', e => {
    const p = world(e);
    if (wheelGrab && e.pointerId === wheelGrab.id) {
      angle = Logic.clampAngle(wheelGrab.a0 + (p.x - wheelGrab.x0) * 0.028);
      if (Math.abs(angle - lastTick) > 0.12) { lastTick = angle; Juice.sfx('key', { volume: 2 }); Juice.haptic('light'); }
      lastAct = now;
    }
    if (leverGrab && e.pointerId === leverGrab.id) {
      const dy = p.y - leverGrab.y0;
      if (Math.abs(dy) > 3 || Math.abs(p.x - leverGrab.x0) > 3) leverGrab.moved = true;
      leverPull = Math.max(0, Math.min(1, dy / 22));
      if (leverPull >= 1 && !leverGrab.fired && canFire()) { leverGrab.fired = true; fire(); }
    }
  });
  function release(e) {
    if (wheelGrab && e.pointerId === wheelGrab.id) wheelGrab = null;
    if (leverGrab && e.pointerId === leverGrab.id) {
      const tap = !leverGrab.moved && !leverGrab.fired;
      leverGrab = null;
      if (tap && canFire()) fire(); // a plain tap pulls the lever all the way
      else leverAt = Math.min(leverAt, now - 380); // spring back from wherever it was
    }
  }
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  window.__sb = () => ({ bubbles: s.bubbles, ball, angle, pivot: PIVOT, P: px.P, W, flying: !!flying, wheel: [WX, WY], lever: [LX, GROUND - 20] }); // smoke/poster tools only
  requestAnimationFrame(frame);
})();
