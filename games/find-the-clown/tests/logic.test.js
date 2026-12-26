const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

const SIZES = [[120, 200, 12], [110, 230, 16], [128, 170, 10]];

test('same level and size give the same scene', () => {
  assert.deepStrictEqual(L.makeScene(5, 120, 200, 12), L.makeScene(5, 120, 200, 12));
  assert.notDeepStrictEqual(L.makeScene(5, 120, 200, 12).clown, L.makeScene(6, 120, 200, 12).clown);
});

test('crowd density ramps up and caps; lookalikes start at level 4', () => {
  let prev = 0;
  for (let n = 1; n <= 30; n++) {
    const c = L.levelConfig(n);
    assert.ok(c.people >= prev && c.people <= 120);
    prev = c.people;
  }
  assert.ok(L.levelConfig(1).people < 12);
  assert.strictEqual(L.levelConfig(3).lookalikes, 0);
  assert.ok(L.levelConfig(4).lookalikes > 0);
  assert.deepStrictEqual(L.THEMES.map((_, i) => L.levelConfig(i + 1).theme), L.THEMES);
});

test('Pip is inside the field, never covered, and tappable', () => {
  for (const [w, h, top] of SIZES) for (let n = 1; n <= 40; n++) {
    const s = L.makeScene(n, w, h, top), b = L.box(s.clown);
    assert.ok(b.x0 >= 0 && b.x1 < w && b.y0 >= top && b.y1 < h, `level ${n} ${w}x${h}`);
    const keep = L.box(s.clown, 1);
    for (const o of s.items.slice(s.items.indexOf(s.clown) + 1)) assert.ok(!L.overlap(L.box(o), keep), `level ${n}: ${o.kind} covers Pip`);
    assert.ok(L.hitClown(s, s.clown.x, s.clown.y - 6));
    assert.ok(!L.hitClown(s, s.clown.x + 20, s.clown.y - 6));
  }
});

test('busy levels actually fill up with people', () => {
  const s = L.makeScene(14, 120, 200, 12);
  assert.ok(s.items.filter(o => o.kind === 'person').length >= 100);
  assert.ok(s.items.some(o => o.look && o.look.hat === 'cone'));
});

test('items are in painter order (feet y ascending)', () => {
  const s = L.makeScene(9, 120, 200, 12);
  for (let i = 1; i < s.items.length; i++) assert.ok(s.items[i - 1].y <= s.items[i].y);
});

test('hint rings always contain Pip and the second one is tighter', () => {
  for (let n = 1; n <= 60; n++) {
    const s = L.makeScene(n, 120, 200, 12), cx = s.clown.x, cy = s.clown.y - 6;
    const a = L.hintRing(s, 1), b = L.hintRing(s, 2);
    assert.ok(Math.hypot(a.cx - cx, a.cy - cy) <= a.r - 6, `level ${n}`);
    assert.ok(b.r < a.r && Math.hypot(b.cx - cx, b.cy - cy) === 0);
  }
});

test('tapping a person finds them', () => {
  const s = L.makeScene(3, 120, 200, 12), p = s.items.find(o => o.kind === 'person');
  const hit = L.itemAt(s, p.x, p.y - 1);
  assert.ok(hit && hit.kind !== 'clown');
});
