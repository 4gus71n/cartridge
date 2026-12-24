/* Cartridge vector kit: glowing line art on black, like an early-80s vector arcade monitor (see games/DESIGN.md).
 * No deps. Copied into each export by tools/build.sh, never edit the copy.
 *
 *   const v = Vector.screen(canvas, onResize)        full-res canvas (devicePixelRatio); v.g, v.w, v.h (CSS px), v.dpr
 *                                                    slow device: v.maxDpr = 1.5; v.fit()  (trade sharpness for speed)
 *   Vector.clear(g, w, h, 0.65)                      black, keeping 35 % of the last frame (phosphor persistence)
 *   Vector.C.green ...                               neon palette; Vector.rgba('#39ff88', 0.4)
 *   Vector.glow(g, color, width, path2d?, halo?)     stroke the current path (or a Path2D) twice: wide translucent halo + thin bright core
 *   Vector.line / poly / rect / circle / shape       build a path and glow-stroke it (shape = local points, moved/rotated/scaled)
 *   Vector.text(g, 'SCORE 10', x, y, size, color, {align: 'left'|'center'|'right'})   stroke font, size = cap height
 *   Vector.textWidth(str, size)
 *   Vector.flicker(nowMs)                            ~0.9–1 brightness, multiply into globalAlpha once per frame
 *   const fx = Vector.sparks(); fx.burst(x, y, colors, n, speed, {gravity, life}); fx.step(dt); fx.draw(g, width, map?)
 *   3D wireframe:
 *   const cam = Vector.cam3({x, y, z, yaw, pitch, focal, cx, cy, near})   cam.project(x, y, z) → [sx, sy, depth] | null
 *   Vector.seg3(g, cam, x0, y0, z0, x1, y1, z1)       add a near-clipped segment to the current path
 *   Vector.lines3(g, cam, segs, color, width, halo?)  flat [x0,y0,z0,x1,y1,z1,...] → one glowing path
 *   Vector.face3(g, cam, pts)                         near-clipped polygon path (fill it black for hidden-line removal)
 *   Vector.box3(segs, x0, y0, z0, x1, y1, z1)         push a box's 12 edges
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

  // path: optional Path2D, else the context's current path. halo = false skips the wide pass (about half the
  // raster cost): use it for dim background layers (grids, windows, stars).
  function glow(g, color, width = 2, path, halo = true) {
    const a = g.globalAlpha;
    g.strokeStyle = color; g.lineCap = 'butt'; g.lineJoin = 'bevel'; // round caps cost ~50 % more raster time
    if (halo) { g.globalAlpha = a * 0.22; g.lineWidth = width * 4.5; path ? g.stroke(path) : g.stroke(); }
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
    const v = { g: cv.getContext('2d'), w: 0, h: 0, dpr: 1, maxDpr: 2.5, fit };
    function fit() {
      const r = cv.getBoundingClientRect();
      v.dpr = Math.min(v.maxDpr, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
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

  // ---- 3D wireframe: perspective camera, near-plane clipping, boxes. World y is up; yaw 0 looks along +z,
  // growing clockwise seen from above (right = +x at yaw 0); pitch > 0 looks up.
  function cam3({ x, y, z, yaw = 0, pitch = 0, focal, cx, cy, near = 1 }) {
    const sy = Math.sin(yaw), cyw = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    const c = { x, y, z, yaw, pitch, focal, cx, cy, near,
      // camera space: [right, up, forward]
      view(px, py, pz) {
        const dx = px - x, dy = py - y, dz = pz - z, rx = dx * cyw - dz * sy, fz = dx * sy + dz * cyw;
        return [rx, dy * cp - fz * sp, fz * cp + dy * sp];
      },
      toScreen(v) { return [cx + v[0] * focal / v[2], cy - v[1] * focal / v[2]]; },
      // [sx, sy, depth] or null when behind the near plane
      project(px, py, pz) { const v = c.view(px, py, pz); return v[2] < near ? null : [...c.toScreen(v), v[2]]; },
    };
    return c;
  }
  // Add one near-clipped segment to the current path. Returns false when it is entirely behind the camera.
  function seg3(g, cam, x0, y0, z0, x1, y1, z1) {
    let a = cam.view(x0, y0, z0), b = cam.view(x1, y1, z1);
    const n = cam.near;
    if (a[2] < n && b[2] < n) return false;
    if (a[2] < n || b[2] < n) {
      const k = (n - a[2]) / (b[2] - a[2]), m = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, n];
      if (a[2] < n) a = m; else b = m;
    }
    const p = cam.toScreen(a), q = cam.toScreen(b);
    g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]);
    return true;
  }
  // segs: flat [x0, y0, z0, x1, y1, z1, ...]
  function lines3(g, cam, segs, color, width, halo = true) {
    g.beginPath();
    for (let i = 0; i < segs.length; i += 6) seg3(g, cam, segs[i], segs[i + 1], segs[i + 2], segs[i + 3], segs[i + 4], segs[i + 5]);
    glow(g, color, width, undefined, halo);
  }
  // Add a near-clipped closed polygon (flat [x, y, z, ...]) to the current path, e.g. to fill faces black.
  function face3(g, cam, pts) {
    const v = [];
    for (let i = 0; i < pts.length; i += 3) v.push(cam.view(pts[i], pts[i + 1], pts[i + 2]));
    const out = [], n = cam.near;
    for (let i = 0; i < v.length; i++) { // Sutherland–Hodgman against z = near
      const a = v[i], b = v[(i + 1) % v.length], ina = a[2] >= n, inb = b[2] >= n;
      if (ina) out.push(a);
      if (ina !== inb) { const k = (n - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, n]); }
    }
    if (out.length < 3) return false;
    out.forEach((p, i) => { const q = cam.toScreen(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); });
    g.closePath();
    return true;
  }
  // Push the 12 edges of an axis-aligned box onto segs.
  function box3(segs, x0, y0, z0, x1, y1, z1) {
    const P = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) segs.push(...P[a], ...P[b]);
    return segs;
  }

  const Vector = { C, rgba, FONT, norm, glow, poly, line, rect, circle, shape, text, textWidth, screen, clear, flicker, sparks,
    cam3, seg3, lines3, face3, box3 };
  root.Vector = Vector;
  if (typeof module !== 'undefined') module.exports = Vector;
})(typeof window !== 'undefined' ? window : globalThis);
