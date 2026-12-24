const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

test('moves only onto an empty tube or the same colour, never into a full tube', () => {
  const s = [[0, 1], [1], [], [0, 0, 0, 1]];
  assert.ok(L.canMove(s, 0, 1));
  assert.ok(L.canMove(s, 0, 2));
  assert.ok(!L.canMove(s, 1, 0) === false); // 1 onto 1: allowed
  assert.ok(!L.canMove(s, 0, 3)); // full
  assert.ok(!L.canMove(s, 2, 0)); // empty source
  assert.deepStrictEqual(L.move(s, 0, 1), [[0], [1, 1], [], [0, 0, 0, 1]]);
  assert.deepStrictEqual(s[0], [0, 1], 'move must not mutate');
});

test('levels are deterministic, solvable, and the solution really solves them', () => {
  for (const level of [1, 2, 5, 10, 20]) {
    const s = L.generate(level);
    assert.deepStrictEqual(s, L.generate(level));
    assert.strictEqual(s.length, L.colorsFor(level) + 2);
    let st = s;
    for (const [a, b] of L.solve(s)) { assert.ok(L.canMove(st, a, b)); st = L.move(st, a, b); }
    assert.ok(L.isSolved(st));
  }
});

test('level 1 is a 3-colour tutorial, then difficulty jumps and caps at 10', () => {
  assert.strictEqual(L.colorsFor(1), 3);
  assert.ok(L.colorsFor(2) >= 7);
  assert.strictEqual(L.colorsFor(500), 10);
});
