const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

test('rotate turns pipe ends clockwise', () => {
  assert.strictEqual(L.rotate(1, 1), 2);   // N → E
  assert.strictEqual(L.rotate(8, 1), 1);   // W → N
  assert.strictEqual(L.rotate(5, 1), 10);  // N-S straight → E-W
  assert.strictEqual(L.rotate(3, 4), 3);
});

test('levels are deterministic, scrambled, and unscrambling powers every tile', () => {
  for (const level of [1, 4, 9, 20, 40]) {
    const p = L.generate(level);
    assert.deepStrictEqual(p, L.generate(level));
    assert.ok(!L.isSolved(p));
    assert.ok(L.lamps(p).length >= 2);
    for (const t of p.tiles) { assert.ok(t.m > 0); t.r = 0; }
    assert.ok(L.isSolved(p));
  }
});

test('a lone pipe pointing away powers nothing else', () => {
  const p = { w: 2, h: 1, src: 0, tiles: [{ m: 2, r: 0 }, { m: 2, r: 0 }] };
  assert.strictEqual(L.powered(p).size, 1);
  p.tiles[1].r = 2;
  assert.strictEqual(L.powered(p).size, 2);
});
