const test = require('node:test');
const assert = require('node:assert');
const D = require('./daily.js');

test('dates and seeds', () => {
  assert.strictEqual(D.dayIndex('2026-01-01'), 0);
  assert.strictEqual(D.dayIndex('2027-01-01'), 365);
  assert.strictEqual(D.addDays('2026-03-01', -1), '2026-02-28');
  assert.strictEqual(D.dateKey(new Date(2026, 11, 5)), '2026-12-05');
  assert.strictEqual(D.seed('a', 'x'), D.seed('a', 'x'));
  assert.notStrictEqual(D.seed('a', '2026-01-01'), D.seed('a', '2026-01-02'));
  const r = D.rng(7), r2 = D.rng(7);
  for (let i = 0; i < 5; i++) { const v = r(); assert.ok(v >= 0 && v < 1); assert.strictEqual(v, r2()); }
  assert.deepStrictEqual(D.shuffle([1, 2, 3, 4], D.rng(1)).sort(), [1, 2, 3, 4]);
});

test('streaks', () => {
  let s = D.record(null, '2026-05-01', true);
  s = D.record(s, '2026-05-01', true);                     // same day counts once
  assert.deepStrictEqual([s.played, s.wins, s.streak], [1, 1, 1]);
  s = D.record(s, '2026-05-02', true);
  assert.strictEqual(s.streak, 2);
  assert.strictEqual(D.liveStreak(s, '2026-05-03'), 2);    // still alive the next day
  assert.strictEqual(D.liveStreak(s, '2026-05-04'), 0);
  s = D.record(s, '2026-05-04', true);                     // gap → restart
  assert.deepStrictEqual([s.streak, s.best], [1, 2]);
  s = D.record(s, '2026-05-05', false);
  assert.deepStrictEqual([s.played, s.wins, s.streak, s.best], [4, 3, 0, 2]);
});
