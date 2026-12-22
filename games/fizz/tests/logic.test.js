const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

function empty() { const s = L.create(1, 1); s.grid = s.grid.map(row => row.map(() => -1)); return s; }
const dist = (s, a, b) => Math.hypot(L.pos(s, ...a)[0] - L.pos(s, ...b)[0], L.pos(s, ...a)[1] - L.pos(s, ...b)[1]);

test('every hex neighbour is exactly one bubble away, on both row parities', () => {
  const s = empty();
  for (const shift of [0, 1]) {
    s.shift = shift;
    for (const cell of [[2, 3], [3, 3], [4, 0], [5, 6]])
      for (const n of L.neighbors(s, ...cell)) assert.ok(Math.abs(dist(s, cell, n) - 1) < 1e-9, `${cell} → ${n}`);
  }
});

test('three of a colour pop and orphaned bubbles drop', () => {
  const s = empty();
  s.grid[0][0] = 1; s.grid[0][1] = 1; s.grid[1][0] = 2; s.grid[2][0] = 3; // 2 and 3 hang only from the 1s
  const res = L.place(s, 0, 2, 1);
  assert.strictEqual(res.popped.length, 3);
  assert.deepStrictEqual(res.dropped.map(d => d.slice(0, 2)).sort(), [[1, 0], [2, 0]]);
  assert.ok(L.cleared(s));
});

test('a straight shot sticks under the bubble above it', () => {
  const s = empty();
  s.grid[0][4] = 0; s.grid[0][3] = 0;
  const { cell } = L.trace(s, 0);
  assert.ok(cell && cell[0] === 1, 'lands in row 1, got ' + cell);
  assert.ok(L.neighbors(s, ...cell).some(([r, c]) => s.grid[r][c] >= 0));
});

test('a wall shot bounces and stays inside', () => {
  const s = empty();
  const { path } = L.trace(s, 1.2);
  assert.ok(path.length > 2, 'bounced');
  assert.ok(path.every(([x]) => x >= L.R - 1e-9 && x <= L.W - L.R + 1e-9));
});

test('missing pushes a new row without moving existing bubbles sideways', () => {
  const s = L.create(1, 7);
  const before = L.pos(s, 0, 2), colour = s.grid[0][2];
  for (let i = 0; i < L.MISSES; i++) { s.grid[10][0] = -1; L.place(s, 10, 0, 99); s.grid[10][0] = -1; }
  assert.strictEqual(s.grid[1][2], colour);
  assert.strictEqual(L.pos(s, 1, 2)[0], before[0]);
  assert.strictEqual(s.grid[1].length, L.cols(s, 1));
});

test('levels are deterministic', () => {
  assert.deepStrictEqual(L.create(3, 9).grid, L.create(3, 9).grid);
});
