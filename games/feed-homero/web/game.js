// Feed Homero: drag (or tap) the food Homero the Siamese cat is thinking of into his mouth.
// Rules live in logic.js; look and feel in here: 16-bit console style (200-px-wide canvas, smooth hue-shifted
// shading in 15-bit colour, soft coloured outlines, layered daytime scene). No words on screen, no fail state.
// (was: pixel kit + juice kit). No words on screen, no fail state.
(() => {
  const { C, RAMPS } = Pixel;
  const cv = document.getElementById('cv');
  const FED_KEY = 'feed-homero.fed'; // unique per game: every cartridge shares one origin
  // ?fed=N jumps to a stage (smoke tests, poster capture).
  let fed = Logic.resumeFed(+new URLSearchParams(location.search).get('fed') || +localStorage.getItem(FED_KEY) || 0);

  const mute = document.getElementById('mute');
  const syncMute = () => { mute.textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  mute.onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };

  // ---------- layout (pixel units) ----------
  let L = {}, body = null;
  const px = Pixel.screen(cv, 200, p => {
    const { w, h } = p;
    const R = Math.round(Math.min(w * 0.3, h * 0.16));
    L = { s: w / 138, w, h, R, mx: w >> 1, my: Math.round(h * 0.53), ground: Math.round(h * 0.76),
      foodY: Math.round(h * 0.87), bx: Math.round(w * 0.6), by: Math.round(h * 0.17),
      br: Math.round(Math.min(w * 0.2, h * 0.09)) };
    L.mouthY = L.my + Math.round(R * 0.38);
    body = null; // rebuild the cat sprite at the new size
  });
  const g = px.g;

  // ---------- pixel drawing helpers ----------
  // 16-bit shading: 8 tones per colour, shadows hue-shift toward violet, highlights toward warm yellow,
  // quantised to 15-bit colour (5 bits per channel) like the console's palette.
  function tones(hex) {
    const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g2 = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g2, b), mn = Math.min(r, g2, b), l = (mx + mn) / 2, d = mx - mn;
    const sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    let hue = !d ? 0 : mx === r ? ((g2 - b) / d) % 6 : mx === g2 ? (b - r) / d + 2 : (r - g2) / d + 4;
    hue = (hue * 60 + 360) % 360;
    const toward = (h, t, k) => { const dd = ((t - h + 540) % 360) - 180; return (h + dd * k + 360) % 360; };
    const out = [];
    for (let i = 0; i < 8; i++) {
      const t = i / 7, k = t < 0.6 ? (0.6 - t) / 0.6 : (t - 0.6) / 0.4;
      const L2 = t < 0.6 ? 0.13 + (l - 0.13) * (t / 0.6) : l + (0.94 - l) * ((t - 0.6) / 0.4);
      const H = t < 0.6 ? toward(hue, 255, k * 0.25) : toward(hue, 55, k * 0.3);
      const S2 = Math.min(1, sat * (t < 0.6 ? 1 + k * 0.15 : 1 - k * 0.35));
      const c = (1 - Math.abs(2 * L2 - 1)) * S2, X = c * (1 - Math.abs(((H / 60) % 2) - 1)), m = L2 - c / 2;
      const [a, bb, cc] = H < 60 ? [c, X, 0] : H < 120 ? [X, c, 0] : H < 180 ? [0, c, X] : H < 240 ? [0, X, c] : H < 300 ? [X, 0, c] : [c, 0, X];
      const q = v => Math.round(Math.max(0, Math.min(1, v + m)) * 31) * 255 / 31 | 0;
      out.push('#' + [a, bb, cc].map(v => q(v).toString(16).padStart(2, '0')).join(''));
    }
    return out;
  }
  const tone = (ramp, v) => ramp[Math.max(1, Math.min(7, Math.round(v * 7)))];
  const mix = (a, b, k) => { // blend two #rrggbb colours, 15-bit quantised
    const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    return '#' + [16, 8, 0].map(sh => { const v = ((A >> sh) & 255) * (1 - k) + ((B >> sh) & 255) * k; return (Math.round(v / 255 * 31) * 255 / 31 | 0).toString(16).padStart(2, '0'); }).join('');
  };
  const RAMP = { red: tones('#e83828'), yellow: tones('#f8c818'), blue: tones('#3080f0'), green: tones('#38c040'),
    orange: tones('#f07010'), purple: tones('#9050e0'), cookie: tones('#d89850'), gray: tones('#8890a0') };

  function ellipse(cx, cy, rx, ry, color) {
    g.fillStyle = color;
    rx = Math.max(0.5, rx); ry = Math.max(0.5, ry);
    for (let y = -Math.floor(ry); y <= Math.floor(ry); y++) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
      g.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2 + 1, 1);
    }
  }

  const STAR = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.46 : 1.04;
    STAR.push([Math.cos(a) * r, Math.sin(a) * r + 0.08]);
  }
  const TRI = [[0, -0.95], [1.02, 0.85], [-1.02, 0.85]];
  function inPoly(p, x, y) {
    let inside = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i], [xj, yj] = p[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  // Is the normalised point (x, y in -1..1) inside the shape?
  function inside(shape, x, y) {
    switch (shape) {
      case 'circle': return x * x + y * y <= 0.92;
      case 'square': return x ** 4 + y ** 4 <= 0.62;
      case 'triangle': return inPoly(TRI, x, y);
      case 'star': return inPoly(STAR, x, y);
      case 'heart': { const X = x * 1.2, Y = -y * 1.2 + 0.3, q = X * X + Y * Y - 1; return q * q * q - X * X * Y * Y * Y <= 0; }
    }
    return false;
  }

  // Food (or picture) sprite, cached: dithered shading, dark outline, shine, chips on cookies.
  const spriteCache = new Map();
  function foodSprite(shape, color, r) {
    const key = shape + color + r;
    if (spriteCache.has(key)) return spriteCache.get(key);
    const n = 2 * r + 1, c = document.createElement('canvas');
    c.width = c.height = n;
    const s = c.getContext('2d'), ramp = RAMP[color];
    const at = (x, y) => x >= 0 && y >= 0 && x < n && y < n && inside(shape, (x - r) / r, (y - r) / r);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (!at(x, y)) continue;
      const nx = (x - r) / r, ny = (y - r) / r;
      let col;
      if (!at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1)) col = ramp[0];
      else {
        // smooth jelly shading + a bevel: lit rim on the top-left edges, shaded rim on the bottom-right
        let v = 0.92 - 0.42 * Math.hypot(nx + 0.38, ny + 0.42); // radial light from the top-left
        const tl = !at(x - 2, y) || !at(x, y - 2), br = !at(x + 2, y) || !at(x, y + 2);
        if (tl) v += 0.22; else if (br) v -= 0.2;
        if (!tl && !br && (!at(x + 3, y + 1) || !at(x + 1, y + 3))) v += 0.08; // reflected light
        col = tone(ramp, v);
        if (color === 'cookie' && (((x * 73 + 17) ^ (y * 151 + 5)) % 31 === 0) && at(x + 2, y + 2)) {
          s.fillStyle = '#583018'; s.fillRect(x, y, 2, 2); s.fillStyle = '#80482c'; s.fillRect(x, y, 1, 1); continue;
        }
      }
      s.fillStyle = col; s.fillRect(x, y, 1, 1);
    }
    // soft specular highlight
    const hx = Math.round(r * 0.58), hy = Math.round(r * 0.5), hs = Math.max(2, Math.round(r * 0.16));
    for (let y = -hs; y <= hs; y++) for (let x = -hs; x <= hs; x++) {
      const d = Math.hypot(x, y * 1.3) / hs;
      if (d <= 1 && at(hx + x, hy + y) && at(hx + x - 1, hy + y) && at(hx + x, hy + y - 1)) {
        s.fillStyle = d < 0.5 ? '#ffffff' : ramp[7]; s.fillRect(hx + x, hy + y, 1, 1);
      }
    }
    spriteCache.set(key, c);
    return c;
  }
  function drawSprite(img, x, y, scale = 1) {
    const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
    g.drawImage(img, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
  }

  // ---------- Homero: a round seal-point Siamese cat (cream fur, dark mask, ears, paws and tail; blue eyes) ----------
  const FUR = tones('#e8d0a8'), MASK = tones('#6a4430');
  function buildBody(R) {
    const pad = Math.round(R * 0.6), n = 2 * (R + pad) + 1, c = document.createElement('canvas');
    c.width = c.height = n;
    const s = c.getContext('2d'), o = R + pad;
    const ear = side => [[side * 0.95, -0.35], [side * 0.78, -1.45], [side * 0.22, -0.88]];
    const inEar = (side, x, y) => inPoly(ear(side), x, y);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const nx = (x - o) / R, ny = (y - o) / R, d = Math.hypot(nx * 0.94, ny * 1.04);
      const ears = inEar(-1, nx, ny) || inEar(1, nx, ny);
      if (d > 1 && !ears) continue;
      // light from the top-left, dithered
      let v = 0.98 - 0.38 * Math.hypot(nx + 0.35, ny + 0.45);
      if (d > 0.9 && !ears) v -= (d - 0.9) * 1.2; // round falloff
      if (d > 0.82 && nx < -0.2 && ny < 0.3) v += 0.12; // rim light
      if ((x * 7 + y * 3) % 23 === 0 || (x * 3 + y * 13) % 29 === 0) v -= 0.07; // soft fur strands
      // Siamese points: dark ears and a mask over the eyes, nose and mouth, fading out at the edge
      const mask = ((nx * nx) / 0.5 + ((ny - 0.18) ** 2) / 0.42);
      const k = ears ? 1 : Math.max(0, Math.min(1, (0.95 - mask) / 0.4)); // smooth blend into the mask
      if (ears) { // pink inside each ear, shaded
        const side = nx < 0 ? -1 : 1, inner = [[side * 0.85, -0.45], [side * 0.76, -1.22], [side * 0.36, -0.86]];
        if (inPoly(inner, nx, ny)) { s.fillStyle = tone(PINK, 0.75 - ny * 0.25); s.fillRect(x, y, 1, 1); continue; }
      }
      const vi = Math.max(1, Math.min(7, Math.round(v * 7)));
      s.fillStyle = k >= 1 ? MASK[vi] : k <= 0 ? FUR[vi] : mix(FUR[vi], MASK[Math.max(1, vi - 1)], k);
      s.fillRect(x, y, 1, 1);
    }
    // soft coloured outline (darkest mask tone) around the whole silhouette
    const img = s.getImageData(0, 0, n, n).data, filled = (x, y) => x >= 0 && y >= 0 && x < n && y < n && img[(y * n + x) * 4 + 3] > 0;
    s.fillStyle = MASK[0];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (filled(x, y) && (!filled(x - 1, y) || !filled(x + 1, y) || !filled(x, y - 1) || !filled(x, y + 1))) s.fillRect(x, y, 1, 1);
    }
    return { c, o };
  }

  const PINK = tones('#f080a8'), IRIS = tones('#3890f8');
  const mon = { bob: 0, sx: 1, sy: 1, sway: 0, mouth: 0.25, mouthTo: 0.25, face: 'normal', blink: 0, nextBlink: 2,
    look: [0, 0], dance: 0, bleh: 0, chew: 0 };

  function drawTail(cx, cy, now) {
    const { R } = L, swish = Math.sin(now / (mon.dance > 0 ? 120 : 600)) * 0.5;
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, a = -0.2 - t * 2.2 + swish * t;
      const x = cx + R * 0.7 + Math.cos(a) * R * 0.55 * t * 1.6, y = cy + R * 0.85 - Math.sin(-a) * R * 0.9 * t;
      ellipse(x, y, R * 0.13, R * 0.13, MASK[0]);
      ellipse(x - 0.5, y - 0.5, R * 0.1, R * 0.1, t > 0.55 ? MASK[3] : FUR[4]);
    }
  }

  function drawMonster(now) {
    const { R, mx, my } = L;
    if (!body) body = buildBody(R);
    const cx = mx + mon.sway, cy = my + mon.bob;
    ellipse(mx, my + R + 3 * L.s, R * 0.95, 3 * L.s, '#2c6020'); // shadow on the grass
    drawTail(cx, cy, now);
    // squash/stretch anchored at the bottom
    const bw = body.c.width * mon.sx, bh = body.c.height * mon.sy;
    g.drawImage(body.c, Math.round(cx - bw / 2), Math.round(cy + body.c.height - body.o - bh), Math.round(bw), Math.round(bh));
    // dark front paws; they wave while dancing
    for (const side of [-1, 1]) {
      const up = mon.dance > 0 ? Math.round((Math.sin(now / 90 + side) * 4 - 4) * L.s) : 0;
      ellipse(cx + side * R * 0.42, my + R - 1 + up, R * 0.23, R * 0.14, MASK[0]);
      ellipse(cx + side * R * 0.42, my + R - 2 + up, R * 0.2, R * 0.11, MASK[3]);
      ellipse(cx + side * R * 0.42 - 1, my + R - 4 + up, R * 0.1, R * 0.04, MASK[5]);
    }
    // whiskers
    for (const side of [-1, 1]) for (const k of [-1, 0, 1]) {
      for (let i = 0; i < R * 0.55; i++) {
        g.fillStyle = i > R * 0.4 ? FUR[5] : '#ffffff';
        g.fillRect(Math.round(cx + side * (R * 0.5 + i)), Math.round(L.mouthY + mon.bob - R * 0.12 + k * 3 * L.s + (i * k) / 6), 1, 1);
      }
    }
    // big blue Siamese eyes
    const ey = cy - R * 0.22, er = Math.round(R * 0.22);
    for (const side of [-1, 1]) {
      const ex = cx + side * R * 0.38;
      if (mon.face === 'happy') { arc(ex, ey + 2 * L.s, er * 0.8, MASK[0], true); continue; }
      if (mon.face === 'bleh') { cross(ex, ey, er * 0.7, side); continue; }
      ellipse(ex, ey, er + 1, er + 1, MASK[0]);
      ellipse(ex, ey, er, er, '#f0f8ff');
      ellipse(ex, ey + er * 0.25, er * 0.9, er * 0.7, '#d0e0f0'); // shaded lower white
      if (mon.blink > 0) { ellipse(ex, ey, er + 1, er + 1, MASK[2]); g.fillStyle = MASK[0]; g.fillRect(Math.round(ex - er), Math.round(ey), er * 2 + 1, 1); continue; }
      const [lx, ly] = mon.look, m = Math.hypot(lx - ex, ly - ey) || 1, ir = Math.max(3, Math.round(er * 0.75));
      const pxx = ex + ((lx - ex) / m) * (er - ir) * 0.8, pyy = ey + ((ly - ey) / m) * (er - ir) * 0.8;
      ellipse(pxx, pyy, ir, ir, IRIS[1]);
      ellipse(pxx, pyy + 1, ir - 1, ir - 1, IRIS[4]);
      ellipse(pxx, pyy + ir * 0.35, ir * 0.6, ir * 0.4, IRIS[6]);
      ellipse(pxx, pyy, Math.max(1, ir * 0.3), ir * 0.8, '#101828'); // slit pupil
      ellipse(pxx - ir * 0.45, pyy - ir * 0.45, ir * 0.25, ir * 0.25, '#ffffff');
      g.fillStyle = '#ffffff'; g.fillRect(Math.round(pxx + ir * 0.35), Math.round(pyy + ir * 0.3), 1, 1);
    }
    // little pink nose
    const ny = L.mouthY + mon.bob - R * 0.2, nw = Math.max(2, Math.round(R * 0.09));
    for (let i = 0; i <= nw; i++) { g.fillStyle = i ? PINK[4] : PINK[6]; g.fillRect(Math.round(cx - nw + i), Math.round(ny + i), (nw - i) * 2 + 1, 1); }
    drawMouth(cx, L.mouthY + mon.bob, now);
  }

  function arc(cx, cy, r, color, up) { // ^ shaped happy eye
    g.fillStyle = color;
    for (let x = -Math.round(r); x <= Math.round(r); x++) {
      const y = Math.round(Math.sqrt(Math.max(0, r * r - x * x)) * 0.7);
      g.fillRect(Math.round(cx + x), Math.round(cy - (up ? y : -y)), 1, 2);
    }
  }
  function cross(cx, cy, r, side) { // > < squint
    g.fillStyle = C.ink;
    for (let i = -Math.round(r); i <= Math.round(r); i++) {
      const x = Math.round(cx + side * (Math.abs(i) - r * 0.5));
      g.fillRect(x, Math.round(cy + i), 2, 1);
    }
  }

  function drawMouth(cx, cy, now) {
    const { R } = L, w = R * 0.42;
    if (mon.face === 'bleh') { // wavy frown + tongue out
      g.fillStyle = '#580000';
      for (let x = -Math.round(w); x <= Math.round(w); x++) g.fillRect(Math.round(cx + x), Math.round(cy + Math.sin(x * 0.8 + now / 60) * 1.2), 1, 2);
      ellipse(cx + Math.sin(now / 70) * 2, cy + 5 * L.s, R * 0.14, R * 0.16, PINK[4]);
      g.fillStyle = '#a8006c'; g.fillRect(Math.round(cx + Math.sin(now / 70) * 2), Math.round(cy + 2), 1, Math.round(R * 0.2));
      return;
    }
    const open = mon.mouth;
    if (open < 0.12) { // cat mouth: a little "w"
      arc(cx - w * 0.3, cy - 3, w * 0.3, MASK[0], false); arc(cx + w * 0.3, cy - 3, w * 0.3, MASK[0], false); return;
    }
    const ry = Math.max(2, R * 0.34 * open);
    ellipse(cx, cy, w + 1, ry + 1, MASK[0]);
    ellipse(cx, cy, w, ry, '#580000');
    ellipse(cx, cy + ry * 0.55, w * 0.62, ry * 0.42, PINK[3]);
    ellipse(cx, cy + ry * 0.5, w * 0.45, ry * 0.25, PINK[5]);
    g.fillStyle = '#ffffff'; // two little cat fangs
    const tw = Math.max(2, Math.round(R * 0.08)), th = Math.max(2, Math.round(ry * 0.35));
    g.fillRect(Math.round(cx - w * 0.5), Math.round(cy - ry + 1), tw, th);
    g.fillRect(Math.round(cx + w * 0.5 - tw), Math.round(cy - ry + 1), tw, th);
  }

  // ---------- thought bubble (trail rises from the top of his head) ----------
  function drawBubble(now) {
    const { bx, br, mx, my, R } = L, by = L.by + Math.round(Math.sin(now / 500) * 1.5);
    const puffs = [[0, 0, 1], [-0.75, 0.15, 0.62], [0.75, 0.15, 0.62], [-0.4, -0.55, 0.55], [0.4, -0.55, 0.55], [0, 0.55, 0.6]];
    for (const pass of [0, 1, 2]) for (const [ox, oy, k] of puffs) { // outline, shaded body, lit top
      const ex = pass === 0 ? 1 : 0, dy = pass === 2 ? -br * k * 0.12 : 0, sk = pass === 2 ? 0.86 : 1;
      ellipse(bx + ox * br, by + oy * br + dy, br * k * sk + ex, br * k * 0.85 * sk + ex, ['#6878a8', '#c8d8f0', '#ffffff'][pass]);
    }
    // trail of little bubbles down to the monster's head
    const hx = mx + R * 0.1, hy = my - R - 4;
    for (const [k, rr] of [[0.3, 2], [0.6, 3]]) {
      const tx = hx + (bx - hx) * k, ty = hy + (by + br - hy) * (k + 0.06);
      ellipse(tx, ty, rr * L.s + 1, rr * L.s + 1, '#6878a8'); ellipse(tx, ty, rr * L.s, rr * L.s, '#ffffff');
    }
    if (!round) return;
    const pulse = 1 + Math.sin(now / 260) * 0.05;
    const pic = foodSprite(round.want.shape, round.want.color, Math.round(br * 0.7));
    drawSprite(pic, bx, by + 1, pulse);
  }

  // ---------- background: banded gradient sky, drifting clouds, two hill layers, grass, gingham blanket ----------
  const SKY = ['#2858d0', '#3068d8', '#3878e0', '#4888e8', '#5898f0', '#68a8f0', '#80b8f8', '#98c8f8', '#b0d8f8', '#c8e8f8'];
  let skyCache = null, landCache = null, cacheKey = '';
  function layer(draw) { const c = document.createElement('canvas'); c.width = L.w; c.height = L.h; draw(c.getContext('2d')); return c; }
  function buildScene() {
    const { w, h, ground } = L, horizon = Math.round(h * 0.6);
    skyCache = layer(c => { // horizontal colour bands, like a scanline gradient
      for (let y = 0; y < horizon; y++) { c.fillStyle = SKY[Math.min(SKY.length - 1, Math.floor((y / horizon) * SKY.length))]; c.fillRect(0, y, w, 1); }
      c.fillStyle = SKY[SKY.length - 1]; c.fillRect(0, horizon, w, h - horizon);
    });
    landCache = layer(c => {
      const hill = (base, amp, f, ph, cols) => {
        for (let x = 0; x < w; x++) {
          const top = Math.round(base - amp * (0.6 * Math.sin(x * f + ph) + 0.4 * Math.sin(x * f * 2.3 + ph * 1.7)));
          for (let y = top; y < ground; y++) { c.fillStyle = y - top < 2 ? cols[2] : y - top < 5 ? cols[1] : cols[0]; c.fillRect(x, y, 1, 1); }
        }
      };
      hill(h * 0.52, h * 0.04, 0.035, 1.2, ['#5890b8', '#70a8c8', '#90c0d8']); // far, hazy
      hill(h * 0.6, h * 0.035, 0.05, 4.0, ['#2c8838', '#40a040', '#68c050']);  // near
      for (let y = Math.round(h * 0.64); y < ground; y++) { c.fillStyle = y % 6 < 3 ? '#48a838' : '#50b040'; c.fillRect(0, y, w, 1); } // mown grass
      for (let i = 0; i < 40; i++) { // flowers
        const fx2 = (i * 53) % w, fy = Math.round(h * 0.65 + ((i * 37) % 100) / 100 * (ground - h * 0.66));
        c.fillStyle = ['#f8f8f8', '#f8e050', '#f8a0c0'][i % 3]; c.fillRect(fx2, fy, 1, 1);
      }
      // gingham blanket: cream and soft blue, darker where the stripes cross, folded hem at the bottom
      const sq = Math.max(6, Math.round(8 * L.s));
      for (let y = ground; y < h; y++) for (let x = 0; x < w; x++) {
        const a = ((x / sq) | 0) & 1, b2 = (((y - ground) / sq) | 0) & 1;
        c.fillStyle = y < ground + 2 ? '#fff8e8' : a && b2 ? '#90b0e0' : a || b2 ? '#c0d4f0' : '#fff8e8';
        if (y > h * 0.955) c.fillStyle = a ? '#6888c0' : '#d8d0c0';
        c.fillRect(x, y, 1, 1);
      }
      c.fillStyle = '#6878a8'; c.fillRect(0, ground - 1, w, 1);
    });
  }
  const clouds = [[0.15, 0.3, 1], [0.7, 0.42, 0.7], [0.45, 0.05, 0.85], [0.95, 0.24, 0.6]];
  function background(now) {
    const key = L.w + 'x' + L.h;
    if (key !== cacheKey) { cacheKey = key; buildScene(); }
    g.drawImage(skyCache, 0, 0);
    for (const [cx0, cy0, k] of clouds) { // slow parallax drift
      const r = L.h * 0.035 * k, x = ((cx0 * L.w + now / 1000 * 3 * k * L.s) % (L.w + r * 6)) - r * 3, y = cy0 * L.h * 0.6 + r;
      for (const pass of [0, 1]) for (const [ox, oy, kk] of [[0, 0, 1], [-1.3, 0.35, 0.7], [1.3, 0.35, 0.75], [0.6, -0.4, 0.75]])
        ellipse(x + ox * r, y + oy * r - (pass ? r * 0.12 : 0), r * kk * (pass ? 0.9 : 1), r * kk * 0.8 * (pass ? 0.85 : 1), pass ? '#ffffff' : '#c8d8f0');
    }
    g.drawImage(landCache, 0, 0);
  }

  // ---------- progress: five stars, a party when they're full ----------
  let stars5 = 0;
  function drawProgress() {
    for (let i = 0; i < 5; i++) drawSprite(foodSprite('star', i < stars5 ? 'yellow' : 'gray', Math.round(5 * L.s)), Math.round((8 + i * 13) * L.s), Math.round(10 * L.s));
  }

  // ---------- round, foods, input ----------
  let round = null, foods = [], busy = false, idleSince = performance.now();
  const foodR = () => Math.round(Math.min((L.w / foods.length) * 0.42, L.h * 0.055, 17 * L.s));
  const home = f => [Math.round((L.w / foods.length) * (f.slot + 0.5)), L.foodY];

  function newRound() {
    round = Logic.makeRound(fed, Math.random, round && round.want);
    foods = round.foods.map((f, slot) => ({ ...f, slot, x: 0, y: 0, mode: 'home', scale: 0, anim: null, born: performance.now() + slot * 90 }));
    foods.forEach(f => { [f.x, f.y] = home(f); });
    busy = false; idleSince = performance.now();
    mon.face = 'normal'; mon.mouthTo = 0.25;
    setTimeout(() => Juice.sfx('pop', { pitch: 1.3, volume: 0.6 }), 120);
  }

  function animate(f, to, dur, ease, done) { f.anim = { from: [f.x, f.y], to, t: 0, dur, ease, done }; }

  const toPx = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / px.P, (e.clientY - r.top) / px.P]; };
  let drag = null;
  cv.addEventListener('pointerdown', e => {
    if (busy || drag) return;
    const [x, y] = toPx(e);
    if (y < L.ground - foodR() * 2.2) { // pet Homero: he meows and wiggles
      if (Math.hypot(x - L.mx, y - L.my) < L.R) { Juice.sfx('meow', { pitch: 0.9 + Math.random() * 0.4 }); mon.sx = 1.1; mon.sy = 0.9; hearts.push({ x: L.mx, y: L.my - L.R, t: 0 }); }
      return;
    }
    // whole column under a food is its hit area: huge targets for little fingers
    const f = foods.find(o => o.mode === 'home' && Math.abs(o.x - x) <= L.w / foods.length / 2);
    if (!f) return;
    cv.setPointerCapture(e.pointerId);
    drag = { f, id: e.pointerId, x0: x, y0: y, dx: f.x - x, dy: f.y - y, moved: 0 };
    f.mode = 'drag';
    Juice.sfx('pop'); Juice.haptic('light');
    idleSince = performance.now();
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const [x, y] = toPx(e);
    drag.moved = Math.max(drag.moved, Math.hypot(x - drag.x0, y - drag.y0));
    drag.f.x = x + drag.dx * 0.5; drag.f.y = y + drag.dy * 0.5 - 6 * L.s; // lift it above the finger
  });
  const release = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { f, moved } = drag;
    drag = null;
    const nearMouth = Math.hypot(f.x - L.mx, f.y - L.mouthY) < L.R * 1.25;
    const tap = moved * px.P < 14;
    if (tap || nearMouth) offer(f);
    else goHome(f);
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) { const f = drag.f; drag = null; goHome(f); } });

  function goHome(f) {
    f.mode = 'back';
    animate(f, home(f), 420, Juice.ease.outBack, () => { f.mode = 'home'; Juice.sfx('tap', { pitch: 0.7 }); });
  }

  // Bring the food to the mouth, then eat it or spit it back.
  function offer(f) {
    busy = true;
    f.mode = 'fly';
    mon.mouthTo = 1;
    animate(f, [L.mx, L.mouthY], 260, Juice.ease.outQuad, () => (Logic.matches(f, round.want, round.stage) ? eat(f) : bleh(f)));
  }

  function eat(f) {
    f.mode = 'eaten';
    const crumbs = RAMP[f.color];
    Juice.haptic('success');
    let chomps = 0;
    const chomp = () => {
      mon.mouthTo = chomps % 2 ? 0.9 : 0.05;
      if (chomps % 2 === 0) {
        Juice.sfx('hit', { pitch: 1.7 + chomps * 0.1, volume: 0.7 });
        fx.burst(L.mx, L.mouthY, [crumbs[3], crumbs[5], crumbs[6]], 10, 40 * L.s, 60 * L.s);
        mon.sx = 1.08; mon.sy = 0.93;
      }
      if (++chomps < 6) setTimeout(chomp, 130);
      else dance();
    };
    chomp();
  }

  function dance() {
    fed++;
    localStorage.setItem(FED_KEY, fed);
    stars5++;
    const party = stars5 >= 5;
    mon.face = 'happy'; mon.mouthTo = 0.7; mon.dance = party ? 2.6 : 1.4;
    Juice.sfx('meow', { pitch: 1.1 }); setTimeout(() => Juice.sfx('win'), 380);
    for (let i = 0; i < (party ? 10 : 4); i++) hearts.push({ x: L.mx + (Math.random() - 0.5) * L.R * 2, y: L.my - L.R * 0.5, t: -i * 0.12 });
    if (party) {
      setTimeout(() => Juice.sfx('coin'), 350);
      setTimeout(() => Juice.sfx('win', { pitch: 1.25 }), 700);
      const confetti = [C.red, C.gold, C.sky, C.lime, C.pink, C.lilac, C.white];
      for (let i = 0; i < 6; i++) setTimeout(() => fx.burst(L.w * Math.random(), L.h * 0.15 + Math.random() * L.h * 0.3, confetti, 30, 80 * L.s, 50 * L.s), i * 180);
      Juice.haptic('heavy');
    }
    setTimeout(() => {
      if (party) stars5 = 0;
      foods.forEach(o => { if (o.mode === 'home') { o.mode = 'leave'; animate(o, [o.x, L.h + 30], 300, Juice.ease.outQuad); } });
      setTimeout(newRound, 320);
    }, mon.dance * 1000);
  }

  function bleh(f) {
    mon.face = 'bleh'; mon.bleh = 0.9; mon.mouthTo = 0.25;
    Juice.sfx('meow', { pitch: 0.7, volume: 0.8 });
    Juice.haptic('light');
    fx.burst(L.mx, L.mouthY + 4 * L.s, [C.lime, C.mint], 8, 30 * L.s, 30 * L.s);
    f.mode = 'back';
    animate(f, home(f), 560, Juice.ease.outBack, () => {
      f.mode = 'home'; Juice.sfx('tap', { pitch: 0.6 });
      setTimeout(() => { mon.face = 'normal'; busy = false; idleSince = performance.now(); }, 250);
    });
  }

  // ---------- loop ----------
  const fx = Pixel.particles();
  const hearts = [];
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // monster motion
    mon.mouth += (mon.mouthTo - mon.mouth) * Math.min(1, dt * 18);
    mon.sx += (1 - mon.sx) * Math.min(1, dt * 10); mon.sy += (1 - mon.sy) * Math.min(1, dt * 10);
    if (mon.dance > 0) {
      mon.dance -= dt;
      mon.sway = Math.round(Math.sin(now / 120) * 4 * L.s);
      mon.bob = -Math.round(Math.abs(Math.sin(now / 120)) * 5 * L.s);
      if (mon.dance <= 0) { mon.sway = 0; mon.face = 'normal'; }
    } else if (mon.bleh > 0) {
      mon.bleh -= dt;
      mon.sway = Math.round(Math.sin(now / 45) * 2 * L.s * Math.min(1, mon.bleh * 2));
      mon.bob = 0;
    } else {
      mon.sway = 0;
      mon.bob = Math.round(Math.sin(now / 700) * 1.2 * L.s);
    }
    if ((mon.nextBlink -= dt) <= 0) { mon.blink = 0.12; mon.nextBlink = 2 + Math.random() * 3; }
    mon.blink = Math.max(0, mon.blink - dt);
    // open wide when a food comes near; eyes follow the held food (or the thought bubble)
    const held = drag && drag.f;
    if (held && !busy) {
      const d = Math.hypot(held.x - L.mx, held.y - L.mouthY);
      mon.mouthTo = d < L.R * 2.2 ? 1 : 0.45;
      mon.look = [held.x, held.y];
    } else if (!busy) {
      mon.mouthTo = 0.25;
      mon.look = (now / 2500 | 0) % 2 ? [L.bx, L.by] : [L.mx, L.foodY];
    } else if (foods.some(o => o.mode === 'fly' || o.mode === 'back')) {
      const o = foods.find(o => o.mode === 'fly' || o.mode === 'back');
      mon.look = [o.x, o.y];
    }
    // food animations
    for (const f of foods) {
      f.scale = Math.min(1, Math.max(0, (now - f.born) / 220));
      if (f.anim) {
        const a = f.anim; a.t += dt * 1000;
        const k = a.ease(Math.min(1, a.t / a.dur));
        f.x = a.from[0] + (a.to[0] - a.from[0]) * k; f.y = a.from[1] + (a.to[1] - a.from[1]) * k;
        if (a.t >= a.dur) { f.anim = null; if (a.done) a.done(); }
      } else if (f.mode === 'home') [f.x, f.y] = home(f);
    }
    fx.step(dt);
    for (const h of hearts) h.t += dt;
    while (hearts.length && hearts[0].t > 1.4) hearts.shift();

    // draw
    background(now);
    drawBubble(now);
    drawMonster(now);
    const r = foodR(), idle = !busy && !drag && now - idleSince > 6000;
    for (const f of foods) {
      if (f.mode === 'eaten' || f === held) continue;
      let y = f.y, scale = Juice.ease.outBack(f.scale);
      if (f.mode === 'home' && f.scale > 0.6) {
        ellipse(f.x, L.foodY + r - 1, r * 0.8, 2 * L.s, '#7890b8'); // shadow on the blanket
        // gentle hint after a quiet spell: the right food hops
        if (idle && Logic.matches(f, round.want, round.stage)) y -= Math.round(Math.abs(Math.sin(now / 160)) * 6 * L.s);
      }
      if (f.mode === 'fly') scale *= 0.85;
      drawSprite(foodSprite(f.shape, f.color, r), f.x, y, scale);
    }
    if (held) drawSprite(foodSprite(held.shape, held.color, r), held.x, held.y, 1.15);
    fx.draw(g);
    for (const h of hearts) if (h.t > 0) drawSprite(foodSprite('heart', 'red', Math.round(4 * L.s)), Math.round(h.x + Math.sin(h.t * 6) * 3 * L.s), Math.round(h.y - h.t * 40 * L.s), h.t < 1 ? 1 : 1.4 - h.t * 0.4);
    drawProgress();
    requestAnimationFrame(frame);
  }

  newRound();
  requestAnimationFrame(frame);
})();
