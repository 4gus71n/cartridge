const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

const W = 98, TOP = 14, BOTTOM = 150, FROM = [40, 190];

test('difficulty starts tiny (numbers 1-3, 3 bubbles) and grows; colour levels appear', () => {
  assert.deepStrictEqual(L.levelSpec(1), { mode: 'num', kinds: 3, count: 3 });
  assert.strictEqual(L.levelSpec(3).mode, 'color');
  for (let n = 1; n < 40; n++) {
    const a = L.levelSpec(n), b = L.levelSpec(n + 1);
    assert.ok(b.count >= a.count && a.kinds <= 6 && a.count <= 14, 'level ' + n);
  }
  assert.ok([10, 11, 12].some(n => L.levelSpec(n).mode === 'color'));
});

test('levels use every kind, stay in the area, never overlap', () => {
  for (const [w, top, bottom] of [[W, TOP, BOTTOM], [110, 14, 87], [130, 14, 220]]) {
    for (let lv = 1; lv <= 15; lv++) for (let seed = 0; seed < 20; seed++) {
      const { bubbles } = L.makeLevel(lv, seed, w, top, bottom), spec = L.levelSpec(lv);
      assert.strictEqual(bubbles.length, spec.count);
      for (let k = 1; k <= spec.kinds; k++) assert.ok(bubbles.some(b => b.k === k));
      bubbles.forEach((b, i) => {
        assert.ok(b.x - L.R >= 0 && b.x + L.R <= w && b.y - L.R >= top - L.R && b.y <= bottom);
        bubbles.slice(i + 1).forEach(o => assert.ok(Math.hypot(b.x - o.x, b.y - o.y) >= 2 * L.R + 2, 'overlap'));
      });
    }
  }
});

test('the loaded ball always matches a bubble on screen', () => {
  const r = L.rng(5);
  for (let i = 0; i < 200; i++) {
    const { bubbles } = L.makeLevel(1 + i % 12, i, W, TOP, BOTTOM);
    const left = bubbles.slice(0, 1 + i % bubbles.length);
    const k = L.pickBall(left, r); assert.ok(left.some(b => b.k === k));
  }
  assert.strictEqual(L.pickBall([]), 0);
});

test('tapping a bubble aims at it; tapping by the machine aims at a match', () => {
  const bubbles = [{ x: 20, y: 40, k: 1 }, { x: 70, y: 60, k: 2 }];
  assert.deepStrictEqual(L.aimFor(bubbles, 1, 73, 64, BOTTOM), { x: 70, y: 60, target: 1 });
  assert.strictEqual(L.aimFor(bubbles, 2, 50, 200, BOTTOM).target, 1);
  assert.strictEqual(L.aimFor(bubbles, 1, 50, 100, BOTTOM).target, -1);
  assert.ok(Math.abs(L.aimAngle(FROM, [FROM[0], 0])) < 1e-9);
  assert.strictEqual(L.aimAngle(FROM, [200, FROM[1] + 50]), 1.25);
});

function fly(ball, bubbles, w = W) {
  const through = [];
  for (let t = 0; t < 600; t++) {
    const r = L.step(ball, bubbles, 1 / 60, w);
    through.push(...r.through);
    if (r.popped >= 0 || r.gone) return { ...r, through };
  }
  throw new Error('ball never left');
}

test('a matching ball pops; a different one passes through and flies away', () => {
  const bubbles = [{ x: 40, y: 100, k: 3 }, { x: 40, y: 40, k: 2 }];
  const a = fly(L.launch(FROM, 0, 2), bubbles);
  assert.strictEqual(a.popped, 1);
  assert.deepStrictEqual(a.through, [0]);
  const b = fly(L.launch(FROM, 0, 5), bubbles);
  assert.strictEqual(b.popped, -1); assert.ok(b.gone); assert.deepStrictEqual(b.through, [0, 1]);
  assert.ok(fly(L.launch(FROM, -1.25, 6), [], 98).gone, 'shallow shots bounce off walls and still leave');
});

test('a bot that taps a matching bubble clears every level (never stuck)', () => {
  for (let lv = 1; lv <= 15; lv++) {
    const s = L.makeLevel(lv, lv * 7, W, TOP, BOTTOM), r = L.rng(lv);
    let shots = 0;
    while (s.bubbles.length) {
      assert.ok(++shots < 100, 'stuck on level ' + lv);
      const ball = L.pickBall(s.bubbles, r);
      const i = s.bubbles.findIndex(b => b.k === ball), aim = L.aimFor(s.bubbles, ball, s.bubbles[i].x, s.bubbles[i].y, BOTTOM);
      const res = fly(L.launch(FROM, L.aimAngle(FROM, [aim.x, aim.y]), ball), s.bubbles);
      if (res.popped >= 0) s.bubbles.splice(res.popped, 1);
    }
  }
});
