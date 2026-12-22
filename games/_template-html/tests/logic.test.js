const test = require('node:test');
const assert = require('node:assert');
const Logic = require('../web/logic.js');

test('score falls with reaction time and is 0 after the deadline', () => {
  assert.strictEqual(Logic.scoreFor(0), 100);
  assert.ok(Logic.scoreFor(800) < 100 && Logic.scoreFor(800) > 10);
  assert.strictEqual(Logic.scoreFor(Logic.ROUND_MS), 0);
});

test('rounds speed up but never below 600 ms', () => {
  assert.ok(Logic.roundMs(5) < Logic.roundMs(0));
  assert.strictEqual(Logic.roundMs(1000), 600);
});
