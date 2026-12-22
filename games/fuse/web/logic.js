// Fuse rules: pure, no DOM. Grid cells: 0 empty, 1 pillar, 2 crate. Positions are in tile units.
(function (root) {
  const W = 11, H = 13, FUSE = 2.2, FLAME = 0.5;
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  function rng(seed) { // mulberry32
    return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const idx = (x, y) => y * W + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const tile = m => [Math.round(m.x), Math.round(m.y)];
  const bombAt = (s, x, y) => s.bombs.find(b => b.x === x && b.y === y);
  const open = (s, x, y) => inside(x, y) && s.grid[idx(x, y)] === 0 && !bombAt(s, x, y);
  const mover = (x, y, speed) => ({ x, y, tx: x, ty: y, speed });

  function create(level, seed) {
    const r = rng(seed);
    const grid = [], loot = {};
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const pillar = x % 2 === 1 && y % 2 === 1, safe = x + y < 3;
      const crate = !pillar && !safe && r() < 0.5;
      grid.push(pillar ? 1 : crate ? 2 : 0);
      if (crate && r() < 0.22) loot[idx(x, y)] = r() < 0.5 ? 'bomb' : 'fire';
    }
    const s = { level, grid, loot, items: {}, bombs: [], flames: [], enemies: [], events: [], score: 0, dead: false, clear: false,
      player: Object.assign(mover(0, 0, 4), { max: 1, range: 2 }) };
    const free = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (grid[idx(x, y)] === 0 && x + y >= 7) free.push([x, y]);
    const n = Math.min(free.length, 2 + level);
    for (let i = 0; i < n; i++) {
      const [x, y] = free.splice(Math.floor(r() * free.length), 1)[0];
      s.enemies.push(Object.assign(mover(x, y, Math.min(3.2, 1.6 + level * 0.12)), { dir: 'left' }));
    }
    s.r = r;
    return s;
  }

  function dropBomb(s) {
    const p = s.player, [x, y] = tile(p);
    if (s.dead || bombAt(s, x, y) || s.bombs.length >= p.max) return false;
    s.bombs.push({ x, y, t: FUSE, range: p.range });
    s.events.push('drop');
    return true;
  }

  function explode(s, b) {
    s.bombs.splice(s.bombs.indexOf(b), 1);
    const cells = [[b.x, b.y]];
    for (const [dx, dy] of Object.values(DIRS)) {
      for (let k = 1; k <= b.range; k++) {
        const x = b.x + dx * k, y = b.y + dy * k;
        if (!inside(x, y) || s.grid[idx(x, y)] === 1) break;
        cells.push([x, y]);
        if (s.grid[idx(x, y)] === 2) {
          s.grid[idx(x, y)] = 0; s.score += 10;
          if (s.loot[idx(x, y)]) s.items[idx(x, y)] = s.loot[idx(x, y)];
          break;
        }
        const other = bombAt(s, x, y);
        if (other) { other.t = Math.min(other.t, 0.08); break; } // chain reaction
      }
    }
    for (const [x, y] of cells) s.flames.push({ x, y, t: FLAME });
    s.events.push({ boom: b, cells });
  }

  // Grid-locked movement: at a tile centre pick the next tile, then glide to it.
  function walk(s, m, dir, dt) {
    if (m.x === m.tx && m.y === m.ty && dir) {
      const [dx, dy] = DIRS[dir];
      if (open(s, m.x + dx, m.y + dy)) { m.tx = m.x + dx; m.ty = m.y + dy; }
    }
    const step = m.speed * dt;
    m.x = Math.abs(m.tx - m.x) <= step ? m.tx : m.x + Math.sign(m.tx - m.x) * step;
    m.y = Math.abs(m.ty - m.y) <= step ? m.ty : m.y + Math.sign(m.ty - m.y) * step;
  }

  function enemyDir(s, e) {
    const ok = Object.keys(DIRS).filter(d => open(s, e.x + DIRS[d][0], e.y + DIRS[d][1]));
    if (!ok.length) return null;
    if (ok.includes(e.dir) && s.r() < 0.75) return e.dir;
    return (e.dir = ok[Math.floor(s.r() * ok.length)]);
  }

  const burning = (s, x, y) => s.flames.some(f => f.x === x && f.y === y);

  function tick(s, dt, dir) {
    if (s.dead || s.clear) return;
    for (const b of s.bombs.slice()) if ((b.t -= dt) <= 0 && s.bombs.includes(b)) explode(s, b);
    s.flames = s.flames.filter(f => (f.t -= dt) > 0);
    const p = s.player;
    walk(s, p, dir, dt);
    const [px, py] = tile(p);
    const item = s.items[idx(px, py)];
    if (item) { delete s.items[idx(px, py)]; if (item === 'bomb') p.max++; else p.range++; s.events.push({ item }); }
    for (const e of s.enemies) { if (e.x === e.tx && e.y === e.ty) enemyDir(s, e); walk(s, e, e.dir, dt); }
    const before = s.enemies.length;
    s.enemies = s.enemies.filter(e => { const [x, y] = tile(e); if (burning(s, x, y)) { s.events.push({ kill: [e.x, e.y] }); return false; } return true; });
    s.score += (before - s.enemies.length) * 100;
    if (burning(s, px, py) || s.enemies.some(e => Math.hypot(e.x - p.x, e.y - p.y) < 0.6)) { s.dead = true; s.events.push('die'); return; }
    if (!s.enemies.length) { s.clear = true; s.events.push('clear'); }
  }

  const Logic = { W, H, FUSE, DIRS, idx, create, dropBomb, tick };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
