// Patchwork rules: pure, no DOM, so tests/logic.test.js runs them in node.
// The picture is IW×IH art pixels, cut into cols×rows pieces with round knobs on inner edges.
(function (root) {
  const IW = 96, IH = 120;
  const SIZES = { easy: [3, 4], normal: [4, 5], hard: [6, 8] };
  const SNAP = 4; // art pixels

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // Knob directions. h[r][c]: edge right of piece (r,c), +1 = knob sticks out to the right. v[r][c]: edge below.
  function cut(cols, rows, rand) {
    const flip = () => (rand() < 0.5 ? 1 : -1);
    return {
      cols, rows, pw: IW / cols, ph: IH / rows,
      h: Array.from({ length: rows }, () => Array.from({ length: cols - 1 }, flip)),
      v: Array.from({ length: rows - 1 }, () => Array.from({ length: cols }, flip)),
    };
  }

  // Knob of each side of piece (r,c): [top, right, bottom, left], +1 out, -1 in, 0 flat border.
  function sides(cu, r, c) {
    return [r > 0 ? -cu.v[r - 1][c] : 0, c < cu.cols - 1 ? cu.h[r][c] : 0, r < cu.rows - 1 ? cu.v[r][c] : 0, c > 0 ? -cu.h[r][c - 1] : 0];
  }

  const knobR = cu => Math.max(2, Math.round(Math.min(cu.pw, cu.ph) * 0.17));
  const margin = cu => knobR(cu) * 2;

  // Is (x, y) (art px, relative to the piece's cell corner) part of piece (r,c)?
  function inside(cu, r, c, x, y) {
    const { pw, ph } = cu, R = knobR(cu), s = sides(cu, r, c);
    const cx = pw / 2, cy = ph / 2, px = x + 0.5, py = y + 0.5;
    // Knob centres sit just past (out) or just before (in) each edge.
    const knobs = [[cx, 0, 0, -1], [pw, cy, 1, 0], [cx, ph, 0, 1], [0, cy, -1, 0]];
    let inRect = px > 0 && px < pw && py > 0 && py < ph;
    for (let i = 0; i < 4; i++) {
      if (!s[i]) continue;
      const [ex, ey, nx, ny] = knobs[i], k = s[i];
      const kx = ex + nx * R * 0.55 * k, ky = ey + ny * R * 0.55 * k;
      const inCircle = (px - kx) ** 2 + (py - ky) ** 2 <= R * R;
      if (k > 0 && inCircle) inRect = true;
      if (k < 0 && inCircle) inRect = false;
    }
    return inRect;
  }

  // Boolean mask of a piece on its (pw+2m)×(ph+2m) sprite, row-major.
  function mask(cu, r, c) {
    const m = margin(cu), w = cu.pw + 2 * m, h = cu.ph + 2 * m, out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = inside(cu, r, c, x - m, y - m) ? 1 : 0;
    return { w, h, m, data: out };
  }

  // Where a piece belongs: its sprite's top-left on the board.
  const home = (cu, r, c) => [c * cu.pw - margin(cu), r * cu.ph - margin(cu)];

  // Scatter pieces (sprite top-left, relative to the board) in a tray box, roughly on a grid so most stay visible.
  function scatter(cu, box, rand) {
    const n = cu.cols * cu.rows, m = margin(cu), sw = cu.pw + 2 * m, sh = cu.ph + 2 * m;
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const per = Math.max(1, Math.ceil(Math.sqrt(n * box.w / Math.max(1, box.h)))), lines = Math.ceil(n / per);
    const stepX = per > 1 ? Math.max(0, box.w - sw) / (per - 1) : 0, stepY = lines > 1 ? Math.max(0, box.h - sh) / (lines - 1) : 0;
    const pos = Array(n);
    order.forEach((piece, k) => {
      const jx = (rand() - 0.5) * 4, jy = (rand() - 0.5) * 4;
      pos[piece] = { x: Math.round(box.x + (k % per) * stepX + jx), y: Math.round(box.y + Math.floor(k / per) * stepY + jy), placed: false };
    });
    return pos;
  }

  // Close enough to home to snap?
  function snaps(cu, i, x, y) {
    const [hx, hy] = home(cu, Math.floor(i / cu.cols), i % cu.cols);
    return Math.abs(x - hx) <= SNAP && Math.abs(y - hy) <= SNAP;
  }

  const done = pos => pos.every(p => p.placed);
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;

  const Logic = { IW, IH, SIZES, SNAP, rng, cut, sides, knobR, margin, inside, mask, home, scatter, snaps, done, fmt };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
