const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

// An empty board with no enemies, so each test places exactly what it needs.
function blank() {
  const s = L.create(1, 1);
  s.grid = s.grid.map((c, i) => (c === 1 ? 1 : 0)); s.loot = {};
  s.enemies = [{ x: 10, y: 12, tx: 10, ty: 12, speed: 0, dir: 'left' }]; // parked far away so the level isn't instantly clear
  return s;
}
const run = (s, secs, dir) => { for (let i = 0; i < secs * 60; i++) L.tick(s, 1 / 60, dir); };

test('start corner is always free and enemies spawn away from it', () => {
  for (let lv = 1; lv < 8; lv++) {
    const s = L.create(lv, lv);
    assert.strictEqual(s.grid[0] + s.grid[1] + s.grid[L.W], 0);
    assert.ok(s.enemies.every(e => e.x + e.y >= 7));
  }
});

test('the blast stops at pillars and at the first crate it destroys', () => {
  const s = blank();
  s.player.x = s.player.tx = 0; s.player.y = s.player.ty = 2;
  s.grid[L.idx(2, 2)] = 2; s.grid[L.idx(3, 2)] = 2;
  s.player.range = 5;
  L.dropBomb(s);
  s.player.x = s.player.tx = 4; s.player.y = s.player.ty = 0; // step out of the way by hand
  run(s, L.FUSE + 0.05);
  assert.strictEqual(s.grid[L.idx(2, 2)], 0, 'first crate destroyed');
  assert.strictEqual(s.grid[L.idx(3, 2)], 2, 'second crate shielded');
  assert.ok(!s.dead);
});

test('bombs chain and the chain blast kills enemies', () => {
  const s = blank();
  s.player.x = s.player.tx = 6;
  s.bombs.push({ x: 0, y: 0, t: 0.1, range: 2 }, { x: 2, y: 0, t: 99, range: 2 });
  s.enemies.push({ x: 4, y: 0, tx: 4, ty: 0, speed: 0, dir: 'left' });
  run(s, 0.4);
  assert.strictEqual(s.bombs.length, 0, 'second bomb chained');
  assert.strictEqual(s.enemies.length, 1, 'enemy in the chain blast died');
  assert.ok(!s.dead);
});

test('standing on your own bomb when it blows kills you', () => {
  const s = blank();
  L.dropBomb(s);
  run(s, L.FUSE + 0.1);
  assert.ok(s.dead);
});

test('moving onto a pillar is blocked, open tiles are walked', () => {
  const s = blank();
  run(s, 0.5, 'right');
  assert.strictEqual(Math.round(s.player.x), 2);
  s.player.x = s.player.tx = 1; s.player.y = s.player.ty = 0;
  run(s, 0.5, 'down');
  assert.strictEqual(s.player.y, 0, 'pillar at 1,1');
});

test('picking up items grows bombs and range; killing all enemies clears', () => {
  const s = blank();
  s.items[L.idx(1, 0)] = 'fire'; s.items[L.idx(2, 0)] = 'bomb';
  s.enemies = [{ x: 10, y: 12, tx: 10, ty: 12, speed: 0, dir: 'left' }];
  run(s, 0.6, 'right');
  assert.strictEqual(s.player.range, 3);
  assert.strictEqual(s.player.max, 2);
  s.enemies = [];
  L.tick(s, 0.01);
  assert.ok(s.clear);
});
