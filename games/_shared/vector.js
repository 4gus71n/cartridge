/* Cartridge vector kit: glowing line art on black, like an early-80s vector arcade monitor (see games/DESIGN.md).
 * No deps. Copied into each export by tools/build.sh, never edit the copy.
 *
 *   const v = Vector.screen(canvas, onResize)        full-res canvas (devicePixelRatio); v.g, v.w, v.h (CSS px), v.dpr
 *   Vector.clear(g, w, h, 0.65)                      black, keeping 35 % of the last frame (phosphor persistence)
 *   Vector.C.green ...                               neon palette; Vector.rgba('#39ff88', 0.4)
 *   Vector.glow(g, color, width, path2d?)            stroke the current path (or a Path2D) twice: wide translucent halo + thin bright core
 *   Vector.line / poly / rect / circle / shape       build a path and glow-stroke it (shape = local points, moved/rotated/scaled)
 *   Vector.text(g, 'SCORE 10', x, y, size, color, {align: 'left'|'center'|'right'})   stroke font, size = cap height
 *   Vector.textWidth(str, size)
 *   Vector.flicker(nowMs)                            ~0.9–1 brightness, multiply into globalAlpha once per frame
 *   const fx = Vector.sparks(); fx.burst(x, y, colors, n, speed, {gravity, life}); fx.step(dt); fx.draw(g, width, map?)
 * Points are flat arrays: [x0, y0, x1, y1, ...]. Draw with g.globalCompositeOperation = 'lighter' for additive glow.
 */
(function (root) {
  'use strict';

  const C = {
    black: '#000000', white: '#eafff6', green: '#39ff88', lime: '#b6ff3c', cyan: '#3cf2ff', blue: '#3c7cff',
    magenta: '#ff3cf0', pink: '#ff7ab8', yellow: '#fff23c', orange: '#ffa23c', red: '#ff3c4e', dim: '#1f5a4a',
  };
  function rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }

  // Stroke font on a 4×6 grid (y down). Each glyph: polylines "x,y x,y|x,y x,y".
  const FONT_SRC = {
    A: '0,6 0,2 2,0 4,2 4,6|0,4 4,4', B: '0,6 0,0 3,0 4,1 4,2 3,3 0,3|3,3 4,4 4,5 3,6 0,6', C: '4,0 0,0 0,6 4,6',
    D: '0,0 0,6 2,6 4,4 4,2 2,0 0,0', E: '4,0 0,0 0,6 4,6|0,3 3,3', F: '4,0 0,0 0,6|0,3 3,3', G: '4,1 4,0 0,0 0,6 4,6 4,3 2,3',
    H: '0,0 0,6|4,0 4,6|0,3 4,3', I: '0,0 4,0|2,0 2,6|0,6 4,6', J: '4,0 4,5 3,6 1,6 0,5', K: '0,0 0,6|4,0 0,3 4,6',
    L: '0,0 0,6 4,6', M: '0,6 0,0 2,3 4,0 4,6', N: '0,6 0,0 4,6 4,0', O: '0,0 4,0 4,6 0,6 0,0', P: '0,6 0,0 4,0 4,3 0,3',
    Q: '0,0 4,0 4,4 2,6 0,6 0,0|2,4 4,6', R: '0,6 0,0 4,0 4,3 0,3|1,3 4,6', S: '4,0 1,0 0,1 0,2 1,3 3,3 4,4 4,5 3,6 0,6',
    T: '0,0 4,0|2,0 2,6', U: '0,0 0,6 4,6 4,0', V: '0,0 2,6 4,0', W: '0,0 1,6 2,3 3,6 4,0', X: '0,0 4,6|4,0 0,6',
    Y: '0,0 2,3 4,0|2,3 2,6', Z: '0,0 4,0 0,6 4,6',
    0: '0,0 4,0 4,6 0,6 0,0|4,0 0,6', 1: '1,1 2,0 2,6|1,6 3,6', 2: '0,0 4,0 4,3 0,3 0,6 4,6', 3: '0,0 4,0 4,6 0,6|1,3 4,3',
    4: '0,0 0,3 4,3|4,0 4,6', 5: '4,0 0,0 0,3 4,3 4,6 0,6', 6: '4,0 0,0 0,6 4,6 4,3 0,3', 7: '0,0 4,0 4,1 1,6',
    8: '0,0 4,0 4,6 0,6 0,0|0,3 4,3', 9: '4,3 0,3 0,0 4,0 4,6 0,6',
    '.': '2,5.4 2,6', ',': '2,5 1.4,7', ':': '2,1.4 2,2|2,4.4 2,5', '!': '2,0 2,4|2,5.4 2,6',
    '?': '0,1 1,0 3,0 4,1 4,2 2,3 2,4|2,5.4 2,6', '-': '1,3 3,3', '+': '1,3 3,3|2,2 2,4', '/': '0,6 4,0', "'": '2,0 2,1.6',
    '%': '0,6 4,0|0,0 1,0 1,1 0,1 0,0|3,5 4,5 4,6 3,6 3,5', '(': '3,0 1,2 1,4 3,6', ')': '1,0 3,2 3,4 1,6', '=': '1,2 3,2|1,4 3,4',
    '$': '4,1 0,1 0,3 4,3 4,5 0,5|2,0 2,6', '<': '3,0 0,3 3,6', '>': '1,0 4,3 1,6', ' ': '',
  };
  const FONT = {};
  for (const [ch, src] of Object.entries(FONT_SRC)) {
    FONT[ch] = src ? src.split('|').map(line => line.split(' ').flatMap(p => p.split(',').map(Number))) : [];
  }
  // Accents and ¡¿ fold to the base glyph so Spanish strings still render.
  const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/¡/g, '!').replace(/¿/g, '?').toUpperCase();

  function glow(g, color, width = 2, path) { // path: optional Path2D, else the context's current path
    const a = g.globalAlpha;
    g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
    g.globalAlpha = a * 0.22; g.lineWidth = width * 4.5; path ? g.stroke(path) : g.stroke();
    g.globalAlpha = a; g.lineWidth = width; path ? g.stroke(path) : g.stroke();
  }
  function trace(g, pts, closed) {
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    if (closed) g.closePath();
  }
  function poly(g, pts, color, width, closed = false) { g.beginPath(); trace(g, pts, closed); glow(g, color, width); }
  const line = (g, x0, y0, x1, y1, color, width) => poly(g, [x0, y0, x1, y1], color, width);
  const rect = (g, x, y, w, h, color, width) => poly(g, [x, y, x + w, y, x + w, y + h, x, y + h], color, width, true);
  function circle(g, x, y, r, color, width, a0 = 0, a1 = Math.PI * 2) {
    g.beginPath(); g.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r); g.arc(x, y, r, a0, a1); glow(g, color, width);
  }
  // Local points → rotated by `angle`, scaled, moved to x,y. Several polylines: pass an array of point arrays.
  function shape(g, pts, x, y, angle, scale, color, width, closed = false) {
    const c = Math.cos(angle) * scale, s = Math.sin(angle) * scale;
    g.beginPath();
    for (const p of Array.isArray(pts[0]) ? pts : [pts]) {
      const q = [];
      for (let i = 0; i < p.length; i += 2) q.push(x + p[i] * c - p[i + 1] * s, y + p[i] * s + p[i + 1] * c);
      trace(g, q, closed);
    }
    glow(g, color, width);
  }

  const textWidth = (str, size) => Math.max(0, norm(str).length * 6 - 2) * size / 6;
  function text(g, str, x, y, size, color, { align = 'left', width } = {}) {
    const u = size / 6, s = norm(str);
    if (align !== 'left') x -= textWidth(s, size) * (align === 'center' ? 0.5 : 1);
    g.beginPath();
    [...s].forEach((ch, k) => {
      for (const p of FONT[ch] || []) {
        const ox = x + k * 6 * u;
        g.moveTo(ox + p[0] * u, y + p[1] * u);
        for (let i = 2; i < p.length; i += 2) g.lineTo(ox + p[i] * u, y + p[i + 1] * u);
      }
    });
    glow(g, color, width || Math.max(1.2, size / 11));
  }

  // Full-resolution canvas: CSS size × devicePixelRatio, context pre-scaled to CSS px.
  function screen(cv, onResize) {
    const v = { g: cv.getContext('2d'), w: 0, h: 0, dpr: 1 };
    function fit() {
      const r = cv.getBoundingClientRect();
      v.dpr = Math.min(3, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      v.w = r.width || innerWidth; v.h = r.height || innerHeight;
      cv.width = Math.round(v.w * v.dpr); cv.height = Math.round(v.h * v.dpr);
      v.g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      if (onResize) onResize(v);
    }
    addEventListener('resize', fit);
    fit();
    return v;
  }
  function clear(g, w, h, amount = 1) {
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.fillStyle = amount >= 1 ? '#000' : `rgba(0,0,0,${amount})`;
    g.fillRect(0, 0, w, h);
  }
  // Mostly steady with a faint 50 Hz-ish shimmer and a rare dip, like an old CRT.
  function flicker(now) {
    const t = now / 1000;
    return 0.94 + 0.04 * Math.sin(t * 47) + ((t * 3.1) % 7 < 0.06 ? -0.12 : 0);
  }

  function sparks() {
    let list = [];
    return {
      burst(x, y, colors, n = 16, speed = 120, { gravity = 0, life = 0.6 } = {}) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
          list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: gravity, life: life * (0.5 + Math.random() * 0.5), c: colors[i % colors.length] });
        }
      },
      step(dt) { list = list.filter(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 1 - 1.5 * dt; p.vy *= 1 - 1.5 * dt; return (p.life -= dt) > 0; }); },
      // Each spark is a short streak along its velocity, fading out. map(x, y) → [sx, sy] for world-space sparks.
      draw(g, width = 1.5, map = (x, y) => [x, y]) {
        const a = g.globalAlpha;
        for (const p of list) {
          g.globalAlpha = a * Math.min(1, p.life * 3);
          const [x0, y0] = map(p.x, p.y), [x1, y1] = map(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
          line(g, x0, y0, x1, y1, p.c, width);
        }
        g.globalAlpha = a;
      },
      get count() { return list.length; },
    };
  }

  const Vector = { C, rgba, FONT, norm, glow, poly, line, rect, circle, shape, text, textWidth, screen, clear, flicker, sparks };
  root.Vector = Vector;
  if (typeof module !== 'undefined') module.exports = Vector;
})(typeof window !== 'undefined' ? window : globalThis);
