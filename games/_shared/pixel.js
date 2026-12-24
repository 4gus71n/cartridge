/* Cartridge pixel kit: the retro look shared by all HTML cartridges (see games/DESIGN.md).
 * No deps. Copied into each export by tools/build.sh, never edit the copy.
 *
 *   const px = Pixel.screen(canvas, 160, onResize)  low-res canvas filling its CSS box; px.g, px.w, px.h, px.P (CSS px per pixel)
 *   Pixel.C.red ...                                 the palette (NES-style); Pixel.RAMPS.blue = [shadow, dark, mid, light]
 *   Pixel.text(g, 'SCORE 10', x, y, size, color)    3×5 bitmap font (A–Z 0–9 + - ! ? . : /), Pixel.textWidth(str, size)
 *   Pixel.sprite(g, rows, x, y, colors)             draw string-art sprite centred on x,y ('.' = transparent)
 *   Pixel.sphere(radius, ramp, look)                dithered, banded ball → offscreen canvas (cache it)
 *   const fx = Pixel.particles(); fx.burst(x, y, colors, n, speed); fx.step(dt); fx.draw(g)
 */
(function (root) {
  'use strict';

  const C = {
    black: '#000000', ink: '#1c1c1c', gray: '#7c7c7c', silver: '#bcbcbc', white: '#fcfcfc',
    navy: '#0000a8', blue: '#0058f8', sky: '#3cbcfc', ice: '#a4e4fc',
    purple: '#6844fc', lilac: '#9878f8', pink: '#f878f8', rose: '#f8b8f8',
    maroon: '#a81000', red: '#f83800', orange: '#e45c10', peach: '#fca044',
    brown: '#503000', tan: '#ac7c00', gold: '#f8b800', cream: '#fce0a8',
    forest: '#005800', green: '#00a800', lime: '#58d854', mint: '#b8f8b8',
  };
  // Shading ramps: [shadow, dark, mid, light].
  const RAMPS = {
    red: ['#580000', C.maroon, C.red, '#f8b8a8'], orange: [C.brown, C.orange, C.peach, C.cream],
    gold: [C.brown, C.tan, C.gold, C.cream], green: [C.forest, C.green, C.lime, C.mint],
    blue: ['#004058', '#0088d8', C.sky, C.ice], purple: ['#200058', C.purple, C.lilac, '#d8b8f8'],
    pink: ['#58004c', '#a8006c', C.pink, C.rose], gray: [C.ink, C.gray, C.silver, C.white],
    cyan: ['#004040', '#008888', '#00e8d8', '#b8f8f8'], brown: ['#2c1800', C.brown, C.tan, C.peach],
  };
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  const dither = (x, y) => BAYER[y & 3][x & 3] / 16 - 0.5;

  const FONT = {
    A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [7, 4, 4, 4, 7], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7], F: [7, 4, 6, 4, 4],
    G: [7, 4, 5, 5, 7], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 7], K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7],
    M: [5, 7, 7, 5, 5], N: [6, 5, 5, 5, 5], O: [7, 5, 5, 5, 7], P: [7, 5, 7, 4, 4], Q: [7, 5, 5, 7, 1], R: [6, 5, 6, 5, 5],
    S: [7, 4, 7, 1, 7], T: [7, 2, 2, 2, 2], U: [5, 5, 5, 5, 7], V: [5, 5, 5, 5, 2], W: [5, 5, 7, 7, 5], X: [5, 5, 2, 5, 5],
    Y: [5, 5, 2, 2, 2], Z: [7, 1, 2, 4, 7],
    0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [7, 1, 7, 4, 7], 3: [7, 1, 7, 1, 7], 4: [5, 5, 7, 1, 1], 5: [7, 4, 7, 1, 7],
    6: [7, 4, 7, 5, 7], 7: [7, 1, 1, 2, 2], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 7],
    '+': [0, 2, 7, 2, 0], '-': [0, 0, 7, 0, 0], '!': [2, 2, 2, 0, 2], '?': [7, 1, 2, 0, 2], '.': [0, 0, 0, 0, 2],
    ':': [0, 2, 0, 2, 0], '/': [1, 1, 2, 4, 4], ' ': [0, 0, 0, 0, 0],
  };
  // Accents and ¡¿ fold to the base glyph so Spanish strings still render.
  const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/¡/g, '!').replace(/¿/g, '?').toUpperCase();

  function text(g, str, x, y, size = 1, color = C.white) {
    g.fillStyle = color;
    [...norm(str)].forEach((ch, k) => {
      (FONT[ch] || FONT[' ']).forEach((m, j) => {
        for (let i = 0; i < 3; i++) if (m & (4 >> i)) g.fillRect(x + (k * 4 + i) * size, y + j * size, size, size);
      });
    });
  }
  const textWidth = (str, size = 1) => norm(str).length * 4 * size - size;

  function sprite(g, rows, x, y, colors) {
    const ox = x - (rows[0].length >> 1), oy = y - (rows.length >> 1);
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const c = row[i];
        if (c !== '.') { g.fillStyle = colors[c]; g.fillRect(ox + i, oy + j, 1, 1); }
      }
    });
  }

  // look: 0 plain, 1 bands (gas giant), 2 craters, 3 glossy (bubble/ball highlight).
  function sphere(R, ramp, look = 0, seed = 0) {
    const n = 2 * R + 1, c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d');
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const nx = (x - R) / (R + 0.5), ny = (y - R) / (R + 0.5), d = nx * nx + ny * ny;
      if (d > 1) continue;
      let v = -0.55 * nx - 0.6 * ny + 0.6 * Math.sqrt(1 - d);
      if (look === 1) v += Math.sin(ny * 9 + seed) * 0.18;
      if (look === 2 && Math.sin(x * 1.7 + seed) * Math.cos(y * 1.3 + seed) > 0.75) v -= 0.3;
      v += dither(x, y) * 0.3;
      g.fillStyle = ramp[v < 0.05 ? 0 : v < 0.4 ? 1 : v < 0.75 ? 2 : 3];
      g.fillRect(x, y, 1, 1);
    }
    if (look === 3 && R >= 3) { // specular pixel(s)
      g.fillStyle = C.white;
      const h = Math.max(1, R >> 2);
      g.fillRect(Math.round(R * 0.45), Math.round(R * 0.4), h, h);
    }
    return c;
  }

  // Low-res canvas filling its CSS box. ~`target` pixels across, integer CSS px per pixel when it fits.
  function screen(cv, target = 160, onResize) {
    const px = { g: cv.getContext('2d'), w: 0, h: 0, P: 1 };
    cv.style.imageRendering = 'pixelated';
    function fit() {
      const r = cv.getBoundingClientRect(), W = r.width || innerWidth, H = r.height || innerHeight;
      px.P = Math.max(1, Math.round(W / target));
      px.w = Math.ceil(W / px.P); px.h = Math.ceil(H / px.P);
      cv.width = px.w; cv.height = px.h;
      px.g.imageSmoothingEnabled = false;
      if (onResize) onResize(px);
    }
    addEventListener('resize', fit);
    fit();
    return px;
  }

  function particles() {
    let list = [];
    return {
      burst(x, y, colors, n = 16, speed = 60, gravity = 40) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * 6.283, v = speed * (0.3 + Math.random() * 0.7);
          list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: gravity, life: 0.4 + Math.random() * 0.4, c: colors[i % colors.length] });
        }
      },
      step(dt) { list = list.filter(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; return (p.life -= dt) > 0; }); },
      draw(g) { for (const p of list) { const s = p.life > 0.3 ? 2 : 1; g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), s, s); } },
      get count() { return list.length; },
    };
  }

  const Pixel = { C, RAMPS, dither, FONT, text, textWidth, sprite, sphere, screen, particles };
  root.Pixel = Pixel;
  if (typeof module !== 'undefined') module.exports = Pixel;
})(typeof window !== 'undefined' ? window : globalThis);
