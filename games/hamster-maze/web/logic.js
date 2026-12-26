// Pure maze rules: no DOM, so tests/logic.test.js can run them in node.
// Grid: 0 = floor, 1 = wall. Cells sit on odd coordinates; start top-left, exit bottom-right.
(function (root) {
  const REACH = 6;     // a tap must be within this many tiles (each axis) of the hamster
  const MAX_PATH = 14; // ...and reachable in this many steps, so the hamster never wanders off-screen

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Level 1 is a tiny 4×5-cell maze; each level adds a row, every other level a column (capped 10×16).
  function size(level) {
    return { cw: Math.min(4 + ((level - 1) >> 1), 10), ch: Math.min(5 + (level - 1), 16) };
  }

  function create(level) {
    const r = rng(level * 7919 + 17), { cw, ch } = size(level), W = cw * 2 + 1, H = ch * 2 + 1;
    const grid = Array.from({ length: H }, () => new Array(W).fill(1));
    // Recursive backtracker, iterative.
    const stack = [[0, 0]], seen = new Set(['0,0']);
    grid[1][1] = 0;
    while (stack.length) {
      const [cx, cy] = stack[stack.length - 1];
      const next = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => [cx + dx, cy + dy])
        .filter(([x, y]) => x >= 0 && y >= 0 && x < cw && y < ch && !seen.has(x + ',' + y));
      if (!next.length) { stack.pop(); continue; }
      const [nx, ny] = next[(r() * next.length) | 0];
      seen.add(nx + ',' + ny);
      grid[cy + ny + 1][cx + nx + 1] = 0; // wall between the two cells
      grid[ny * 2 + 1][nx * 2 + 1] = 0;
      stack.push([nx, ny]);
    }
    // Knock out a few extra walls so there are loops: fewer long dead ends for little players.
    for (let i = 0; i < (cw * ch) / 8; i++) {
      const x = 1 + ((r() * (W - 2)) | 0), y = 1 + ((r() * (H - 2)) | 0);
      if (grid[y][x] && ((x % 2 === 0 && y % 2 === 1) || (x % 2 === 1 && y % 2 === 0))) grid[y][x] = 0;
    }
    const start = { x: 1, y: 1 }, exit = { x: W - 2, y: H - 2 };
    // Seeds on dead ends first (rewarding exploration), then random cells.
    const cells = [];
    for (let y = 1; y < H; y += 2) for (let x = 1; x < W; x += 2) {
      if ((x === start.x && y === start.y) || (x === exit.x && y === exit.y)) continue;
      cells.push({ x, y, dead: neighbours(grid, x, y).length === 1, k: r() });
    }
    cells.sort((a, b) => (b.dead - a.dead) || (a.k - b.k));
    const seeds = cells.slice(0, Math.min(2 + level, 9)).map(({ x, y }) => ({ x, y }));
    return { level, W, H, grid, start, exit, seeds, pos: { ...start }, got: 0 };
  }

  function neighbours(grid, x, y) {
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
      .filter(p => grid[p.y] && grid[p.y][p.x] === 0);
  }
  const open = (m, x, y) => !!(m.grid[y] && m.grid[y][x] === 0);

  // BFS (unit costs, so it finds a shortest path). Returns the steps after `from`, or null.
  function path(m, from, to, limit = Infinity) {
    if (!open(m, to.x, to.y)) return null;
    const key = p => p.y * m.W + p.x, prev = new Map([[key(from), null]]);
    let frontier = [from];
    for (let d = 0; frontier.length && d <= limit; d++) {
      const next = [];
      for (const p of frontier) {
        if (p.x === to.x && p.y === to.y) {
          const out = [];
          for (let q = p; key(q) !== key(from); q = prev.get(key(q))) out.unshift(q);
          return out;
        }
        for (const n of neighbours(m.grid, p.x, p.y)) if (!prev.has(key(n))) { prev.set(key(n), p); next.push(n); }
      }
      frontier = next;
    }
    return null;
  }

  // Where a tap at tile (tx, ty) (fractional) sends the hamster. A tap on a wall snaps to the nearest
  // floor tile next to it. Returns { path } or { miss: 'far' | 'wall' }.
  function tap(m, tx, ty) {
    const x = Math.floor(tx), y = Math.floor(ty);
    const cands = open(m, x, y) ? [{ x, y }] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]
      .map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
      .filter(p => open(m, p.x, p.y))
      .sort((a, b) => Math.hypot(a.x + 0.5 - tx, a.y + 0.5 - ty) - Math.hypot(b.x + 0.5 - tx, b.y + 0.5 - ty));
    for (const c of cands) {
      if (Math.max(Math.abs(c.x - m.pos.x), Math.abs(c.y - m.pos.y)) > REACH) continue;
      const p = path(m, m.pos, c, MAX_PATH);
      if (p) return { path: p, x: c.x, y: c.y };
    }
    return { miss: cands.length ? 'far' : 'wall', x, y };
  }

  // Tiles the player can tap right now (drawn as a soft glow).
  function reachable(m) {
    const out = new Set(), key = p => p.y * m.W + p.x;
    let frontier = [m.pos];
    out.add(key(m.pos));
    for (let d = 0; d < MAX_PATH && frontier.length; d++) {
      const next = [];
      for (const p of frontier) for (const n of neighbours(m.grid, p.x, p.y)) {
        if (out.has(key(n)) || Math.max(Math.abs(n.x - m.pos.x), Math.abs(n.y - m.pos.y)) > REACH) continue;
        out.add(key(n)); next.push(n);
      }
      frontier = next;
    }
    return out;
  }

  // Move one tile. Returns events: 'seed' when a seed is picked up, 'exit' when home.
  function step(m, p) {
    m.pos = { x: p.x, y: p.y };
    const ev = [];
    const i = m.seeds.findIndex(s => s.x === p.x && s.y === p.y);
    if (i >= 0) { m.seeds.splice(i, 1); m.got++; ev.push('seed'); }
    if (p.x === m.exit.x && p.y === m.exit.y) ev.push('exit');
    return ev;
  }

  const Logic = { REACH, MAX_PATH, rng, size, create, path, tap, reachable, step, neighbours };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
