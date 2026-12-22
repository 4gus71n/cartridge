// Circuit rules: pure, no DOM. Tile mask bits: N=1 E=2 S=4 W=8. A tile = { m: base mask, r: quarter turns }.
(function (root) {
  const DIRS = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]]; // dx, dy, bit, opposite bit
  function rng(seed) { // mulberry32
    return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const rotate = (m, r) => { r &= 3; return ((m << r) | (m >> (4 - r))) & 15; };
  const mask = tile => rotate(tile.m, tile.r);
  const degree = m => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1);
  const sizeFor = level => [Math.min(7, 4 + Math.floor(level / 4)), Math.min(10, 5 + Math.floor(level / 3))];

  // Indices of tiles connected to the source through matching pipe ends.
  function powered(p) {
    const on = new Set([p.src]), q = [p.src];
    while (q.length) {
      const i = q.pop(), x = i % p.w, y = (i / p.w) | 0, m = mask(p.tiles[i]);
      for (const [dx, dy, bit, opp] of DIRS) {
        const nx = x + dx, ny = y + dy, j = ny * p.w + nx;
        if (!(m & bit) || nx < 0 || ny < 0 || nx >= p.w || ny >= p.h || on.has(j)) continue;
        if (mask(p.tiles[j]) & opp) { on.add(j); q.push(j); }
      }
    }
    return on;
  }
  const isSolved = p => powered(p).size === p.tiles.length;
  const lamps = p => p.tiles.map((t, i) => i).filter(i => i !== p.src && degree(p.tiles[i].m) === 1);

  // Random spanning tree (randomised Prim) from the centre, then every tile scrambled. Same level → same puzzle.
  function generate(level) {
    const r = rng(level * 104729);
    const [w, h] = sizeFor(level);
    const tiles = Array.from({ length: w * h }, () => ({ m: 0, r: 0 }));
    const src = ((h / 2) | 0) * w + ((w / 2) | 0);
    const inTree = new Set([src]), frontier = [src];
    while (frontier.length) {
      const fi = Math.floor(r() * frontier.length), i = frontier[fi], x = i % w, y = (i / w) | 0;
      const opts = DIRS.filter(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < w && ny < h && !inTree.has(ny * w + nx); });
      if (!opts.length) { frontier.splice(fi, 1); continue; }
      const [dx, dy, bit, opp] = opts[Math.floor(r() * opts.length)], j = (y + dy) * w + x + dx;
      tiles[i].m |= bit; tiles[j].m |= opp; inTree.add(j); frontier.push(j);
    }
    const p = { w, h, src, tiles };
    do { for (const t of tiles) t.r = Math.floor(r() * 4); } while (isSolved(p));
    return p;
  }

  const Logic = { rotate, mask, degree, sizeFor, powered, isSolved, lamps, generate };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
