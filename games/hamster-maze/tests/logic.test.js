const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

test('mazes are deterministic, bordered, and grow with the level', () => {
  assert.deepStrictEqual(L.create(3).grid, L.create(3).grid);
  let prev = 0;
  for (let lv = 1; lv <= 30; lv++) {
    const m = L.create(lv);
    assert.ok(m.W * m.H >= prev, 'never shrinks');
    prev = m.W * m.H;
    for (let x = 0; x < m.W; x++) assert.ok(m.grid[0][x] && m.grid[m.H - 1][x]);
    for (let y = 0; y < m.H; y++) assert.ok(m.grid[y][0] && m.grid[y][m.W - 1]);
  }
  assert.strictEqual(L.create(1).W, 9);
  assert.ok(L.create(12).H > L.create(2).H);
});

test('exit and every seed are reachable from the start', () => {
  for (let lv = 1; lv <= 30; lv++) {
    const m = L.create(lv);
    assert.ok(L.path(m, m.start, m.exit), 'exit reachable, level ' + lv);
    assert.ok(m.seeds.length >= 3);
    for (const s of m.seeds) assert.ok(L.path(m, m.start, s), 'seed reachable');
  }
});

test('taps: near floor walks, wall snaps to floor, far is ignored', () => {
  const m = L.create(1);
  const r = L.tap(m, 3.5, 1.5);
  assert.ok(r.path && r.path.length >= 1, JSON.stringify(r));
  assert.strictEqual(L.tap(m, 0.5, 0.5).miss, undefined, 'corner wall snaps to the start area');
  const big = L.create(20);
  assert.strictEqual(L.tap(big, big.exit.x + 0.5, big.exit.y + 0.5).miss, 'far');
  for (const k of L.reachable(m)) {
    const x = k % m.W, y = (k / m.W) | 0;
    assert.ok(L.tap(m, x + 0.5, y + 0.5).path, 'every glowing tile is tappable');
  }
});

test('a bot tapping glowing tiles always gets home and collects seeds on its path', () => {
  for (let lv = 1; lv <= 20; lv++) {
    const m = L.create(lv), seeds = m.seeds.length;
    let won = false, taps = 0;
    while (!won && taps++ < 500) {
      const full = L.path(m, m.pos, m.exit), glow = L.reachable(m);
      const target = [...full].reverse().find(p => glow.has(p.y * m.W + p.x));
      const r = L.tap(m, target.x + 0.5, target.y + 0.5);
      for (const p of r.path) if (L.step(m, p).includes('exit')) won = true;
    }
    assert.ok(won, 'won level ' + lv);
    assert.strictEqual(m.got + m.seeds.length, seeds);
  }
});
