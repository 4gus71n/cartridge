// Pixel art for Dress the Hamster: backgrounds, the hamster, every outfit piece and the button icons.
// Everything is drawn procedurally in Pixel.C colours on an integer grid. Hamster origin = body centre.
(function (root) {
  const { C, RAMPS, dither } = Pixel;
  const OUT = '#2c1800'; // outline
  const FUR = [C.orange, C.peach, C.cream];

  const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };

  // Filled ellipse; `col` is a colour or (x, y, nx, ny) => colour for shading/patterns.
  function ell(g, cx, cy, rx, ry, col) {
    cx = Math.round(cx); cy = Math.round(cy);
    const fn = typeof col === 'function';
    if (!fn) g.fillStyle = col;
    for (let y = Math.floor(-ry); y <= Math.ceil(ry); y++) for (let x = Math.floor(-rx); x <= Math.ceil(rx); x++) {
      const nx = x / (rx + 0.5), ny = y / (ry + 0.5);
      if (nx * nx + ny * ny > 1) continue;
      if (fn) { const c = col(cx + x, cy + y, nx, ny); if (!c) continue; g.fillStyle = c; }
      g.fillRect(cx + x, cy + y, 1, 1);
    }
  }
  // Light from the top-left, 3-tone ramp with Bayer dithering.
  const shade = ramp => (x, y, nx, ny) => {
    const v = -0.5 * nx - 0.6 * ny + 0.45 * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) + dither(x, y) * 0.35;
    return ramp[v < 0.05 ? 0 : v < 0.62 ? 1 : 2];
  };
  // Triangle-ish shape: rows from top to bottom, half-width grows linearly from w0 to w1.
  function trap(g, cx, top, bottom, w0, w1, col) {
    for (let y = Math.round(top); y <= Math.round(bottom); y++) {
      const f = bottom === top ? 1 : (y - top) / (bottom - top), hw = Math.round(w0 + (w1 - w0) * f);
      for (let x = -hw; x <= hw; x++) {
        const c = typeof col === 'function' ? col(x, y, f) : col;
        if (c) { g.fillStyle = c; g.fillRect(Math.round(cx) + x, y, 1, 1); }
      }
    }
  }
  const STAR = ['..#..', '.###.', '#####', '.###.', '#...#'];
  const HEART = ['##.##', '#####', '#####', '.###.', '..#..'];
  const NOTE = ['..##', '..#.', '..#.', '###.', '###.'];
  const icon = (g, rows, x, y, c) => Pixel.sprite(g, rows.map(r => r.replace(/#/g, 'c')), x, y, { c });

  // ---------- backgrounds ----------
  // gy = ground line (hamster feet). t = seconds.
  function sky(g, w, top, bottom, a, b) { // two-colour sky, dithered band near the bottom
    for (let y = top; y < bottom; y++) for (let x = 0; x < w; x++) {
      const f = (y - top) / Math.max(1, bottom - top);
      g.fillStyle = f + dither(x, y) * 0.5 > 0.7 ? b : a;
      g.fillRect(x, y, 1, 1);
    }
  }
  function cloud(g, x, y) { ell(g, x, y, 6, 2, C.white); ell(g, x - 3, y - 2, 3, 2, C.white); ell(g, x + 2, y - 2, 4, 3, C.white); rect(g, x - 6, y + 2, 13, 1, C.ice); }

  const BG = {
    beach(g, w, h, gy, t) {
      const sea = gy - 22;
      sky(g, w, 0, sea, C.sky, C.ice);
      ell(g, Math.round(w * 0.3), 10, 6, 6, shade([C.orange, C.gold, C.cream]));
      cloud(g, ((t * 3) % (w + 30)) - 15, 12); cloud(g, ((t * 2 + w * 0.6) % (w + 30)) - 15, 22);
      for (let y = sea; y < gy - 9; y++) for (let x = 0; x < w; x++) {
        const wave = Math.sin(x * 0.5 + t * 3 + y) > 0.92;
        g.fillStyle = wave ? C.white : y < sea + 3 ? C.blue : (y + x) % 7 === 0 ? C.sky : '#0088d8';
        g.fillRect(x, y, 1, 1);
      }
      for (let x = 0; x < w; x++) rect(g, x, gy - 9 + Math.round(Math.sin(x * 0.3 + t * 2)), 1, 2, C.white);
      for (let y = gy - 8; y < h; y++) for (let x = 0; x < w; x++) { g.fillStyle = dither(x, y) > 0.35 ? C.gold : C.cream; g.fillRect(x, y, 1, 1); }
      // palm tree
      for (let i = 0; i < 26; i++) rect(g, 9 + Math.round(Math.sin(i / 9) * 3), gy - 4 - i, 3, 1, i % 3 ? C.tan : C.brown);
      const tx = 12, ty = gy - 31;
      for (const [dx, dy] of [[-10, 3], [10, 3], [-7, -3], [8, -3], [0, -5]]) {
        for (let i = 0; i <= 8; i++) { const f = i / 8; rect(g, tx + dx * f, ty + dy * f + f * f * 4, 2, 2, i % 2 ? C.green : C.lime); }
      }
      ell(g, tx, ty + 1, 2, 2, C.brown);
      // shells + starfish
      icon(g, STAR, w - 12, h - 5, C.orange); ell(g, 22, h - 4, 2, 1, C.rose);
    },
    snow(g, w, h, gy, t) {
      sky(g, w, 0, gy - 10, '#0088d8', C.sky);
      trap(g, w * 0.25, gy - 40, gy - 10, 0, 26, (x, y) => (y < gy - 32 || dither(x, y) > 0.3 ? C.white : C.silver));
      trap(g, w * 0.78, gy - 46, gy - 10, 0, 30, (x, y) => (y < gy - 37 ? C.white : x < 0 ? C.silver : C.white));
      for (const px of [10, w - 10, w - 24]) { // pine trees
        rect(g, px - 1, gy - 8, 3, 4, C.brown);
        for (let k = 0; k < 3; k++) trap(g, px, gy - 30 + k * 7, gy - 20 + k * 7, 0, 5 + k * 2, (x, y, f) => (f < 0.25 ? C.white : x < 0 ? C.green : C.forest));
      }
      for (let y = gy - 10; y < h; y++) for (let x = 0; x < w; x++) { g.fillStyle = dither(x, y) > 0.4 ? C.ice : C.white; g.fillRect(x, y, 1, 1); }
      for (let i = 0; i < 40; i++) { // falling snow
        const x = ((i * 37 + Math.sin(t + i) * 4) % w + w) % w, y = (i * 53 + t * (10 + i % 5 * 3)) % h;
        rect(g, x, y, i % 4 ? 1 : 2, i % 4 ? 1 : 2, C.white);
      }
    },
    space(g, w, h, gy, t) {
      rect(g, 0, 0, w, h, C.black);
      for (let i = 0; i < 46; i++) {
        const x = (i * 47) % w, y = (i * 29 + (i >> 2)) % (gy - 4), tw = Math.sin(t * 3 + i * 1.7) > 0.6;
        rect(g, x, y, 1, 1, tw ? C.white : i % 3 ? C.gray : C.ice);
        if (tw && i % 5 === 0) { rect(g, x - 1, y, 3, 1, C.white); rect(g, x, y - 1, 1, 3, C.white); }
      }
      const px = w - 18, py = 32;
      ell(g, px, py, 17, 3, (x, y, nx, ny) => (ny < 0 ? C.gold : null)); // ring behind
      ell(g, px, py, 9, 9, shade([C.purple, C.lilac, C.rose]));
      ell(g, px, py, 17, 3, (x, y, nx, ny) => (ny >= 0 && nx * nx + ny * ny > 0.33 ? (x % 3 ? C.gold : C.tan) : null));
      ell(g, 12, 28, 5, 5, shade(['#0088d8', C.sky, C.ice]));
      rect(g, 10, 26, 2, 2, C.green); rect(g, 13, 30, 2, 1, C.green);
      // rocket zipping by
      const rx = ((t * 14) % (w + 40)) - 20, ry = 34 + Math.round(Math.sin(t) * 2);
      rect(g, rx, ry, 7, 3, C.white); rect(g, rx + 7, ry + 1, 2, 1, C.red); rect(g, rx + 1, ry - 1, 2, 5, C.red);
      rect(g, rx - 2 - (t * 10 % 2 | 0), ry + 1, 2, 1, C.gold);
      ell(g, w / 2, gy + 26, w * 0.75, 32, (x, y, nx, ny) => (Math.sin(x * 0.7) * Math.cos(y * 0.9) > 0.8 ? C.gray : dither(x, y) > 0.3 ? C.gray : C.silver));
    },
    farm(g, w, h, gy, t) {
      sky(g, w, 0, gy - 16, C.sky, C.ice);
      ell(g, Math.round(w * 0.32), 10, 6, 6, shade([C.orange, C.gold, C.cream]));
      cloud(g, ((t * 3 + 70) % (w + 30)) - 15, 12);
      ell(g, w * 0.2, gy - 6, 34, 14, shade([C.forest, C.green, C.green]));
      ell(g, w * 0.85, gy - 4, 30, 16, shade([C.forest, C.green, C.lime]));
      // barn
      const bx = w - 26, by = gy - 34;
      trap(g, bx + 9, by - 8, by, 0, 12, C.maroon);
      rect(g, bx, by, 19, 20, C.red); rect(g, bx + 1, by, 1, 20, C.maroon);
      rect(g, bx + 6, by + 9, 7, 11, C.white); rect(g, bx + 7, by + 10, 5, 9, C.maroon);
      for (let i = 0; i < 5; i++) { rect(g, bx + 7 + i, by + 10 + i * 2, 1, 1, C.white); rect(g, bx + 11 - i, by + 10 + i * 2, 1, 1, C.white); }
      rect(g, bx + 7, by + 2, 5, 4, C.white); rect(g, bx + 8, by + 3, 3, 2, C.ink);
      for (let y = gy - 8; y < h; y++) for (let x = 0; x < w; x++) { g.fillStyle = dither(x, y) > 0.38 ? C.green : C.lime; g.fillRect(x, y, 1, 1); }
      for (let x = 2; x < w; x += 8) { rect(g, x, gy - 15, 2, 9, C.cream); rect(g, x, gy - 15, 2, 1, C.white); } // fence
      rect(g, 0, gy - 13, w, 1, C.cream); rect(g, 0, gy - 10, w, 1, C.cream);
      for (const [fx, c] of [[6, C.pink], [w - 9, C.gold], [w * 0.28, C.white], [w * 0.7, C.pink]]) {
        rect(g, fx, h - 5, 1, 3, C.forest); rect(g, fx - 1, h - 6, 3, 1, c); rect(g, fx, h - 7, 1, 3, c); rect(g, fx, h - 6, 1, 1, C.gold);
      }
    },
  };
  const GROUND_SHADOW = { beach: C.tan, snow: C.silver, space: C.gray, farm: C.forest };

  // ---------- outfit pieces (hamster origin ox, oy) ----------
  const CLOTH = {
    red: [C.maroon, C.red, '#f8b8a8'], blue: ['#0088d8', C.sky, C.ice], green: [C.forest, C.green, C.lime],
    purple: [C.purple, C.lilac, '#d8b8f8'], gold: [C.tan, C.gold, C.cream],
  };

  function cape(g, ox, oy, color, t, top = 16, bot = 28, len = 34) {
    const [d, m, l] = CLOTH[color], y0 = oy - 4;
    trap(g, ox, y0 - 1, y0 + len + 1, top + 1, bot + 1, (x, y, f) => (y > y0 + len - 2 + Math.round(Math.sin(x * 0.5 + t * 8) * 1.5) ? null : OUT));
    trap(g, ox, y0, y0 + len, top, bot, (x, y, f) => {
      if (y > y0 + len - 3 + Math.round(Math.sin(x * 0.5 + t * 8) * 1.5)) return null;
      const fold = Math.abs(x) % 7 === 0 && f > 0.2;
      return fold ? d : x < -bot * 0.4 ? l : m;
    });
  }

  function hat(g, ox, oy, kind) {
    const b = oy - 26; // where the hat sits on the head
    if (kind === 'party') {
      trap(g, ox, b - 20, b + 1, 1, 10, OUT);
      trap(g, ox, b - 19, b, 0, 9, (x, y) => (((y + x) >> 2) & 1 ? C.pink : C.gold));
      ell(g, ox, b - 21, 3, 3, OUT); ell(g, ox, b - 21, 2, 2, C.white);
      rect(g, ox - 9, b, 19, 1, C.lilac);
    } else if (kind === 'crown') {
      rect(g, ox - 11, b - 6, 23, 7, OUT);
      for (const px of [-9, 0, 9]) trap(g, ox + px, b - 13, b - 5, 0, 3, OUT);
      for (const px of [-9, 0, 9]) trap(g, ox + px, b - 12, b - 5, 0, 2, C.gold);
      rect(g, ox - 10, b - 5, 21, 5, C.gold); rect(g, ox - 10, b - 5, 21, 1, C.cream); rect(g, ox - 10, b - 1, 21, 1, C.tan);
      rect(g, ox - 1, b - 4, 3, 2, C.red); rect(g, ox - 7, b - 4, 2, 2, C.sky); rect(g, ox + 6, b - 4, 2, 2, C.lime);
      for (const px of [-9, 0, 9]) rect(g, ox + px, b - 13, 1, 1, C.white);
    } else if (kind === 'beanie') {
      ell(g, ox, b + 1, 17, 12, (x, y, nx, ny) => (ny <= 0 ? OUT : null));
      ell(g, ox, b + 1, 16, 11, (x, y, nx, ny) => (ny <= 0 ? ((y >> 1) & 1 ? C.sky : C.blue) : null));
      rect(g, ox - 17, b - 1, 35, 5, OUT); rect(g, ox - 16, b, 33, 3, C.white); rect(g, ox - 16, b + 2, 33, 1, C.silver);
      ell(g, ox, b - 12, 4, 4, OUT); ell(g, ox, b - 12, 3, 3, shade([C.silver, C.white, C.white]));
    } else if (kind === 'cowboy') {
      ell(g, ox, b - 7, 11, 9, (x, y, nx, ny) => (ny <= 0.2 ? OUT : null));
      ell(g, ox, b - 7, 10, 8, (x, y, nx, ny) => (ny <= 0.2 ? (x === ox ? C.brown : shade([C.brown, C.tan, C.peach])(x, y, nx, ny)) : null));
      rect(g, ox - 10, b - 5, 21, 3, C.maroon);
      ell(g, ox, b, 25, 4, OUT); ell(g, ox, b, 24, 3, (x, y, nx, ny) => (ny < -0.2 ? C.peach : C.tan));
      rect(g, ox - 25, b - 2, 3, 1, C.tan); rect(g, ox + 23, b - 2, 3, 1, C.tan);
    }
  }

  function glasses(g, ox, oy, kind) {
    const ey = oy - 15;
    if (kind === 'round') {
      for (const s of [-1, 1]) {
        ell(g, ox + s * 7, ey, 5, 5, (x, y, nx, ny) => (nx * nx + ny * ny > 0.5 ? C.ink : null));
        ell(g, ox + s * 7, ey, 3, 3, (x, y, nx, ny) => (nx < -0.3 && ny < -0.3 ? C.white : null));
        rect(g, ox + s * 12 - (s > 0 ? 0 : 4), ey - 1, 5, 1, C.ink);
      }
      rect(g, ox - 2, ey - 1, 5, 1, C.ink);
    } else if (kind === 'sun') {
      for (const s of [-1, 1]) {
        rect(g, ox + s * 7 - 5, ey - 4, 11, 8, OUT); rect(g, ox + s * 7 - 4, ey - 3, 9, 6, C.ink);
        rect(g, ox + s * 7 - 3, ey - 2, 3, 1, C.white); rect(g, ox + s * 7 - 3, ey - 1, 1, 1, C.white);
        rect(g, ox + s * 12 - (s > 0 ? 0 : 4), ey - 3, 5, 1, OUT);
      }
      rect(g, ox - 2, ey - 3, 5, 2, OUT);
    } else {
      const rows = kind === 'heart' ? HEART : STAR, col = kind === 'heart' ? C.pink : C.gold, hi = kind === 'heart' ? C.rose : C.cream;
      for (const s of [-1, 1]) {
        Pixel.sprite(g, rows.map(r => r.replace(/#/g, 'c').split('').flatMap(ch => [ch, ch]).join('')).flatMap(r => [r, r]), ox + s * 7, ey, { c: OUT });
        Pixel.sprite(g, rows.map(r => r.replace(/#/g, 'c').split('').flatMap(ch => [ch, ch]).join('')).flatMap(r => [r, r]), ox + s * 7, ey - 1, { c: col });
        rect(g, ox + s * 7 - 3, ey - 4, 2, 2, hi);
      }
      rect(g, ox - 2, ey - 2, 5, 1, OUT);
    }
  }

  function scarf(g, ox, oy, color) {
    const [d, m, l] = CLOTH[color], ny0 = oy - 1;
    ell(g, ox, ny0, 19, 4, OUT);
    ell(g, ox, ny0, 18, 3, (x, y, nx, ny) => ((x - ox + 40) % 6 < 2 ? l : ny > 0.4 ? d : m));
    rect(g, ox + 5, ny0 + 2, 8, 15, OUT);
    for (let y = ny0 + 3; y < ny0 + 15; y++) rect(g, ox + 6, y, 6, 1, (y >> 1) % 3 === 0 ? l : y % 2 ? m : m);
    rect(g, ox + 11, ny0 + 3, 1, 12, d);
    for (let i = 0; i < 3; i++) rect(g, ox + 6 + i * 2, ny0 + 15, 1, 3, l);
  }

  function boots(g, ox, oy, color) {
    const [d, m, l] = CLOTH[color];
    for (const s of [-1, 1]) {
      const fx = ox + s * 10;
      ell(g, fx + s, oy + 29, 8, 4, OUT); rect(g, fx - 6, oy + 20, 13, 10, OUT);
      rect(g, fx - 5, oy + 21, 11, 9, m); ell(g, fx + s, oy + 29, 7, 3, m);
      rect(g, fx - 5, oy + 21, 11, 2, l); rect(g, fx - 5, oy + 23, 2, 6, l);
      rect(g, fx - 6, oy + 31, 14, 1, d); rect(g, fx + 3, oy + 24, 2, 4, d);
      if (color === 'green') { ell(g, fx + s * 3, oy + 27, 1, 1, C.white); rect(g, fx + s * 3, oy + 27, 1, 1, C.ink); }
    }
  }

  // ---------- the hamster ----------
  // pose: { dx, dy, k (squash: >1 wide), eyes 'open'|'closed'|'happy', mouth 'smile'|'open', armL/armR [x, y] }
  const REST = { dx: 0, dy: 0, k: 1, eyes: 'open', mouth: 'smile', armL: [-11, 3], armR: [11, 3] };

  function hamster(g, ox, oy, outfit, pose, t) {
    pose = { ...REST, ...pose };
    const feetY = oy + 31;
    ox = Math.round(ox + pose.dx); oy = Math.round(oy + pose.dy);
    const k = pose.k, X = v => ox + v * k, Y = v => Math.round(feetY + pose.dy - (31 - v) / k);
    const parts = [ // [x, y, rx, ry]
      ['earL', -13, -26, 5, 5], ['earR', 13, -26, 5, 5],
      ['body', 0, 10, 22, 19], ['head', 0, -13, 18, 14],
    ];
    if (outfit.cape !== 'none') cape(g, ox, Y(0), outfit.cape, t);
    for (const [, x, y, rx, ry] of parts) ell(g, X(x), Y(y), rx * k + 1, ry / k + 1, OUT);
    if (outfit.boots === 'none') for (const s of [-1, 1]) ell(g, X(s * 10), Y(29), 7, 4, OUT);
    for (const s of [-1, 1]) { ell(g, X(s * 13), Y(-26), 5 * k, 5 / k, shade(FUR)); ell(g, X(s * 13), Y(-25), 2, 2, C.rose); }
    ell(g, X(0), Y(10), 22 * k, 19 / k, shade(FUR));
    ell(g, X(0), Y(-13), 18 * k, 14 / k, shade(FUR));
    ell(g, X(0), Y(13), 13 * k, 12 / k, (x, y, nx, ny) => (nx < -0.4 && ny < -0.3 ? C.white : C.cream));
    ell(g, X(0), Y(-7), 10 * k, 6 / k, C.cream);
    rect(g, X(0), Y(-26), 1, 4, C.orange); // forehead stripe
    for (const s of [-1, 1]) ell(g, X(s * 12), Y(-8), 3, 2, C.rose);
    // face
    const ey = Y(-15);
    for (const s of [-1, 1]) {
      const ex = Math.round(X(s * 7));
      if (pose.eyes === 'open') { rect(g, ex - 1, ey - 2, 3, 4, C.black); rect(g, ex - 1, ey - 2, 1, 1, C.white); rect(g, ex + 1, ey + 1, 1, 1, C.gray); }
      else if (pose.eyes === 'happy') { rect(g, ex - 2, ey, 1, 1, C.black); rect(g, ex - 1, ey - 1, 3, 1, C.black); rect(g, ex + 2, ey, 1, 1, C.black); }
      else rect(g, ex - 1, ey, 3, 1, C.black);
    }
    const mx = Math.round(X(0)), my = Y(-9);
    rect(g, mx - 1, my - 1, 3, 2, C.pink); rect(g, mx - 1, my - 1, 1, 1, C.rose);
    if (pose.mouth === 'open') { rect(g, mx - 2, my + 2, 5, 3, OUT); rect(g, mx - 1, my + 3, 3, 2, C.red); }
    else { rect(g, mx, my + 1, 1, 1, OUT); rect(g, mx - 2, my + 2, 2, 1, OUT); rect(g, mx + 1, my + 2, 2, 1, OUT); }
    // feet / boots
    if (outfit.boots === 'none') for (const s of [-1, 1]) { ell(g, X(s * 10), Y(29), 6, 3, C.cream); rect(g, X(s * 10) - 3, Y(31), 2, 1, C.rose); rect(g, X(s * 10) + 2, Y(31), 2, 1, C.rose); }
    else boots(g, X(0), Y(0), outfit.boots);
    if (outfit.scarf !== 'none') scarf(g, X(0), Y(0), outfit.scarf);
    for (const [ax, ay] of [pose.armL, pose.armR]) { ell(g, X(ax), Y(ay), 5, 4, OUT); ell(g, X(ax), Y(ay), 4, 3, shade([C.peach, C.cream, C.white])); }
    if (outfit.glasses !== 'none') glasses(g, X(0), Y(0), outfit.glasses);
    if (outfit.hat !== 'none') hat(g, X(0), Y(0), outfit.hat);
  }

  // Where the hamster stands on a w×h scene.
  const anchor = (w, h) => ({ x: Math.round(w / 2), y: Math.round(Math.max(54, Math.min(h - 38, h * 0.62))) });

  function scene(g, w, h, outfit, t, pose) {
    const a = anchor(w, h), gy = a.y + 31;
    BG[outfit.bg](g, w, h, gy, t);
    ell(g, a.x, gy + 1, 22, 2, GROUND_SHADOW[outfit.bg]);
    hamster(g, a.x, a.y, outfit, pose, t);
    return a;
  }

  // Button icon for `option` of `slot` on a 36×28 canvas.
  function slotIcon(g, slot, option, current) {
    const w = 36, h = 28;
    g.clearRect(0, 0, w, h);
    if (slot === 'bg') { BG[option](g, w, h, h - 6, 1); return; }
    const show = option === 'none' ? current : option;
    if (slot === 'hat') hat(g, 18, 49, show);
    if (slot === 'glasses') glasses(g, 18, 29, show);
    if (slot === 'scarf') scarf(g, 15, 7, show);
    if (slot === 'boots') boots(g, 18, -13, show);
    if (slot === 'cape') { cape(g, 18, 5, show, 0, 6, 13, 21); ell(g, 18, 1, 4, 2, C.gold); }
    if (option === 'none') { Pixel.text(g, Pixel.ICON.close, 11, 7, 2, OUT); Pixel.text(g, Pixel.ICON.close, 11, 6, 2, C.red); }
  }

  function cameraIcon(g) { // 24×16
    rect(g, 2, 3, 20, 13, OUT); rect(g, 3, 4, 18, 11, C.silver); rect(g, 3, 4, 18, 2, C.white); rect(g, 3, 13, 18, 2, C.gray);
    rect(g, 4, 1, 6, 3, OUT); rect(g, 5, 2, 4, 2, C.gold); rect(g, 17, 1, 3, 2, C.red);
    ell(g, 12, 9, 5, 5, OUT); ell(g, 12, 9, 4, 4, shade(['#0058f8', C.sky, C.ice])); rect(g, 10, 7, 2, 2, C.white);
  }

  root.Art = { scene, hamster, anchor, slotIcon, cameraIcon, REST, sprites: { STAR, HEART, NOTE }, icon };
})(typeof window !== 'undefined' ? window : globalThis);
