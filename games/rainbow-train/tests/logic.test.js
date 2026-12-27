const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

test('trains cycle balloon, number, letter and are deterministic', () => {
  assert.deepStrictEqual([0, 1, 2, 3].map(L.modeFor), ['balloon', 'number', 'letter', 'balloon']);
  assert.deepStrictEqual(L.makeTrain(7), L.makeTrain(7));
  assert.strictEqual(L.makeTrain(0).cars.length, 3);
  assert.strictEqual(L.makeTrain(5).cars.length, 4);
});

test('every wagon has exactly one matching pot, pots have distinct colours and labels', () => {
  for (let n = 0; n < 200; n++) {
    const t = L.makeTrain(n);
    assert.ok(t.pots.length <= 6);
    assert.strictEqual(new Set(t.pots.map(p => p.color)).size, t.pots.length, 'colours distinct, train ' + n);
    if (t.mode !== 'balloon') {
      assert.strictEqual(new Set(t.cars.map(c => c.label)).size, t.cars.length, 'wagon labels distinct');
      assert.strictEqual(new Set(t.pots.map(p => p.label)).size, t.pots.length, 'pot labels distinct');
      assert.ok(t.pots.length > t.cars.length || t.pots.length === 6, 'decoys present');
    }
    for (const car of t.cars) assert.strictEqual(t.pots.filter(p => L.matches(t, p, car)).length, 1, 'train ' + n);
  }
});

test('wrong pot leaves the wagon grey, right pot paints it, hint solves the train', () => {
  const t = L.makeTrain(1);
  const h = L.hint(t), wrong = t.pots.findIndex((p, i) => i !== h.pi);
  assert.strictEqual(L.paint(t, wrong, h.ci), 'wrong');
  assert.strictEqual(t.cars[h.ci].color, null);
  assert.strictEqual(L.paint(t, h.pi, h.ci), 'ok');
  assert.strictEqual(t.cars[h.ci].color, t.pots[h.pi].color);
  assert.strictEqual(L.paint(t, h.pi, h.ci), 'already');
  for (let k; (k = L.hint(t));) assert.strictEqual(L.paint(t, k.pi, k.ci), 'ok');
  assert.ok(L.complete(t));
});
