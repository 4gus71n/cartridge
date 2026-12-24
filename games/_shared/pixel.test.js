// node --test games/_shared/pixel.test.js — runs without a DOM.
const test = require('node:test');
const assert = require('node:assert');
const Pixel = require('./pixel.js');

const fakeCtx = () => { const g = { n: 0, fillRect() { g.n++; } }; return g; };

test('every palette and ramp colour is a hex colour; ramps have 4 steps', () => {
  for (const c of Object.values(Pixel.C)) assert.match(c, /^#[0-9a-f]{6}$/);
  for (const r of Object.values(Pixel.RAMPS)) { assert.strictEqual(r.length, 4); r.forEach(c => assert.match(c, /^#[0-9a-f]{6}$/)); }
});

test('bitmap text: accents fold to base letters, width is 4 px per glyph minus 1', () => {
  const a = fakeCtx(), b = fakeCtx();
  Pixel.text(a, '¡Ñandú!', 0, 0); Pixel.text(b, '!NANDU!', 0, 0);
  assert.ok(a.n > 0); assert.strictEqual(a.n, b.n);
  assert.strictEqual(Pixel.textWidth('ABC'), 11);
  assert.strictEqual(Pixel.textWidth('ABC', 2), 22);
});

test('every font glyph is 5 rows of 3-bit masks', () => {
  for (const [ch, rows] of Object.entries(Pixel.FONT)) { assert.strictEqual(rows.length, 5, ch); rows.forEach(m => assert.ok(m >= 0 && m <= 7, ch)); }
});

test('particles move, fade and die', () => {
  const fx = Pixel.particles();
  fx.burst(10, 10, ['#fcfcfc'], 12);
  assert.strictEqual(fx.count, 12);
  for (let i = 0; i < 60; i++) fx.step(1 / 60);
  assert.strictEqual(fx.count, 0);
});
