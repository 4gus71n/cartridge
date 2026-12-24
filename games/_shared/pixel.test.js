// node --test games/_shared/pixel.test.js — runs without a DOM.
const test = require('node:test');
const assert = require('node:assert');
const Pixel = require('./pixel.js');

const fakeCtx = () => { const g = { n: 0, fillRect() { g.n++; } }; return g; };

test('every palette and ramp colour is a hex colour; ramps have 4 steps', () => {
  for (const c of Object.values(Pixel.C)) assert.match(c, /^#[0-9a-f]{6}$/);
  for (const r of Object.values(Pixel.RAMPS)) { assert.strictEqual(r.length, 4); r.forEach(c => assert.match(c, /^#[0-9a-f]{6}$/)); }
});

test('font: accents and icons have glyphs, lowercase falls back to capitals, width counts glyph widths', () => {
  for (const ch of 'ÁÉÍÓÚÑÜ¡¿') assert.ok(Pixel.GLYPHS[ch], ch);
  for (const ch of Object.values(Pixel.ICON)) assert.strictEqual(Pixel.GLYPHS[ch].length, 7);
  const a = fakeCtx(), b = fakeCtx();
  Pixel.text(a, 'hola', 0, 0); Pixel.text(b, 'HOLA', 0, 0);
  assert.ok(a.n > 0); assert.strictEqual(a.n, b.n);
  assert.strictEqual(Pixel.textWidth('AB'), 6 + 1 + 6);
  assert.strictEqual(Pixel.textWidth('AB', 2), 26);
});

test('every glyph is a rectangle of # and . rows: 7 tall, 8 with a descender, 9 with an accent', () => {
  for (const [ch, rows] of Object.entries(Pixel.GLYPHS)) {
    assert.ok([7, 8, 9].includes(rows.length), ch);
    rows.forEach(r => { assert.match(r, /^[#.]+$/, ch); assert.strictEqual(r.length, rows[0].length, ch); });
  }
});

test('particles move, fade and die', () => {
  const fx = Pixel.particles();
  fx.burst(10, 10, ['#fcfcfc'], 12);
  assert.strictEqual(fx.count, 12);
  for (let i = 0; i < 60; i++) fx.step(1 / 60);
  assert.strictEqual(fx.count, 0);
});
