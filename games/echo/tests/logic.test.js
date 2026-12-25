const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

test('sequence is deterministic per seed, prefix-stable, in range, no triple repeats', () => {
  assert.deepStrictEqual(L.sequence(42, 50), L.sequence(42, 50));
  assert.notDeepStrictEqual(L.sequence(42, 50), L.sequence(43, 50));
  assert.deepStrictEqual(L.sequence(7, 10), L.sequence(7, 30).slice(0, 10));
  const s = L.sequence(1, 500);
  assert.ok(s.every(p => p >= 0 && p < L.PADS && Number.isInteger(p)));
  for (let i = 2; i < s.length; i++) assert.ok(!(s[i] === s[i - 1] && s[i] === s[i - 2]));
  for (let p = 0; p < L.PADS; p++) assert.ok(s.filter(x => x === p).length > 80, 'every pad shows up');
});

test('daily seed comes from the local date: same day same sequence, next day differs', () => {
  assert.strictEqual(L.dateKey(new Date(2026, 11, 25, 9)), '2026-12-25');
  assert.strictEqual(L.dateKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.strictEqual(L.dateKey(new Date(2026, 11, 25, 0, 1)), L.dateKey(new Date(2026, 11, 25, 23, 59)));
  const a = L.dailySeed('2026-12-25');
  assert.strictEqual(a, L.dailySeed('2026-12-25'));
  assert.notStrictEqual(a, L.dailySeed('2026-12-26'));
  assert.deepStrictEqual(L.sequence(a, 20), L.sequence(L.dailySeed('2026-12-25'), 20));
  assert.notDeepStrictEqual(L.sequence(a, 20), L.sequence(L.dailySeed('2026-12-26'), 20));
});

test('classic and daily check input in order', () => {
  const seq = [2, 0, 3, 1];
  for (const mode of ['classic', 'daily', 'chaos']) {
    assert.strictEqual(L.check(seq, 3, mode, 0, 2), 'ok');
    assert.strictEqual(L.check(seq, 3, mode, 1, 0), 'ok');
    assert.strictEqual(L.check(seq, 3, mode, 2, 3), 'done');
    assert.strictEqual(L.check(seq, 3, mode, 1, 3), 'wrong');
  }
  assert.strictEqual(L.check(seq, 1, 'classic', 0, 2), 'done');
});

test('reverse expects the round backwards', () => {
  const seq = [2, 0, 3, 1];
  assert.strictEqual(L.check(seq, 3, 'reverse', 0, 2), 'wrong');
  assert.strictEqual(L.check(seq, 3, 'reverse', 0, 3), 'ok');
  assert.strictEqual(L.check(seq, 3, 'reverse', 1, 0), 'ok');
  assert.strictEqual(L.check(seq, 3, 'reverse', 2, 2), 'done');
  assert.strictEqual(L.expected(seq, 4, 'reverse', 0), 1);
});

test('chaos maps a tapped slot to the pad living there, and swaps move every pad', () => {
  assert.strictEqual(L.padAt(L.IDENTITY, 2), 2);
  const layout = [3, 0, 1, 2]; // slot 0 now holds pad 3
  assert.strictEqual(L.padAt(layout, 0), 3);
  assert.strictEqual(L.check([3, 1], 2, 'chaos', 0, L.padAt(layout, 0)), 'ok');
  assert.strictEqual(L.check([3, 1], 2, 'chaos', 1, L.padAt(layout, 2)), 'done');
  assert.strictEqual(L.check([3, 1], 2, 'chaos', 1, L.padAt(layout, 1)), 'wrong');
  const r = L.rng(9);
  let cur = L.IDENTITY;
  for (let i = 0; i < 50; i++) {
    const next = L.shuffleLayout(cur, r);
    assert.deepStrictEqual(next.slice().sort(), [0, 1, 2, 3]);
    assert.ok(next.every((p, s) => p !== cur[s]));
    cur = next;
  }
  assert.deepStrictEqual([1, 2, 3, 4, 5, 7, 10].filter(n => L.swapsBefore('chaos', n)), [4, 7, 10]);
  assert.ok(!L.swapsBefore('classic', 4));
});

test('scoring: bests per mode, daily best resets each day, milestones every 5', () => {
  let b = {};
  ({ bests: b } = L.recordBest(b, 'classic', 7, '2026-12-25'));
  let r = L.recordBest(b, 'classic', 5, '2026-12-25');
  assert.ok(!r.isNew); assert.strictEqual(L.bestFor(r.bests, 'classic'), 7);
  r = L.recordBest(b, 'reverse', 3, '2026-12-25');
  assert.ok(r.isNew); b = r.bests;
  assert.strictEqual(L.bestFor(b, 'reverse'), 3);
  assert.strictEqual(L.bestFor(b, 'chaos'), 0);
  ({ bests: b } = L.recordBest(b, 'daily', 9, '2026-12-25'));
  assert.strictEqual(L.bestFor(b, 'daily', '2026-12-25'), 9);
  assert.strictEqual(L.bestFor(b, 'daily', '2026-12-26'), 0);
  assert.ok(L.recordBest(b, 'daily', 1, '2026-12-26').isNew);
  assert.ok(!L.recordBest(b, 'classic', 0, '2026-12-25').isNew);
  assert.deepStrictEqual([0, 4, 5, 9, 10, 15].map(L.isMilestone), [false, false, true, false, true, true]);
});

test('playback speeds up with the round and stops at a floor', () => {
  let prev = L.timing(1);
  for (let r = 2; r < 60; r++) {
    const t = L.timing(r);
    assert.ok(t.on <= prev.on && t.gap <= prev.gap);
    prev = t;
  }
  assert.ok(L.timing(10).on < L.timing(1).on);
  assert.deepStrictEqual(L.timing(1000), { on: 200, gap: 70 });
});
