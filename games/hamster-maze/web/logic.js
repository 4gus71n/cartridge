// Pure maze rules: no DOM, so tests/logic.test.js can run them in node.
// Grid: 0 = floor, 1 = wall. Cells sit on odd coordinates; start top-left, exit bottom-right.
(function (root) {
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
    // Home goes on the dead end farthest from the start, so it caps a hallway and never blocks a pass.
    const start = { x: 1, y: 1 }, dist = bfs(grid, W, start);
    let exit = null;
    for (let y = 1; y < H; y += 2) for (let x = 1; x < W; x += 2) {
      if (neighbours(grid, x, y).length === 1 && (x !== 1 || y !== 1) && (!exit || dist[y * W + x] > dist[exit.y * W + exit.x])) exit = { x, y };
    }
    // Knock out a few extra walls so there are loops: fewer long dead ends for little players.
    // Never next to home, so it stays a dead end.
    for (let i = 0; i < (cw * ch) / 8; i++) {
      const x = 1 + ((r() * (W - 2)) | 0), y = 1 + ((r() * (H - 2)) | 0);
      if (Math.abs(x - exit.x) + Math.abs(y - exit.y) === 1) continue;
      if (grid[y][x] && ((x % 2 === 0 && y % 2 === 1) || (x % 2 === 1 && y % 2 === 0))) grid[y][x] = 0;
    }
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
  function bfs(grid, W, from) {
    const dist = new Map([[from.y * W + from.x, 0]]);
    for (let q = [from]; q.length;) {
      const p = q.shift(), d = dist.get(p.y * W + p.x);
      for (const n of neighbours(grid, p.x, p.y)) if (!dist.has(n.y * W + n.x)) { dist.set(n.y * W + n.x, d + 1); q.push(n); }
    }
    return Object.fromEntries(dist);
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

  // Where a tap at tile (tx, ty) (fractional) sends the hamster: anywhere in the maze. A tap on a hedge
  // goes to the nearest path tile. Returns { path, x, y }.
  function tap(m, tx, ty) {
    let best = null, bd = Infinity;
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      if (!open(m, x, y)) continue;
      const d = Math.hypot(x + 0.5 - tx, y + 0.5 - ty);
      if (d < bd) { bd = d; best = { x, y }; }
    }
    return { path: path(m, m.pos, best), x: best.x, y: best.y };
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

  const Logic = { rng, size, create, path, tap, step, neighbours };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
