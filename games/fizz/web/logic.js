// Fizz rules: pure, no DOM. Hex grid, bubble diameter 1. Row r is shifted half a bubble when (r + s.shift) is odd.
(function (root) {
  const COLS = 8, W = COLS, ROW_H = Math.sqrt(3) / 2, R = 0.5, LOSE_ROW = 12, H = LOSE_ROW * ROW_H + 2.2, MISSES = 5;
  function rng(seed) { // mulberry32
    return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const odd = (s, r) => (r + s.shift) % 2 === 1;
  const cols = (s, r) => (odd(s, r) ? COLS - 1 : COLS);
  const pos = (s, r, c) => [c + R + (odd(s, r) ? R : 0), r * ROW_H + R];
  const at = (s, r, c) => (s.grid[r] && c >= 0 && c < cols(s, r) ? s.grid[r][c] : undefined);
  const SHOOTER = [W / 2, H - 0.7];

  function neighbors(s, r, c) {
    const o = odd(s, r) ? 0 : -1;
    return [[r, c - 1], [r, c + 1], [r - 1, c + o], [r - 1, c + o + 1], [r + 1, c + o], [r + 1, c + o + 1]]
      .filter(([rr, cc]) => rr >= 0 && cc >= 0 && cc < cols(s, rr));
  }
  const emptyRow = (s, r) => Array(cols(s, r)).fill(-1);
  const randomRow = (s, r) => Array.from({ length: cols(s, r) }, () => Math.floor(s.r() * s.colors));
  function ensureRows(s, n) { while (s.grid.length < n) s.grid.push(emptyRow(s, s.grid.length)); }
  const live = s => { const set = new Set(); s.grid.forEach(row => row.forEach(c => c >= 0 && set.add(c))); return [...set]; };
  function nextBubble(s) { const l = live(s); return l.length ? l[Math.floor(s.r() * l.length)] : 0; }

  function create(level, seed) {
    const s = { r: rng(seed), shift: 0, grid: [], colors: Math.min(6, 3 + Math.floor((level - 1) / 2)), misses: 0, score: 0, level };
    for (let r = 0; r < Math.min(8, 4 + Math.floor(level / 2)); r++) s.grid.push(randomRow(s, r));
    ensureRows(s, LOSE_ROW + 1);
    s.current = nextBubble(s); s.next = nextBubble(s);
    return s;
  }

  // Flies a bubble from the shooter at `angle` (radians from straight up). Returns the path and the cell it sticks to.
  function trace(s, angle) {
    let [x, y] = SHOOTER, vx = Math.sin(angle), vy = -Math.cos(angle);
    const path = [[x, y]], STEP = 0.05;
    for (let i = 0; i < 4000; i++) {
      x += vx * STEP; y += vy * STEP;
      if (x < R) { x = 2 * R - x; vx = -vx; path.push([R, y]); }
      if (x > W - R) { x = 2 * (W - R) - x; vx = -vx; path.push([W - R, y]); }
      let hit = y <= R;
      for (let r = 0; r < s.grid.length && !hit; r++) for (let c = 0; c < cols(s, r); c++) {
        if (s.grid[r][c] < 0) continue;
        const [bx, by] = pos(s, r, c);
        if ((bx - x) ** 2 + (by - y) ** 2 < 0.8 * 0.8) { hit = true; break; }
      }
      if (hit) { path.push([x, y]); return { path, cell: snap(s, x, y) }; }
    }
    return { path, cell: null };
  }

  // Nearest empty cell that touches the ceiling or another bubble.
  function snap(s, x, y) {
    let best = null, bd = Infinity;
    for (let r = 0; r < s.grid.length; r++) for (let c = 0; c < cols(s, r); c++) {
      if (s.grid[r][c] >= 0) continue;
      if (r > 0 && !neighbors(s, r, c).some(([rr, cc]) => at(s, rr, cc) >= 0)) continue;
      const [bx, by] = pos(s, r, c), d = (bx - x) ** 2 + (by - y) ** 2;
      if (d < bd) { bd = d; best = [r, c]; }
    }
    return best;
  }

  // Places a bubble; pops a same-colour group of 3+, then drops anything no longer hanging from the ceiling.
  function place(s, r, c, color) {
    s.grid[r][c] = color;
    const group = [[r, c]], seen = new Set([r + ',' + c]);
    for (let i = 0; i < group.length; i++) for (const [rr, cc] of neighbors(s, ...group[i])) {
      if (!seen.has(rr + ',' + cc) && at(s, rr, cc) === color) { seen.add(rr + ',' + cc); group.push([rr, cc]); }
    }
    const res = { popped: [], dropped: [], pushed: false };
    if (group.length >= 3) {
      res.popped = group.map(([rr, cc]) => [rr, cc, color]);
      for (const [rr, cc] of group) s.grid[rr][cc] = -1;
      const hang = new Set(), q = [];
      s.grid[0].forEach((v, cc) => { if (v >= 0) { hang.add('0,' + cc); q.push([0, cc]); } });
      while (q.length) for (const [rr, cc] of neighbors(s, ...q.pop())) {
        if (!hang.has(rr + ',' + cc) && at(s, rr, cc) >= 0) { hang.add(rr + ',' + cc); q.push([rr, cc]); }
      }
      s.grid.forEach((row, rr) => row.forEach((v, cc) => { if (v >= 0 && !hang.has(rr + ',' + cc)) { res.dropped.push([rr, cc, v]); row[cc] = -1; } }));
      s.score += res.popped.length * 10 + res.dropped.length * 20 * Math.max(1, res.dropped.length - 2);
      s.misses = 0;
    } else if (++s.misses >= MISSES) {
      s.misses = 0; pushRow(s); res.pushed = true;
    }
    s.current = s.next; s.next = nextBubble(s);
    if (!live(s).includes(s.current)) s.current = nextBubble(s);
    return res;
  }

  function pushRow(s) {
    s.shift ^= 1;
    s.grid.unshift(randomRow(s, 0));
    s.grid.length = LOSE_ROW + 1;
    s.grid.forEach((row, r) => { row.length = cols(s, r); for (let c = 0; c < row.length; c++) if (row[c] === undefined) row[c] = -1; });
  }

  const cleared = s => live(s).length === 0;
  const lost = s => s.grid[LOSE_ROW - 1].some(v => v >= 0) || s.grid[LOSE_ROW].some(v => v >= 0);
  const swap = s => { [s.current, s.next] = [s.next, s.current]; };

  const Logic = { W, H, R, ROW_H, LOSE_ROW, MISSES, SHOOTER, cols, pos, at, neighbors, create, trace, place, pushRow, cleared, lost, swap };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
