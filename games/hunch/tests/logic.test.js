const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');
const W = require('../web/words.js');

test('score handles repeated letters', () => {
  assert.deepStrictEqual(L.score('crane', 'crane'), ['hit', 'hit', 'hit', 'hit', 'hit']);
  assert.deepStrictEqual(L.score('speed', 'abide'), ['miss', 'miss', 'near', 'miss', 'near']);
  // repeated letters: exact hits are matched first, the rest by what is left
  assert.deepStrictEqual(L.score('llama', 'hello'), ['near', 'near', 'miss', 'miss', 'miss']);
  assert.deepStrictEqual(L.score('hollo', 'hello'), ['hit', 'miss', 'hit', 'hit', 'hit']);
  assert.deepStrictEqual(L.score('eerie', 'there'), ['near', 'miss', 'near', 'miss', 'hit']);
});

test('keyboard keeps the best state', () => {
  const k = L.keyStates(['llama', 'hello'], 'hello');
  assert.strictEqual(k.l, 'hit');
  assert.strictEqual(k.a, 'miss');
  assert.strictEqual(k.h, 'hit');
});

test('status and results', () => {
  assert.strictEqual(L.status(['crane'], 'hello'), 'playing');
  assert.strictEqual(L.status(['crane', 'hello'], 'hello'), 'won');
  assert.strictEqual(L.status(Array(6).fill('crane'), 'hello'), 'lost');
  assert.deepStrictEqual(L.addResult(null, ['a', 'b'], true), [0, 1, 0, 0, 0, 0]);
  assert.deepStrictEqual(L.addResult([0, 1, 0, 0, 0, 0], ['a'], false), [0, 1, 0, 0, 0, 0]);
  assert.strictEqual(L.grid(['crane', 'hello'], 'hello'), '....N\nHHHHH');
});

test('word lists', () => {
  const D = L.make(W);
  assert.ok(D.answers.length > 1500, 'enough answers for years of dailies');
  assert.ok(D.answers.every(w => /^[a-z]{5}$/.test(w)));
  assert.strictEqual(new Set(D.answers).size, D.answers.length, 'no duplicate answers');
  for (const w of ['hello', 'crane', 'about', 'pizza']) assert.ok(D.isWord(w), w);
  for (const w of ['xxxxx', 'aeiou', 'hell']) assert.ok(!D.isWord(w), w);
  assert.ok(D.answers.every(D.isWord));
  for (const w of ['bitch', 'penis']) assert.ok(!D.answers.includes(w));
  assert.strictEqual(L.dailyIndex(D.answers, D.answers.length + 3), 3);
  assert.strictEqual(L.dailyIndex(D.answers, -1), D.answers.length - 1);
});
