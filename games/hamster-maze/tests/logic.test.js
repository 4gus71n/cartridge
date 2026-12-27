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

test('home is a dead end at the end of a hallway', () => {
  for (let lv = 1; lv <= 40; lv++) {
    const m = L.create(lv);
    assert.strictEqual(L.neighbours(m.grid, m.exit.x, m.exit.y).length, 1, 'level ' + lv);
    assert.ok(L.path(m, m.start, m.exit).length >= 6, 'home is not next to the start');
  }
});

test('taps go anywhere: floor walks there, hedge snaps to the nearest path tile', () => {
  const big = L.create(20);
  const r = L.tap(big, big.exit.x + 0.5, big.exit.y + 0.5);
  assert.deepStrictEqual(r.path[r.path.length - 1], big.exit, 'far tap walks all the way');
  const w = L.tap(big, 0.2, 0.2);
  assert.ok(!big.grid[w.y][w.x] && w.path, 'corner hedge snaps to floor');
});

test('a bot tapping home wins every level and keeps seed count', () => {
  for (let lv = 1; lv <= 20; lv++) {
    const m = L.create(lv), seeds = m.seeds.length;
    const r = L.tap(m, m.exit.x + 0.5, m.exit.y + 0.5);
    let won = false;
    for (const p of r.path) if (L.step(m, p).includes('exit')) won = true;
    assert.ok(won, 'won level ' + lv);
    assert.strictEqual(m.got + m.seeds.length, seeds);
  }
});
