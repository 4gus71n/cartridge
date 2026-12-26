// Patchwork pictures: procedural pixel-art scenes (our own art), 96×120, Pixel.C palette + Bayer dither.
// Scenes.paint(kind, seed) → canvas. Same kind + seed → same picture.
(function (root) {
  const W = 96, H = 120;
  const { C, RAMPS, dither } = Pixel;
  const NAMES = ['mountains', 'city', 'beach', 'forest', 'space', 'desert', 'reef'];

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ---- drawing helpers (all integer pixels)
  function px(g, x, y, c) { g.fillStyle = c; g.fillRect(x | 0, y | 0, 1, 1); }
  function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  // Vertical gradient through `cols` (top → bottom) between y0 and y1, dithered.
  function gradient(g, cols, y0, y1, x0 = 0, x1 = W) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const t = (y - y0) / Math.max(1, y1 - y0 - 1) * (cols.length - 1) + dither(x, y) * 0.9;
      px(g, x, y, cols[Math.max(0, Math.min(cols.length - 1, Math.round(t)))]);
    }
  }
  // Smooth random ridge: sum of sines with random phases → height per column.
  function ridge(rand, base, amp, freq = 1) {
    const waves = [1, 2.3, 5.1, 11].map((f, i) => [f * freq, rand() * 6.28, amp / (i + 1) ** 1.2]);
    return Array.from({ length: W }, (_, x) => Math.round(base + waves.reduce((s, [f, ph, a]) => s + Math.sin(x / W * 6.28 * f + ph) * a, 0)));
  }
  function fillBelow(g, hs, rampOrCol, y1 = H, shade = null) {
    for (let x = 0; x < W; x++) for (let y = hs[x]; y < y1; y++) {
      let c = rampOrCol;
      if (shade) c = shade(x, y, hs);
      px(g, x, y, c);
    }
  }
  function disc(g, cx, cy, r, c) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r) px(g, cx + x, cy + y, c);
  }
  function stars(g, rand, n, y1, cols = [C.white, C.silver, C.gray]) {
    for (let i = 0; i < n; i++) px(g, rand() * W, rand() * y1, cols[Math.floor(rand() * cols.length)]);
  }
  function pine(g, x, base, h, ramp) {
    const w = Math.max(2, Math.round(h * 0.45));
    rect(g, x - 0, base - 2, 1, 3, C.brown);
    for (let j = 0; j < h; j++) {
      const half = Math.round(w * (j / h) * (0.7 + 0.3 * ((j % 4) / 3)));
      for (let i = -half; i <= half; i++) px(g, x + i, base - h + j, i < 0 ? ramp[2] : i === half ? ramp[0] : ramp[1]);
    }
  }
  function cloud(g, x, y, w, light, dark) {
    for (let i = 0; i < w; i++) {
      const h = Math.round(2 + Math.sin(i / w * Math.PI) * 3 + Math.sin(i * 1.7) * 0.8);
      rect(g, x + i, y - h, 1, h, light); px(g, x + i, y, dark);
    }
  }
  const SKIES = {
    day: ['#0058f8', C.sky, C.sky, C.ice], sunset: [C.purple, C.lilac, C.pink, C.peach, C.gold],
    night: ['#000020', C.navy, C.navy, C.purple], dawn: [C.blue, C.lilac, C.rose, C.cream],
  };
  const pick = (rand, arr) => arr[Math.floor(rand() * arr.length)];

  // ---- scenes
  const SCENE = {
    mountains(g, rand) {
      const tod = pick(rand, ['day', 'sunset', 'dawn', 'night']);
      gradient(g, SKIES[tod], 0, 80);
      if (tod === 'night') stars(g, rand, 50, 60);
      const sx = 20 + rand() * 56, sy = 18 + rand() * 20;
      disc(g, sx, sy, tod === 'night' ? 5 : 7, tod === 'night' ? C.silver : tod === 'day' ? C.cream : C.gold);
      if (tod !== 'night') cloud(g, rand() * 60, 12 + rand() * 20, 18 + rand() * 12, C.white, C.silver);
      const far = ridge(rand, 46, 14, 1.2), mid = ridge(rand, 62, 9, 1.6), near = ridge(rand, 76, 5, 2.2);
      const rampFar = tod === 'night' ? RAMPS.purple : RAMPS.purple, rampMid = tod === 'night' ? RAMPS.blue : RAMPS.blue;
      fillBelow(g, far, null, 90, (x, y, hs) => (y - hs[x] < 4 && hs[x] < 44 ? C.white : (x + y) % 9 === 0 ? rampFar[1] : (hs[x + 1] || 0) > hs[x] ? rampFar[2] : rampFar[1]));
      fillBelow(g, mid, null, 90, (x, y, hs) => (y - hs[x] < 2 ? rampMid[2] : dither(x, y) > 0.3 ? rampMid[0] : rampMid[1]));
      fillBelow(g, near, null, 90, (x, y) => (dither(x, y) > 0.25 ? C.forest : '#003800'));
      for (let i = 0; i < 18; i++) { const x = Math.floor(rand() * W); pine(g, x, near[x] + 3, 6 + Math.floor(rand() * 7), RAMPS.green); }
      // lake reflecting the sky, with ripples
      for (let y = 90; y < H; y++) for (let x = 0; x < W; x++) {
        const src = 89 - (y - 90) * 1.6 | 0, wave = Math.round(Math.sin(y * 1.3 + x * 0.05) * 1.5);
        const c = g.getImageData(Math.max(0, Math.min(W - 1, x + wave)), Math.max(0, src), 1, 1).data;
        px(g, x, y, `rgb(${c[0] * 0.6 | 0},${c[1] * 0.6 | 0},${Math.min(255, c[2] * 0.75 + 30) | 0})`);
      }
      for (let i = 0; i < 26; i++) rect(g, rand() * W, 92 + rand() * 26, 2 + rand() * 5, 1, tod === 'night' ? C.gray : C.ice);
    },
    city(g, rand) {
      gradient(g, ['#000020', C.navy, C.purple, C.lilac], 0, 90);
      stars(g, rand, 60, 50);
      const mx = 16 + rand() * 64;
      g.drawImage(Pixel.sphere(7, RAMPS.gray, 2, rand() * 9), mx - 7, 10);
      let x = -2;
      const far = [], near = [];
      while (x < W) { const w = 6 + Math.floor(rand() * 9); far.push([x, w, 30 + rand() * 30]); x += w; }
      x = -3;
      while (x < W) { const w = 8 + Math.floor(rand() * 12); near.push([x, w, 45 + rand() * 40]); x += w + 1; }
      for (const [bx, w, h] of far) { rect(g, bx, 96 - h, w, h, '#200058'); for (let j = 96 - h + 3; j < 94; j += 4) for (let i = bx + 1; i < bx + w - 1; i += 3) if (rand() < 0.25) px(g, i, j, C.lilac); }
      for (const [bx, w, h] of near) {
        const top = Math.round(100 - h), col = pick(rand, [C.ink, '#1c1c3c', '#2c1800', '#003040']);
        rect(g, bx, top, w, 100 - top, col); rect(g, bx, top, 1, 100 - top, C.gray);
        if (rand() < 0.4) rect(g, bx + (w >> 1), top - 5, 1, 5, C.gray), px(g, bx + (w >> 1), top - 6, C.red);
        for (let j = top + 3; j < 98; j += 4) for (let i = bx + 2; i < bx + w - 1; i += 3) if (rand() < 0.45) rect(g, i, j, 2, 2, rand() < 0.7 ? C.gold : C.cream);
      }
      rect(g, 0, 100, W, 3, C.gray); rect(g, 0, 103, W, H - 103, '#000818');
      // river reflections of lit windows
      for (let i = 0; i < 70; i++) { const rx = rand() * W, ry = 104 + rand() * 15; rect(g, rx, ry, 1 + rand() * 4, 1, pick(rand, [C.gold, C.tan, C.lilac, C.purple])); }
      for (let i = 0; i < 12; i++) { const cx = rand() * W; rect(g, cx, 101, 3, 1, pick(rand, [C.red, C.cream])); }
    },
    beach(g, rand) {
      const tod = pick(rand, ['day', 'sunset', 'dawn']);
      gradient(g, SKIES[tod], 0, 70);
      const sx = 14 + rand() * 68;
      disc(g, sx, 50 + rand() * 6, 8, tod === 'day' ? C.cream : C.gold);
      cloud(g, rand() * 70, 18 + rand() * 12, 22, C.white, C.silver);
      cloud(g, rand() * 70, 30 + rand() * 10, 14, C.rose, C.lilac);
      gradient(g, [C.ice, C.sky, '#0088d8', C.blue, C.navy], 62, 102);
      for (let y = 62; y < 96; y++) for (let x = Math.round(sx - 6); x < sx + 6; x++) if (dither(x, y) > 0.1 && (y & 1)) px(g, x, y, tod === 'day' ? C.white : C.gold);
      for (let i = 0; i < 40; i++) rect(g, rand() * W, 64 + rand() * 30, 2 + rand() * 4, 1, C.ice);
      const shore = ridge(rand, 96, 3, 0.7);
      fillBelow(g, shore, null, H, (x, y, hs) => (y - hs[x] < 2 ? C.white : dither(x, y) > 0.2 ? C.peach : C.cream));
      // palm tree
      const bx = rand() < 0.5 ? 14 + rand() * 10 : 70 + rand() * 10, lean = bx < 48 ? 1 : -1;
      for (let j = 0; j < 46; j++) { const x = bx + lean * (j * j) / 160; rect(g, x, 112 - j, 3, 1, j % 4 ? C.tan : C.brown); }
      const tx = bx + lean * 46 * 46 / 160 + 1, ty = 66;
      for (let a = 0; a < 7; a++) {
        const ang = -Math.PI + a / 6 * Math.PI, len = 14 + rand() * 6;
        for (let k = 0; k < len; k++) { const fx = tx + Math.cos(ang) * k, fy = ty + Math.sin(ang) * k * 0.6 + (k * k) / 40; px(g, fx, fy, k % 3 ? C.green : C.lime); px(g, fx, fy + 1, C.forest); }
      }
      disc(g, tx, ty + 2, 2, C.brown);
      // sailboat
      const sbx = bx < 48 ? 60 + rand() * 20 : 10 + rand() * 20;
      rect(g, sbx, 80, 12, 2, C.maroon); rect(g, sbx + 1, 82, 10, 1, '#580000');
      for (let j = 0; j < 14; j++) rect(g, sbx + 5 - j * 0.35, 66 + j, Math.ceil(j * 0.4) + 1, 1, C.white);
      for (let i = 0; i < 3; i++) { const bx2 = rand() * 80 + 8, by = 10 + rand() * 25; px(g, bx2, by, C.ink); px(g, bx2 + 1, by + 1, C.ink); px(g, bx2 + 2, by, C.ink); }
      for (let i = 0; i < 5; i++) px(g, rand() * W, 100 + rand() * 18, C.rose);
    },
    forest(g, rand) {
      gradient(g, SKIES.day, 0, 60);
      cloud(g, rand() * 40, 14, 24, C.white, C.silver); cloud(g, 50 + rand() * 30, 26, 16, C.white, C.silver);
      const h1 = ridge(rand, 46, 6, 1), h2 = ridge(rand, 60, 6, 1.4), h3 = ridge(rand, 76, 4, 1.8);
      fillBelow(g, h1, null, H, (x, y) => (dither(x, y) > 0.2 ? '#0088d8' : C.lime));
      fillBelow(g, h1, null, H, (x, y) => (dither(x, y) > 0 ? C.green : '#008800'));
      for (let i = 0; i < 26; i++) { const x = Math.floor(rand() * W); pine(g, x, h1[x] + 6, 5 + Math.floor(rand() * 5), [C.forest, '#004000', C.green]); }
      fillBelow(g, h2, null, H, (x, y) => (dither(x, y) > 0.3 ? C.lime : C.green));
      for (let i = 0; i < 20; i++) { const x = Math.floor(rand() * W); pine(g, x, h2[x] + 5, 9 + Math.floor(rand() * 7), RAMPS.green); }
      fillBelow(g, h3, null, H, (x, y) => (dither(x, y) > 0.35 ? C.mint : C.lime));
      // winding river
      let rx = 30 + rand() * 36;
      for (let y = h3[Math.round(rx)] + 1; y < H; y++) {
        rx += Math.sin(y / 7) * 0.9;
        const w = 2 + (y - 76) * 0.25;
        for (let x = Math.round(rx - w); x <= rx + w; x++) px(g, x, y, (x + y) % 5 ? C.sky : C.ice);
      }
      for (let i = 0; i < 40; i++) { const x = rand() * W, y = 84 + rand() * 34; px(g, x, y, pick(rand, [C.red, C.gold, C.white, C.pink])); }
      for (let i = 0; i < 6; i++) { const x = Math.floor(rand() * W); pine(g, x, H - 2 + Math.floor(rand() * 4), 18 + Math.floor(rand() * 8), RAMPS.green); }
    },
    space(g, rand) {
      rect(g, 0, 0, W, H, C.black);
      const ph = [rand() * 6, rand() * 6, rand() * 6];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const n = Math.sin(x / 13 + ph[0]) * Math.cos(y / 17 + ph[1]) + Math.sin((x + y) / 9 + ph[2]) * 0.5 + dither(x, y) * 0.6;
        if (n > 0.9) px(g, x, y, C.purple); else if (n > 0.55) px(g, x, y, '#200058'); else if (n > 0.4 && (x + y) % 2) px(g, x, y, '#200058');
      }
      stars(g, rand, 120, H, [C.white, C.silver, C.ice, C.gray]);
      for (let i = 0; i < 6; i++) { const x = rand() * W, y = rand() * H; px(g, x, y, C.white); px(g, x - 1, y, C.ice); px(g, x + 1, y, C.ice); px(g, x, y - 1, C.ice); px(g, x, y + 1, C.ice); }
      const gx = 20 + rand() * 40, gy = 48 + rand() * 30, R = 20;
      const ramp = pick(rand, [RAMPS.orange, RAMPS.gold, RAMPS.pink, RAMPS.cyan]);
      // ring behind, planet, ring in front
      const ring = front => { for (let a = 0; a < 6.283; a += 0.01) { const s = Math.sin(a); if ((s > 0) !== front) continue; const x = gx + Math.cos(a) * R * 1.7, y = gy + s * R * 0.42; px(g, x, y, ramp[3]); px(g, x, y + 1, ramp[1]); } };
      ring(false);
      g.drawImage(Pixel.sphere(R, ramp, 1, rand() * 9), gx - R, gy - R);
      ring(true);
      g.drawImage(Pixel.sphere(5, RAMPS.gray, 2, rand() * 9), gx + 30 + rand() * 10, gy - 34);
      g.drawImage(Pixel.sphere(9, pick(rand, [RAMPS.blue, RAMPS.green, RAMPS.red]), 0), 60 + rand() * 20, 96 + rand() * 10);
      const cx = rand() * 60 + 20, cy = 12 + rand() * 14;
      for (let k = 0; k < 18; k++) px(g, cx - k, cy - k * 0.4, k < 3 ? C.white : k < 9 ? C.ice : C.sky);
    },
    desert(g, rand) {
      const tod = pick(rand, ['day', 'sunset', 'dawn']);
      gradient(g, tod === 'day' ? [C.sky, C.ice, C.cream] : SKIES[tod], 0, 90);
      disc(g, 20 + rand() * 56, 22 + rand() * 18, 9, tod === 'day' ? C.white : C.gold);
      // generic stepped pyramids far away
      const pyr = (x, base, h) => { for (let j = 0; j < h; j++) { rect(g, x - j, base - h + j, j, 1, C.peach); rect(g, x, base - h + j, j + 1, 1, C.tan); } };
      pyr(20 + rand() * 20, 72, 14); pyr(56 + rand() * 20, 72, 20);
      const d1 = ridge(rand, 72, 4, 1), d2 = ridge(rand, 88, 6, 1.3), d3 = ridge(rand, 104, 6, 1.6);
      const dune = r => (x, y, hs) => ((hs[x + 1] || hs[x]) < hs[x] ? r[2] : dither(x, y) > 0.25 ? r[1] : r[2]);
      fillBelow(g, d1, null, H, dune([0, C.tan, C.peach]));
      fillBelow(g, d2, null, H, dune([0, C.orange, C.peach]));
      fillBelow(g, d3, null, H, dune([0, C.tan, C.gold]));
      const cactus = (x, base, h) => {
        rect(g, x, base - h, 3, h, C.green); rect(g, x, base - h, 1, h, C.lime); px(g, x + 1, base - h - 1, C.green);
        rect(g, x - 3, base - h * 0.6, 3, 2, C.green); rect(g, x - 3, base - h * 0.6 - 5, 2, 5, C.green);
        rect(g, x + 3, base - h * 0.45, 3, 2, C.forest); rect(g, x + 4, base - h * 0.45 - 4, 2, 4, C.forest);
      };
      for (let i = 0; i < 3; i++) { const x = 10 + Math.floor(rand() * 76); cactus(x, d3[x] + 4, 12 + Math.floor(rand() * 10)); }
      for (let i = 0; i < 2; i++) { const x = Math.floor(rand() * 90); cactus(x, d2[x] + 3, 7); }
      for (let i = 0; i < 30; i++) px(g, rand() * W, 100 + rand() * 20, C.brown);
      for (let i = 0; i < 2; i++) { const bx = 20 + rand() * 60, by = 8 + rand() * 14; px(g, bx, by, C.ink); px(g, bx - 1, by - 1, C.ink); px(g, bx + 1, by - 1, C.ink); px(g, bx - 2, by, C.ink); px(g, bx + 2, by, C.ink); }
    },
    reef(g, rand) {
      gradient(g, [C.sky, '#0088d8', C.blue, '#0000a8', C.navy], 0, H);
      for (let i = 0; i < 5; i++) { const x0 = rand() * W; for (let y = 0; y < 70; y++) for (let k = 0; k < 4; k++) if (dither(x0 + y * 0.4 + k, y) > 0.2) px(g, x0 + y * 0.4 + k, y, C.ice); }
      const floor = ridge(rand, 104, 4, 1.4);
      fillBelow(g, floor, null, H, (x, y) => (dither(x, y) > 0.2 ? C.tan : C.peach));
      for (let i = 0; i < 9; i++) { // coral fans and branches
        const x = 4 + rand() * 88, base = floor[Math.round(x)] + 2, ramp = pick(rand, [RAMPS.pink, RAMPS.orange, RAMPS.purple, RAMPS.red]);
        const branch = (bx, by, ang, len, d) => { for (let k = 0; k < len; k++) { bx += Math.cos(ang); by += Math.sin(ang); px(g, bx, by, ramp[d % 2 ? 2 : 1]); px(g, bx + 1, by, ramp[1]); } if (d < 3) { branch(bx, by, ang - 0.5, len * 0.7, d + 1); branch(bx, by, ang + 0.5, len * 0.7, d + 1); } else disc(g, bx, by, 1, ramp[3]); };
        branch(x, base, -Math.PI / 2, 6 + rand() * 5, 0);
      }
      for (let i = 0; i < 7; i++) { const x = rand() * W, base = floor[Math.round(x) % W] + 2, h = 14 + rand() * 20; for (let j = 0; j < h; j++) px(g, x + Math.sin(j / 3 + i) * 1.5, base - j, j % 3 ? C.green : C.lime); }
      const fish = (x, y, ramp, dir) => {
        const rows = ['..###...', '.#####.#', '###o####', '.#####.#', '..###...'];
        rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; const fx = dir > 0 ? x + i : x + 7 - i; px(g, fx, y + j, ch === 'o' ? C.black : j < 2 ? ramp[3] : ramp[2]); }));
      };
      for (let i = 0; i < 7; i++) fish(rand() * 86, 16 + rand() * 66, pick(rand, [RAMPS.gold, RAMPS.orange, RAMPS.cyan, RAMPS.pink, RAMPS.red]), rand() < 0.5 ? 1 : -1);
      for (let i = 0; i < 16; i++) { const x = rand() * W, y = rand() * 90; px(g, x, y, C.ice); if (rand() < 0.3) { px(g, x + 1, y - 2, C.white); } }
      // a turtle
      const tx = 20 + rand() * 50, ty = 30 + rand() * 30;
      g.drawImage(Pixel.sphere(5, RAMPS.green, 2, 3), tx, ty); disc(g, tx + 13, ty + 5, 2, C.lime); rect(g, tx - 1, ty + 8, 3, 2, C.lime); rect(g, tx + 9, ty + 8, 3, 2, C.lime);
    },
  };

  function paint(kind, seed) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    SCENE[NAMES[kind % NAMES.length]](g, rng(seed));
    return c;
  }

  root.Scenes = { W, H, NAMES, paint };
})(window);
