const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');
const D = L.make(require('../web/words.js'));

test('points and pangrams', () => {
  const p = 'acehilm'; // centre a; petals c e h i l m
  assert.strictEqual(L.points('each', p), 1);
  assert.strictEqual(L.points('camel', p), 5);
  assert.ok(L.isPangram('michael', 'michael'));
  assert.strictEqual(L.points('michael', 'acehilm'), 7 + 7);
});

test('check rejects with reasons', () => {
  const p = D.puzzles[0], { answers } = L.solve(D, p);
  assert.ok(answers.length >= 20 && answers.length <= 60, `answers ${answers.length}`);
  assert.deepStrictEqual(L.check(D, p, answers, [], 'abc').why, 'short');
  const noCentre = [...p.slice(1, 5)].join('');
  assert.strictEqual(L.check(D, p, answers, [], noCentre).why, 'center');
  const outside = 'abcdefghijklmnopqrstuvwxyz'.split('').find(ch => !p.includes(ch));
  assert.strictEqual(L.check(D, p, answers, [], p[0] + outside + p[0] + p[0]).why, 'letters');
  const w = answers[0];
  assert.ok(L.check(D, p, answers, [], w).ok);
  assert.strictEqual(L.check(D, p, answers, [w], w).why, 'dup');
  assert.strictEqual(L.check(D, p, answers, [], p[0].repeat(4)).why, 'word');
});

test('every puzzle is well formed', () => {
  assert.strictEqual(D.puzzles.length, 1500);
  for (const p of D.puzzles.slice(0, 200)) {
    assert.strictEqual(new Set(p).size, 7, p);
    assert.ok(!p.includes('s'));
    const { answers, max } = L.solve(D, p);
    assert.ok(answers.length >= 20 && answers.length <= 60, p);
    assert.ok(answers.some(w => L.isPangram(w, p)), 'has a pangram: ' + p);
    assert.ok(max > answers.length);
  }
});

test('ranks', () => {
  assert.strictEqual(L.rank(0, 100), 0);
  assert.strictEqual(L.rank(32, 100), L.GOAL);
  assert.strictEqual(L.rank(500, 100), L.RANKS.length - 1);
  assert.strictEqual(L.nextAt(0, 100), 4);
  assert.strictEqual(L.nextAt(L.RANKS.length - 1, 100), null);
  assert.strictEqual(L.score(['each', 'camel'], 'acehilm'), 6);
});

test('hints and shuffle', () => {
  assert.deepStrictEqual(L.hints(['tool', 'toad', 'goat'], ['toad']), { to: 1, go: 1 });
  const s = L.shufflePetals(['a', 'b', 'c', 'd', 'e', 'f']);
  assert.deepStrictEqual(s.slice().sort(), ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.strictEqual(L.dailyPuzzle(D, 1500), D.puzzles[0]);
});
