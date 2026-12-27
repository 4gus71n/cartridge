const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

function seeded(s) { return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648); }

test('stages go colour → shape → both', () => {
  assert.equal(L.stageFor(0), 'color');
  assert.equal(L.stageFor(L.STAGE_LEN), 'shape');
  assert.equal(L.stageFor(2 * L.STAGE_LEN), 'both');
  assert.equal(L.stageFor(500), 'both');
});

test('every round has exactly one matching food and no duplicates', () => {
  const rng = seeded(7);
  let prev = null;
  for (let fed = 0; fed < 300; fed++) {
    const r = L.makeRound(fed, rng, prev);
    assert.equal(r.foods.length, L.foodCount(fed));
    assert.equal(r.foods.filter(f => L.matches(f, r.want, r.stage)).length, 1, `fed ${fed}`);
    assert.equal(new Set(r.foods.map(f => f.color + f.shape)).size, r.foods.length);
    if (prev && r.stage === L.stageFor(fed - 1)) assert.notDeepEqual(r.want, prev);
    prev = r.want;
  }
});

test('colour rounds differ only by colour, shape rounds only by shape', () => {
  const c = L.makeRound(0, seeded(1));
  assert.ok(c.foods.every(f => f.shape === 'circle'));
  assert.equal(new Set(c.foods.map(f => f.color)).size, c.foods.length);
  const s = L.makeRound(L.STAGE_LEN, seeded(2));
  assert.ok(s.foods.every(f => f.color === 'cookie'));
});

test('both rounds include a same-colour and a same-shape decoy', () => {
  const r = L.makeRound(2 * L.STAGE_LEN, seeded(3));
  const decoys = r.foods.filter(f => !L.matches(f, r.want, 'both'));
  assert.ok(decoys.some(f => f.color === r.want.color));
  assert.ok(decoys.some(f => f.shape === r.want.shape));
});

test('resume starts at the beginning of the reached stage', () => {
  assert.equal(L.resumeFed(0), 0);
  assert.equal(L.resumeFed(5), 0);
  assert.equal(L.resumeFed(L.STAGE_LEN + 3), L.STAGE_LEN);
  assert.equal(L.resumeFed(999), 2 * L.STAGE_LEN);
  assert.equal(L.resumeFed(NaN), 0);
});
